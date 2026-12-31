import { wrapAngle } from '../../contracts';
import { CAB } from '../vehicle/spec';
import type { Car } from './car';
import type { Scene } from './drive';
import { boxGap, clamp } from './geom';
import type { Shunt } from './shunt';

const HL = CAB.length / 2 + 0.06, HW = CAB.width / 2 + 0.06, STEP = 0.07, LOOKS = 14;
/** Room they leave between themselves and what they got away from, metres. */ const AIR = 0.45;
/** Top speed of a leap, m/s: as easy as there is time for. */ const EASY = 3, HARD = 9.5;
/** How far through a leap at `u`, both 0 to 1: the push is at the start. */ const leap = (u: number): number => (u >= 1 ? 1 : 1 - (1 - u) * Math.sqrt(1 - u));

/** A rider on the way out of the path of something: from where, which way, how far, seconds of it so far and in all. */
export interface Hop { x: number; z: number; dx: number; dz: number; far: number; t: number; for: number; h: number; turn: number; /** What is left of the way they were going, m/s: it runs out by the end of the leap. */ wx: number; wz: number }

/**
 * Nobody on two wheels is ever run over either. They hear it coming, hop aside bike and all, put a foot down, say what they think of it and
 * ride on. The same promise as `src/sim/people/dodge.ts` makes for people on foot, and `TrafficSystem.mass` makes for them.
 */
export class Riders {
  constructor(private readonly sc: Scene, private readonly shunt: Shunt) {}

  /** Before it moves: is the cab about to go where this one will be? */
  look(c: Car): void {
    const { cab } = this.sc.host, v = Math.hypot(cab.vx, cab.vz); if (v < 0.5 || Math.abs(cab.y - c.y) > 2.2 || c.sliding) return;
    const ox = c.x - cab.x, oz = c.z - cab.z; if (ox * ox + oz * oz > (v + 5) * (v + 5) + 16) return;
    if (c.hop && c.hop.t < c.hop.for) return;
    const u = c.hop ? 0 : c.speed, wx = Math.sin(c.heading) * u, wz = -Math.cos(c.heading) * u;
    for (let k = 1; k <= LOOKS; k++) {
      const t = k * STEP, h = cab.heading + cab.yawRate * t; if (boxGap(cab.x + cab.vx * t, cab.z + cab.vz * t, h, HL, HW, c.x + wx * t, c.z + wz * t, c.heading, c.hl, c.hw) > 0.05) continue;
      if (t > (v < 4 ? 0.5 : 0.8)) return; // time enough yet: the cab may still brake or go round
      this.away(c, cab.x, cab.z, cab.heading, HL, HW, cab.vx, cab.vz, t); return;
    }
  }

  /** Out of the way of a box that moves like that and will be here in `t` seconds, to whichever side is nearer and free. */
  away(c: Car, x: number, z: number, h: number, hl: number, hw: number, vx: number, vz: number, t: number): void {
    const v = Math.hypot(vx, vz), mx = v > 0.5 ? vx / v : Math.sin(h), mz = v > 0.5 ? vz / v : -Math.cos(h), across = (c.z - z) * mx - (c.x - x) * mz, side0 = Math.abs(across) > 0.05 ? Math.sign(across) : c.id & 1 ? 1 : -1;
    const turn = Math.abs(Math.sin(h) * mz + Math.cos(h) * mx), wide = hw * Math.sqrt(Math.max(0, 1 - turn * turn)) + hl * turn, own = Math.abs(Math.sin(c.heading) * mz + Math.cos(c.heading) * mx), half = c.hl * own + c.hw * Math.sqrt(Math.max(0, 1 - own * own));
    const wx = Math.sin(c.heading) * c.speed, wz = -Math.cos(c.heading) * c.speed, time = (far: number): number => clamp((1.5 * far) / clamp((1.5 * far) / Math.max(0.1, t), EASY, HARD), 0.25, 1.1);
    let best: { side: number; far: number } | null = null;
    for (const side of [side0, -side0]) for (const more of [0, 0.5, 1.1]) { const far = wide + half + AIR + more - across * side; if (far > 0 && far < 6 && (!best || far < best.far) && this.free(c, c.x - mz * side * far + (wx * time(far)) / 2, c.z + mx * side * far + (wz * time(far)) / 2)) { best = { side, far }; break; } }
    if (!best) { const far = Math.min(4, wide + half + 0.12 - across * side0); if (far <= 0) return; best = { side: side0, far }; } // nowhere good: `settle` sees to it that they are not under anything
    const dx = -mz * best.side, dz = mx * best.side, on = Math.sin(c.heading) * mx - Math.cos(c.heading) * mz;
    // The front wheel goes the way they go.
    c.hop = { x: c.x, z: c.z, dx, dz, far: best.far, t: 0, for: time(best.far), wx, wz, h: c.heading, turn: Math.abs(on) > 0.4 ? 0.4 * best.side * Math.sign(on) * Math.min(1, best.far / 1.5) : 0 };
    c.speed = c.acc = 0; c.back = c.shuffle = 0; c.passing = null; c.want = null; c.pass = null; c.temperUp = Math.min(3, c.temperUp + 0.6 + 0.08 * v); c.shock = Math.max(c.shock, 1.3 + 0.7 * c.temper.hurry);
  }

