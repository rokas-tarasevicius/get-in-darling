import { offMap } from '../driver/road';
import type { KerbCall } from '../traffic/api';
import { hash01 } from '../traffic/rng';
import type { Crowd } from './crowd';
import { Do, Job, type Person } from './person';
import { spot, type Way } from './way';

/** A vehicle with its doors open, and who is waiting to get on. */
interface Visit { call: KerbCall; queue: Person[]; asked: boolean; /** Seconds until the door is free again. */ rest: number; open: number; seen: number }
/** How far off someone spots a cab. */ const SPOT = 70;
const sp = spot();

/** People and the vehicles that stop for them: arms up for cabs, queues for the bus. */
export class Kerbside {
  private nextHail = 4; private readonly visits: Visit[] = []; private stamp = 0;
  constructor(private readonly c: Crowd) {}

  /** Straight after the streets are filled there are people wanting cabs already. */
  reset(): void { this.visits.length = 0; const d = this.c.demand, r = this.c.rng, n = this.c.host.density.people; for (let k = Math.floor(Math.min(4, d.hailers * n * 1.3) + r()); k > 0; k--) this.pick(Job.Hail, true); }

  tick(dt: number): void {
    const { c } = this, d = c.demand, busy = c.host.density.people, wait = (perMinute: number): number => (-Math.log(1 - c.rng()) * 60) / Math.max(0.02, perMinute * busy); this.stamp++;
    // Nobody suitable about: look again in a moment.
    if ((this.nextHail -= dt) <= 0) this.nextHail = busy > 0 && !this.pick(Job.Hail, false) ? 0.6 : wait(d.hailers);
    for (const call of c.road.calls) this.serve(call, dt);
    for (let i = this.visits.length - 1; i >= 0; i--) if (this.visits[i].seen !== this.stamp) { for (const p of this.visits[i].queue) if (p.live && p.ride && p.doing !== Do.Door) { p.ride = null; if (p.job === Job.Bus && p.site >= 0) { p.begin(Do.Stand); p.tx = this.c.sites.all[p.site].seats[p.seat * 3]; p.tz = this.c.sites.all[p.site].seats[p.seat * 3 + 1]; } else { p.job = Job.Pass; p.begin(Do.Walk); p.planned = false; } } this.visits.splice(i, 1); }
  }

  /** Has a passer-by somewhere up ahead decide they would rather not walk. Returns false when there is nobody to ask. `anywhere` is for when the streets have just been filled. */
  private pick(job: Job, anywhere: boolean): boolean {
    const { people, rng, host: { cab, map }, feet, road } = this.c, v = Math.hypot(cab.vx, cab.vz), fx = v > 2 ? cab.vx / v : Math.sin(cab.heading), fz = v > 2 ? cab.vz / v : -Math.cos(cab.heading); let best: Person | null = null, score = 0, n = 0;
    for (const p of people) if (p.job === job) n++; if (!people.length || n >= 5) return true;
    for (let k = 0; k < 30; k++) {
      const p = people[(rng() * people.length) | 0], w = p.way; if (p.job !== Job.Pass || p.doing !== Do.Walk || p.lead || p.led || !w || w.kind !== 'side' || w.level !== 0 || p.late || !p.live) continue;
      if (!(w.edge.cab || w.edge.cabBack) || w.edge.cls === 'pedestrian' || w.edge.cls === 'service' || w.edge.cls === 'motorway' || p.s < w.s0 + 7 || p.s > w.s1 - 7 || w.exits.some((e) => Math.abs(e.s - p.s) < 6) || (w.edge.oneway && w.hand > 0 && w.edge.lanesFwd > 1) || offMap(map).has(w.edge.id)) continue; // nobody calls a cab to where it cannot go
      const dx = p.x - cab.x, dz = p.z - cab.z, d = Math.hypot(dx, dz), on = (dx * fx + dz * fz) / Math.max(1, d); if (d < 30 || d > 125 || (on < 0.35 && !anywhere)) continue;
      const seen = !road.sight.blocked(cab.x, cab.z, p.x, p.z, cab.y + 1.7, p.y + 1.4); if (!seen && !anywhere && rng() < 0.9) continue; const q = 1 + on + (seen ? 1.5 : 0) + rng() * 0.6; if (q > score) { score = q; best = p; }
    }
    if (!best) return false; const p = best, w = p.way!, s = Math.max(w.s0 + 2, Math.min(w.s1 - 2, p.s + p.dir * 2)), a = w.at(s, 0.02, sp); if (feet.at(a.x, a.z, w.level) || w.things.some((_, i) => i % 4 === 0 && s > w.things[i] - 0.4 && s < w.things[i + 1] + 0.4 && w.things[i + 2] < 0.5)) return false;
    // Facing the road, with an eye on what is coming along the near side of it.
    const up = w.hand < 0 || w.edge.oneway ? -1 : 1; p.job = job; p.asked = false; p.exit = null; p.door = -1; p.tx = a.x; p.tz = a.z; p.th = Math.atan2(-a.ux * 0.55 + a.fx * up * 0.8, a.uz * 0.55 - a.fz * up * 0.8); p.begin(Do.Go); p.then = Do.Stand; p.left = 45 + 90 * rng(); p.act = 'wait'; return true;
  }

