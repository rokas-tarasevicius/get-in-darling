import type { VehicleKind } from '../../contracts';
import type { Car } from './car';
import type { Scene } from './drive';
import type { Fleet } from './fleet';
import { STUB } from './lanes';

/** Now and then somebody is in real trouble, and everyone makes way. */
export class Sirens {
  private next: number;
  constructor(private readonly sc: Scene, private readonly fleet: Fleet) { this.next = sc.rng.range(60, 260); }

  tick(dt: number): void {
    const { cars, rng } = this.sc;
    if ((this.next -= dt) <= 0) {
      const kind: VehicleKind = rng.chance(0.5) ? 'ambulance' : rng.chance(0.7) ? 'police' : 'fire', c = this.fleet.spawn(false, kind);
      if (c) { c.siren = true; c.temper.hurry = 0.95; c.temper.pace = 1.55; this.next = rng.range(150, 420); } else this.next = 0.25;
    }
    if (this.sc.tick % 12) return;
    for (const s of cars) if (s.siren) for (const c of cars) if (c !== s && !c.siren) this.makeWay(s, c);
  }

  /**
   * Everyone parts: left lane to the left, right lane to the right, oncoming traffic over to its own kerb. Where the road is too
   * narrow for it to get past, the ones in front get a move on instead, until there is somewhere to pull in.
   */
  private makeWay(s: Car, c: Car): void {
    const dx = c.x - s.x, dz = c.z - s.z, d = Math.hypot(dx, dz); if (d > 85 || Math.abs(c.y - s.y) > 3) return;
    const on = dx * Math.sin(s.heading) - dz * Math.cos(s.heading), off = Math.abs(dx * Math.cos(s.heading) + dz * Math.sin(s.heading)); if (on < -s.hl - c.hl || off > 7 + on * 0.12) return;
    const same = Math.cos(c.heading - s.heading); if (Math.abs(same) < 0.5) return; // crossing traffic waits at the junction
    const seg = c.plan[0], l = seg.lane, lanes = l ? this.sc.net.lanesOf(this.sc.net.dirId(l)).length : 1, wide = seg.free(-1, c.s, c.s + 12) + seg.free(1, c.s, c.s + 12) > c.width + s.width + 0.8;
    if (same > 0 && d < 34 && Math.abs(s.speed) < 2.5) c.shoved = 0;
    if (!l || l.length < STUB || (c.tail && c.s < c.length)) return; // nobody pulls over in the middle of a junction: get out of it first
    c.shy2 = 1.2; c.shySide = same > 0 && l && lanes > 1 && l.index === lanes - 1 ? 1 : -1; c.slowFor = 0.5;
    if (same < 0) c.slow = d < 40 ? 1.5 : 5; else c.slow = !wide ? 99 : d < 25 ? 0.5 : 4;
  }
}
