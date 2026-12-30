import { wrapAngle, type P3 } from '../../contracts';
import { CAB } from '../../sim/vehicle/spec';
import type { CameraPose } from './rig';
import { Spring, Swing, clamp, larger, mix, ramp, soft } from './spring';
import { CLEAR, type Walls } from './walls';

/** The cab for one small step. Its heading keeps counting past a full turn. */
export interface Drive { x: number; y: number; z: number; heading: number; pitch: number; roll: number; vx: number; vz: number; yawRate: number; steerAngle: number; gLong: number; gLat: number; savoy: boolean; jumping?: boolean }
/** What is asked of the chase camera, besides following the cab. */
export interface Wish { /** Added to its heading. */ orbit: number; /** Added to its height, as an angle. */ lift: number; /** From in front, looking back. */ back: boolean; aspect: number; distance: number; /** Extra degrees. */ fov: number; /** 1 for driving, more for a lazy film crane. */ slow: number }

/** The pivot, above the ground under the middle of the cab, and the middle of its body. */
const PIVOT = 1.45, BODY = 0.95, HALF = CAB.length / 2;
/**
 * Where the camera sits from the pivot, in metres, and its lens: standing still, at speed, and at the height of a Savoy turn. Any closer at rest and
 * 54 degrees cuts off the bumper. Any lower and the roof hides the first 10 m of road, which is where the kerbs and bollards are when parking.
 */
const REST = { back: 6.8, up: 2.65, fov: 54 }, QUICK = { back: 5.35, up: 1.52, fov: 70 }, SHOW = { back: 4.6, up: 4.1, fov: 58 };
/** How high above the pivot the camera ends up when there is no room behind the cab at all: just behind the roof, not on a mast. How steeply it may look down from there, in radians, and how wide its lens may open (half the picture at one metre). */
const OVERHEAD = 2.75, STEEP = 0.78, WIDEST = 0.93;
/** With a wall behind a cab that is hardly moving it swings to the free side instead, to look along the street: the angles it tries, and what one radian of that is worth in boom. */
const ASIDE = [0.4, 0.75, 1.1, 1.4, 1.7] as const, DEAR = 0.16;
/** The boom is this fat. It has to be more than `CLEAR`, which leaves room for shake. */
const FAT = 0.4;
/** Feelers beside the boom, in radians, and how much of what they find counts when it swings that way. */
const FEELERS = [[0.14, 0.7], [0.28, 0.45], [0.46, 0.2]] as const;
/** It also looks where it will be in so many seconds, and has to be ready a little before that: whatever it finds may be nearer than the place it looked at. */
const SOON = [[0.06, 0.06], [0.12, 0.1], [0.21, 0.18], [0.34, 0.29], [0.5, 0.44]] as const;

/** Metres the camera has had to give way: in good time, or at once if it must, and slowly back. */
class Squeeze extends Spring {
  private push = -Infinity; private rest = 0;
  /** It will have to give way this far in `t` seconds. It sets off now, with the push that gets it there on time and at rest, so that nothing is left for the last moment. */
  expect(metres: number, t: number): void { this.rest = Math.max(this.rest, metres); if (metres > this.x) this.push = Math.max(this.push, (6 * (metres - this.x)) / (t * t) - (4 * this.v) / t); }
  ease(want: number, must: number, dt: number): void {
    const { x, v, push } = this, goal = Math.max(want, must, this.rest), out = goal < x; this.push = -Infinity; this.rest = 0;
    this.step(out ? x + soft(goal - x, 2.2) : Math.max(want, x), out ? 0.65 : 0.17, dt);
    const sooner = x + v * dt + (push * dt * dt) / 2; if (sooner > this.x) { this.x = sooner; this.v = v + push * dt; }
    if (this.x < must) { this.x = must; this.v = Math.max(0, this.v); }
    if (this.x < 0) this.settle(0);
  }
}
/** Camera on a stick: the usual one behind the cab, or the one in front of it for looking back. */
class Boom {
  readonly in = new Squeeze(); readonly down = new Squeeze(); readonly up = new Squeeze();
  /** Extra pitch, to keep the near end of the cab in the picture, and extra lens, when it takes that to get the whole cab in. */ readonly nod = new Spring(); readonly wide = new Spring();
  x = 0; y = 0; z = 0; heading = 0; pitch = 0; /** 1 at full length, 0 right above the cab. */ length = 1; /** Half the height of the picture at one metre. */ lens = 1;
}

