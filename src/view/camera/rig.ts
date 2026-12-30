import { readCabKit, Surface, wrapAngle, type CabState, type SimMap, type WeatherState } from '../../contracts';
import { gripAt, type Grip } from '../../sim/vehicle/grip';
import { CAB } from '../../sim/vehicle/spec';
import { Chase, type Drive, type Wish } from './chase';
import { Director } from './cinematic';
import { LEVEL, Onboard } from './onboard';
import { Spring, clamp, mix, ramp } from './spring';
import { Walls } from './walls';

export type CameraMode = 'chase' | 'bonnet' | 'driver' | 'cinematic';
export interface CameraPose { /** Tail lamps to expose in the final tunnel only. */ tunnel?: CabState; x: number; y: number; z: number; /** Where it points: same conventions as the cab. */ heading: number; pitch: number; roll: number; /** Vertical, degrees. */ fov: number; near: number; /** A long lens for a still picture: everything beyond `sharp` metres goes soft, by up to `blur` of the picture's height. */ lens?: { sharp: number; blur: number } | null }
export interface CameraLook { /** Right stick or mouse, -1 to 1: right and up are positive, and 1 is as far as the camera goes. 0 when let go. */ x: number; y: number; back: boolean }
export interface CameraRigOptions { /** 0 none to 1 full: camera shake and head movement. */ shake?: number; /** 0.5 to 1.5: distance of the chase camera. */ distance?: number; /** Extra degrees of field of view. */ fov?: number }
export interface CameraRig {
  /** Setting it cuts to the new camera at the next update. */ mode: CameraMode; readonly pose: CameraPose; /** Its fields may be changed at any time. */ readonly options: Required<CameraRigOptions>;
  /** cab is the smoothed cab from src/sim/stepper.ts; dt is the frame time (any length); aspect is width / height. */
  update(cab: CabState, dt: number, look: CameraLook, aspect: number): CameraPose;
  /** Cut to where the camera should be, with no swing: after placeCab, a mode change or a teleport. */ cut(cab: CabState): void;
  /** A knock, from the collision event: impulse in N s. */ jolt(impulse: number): void;
}

const TICK = 1 / 60;
/** `createStepper` runs at most five ticks a frame and drops the rest, so the cab never moves for longer than this. */
const LONGEST = 5 * TICK;
/** Springs are exact for any step, but limits and walls are looked at this often. */
const STEP = 1 / 120;
const AHEAD: CameraLook = { x: 0, y: 0, back: false };
/** What the cameras go by, besides which way the cab points. */
const READ = ['x', 'y', 'z', 'pitch', 'roll', 'vx', 'vz', 'yawRate', 'steerAngle', 'gLong', 'gLat'] as const;
/** One bad number in a spring stays there for good, so none gets that far. */
const sane = (v: number, otherwise: number): number => (Number.isFinite(v) ? v : otherwise);
/** The rumble of a surface does not depend on the weather. */
const DRY: WeatherState = { preset: 'clear', cloud: 0, rain: 0, snow: 0, fog: 0, wet: 0, puddles: 0, snowCover: 0, leaves: 0, haze: 0, wind: 0, windDir: 0, temperature: 15, lightning: 0 };

/** Fine, fast shake: a buzz from rough ground and a burst from a knock. */
class Shake {
  private time = 0; private knock = 0; private readonly buzz = new Spring(); private readonly grip: Grip = { mu: 1, drag: 0, rough: 0, water: 0 };
  jolt(impulse: number): void { if (impulse > 0) this.knock = Math.min(1, this.knock + impulse / (CAB.mass * 8)); }
  still(): void { this.knock = 0; this.buzz.settle(0); }
  step(surface: Surface, x: number, z: number, pace: number, dt: number): void {
    const rough = Math.max(0, gripAt(surface, DRY, x, z, this.grip).rough - 0.0015);
    this.time += dt; this.knock *= Math.exp(-dt / 0.2); this.buzz.step(rough * ramp(pace, 0.3, 6), 0.1, dt);
  }
  apply(p: CameraPose, amount: number): void {
    const wave = (hz: number, k: number): number => Math.sin(this.time * hz * 2 * Math.PI + k) * 0.6 + Math.sin(this.time * hz * 1.618 * 2 * Math.PI + k * 2.3) * 0.4;
    const a = amount * this.buzz.x, b = amount * this.knock, side = (0.2 * a + 0.03 * b) * wave(8.7, 1);
    p.y += (0.55 * a + 0.035 * b) * wave(11.3, 0); p.x += side * Math.cos(p.heading); p.z += side * Math.sin(p.heading);
    p.pitch += (0.22 * a + 0.014 * b) * wave(9.9, 2); p.heading += 0.01 * b * wave(8.1, 4);
  }
}

