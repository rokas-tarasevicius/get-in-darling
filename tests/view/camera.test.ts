import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { NO_INPUT, Surface, forwardX, forwardZ, wrapAngle, type CabInput, type CabState, type GroundHit, type SimMap, type Solid } from '../../src/contracts';
import { createRng } from '../../src/sim/rng';
import { createStepper } from '../../src/sim/stepper';
import { CAB } from '../../src/sim/vehicle/spec';
import { steerFor } from '../../src/sim/vehicle/steering';
import { createSimWorld } from '../../src/sim/world';
import { applyCamera, createCameraRig, type CameraLook, type CameraMode, type CameraPose, type CameraRigOptions } from '../../src/view/camera';
import { Chase, type Drive } from '../../src/view/camera/chase';
import { Director, type Shot } from '../../src/view/camera/cinematic';
import { Walls } from '../../src/view/camera/walls';
import { gridMap } from '../fixtures/gridMap';

const BODY = 0.95, map = gridMap(), DEG = Math.PI / 180, E = Math.PI / 2, S = Math.PI, W = -Math.PI / 2, WIDE = 16 / 9, AHEAD: CameraLook = { x: 0, y: 0, back: false };
type Pilot = (cab: CabState, t: number) => CabInput;
interface Scene { start: { x: number; z: number; heading: number }; seconds: number; /** Made afresh for every run, because pilots remember where they are. */ pilot: () => Pilot }
interface Frame { t: number; cab: CabState; pose: CameraPose }
const press = (o: Partial<CabInput>): CabInput => ({ ...NO_INPUT, ...o });

/** Follows x, y, z triples, slowing for the bends. It looks where the cab really is, so it does not care how the cab drives. */
const follow = (p: ArrayLike<number>, top: number): Pilot => {
  const n = p.length / 3, s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 2] - p[i * 3 - 1]));
  const total = s[n - 1], at = (d: number): [number, number] => { let i = 1; while (i < n - 1 && s[i] < d) i++; const f = Math.max(0, Math.min(1, (d - s[i - 1]) / (s[i] - s[i - 1] || 1))), k = i * 3; return [p[k - 3] + (p[k] - p[k - 3]) * f, p[k - 1] + (p[k + 2] - p[k - 1]) * f]; };
  const way = (d: number): number => { const a = at(d - 2), b = at(d + 2); return Math.atan2(b[0] - a[0], a[1] - b[1]); }, pace: number[] = [];
  for (let d = 0; d <= total; d++) pace.push(d > total - 3 ? 0 : Math.min(top, Math.sqrt(4.5 / Math.max(1e-3, Math.abs(wrapAngle(way(d + 2) - way(d - 2))) / 4))));
  for (let d = pace.length - 2; d >= 0; d--) pace[d] = Math.min(pace[d], Math.sqrt(pace[d + 1] ** 2 + 7));
  let done = 0;
  return (cab) => {
    let best = Infinity, from = done; for (let d = Math.max(0, done - 2); d < Math.min(total, done + 12); d += 0.5) { const q = at(d), m = Math.hypot(q[0] - cab.x, q[1] - cab.z); if (m < best) { best = m; from = d; } } done = from;
    const v = Math.abs(cab.speed), q = at(Math.min(total, done + 3.2 + v / 2)), dx = q[0] - cab.x, dz = q[1] - cab.z, want = pace[Math.min(pace.length - 1, Math.round(done + 0.15 * v))];
    return press({ steer: steerFor((2 * (dx * Math.cos(cab.heading) + dz * Math.sin(cab.heading))) / Math.max(4, dx * dx + dz * dz), v), throttle: Math.max(0, Math.min(1, (want - cab.speed) * 0.7)), brake: Math.max(0, Math.min(1, (cab.speed - want - 0.2) * 0.4)) });
  };
};
const line = (...p: number[]): number[] => p.flatMap((_, i) => (i % 2 || i + 3 >= p.length ? [] : Array.from({ length: 9 }, (__, k) => [p[i] + ((p[i + 2] - p[i]) * k) / 8, 0, p[i + 1] + ((p[i + 3] - p[i + 1]) * k) / 8]).flat()));
const route = (a: string, b: string, seconds: number): Scene => { const p = map.place(a).stop, q = map.place(b).stop, r = map.graph.route({ edge: p.edge, t: p.t }, { edge: q.edge, t: q.t }, 'cab', { heading: p.heading })!.pts; return { start: { x: r[0], z: r[2], heading: Math.atan2(r[3] - r[0], r[2] - r[5]) }, seconds, pilot: () => follow(r, 13.4) }; };
/** Rolls up, holds the Savoy button until the cab points the other way, and drives off. */
const savoy = (steer: 1 | -1, roll = 1.3): Pilot => { let from: number | null = null, done = false; return (cab, t) => { if (t < roll) return press({ throttle: cab.speed < 3.6 ? 0.7 : 0 }); from ??= cab.heading; done ||= Math.abs(wrapAngle(cab.heading - from)) > 2.95; return done ? press({ throttle: 0.7 }) : press({ savoy: true, steer, throttle: cab.speed < 3.4 ? 0.6 : 0 }); }; };

const ALLEY = -99.8, normal: Record<string, Scene> = {
  'across town': route('hut', 'theatre', 18), 'round the houses': route('station', 'museum', 18),
  'over the hill': { start: { x: 145, z: -214, heading: S }, seconds: 13, pilot: () => follow(line(145, -214, 145, -60), 13.4) },
  'over the bridge': { start: { x: 52.8, z: 160, heading: 0 }, seconds: 14, pilot: () => follow(line(52.8, 160, 52.8, -30), 13.4) },
  'under the bridge': { start: { x: -10, z: 38, heading: E }, seconds: 12, pilot: () => follow(line(-10, 38, 120, 38), 12) },
};
const tight: Record<string, Scene> = {
  'down the alley and out': { start: { x: ALLEY, z: -216, heading: S }, seconds: 17, pilot: () => follow(line(ALLEY, -216, ALLEY, -147, ALLEY + 1.6, -143, ALLEY + 6, -141.4, -60, -141.4), 7) },
  'cul-de-sac, there and back': { start: { x: -168, z: 131, heading: W }, seconds: 20, pilot: () => { const into = follow(line(-168, 131, -184, 131, -189.5, 128.5, -190.8, 123, -190.8, 100), 6); let turn: Pilot | null = null, t0 = 0; return (cab, t) => { if (!turn && cab.z < 105) { turn = savoy(1, 0); t0 = t; } return turn ? turn(cab, t - t0) : into(cab, t); }; } },
  'Savoy turn in a street': { start: { x: 0, z: -221.9, heading: E }, seconds: 8, pilot: () => savoy(1) },
  'Savoy turn in an 11 m lane': { start: { x: 0, z: -141.4, heading: E }, seconds: 8, pilot: () => savoy(1) },
  'Savoy turn the other way': { start: { x: -12, z: -138.6, heading: E }, seconds: 8, pilot: () => savoy(-1) },
  'Savoy turn under the bridge': { start: { x: 47, z: 38, heading: E }, seconds: 8, pilot: () => savoy(1) },
  'Savoy turn on the bridge': { start: { x: 53, z: 60, heading: 0 }, seconds: 8, pilot: () => savoy(1) },
  'backwards into a wall': { start: { x: 10, z: -218.2, heading: S }, seconds: 7, pilot: () => (_c, t) => press(t < 3 ? { reverse: true, throttle: 0.6 } : t < 4 ? {} : { throttle: 0.6 }) },
  'backwards out of the cul-de-sac': { start: { x: -190, z: 96, heading: 0 }, seconds: 10, pilot: () => (_c, t) => press(t < 6 ? { reverse: true, throttle: 0.4, steer: t > 4 ? 0.8 : 0 } : { throttle: 0.6 }) },
  'head on into a wall': { start: { x: 145, z: -110, heading: S }, seconds: 9, pilot: () => (_c, t) => press({ throttle: 1, steer: t > 4 && t < 5 ? 1 : 0 }) },
  'sliding on the handbrake': { start: { x: -225, z: -50, heading: E }, seconds: 9, pilot: () => (_c, t) => press(t < 3.4 ? { throttle: 1 } : t < 5 ? { steer: 1, handbrake: true } : { throttle: 0.6 }) },
  'steering with keys': { start: { x: -225, z: -47, heading: E }, seconds: 9, pilot: () => (cab, t) => press({ throttle: cab.speed < 13.4 ? 1 : 0, steer: t < 3 ? 0 : [1, -1, -1, 1][Math.floor((t - 3) / 0.45) % 4] * 0.6 }) },
};