export class Chase {
  private readonly yaw = new Swing(); private readonly slide = new Spring(); private readonly bend = new Spring();
  private readonly px = new Spring(); private readonly pz = new Spring(); private readonly rise = new Spring(); private readonly climb = new Spring(); private readonly slope = new Spring();
  private readonly quick = new Spring(); private readonly cue = new Spring(); private readonly show = new Spring(); private readonly grace = new Spring(); private readonly leanBack = new Spring(); private readonly leanIn = new Spring();
  /** How far round to the side it has swung to get away from a wall, which side that is, and how far it means to go. */ private readonly aside = new Swing(); private side = 1; private around = 0;
  private readonly behind = new Boom(); private readonly front = new Boom(); private lookingBack = false;
  /** The point the camera turns about, on the ground. */ private readonly pivot = { x: 0, y: 0, z: 0 };
  constructor(private readonly walls: Walls) {}

  /** How much of its boom the camera has, 1 when nothing is in the way. */
  length(back: boolean): number { return (back ? this.front : this.behind).length; }
  where(back: boolean, out: P3): void { const b = back ? this.front : this.behind; out.x = b.x; out.y = b.y; out.z = b.z; }
  /** Straight to where it should be, already moving with the cab. */
  cut(c: Drive, w: Wish): void { this.px.settle(c.x, c.vx); this.pz.settle(c.z, c.vz); this.lookingBack = false; this.step(c, w, 0); }

  view(w: Wish, out: CameraPose): void {
    const b = w.back ? this.front : this.behind, t = b.lens;
    out.x = b.x; out.y = b.y; out.z = b.z; out.heading = b.heading; out.pitch = b.pitch; out.roll = 0; out.fov = (Math.atan(t) * 360) / Math.PI;
    out.near = Math.min(0.15, (CLEAR * 0.95) / Math.sqrt(1 + t * t * (1 + w.aspect * w.aspect))); // its corners stay inside the room the camera is sure of
  }

