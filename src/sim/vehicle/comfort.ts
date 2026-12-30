import type { EventQueue } from '../events';

const over = (v: number, free: number): number => { const e = Math.abs(v) - free; return e > 0 ? e * Math.sqrt(e) : 0; };

/**
 * What the person in the back would say about the last minute. 1 is a chauffeur, about 0.8 is a cabbie getting on with it, 0.5 has them
 * holding the strap, under 0.3 they want to get out. Gentle driving costs nothing, hard stops and bends cost more than in proportion, and
 * it comes back slowly.
 */
export class Comfort {
  score = 1; private sway = 0; private heave = 0; private shake = 0; private braking = 0; private cornering = 0; private told = [0, 0, 0]; private wasLong = 0;
  constructor(private readonly events: EventQueue) {}
  /** g forces are smoothed; `jolt` is the raw up-and-down one where the passenger sits, `bump` the same in the middle of the cab, where pitching does not count; `knock` is the size of any crash this tick; `turning` is a Savoy turn, which they rather enjoy. */
  step(dt: number, gLong: number, gLat: number, jolt: number, bump: number, knock: number, slip: number, turning: boolean, moving: boolean): number {
    const { events } = this; for (let i = 0; i < 3; i++) this.told[i] = Math.max(0, this.told[i] - dt);
    // Being thrown from side to side is worse than one long bend.
    this.sway += (gLat - this.sway) * (1 - Math.exp(-dt / 0.9)); const jerk = Math.abs(gLong - this.wasLong) / dt; this.wasLong = gLong; this.heave += (jolt - this.heave) * (1 - Math.exp(-dt / 0.3)); this.shake += (Math.abs(jolt - this.heave) - this.shake) * (1 - Math.exp(-dt / 0.12));
    let cost = (turning ? 0.05 : 0.19) * (over(gLong, 0.3) + over(gLat, 0.24)) + 0.05 * Math.abs(gLat - this.sway) * (turning ? 0 : 1) * (Math.abs(gLat) > 0.2 ? 1 : 0);
    cost += 0.004 * Math.max(0, Math.min(8, jerk) - 1.6) + (turning ? 2 : 5.5) * over(this.shake, 0.13) + 0.14 * over(this.heave, 0.15) + (moving ? 0.03 * slip : 0);
    this.score += ((1 - this.score) / 45 - cost) * dt - Math.min(0.36, 0.05 * (knock > 0 ? 1 : 0) + knock * 0.14);
    this.score = Math.max(0, Math.min(1, this.score));
    this.braking = gLong < -0.55 && !turning ? this.braking + dt : gLong > -0.3 ? 0 : this.braking; if (this.braking > 0.25 && this.braking < 90 && !this.told[0]) { this.told[0] = 2.5; this.braking = 99; events.emit('hardBrake', { g: -gLong }); } // once per stop, however long it takes
    this.cornering = Math.abs(gLat) > 0.45 && !turning ? this.cornering + dt : 0; if (this.cornering > 0.3 && !this.told[1]) { this.told[1] = 2.5; events.emit('hardCorner', { g: Math.abs(gLat) }); }
    if (Math.abs(bump) > 0.42 && !this.told[2]) { this.told[2] = 0.8; events.emit('bump', { g: Math.abs(jolt) }); }
    return this.score;
  }
  reset(): void { this.sway = this.heave = this.shake = this.braking = this.cornering = this.wasLong = 0; }
}
