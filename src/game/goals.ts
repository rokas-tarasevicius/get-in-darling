/** The things a fare asks for besides getting there. */
import type { RideGoal, SimWorld, VehicleKind } from '../contracts';
import { elapsedMinute } from '../sim/clock';
import { SWITCHES } from '../story';
import type { Senses } from './senses';
import type { Trip } from './trip';

export interface GoalView { kind: RideGoal['kind']; /** What has to be done, or not done. */ action?: string; text: string; /** How it stands: going well, in trouble, settled either way. */ state: 'going' | 'risk' | 'done' | 'failed'; /** Something to show next to it, such as "4 min". */ note: string; /** 0 to 1, for goals that are a level or a countdown. */ level?: number }
export interface GoalsState { start?: number[]; peak?: number[]; /** When we pulled up for good: the dashboard clock, and seconds aboard. */ there: { minutes: number; elapsed?: number; seconds: number } | null; vehicle: number; farFor: number; goneFor: number; lost: boolean; waited: number; settled: Record<number, boolean>; /** Where the van to follow has been told to go. */ waits: { x: number; z: number } | null }
const KINDS: readonly string[] = ['car', 'suv', 'van', 'luton', 'lorry', 'bus', 'cab', 'cycle', 'ebike', 'moped', 'police', 'ambulance', 'fire', 'bin-lorry'];