  /** One turn to think for someone at the kerb who wants picking up. */
  wait(p: Person): void {
    const { c } = this; p.wx = p.wz = 0; p.left -= 7 / 60;
    const cab = this.cabFor(p); if (cab) { p.face = Math.atan2(cab.x - p.x, p.z - cab.z); if (!p.hailing) { p.hailing = true; p.t = 0; if (!p.asked) { p.asked = true; c.host.emit('hail', { ped: p.id }); } } p.left = Math.max(p.left, 4); return; }
    if (p.hailing && p.t > 0.9) { p.hailing = false; p.t = 0; } if (!p.hailing) { p.face = p.th; if (p.left <= 0) this.giveUp(p); }
  }
  private giveUp(p: Person): void { p.job = Job.Pass; p.hailing = false; p.begin(Do.Walk); p.planned = false; }

  /** An empty cab coming this way that they can see: the player's, or one of the others. */
  private cabFor(p: Person): { x: number; z: number } | null {
    const { host: { cab }, road, vbuf } = this.c, seen = (x: number, z: number, y: number, h: number, v: number): boolean => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d > SPOT || Math.abs(y - p.y) > 4) return false; const on = (dx * Math.sin(h) - dz * Math.cos(h)) / Math.max(0.1, d); return (d < 7 && v < 3) || (on > 0.3 && (v > 0.8 || d < 25) && !road.sight.blocked(p.x, p.z, x, z, p.y + 1.6, y + 1.4)); };
    if (cab.forHire && seen(cab.x, cab.z, cab.y, cab.heading, Math.abs(cab.speed))) return cab;
    if ((p.shown * 10 + p.id) % 2 < 1) { const n = road.near(p.x, p.z, SPOT, vbuf); for (let i = 0; i < n; i++) { const o = road.vehicles[vbuf[i]]; if (o.kind === 'cab' && !o.occupied && seen(o.x, o.z, o.y, o.heading, o.speed)) return o; } return null; }
    return p.hailing && p.t < 1.5 ? { x: p.x + Math.sin(p.face), z: p.z - Math.cos(p.face) } : null;
  }

  // ---- Doors ----

  private serve(call: KerbCall, dt: number): void {
    const { c } = this; let v = this.visits.find((q) => q.call === call); if (!v) { v = { call, queue: [], asked: false, rest: 0.4, open: 0, seen: 0 }; this.visits.push(v); } v.seen = this.stamp; v.rest -= dt; if (!call.open || call.done) return; v.open += dt;
    if (Math.hypot(call.x - c.host.cab.x, call.z - c.host.cab.z) > 160) { call.out = 0; call.done = true; return; } // nobody there to see it
    if (!v.asked) {
      v.asked = true;
      if (call.ped > 0) { const p = c.get(call.ped); if (p && p.live && p.job !== Job.Game && !p.scared) { this.c.walk.leaveRoad(p); p.ride = call; p.hailing = false; v.queue.push(p); } else if (!p) call.done = true; }
      if (call.rank) { const p = c.sites.first(call.x, call.z); if (p) { p.ride = call; v.queue.push(p); } }
      if (call.stop >= 0) for (const p of c.people) if (p.live && p.job === Job.Bus && !p.scared && p.site >= 0 && c.sites.all[p.site].stop === call.stop && (this.wants(p, call) || (call.out > 0 && Math.hypot(p.x - call.x, p.z - call.z) < 1.6))) { p.ride = call; v.queue.push(p); }
    }
    // Off first, then on.
    if (call.out > 0) { if (v.rest <= 0) { v.rest = 0.75; if (this.alight(call, v.open)) call.out--; } return; }
    for (let i = v.queue.length - 1; i >= 0; i--) { const p = v.queue[i]; if (p.live && p.ride === call && call.stop >= 0 && !this.wants(p, call)) { p.ride = null; p.begin(Do.Stand); p.tx = c.sites.all[p.site].seats[p.seat * 3]; p.tz = c.sites.all[p.site].seats[p.seat * 3 + 1]; } if (!p.live || p.ride !== call) v.queue.splice(i, 1); }
    if (!v.queue.length || v.open > 28) call.done = true;
  }

  /** Is this their bus? If not, they only stand back for the people getting off. */
  private wants(p: Person, call: KerbCall): boolean { return hash01(p.id, call.vehicle) < 0.72; }

  /** Someone steps off, and off they go to the nearest pavement. Returns false when the people on it have not made room yet. */
  private alight(call: KerbCall, waited: number): boolean {
    const { c } = this; let best: Way | null = null, near = 13, s = 0, v = 0;
    for (const w of c.pave.near(call.x, call.z, 13)) { if (w.kind !== 'side' || w.level !== 0) continue; const a = w.locate(call.x, call.z, w.len / 2, sp), t = Math.max(w.s0 + 0.5, Math.min(w.s1 - 0.5, a.s)), u = Math.max(0.2, Math.min(a.w, a.v)), b = w.at(t, u, sp), d = Math.hypot(b.x - call.x, b.z - call.z); if (d < near && c.feet.clear(call.x, call.z, b.x, b.z, 0)) { near = d; best = w; s = t; v = u; } }
    if (!best) return true; best.at(s, 0, sp); let x = call.x, z = call.z, free = false;
    for (const off of [0, 0.45, -0.45, 0.8, -0.8]) { x = call.x + sp.fx * off; z = call.z + sp.fz * off; if (!c.occupied(x, z, waited > 5 ? 0.2 : 0.42) && !c.feet.at(x, z, 0)) { free = true; break; } } if (!free) return false;
    const b = best.at(s, v, sp), p = c.born(x, z, Math.atan2(sp.ux, -sp.uz), 0, c.area); if (!p) return true; const dir = c.rng() < 0.5 ? 1 : -1;
    p.way = best; p.s = s; p.dir = dir; p.tx = b.x + sp.fx * dir * 1.2; p.tz = b.z + sp.fz * dir * 1.2; c.walk.aim(p, best, dir); p.begin(Do.Door); p.left = 0.6; p.then = Do.Walk; p.bound = true; p.show('exit', true); return true;
  }

  /** One turn to think for someone getting in. Returns true while they are walking. */
  board(p: Person): boolean {
    const call = p.ride!, v = this.visits.find((q) => q.call === call); if (!v || p.doing === Do.Door) return false; const d = Math.hypot(call.x - p.x, call.z - p.z);
    if (call.out > 0 && d < 1.25 && p.way) { // let people off first
      if (p.doing !== Do.Go) { p.way.at(p.s, 0, sp); const side = (p.x - call.x) * sp.fx + (p.z - call.z) * sp.fz + (p.id & 1 ? 0.05 : -0.05) >= 0 ? 1.5 : -1.5; p.tx = p.x + sp.fx * side; p.tz = p.z + sp.fz * side; p.begin(Do.Go); p.th = p.face; p.then = Do.Stand; } return true;
    }
    if (call.out > 0 || (d < 1.25 && v.rest > 0) || (v.queue.length > 1 && d > 1 && d < 1.9 && v.queue.some((q) => q !== p && Math.hypot(call.x - q.x, call.z - q.z) < d - 0.25))) { p.wx = p.wz = 0; p.begin(Do.Stand); p.face = Math.atan2(call.x - p.x, p.z - call.z); return false; }
    if (d < 0.4 || (d < 0.9 && p.stuck > 0.8)) { v.rest = 0.95; p.wx = p.wz = 0; p.hailing = false; p.begin(Do.Door); p.left = 0.85; p.face = Math.atan2(call.x - p.x, p.z - call.z); if (d < 0.05) p.face = p.heading; p.show('enter', true); return false; }
    if (p.doing !== Do.Go) p.begin(Do.Go); p.hailing = false; p.tx = call.x; p.tz = call.z; p.th = p.face; p.then = Do.Stand; return true;
  }
  /** They are in. */
  boarded(p: Person): void { const call = p.ride; if (call && call.ped === p.id) call.done = true; }
}