/** Drives a scene and films it. The pilot is asked once a tick, whatever the frame rate, so the drive is always the same one. */
const film = (s: Scene, o: { fps?: number; mode?: CameraMode; options?: CameraRigOptions; aspect?: number; seconds?: number } = {}): Frame[] => {
  const w = createSimWorld({ map, cab: s.start }), st = createStepper(w), rig = createCameraRig(map, { shake: 0, ...o.options }), pilot = s.pilot(), dt = 1 / (o.fps ?? 60), out: Frame[] = []; rig.mode = o.mode ?? 'chase';
  for (let i = 1; i <= Math.round((o.seconds ?? s.seconds) / dt); i++) { st.advance(dt, () => pilot(w.cab, w.time)); const pose = rig.update(st.cab, dt, AHEAD, o.aspect ?? WIDE); out.push({ t: i * dt, cab: { ...st.cab }, pose: { ...pose } }); }
  return out;
};

const scenes = { ...normal, ...tight }, reels = new Map<string, Frame[]>();
/** A scene in the chase camera at 60 frames a second. Filmed once: the same drive is always the same film. */
const reel = (name: string): Frame[] => { let f = reels.get(name); if (!f) reels.set(name, (f = film(scenes[name]))); return f; };

const opaque = (s: Solid): boolean => s.kind === 'building' || s.kind === 'wall';
const within = (r: Float32Array, x: number, z: number): boolean => { let c = false; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1] > z !== r[k + 1] > z && x < ((r[k] - r[i]) * (z - r[i + 1])) / (r[k + 1] - r[i + 1]) + r[i]) c = !c; return c; };
/** Metres to the nearest building or wall at that height, negative inside one. */
const room = (x: number, y: number, z: number, m = map, what = opaque): number => {
  let best = 9;
  for (const { ring: r, minY, maxY } of m.solidsNear(x, z, 2).filter(what)) {
    if (y < minY || y > maxY) continue; let d = 9;
    for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const dx = r[i] - r[k], dz = r[i + 1] - r[k + 1], t = Math.max(0, Math.min(1, ((x - r[k]) * dx + (z - r[k + 1]) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - r[k] - dx * t, z - r[k + 1] - dz * t)); }
    best = Math.min(best, within(r, x, z) ? -d : d);
  }
  return best;
};
const hidden = (a: { x: number; y: number; z: number }, x: number, y: number, z: number, m = map, what = opaque): boolean => {
  const dx = x - a.x, dz = z - a.z;
  return m.solidsNear((a.x + x) / 2, (a.z + z) / 2, Math.hypot(dx, dz) / 2 + 0.5).filter(what).some(({ ring: r, minY, maxY }) => {
    for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const ex = r[i] - r[k], ez = r[i + 1] - r[k + 1], den = dx * ez - dz * ex, t = ((r[k] - a.x) * ez - (r[k + 1] - a.z) * ex) / den, u = ((r[k] - a.x) * dz - (r[k + 1] - a.z) * dx) / den, h = a.y + (y - a.y) * t; if (t > 0 && t < 1 && u >= 0 && u <= 1 && h > minY && h < maxY) return true; }
    return false;
  });
};
/** Where a point fixed to the cab is in the picture: right and up, -1 to 1. Null behind the camera. */
const onScreen = (p: CameraPose, c: CabState, right: number, up: number, ahead: number, aspect = WIDE): [number, number] | null => {
  const x = right * Math.cos(c.roll) + up * Math.sin(c.roll), y = up * Math.cos(c.roll) - right * Math.sin(c.roll), a = ahead * Math.cos(c.pitch) - y * Math.sin(c.pitch);
  const dx = c.x + x * Math.cos(c.heading) + a * forwardX(c.heading) - p.x, dy = c.y + y * Math.cos(c.pitch) + ahead * Math.sin(c.pitch) - p.y, dz = c.z + x * Math.sin(c.heading) + a * forwardZ(c.heading) - p.z;
  const f = dx * forwardX(p.heading) + dz * forwardZ(p.heading), deep = f * Math.cos(p.pitch) + dy * Math.sin(p.pitch), t = Math.tan((p.fov * DEG) / 2); expect(Math.abs(p.roll)).toBeLessThanOrEqual(DEG);
  return deep < 0.05 ? null : [(dx * Math.cos(p.heading) + dz * Math.sin(p.heading)) / deep / t / aspect, (dy * Math.cos(p.pitch) - f * Math.sin(p.pitch)) / deep / t];
};
/** The rules no camera may ever break, as a list of what went wrong. */
const broken = ({ t, cab, pose: p }: Frame, mode: CameraMode = 'chase', aspect = WIDE, m = map): string[] => {
  const wrong: string[] = [], add = (what: string): void => { wrong.push(`${what} at ${t.toFixed(2)} s, cab ${cab.x.toFixed(1)}, ${cab.z.toFixed(1)}`); };
  if (!Object.values(p).every(Number.isFinite)) add('not a number');
  const free = room(p.x, p.y, p.z, m), t0 = Math.tan((p.fov * DEG) / 2), road = m.ground(p.x, p.z, cab.y).y, deck = m.ground(p.x, p.z, road + 6.5).y;
  if (free < 0.25) add('too close to a wall');
  if (free < p.near * Math.hypot(1, t0, t0 * aspect)) add('near plane cuts a wall'); // its corners are this far away
  if (Math.abs(p.roll) > DEG) add('horizon');
  if (p.y < road + (mode === 'chase' ? 0.45 : 0.15)) add('in the ground');
  if (deck > road + 3 && p.y > deck - 1 && p.y < deck + 0.2) add('in a bridge');
  return wrong;
};
/** How many of the eight corners of the body are in the picture. */
const corners = ({ pose, cab }: Frame): number => [-1, 1].flatMap((a) => [0.35, 1.85].flatMap((b) => [-1, 1].map((d) => onScreen(pose, cab, (a * CAB.width) / 2, b, (d * CAB.length) / 2)))).filter((q) => q && Math.abs(q[0]) < 1 && Math.abs(q[1]) < 1).length;
/** The most the camera is thrown in a single frame, in metres: where it is against where it was heading. Leaves out the frames in which the sim itself moved the cab. */
const jolt = (f: Frame[]): number => { let most = 0, calm = 0; for (let i = 2; i < f.length; i++) { const [a, b, c] = [f[i - 2].pose, f[i - 1].pose, f[i].pose]; calm = Math.hypot(f[i].cab.x - f[i - 1].cab.x, f[i].cab.z - f[i - 1].cab.z) > 1 ? 0 : calm + 1; if (calm > 2) most = Math.max(most, Math.hypot(c.x - 2 * b.x + a.x, c.y - 2 * b.y + a.y, c.z - 2 * b.z + a.z)); } return most; };
/** Turn rate and its first two changes from frame to frame, leaving out the frames where the sim itself moved the cab. */
const swing = (f: Frame[]): { rate: number; push: number; jerk: number } => {
  let rate = 0, push = 0, jerk = 0, calm = 0, r0 = 0, a0 = 0;
  for (let i = 1; i < f.length; i++) { const dt = f[i].t - f[i - 1].t, r = wrapAngle(f[i].pose.heading - f[i - 1].pose.heading) / dt, a = (r - r0) / dt; calm = Math.hypot(f[i].cab.x - f[i - 1].cab.x, f[i].cab.z - f[i - 1].cab.z) > 1 ? 0 : calm + 1; if (calm > 3) { rate = Math.max(rate, Math.abs(r)); push = Math.max(push, Math.abs(a)); jerk = Math.max(jerk, Math.abs(a - a0)); } r0 = r; a0 = a; }
  return { rate, push, jerk };
};