export class Goals {
  s: GoalsState;
  /** As they stand now, with the ones added and dropped on the way. */ readonly goals: RideGoal[];
  constructor(private readonly world: SimWorld, goals: RideGoal[], private readonly trip: Trip, private readonly senses: Senses, readonly info: { deadline: number | null; /** What the sat-nav said, in seconds. */ satnav: number | null; expected: number }, saved?: GoalsState) {
    this.goals = [...goals];
    this.s = saved ? { ...saved, vehicle: -1, waits: null } : { there: null, vehicle: -1, farFor: 0, goneFor: 0, lost: false, waited: 0, settled: {}, waits: null };
  }
  /** Something they have only just thought of. */
  add(g: RideGoal): void {
    const i = this.goals.length;
    (this.s.start ??= [])[i] = 'action' in g ? this.senses.times(g.action) : g.kind === 'rough' ? this.senses.times('bump') : 0;
    (this.s.peak ??= [])[i] = 0;
    this.goals.push(g); if (g.kind === 'arrive-by') this.info.deadline = (elapsedMinute(this.world.clock) + g.minutes) % 1440; if (g.kind === 'follow' || g.kind === 'lose-tail') { this.s.lost = false; this.s.farFor = 0; if (g.kind === 'follow' && g.vehicle === 'bus' && this.s.vehicle >= 0) this.trip.behind(this.world.vehicleRoute?.(this.s.vehicle) ?? null); } }
  /** Never mind. */
  remove(kind: string): void { for (let i = this.goals.length - 1; i >= 0; i--) if (this.matches(this.goals[i], kind)) { this.goals.splice(i, 1); this.s.start?.splice(i, 1); this.s.peak?.splice(i, 1); } if (!this.goals.some((g) => g.kind === 'follow')) this.trip.behind(null); }
  private matches(g: RideGoal, kind: string): boolean { return g.kind === kind || ('action' in g && g.action === kind); }
  winning(kind: string): boolean { const g = this.goals.find((x) => this.matches(x, kind)); return !!g && this.one(g, false).ok; }
  /** We have pulled up where they get out: what was a matter of time is settled now, not when they have finished talking. Null if we drive off again. */
  pulledUp(at: { minutes: number; elapsed?: number; seconds: number } | null): void { this.s.there = at; }
  private again = 0;
  /** The car behind keeps finding its way to us. A new one takes over its line when nobody is close enough to see the join. */
  private chase(dt: number): void {
    if (!this.goals.some((g) => g.kind === 'lose-tail') || this.s.lost || (this.again += dt) < 4) return; this.again = 0;
    const v = this.world.vehicles.find((x) => x.id === this.s.vehicle), c = this.world.cab; if (!v) return; const d = Math.hypot(v.x - c.x, v.z - c.z); if (d < 42 && Math.abs(v.speed) > 0.5) return;
    const r = this.world.map.graph.route({ x: v.x, y: v.y, z: v.z }, { x: c.x, y: c.y, z: c.z }, 'car', { heading: v.heading }) ?? this.world.map.graph.route({ x: v.x, y: v.y, z: v.z }, { x: c.x, y: c.y, z: c.z }, 'cab'); if (!r || r.length < 25 || !this.laid(r.pts)) return;
    const { kind, x, z, heading } = v; this.world.removeVehicle(v.id); this.s.vehicle = this.world.spawnVehicle({ kind, x, z, heading, route: r.pts, pace: 11, vacant: kind === 'cab' });
  }
  /** Whoever is sent down a road needs the ground under all of it. In the first seconds of a drive some may still be on its way. */
  private laid(line: ArrayLike<number>): boolean { return this.world.map.arrived?.under(line) ?? true; }
  /** The van to follow, or the car behind. Sent out once we are moving. */
  private send(): void {
    const g = this.goals.find((x) => x.kind === 'follow' || x.kind === 'lose-tail'), r = this.trip.route;
    if (!g || !r || this.s.vehicle >= 0 || this.s.lost || r.length < 120) return;
    const c = this.world.cab, follow = g.kind === 'follow', p = follow ? this.onwards(r.pts, this.trip.at) : r.pts, n = p.length / 3; if (!this.laid(p)) return;
    let i = 0, run = 0; if (follow) while (i < n - 2 && run < this.trip.along + 32) { i++; run += Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 2] - p[i * 3 - 1]); }
    const asked = 'vehicle' in g ? g.vehicle ?? '' : '', kind = (KINDS.includes(asked) ? asked : 'car') as VehicleKind, x = follow ? p[i * 3] : c.x - Math.sin(c.heading) * 26, z = follow ? p[i * 3 + 2] : c.z + Math.cos(c.heading) * 26;
    this.s.vehicle = this.world.spawnVehicle({ kind, x, z, heading: c.heading, route: p.slice(i * 3), ...(follow ? this.ahead(g) : { pace: 10.5, vacant: kind === 'cab' }) });
    if (follow) this.s.waits = { x: p[n * 3 - 3], z: p[n * 3 - 1] };
    // A bus keeps to its own streets, and so do we as long as we are after it.
    if (kind === 'bus' && follow) this.trip.behind(this.world.vehicleRoute?.(this.s.vehicle) ?? null);
  }
  /** How somebody drives who does not know that we are behind them: gently, and not off into the distance while we sit at a light. */
  private ahead(g?: RideGoal): { pace: number; lead: true; label?: string } {
    const bus = g?.kind === 'follow' && g.vehicle === 'bus' ? this.blind(g.number) : undefined; return { pace: 8.2, lead: true, ...(bus ? { label: bus } : {}) };
  }
  /** The number on the front of the bus and where it says it is going, from the map when it knows them. */
  private blind(number?: string): string {
    const m = this.world.clock.minutes, night = m < 330 || m >= 1410, all = this.world.map.busRoutes ?? [], from = this.world.cab, to = this.trip.last_, near = (x: { stops: number[] }, p: { x: number; z: number }): number => { let best = Infinity, at = -1; x.stops.forEach((id, i) => { const s = this.world.map.busStops?.find((q) => q.id === id), d = s ? Math.hypot(s.x - p.x, s.z - p.z) : Infinity; if (d < best) { best = d; at = i; } }); return at; };
    // Of the two ways a route runs, the one that is going ours.
    const r = number ? all.find((x) => x.ref === number && near(x, from) < near(x, to)) ?? all.find((x) => x.ref === number) : all.find((x) => x.night === night);
    return number && !r ? number : r ? `${r.ref}  ${r.to}` : night ? 'N11' : '11';
  }
  /** A line to the end of leg `at`, and on past everything that is only driven by. */
  private onwards(line: Float32Array, at: number): Float32Array {
    const { legs } = this.trip, all = Array.from(line);
    for (let k = at; k < legs.length - 1 && !legs[k].stop; k++) { const r = this.world.map.graph.route(legs[k].pos, legs[k + 1].pos, 'cab'); if (!r) break; for (let i = 3; i < r.pts.length; i++) all.push(r.pts[i]); }
    return Float32Array.from(all);
  }
  /** The van waits at a stop on the way, like we do, and then leads on. */
  private lead(dt: number): void {
    const { trip } = this, w = this.s.waits, end = trip.last_; if (!w || !this.goals.some((g) => g.kind === 'follow') || this.s.lost || (this.again += dt) < 1.5) return; this.again = 0;
    if (Math.hypot(w.x - end.x, w.z - end.z) < 60 || Math.hypot(w.x - trip.leg.x, w.z - trip.leg.z) < 60) return;
    const v = this.world.vehicles.find((x) => x.id === this.s.vehicle); if (!v || Math.abs(v.speed) > 0.5 || Math.hypot(v.x - w.x, v.z - w.z) > 22) return;
    const r = this.world.map.graph.route({ x: v.x, y: v.y, z: v.z }, trip.leg.pos, 'cab', { heading: v.heading }) ?? this.world.map.graph.route({ x: v.x, y: v.y, z: v.z }, trip.leg.pos, 'cab'); if (!r) return;
    const { kind, x, z, heading } = v, route = this.onwards(r.pts, trip.at); if (!this.laid(route)) return; if (this.world.sendVehicle?.(v.id, route)) { this.s.waits = { x: route[route.length - 3], z: route[route.length - 1] }; return; } this.world.removeVehicle(v.id); this.s.vehicle = this.world.spawnVehicle({ kind, x, z, heading, route, ...this.ahead(this.goals.find((g) => g.kind === 'follow')) }); this.s.waits = { x: route[route.length - 3], z: route[route.length - 1] };
  }
  /** Ten times a second while they are aboard. */
  step(dt: number, waiting: boolean): void {
    const s = this.s;
    this.goals.forEach((g, i) => { if (g.kind === 'slow' && s.peak?.[i] != null) s.peak[i] = Math.max(s.peak[i], this.senses.mph()); });
    if (waiting) s.waited += dt;
    if (!this.goals.some((g) => g.kind === 'follow' || g.kind === 'lose-tail')) return;
    if (s.vehicle < 0) { if (this.senses.s.time > 2 && Math.abs(this.world.cab.speed) > 3) this.send(); return; }
    this.chase(dt); this.lead(dt);
    const v = this.world.vehicles.find((x) => x.id === s.vehicle), d = v ? Math.hypot(v.x - this.world.cab.x, v.z - this.world.cab.z) : 999;
    s.farFor = d > 130 ? s.farFor + dt : 0;
    if (s.farFor > 7) { s.lost = true; this.trip.behind(null); }
  }
  private left(deadline: number): number { let d = deadline - (this.s.there?.elapsed ?? this.s.there?.minutes ?? elapsedMinute(this.world.clock)); if (d < -720) d += 1440; if (d > 720) d -= 1440; return d; }
  /** How goal `i` stands now, or how it ended when `over`. */
  private one(g: RideGoal, over: boolean): { ok: boolean; risk: boolean; note: string } {
    const s = this.s, q = this.senses, i = this.goals.indexOf(g), start = s.start?.[i] ?? 0;
    switch (g.kind) {
      case 'arrive-by': { const m = this.left(this.info.deadline ?? 0), need = this.s.there ? 0 : (this.trip.secondsNeeded() * this.world.clock.rate) / 60; return { ok: m >= 0, risk: !over && m < need, note: m >= 0 ? `${Math.ceil(m)} min` : `${Math.ceil(-m)} min late` }; }
      case 'smooth': { const v = q.comfort(); return { ok: v >= g.min, risk: v < g.min + 0.06, note: `${Math.round(v * 100)}%` }; }
      case 'follow': return { ok: !s.lost, risk: s.farFor > 0, note: s.lost ? 'lost it' : '' };
      case 'lose-tail': return { ok: s.lost, risk: !s.lost, note: s.lost ? 'gone' : 'still there' };
      case 'meter': { const fare = q.fare(); return { ok: fare <= g.limit, risk: fare > g.limit * 0.85, note: '£' + fare.toFixed(2) }; }
      case 'at': { const t = Math.floor(s.there?.minutes ?? this.world.clock.minutes); return { ok: (t + 1440) % 1440 === g.limit, risk: t > g.limit && t - g.limit < 720, note: '' }; }
      case 'rough': { const n = q.times('bump') - start; return { ok: n >= g.limit, risk: false, note: n + ' bumps' }; }
      case 'quiet': { const n = Math.round(q.s.noise ?? 0); return { ok: n <= g.limit, risk: n > g.limit - 4, note: n + ' dB' }; }
      case 'do': case 'avoid': {
        const n = q.times(g.action) - start, done = n >= g.count || (g.kind === 'do' && g.count === 1 && SWITCHES.includes(g.action) && q.did(g.action));
        return { ok: g.kind === 'do' ? done : !done, risk: false, note: g.count > 1 ? Math.min(n, g.count) + ' of ' + g.count : '' };
      }
      case 'slow': {
        const peak = s.peak?.[i] ?? q.s.topMph, limit = g.mph ?? 27;
        // The cab is stopped by the time the receipt is printed. Use the
        // fastest speed while the request applied, including fractional limits.
        const speed = over ? Math.round(peak * 10) / 10 : Math.round(q.mph());
        return { ok: g.mph == null ? peak < 27 : peak <= limit, risk: peak > limit * 0.85, note: `${speed} mph` };
      }
      case 'scenic': return { ok: q.s.past.includes(g.via), risk: false, note: q.s.past.includes(g.via) ? 'seen it' : '' };
      case 'beat-satnav': { const t = this.info.satnav, yours = this.s.there?.seconds ?? q.s.time + (over ? 0 : this.trip.secondsLeft()); return { ok: t === null || yours <= t, risk: t !== null && yours > t, note: t === null ? '' : `${yours <= t ? '-' : '+'}${Math.round(Math.abs(yours - t))}s` }; }
      case 'wait': return { ok: s.waited >= g.seconds, risk: false, note: `${Math.min(g.seconds, Math.floor(s.waited))} of ${g.seconds}s` };
    }
  }
  /** What cannot be undone is settled on the way: a view seen, a tail lost, a speed gone over. */
  view(over = false): GoalView[] {
    return this.goals.map((g) => {
      const r = this.one(g, over), kept = g.kind === 'do' || g.kind === 'rough' || g.kind === 'scenic' || g.kind === 'lose-tail' || g.kind === 'wait', broken = (g.kind === 'avoid' || g.kind === 'quiet' || g.kind === 'meter' || g.kind === 'follow' || g.kind === 'slow') && !r.ok;
      const level = g.kind === 'smooth' ? Math.round(this.senses.comfort() * 100) / 100 : g.kind === 'wait' ? Math.round(Math.min(1, this.s.waited / g.seconds) * 100) / 100 : undefined; return { kind: g.kind, ...('action' in g ? { action: g.action } : {}), text: g.text, note: r.note, ...(level === undefined ? {} : { level }), state: over || broken || (kept && r.ok) ? (r.ok ? 'done' : 'failed') : r.risk ? 'risk' : 'going' };
    });
  }
  dispose(): void { this.trip.behind(null); if (this.s.vehicle >= 0) this.world.removeVehicle(this.s.vehicle); this.s.vehicle = -1; }
}
