import { wrapAngle, type CabState } from '../../contracts';
import { steerFor, steerLock } from '../vehicle/steering';
import { CAB } from '../vehicle/spec';
import { MID, STEP, nearest, type Path } from './path';

export const DT = 1 / 60;
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** A sideways departure from the path: from one offset to another between two places, with no jerk at either end. Right is positive. */
export interface Shift { from: number; to: number; s0: number; s1: number }
export const NO_SHIFT: Shift = { from: 0, to: 0, s0: 0, s1: 1 };
export const shiftAt = (f: Shift, s: number): number => { const t = clamp((s - f.s0) / (f.s1 - f.s0), 0, 1); return f.from + (f.to - f.from) * t * t * t * (t * (t * 6 - 15) + 10); };
export const slopeAt = (f: Shift, s: number): number => { const l = f.s1 - f.s0, t = (s - f.s0) / l; return t <= 0 || t >= 1 ? 0 : ((f.to - f.from) / l) * 30 * t * t * (t - 1) * (t - 1); };
export const bendOf = (f: Shift, s: number): number => { const l = f.s1 - f.s0, t = (s - f.s0) / l; return t <= 0 || t >= 1 ? 0 : ((f.to - f.from) / (l * l)) * 60 * t * (2 * t - 1) * (t - 1); };

/** Time from turning the wheel to the cab answering, seconds: how far ahead to read the road. */
const lag = (v: number): number => 0.08 + 0.003 * v;
/** How fast the front wheels can be swung, rad/s. */
const SWING = 3.2;
/** Bands of speed, m/s, and how much more lock than `steerFor` says the cab needs in each to begin with. Measured on dry road; the rest is learnt on the move. */
const BANDS = [0, 5, 10, 16, 24], EXTRA = [0, 0, -0.1, -0.2, -0.28];

/** Hands on the wheel. Knows where the cab is along a path and works out the steering that keeps it there, forwards or in reverse. */
export class Hands {
  /** Metres along the path of the middle of the rear axle, and how far right of the line it is. */ s = 0; lat = 0;
  /** Angle between where the cab is going and where the path goes. */ err = 0;
  private wanted = 0; private readonly extra = [...EXTRA];

  /** Finds the cab on a new path. */
  start(path: Path, cab: CabState, s?: number): void {
    const x = cab.x - Math.sin(cab.heading) * MID, z = cab.z + Math.cos(cab.heading) * MID;
    this.s = s ?? nearest(path, x, z, 0, path.n - 1, 4) * STEP; this.wanted = cab.yawRate; this.locate(path, cab, 1); this.locate(path, cab, 1);
  }
  /** Slides `s` to the point of the path beside the rear axle. */
  locate(path: Path, cab: CabState, dir: 1 | -1, shift: Shift = NO_SHIFT): void {
    const sh = Math.sin(cab.heading), ch = Math.cos(cab.heading), x = cab.x - sh * MID, z = cab.z + ch * MID;
    const f = clamp(this.s / STEP, 0, path.n - 1.001), i = f | 0, t = f - i, h = path.h[i] + (path.h[i + 1] - path.h[i]) * t, ex = x - path.x[i] - (path.x[i + 1] - path.x[i]) * t, ez = z - path.z[i] - (path.z[i + 1] - path.z[i]) * t;
    const over = this.s - f * STEP, tx = Math.sin(h), tz = -Math.cos(h), lat = ex * -tz + ez * tx, bend = path.k[i]; // `over`: past the end, where the path carries on straight
    this.s += clamp((ex * tx + ez * tz - over) / clamp(1 - bend * lat, 0.4, 2.5), -2, 2); this.lat = lat;
    // Which way the rear axle is really moving: with tyres that slip it is not quite where the cab points.
    const vx = cab.vx - MID * cab.yawRate * ch, vz = cab.vz - MID * cab.yawRate * sh, go = (vx * sh - vz * ch) * dir, across = (vx * ch + vz * sh) * dir, sure = clamp((go - 0.6) / 1.5, 0, 1);
    this.err = wrapAngle(cab.heading + (dir < 0 ? Math.PI : 0) + sure * Math.atan2(across, Math.max(go, 0.6)) - h - Math.atan(slopeAt(shift, this.s)));
  }
  /** Steering input for this tick. */
  steer(path: Path, cab: CabState, dir: 1 | -1, mu: number, shift: Shift): number {
    const v = Math.abs(cab.speed), late = lag(v), soon = path.k[clamp(Math.round((this.s + v * (late + 0.3)) / STEP), 0, path.n - 1)] * dir;
    // Swinging the wheels right over takes a while, so start half of that early.
    const ahead = this.s + v * (late + 0.5 * Math.min(0.35, Math.abs(Math.atan(CAB.wheelbase * soon) - cab.steerAngle) / SWING)), f = clamp(ahead / STEP, 0, path.n - 1.001), i = f | 0, reach = Math.max(2.2, v * 0.6), e0 = shiftAt(shift, this.s), k0 = path.k[clamp(Math.round(this.s / STEP), 0, path.n - 1)];
    const kp = path.k[i] + (path.k[i + 1] - path.k[i]) * (f - i), bend = kp / clamp(1 - kp * e0, 0.5, 2) + bendOf(shift, ahead), turning = cab.yawRate;
    // Where things will stand once the wheels have turned.
    const err = this.err + (turning - v * k0) * late, off = this.lat - e0 + v * late * Math.sin(this.err);
    const aim = -clamp(off / (2 * reach), -0.6, 0.6), k = clamp(bend + (2 / reach) * (aim - err), -0.75, 0.75);
    this.wanted += (v * k - this.wanted) * Math.min(1, DT / late); const miss = this.wanted - turning;
    let b = 0; while (b < BANDS.length - 2 && v > BANDS[b + 1]) b++; const t = clamp((v - BANDS[b]) / (BANDS[b + 1] - BANDS[b]), 0, 1), { extra } = this;
    const ask = (k * (1 + extra[b] + (extra[b + 1] - extra[b]) * t) + (0.25 * miss) / Math.max(2, v)) * dir, steer = this.gripped(steerFor(ask, v, mu), cab, dir, mu);
    if (v > 2 && Math.abs(this.wanted) > 0.1 && Math.abs(steer) < 0.96) { const g = clamp(miss / this.wanted, -0.5, 0.5) * DT * Math.min(1, Math.abs(this.wanted) * 3); extra[b] = clamp(extra[b] + g * (1 - t), -0.45, 0.4); extra[b + 1] = clamp(extra[b + 1] + g * t, -0.45, 0.4); }
    return steer;
  }
  /** Front tyres grip best about 8 degrees off the way they are going. Past that, more lock only scrubs, so do not ask for it. */
  private gripped(steer: number, cab: CabState, dir: 1 | -1, mu: number): number {
    if (dir < 0 || cab.speed < 3) return steer; const sh = Math.sin(cab.heading), ch = Math.cos(cab.heading), way = Math.atan2(cab.vx * ch + cab.vz * sh + CAB.front * cab.yawRate, cab.speed), lock = steerLock(cab.speed, mu);
    return clamp(steer, Math.min(0, (way - BEST) / lock), Math.max(0, (way + BEST) / lock));
  }
}
const BEST = 0.14;

