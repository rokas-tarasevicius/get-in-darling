import type { Place } from '../../contracts';
import type { Car } from './car';
import type { Scene } from './drive';
import type { Fleet } from './fleet';
import type { Seg } from './net';

/** Metres from one bumper to the next in a rank, and between the player's own place at the head of it and the first cab behind. */ const GAP = 6.4, HEAD = 10;
interface Rank { place: Place; seg: Seg; /** Where the player's front bumper would be. */ s: number; /** Seconds until the first one gets a fare. */ next: number; cabs: Car[]; /** Seconds the player has been standing behind them, and until new ones come after that. */ behind: number; shut: number }

/**
 * Black cabs waiting at the stations. The place at the head of the rank is the player's, so they stand behind it, lights on, and every now and
 * then the first in the queue of people takes the first of them. Only where there is room for everybody else to get by.
 */
export class Ranks {
  private all: Rank[] = []; /** Ranks nobody has been near yet: which lane they are in is looked up then. */ private far: Place[]; private fresh = true;
  constructor(private readonly sc: Scene, private readonly fleet: Fleet) {
    this.far = sc.host.map.places.filter((p) => p.kind === 'rank' && p.stop.edge >= 0);
  }
  private find(place: Place): Rank | null {
    const { net, host: { map } } = this.sc, { x, z } = place.stop;
    for (const id of map.graph.edges[place.stop.edge].lanes) { const seg = net.lane(id), s = seg.path.project(x, z, seg.len / 2, seg.len, seg.len); if (seg.lane!.left < 0 && seg.lane!.kind !== 'bus' && Math.abs(seg.path.lateral(x, z, s, seg.path.seg(s))) < 2.5) return { place, seg, s, next: 20, cabs: [], behind: 0, shut: 0 }; } return null;
  }
  /** Everybody has been put somewhere else. */ reset(): void { this.fresh = true; for (const r of this.all) { r.cabs.length = 0; r.shut = 0; } }

  tick(dt: number): void {
    const { host: { cab, clock, streetRules, density }, cars, rng } = this.sc, fresh = this.fresh; this.fresh = false; if (!fresh && this.sc.tick % 20) return;
    const close = this.far.filter((p) => Math.hypot(p.x - cab.x, p.z - cab.z) <= 300); if (close.length) { this.far = this.far.filter((p) => !close.includes(p)); const order = this.sc.host.map.places; this.all = [...this.all, ...close.flatMap((p) => this.find(p) ?? [])].sort((a, b) => order.indexOf(a.place) - order.indexOf(b.place)); }
    for (const r of this.all) {
      const d = Math.hypot(r.place.x - cab.x, r.place.z - cab.z); r.cabs = r.cabs.filter((c) => cars.includes(c) && c.halt?.kind === 'rank'); if (d > 300) continue;
      r.shut -= dt * 20; if (r.shut > 0 || streetRules?.offDuty?.has('cab') || density.traffic < 0.3) continue; const h = clock.minutes / 60, most = h > 1.5 && h < 6 ? 1 : 3;
      // Those behind close up when the first has gone.
      r.cabs.sort((a, b) => b.halt!.s - a.halt!.s); const at = { x: 0, y: 0, z: 0, h: 0, i: 0 };
      const taken = (s: number, me?: Car): boolean => { r.seg.path.at(Math.max(0, s - 2.4), at); return Math.hypot(cab.x - at.x, cab.z - at.z) < GAP - 0.6 || cars.some((o) => o !== me && o.speed < 2 && Math.hypot(o.x - at.x, o.z - at.z) < (o.halt?.kind === 'rank' ? 2 : GAP - 1.2)); };
      r.cabs.forEach((c, k) => { const h = c.halt!, s = r.s - HEAD - k * GAP; if (h.stopped && h.s < s - 1 && !taken(s, c)) { h.s = s; h.stopped = false; c.wait = c.stuck = 0; } });
      if (r.cabs.length < most) for (let k = 0; k < most; k++) {
        const s = r.s - HEAD - k * GAP; if (s < 6 || r.seg.cuts.some((q) => s > q.s - 3 && s - 5 < q.s + 3) || r.cabs.some((c) => Math.abs(c.halt!.s - s) < GAP - 0.5)) continue;
        if (r.seg.free(-1, s - 6, s + 1) + r.seg.free(1, s - 6, s + 1) < 4.9) continue; // the rest of the traffic has to get by
        const lat = 1.15 - r.seg.free(-1, s - 6, s + 1), c = this.fleet.put('cab', r.seg.id, s - 1, [r.seg.id], lat, fresh); if (!c) continue; c.occupied = false; c.staged = true; c.halt = { seg: r.seg, s, stay: 1e6, kind: 'rank', ref: 0, stopped: true }; r.cabs.push(c);
      }
      // Not with the player stuck behind them: then they drive on, all of them.
      const sx = Math.sin(cab.heading), sz = -Math.cos(cab.heading); if (Math.abs(cab.speed) < 1.5 && !cab.doorsOpen && r.cabs.some((c) => { const x = c.x - cab.x, z = c.z - cab.z, on = x * sx + z * sz; return on > 2 && on < 13 && Math.abs(z * sx - x * sz) < 2.4 && Math.cos(c.heading - cab.heading) > 0.6; })) { if ((r.behind += dt * 20) > 2.5) { for (const c of r.cabs) { this.sc.dropHalt(c); c.occupied = true; c.trip = 60; c.wait = c.stuck = 0; } r.cabs.length = 0; r.shut = 90; } } else r.behind = 0;
      if ((r.next -= dt * 20) > 0 || !r.cabs.length || d > 130) continue; r.next = rng.range(25, 60);
      // The next one is theirs.
      if (r.cabs[0].halt!.stopped) this.sc.collect(r.cabs[0]); else r.next = 3;
    }
  }
}