  /** Everything that follows the cab, then the booms. `dt` 0 settles it all at once: that is for `cut`. */
  step(c: Drive, w: Wish, dt: number): void {
    const go = (s: Spring, goal: number, time: number): number => { if (dt) s.step(goal, time * w.slow, dt); else s.settle(goal); return s.x; };
    const { walls, pivot } = this, fx = Math.sin(c.heading), fz = -Math.cos(c.heading), pace = Math.hypot(c.vx, c.vz);
    // Which way it is going, measured at the back axle: that only moves sideways when the cab slides.
    const along = c.vx * fx + c.vz * fz, across = -c.vx * fz + c.vz * fx + CAB.rear * c.yawRate, drift = Math.atan2(across, along);
    // The Savoy turn, until the camera has caught up with the cab. `show` lifts the camera as the cab swings away from it, so a nudge into a parking space does not. `grace` is quicker, and turns every hard push into a gentle one.
    const togo = dt ? Math.abs(this.yaw.x - c.heading) : 0, spin = c.savoy ? ramp(Math.abs(c.yawRate), 0.3, 1) * ramp(togo, 0.12, 0.6) : 0, hold = this.show.x > 0.3 ? ramp(togo, 0.3, 0.8) : 0, cue = go(this.cue, Math.max(spin, hold), 0.16);
    const show = go(this.show, cue, cue > this.show.x ? 0.32 : 0.6), grace = go(this.grace, c.savoy && pace > 0.3 ? 1 : hold, 0.1);
    const slide = go(this.slide, 0.6 * drift * ramp(pace, 2, 7) * ramp(Math.cos(drift), -0.2, 0.5), 0.15);
    // Look into the bend: slowly in, so the cab is seen to turn first, and quickly out, so the view is straight again when the road is.
    const into = (1 - grace) * ramp(along, 0.3, 3) * soft(0.12 * c.yawRate + 0.45 * c.steerAngle, 0.45), bend = go(this.bend, into, Math.abs(into) > Math.abs(this.bend.x) && into * this.bend.x >= 0 ? 0.35 : 0.15);
    go(this.quick, 1 - Math.exp(-0.8 * (pace / 8) ** 2), 0.55);

    const goal = c.heading + slide + bend, time = mix(0.65, 0.55, grace) * w.slow, level = 0.65 * (1 - grace);
    if (dt) {
      // Spun right round faster than the camera cares to follow: forget the extra lap.
      const off = goal - this.yaw.x; if (Math.abs(off) > (Math.abs(c.yawRate) > 0.6 ? 2 : 1.15) * Math.PI) this.yaw.x += Math.sign(off) * 2 * Math.PI;
      this.yaw.swing(goal, time, level, mix(2.1, 1.7, grace), mix(9, 3.2, grace), dt);
    } else this.yaw.settle(goal, clamp(c.yawRate, -1.5, 1.5), time * (1 - level));

    // Kerbs and cobbles vanish, hills and bridges do not: the slope of the road says how fast to climb.
    const here = walls.ground(c.x, c.z, c.y), climb = go(this.climb, clamp(-(here.nx * c.vx + here.nz * c.vz) / here.ny, -4, 4), 0.25), lag = 0.3 * w.slow;
    // Hold the camera over the road during a jump so we see daylight under the wheels.
    // A raised bridge can be several metres above the original map. Follow that lift.
    const height = c.jumping ? clamp(here.y, c.y - 1.12, c.y) : c.y;
    if (dt) this.rise.step(height, lag, dt); else this.rise.settle(height, climb, lag);
    pivot.y = height + soft(this.rise.x + climb * lag - height, 0.4);
    const sx = Math.sin(this.yaw.x), sz = -Math.cos(this.yaw.x), soon = walls.ground(c.x + c.vx * 0.3, c.z + c.vz * 0.3, c.y);
    go(this.slope, clamp(-(soon.nx * sx + soon.nz * sz) / soon.ny, -0.25, 0.25), 0.35);

    // The pivot rides on the cab but takes a moment to notice a change of pace. In a Savoy turn it leans to the middle of the circle, so the street swings round less.
    // How far is smoothed as the driver sees it, back and to the side: it turns with the cab, but a knock that stops the cab dead does not throw the camera.
    if (dt) { this.px.track(c.x, 0.44 * w.slow, dt); this.pz.track(c.z, 0.44 * w.slow, dt); }
    const ox = this.px.x - c.x, oz = this.pz.x - c.z, o = Math.hypot(ox, oz), keep = o > 1e-6 ? soft(o, 0.85) / o : 1, half = c.savoy ? (0.5 * show * c.yawRate) / (c.yawRate * c.yawRate + 0.5) : 0;
    const leanBack = go(this.leanBack, half * (across - CAB.rear * c.yawRate), 0.3), leanIn = go(this.leanIn, half * along, 0.3);
    pivot.x = c.x + ox * keep - fx * leanBack - fz * leanIn; pivot.z = c.z + oz * keep - fz * leanBack + fx * leanIn;

    walls.gather(c.x, c.z, 9 * Math.max(1, w.distance) + pace * 0.4, c);
    this.dodge(c, w, dt, pace); this.place(this.behind, c, w, dt);
    if (w.back) this.place(this.front, c, w, this.lookingBack ? dt : 0);
    this.lookingBack = w.back;
  }

