import { Car } from './car';
import { CAB_L, CAB_W, type Driver, type Scene } from './drive';

/** Good reasons to stand still that sort themselves out. */
const PATIENT = new Set(['halt', 'crossing', 'person', 'thinking', 'arrived', 'hit', 'reversing', 'shuffling']);
/** Less than this between them and there is no point in going, light or no light. */
const ROOM = 4;

/**
 * Finds circles of drivers who are all waiting for each other, and has one of them go, as a wave of the hand would. This is
 * what keeps junctions from locking for good; the ordinary rules make sure it is seldom needed.
 */
export class Knots {
  /** How often it has been needed, for the soak report. */ untied = 0;
  private readonly ids = new Map<number, Car>(); private readonly trail: Car[] = []; /** Whose turn it was last time, and when: asking the same driver again would only get the same answer. */ private readonly asked = new Map<number, number>();
  constructor(private readonly sc: Scene, private readonly driver: Driver) {}

  /** Whom the player's cab stands in front of and cannot get past: it waits like anybody else, and can be part of a circle. */ private cabFor: Car | null = null;
  private cabWaitsFor(): Car | null {
    const { cars, host: { cab }, cabStill } = this.sc; if (cabStill < 2.5 || cab.doorsOpen > 0) return null; const way = cab.gear === 'R' ? -1 : 1, sx = Math.sin(cab.heading) * way, sz = -Math.cos(cab.heading) * way; let best: Car | null = null, near = 3;
    for (const c of cars) { if (Math.abs(c.x - cab.x) > 12 || Math.abs(c.z - cab.z) > 12 || Math.abs(c.y - cab.y) > 2.8) continue; const dx = c.x - cab.x, dz = c.z - cab.z, on = dx * sx + dz * sz, cos = Math.abs(Math.cos(c.heading - cab.heading)), sin = Math.abs(Math.sin(c.heading - cab.heading)), gap = on - CAB_L - c.hl * cos - c.hw * sin; if (on > 0 && gap < near && Math.abs(dz * sx - dx * sz) < CAB_W + c.hw * cos + c.hl * sin) { near = gap; best = c; } } return best;
  }

  /** Who this one is waiting for, or null if it is moving or has a good reason to stand. */
  waitsFor(c: Car): Car | null {
    if (Math.abs(c.speed) > 0.3 || PATIENT.has(c.why)) return null; const { cab } = this.sc.host, lead = c.lead instanceof Car ? c.lead : c.lead === cab && c.leadGap < 6 ? this.cabFor : null; if (c.why === 'blocked' && c.against === cab) return this.cabFor;
    // At a red light, but a green one would not get them any further.
    if (c.why === 'red' || c.why === 'amber') return lead && Math.abs(lead.speed) < 0.3 && lead.wait > 2.5 && c.leadGap < Math.max(0, c.stopGap) + ROOM ? lead : null;
    if (c.why === 'give way') return this.ids.get(c.yieldsTo) ?? null;
    if (c.why === 'blocked') return this.ids.get(c.blockedBy) ?? null;
    return lead && c.leadGap < 25 ? lead : null;
  }

  untie(): void {
    const { cars, tick } = this.sc, { ids, trail, asked } = this; ids.clear(); for (const c of cars) ids.set(c.id, c); this.cabFor = this.cabWaitsFor(); for (const [id, at] of asked) if (tick - at > 1500) asked.delete(id);
    for (const c of cars) {
      if (c.wait < 4 || c.bully > 0) continue; trail.length = 0; let k: Car | null = c;
      while (k && trail.length < 24 && !trail.includes(k)) { trail.push(k); k = this.waitsFor(k); }
      if (!k || !trail.includes(k)) continue;
      const ring = trail.slice(trail.indexOf(k)); if (ring.some((q) => q.bully > 0 || q.back > 0 || q.wait < 2.5)) continue;
      // Whoever is only waiting out of politeness and has some road in front goes first; of those, the one with the most of it.
      let best: Car | null = null, most = 0;
      for (const q of ring) { if ((q.why !== 'give way' && q.why !== 'keep clear') || asked.has(q.id)) continue; const room = Math.min(q.leadGap, 12) + (q.plan[0].link ? (2 * q.s) / q.plan[0].len : 0); if (room > 1.6 && room > most) { most = room; best = q; } }
      this.untied++; if (best) { best.bully = 5; best.pass = null; asked.set(best.id, tick); continue; }
      // Nobody has: then somebody has to go back a bit, and everyone behind them too. The one with the most road behind, and the others take the space at once.
      const order = ring.filter((q) => !asked.has(q.id)).sort((a, b) => this.driver.behind(b, 7) - this.driver.behind(a, 7)), q = order.find((p) => this.driver.backUp(p, 4, 0.4, 5) || this.driver.shuffleBack(p));
      if (q) { asked.set(q.id, tick); for (const p of ring) if (p !== q) { p.bully = 7; p.pass = null; } } else { const p = order[0] ?? ring[0]; asked.set(p.id, tick); p.jam = 2; p.blockedBy = this.waitsFor(p)?.id ?? 0; this.driver.unjam(p); }
    }
  }
}
