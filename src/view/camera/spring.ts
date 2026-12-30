export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 0 up to `a`, 1 from `b`, smooth in between. */
export const ramp = (v: number, a: number, b: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Leaves values up to half the limit alone, then eases off, and never goes past it. */
export const soft = (v: number, limit: number): number => { const h = limit / 2, over = Math.abs(v) - h; return over <= 0 ? v : Math.sign(v) * h * (1 + Math.tanh(over / h)); };
/** The larger of two values, with the corner between them rounded off over about `k`. */
export const larger = (a: number, b: number, k: number): number => { const d = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + (d * d * k) / 4; };

/**
 * A critically damped spring: the quickest way to a goal that never overshoots it. Each step is the exact solution for a goal that moves
 * at a steady rate during the step, so 30, 60 and 144 frames a second give the same path. Times are how many seconds it trails a moving goal.
 */
export class Spring {
  v = 0;
  protected goal: number;
  constructor(public x = 0) { this.goal = x; }

  /** Be where a long chase would have left it: `time` seconds behind a goal that moves at `rate`. */
  settle(goal: number, rate = 0, time = 0): void { this.goal = goal; this.x = goal - rate * time; this.v = rate; }

  step(goal: number, time: number, dt: number): number { return this.solve(goal, time, time, dt); }
  /** Keeps level with a goal that moves steadily. Only changes of pace leave it behind or carry it past. */
  track(goal: number, time: number, dt: number): number { return this.solve(goal, time, 0, dt); }

  protected solve(goal: number, time: number, trail: number, dt: number): number {
    const w = 2 / time, rate = (goal - this.goal) / dt, off = this.x - this.goal + rate * trail, c = this.v - rate + w * off, fade = Math.exp(-w * dt), left = (off + c * dt) * fade;
    this.x = goal - rate * trail + left; this.v = rate + c * fade - w * left; this.goal = goal;
    return this.x;
  }
}

/** A spring for swinging the camera round: it also has a top speed and a hardest push. */
export class Swing extends Spring {
  /** How fast the goal is turning, believed only as quickly as tyres can change it: a crash spins the cab, not the camera. */ private pace = 0;
  override settle(goal: number, rate = 0, time = 0): void { super.settle(goal, rate, time); this.pace = rate; }

  /** `level` 0 trails a steady turn by `time` seconds and never swings past the goal, 1 keeps level with it. */
  swing(goal: number, time: number, level: number, top: number, push: number, dt: number): number {
    const x = this.x, v = this.v, rate = (goal - this.goal) / dt; this.pace += clamp(rate - this.pace, -10 * dt, 10 * dt);
    const want = this.pace * level + (this.goal - x) / time, shift = (soft(want, top) - want + (this.pace - rate) * level) * time, most = push * dt;
    this.goal += shift; this.solve(goal + shift, time, time * (1 - level), dt); this.goal = goal;
    if (Math.abs(this.v - v) > most) { this.v = v + Math.sign(this.v - v) * most; this.x = x + ((v + this.v) / 2) * dt; }
    return this.x;
  }
}