  /** A wall where the boom would be, and the cab is hardly moving: which way round is there room? Buses do not count, they drive off again. */
  private dodge(c: Drive, w: Wish, dt: number, pace: number): void {
    const { walls, pivot } = this, back = REST.back * w.distance, eye = c.y + PIVOT, y = pivot.y + PIVOT + REST.up * mix(1, w.distance, 0.5), yaw = this.yaw.x;
    const room = (a: number): number => walls.reach(c.x, eye, c.z, c.x - Math.sin(yaw + a) * back, y, c.z + Math.cos(yaw + a) * back, FAT, true), slow = 1 - ramp(pace, 1.5, 4), here = slow > 0 ? room(0) : 1, need = slow * ramp(1 - here, 0.3, 0.62);
    if (need > 0) {
      let best = here, angle = 0; for (const s of [1, -1]) for (const a of ASIDE) { const v = room(s * a) - DEAR * a + (s === this.side ? 0.12 * ramp(Math.abs(this.aside.x), 0, 0.3) : 0); if (v > best + 0.05) { best = v; angle = s * a; } }
      // It changes sides only on the way out, never half way round.
      if (angle && (Math.abs(this.aside.x) < 0.1 || Math.sign(angle) === this.side)) { this.side = Math.sign(angle); this.around = Math.abs(angle); }
    }
    const goal = w.orbit ? this.aside.x : this.side * this.around * need; if (dt) this.aside.swing(goal, 0.75 * w.slow, 0, 1.25, 3.2, dt); else this.aside.settle(goal);
  }

  /** Where one camera stands. */
  private place(b: Boom, c: Drive, w: Wish, dt: number): void {
    const { walls, pivot } = this, quick = this.quick.x, show = this.show.x, sign = b === this.front ? -1 : 1, yaw = this.yaw.x + w.orbit + (sign > 0 ? this.aside.x : 0), fx = Math.sin(yaw) * sign, fz = -Math.cos(yaw) * sign, thin = clamp((1.3 - w.aspect) / 0.8, 0, 1);
    // Where it would like to be. On a hill the whole boom tilts, most of the way.
    const slope = this.slope.x * Math.cos(w.orbit) * sign; let back = mix(mix(REST.back, QUICK.back, quick), SHOW.back, show), up = mix(mix(REST.up, QUICK.up, quick), SHOW.up, show) + 0.5 * thin;
    back = (HALF + (back - HALF) * w.distance) * (1 + 0.1 * thin); up *= mix(1, w.distance, 0.5);
    const arm = Math.hypot(back, up), angle = clamp(Math.atan2(up, back) + w.lift, -0.17, 1.3) - Math.atan(slope) * 0.7; back = arm * Math.cos(angle); up = arm * Math.sin(angle);
    const eye = c.y + PIVOT, tx = pivot.x - fx * back - c.x, tz = pivot.z - fz * back - c.z, whole = Math.hypot(tx, tz) || 1e-6, high = pivot.y + PIVOT + up;
    if (!dt) b.down.settle(Math.max(0, high - walls.under(c, CAB.height, tx, tz)));
    const goal = high - b.down.x, ty = goal + clamp(walls.floor(c.x + tx, c.z + tz, c.y) + 0.5 - goal, 0, 0.5); // a kerb in front of a low camera is no bank
    // A fat ray to it, feelers on the side it swings to, and rays for where it is about to be. A wall alongside is no reason to come in.
    const short = (turn: number, dx: number, dz: number): number => { const s = Math.sin(turn), k = Math.cos(turn), x = c.x + dx, z = c.z + dz; return whole * (1 - walls.reach(x, eye, z, x + tx * k - tz * s, ty, z + tz * k + tx * s, FAT)); };
    const must = Math.max(short(0, 0, 0), whole * (1 - walls.bank(c, PIVOT, tx, ty, tz, FAT))), heading = yaw + (sign < 0 ? Math.PI : 0), swing = dt ? wrapAngle(heading - b.heading) / dt : 0, heed = ramp(Math.abs(swing), 0.05, 0.7), road = walls.reach(c.x, eye, c.z, c.x + c.vx * 0.4, eye, c.z + c.vz * 0.4, 1) * 0.4; let want = must;
    if (heed) for (const [a, share] of FEELERS) want = Math.max(want, heed * share * short(Math.sign(swing) * a, 0, 0));
    if (dt) { for (const [t, by] of SOON) { const m = Math.min(t, road); b.in.expect(short(swing * t, c.vx * m, c.vz * m), by); } b.in.ease(want, must, dt); } else b.in.settle(must);
    const k = b.length = clamp(1 - b.in.x / whole, 0, 1), x = c.x + tx * k, z = c.z + tz * k, vx = dt && (x - b.x) / dt, vz = dt && (z - b.z) / dt;
    // It slides up as it comes in, and ducks under bridges: down before it gets there, gently up again once it is out.
    b.x = x; b.z = z; b.y = high + Math.max(0, OVERHEAD - up) * (1 - k * k) ** 1.3;
    const duck = Math.max(0, b.y - walls.under(c, CAB.height, tx * k, tz * k));
    if (dt) { if (Math.hypot(vx, vz) < 40) for (const [t, by] of SOON) b.down.expect(b.y - walls.ceiling(x + vx * t, z + vz * t, c.y) + CLEAR + 0.1, by); b.down.ease(duck, duck, dt); } else b.down.settle(duck); // any faster than that and it has been pushed, not swung
    // It is never inside the cab, nor in the ground: when it is low it rises before it gets to a kerb.
    const dx = x - c.x, dz = z - c.z, sin = Math.sin(c.heading), cos = Math.cos(c.heading), beside = Math.max(Math.abs(dx * sin - dz * cos) - HALF, Math.abs(dx * cos + dz * sin) - CAB.width / 2);
    b.y = Math.max(b.y - b.down.x, c.y + 2.4 * ramp(0.9 - beside, 0, 0.5)); b.heading = heading;
    const sink = walls.floor(x, z, c.y) + 0.5 - b.y, lift = Math.max(0, sink);
    if (dt) { if (sink > -0.6) for (const [t, by] of SOON) b.up.expect(walls.floor(x + vx * t, z + vz * t, c.y) + 0.5 - b.y, by); b.up.ease(lift, lift, dt); } else b.up.settle(lift);
    b.y += b.up.x;
    this.aim(b, w, dt, yaw - c.heading, slope, -dx * fx - dz * fz, (pivot.x - x) * fx + (pivot.z - z) * fz, Math.max(STEEP, angle + 0.08));
  }

