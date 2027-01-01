/** Street hails: who puts an arm out, where, and where they want to go. */
import { Surface, type P2, type Ped, type Place, type Route, type SimMap, type SimWorld } from '../contracts';
import type { Flags, RideScript, When } from '../story';
import type { Rng } from '../sim/rng';
import type { FarePlan, Spot } from './fare';
import type { Life } from './life';
import { hailDoors } from './booking';
import type { Places } from './places';
import { crow, inside, pointAt } from './trip';

/** Kerbs a cab can pull up at, every 25 metres or so, findable by position. */
export class Kerbs {
  private readonly x: number[] = []; private readonly z: number[] = []; private readonly h: number[] = []; private readonly e: number[] = []; private readonly t: number[] = []; private readonly d: number[] = []; private readonly cells = new Map<number, number[]>();
  constructor(private readonly map: SimMap) {
    for (const e of map.graph.edges) {
      if (e.length < 34 || e.tunnel || e.layer !== 0 || e.bridge || e.cls === 'motorway' || e.cls === 'trunk' || e.cls === 'service' || e.cls === 'pedestrian') continue;
      for (const dir of [1, -1] as const) {
        if (dir === 1 ? !e.cab || !e.lanesFwd : !e.cabBack || !e.lanesBack) continue;
        for (let t = 15; t < e.length - 13; t += 25) {
          const p = pointAt(e.line ?? e.pts, t), fx = p.dx * dir, fz = p.dz * dir, off = e.width / 2 + 0.8;
          const i = this.x.length, x = p.x + fz * off, z = p.z - fx * off; if (!inside(map, x, z)) continue; // left of travel
          this.x.push(x); this.z.push(z); this.h.push(Math.atan2(fx, -fz)); this.e.push(e.id); this.t.push(t); this.d.push(dir);
          const k = key(x, z), c = this.cells.get(k); if (c) c.push(i); else this.cells.set(k, [i]);
        }
      }
    }
  }
  near(x: number, z: number, lo: number, hi: number): number[] {
    const out: number[] = [], r = Math.ceil(hi / CELL), cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const k of this.cells.get((cx + i + 4096) * 8192 + cz + j + 4096) ?? []) { const d = Math.hypot(this.x[k] - x, this.z[k] - z); if (d >= lo && d <= hi) out.push(k); }
    return out;
  }
  spot(i: number): Spot { const e = this.map.graph.edges[this.e[i]], name = this.map.graph.names[e.name] || 'a side street'; return { x: this.x[i], z: this.z[i], heading: this.h[i], edge: this.e[i], t: this.t[i], name, place: '' }; }
  get size(): number { return this.x.length; }
}
const kerbsOf = new WeakMap<SimMap, Kerbs>();
const CELL = 128, key = (x: number, z: number): number => (Math.floor(x / CELL) + 4096) * 8192 + Math.floor(z / CELL) + 4096;