/** Looking around the cab. Follows the stick out at once. Let go, it stays where it was left while parked and drifts home once under way. */
class Orbit {
  readonly turn = new Spring(); readonly lift = new Spring(); private x = 0; private y = 0;
  centre(): void { this.x = this.y = 0; this.turn.settle(0); this.lift.settle(0); }
  step(look: CameraLook, pace: number, dt: number): void {
    const held = look.x !== 0 || look.y !== 0, home = 1 - Math.exp(-dt * mix(held ? 0.8 : 0, 2.2, ramp(pace, 0.5, 4)));
    const follow = (at: number, to: number): number => (at * to >= 0 && Math.abs(to) < Math.abs(at) ? at + (to - at) * home : to);
    this.x = follow(this.x, clamp(look.x, -1, 1)); this.y = follow(this.y, clamp(look.y, -1, 1));
    this.turn.step(this.x * 2.8, 0.16, dt); this.lift.step(this.y * (this.y > 0 ? -0.45 : -0.85), 0.16, dt);
  }
}

export function createCameraRig(map: SimMap, o: CameraRigOptions = {}): CameraRig {
  const options = { shake: o.shake ?? 1, distance: o.distance ?? 1, fov: o.fov ?? 0 }, pose: CameraPose = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, fov: 60, near: 0.1 };
  const walls = new Walls(map), chase = new Chase(walls), onboard = new Onboard(walls), director = new Director(walls, chase), shake = new Shake(), orbit = new Orbit();
  const blank = (): Drive => ({ x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, vx: 0, vz: 0, yawRate: 0, steerAngle: 0, gLong: 0, gLat: 0, savoy: false });
  const was = blank(), is = blank(), now = blank(), wish: Wish = { orbit: 0, lift: 0, back: false, aspect: 16 / 9, distance: 1, fov: 0, slow: 1 };
  /** Just above the roof: nothing the cab fits under is that low. */ const home = { x: 0, y: 0, z: 0 };
  const gaze = { x: 0, y: 0, back: false }; let shown: CameraMode | null = null, chasing = false;

  let chosen: CameraMode = 'chase';
  const equipment = (cab: CabState): void => {
    const kit = readCabKit(cab), dark = !!(kit?.darkTunnel && kit.mirrorUp && kit.lightsOff);
    is.jumping = !!kit?.jumping;
    if (dark !== !!pose.tunnel) shown = null;
    if (dark) { pose.tunnel = cab; Object.assign(gaze, AHEAD); }
    else if (pose.tunnel) delete pose.tunnel;
  };
  const sound = (cab: CabState): boolean => Number.isFinite(cab.heading) && READ.every((k) => Number.isFinite(cab[k]));
  const read = (cab: CabState, heading: number): void => { for (const k of READ) is[k] = cab[k]; is.heading = heading; is.savoy = cab.savoy; };
  const blend = (t: number): void => { for (const k of READ) now[k] = mix(was[k], is[k], t); now.heading = mix(was.heading, is.heading, t); now.savoy = is.savoy; now.jumping = is.jumping; };
  const ask = (): void => {
    if (pose.tunnel) {
      wish.orbit = 0; wish.lift = -0.18; wish.back = false; wish.distance = 1.08; wish.fov = 0; return;
    }
    const { back } = gaze; wish.orbit = back ? 0 : orbit.turn.x; wish.lift = back ? 0 : orbit.lift.x; wish.back = back; wish.distance = clamp(sane(options.distance, 1), 0.5, 1.5); wish.fov = clamp(sane(options.fov, 0), -20, 30); };
  const usesChase = (): boolean => rig.mode === 'chase' || (rig.mode === 'bonnet' && gaze.back), liveliness = (): number => clamp(sane(options.shake, 1), 0, 1);

  const finish = (): void => {
    if (rig.mode === 'cinematic') director.view(pose); else if (usesChase()) chase.view(wish, pose); else onboard.view(now, rig.mode === 'driver', wish, pose);
    shake.apply(pose, liveliness() * (rig.mode === 'cinematic' ? 0.4 : 1));
    home.x = now.x; home.y = now.y + CAB.height + 0.4; home.z = now.z;
    walls.gather(pose.x, pose.z, 1.5, now); if (rig.mode === 'cinematic') walls.free(pose, director.road, 0.2, home); else walls.free(pose, now.y, 0.4, home);
    if (pose.tunnel) {
      // In darkness leave the bottom third for the red reflection on the road.
      const dx = now.x - 2.45 * Math.sin(now.heading) - pose.x, dz = now.z + 2.45 * Math.cos(now.heading) - pose.z;
      pose.pitch = Math.atan2(now.y + 0.9 - pose.y, Math.hypot(dx, dz));
    }
    pose.heading = wrapAngle(pose.heading); pose.roll = clamp(pose.roll, -LEVEL, LEVEL);
  };
  const cut = (): void => {
    if (shown !== rig.mode) orbit.centre();
    ask(); shown = rig.mode; chasing = usesChase();
    if (rig.mode === 'cinematic') director.cut(now, wish.aspect); else { if (chasing) chase.cut(now, wish); if (rig.mode !== 'chase') onboard.step(now, rig.mode === 'driver', gaze, liveliness(), 0); }
    finish();
  };

  const rig: CameraRig = {
    get mode() { return pose.tunnel ? 'chase' : chosen; },
    set mode(mode) { chosen = mode; },
    pose, options,
    cut(cab) { if (!sound(cab)) return; equipment(cab); walls.moving(cab); read(cab, cab.heading); Object.assign(was, is); Object.assign(now, is); orbit.centre(); shake.still(); cut(); },
    jolt: (impulse) => shake.jolt(impulse),
    update(cab, dt, look, aspect) {
      if (Number.isFinite(aspect) && aspect > 0) wish.aspect = clamp(aspect, 0.3, 4);
      gaze.x = sane(look.x, 0); gaze.y = sane(look.y, 0); gaze.back = look.back;
      if (!sound(cab)) return pose;
      equipment(cab); walls.moving(cab);
      // The stepper counts anything near 60 Hz as exactly one tick, so the camera has to as well or the cab would tremble.
      dt = !(dt > 0) ? 0 : Math.abs(dt - TICK) < 0.0016 ? TICK : Math.min(dt, LONGEST);
      const turned = wrapAngle(cab.heading - is.heading), pace = Math.hypot(cab.vx, cab.vz);
      if (!shown || Math.hypot(cab.x - is.x, cab.z - is.z) > 2 + 3 * dt * pace || Math.abs(turned) > 0.6 + 8 * dt) { rig.cut(cab); return pose; }
      Object.assign(was, is); read(cab, is.heading + turned);
      if (shown !== rig.mode) { blend(1); cut(); return pose; }
      if (!dt) return pose;
      const n = Math.max(1, Math.ceil(dt / STEP - 0.01)), h = dt / n;
      for (let i = 1; i <= n; i++) {
        blend(i / n); orbit.step(gaze.back ? AHEAD : gaze, pace, h); ask(); shake.step(cab.surface, now.x, now.z, pace, h);
        if (rig.mode === 'cinematic') { director.step(now, wish.aspect, h); continue; }
        if (usesChase()) { if (chasing) chase.step(now, wish, h); else chase.cut(now, wish); chasing = true; } else chasing = false;
        if (rig.mode !== 'chase') onboard.step(now, rig.mode === 'driver', gaze, liveliness(), h);
      }
      finish();
      return pose;
    },
  };
  return rig;
}