/** Open, level ground without a single building, for asking one question at a time. */
const flat = (o: { surface?: Surface; slope?: number; ground?: SimMap['ground'] } = {}): SimMap => ({ ...map, solidsNear: () => [], ground: o.ground ?? ((_x, z, _h, out: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 }) => { const s = o.slope ?? 0, n = 1 / Math.hypot(1, s); return Object.assign(out, { y: -z * s, nx: 0, ny: n, nz: s * n, surface: o.surface ?? Surface.Road, edge: -1 }); }) });
/** A box, from the corner with the lowest x and z to the one with the highest, and its underside and top. */
const box = (x0: number, z0: number, x1: number, z1: number, minY: number, maxY: number, kind: Solid['kind'] = 'building'): Solid => ({ id: 0, kind, ring: Float32Array.of(x0, z0, x0, z1, x1, z1, x1, z0), minY, maxY, minX: x0, minZ: z0, maxX: x1, maxZ: z1 });
/** The same open ground with a few things standing on it, or over it. */
const built = (solids: Solid[], o: Parameters<typeof flat>[0] = {}): SimMap => ({ ...flat(o), solidsNear: (x, z, r) => solids.filter((s) => s.minX < x + r && s.maxX > x - r && s.minZ < z + r && s.maxZ > z - r) });
const still: CabState = { ...createSimWorld({ map }).cab, x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, vx: 0, vy: 0, vz: 0, speed: 0, yawRate: 0, steerAngle: 0, gLong: 0, gLat: 0, savoy: false, surface: Surface.Road };
/** Moves a cab by hand on open ground: `drive` sets heading, speed and so on for each moment, and the cab goes where its velocity says. */
const push = (seconds: number, drive: (c: CabState, t: number, dt: number) => void, o: { map?: SimMap; options?: CameraRigOptions; mode?: CameraMode; look?: (t: number) => CameraLook; aspect?: number; knock?: number; from?: Partial<CabState> } = {}): Frame[] => {
  const rig = createCameraRig(o.map ?? flat(), { shake: 0, ...o.options }), c = { ...still, ...o.from }, dt = 1 / 60, out: Frame[] = []; rig.mode = o.mode ?? 'chase'; rig.cut(c);
  for (let i = 1; i <= seconds * 60; i++) { drive(c, i * dt, dt); c.x += c.vx * dt; c.z += c.vz * dt; if (o.knock && i === 30) rig.jolt(o.knock); out.push({ t: i * dt, cab: { ...c }, pose: { ...rig.update(c, dt, o.look?.(i * dt) ?? AHEAD, o.aspect ?? WIDE) } }); }
  return out;
};
const go = (c: CabState, v: number, way = c.heading): void => { c.speed = v; c.vx = forwardX(way) * v; c.vz = forwardZ(way) * v; };
const last = <T>(a: T[]): T => a[a.length - 1];
const gap = ({ cab, pose }: Frame): number => Math.hypot(pose.x - cab.x, pose.z - cab.z);
/** Metres the camera is ahead of the middle of the cab, along the cab. */
const ahead = ({ cab, pose }: Frame): number => (pose.x - cab.x) * forwardX(cab.heading) + (pose.z - cab.z) * forwardZ(cab.heading);