/** The kerb beside a place's stopping point, where people wait for you. */
export const spotAt = (p: Place): Spot => ({ x: p.stop.x - Math.cos(p.stop.heading) * 2.1, z: p.stop.z - Math.sin(p.stop.heading) * 2.1, heading: p.stop.heading, edge: p.stop.edge, t: p.stop.t, name: p.name, place: p.id });
/** Would somebody standing here be inside a house, or have their nose against its wall? */
export function walled(map: SimMap, x: number, z: number): boolean {
  const y = map.terrain(x, z); for (const s of map.solidsNear(x, z, 0.3)) {
    if ((s.kind !== 'building' && s.kind !== 'wall') || s.minY > y + 1.7 || s.maxY < y + 0.4) continue; const r = s.ring; let within = false;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const ax = r[j], az = r[j + 1], dx = r[i] - ax, dz = r[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < 0.3) return true;
      if (r[i + 1] > z !== r[j + 1] > z && x < ((ax - r[i]) * (z - r[i + 1])) / (az - r[i + 1]) + r[i]) within = !within;
    }
    if (within) return true;
  }
  return false;
}
/** Has the pavement at a place arrived, as far as `waitAt` looks at it? */
export const paved = (map: SimMap, p: Place): boolean => map.arrived?.here(p.stop.x, p.stop.z, 24) ?? true;
/** Where `people` wait at a place, one behind the other: beside the stop, or where a house stands right at the kerb, nearer to the road or a few steps along the pavement. Until the map is here as far as that, beside the stop. */
export function waitAt(map: SimMap, p: Place, people: number): Spot {
  const s = spotAt(p); if (!paved(map, p)) return s; const fx = Math.sin(s.heading), fz = -Math.cos(s.heading), at = (along: number, out: number): { x: number; z: number } => ({ x: p.stop.x + fz * out + fx * along, z: p.stop.z - fx * out + fz * along });
  const free = (along: number, out: number): boolean => { for (let i = 0; i < people; i++) { const q = at(along - i * 0.8, out), g = map.surface(q.x, q.z); if ((i === 0 && g !== Surface.Pavement && g !== Surface.Plaza && (along || out < 2.1)) || walled(map, q.x, q.z)) return false; } return true; };
  for (let k = 0; k <= 14; k++) for (const along of k ? [-k, k] : [0]) for (const out of [2.1, 1.75, 1.5]) if (free(along, out)) return { ...s, ...at(along, out) };
  return s;
}

export interface Offer { id: number; plan: FarePlan; ped: number; /** Real seconds before they give up. */ left: number }
export interface Moment { month: number; half: 'day' | 'night'; minutes: number; weekday: number; weather: string; flags: Flags }

export const wants = (needs: string[] | undefined, flags: Flags): boolean => (needs ?? []).every((n) => (n.startsWith('!') ? !flags[n.slice(1)] : !!flags[n]));
export function suits(w: When, m: Moment): boolean {
  const h = m.minutes / 60, rush = (h >= 7 && h < 10) || (h >= 16 && h < 19), late = h >= 23 || h < 5;
  return (!w.shift.length || w.shift.includes(m.half)) && (!w.weather.length || w.weather.includes(m.weather as never)) && (!w.months.length || w.months.includes(m.month)) && (!w.weekend || m.weekday === 0 || m.weekday === 6 || (m.weekday === 5 && h >= 18)) && (!w.hours.length || (w.hours.includes('rush') && rush) || (w.hours.includes('late') && late));
}
const NOWHERE: readonly Place['kind'][] = ['shelter', 'garage', 'rank'];

/** Who gets in first of all, for everybody. Nobody should begin with a stranger who says nothing. */
export const FIRST_FARE = 'not-an-uber';

export class HailStand {
  private readonly minimum: number;
  offers: Offer[] = []; private next = 1; private wait = 3; private readonly recent: string[] = []; private readonly kerbs: Kerbs; private readonly byKind = new Map<string, Place[]>();
  constructor(private readonly world: SimWorld, private readonly scripts: RideScript[], private readonly rng: Rng, private readonly places?: Places) {
    // The small teaching maps can be less than a kilometre across.
    const boundary = world.map.playable;
    this.minimum = !boundary.length || boundary.some((p) => crow(p, boundary[0]) > 1000) ? 600 : 100;
    const known = kerbsOf.get(world.map); this.kerbs = known ?? new Kerbs(world.map); if (!known) kerbsOf.set(world.map, this.kerbs);
    for (const p of world.map.places) if (inside(world.map, p.stop.x, p.stop.z, 25)) { this.byKind.set(p.id, [p]); this.byKind.set(p.kind, [...(this.byKind.get(p.kind) ?? []), p]); }
    for (const { id } of hailDoors) {
      const p = places?.get(id);
      if (!p || this.byKind.has(id)) continue;
      this.byKind.set(id, [p]); this.byKind.set(p.kind, [...(this.byKind.get(p.kind) ?? []), p]);
    }
    // Somewhere they ask for by name that is not on the map's own list.
    for (const s of scripts) for (const id of [...(s.hail?.to ?? []), ...(s.hail?.from ?? [])]) { const p = this.byKind.has(id) ? undefined : places?.get(id); if (p) this.byKind.set(id, [p]); }
  }
  clear(): void { for (const o of this.offers) this.world.removePed(o.ped); this.offers = []; this.search = null; }
  /** Takes somebody off the pavement and into a fare. */
  take(o: Offer): void { this.offers = this.offers.filter((x) => x !== o); if (o.plan.script) { this.recent.push(o.plan.script.ride.id); if (this.recent.length > 6) this.recent.shift(); } }
  drop(o: Offer): void { this.world.removePed(o.ped); this.offers = this.offers.filter((x) => x !== o); }