  private free(c: Car, x: number, z: number): boolean {
    if (this.shunt.touches(x, c.y, z, c.heading, c.hl, c.hw)) return false;
    for (const o of this.sc.cars) if (o !== c && Math.abs(o.x - x) < 9 && Math.abs(o.z - z) < 9 && Math.abs(o.y - c.y) < 2.8 && boxGap(x, z, c.heading, c.hl, c.hw, o.x, o.z, o.heading, o.hl + (o.speed > 1 ? o.speed * 0.4 : 0), o.hw) < 0.1) return false;
    return true;
  }

  /** One tick of a leap. */
  move(c: Car, dt: number): void {
    const p = c.hop!; p.t += dt; const u = leap(p.t / p.for), T = Math.min(p.t, p.for), on = T - (T * T) / (2 * p.for), x = p.x + p.dx * p.far * u + p.wx * on, z = p.z + p.dz * p.far * u + p.wz * on, over = Math.min(1, p.t / p.for);
    c.speed = 0; c.acc = 0; c.why = 'hit'; c.braking = false; this.put(c, x, z, wrapAngle(p.h + p.turn * Math.sin((Math.PI / 2) * over)));
    c.roll = (p.dx * Math.cos(p.h) + p.dz * Math.sin(p.h)) * Math.sin(Math.PI * over) * Math.min(0.34, 0.12 * p.far); this.shunt.ground(c, dt);
    if (p.t >= p.for) { c.hop = null; c.roll = 0; this.shunt.lost(c); }
  }
  private put(c: Car, x: number, z: number, h: number): void { c.x = x; c.z = z; c.heading = h; c.fx = x + Math.sin(h) * c.body.axle; c.fz = z - Math.cos(h) * c.body.axle; }

  /** After everything has moved: whatever happened, nobody is under the cab, or in a car that has been knocked their way. */
  settle(c: Car): void {
    const { cab } = this.sc.host, near = (x: number, z: number, y: number, r: number): boolean => Math.abs(c.x - x) < r && Math.abs(c.z - z) < r && Math.abs(y - c.y) < 2.2;
    if (near(cab.x, cab.z, cab.y, 4.5)) this.clear(c, cab.x, cab.z, cab.heading, HL, HW, Math.hypot(cab.vx, cab.vz) > 0.5);
    if (c.hop || c.shock > 0) for (const o of this.sc.cars) if (o !== c && near(o.x, o.z, o.y, o.hl + 1.5) && !(o.two && o.id > c.id && (o.hop || o.shock > 0))) this.clear(c, o.x, o.z, o.heading, o.hl, o.hw, o.sliding);
  }
  /** Out of the nearer side of a box if they are in it, or over the nearer end. */
  private clear(c: Car, x: number, z: number, h: number, hl: number, hw: number, moving: boolean): void {
    if (boxGap(x, z, h, hl, hw, c.x, c.z, c.heading, c.hl, c.hw) >= -0.005) return; const dx = c.x - x, dz = c.z - z;
    const s = Math.sin(h), k = -Math.cos(h), a = dx * s + dz * k, b = dz * s - dx * k, t = Math.abs(Math.sin(c.heading) * k + Math.cos(c.heading) * s), o = Math.sqrt(Math.max(0, 1 - t * t)), outA = hl + c.hl * o + c.hw * t + 0.02 - Math.abs(a), outB = hw + c.hl * t + c.hw * o + 0.02 - Math.abs(b), over = outB + 2 * Math.abs(b), sa = a < 0 ? -1 : 1, sb = b < 0 ? -1 : 1;
    const ways: [number, number, number][] = [[-k * sb * outB, s * sb * outB, outB], [s * sa * outA, k * sa * outA, outA + (moving ? 1 : 0)], [k * sb * over, -s * sb * over, over]];
    ways.sort((p, q) => p[2] - q[2]); const way = ways.find((w) => !this.shunt.touches(c.x + w[0], c.y, c.z + w[1], c.heading, c.hl, c.hw)) ?? ways[0];
    this.shoves++; if (c.hop) { c.hop.x += way[0]; c.hop.z += way[1]; } this.put(c, c.x + way[0], c.z + way[1], c.heading); if (!c.hop) { c.speed = 0; c.shock = Math.max(c.shock, 1.3); this.shunt.lost(c); }
  }
  /** Times one had to be moved by hand, for the tests. */ shoves = 0;
}