describe('chase camera', () => {
  it.each(Object.keys(scenes))('stays out of everything and never loses the cab: %s', (name) => {
    const f = reel(name); expect(f.flatMap((q) => broken(q)).slice(0, 3)).toEqual([]);
    expect(f.filter((q) => hidden(q.pose, q.cab.x, q.cab.y + 1.9, q.cab.z)).length / f.length).toBeLessThan(0.01);
  });
  it.each(Object.keys(normal))('is easy on the stomach: %s', (name) => {
    const f = reel(name), { rate, push: hard, jerk } = swing(f); expect(rate).toBeLessThan(2.2); expect(hard).toBeLessThan(5); expect(jerk).toBeLessThan(0.6);
    expect(Math.max(...f.slice(2).map((q, i) => Math.abs(q.pose.pitch - f[i + 1].pose.pitch) * 60))).toBeLessThan(0.3);
  });
  it('is never thrown about: not in any scene', () => { for (const name of Object.keys(scenes)) expect(jolt(reel(name)), name).toBeLessThan(name in normal ? 0.02 : 0.2); });
  it('keeps its limits when the player does not', () => { for (const k of ['steering with keys', 'sliding on the handbrake', 'head on into a wall', 'down the alley and out']) { const { rate, push: hard } = swing(reel(k)); expect(rate, k).toBeLessThan(2.2); expect(hard, k).toBeLessThan(9.5); } });
  it.each(Object.keys(normal))('has the whole cab low in the picture, the road ahead clear and the horizon level: %s', (name) => {
    const f = reel(name), middle = f.map((q) => onScreen(q.pose, q.cab, 0, BODY, 0)!), whole = f.filter((q) => [-1, 1].every((a) => [0.35, 1.85].every((b) => [-1, 1].every((d) => { const c = onScreen(q.pose, q.cab, (a * CAB.width) / 2, b, (d * CAB.length) / 2); return c && Math.abs(c[0]) < 1 && Math.abs(c[1]) < 1; }))));
    expect(whole.length / f.length).toBeGreaterThan(0.99); expect(Math.max(...middle.map((q) => Math.abs(q[0])))).toBeLessThan(0.25); expect(Math.min(...middle.map((q) => q[1]))).toBeGreaterThan(-0.6); expect(Math.max(...middle.map((q) => q[1]))).toBeLessThan(-0.05); expect(f.every((q) => q.pose.roll === 0)).toBe(true);
    if (name !== 'over the hill' && name !== 'over the bridge') expect(f.every((q) => onScreen(q.pose, q.cab, 0, 0, 20)![1] > onScreen(q.pose, q.cab, 0, 2.02, 0.59)![1])).toBe(true); // the road 20 m on shows above the taxi light
  });
  it('shows the kerbs and bollards in front of the cab over its roof when parking', () => {
    for (const v of [0, 2, 4]) { const { pose, cab } = last(push(4, (c) => go(c, v))), sign = onScreen(pose, cab, 0, 2.05, 0.59)![1]; for (const m of [9, 12, 20]) expect(onScreen(pose, cab, 0, 0, m)![1], `${m} m on at ${v} m/s`).toBeGreaterThan(sign); }
  });
  it.each([['across town', 0.02], ['Savoy turn in a street', 0.04], ['backwards into a wall', 0.04]] as const)('goes the same way at 30, 60 and 144 frames a second: %s', (name, metres) => {
    const seconds = Math.min(13, scenes[name].seconds), each = (fps: number): CameraPose[] => (fps === 60 ? reel(name).slice(0, seconds * 60) : film(scenes[name], { fps, seconds })).filter((_, i) => (i + 1) % (fps / 6) === 0).map((q) => q.pose), a = each(30), b = each(60), c = each(144); expect(a.length).toBe(c.length);
    for (const q of [a, c]) { expect(Math.max(...q.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y, p.z - b[i].z)))).toBeLessThan(metres); expect(Math.max(...q.map((p, i) => Math.abs(wrapAngle(p.heading - b[i].heading))))).toBeLessThan(metres / 4); expect(Math.max(...q.map((p, i) => Math.abs(p.fov - b[i].fov)))).toBeLessThan(0.3); }
  });
  it('takes any frame time, and window shapes that make no sense', () => {
    const rig = createCameraRig(map), c = { ...createSimWorld({ map }).cab }, first = { ...rig.update(c, 1 / 60, AHEAD, WIDE) };
    for (const dt of [0, -1, NaN, Infinity, 1e-9, 0.4, 30]) for (const a of [WIDE, 0, NaN, Infinity, 0.01, 99]) { const p = rig.update(c, dt, AHEAD, a); expect(Object.values(p).every(Number.isFinite)).toBe(true); expect(p.fov).toBeLessThan(120); }
    for (let i = 0; i < 200; i++) rig.update(c, 1 / 60, AHEAD, WIDE); expect(rig.pose.x).toBeCloseTo(first.x, 2); expect(rig.pose.heading).toBeCloseTo(first.heading, 3);
  });

  it('does not lurch when a frame takes too long', () => {
    const w = createSimWorld({ map, cab: { x: -215, z: -47, heading: E } }), st = createStepper(w), rig = createCameraRig(map, { shake: 0 }), pilot = follow(line(-215, -47, 215, -47), 13.4), at: number[] = [];
    for (let i = 0; i < 660; i++) { const dt = i >= 420 && i % 60 === 0 ? [0.1, 0.15, 0.25, 0.7][(i - 420) / 60] : 1 / 60; st.advance(dt, () => pilot(w.cab, w.time)); rig.update(st.cab, dt, AHEAD, WIDE); if (i > 400) at.push(gap({ t: 0, cab: st.cab, pose: rig.pose })); }
    expect(Math.max(...at) - Math.min(...at)).toBeLessThan(0.03);
  });
  it.each(['chase', 'bonnet', 'driver', 'cinematic'] as const)('gets over a number that is not a number: %s', (mode) => {
    const run = (spoil: (c: CabState, o: Required<CameraRigOptions>) => CameraLook | void): CameraPose => {
      const rig = createCameraRig(map), c = { ...still, ...map.place('hut').stop }, frame = (look = AHEAD): void => { go(c, 6); c.x += c.vx / 60; c.z += c.vz / 60; expect(Object.values(rig.update(c, 1 / 60, look, WIDE)).every(Number.isFinite)).toBe(true); }; rig.mode = mode;
      for (let i = 0; i < 20; i++) frame(); const good = { ...c }, options = { ...rig.options }, look = spoil(c, rig.options) ?? AHEAD; frame(look); rig.cut(c); Object.assign(c, good); Object.assign(rig.options, options); for (let i = 0; i < 90; i++) frame(); return { ...rig.pose };
    };
    const never = run(() => {}); if (mode !== 'cinematic') expect(never.fov).toBeGreaterThan(40);
    for (const k of ['x', 'y', 'heading', 'yawRate', 'vx', 'gLat'] as const) run((c) => { c[k] = NaN; }); for (const k of ['shake', 'distance', 'fov'] as const) run((_c, o) => { o[k] = NaN; }); run(() => ({ x: NaN, y: NaN, back: false }));
  });

  it('cuts without a swing after a teleport, told or not', () => {
    for (const told of [true, false]) for (const to of [map.place('garage').stop, map.place('station').stop]) {
      const w = createSimWorld({ map, cab: { x: 0, z: -221.9, heading: E } }), st = createStepper(w), rig = createCameraRig(map, { shake: 0 }), frame = (input: CabInput): Frame => { st.advance(1 / 60, () => input); return { t: w.time, cab: { ...st.cab }, pose: { ...rig.update(st.cab, 1 / 60, AHEAD, WIDE) } }; };
      for (let i = 0; i < 200; i++) frame(press({ throttle: 1 })); w.placeCab(to.x, to.z, to.heading); if (told) rig.cut(w.cab);
      for (let i = 0; i < 3; i++) frame(NO_INPUT); const a = frame(NO_INPUT); for (let i = 0; i < 60; i++) frame(NO_INPUT); const b = frame(NO_INPUT);
      expect(broken(a)).toEqual([]); expect(gap(a)).toBeLessThan(7); expect(Math.hypot(a.pose.x - b.pose.x, a.pose.y - b.pose.y, a.pose.z - b.pose.z)).toBeLessThan(0.05); expect(Math.abs(wrapAngle(a.pose.heading - b.pose.heading))).toBeLessThan(0.02); expect(Math.abs(wrapAngle(a.pose.heading - to.heading))).toBeLessThan(0.1);
    }
  });
  it('cuts when the camera is changed, and back again', () => {
    const f = push(1, (c) => go(c, 9)), rig = createCameraRig(flat(), { shake: 0 }), { cab } = last(f); rig.cut(cab); const chase = { ...rig.pose };
    rig.mode = 'bonnet'; const p = { ...rig.update(cab, 1 / 60, AHEAD, WIDE) }; expect(p.y - cab.y).toBeCloseTo(1.27, 2); rig.mode = 'chase'; rig.update(cab, 1 / 60, AHEAD, WIDE); expect(rig.pose.x).toBeCloseTo(chase.x, 6); expect(rig.pose.y).toBeCloseTo(chase.y, 6); expect(rig.pose.z).toBeCloseTo(chase.z, 6);
  });

  it.each(['Savoy turn in a street', 'Savoy turn in an 11 m lane', 'Savoy turn the other way', 'Savoy turn on the bridge'])('makes a slow, high swing of it and does not overshoot: %s', (name) => {
    const f = reel(name), sign = name.includes('other') ? -1 : 1, turned = (of: (q: Frame) => number): number[] => { let sum = 0; return f.map((q, i) => (sum += i ? wrapAngle(of(q) - of(f[i - 1])) : 0) * sign); }, cab = turned((q) => q.cab.heading), eye = turned((q) => q.pose.heading);
    const from = (a: number[], share: number): number => a.findIndex((v) => v > Math.PI * share) / 60, end = from(cab, 0.94); expect(end).toBeGreaterThan(0);
    expect(from(eye, 0.9) - from(eye, 0.1)).toBeGreaterThan(1.15 * (from(cab, 0.9) - from(cab, 0.1)));
    const { rate, push: hard, jerk } = swing(f); expect(rate).toBeLessThan(1.8); expect(hard).toBeLessThan(4); expect(jerk).toBeLessThan(0.8);
    const before = f[70], top = f.reduce((a, q) => (q.pose.y - q.cab.y > a.pose.y - a.cab.y ? q : a)); expect(top.pose.y - top.cab.y).toBeGreaterThan(before.pose.y - before.cab.y + 1.2); expect(gap(top)).toBeLessThan(gap(before) - 0.8);
    expect(Math.max(...f.flatMap((q, i) => (q.t > 1.4 && q.t < end + 2 ? [eye[i] - cab[i]] : [])))).toBeLessThan(0.04); expect(Math.abs(last(eye) - last(cab))).toBeLessThan(0.05);
  });

  it('is not thrown sideways when something stops the cab dead during a Savoy turn or soon after', () => {
    for (const hit of [2.6, 3.2, 3.6, 4, 4.6]) { const f = push(6, (c, t, dt) => { c.savoy = t > 1 && t < 3; c.yawRate = t > hit ? 0 : c.savoy ? 1.9 : t > 3 ? 0.45 : 0; c.heading += c.yawRate * dt; go(c, t > hit ? 0 : t < 3 ? 3 : 3 + 5 * (t - 3)); }); expect(jolt(f), `hit at ${hit} s`).toBeLessThan(0.1); }
  });
  it('does not bob up and down when the Savoy button is only used for a nudge', () => {
    const f = push(4, (c, t, dt) => { c.savoy = t > 1 && t < 1.35; c.yawRate = c.savoy ? 1.6 : 0; c.heading += c.yawRate * dt; go(c, 2.5); }), y = f.map((q) => q.pose.y); expect(Math.max(...y) - Math.min(...y)).toBeLessThan(0.3);
  });
  it('holds the cab still in the picture when frames come unevenly', () => {
    for (const [hz, off] of [[60, 0.0014], [60, 0.004], [144, 0.0015]]) {
      const r = createRng(hz), w = createSimWorld({ map, cab: { x: -200, z: -47, heading: E } }), st = createStepper(w), rig = createCameraRig(map, { shake: 0 }), pilot = follow(line(-200, -47, 200, -47), 13.4), at: number[] = [];
      while (w.time < 7) { const dt = 1 / hz + r.range(-off, off); st.advance(dt, () => pilot(w.cab, w.time)); const pose = rig.update(st.cab, dt, AHEAD, WIDE); if (w.time > 5) at.push(onScreen(pose, st.cab, 0.9, 1.7, -2.2)![1] * 540); }
      expect(Math.max(...at.slice(2).map((v, i) => Math.abs(v - 2 * at[i + 1] + at[i]))), `${hz} Hz`).toBeLessThan(0.25); // pixels, at 1080 lines
    }
  });

  it('follows where the cab is going more than where it points, except at walking pace', () => {
    for (const drift of [40, -40]) { const eye = (v: number): number => wrapAngle(last(push(3, (c) => { c.heading = -drift * DEG; go(c, v, 0); })).pose.heading) / DEG; expect(eye(13)).toBeCloseTo(-drift * 0.4, 0); expect(eye(1.2)).toBeCloseTo(-drift, 0); }
  });
  it('looks a little into the bend, once the cab has begun to turn', () => {
    for (const side of [1, -1]) for (const [v, r] of [[8, 13], [5, 6]]) {
      const f = push(4, (c, t, dt) => { const yaw = t < 1 ? 0 : (side * v) / r; c.yawRate = yaw; c.steerAngle = yaw ? side * Math.atan(CAB.wheelbase / r) : 0; c.heading += yaw * dt; go(c, v); const out = -CAB.rear * yaw; c.vx += Math.cos(c.heading) * out; c.vz += Math.sin(c.heading) * out; }), off = (q: Frame): number => (side * wrapAngle(q.pose.heading - q.cab.heading)) / DEG;
      expect(off(f[72])).toBeLessThan(-1); expect(off(last(f))).toBeGreaterThan(0.5); expect(off(last(f))).toBeLessThan(15);
    }
  });
  it('stays behind the cab in reverse', () => { const f = push(4, (c) => { go(c, -5); }); for (const q of f) expect(ahead(q)).toBeLessThan(-4); expect(Math.abs(wrapAngle(last(f).pose.heading))).toBeLessThan(0.02); });
  it('feels quick at 30 mph: lower, closer and wider, with the cab about the same size', () => {
    const at = (v: number): Frame => last(push(5, (c) => go(c, v))), size = ({ cab, pose }: Frame): number => { const t = onScreen(pose, cab, 0, 1.75, -2.2)!, b = onScreen(pose, cab, 0, 0.35, -2.4)!; return t[1] - b[1]; }, a = at(0), b = at(13.4), c = at(30);
    expect(a.pose.fov).toBeCloseTo(54, 0); expect(c.pose.fov).toBeCloseTo(70, 0); expect(b.pose.fov - a.pose.fov).toBeGreaterThan(0.8 * (c.pose.fov - a.pose.fov)); expect(b.pose.y).toBeLessThan(a.pose.y - 0.4); expect(gap(b)).toBeLessThan(gap(a) - 0.8); expect(size(b) / size(a)).toBeGreaterThan(0.85); expect(size(b) / size(a)).toBeLessThan(1.15);
  });
  it('lets the cab pull away under power and closes up under braking', () => {
    const f = push(9, (c, t, dt) => go(c, Math.max(0, c.speed + (t < 3 ? 4 : t < 6 ? 0 : t < 7.4 ? -8 : 0) * dt))), steady = gap(f[355]), near = Math.min(...f.slice(360, 430).map(gap)); expect(gap(f[178])).toBeGreaterThan(steady + 0.1); expect(near).toBeLessThan(steady - 0.12); expect(near).toBeGreaterThan(steady - 1);
  });
  it('irons out kerbs and cobbles but follows hills', () => {
    const f = push(6, (c, t) => { go(c, 9); c.y = (t > 2 && t < 4 ? 0.12 : 0) + (t > 1 ? 0.012 * Math.sin(t * 63) : 0); c.pitch = 0.03 * Math.sin(t * 40); c.roll = 0.04 * Math.sin(t * 31); }, { from: { vz: -9, speed: 9 } }); let hard = 0; for (let i = 2; i < f.length; i++) hard = Math.max(hard, Math.abs(f[i].pose.y - 2 * f[i - 1].pose.y + f[i - 2].pose.y) * 3600); expect(hard).toBeLessThan(6);
    for (let i = 70; i < f.length; i++) expect(Math.abs(f[i].pose.pitch - f[i - 1].pose.pitch) / DEG).toBeLessThan(0.08);
    for (const slope of [0.12, -0.12]) { const h = push(5, (c) => { go(c, 13); c.y = -c.z * slope; }, { map: flat({ slope }) }), level = last(push(5, (c) => go(c, 13))); expect(Math.abs(last(h).pose.y - last(h).cab.y - level.pose.y)).toBeLessThan(0.75); const p = onScreen(last(h).pose, { ...last(h).cab, pitch: Math.atan(slope) }, 0, BODY, 0)!; expect(Math.abs(p[1] - onScreen(level.pose, level.cab, 0, BODY, 0)![1])).toBeLessThan(0.12); }
    const drop = push(2, (c, t) => { go(c, 9); c.y = t > 1 ? 3 : 0; }); for (const q of drop) expect(q.pose.y - q.cab.y).toBeGreaterThan(2.4); // however far the ground moves, the camera is close behind
  });
  it('shakes only over rough ground and after a knock, and never with shake at 0', () => {
    const run = (surface: Surface, shake: number, knock = 0): CameraPose[] => push(3, (c) => { go(c, 7); c.surface = surface; }, { options: { shake }, knock }).map((q) => q.pose), off = (a: CameraPose[], b: CameraPose[], from = 0, to = a.length): number => Math.max(...a.slice(from, to).map((p, i) => Math.hypot(p.x - b[i + from].x, p.y - b[i + from].y, p.z - b[i + from].z))), calm = run(Surface.Road, 0);
    expect(off(run(Surface.Road, 1), calm)).toBe(0); expect(off(run(Surface.Setts, 0, 30000), calm)).toBe(0); const setts = off(run(Surface.Setts, 1), calm); expect(setts).toBeGreaterThan(0.001); expect(setts).toBeLessThan(0.02); expect(off(run(Surface.Setts, 0.5), calm)).toBeCloseTo(setts / 2, 3);
    const y = run(Surface.Setts, 1).map((p, i) => p.y - calm[i].y).slice(60), turns = y.filter((v, i) => i && v * y[i - 1] < 0).length / (y.length / 60); expect(turns).toBeGreaterThan(12); // a shiver, not a sway: times a second it changes sides
    const knock = run(Surface.Road, 1, 20000); expect(off(knock, calm, 30, 60)).toBeGreaterThan(0.01); expect(off(knock, calm, 30, 60)).toBeLessThan(0.08); expect(off(knock, calm, 150)).toBeLessThan(0.001);
  });

  it('looks around, stays there while parked and drifts home once driving', () => {
    const f = push(12, (c, t) => go(c, t < 6 ? 0 : 6), { look: (t) => (t > 1 && t < 3 ? { x: 0.5, y: 0.2, back: false } : AHEAD) }), eye = (t: number): number => wrapAngle(f[t * 60].pose.heading); expect(eye(2.8)).toBeCloseTo(1.4, 1); expect(eye(5.8)).toBeCloseTo(eye(3.1), 1); expect(Math.abs(eye(11.5))).toBeLessThan(0.05);
    const up = last(push(2, () => {}, { look: () => ({ x: 0, y: 1, back: false }) })), down = last(push(2, () => {}, { look: () => ({ x: 0, y: -1, back: false }) })); expect(up.pose.pitch).toBeGreaterThan(down.pose.pitch + 0.8); expect(up.pose.y).toBeLessThan(down.pose.y - 3); expect(up.pose.y).toBeGreaterThan(0.45);
  });
  it('cuts to a view from in front to look back, and cuts again when let go', () => {
    for (const mode of ['chase', 'bonnet'] as const) { const f = push(7, (c) => go(c, 10), { mode, look: (t) => ({ x: 0, y: 0, back: t > 5 && t < 6 }) }), i = f.findIndex((q) => q.t > 5), j = f.findIndex((q) => q.t >= 6); for (const q of f.slice(i, j)) { expect(ahead(q)).toBeGreaterThan(4); expect(Math.abs(wrapAngle(q.pose.heading - q.cab.heading))).toBeCloseTo(Math.PI, 3); expect(onScreen(q.pose, q.cab, 0, BODY, 0)).not.toBeNull(); } expect(ahead(f[j])).toBeCloseTo(ahead(f[i - 1]), 1); expect(f[j].pose.heading).toBeCloseTo(f[i - 1].pose.heading, 3); }
  });
  it('leaves room for the road on a portrait phone', () => {
    const at = (aspect: number): Frame => last(push(4, (c) => go(c, 8), { aspect })), tall = at(0.46), wide = at(WIDE); expect(tall.pose.fov).toBeGreaterThan(wide.pose.fov + 15); expect(tall.pose.y).toBeGreaterThan(wide.pose.y + 0.3);
    for (const s of [-1, 1]) expect(Math.abs(onScreen(tall.pose, tall.cab, s * 0.95, 0.5, -2.4, 0.46)![0])).toBeLessThan(0.9); const road = onScreen(tall.pose, tall.cab, 0, 0, 16, 0.46)!; expect(road[1]).toBeLessThan(0.5); expect(road[1]).toBeGreaterThan(onScreen(tall.pose, tall.cab, 0, 2.02, 0.59, 0.46)![1]);
  });
  it('obeys its settings', () => {
    const at = (options: CameraRigOptions): Frame => last(push(1, () => {}, { options })), a = at({}); expect(gap(at({ distance: 0.5 }))).toBeLessThan(gap(a) - 1.5); expect(gap(at({ distance: 0.5 }))).toBeGreaterThan(CAB.length / 2 + 1); expect(gap(at({ distance: 1.5 }))).toBeGreaterThan(gap(a) + 1.5); expect(at({ fov: 10 }).pose.fov).toBeCloseTo(a.pose.fov + 10, 6);
  });
  it('goes under an arch with the cab, uphill and down, forwards and backwards', () => {
    for (const [slope, tall, v] of [[0, 2.8, 9], [0.08, 2.8, 4], [0.08, 2.8, -5], [0.16, 3.4, 9], [0.24, 2.8, 5], [0.24, 3.4, -4], [-0.16, 2.8, 5]]) {
      const top = Math.max(0, 6 * slope), m = built([box(-12, -6, 12, 0, top + tall, top + 20), box(-20, -90, -5, 90, -30, 40), box(5, -90, 20, 90, -30, 40)], { slope }), name = `slope ${slope}, ${tall} m high, ${v} m/s`;
      const f = push(26 / Math.abs(v), (c) => { go(c, v); c.y = -c.z * slope; c.pitch = Math.atan(slope); }, { map: m, from: { z: v > 0 ? 12 : -16, y: (v > 0 ? -12 : 16) * slope } });
      expect(f.flatMap((q) => broken(q, 'chase', WIDE, m)).slice(0, 2), name).toEqual([]); expect(f.filter((q) => hidden(q.pose, q.cab.x, q.cab.y + 1.85, q.cab.z, m) || corners(q) < 8).length, name).toBe(0);
      expect(jolt(f), name).toBeLessThan(0.12); expect(Math.max(...f.map((q) => q.pose.y - q.cab.y)), name).toBeLessThan(5);
    }
  });
  it('stays under the slab of a bridge and the roof of an underpass, even in a Savoy turn', () => {
    // As baked: a slab is 1.3 m thick, and an underpass has its roof 4.6 m above the road however far down it is.
    for (const [street, roof] of [[5.4, 4.1], [7, 4.6]]) {
      const ground: SimMap['ground'] = (_x, _z, h, out = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 }) => Object.assign(out, { y: h + 1.4 > street ? street : 0, nx: 0, ny: 1, nz: 0, surface: Surface.Road, edge: -1 });
      const f = push(6, (c, t, dt) => { c.savoy = t > 1 && t < 2.8; c.yawRate = c.savoy ? 1.8 : 0; c.heading += c.yawRate * dt; go(c, 3); }, { map: flat({ ground }) }); expect(Math.max(...f.map((q) => q.pose.y)), `street ${street} m up`).toBeLessThan(roof - 0.2); expect(jolt(f)).toBeLessThan(0.05);
    }
  });
  it('knows a building at the top of a bank from an arch, however high above the cab its foot is', () => {
    const ground: SimMap['ground'] = (_x, z, _h, out = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 }) => Object.assign(out, { y: Math.max(0, Math.min(2.5, -(z + 3) * 1.5)), nx: 0, ny: 1, nz: 0, surface: Surface.Road, edge: -1 }), m = built([box(-20, -40, 20, -5, 2.2, 30)], { ground });
    for (const q of push(3, (c, t) => { c.heading = Math.PI + 0.3 * Math.sin(t); }, { map: m, from: { heading: Math.PI } })) { expect(broken(q, 'chase', WIDE, m)).toEqual([]); expect(q.pose.y).toBeGreaterThan(3); expect(q.pose.z).toBeGreaterThan(-4.7); }
  });
  it('takes no notice of a building under the road, even one that reaches right up to a bridge', () => {
    const m = built([box(-30, -30, 30, 30, -12, -0.1)]), a = push(2, (c) => go(c, 5)), b = push(2, (c) => go(c, 5), { map: m }); expect(b.map((q) => q.pose)).toEqual(a.map((q) => q.pose));
  });
  it('does not mistake a kerb for a bank when it is looking from low down', () => {
    const ground: SimMap['ground'] = (_x, z, _h, out = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 }) => Object.assign(out, { y: Math.max(0, z) * 0.08 + (z > 0 && Math.floor(z / 3) % 2 ? 0.12 : 0), nx: 0, ny: 1, nz: z > 0 ? -0.08 : 0, surface: Surface.Road, edge: -1 }), m = flat({ ground });
    const f = push(6, (c) => { go(c, 5); c.y = Math.max(0, c.z) * 0.08; }, { map: m, from: { z: 16, y: 1.28 }, look: () => ({ x: 0, y: 1, back: false }) }).slice(60); expect(jolt(f)).toBeLessThan(0.06); expect(Math.min(...f.map(gap))).toBeGreaterThan(5); for (const q of f) expect(broken(q, 'chase', WIDE, m)).toEqual([]);
  });
  it('does not leap when the cab ends up under the low end of a ramp', () => {
    const ground: SimMap['ground'] = (_x, z, _h, out = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 }) => Object.assign(out, { y: Math.max(0, Math.min(1.9, 1.9 + z * 0.3)), nx: 0, ny: 1, nz: 0, surface: Surface.Road, edge: -1 }), m = flat({ ground });
    const f = push(5, (c) => { go(c, -2.5); }, { map: m, from: { z: -9 } }); expect(jolt(f)).toBeLessThan(0.1); expect(Math.min(...f.map(gap))).toBeGreaterThan(4);
  });
  it('stays with the cab where the ground rises into a building', () => {
    const ground: SimMap['ground'] = (x, _z, _h, out = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 }) => Object.assign(out, { y: Math.max(0, Math.min(5, x * 0.35)), nx: 0, ny: 1, nz: 0, surface: Surface.Road, edge: -1 }), m = built([box(-9, -12, 60, 12, 3.6, 25)], { ground });
    const f = push(9, (c) => { go(c, 5); c.y = m.ground(c.x, c.z, 0).y; }, { map: m, from: { x: -20, heading: E } }); expect(Math.max(...f.map(gap))).toBeLessThan(8); expect(f.filter((q) => hidden(q.pose, q.cab.x, q.cab.y + 1.85, q.cab.z, m)).length).toBeLessThan(3); for (const q of f) expect(q.pose.y - q.cab.y).toBeLessThan(6.5);
  });
  it('comes back to the cab when it is walled in, instead of going up on the roof', () => {
    const w = new Walls(built([box(0, -10, 10, 10, -1, 20), box(-10, -10, -0.1, 10, -1, 20)])), p = { x: 0.2, y: 3, z: 0 }, home = { x: 0, y: 2.3, z: 14 }; w.gather(0, 0, 20, { x: 0, y: 0, z: 14 }); w.free(p, 0, 0.4, home); expect(p.y).toBeLessThan(3.01); expect(p.z).toBeGreaterThan(10.2); expect(w.clear(p.x, p.y, p.z)).toBeGreaterThanOrEqual(0.25);
    const q = { x: 0, y: 2.8, z: 0 }; w.map.solidsNear = () => [box(-8, -8, 8, 8, 3, 20)]; w.gather(0, 0, 9, { x: 0, y: 0, z: 0 }); w.free(q, 0, 0.4, home); expect(Math.hypot(q.x, q.z)).toBeLessThan(0.01); expect(q.y).toBeLessThan(2.71); // too close to a ceiling: down a little, not out by the door
  });

  describe('with a wall right behind the cab', () => {
    const wall = box(-10, 3.2, 10, 9, -1, 12), canopy = box(-10, -3.2, 10, 3.2, 2.9, 12);
    it('swings to the free side to look along the street, never down from above, and comes back once the cab drives off', () => {
      const m = built([wall]), rest = last(push(3, () => {})), f = push(5, () => {}, { map: m }), tight = last(f); expect(gap(tight)).toBeGreaterThan(5); expect(tight.pose.y).toBeLessThan(rest.pose.y + 0.3); expect(corners(tight)).toBe(8);
      const round = (q: Frame): number => Math.abs(wrapAngle(q.pose.heading - q.cab.heading)); expect(round(tight)).toBeGreaterThan(0.9); expect(round(tight)).toBeLessThan(1.75); expect(swing(f).rate).toBeLessThan(1.5);
      const off = push(8, (c, t) => go(c, t < 3 ? 0 : Math.min(9, 3 * (t - 3))), { map: m }); for (const q of [...f, ...off]) { expect(q.pose.pitch * 57.3).toBeGreaterThan(-47); expect(onScreen(q.pose, q.cab, 0, BODY, 0)![1]).toBeGreaterThan(-1); } expect(round(last(off))).toBeLessThan(0.05); expect(jolt(off)).toBeLessThan(0.02);
    });
    it('goes to the side that is free, and with none free stays low over the roof', () => {
      for (const s of [1, -1]) { const q = last(push(5, () => {}, { map: built([wall, box(s > 0 ? 2.2 : -12, -30, s > 0 ? 12 : -2.2, 12, -1, 12)]) })); expect((q.pose.x - q.cab.x) * s).toBeLessThan(-3); }
      for (const q of push(4, () => {}, { map: built([wall, box(2.2, -30, 12, 12, -1, 12), box(-12, -30, -2.2, 12, -1, 12)]) })) { expect(q.pose.pitch * 57.3).toBeGreaterThan(-47); expect(onScreen(q.pose, q.cab, 0, BODY, 0)![1]).toBeGreaterThan(-1); }
    });
    it('opens the lens under a low ceiling with walls on every side, so that the whole cab is in the picture', () => {
      const pen = [wall, canopy, box(2.2, -30, 12, 12, -1, 12), box(-12, -30, -2.2, 12, -1, 12)], f = push(4, (c, t) => { c.heading = 0.1 * Math.sin(t); }, { map: built(pen) }), { pose } = last(f); for (const q of f) { expect(broken(q, 'chase', WIDE, built(pen))).toEqual([]); expect(corners(q)).toBe(8); } expect(pose.fov).toBeGreaterThan(70); expect(pose.fov).toBeLessThan(90);
      // With the bumper right against the wall not even that is enough. Then the bonnet and the road matter more than the bumper.
      const jammed = last(push(2, () => {}, { map: built([box(-10, 2.55, 10, 9, -1, 12), canopy]) })); for (const [up, on] of [[1, 2.4], [0, 6]]) expect(Math.abs(onScreen(jammed.pose, jammed.cab, 0, up, on)![1])).toBeLessThan(1);
    });
    it('does not pop up when it comes out from under a low ceiling, or down when it goes under one', () => {
      const out = push(7, (c, t) => go(c, Math.min(2.7, 2 * t)), { map: built([wall, canopy]) }), porch = built([box(-10, 4, 10, 30, 2.9, 12)]), back = push(6, (c, t) => go(c, Math.max(-2.5, -2 * t)), { map: porch, from: { z: -7 } });
      for (const [name, f, m] of [['out', out, built([wall, canopy])], ['in', back, porch]] as const) { expect(Math.max(...f.slice(1).map((q, i) => Math.abs(q.pose.y - f[i].pose.y))), name).toBeLessThan(0.1); expect(jolt(f), name).toBeLessThan(0.02); expect(f.every((q) => onScreen(q.pose, q.cab, 0, BODY, 0)![1] < 1), name).toBe(true); expect(f.flatMap((q) => broken(q, 'chase', WIDE, m)).slice(0, 2), name).toEqual([]); }
      expect(last(out).pose.y).toBeGreaterThan(out[0].pose.y + 0.8); expect(last(back).pose.y).toBeLessThan(back[0].pose.y - 0.8);
    });
  });
  it('starts to come in before it swings on to the corner of a building, so that nothing is left for the last moment', () => {
    for (const side of [1, -1]) for (const turn of [0.5, 0.9, 1.6]) {
      const m = built([side > 0 ? box(-30, 3, -1.2, 30, -1, 15) : box(1.2, 3, 30, 30, -1, 15)]), drive = (c: CabState, t: number, dt: number): void => { c.yawRate = t > 0.5 && t < 0.5 + 1.5 / turn ? side * turn : 0; c.heading += c.yawRate * dt; }, f = push(4, drive, { map: m }), open = push(4, drive), name = `side ${side}, ${turn} rad/s`;
      const hit = open.findIndex((q) => room(q.pose.x, 1, q.pose.z, m) < 0.4), first = f.findIndex((q, i) => gap(open[i]) - gap(q) > 0.1); expect(hit, name).toBeGreaterThan(30); expect(hit - first, name).toBeGreaterThan(5); expect(jolt(f), name).toBeLessThan(0.1); expect(f.flatMap((q) => broken(q, 'chase', WIDE, m)).slice(0, 2), name).toEqual([]);
    }
  });
  it('treats the bank of a sunken road as a wall instead of climbing out', () => {
    const ground: SimMap['ground'] = (x, _z, _h, out = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 }) => Object.assign(out, { y: Math.abs(x) < 5 ? 0 : 5, nx: 0, ny: 1, nz: 0, surface: Surface.Road, edge: -1 });
    for (const q of push(5, (c, t) => { c.heading = Math.min(E, t); }, { map: flat({ ground }), from: { x: 1 } })) { expect(Math.abs(q.pose.x)).toBeLessThan(4.75); expect(q.pose.y).toBeLessThan(5.5); }
    // To the centimetre, or a camera that is held off by a bank would stutter along it.
    for (let edge = 3; edge < 6; edge += 0.13) { const w = new Walls(flat({ ground: (x, _z, _h, out = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 }) => Object.assign(out, { y: x < edge ? 0 : 5, nx: 0, ny: 1, nz: 0 }) })); expect(w.bank({ x: 0, y: 0, z: 0 }, 1.45, 7, 4, 0, 0.4) * 7).toBeCloseTo(edge - 0.4, 1.7); }
  });
});