  /** Which script turns up: the ones heard least, and never one of the last few. `not` are the ones that have nowhere to go from here. */
  pick(life: Life, m: Moment, not: readonly RideScript[] = []): RideScript | null {
    const fit = this.scripts.filter((s) => s.hail && (!s.ride.once || !life.heard[s.ride.id]) && !not.includes(s) && suits(s.hail.when, m) && wants(s.ride.needs, m.flags) && !this.offers.some((o) => o.plan.script === s)), pool = fit.filter((s) => !this.recent.includes(s.ride.id));
    // Nobody twice in a row: a stranger who keeps quiet is better than the same proposal again.
    if (!pool.length) return null;
    const first = life.stats.fares ? undefined : pool.find((s) => s.ride.id === FIRST_FARE); if (first) return first;
    // Something made for tonight's weather or this very month beats something that could happen any time.
    const w = pool.map((s) => { const h = life.heard[s.ride.id] ?? 0, when = s.hail!.when; return (s.hail!.weight * (when.weather.length ? 1.8 : 1) * (when.months.length ? 2.2 : 1)) / (1 + h * h * 6); });
    let r = this.rng() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) if ((r -= w[i]) <= 0) return pool[i];
    return pool[pool.length - 1];
  }
  /** Places they might be going from here, best first: a short hop, not a trek. Empty when there is nowhere of the kind they want near enough. */
  private destinations(s: RideScript | null, from: P2 & { edge: number }): Place[] {
    const all = this.world.map.places.filter((p) => this.byKind.has(p.id)), asked = s?.hail?.to ?? [], pool = [...new Set(asked.length ? asked.flatMap((k) => this.byKind.get(k) ?? []).map((p) => this.places?.get(p.id, s?.ride) ?? p) : all.filter((p) => !NOWHERE.includes(p.kind)))].filter((p) => p.stop.edge !== from.edge);
    // On a small map everything is close; then as far as it goes will do.
    const metres = 550, ideal = Math.min(metres, Math.max(0, ...all.map((p) => crow(p.stop, from))) * 0.6), near = pool.map((p) => ({ p, off: Math.abs(Math.log(Math.max(1, crow(p.stop, from)) / ideal)) })).filter((x) => x.off < (ideal < metres ? 2.2 : 0.95)).sort((a, b) => a.off - b.off).slice(0, 8), out: Place[] = [];
    for (const w = near.map((x) => Math.exp(-((x.off / 0.5) ** 2)) + 0.02); near.length && out.length < 4; ) { let r = this.rng() * w.reduce((a, b) => a + b, 0), k = 0; while (k < near.length - 1 && (r -= w[k]) > 0) k++; out.push(near.splice(k, 1)[0].p); w.splice(k, 1); }
    return out;
  }
  /** One-way streets can make a trek of a short hop. */
  private hop(from: Spot, to: Place): boolean { return this.short(this.road(from, to)); }
  private short(metres: number): boolean { return metres >= this.minimum && metres <= 1000; }
  /** Metres by road, or 0 when there is no way. */
  private road(from: Spot, to: Place): number { return this.world.map.graph.route({ edge: from.edge, t: from.t }, { edge: to.stop.edge, t: to.stop.t }, 'cab', { heading: from.heading, arrive: to.stop.heading, flat: true })?.length ?? 0; }
  /** A bit of kerb for somebody to stand on, ahead of the bonnet mostly. Whether a cab can get to it is another matter. */
  private kerb(careful: boolean): Spot | null {
    const c = this.world.cab, fx = Math.sin(c.heading), fz = -Math.cos(c.heading), all = this.kerbs.near(c.x, c.z, 50, careful ? 145 : 230);
    for (let tries = 0; tries < 12 && all.length; tries++) { const spot = this.kerbs.spot(this.rng.pick(all)), d = crow(spot, c), ahead = ((spot.x - c.x) * fx + (spot.z - c.z) * fz) / d; if (ahead >= (careful && tries < 9 ? 0.35 : -0.3) && !this.offers.some((o) => crow(o.plan.from, spot) < 45) && !walled(this.world.map, spot.x, spot.z)) return spot; }
    return null;
  }
  /** Outside one of the places a script insists on. */
  private outside(s: RideScript): Spot | null { const c = this.world.cab, near = [...new Set(s.hail!.from.flatMap((k) => this.byKind.get(k) ?? []))].filter((p) => { const d = crow(p.stop, c); return d > 60 && d < 420; }); return near.length ? waitAt(this.world.map, this.rng.pick(near), 1) : null; }

  /** On the first cut, give the driver a hand to look for between here and the booking.
   * The ordinary search finishes the offer, one route per tick. It can be driven straight past. */
  onWay(route: Route | null): void {
    if (!route || route.length < 80) { this.wait = 0; return; }
    const p = pointAt(route.pts, Math.min(75, route.length / 2));
    const near = this.kerbs.near(p.x, p.z, 0, 35).map((id) => this.kerbs.spot(id))
      .filter((s) => Math.sin(s.heading) * p.dx - Math.cos(s.heading) * p.dz > 0.7 && !walled(this.world.map, s.x, s.z))
      .sort((a, b) => crow(a, p) - crow(b, p));
    this.wait = 3;
    this.search = { not: [], kerb: near[0] ?? null, tries: 0, from: null, to: [], along: true };
  }
  /** Looking for the next one: who, from where, to where. Finding a road is slow, so it asks for one at a time and carries on next time. */
  private search: { /** Somebody with a lot to say who wants to go a bit further than most. */ spare?: { s: RideScript; from: Spot; to: Place }; along?: boolean; not: RideScript[]; kerb: Spot | null; tries: number; s?: RideScript | null; from: Spot | null; to: Place[] } | null = null;
  private look(life: Life, m: Moment): void {
    const q = this.search!, c = this.world.cab, { graph } = this.world.map;
    if (!q.kerb) {
      const spot = this.kerb(q.tries < 8), r = spot && graph.route({ x: c.x, y: c.y, z: c.z }, { edge: spot.edge, t: spot.t }, 'cab', { heading: c.heading, flat: true });
      if (r && r.length < crow(spot, c) * 1.6 + 85) q.kerb = spot; else if (++q.tries > 14) this.search = null; return;
    }
    if (q.s === undefined) { q.s = q.not.length < 10 ? this.pick(life, m, q.not) : null; q.from = q.s?.hail?.from.length ? (q.along ? null : this.outside(q.s)) : q.kerb; q.to = q.from ? this.destinations(q.s, q.from) : []; }
    let { s, from } = q, to: Place | undefined;
    if (!s && q.spare) ({ s, from, to } = q.spare);
    else {
      to = q.to.shift();
      if (!to) { if (!s) this.search = null; else { q.not.push(s); q.s = undefined; } return; }
      if (!from) return; const metres = this.road(from, to);
      if (!this.short(metres)) { if (s && !q.spare && metres > this.minimum && metres < 1800) q.spare = { s, from, to }; return; }
    }
    this.search = null; const who = s?.ride.passengers ?? [`street-${this.rng.int(1, 999)}`];
    const ped = this.world.spawnPed({ x: from.x, z: from.z, heading: from.heading + Math.PI / 2, character: who[0], anim: 'hail', hailing: true });
    this.offers.push({ id: this.next++, ped, left: 60 + this.rng() * 80, plan: { kind: 'street', script: s, people: who, from, to: to.id, via: [] } });
  }
  /** Puts somebody at one particular kerb with an arm up, and has them wait for you: the script called `id` if it is there, or anybody with something to say. They want to go to `where`, if that is not too far. */
  plant(from: Spot, life: Life, m: Moment, id = '', where = ''): Offer | null {
    const not: RideScript[] = [], known = where ? this.places?.get(where) : undefined; let s = this.scripts.find((x) => x.ride.id === id) ?? this.pick(life, m), to: Place | undefined = known && this.hop(from, known) ? known : undefined;
    for (let tries = 0; tries < 6 && s && !to; tries++) { to = this.destinations(s, from).find((x) => this.hop(from, x)); if (to) break; not.push(s); s = this.pick(life, m, not); }
    if (!s || !to) return null;
    const who = s.ride.passengers, ped = this.world.spawnPed({ x: from.x, z: from.z, heading: from.heading + Math.PI / 2, character: who[0], anim: 'hail', hailing: true }), o: Offer = { id: this.next++, ped, left: 600, plan: { kind: 'street', script: s, people: who, from, to: to.id, via: [], ...(s.ride.id === FIRST_FARE ? { keen: true } : {}) } };
    this.offers.push(o); this.first = o; return o;
  }
  private first: Offer | null = null;
  /** The very first passenger is still there with an arm up. */ get early(): Offer | null { return this.first && this.offers.includes(this.first) ? this.first : null; }
  /** Back on the same bit of pavement with an arm up, after the page has been closed. */
  again(plan: FarePlan, left: number): void {
    const { from } = plan, o: Offer = { id: this.next++, ped: this.world.spawnPed({ x: from.x, z: from.z, heading: from.heading + Math.PI / 2, character: plan.people[0], anim: 'hail', hailing: true }), left, plan };
    this.offers.push(o); if (plan.script?.ride.id === FIRST_FARE) this.first = o;
  }
  /** The first night: whoever you stop for, this one is quicker. He runs over from up the road, or comes up from behind when that is a long way off. */
  private hurry(o: Offer, at: P2): Offer {
    const { cab: c, map } = this.world, s = Math.sin(c.heading), k = Math.cos(c.heading);
    if (crow(o.plan.from, c) > 42) {
      const p = [12, 10, 15, 8].map((d) => ({ x: c.x - s * d - k * 3, z: c.z + k * d - s * 3 })).find((q) => !walled(map, q.x, q.z));
      if (p) { this.world.removePed(o.ped); o.ped = this.world.spawnPed({ ...p, heading: c.heading, character: o.plan.people[0], anim: 'run' }); }
    }
    const near = this.under();
    o.plan.from = { ...o.plan.from, x: at.x, z: at.z, heading: c.heading, ...(near ? { edge: near.edge, t: near.t } : {}) };
    return o;
  }
  /** He does not wait to be fetched either: stop anywhere near him and he comes. */
  keen(within: number): Offer | null { const { first } = this, c = this.world.cab; return first && this.offers.includes(first) && crow(first.plan.from, c) < within ? this.hurry(first, { x: c.x - Math.cos(c.heading) * 2, z: c.z - Math.sin(c.heading) * 2 }) : null; }
  /** The road the cab stands on. */
  private under(): { edge: number; t: number } | null { const c = this.world.cab; return this.world.map.graph.nearestEdge(c.x, c.z, { maxDist: 20, hintY: c.y, profile: 'cab' }); }
  /** Call a few times a second while the light is on. `busy` is how much work there is about, 1 for an ordinary night. */
  update(dt: number, life: Life, m: Moment, busy: number): void {
    const c = this.world.cab;
    for (const o of [...this.offers]) {
      const d = crow(o.plan.from, c); o.left -= dt;
      if (d > 330 || (o.left <= 0 && d > 70)) this.drop(o);
    }
    if (dt <= 0) return;
    if (this.search) { this.look(life, m); return; }
    // With a crowd that hails for itself there is less to add.
    if (this.offers.length >= 3 || (this.wait -= dt * (this.crowd().length > 1 ? 0.35 : 1)) > 0) return;
    this.wait = (6 + this.rng() * 11) / Math.max(0.15, busy); this.search = { not: [], kerb: null, tries: 0, from: null, to: [] };
  }
  /** Whoever the cab has just stopped beside: one of ours, or anybody in the crowd with an arm up. */
  beside(reach: number, life: Life, m: Moment): Offer | null {
    const c = this.world.cab, x = c.x - Math.cos(c.heading) * 0.95, z = c.z - Math.sin(c.heading) * 0.95, far = (p: { x: number; z: number }): number => Math.hypot(p.x - x, p.z - z);
    let best: Offer | null = null, d = reach; for (const o of this.offers) if (far(o.plan.from) < d) { d = far(o.plan.from); best = o; }
    let ped: Ped | null = null; for (const p of this.crowd()) if (far(p) < d) { d = far(p); ped = p; }
    const { first } = this; if (first && first !== best && (ped || best) && this.offers.includes(first)) return this.hurry(first, ped ?? best!.plan.from);
    return ped ? this.adopt(ped, life, m) : best;
  }
  /** People in the street who want a cab, that nobody has asked the game about. */
  crowd(): Ped[] { return this.world.peds.filter((p) => p.hailing && !p.character && !this.offers.some((o) => o.ped === p.id) && !this.refused.has(p.id)); }
  private readonly refused = new Set<number>();
  /** Turns somebody in the crowd into a fare, with somewhere to go and something to say. */
  private adopt(p: Ped, life: Life, m: Moment): Offer | null {
    const { cab: c, map: { graph } } = this.world, near = this.under() ?? graph.nearestEdge(p.x, p.z, { maxDist: 30, hintY: p.y, profile: 'cab' }); if (!near) return null;
    const from: Spot = { x: p.x, z: p.z, heading: c.heading, edge: near.edge, t: near.t, name: graph.names[graph.edges[near.edge].name] || 'a side street', place: '' }, not = this.scripts.filter((x) => x.hail?.from.length && !x.hail.from.includes('street'));
    let s: RideScript | null = null, to: Place | undefined, spare: { s: RideScript | null; to: Place } | undefined;
    for (let tries = 0; tries < 8 && !to; tries++) {
      s = tries < 7 ? this.pick(life, m, not) : null; if (s) not.push(s); else if (spare) break;
      for (const x of this.destinations(s, from).slice(0, s ? 2 : 4)) { const metres = this.road(from, x); if (this.short(metres)) { to = x; break; } if (!spare && metres > Math.min(350, this.minimum) && metres < 2200) spare = { s, to: x }; }
      if (!s) break;
    }
    // Rather a longer drive than somebody with an arm up who will not get in.
    if (!to && spare) ({ s, to } = spare);
    if (!to) { this.refused.add(p.id); return null; }
    const o: Offer = { id: this.next++, ped: p.id, left: 60, plan: { kind: 'street', script: s, people: s?.ride.passengers ?? [`street-${1 + (p.look % 999)}`], from, to: to.id, via: [] } };
    this.offers.push(o); return o;
  }
}
/** How much work there is: rain is good for business, January is not. */
export function workAbout(m: Moment): number {
  const h = m.minutes / 60, month = [0.5, 0.8, 0.9, 1, 1, 1.15, 1.5, 0.7, 1, 1.05, 1.1, 1.5][m.month - 1], hour = h < 5 ? 0.8 : h < 7 ? 0.5 : h < 10 ? 1.25 : h < 16 ? 0.85 : h < 19.5 ? 1.25 : 1.1;
  return month * hour * (m.weather === 'rain' || m.weather === 'storm' ? 1.45 : m.weather === 'snow' ? 1.5 : m.weather === 'drizzle' ? 1.2 : 1);
}
