/** How a key, which is only ever up or down, moves a pedal or the wheel: quickly to a useful amount, then more slowly the rest of the way. */
export interface Ramp { /** Reached after `kneeTime` seconds. */ knee: number; kneeTime: number; /** Seconds from nothing to full. */ full: number; /** Seconds from full back to nothing. */ release: number }
export const ACCELERATE: Ramp = { knee: 0.7, kneeTime: 0.06, full: 0.25, release: 0.08 };
/** A dab is a stop the passenger likes, and a held key is a real one, but not from the first instant: most stops in town are from 20 mph. */
export const BRAKE: Ramp = { knee: 0.45, kneeTime: 0.06, full: 0.8, release: 0.08 };

/** Where the ramp stands `dt` seconds after `v`. Exact for any frame length, so a key feels the same at 30 Hz and at 144 Hz. */
export function rampKey(v: number, held: boolean, dt: number, r: Ramp): number {
  if (!held) return Math.max(0, v - dt / r.release);
  if (v < r.knee) {
    const rate = r.knee / r.kneeTime, left = (r.knee - v) / rate;
    if (dt <= left) return v + dt * rate;
    v = r.knee; dt -= left;
  }
  return Math.min(1, v + (dt * (1 - r.knee)) / (r.full - r.kneeTime));
}

/** Seconds a held key takes from the centre to full lock: quick at a crawl, calmer at speed (m/s). */
export const lockTime = (speed: number): number => { const v = Math.abs(speed); return v < 2 ? 0.22 : v < 13 ? 0.22 + ((v - 2) * 0.08) / 11 : Math.min(0.5, 0.3 + ((v - 13) * 0.2) / 14); };
/** The first part of the travel takes the same time at any speed, so a tap is always the same small correction. */
const TAP = { knee: 0.3, kneeTime: 0.08 }, CENTRE_TIME = 0.14;

/** The virtual stick `dt` seconds on, while the keys ask for `want`: -1 left, 0 straight, 1 right. Letting go and changing sides both come back to the centre at the quicker rate. */
export function turnWheel(stick: number, want: number, speed: number, dt: number): number {
  if (stick && Math.sign(stick) !== want) {
    const back = Math.abs(stick) * CENTRE_TIME;
    if (dt < back) return stick - (Math.sign(stick) * dt) / CENTRE_TIME;
    stick = 0; dt -= back;
  }
  return want && want * rampKey(Math.abs(stick), true, dt, { ...TAP, full: lockTime(speed), release: CENTRE_TIME });
}

/** Few sticks quite reach the end of their travel. */
const OUTER = 0.06;
const travel = (v: number, dead: number, outer: number): number => Math.max(0, Math.min(1, (Math.abs(v) - dead) / (1 - dead - outer)));
/** A stick or thumb, -1 to 1: nothing around the middle, full just before the end, finer near the centre. Time plays no part, so there is no lag. `bite` is how much of it comes at once: less is lazier, and full lock stays where it is. */
export const shapeStick = (v: number, dead: number, outer = OUTER, bite = 0.6): number => { const t = travel(v, dead, outer); return Math.sign(v) * t * (bite + (1 - bite) * t * t); };
/** The looking stick: a round dead zone, so a diagonal look is not pulled on to an axis. */
export const shapeLook = (x: number, y: number, dead: number): { x: number; y: number } => { const m = Math.hypot(x, y), k = m > dead ? travel(m, dead, OUTER) / m : 0; return { x: x * k, y: y * k }; };