describe('cameras on the cab', () => {
  it('rides above the bonnet with a third of the pitch and roll', () => {
    const at = (o: Partial<CabState>): CameraPose => last(push(2, () => {}, { mode: 'bonnet', from: o })).pose, level = at({}), tipped = at({ pitch: 0.06, roll: 0.03 }); expect(level.y).toBeCloseTo(1.27, 2); expect(level.z).toBeCloseTo(-1.32, 2); expect(level.x).toBeCloseTo(0, 6);
    expect(tipped.pitch - level.pitch).toBeCloseTo(0.02, 3); expect(tipped.roll).toBeCloseTo(0.01, 3); expect(Math.abs(at({ roll: 0.3 }).roll)).toBeLessThan(DEG); expect(level.fov).toBeCloseTo(66, 0); expect(last(push(4, (c) => go(c, 30), { mode: 'bonnet' })).pose.fov).toBeCloseTo(76, 0);
  });
  it('sits in the driving seat, on the right', () => {
    const p = last(push(1, () => {}, { mode: 'driver', from: { heading: E } })).pose; expect(p.near).toBe(0.05); expect(p.x).toBeCloseTo(0.134, 3); expect(p.y).toBeCloseTo(1.407, 3); expect(p.z).toBeCloseTo(0.411, 3); expect(p.heading).toBeCloseTo(E, 6);
  });
  it('moves the head a little: against the g, into the bend, not with the bumps, and not at all with shake at 0', () => {
    const head = (o: Partial<CabState>, shake = 1): CameraPose => last(push(2, () => {}, { mode: 'driver', from: o, options: { shake } })).pose, rest = head({}), right = head({ gLat: 0.8 }), power = head({ gLong: 0.5 }); expect(right.x).toBeLessThan(rest.x - 0.015); expect(right.x).toBeGreaterThan(rest.x - 0.07); expect(power.z).toBeGreaterThan(rest.z + 0.015); expect(power.z).toBeLessThan(rest.z + 0.07); expect(head({ gLat: 0.8, gLong: 0.5 }, 0)).toEqual(head({}, 0));
    const leant = head({ roll: 0.05 }, 0); expect(leant.x - rest.x).toBeCloseTo(1.407 * Math.sin(0.05), 2); expect(leant.y).toBeLessThan(rest.y); // right side down takes the seat to the right
    for (const side of [1, -1]) { const turn = (side * wrapAngle(last(push(3, (c, _t, dt) => { c.yawRate = side; c.steerAngle = side * 0.5; c.heading += side * dt; go(c, 6); }, { mode: 'driver', options: { shake: 1 } })).pose.heading - side * 3)) / DEG; expect(turn).toBeGreaterThan(6); expect(turn).toBeLessThan(12.01); }
    const f = push(3, (c, t) => { go(c, 9); c.y = 0.03 * Math.sin(t * 50); }, { mode: 'driver' }).slice(60), y = f.map((q) => q.pose.y); expect(Math.max(...y) - Math.min(...y)).toBeLessThan(0.02);
  });
  it('looks round as far as 150 degrees, and over the left shoulder to look back', () => {
    const eye = (look: CameraLook): number => last(push(2, () => {}, { mode: 'driver', look: () => look })).pose.heading / DEG; expect(eye({ x: 1, y: 0, back: false })).toBeCloseTo(150, 0); expect(eye({ x: -0.5, y: 0, back: false })).toBeCloseTo(-75, 0); expect(eye({ x: 0, y: 0, back: true })).toBeCloseTo(-150, 0);
  });
});