/** First guess at what the pedals do, m/s2: full throttle from rest, its power over mass, lifting off, full brake. Feedback corrects the rest. */
const PEDAL = { push: 6, power: 50, lift: 1.3, brake: 8.8 }, FEATHER = 0.06;

/** Feet on the pedals: turns a wanted acceleration into throttle and brake, smoothly, and learns what is missing from how the speed answers. */
export class Feet {
  throttle = 0; brake = 0; /** The acceleration being asked for now, after smoothing. */ asked = 0;
  private speed = 0; private sum = 0; private lifted = false;
  reset(v: number): void { this.asked = 0; this.speed = v; this.sum = 0; }
  /** `v` is speed the way we mean to go. `jerk` is how fast the wanted acceleration may change, m/s3. `most` and `least` are what the tyres can do now, `slip` how much they are sliding and `turning`, 0 to 1, how much of their grip a bend is using: sliding while braking in a straight line is no reason to let go. */
  press(v: number, want: number, jerk: number, power: number, brakes: number, least = -9, most = 7, slip = 0, turning = 0): void {
    if (v < 0.15 && this.asked < -0.3) this.asked = -0.3; // stopped: forget how hard we braked, or it would hold us back when it is time to go
    this.asked += clamp(want - this.asked, -jerk * (want < -4 ? 4 : 1) * DT, jerk * (this.asked < 0 ? 1.6 : 1) * DT);
    this.speed = clamp(this.speed + this.asked * DT, v - 0.5, v + 0.5); const miss = this.speed - v;
    this.sum = clamp(this.sum + miss * DT * 2.5, -1.6, 1.6);
    const a = clamp(this.asked + 2.2 * miss + this.sum, least, most), full = Math.min(PEDAL.push, PEDAL.power / Math.max(1, v)) * power, roll = 0.2 + 0.0004 * v * v, ease = clamp(1 - 1.3 * (slip - 0.12), 0.15, 1);
    if (slip > 0.2) this.sum *= 1 - 3 * DT;
    // What the wheels must do. Lifting off bites all at once, so either lift right off and brake for the rest, or keep a feather of power on and lean on the brake.
    const push = a + roll, lift = PEDAL.lift * clamp(v / 3, 0, 1); this.lifted = v > 1 && -push > lift * 0.5 + (this.lifted ? -0.15 : 0.15);
    this.throttle = this.lifted ? 0 : clamp(push / full, FEATHER, 1) * ease; this.brake = clamp(((this.lifted ? -lift : FEATHER * full) - push) / (PEDAL.brake * brakes), 0, 1) * (1 - Math.min(0.6, 1 - ease) * Math.min(1, turning * 2.5));
  }
  /** Stand still, foot on the brake. */
  hold(): void { this.throttle = 0; this.brake = 0.45; this.asked = 0; this.speed = 0; this.sum = 0; }
}

/** The speed from which braking at `b` comes to rest in `d` metres, easing off the pedal for the last `soft` seconds. */
export const stopSpeed = (d: number, b: number, soft: number): number => (d <= 0 ? 0 : Math.sqrt(b * b * soft * soft + 2 * b * d) - b * soft);
