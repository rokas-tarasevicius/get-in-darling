import type { P3 } from '../../contracts';
import type { Drive, Wish } from './chase';
import type { CameraLook, CameraPose } from './rig';
import { Spring, clamp, mix, ramp, soft } from './spring';
import type { Walls } from './walls';

const DEG = Math.PI / 180;
/** Metres right, up and ahead of the middle of the cab. The bonnet camera stands just in front of the windscreen, which is 1.17 m ahead at this height. */
const BONNET = [0, 1.27, 1.32] as const, EYE = [0.411, 1.407, 0.134] as const;
/** The horizon never tips further than this. */
export const LEVEL = 0.95 * DEG;

/** A point fixed to the cab, in the world: the same rotation as `rotation.set(pitch, -heading, -roll, 'YXZ')`. */
export function mounted(c: Drive, pitch: number, roll: number, right: number, up: number, ahead: number, out: P3): void {
  const x = right * Math.cos(roll) + up * Math.sin(roll), y1 = up * Math.cos(roll) - right * Math.sin(roll), y = y1 * Math.cos(pitch) + ahead * Math.sin(pitch), a = ahead * Math.cos(pitch) - y1 * Math.sin(pitch);
  out.x = c.x + x * Math.cos(c.heading) + a * Math.sin(c.heading); out.y = c.y + y; out.z = c.z + x * Math.sin(c.heading) - a * Math.cos(c.heading);
}

/** Cameras that ride on the cab: the bonnet, and the driver's head. */
export class Onboard {
  private readonly rise = new Spring(); private readonly climb = new Spring(); private readonly slope = new Spring(); private readonly nod = new Spring(); private readonly tip = new Spring(); private readonly quick = new Spring();
  private readonly turn = new Spring(); private readonly tilt = new Spring(); private readonly bend = new Spring(); private readonly swayX = new Spring(); private readonly swayZ = new Spring(); private readonly lean = new Spring();
  private readonly at: P3 = { x: 0, y: 0, z: 0 };
  constructor(private readonly walls: Walls) {}

  /** `dt` 0 is a cut. `move` scales everything the head does by itself. */
  step(c: Drive, driver: boolean, look: CameraLook, move: number, dt: number): void {
    const go = (s: Spring, goal: number, time: number): number => { if (dt) s.step(goal, time, dt); else s.settle(goal); return s.x; };
    const g = this.walls.ground(c.x, c.z, c.y), fx = Math.sin(c.heading), fz = -Math.cos(c.heading), pace = Math.hypot(c.vx, c.vz), along = c.vx * fx + c.vz * fz;
    const slope = go(this.slope, clamp(-(g.nx * fx + g.nz * fz) / g.ny, -0.3, 0.3), 0.2), climb = go(this.climb, clamp(-(g.nx * c.vx + g.nz * c.vz) / g.ny, -4, 4), 0.2);
    // Follow the road all the way, but only a third of what the springs of the cab add to it.
    const road = Math.atan(slope), nod = go(this.nod, road + (c.pitch - road) / 3, 0.07), tip = go(this.tip, c.roll / 3, 0.07);
    go(this.quick, 1 - Math.exp(-0.8 * (pace / 8) ** 2), 0.55);
    if (driver) mounted(c, c.pitch, c.roll, ...EYE, this.at); else mounted(c, nod, tip, ...BONNET, this.at);
    if (dt) this.rise.step(this.at.y, 0.14, dt); else this.rise.settle(this.at.y, climb, 0.14);
    this.at.y += soft(this.rise.x + climb * 0.14 - this.at.y, driver ? 0.035 : 0.06);
    // The driver looks over the left shoulder: the glass is on that side.
    const back = driver && look.back;
    go(this.turn, back ? -150 * DEG : clamp(look.x, -1, 1) * (driver ? 150 : 90) * DEG, back ? 0.1 : 0.14); go(this.tilt, back ? 0 : clamp(look.y, -1, 1) * 32 * DEG, 0.14); go(this.lean, back ? 1 : 0, 0.12);
    go(this.bend, driver ? move * ramp(along, 0.3, 4) * soft(0.3 * c.yawRate + 0.25 * c.steerAngle, 12 * DEG) : 0, 0.3);
    go(this.swayX, driver ? -move * soft(c.gLat * 0.05, 0.05) : 0, 0.18); go(this.swayZ, driver ? -move * soft(c.gLong * 0.06, 0.05) : 0, 0.18);
  }

  view(c: Drive, driver: boolean, w: Wish, out: CameraPose): void {
    const right = this.swayX.x - 0.13 * this.lean.x, ahead = this.swayZ.x + 0.04 * this.lean.x, sin = Math.sin(c.heading), cos = Math.cos(c.heading);
    out.x = this.at.x + right * cos + ahead * sin; out.y = this.at.y; out.z = this.at.z + right * sin - ahead * cos;
    // The road slopes up ahead and so down behind.
    const turn = this.turn.x + this.bend.x; out.heading = c.heading + turn; out.pitch = this.nod.x * Math.cos(turn) + this.tilt.x - (driver ? 3.5 : 3) * DEG; out.roll = soft(this.tip.x, LEVEL);
    let t = Math.tan(((driver ? mix(64, 68, this.quick.x) : mix(66, 76, this.quick.x)) + w.fov) * DEG / 2);
    if (w.aspect < 1.3) t = Math.min(1.1, t * (1.3 / w.aspect) ** 0.35);
    out.fov = (2 * Math.atan(t)) / DEG; out.near = driver ? 0.05 : 0.1;
  }
}