/** The grid with cars parked along both kerbs of every street, with a gap now and then. */
const full = ((): SimMap => {
  const cars = map.graph.edges.filter((e) => !e.bridge).flatMap((e) => { const p = e.pts, n = p.length - 3, l = Math.hypot(p[n] - p[0], p[n + 2] - p[2]), dx = (p[n] - p[0]) / l, dz = (p[n + 2] - p[2]) / l, at = (d: number, r: number): [number, number] => [p[0] + dx * d - dz * r, p[2] + dz * d + dx * r]; return Array.from({ length: Math.max(0, Math.floor((l - 26) / 6)) }, (_, i) => [-1, 1].filter((k) => (i * 3 + k) % 5).map((k): Solid => { const d = 14 + i * 6, r = k * (e.width / 2 + 0.3), q = [at(d + 2.2, r + 0.9), at(d + 2.2, r - 0.9), at(d - 2.2, r - 0.9), at(d - 2.2, r + 0.9)], xs = q.map((v) => v[0]), zs = q.map((v) => v[1]), y = map.terrain(...at(d, r)); return { id: 9000 + i, kind: 'parked', ring: Float32Array.from(q.flat()), minY: y, maxY: y + 1.5, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }; })).flat(); });
  return { ...map, solidsNear: (x, z, r) => [...map.solidsNear(x, z, r), ...cars.filter((s) => s.minX < x + r && s.maxX > x - r && s.minZ < z + r && s.maxZ > z - r)] };
})();