  /** How far down it looks and through which lens, with the cab turned by `turn` in the picture and its middle `away` metres in front of the camera, and the pivot `ahead`. Never much steeper than `steep`: with a wall behind it looks over the roof along the street, not down on it. */
  private aim(b: Boom, w: Wish, dt: number, turn: number, slope: number, away: number, ahead: number, steep: number): void {
    const show = this.show.x, k = b.length, drop = b.y - this.pivot.y; b.lens = Math.tan(((mix(mix(REST.fov, QUICK.fov, this.quick.x), SHOW.fov, show) + 8 * (1 - k) + w.fov) * Math.PI) / 360);
    steep = Math.max(steep, Math.atan2(drop - BODY, Math.max(0.05, away)) - Math.atan(b.lens * 0.8)); // but the middle of the cab stays in the picture
    if (w.aspect < 1.3) { b.lens *= Math.sqrt(1.3 / w.aspect); if (b.lens > 0.75) b.lens = 0.75 + soft(b.lens - 0.75, 0.35); }
    // The angles down to the top of the far end of the cab and to the bottom of its near end, or its roof when the camera is above that. The lens opens until both fit.
    const half = Math.hypot(2.5 * Math.cos(turn), 1.2 * Math.sin(turn)) + 0.35 * Math.sin(2 * turn) ** 2, to = (height: number, along: number): number => Math.atan2(drop - height - slope * along, away + along);
    const far = to(1.85, half), near = Math.max(to(0.3, -half), to(1.85, -half)), wide = clamp(Math.tan((near - far) / 2) / 0.93, b.lens, Math.max(b.lens, WIDEST)) - b.lens;
    if (dt) b.wide.step(wide, 0.25, dt); else b.wide.settle(wide);
    b.lens += b.wide.x;
    // Keep the cab at the same height in the picture whatever the boom has had to do, and its near end off the bottom edge, unless that costs the far end.
    const middle = Math.atan2(drop - BODY, Math.max(0.05, ahead)) - Math.atan(b.lens * mix(0.05, mix(0.3, 0.1, show), ramp(k, 0.2, 0.9))), edge = Math.atan(b.lens * 0.93), nod = -larger(-larger(middle, near - edge, 0.03), -far - edge, 0.03) - middle;
    if (dt) b.nod.step(nod, 0.16, dt); else b.nod.settle(nod);
    b.pitch = larger(-middle - b.nod.x, -steep, 0.12);
  }
}