describe('cinematic camera', () => {
  it.each([
    ['empty streets', map, ['across town', 'round the houses', 'over the hill', 'over the bridge', 'down the alley and out']],
    ['streets full of parked cars', full, ['round the houses', 'over the hill', 'down the alley and out']],
  ] as const)('films a drive in shots of a few seconds that can see the cab, never the same one twice running: %s', (_where, streets, names) => {
    const seen = new Set<Shot>(); let early = 0, shots = 0, frames = 0, behind = 0;
    for (const name of names) {
      const walls = new Walls(streets), director = new Director(walls, new Chase(walls)), pose: CameraPose = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, fov: 0, near: 0 }; let shot: Shot | null = null, blind = 0; const wrong: string[] = [];
      for (const { t, cab } of reel(name)) {
        const c = cab as unknown as Drive, was = director.age; if (shot) director.step(c, WIDE, 1 / 60); else director.cut(c, WIDE); director.view(pose);
        if (!shot || director.age < was + 1 / 61) { // a cut
          if (shot) { shots++; if (was < 0.4) wrong.push(`${shot} was only a flash at ${t}`); if (shot === director.shot) wrong.push(`${shot} twice running at ${t}`); if (was > 9.1) wrong.push(`${shot} ran on until ${t}`); if (was < 3.9) early++; }
          seen.add((shot = director.shot!)); if (hidden(pose, cab.x, cab.y + 1.7, cab.z)) wrong.push(`${shot} cannot see the cab at ${t}`);
        }
        blind = hidden(pose, cab.x, cab.y + 1.9, cab.z) && hidden(pose, cab.x, cab.y + 1, cab.z) ? blind + 1 : 0; if (blind > 30) wrong.push(`${shot} goes on without the cab at ${t}`);
        const points = (shot === 'wheel' ? [onScreen(pose, cab, 0.8, 0.35, 1.49), onScreen(pose, cab, -0.8, 0.35, 1.49)] : [onScreen(pose, cab, 0, BODY, 0)]).filter((q) => q && Math.abs(q[0]) < 1 && Math.abs(q[1]) < 1); if (!points.length) wrong.push(`${shot} points the wrong way at ${t}`);
        wrong.push(...broken({ t, cab, pose }, 'cinematic').map((q) => `${shot} ${q}`)); if (room(pose.x, pose.y, pose.z, streets, () => true) < 0.15) wrong.push(`${shot} runs into something at ${t}`);
        frames++; if (hidden(pose, cab.x, cab.y + 1, cab.z, streets, (s) => opaque(s) || s.kind === 'parked')) behind++;
      }
      expect(wrong.slice(0, 3), name).toEqual([]);
    }
    expect(seen.size).toBeGreaterThanOrEqual(4); expect(early / shots).toBeLessThan(0.35); expect(behind / frames).toBeLessThan(0.05);
  });
});

it('keeps every rule in every camera while somebody drives like a lunatic', () => {
  const wrong: string[] = []; let blind = 0, chase = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const r = createRng(seed * 7919), e = r.pick(map.graph.edges.filter((q) => !q.bridge)), k = r.int(0, e.pts.length / 3 - 2) * 3, heading = Math.atan2(e.pts[k + 3] - e.pts[k], e.pts[k + 2] - e.pts[k + 5]) + (r.chance(0.5) ? Math.PI : 0), fps = r.pick([30, 60, 144]), aspect = r.pick([WIDE, WIDE, 0.46, 2.4]);
    const w = createSimWorld({ map, cab: { x: e.pts[k], z: e.pts[k + 2], heading } }), st = createStepper(w), rig = createCameraRig(map, { shake: 1, distance: r.pick([0.5, 1, 1, 1.5]) }); w.on('collision', (q) => rig.jolt(q.impulse)); let input = NO_INPUT, look = AHEAD, a = 0, b = 0, c = 0;
    while (w.time < 12) {
      if (w.time > a) { a = w.time + r.range(0.3, 2); const q = r(); input = press(q < 0.12 ? { savoy: true, steer: r.pick([-1, 1]), throttle: 0.6 } : q < 0.28 ? { reverse: true, throttle: r.range(0.3, 1), steer: r.range(-1, 1) } : q < 0.38 ? { handbrake: true, steer: r.pick([-1, 1]) } : { throttle: r.range(0.4, 1), steer: r.chance(0.4) ? 0 : r.range(-1, 1) }); }
      if (w.time > b) { b = w.time + r.range(0.5, 4); look = r.chance(0.6) ? AHEAD : { x: r.range(-1, 1), y: r.range(-1, 1), back: r.chance(0.3) }; }
      if (w.time > c) { c = w.time + r.range(3, 8); rig.mode = r.pick(['chase', 'chase', 'bonnet', 'driver', 'cinematic'] as const); if (r.chance(0.3)) { const p = r.pick(map.places.filter((q) => q.id !== 'bridge')).stop; w.placeCab(p.x, p.z, p.heading + r.range(-3, 3)); } }
      const dt = r.chance(0.03) ? r.range(0, 0.15) : 1 / fps; st.advance(dt, () => input); const f = { t: w.time, cab: st.cab, pose: rig.update(st.cab, dt, look, aspect) };
      wrong.push(...broken(f, rig.mode, aspect).map((q) => `${rig.mode} ${seed}: ${q}`)); if (rig.mode === 'chase') { chase++; if (hidden(f.pose, f.cab.x, f.cab.y + 1.9, f.cab.z)) blind++; }
    }
  }
  expect(wrong.slice(0, 5)).toEqual([]); expect(blind / chase).toBeLessThan(0.01);
});

it('hands the pose to three.js in the same conventions as the cab', () => {
  const camera = new PerspectiveCamera(50, WIDE, 1, 100), pose: CameraPose = { x: 3, y: 4, z: 5, heading: 0.7, pitch: 0.2, roll: 0.015, fov: 66, near: 0.05 }; applyCamera(pose, camera); camera.updateMatrixWorld();
  const way = camera.getWorldDirection(new Vector3()), right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion); expect([camera.position.x, camera.position.y, camera.position.z, camera.fov, camera.near]).toEqual([3, 4, 5, 66, 0.05]);
  expect(way.x).toBeCloseTo(forwardX(0.7) * Math.cos(0.2), 9); expect(way.y).toBeCloseTo(Math.sin(0.2), 9); expect(way.z).toBeCloseTo(forwardZ(0.7) * Math.cos(0.2), 9); expect(right.y).toBeLessThan(0); expect(camera.projectionMatrix.elements[5]).toBeCloseTo(1 / Math.tan(33 * DEG), 9);
});
