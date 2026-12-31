import type { PlaceKind } from '../../contracts';
import { cheering, crowdAt, doorsOf, curve, type Area } from '../traffic/demand';
import { hash01 } from '../traffic/rng';
import { FOOT, HOUSE } from './feet';
import { Do, Job, type Person } from './person';
import type { Crowd } from './crowd';
import { spot, type Way } from './way';
import { inUse, mouth, STATIONS } from '../../map/stations';

type Kind = PlaceKind | 'stop' | 'chat';
/** Somewhere people stand about: outside a pub, at a bus stop, or a few friends on a busy street. */
export interface Site {
  id: number; kind: Kind; way: Way; /** Middle, along the way and in the world. */ s: number; x: number; y: number; z: number;
  /** Where each person stands: x, z and heading. Filled in order, group by group. */ seats: number[]; who: (Person | null)[]; have: number;
  /** Bus stop id, or -1. */ stop: number; /** By seat: 0 in a group, 1 in a queue, 2 on the door, 3 alone with their back to the wall. */ role: number[]; /** Which group each seat is in. */ group: number[]; /** Usual size of the crowd against what the hour suggests. */ share: number; area: Area; /** Where the door is, or -1. */ door: number; /** People due through it, in or out. */ flow?: number;
}

const sp = spot(), sq = spot();
/** Places where somebody always waits by the wall. They used to sit, but the sim knows of no step, ledge or bench, so they sat on air. */ const WAITS = new Set<Kind>(['pub', 'club', 'theatre', 'landmark', 'museum', 'park', 'station']);
/** Places families go. */ const SMALL = new Set<Kind>(['park', 'museum', 'landmark', 'market']);
/** How likely a few friends are to be standing about at any one likely spot, by hour. */
const CHAT = [0.5, 0.4, 0.2, 0.06, 0.01, 0.01, 0.03, 0.06, 0.1, 0.12, 0.14, 0.18, 0.26, 0.26, 0.2, 0.18, 0.22, 0.34, 0.48, 0.55, 0.6, 0.6, 0.6, 0.55];
export const LIVELY: Record<Area, number> = { soho: 1.2, theatreland: 1.1, 'west-end': 1, east: 1, shops: 0.9, fitzrovia: 0.9, 'south-bank': 0.8, terminus: 0.7, marylebone: 0.6, city: 0.6, mayfair: 0.6, legal: 0.5, bloomsbury: 0.5, smart: 0.5, westminster: 0.45, homes: 0.2 };
/** When a place is asked whether it ever has a crowd: a Friday in June, by day, early evening and late. */ const TRIES = [750, 1130, 1330].map((minutes) => ({ month: 6, day: 4, weekday: 5, minutes, rate: 1 }));

/** How much of a station's crowd one of its ways in gets: Bank has sixteen of them. */ const SHARE = new Map(STATIONS.stations.map((s) => { const n = STATIONS.entrances.filter((e) => e.station === s.id && inUse(e)).length; return [s.id, Math.min(0.9, 1.5 / Math.sqrt(Math.max(1, n)))]; }));
const DOORS = STATIONS.entrances.filter(inUse).map(mouth);
/** Knots of people: who stands where, and what they get up to. */
export class Sites {
  readonly all: Site[] = []; private near: Site[] = []; private turn = 0;
  private readonly places = new Set<number>(); private readonly stops = new Set<number>(); private readonly seen = new Set<number>();
  constructor(private readonly c: Crowd) {}

  /** Finds out which sites are in play. Called when the cab has moved on a bit. */
  survey(x: number, z: number, r: number, ways: readonly Way[]): void {
    const { map, weather } = this.c.host;
    map.places.forEach((p, i) => {
      if (this.places.has(i) || Math.abs(p.x - x) > r || Math.abs(p.z - z) > r) return; let best: Site | null = null, ready = false;
      if (p.kind === 'station' && DOORS.some((d) => Math.hypot(d.x - p.x, d.z - p.z) < 160)) { this.places.add(i); return; } // its real doors have the crowd
      // At its own front, or if that is not on a street, where the cabs pull in, or failing that anywhere near.
      for (const look of [(): Way | null => this.beside(p.x, p.z), (): Way | null => this.beside(p.stop.x, p.stop.z, p.stop.edge, 5), (): Way | null => this.beside(p.x, p.z, -1, 12, 30), (): Way | null => this.beside(p.stop.x, p.stop.z, -1, 16, 48)]) { const w = look(); if (!w) continue; ready = true; const o = this.lay(p.kind, w, sp.s, -1, 34, i); if (o && o.group.length > (best?.group.length ?? 0)) best = o; if (best && best.group.length > 16) break; }
      if (!ready) return; this.places.add(i); if (best && TRIES.some((c) => crowdAt(p.kind, c, weather, best.area) > 0.5)) this.keep(best);
    });
    this.trains(x, z, r);
    (map.busStops ?? []).forEach((b, i) => { if (this.stops.has(i) || Math.abs(b.x - x) > r || Math.abs(b.z - z) > r) return; const w = this.beside(b.x, b.z, b.edge); if (w) { this.stops.add(i); this.keep(this.lay('stop', w, sp.s, b.id, 10, i)); } });
    for (const w of ways) {
      if (w.kind !== 'side' || this.seen.has(w.id)) continue; this.seen.add(w.id); if (w.typ < 1.3 || w.edge.cls === 'motorway' || w.edge.cls === 'service') continue;
      for (let s = 7 + 14 * hash01(w.id, 11), j = 0; s < w.s1 - 7; s += 16 + 16 * hash01(w.id * 61 + j, 12), j++) if (s > w.s0 + 6 && !this.all.some((o) => o.way === w && Math.abs(o.s - s) < (o.kind === 'chat' ? 8 : 14))) this.keep(this.lay('chat', w, s, -1, 2 + ((hash01(w.id * 61 + j, 13) * 3.2) | 0), w.id * 61 + j));
    }
    this.near = this.all.filter((s) => Math.abs(s.x - x) < r && Math.abs(s.z - z) < r);
  }

  private readonly doors = new Set<number>(); /** Those that had no pavement before them until we made some. */ private readonly fronts = new Set<number>();
  /** Everybody uses the doors that are really there: each way in to a station has its own share of the crowd, and people come up the stairs where the stairs are. */
  private trains(x: number, z: number, r: number): void {
    const { pave } = this.c, roads = this.c.host.map.graph.edges.length;
    STATIONS.entrances.forEach((e, i) => {
      if (!inUse(e) || this.doors.has(i)) return; const m = mouth(e), px = m.x + m.nx * 0.7, pz = m.z + m.nz * 0.7; if (Math.abs(px - x) > r || Math.abs(pz - z) > r) return;
      const made = this.fronts.has(i), w = this.beside(px, pz, -1, 1.5, 6) ?? (made ? this.beside(px, pz) : null), s = sp.s, o = w && this.lay('station', w, s, -1, 20, 5000 + i);
      // No pavement before it, or only the edge of a way over the square with no room to stand: it gets a forecourt of its own.
      if (!made && (!w || !o || (o.group.length < 12 && w.edge.id >= roads))) { if (pave.done && Math.hypot(px - x, pz - z) < r - 45) { this.fronts.add(i); pave.forecourt(px, pz, m.nx, m.nz); } return; }
      if (!w || !o) return; this.doors.add(i); const a = w.locate(px, pz, s, sq), v = Math.max(0.2, Math.min(a.v, a.w)); o.door = s; if (e.kind !== 'front' && v < a.w - 0.4) w.porch.set(s, v);
      o.share *= SHARE.get(e.station) ?? 0.5; o.x = px; o.z = pz; this.keep(o);
    });
  }

  /** The strip that has this point at its wall or on it, or no more than `off` metres out in the road. Leaves the place along it in `sp`. */
  private beside(x: number, z: number, edge = -1, off = 1.5, near = 16): Way | null {
    let best: Way | null = null, at = 0;
    for (const w of this.c.pave.near(x, z, near + 2)) { if (w.kind !== 'side' || (edge >= 0 && w.edge.id !== edge)) continue; const a = w.locate(x, z, w.len / 2, sp); if (a.s < w.s0 - 2 || a.s > w.s1 + 2 || a.v < -off) continue; const d = Math.max(0, a.v - a.w, -a.v); if (d < near) { near = d; best = w; at = Math.max(w.s0 + 1, Math.min(w.s1 - 1, a.s)); } }
    sp.s = at; return best;
  }

  /** Works out where people would stand. Groups are loose circles against the building line, or a row along it where the pavement is narrow. */
  private lay(kind: Kind, way: Way, s: number, stop: number, most: number, salt: number): Site | null {
    const { feet } = this.c, seats: number[] = [], group: number[] = [], role: number[] = []; let g = 0, job = 0;
    const put = (at: number, v: number, h: number): boolean => {
      const a = way.at(at, v, sq), x = a.x, z = a.z; if (at < way.s0 + 0.5 || at > way.s1 - 0.5 || v < -0.05 || v > a.w + 0.05 || feet.at(x, z, way.level) || feet.under(x, z, way.level) !== FOOT) return false;
      for (const e of way.exits) if (Math.abs(e.s - at) < 2.2 && v < 1.6) return false; // do not stand in the way of people crossing
      for (let i = 0; i < seats.length; i += 3) if ((seats[i] - x) ** 2 + (seats[i + 1] - z) ** 2 < 0.36) return false;
      seats.push(x, z, h); group.push(g); role.push(job); return true;
    };
    const m = way.at(s, 0, sp), out = Math.atan2(-m.ux, m.uz), mx = m.x + (m.ux * m.w) / 2, mz = m.z + (m.uz * m.w) / 2; // `out` faces the road
    if (stop >= 0) {
      const w = m.w, up = way.hand < 0 || way.edge.oneway ? -1 : 1, look = Math.atan2(-m.ux * 0.8 + m.fx * up * 0.6, m.uz * 0.8 - m.fz * up * 0.6);
      for (let i = 0; seats.length < most * 3 && i < 16; i++) { g = i >> 1; const row = i % 3 === 2 && w > 2 ? 0.75 : 0.12; put(s + (i & 1 ? 1 : -1) * (0.5 + 0.42 * i) + 0.2 * hash01(salt * 17 + i, 3), Math.min(w, row + 0.15 * hash01(salt * 17 + i, 4)), look + 0.5 * (hash01(salt * 17 + i, 5) - 0.5)); }
    } else if (kind === 'rank') { // one behind the other, the first of them where the cabs come from
      job = 1; for (const on of way.hand < 0 ? [1, -1] : [-1, 1]) {
        if (seats.length >= 15) break; seats.length = group.length = role.length = g = 0; const back = Math.atan2(-m.fx * on, m.fz * on);
        for (let i = 0; seats.length < 14 * 3 && i < 22; i++, g++) put(s + on * 0.78 * i, m.w > 1.5 ? 0.45 + 0.12 * hash01(salt * 131 + i, 14) : m.w, back + 0.5 * (hash01(salt * 131 + i, 15) - 0.5));
      }
    } else for (let k = 0; seats.length < most * 3 && k < 14; k++, g++) {
      if (kind === 'club' && k < 2) { // two on the door, and a queue along the wall
        job = 2; put(s + (k ? 0.75 : -0.75), Math.max(0, m.w - 0.1), out); job = 1; if (k) for (let i = 0; i < 8; i++) { g++; put(s + 1.6 + 0.68 * i, Math.max(0, m.w - 0.05 - 0.12 * hash01(salt * 131 + i, 14)), Math.atan2(-m.fx, m.fz)); } job = 0; continue;
      }
      if (k === 3 && WAITS.has(kind)) { job = 3; const a = way.at(s + 1.1, 0, sq); put(s + (kind === 'club' ? -1.7 : 1.1), a.w, Math.atan2(-a.ux, a.uz)); job = 0; g++; }
      const n = kind === 'chat' ? most : 2 + ((hash01(salt * 131 + k, 6) * 3.4) | 0), side = k & 1 ? 1 : -1, at = kind === 'chat' ? s : s + side * (1.7 + 2.3 * (k >> 1)) + (kind === 'club' && side > 0 ? 3.5 : 0) + 0.4 * (hash01(salt * 131 + k, 7) - 0.5), a = way.at(at, 0, sq), w = a.w, r = 0.42 / Math.sin(Math.PI / Math.max(2, n)), deep = Math.min(r, (Math.min(w, 5) - 0.85) / 2, w < 2.4 ? 0.3 : 9), turn = hash01(salt * 131 + k, 8) * Math.PI;
      if (deep >= 0.3) { // a circle, squashed if there is not much room
        const v = w - deep - 0.05 - (w > 5 ? (w - 5) * hash01(salt * 131 + k, 9) : 0), long = r * Math.min(1.5, r / deep);
        for (let i = 0; i < n; i++) { const t = turn + (i * 2 * Math.PI) / n, ds = Math.cos(t) * long, dv = Math.sin(t) * deep; put(at + ds, Math.min(w, v + dv), Math.atan2(-(a.fx * ds + a.ux * dv), a.fz * ds + a.uz * dv)); }
      } else for (let i = 0; i < n; i++) { const ds = (i - (n - 1) / 2) * 0.72, lean = -Math.sign(ds || 0.1) * 0.9; put(at + ds, w, Math.atan2(-a.ux + a.fx * lean, a.uz - a.fz * lean)); }
    }
    if (seats.length < 6 && stop < 0 && kind !== 'station') return null; // a station door has people coming and going where nobody can stand
    const hw = way.at(s, m.w + 0.6, sq), door = feet.at(hw.x, hw.z, way.level) & HOUSE ? s : -1;
    return { id: -1, kind, way, s, x: mx, y: way.level ? this.c.host.map.ground(mx, mz, 1e3).y : this.c.host.map.terrain(mx, mz), z: mz, seats, who: new Array(group.length).fill(null), have: 0, stop, group, role, share: kind === 'chat' ? 1 : 0.65 + 0.7 * hash01(salt, 10), area: this.c.road.net.areaOf(way.edge), door };
  }
  private keep(s: Site | null): void { if (s) { s.id = this.all.length; this.all.push(s); } }

  /** How many should be here now. */
  want(s: Site): number {
    const { clock, weather, density } = this.c.host, busy = Math.min(1, this.c.demandAt(s.area).walkers / 9);
    if (s.kind === 'chat') return hash01(s.id, 21) < curve(CHAT, clock.minutes) * LIVELY[s.area] * Math.min(1.1, Math.max(0.15, s.way.busy)) * (0.35 + 0.65 * busy) * (1 - 0.65 * weather.rain) * Math.min(1, density.people * 1.3) ? s.group.length : 0;
    if (s.kind === 'stop') return Math.min(s.group.length, Math.round(5.5 * busy * s.share * density.people));
    return Math.min(s.group.length, Math.round(crowdAt(s.kind, clock, weather, s.area) * s.share * density.people));
  }

  /** Seconds between two calls of `tick`. */ private static readonly DT = 4 / 60;
  /** People through the doors of the places near the player. */
  private flow(): void {
    const { near, c } = this, { cab, clock, density } = c.host; for (const s of near) {
      if (s.door < 0 || s.kind === 'chat' || s.kind === 'stop' || Math.hypot(s.x - cab.x, s.z - cab.z) > 115) continue; const rate = doorsOf(s.kind, clock, s.area); if (!rate) continue;
      s.flow = Math.min(2, (s.flow ?? 0) + Math.abs(rate) * s.share * Math.min(1, density.people) * Sites.DT); if (s.flow >= 1 && (rate > 0 ? c.pour(s.way, s.door) : this.goIn(s))) s.flow -= 1;
    }
  }
  /** One of those outside has finished their cigarette and goes in. */
  private goIn(s: Site): boolean {
    const at = (c: Person): boolean => c.doing === Do.Stand && !s.role[c.seat]; let p: Person | null = null; for (let k = 0; k < 6 && !p; k++) { const q = s.who[(this.c.rng() * s.who.length) | 0]; if (q && at(q)) p = q; } if (!p) return false;
    this.free(p); p.job = Job.Pass; p.begin(Do.Walk); p.way = s.way; s.way.locate(p.x, p.z, s.s, sp); p.s = sp.s; p.v = sp.v; p.dir = s.door >= p.s ? 1 : -1; p.planned = true; p.exit = null; p.door = s.door; return true;
  }

  /** Looks at one or two sites and lets people join or leave. `now` fills them at once. */
  tick(now: boolean): void {
    const { near, c } = this; if (!now) this.flow();
    for (let n = now ? near.length : 2; n > 0 && near.length; n--) {
      const s = near[(this.turn = (this.turn + 1) % near.length)], all = this.want(s), want = all && c.worth(s.x, s.z) < 0.5 ? (s.kind === 'chat' ? 0 : Math.ceil(all * 0.3)) : all, d = Math.hypot(s.x - c.host.cab.x, s.z - c.host.cab.z); if (d > 150 && !s.have) continue;
      if (s.have < want) { const unseen = now || c.away(s.x, s.z, s.y); for (let k = 0; s.have < want && k < (unseen ? 30 : 1); k++) if (!this.join(s, unseen)) break; }
      else if (s.have > want + (s.kind === 'chat' ? 0 : 1)) this.leave(s, c.away(s.x, s.z, s.y));
    }
  }

  private join(s: Site, unseen: boolean): boolean {
    const { c } = this, seat = s.who.indexOf(null); if (seat < 0 || c.full) return false; const x = s.seats[seat * 3], z = s.seats[seat * 3 + 1], h = s.seats[seat * 3 + 2]; let p: Person | null = null;
    if (c.occupied(x, z, 0.4) || c.dodge.inPath(x, z)) return false;
    if (unseen) { p = c.born(x, z, h, s.way.level, s.area); if (!p) return false; p.begin(Do.Stand); }
    else if (s.door >= 0 && c.rng() < 0.7) { const a = s.way.at(s.door, 0, sq); if (c.occupied(a.x + a.ux * a.w, a.z + a.uz * a.w, 0.6) || c.dodge.inPath(a.x + a.ux * a.w, a.z + a.uz * a.w)) return false; p = c.born(a.x + a.ux * a.w, a.z + a.uz * a.w, Math.atan2(-a.ux, a.uz), s.way.level, s.area); if (!p) return false; p.begin(Do.Door); p.bound = true; p.show('exit', true); }
    else { const n = c.grid.near(s.x, s.z, 12, c.buf); for (let i = 0; i < n; i++) { const q = c.people[c.buf[i]]; if (q.job === Job.Pass && q.doing === Do.Walk && !q.lead && !q.led && !q.late && q.way === s.way) { p = q; break; } } if (!p) return false; p.begin(Do.Go); }
    p.job = s.kind === 'stop' ? Job.Bus : Job.Site; p.site = s.id; p.seat = seat; p.way = s.way; p.s = s.s; p.tx = x; p.tz = z; p.th = h; p.then = Do.Stand; p.exit = null; p.door = -1; if (unseen || p.bound) p.underTen = SMALL.has(s.kind) && !s.role[seat] && seat > 0 && s.group[seat] === s.group[seat - 1] && s.who[seat - 1] !== null && !s.who[seat - 1]!.underTen && c.rng() < 1.4 * c.demandAt(s.area).families; s.who[seat] = p; s.have++; this.busy(p, s, true); if (p.bound) p.left = 0.7; if (unseen) p.show(p.act, true); return true;
  }

  private leave(s: Site, unseen: boolean): void {
    const { c } = this; for (let i = s.who.length - 1; i >= 0; i--) { const p = s.who[i]; if (!p || p.doing !== Do.Stand) continue; if (unseen) { c.drop(p); return; } this.free(p); p.job = Job.Pass; p.begin(Do.Walk); p.planned = false; p.dir = c.rng() < 0.5 ? 1 : -1; c.walk.aim(p, s.way, p.dir); return; }
  }
  /** Gives up someone's place. */
  free(p: Person): void { if (p.site < 0) return; const s = this.all[p.site]; if (s.who[p.seat] === p) { s.who[p.seat] = null; s.have--; if (s.kind === 'rank') this.moveUp(s, p.seat); } p.site = p.seat = -1; }
  /** The first in the queue at the taxi rank here. */
  first(x: number, z: number): Person | null { for (const s of this.near) if (s.kind === 'rank' && Math.hypot(s.seats[0] - x, s.seats[1] - z) < 40) { const p = s.who[0]; if (p && p.doing === Do.Stand && !p.ride) return p; } return null; }
  /** Somebody has left the queue: those behind take a step. */
  private moveUp(s: Site, gap: number): void { for (let i = gap; i + 1 < s.who.length; i++) { const q = s.who[i + 1]; s.who[i] = q; s.who[i + 1] = null; if (q) { q.seat = i; q.tx = s.seats[i * 3]; q.tz = s.seats[i * 3 + 1]; q.th = s.seats[i * 3 + 2]; } } }

  /** Picks something for someone to be doing where they stand. */
  private busy(p: Person, s: Site, first: boolean): number | null {
    const r = this.c.rng(), late = this.c.host.clock.minutes < 300 || this.c.host.clock.minutes > 1320; p.left = 4 + 11 * this.c.rng() * (first ? this.c.rng() : 1);
    if (s.role[p.seat] === 2) { p.act = r < 0.8 ? 'idle' : 'wait'; p.drunk = false; } else if (s.role[p.seat] === 1) p.act = r < 0.35 ? 'phone' : r < 0.6 ? 'talk' : r < 0.85 ? 'wait' : 'idle';
    else if (s.role[p.seat] === 3) p.act = r < 0.4 ? 'phone' : r < 0.7 ? 'wait' : r < 0.85 ? 'smoke' : 'idle';
    else if (s.kind === 'stop') p.act = r < 0.35 ? 'phone' : r < 0.75 ? 'wait' : 'idle';
    else if (s.kind === 'station') p.act = r < 0.4 ? 'phone' : r < 0.65 ? 'wait' : r < 0.85 ? 'talk' : 'smoke';
    else if (s.kind === 'club') p.act = p.drunk && r < 0.4 ? 'drunk' : r < 0.22 ? 'dance' : r < 0.55 ? 'talk' : r < 0.75 ? 'smoke' : r < 0.85 ? 'phone' : 'idle';
    else if (s.kind === 'pub' && r < 0.5 * cheering(this.c.host.clock)) p.act = 'dance';
    else p.act = p.drunk && r < 0.35 ? 'drunk' : r < 0.45 ? 'talk' : r < 0.6 && (late || s.kind === 'pub') ? 'smoke' : r < 0.7 ? 'phone' : 'idle';
    // Near something that everybody has come to see, some of those standing about take its picture.
    if (p.underTen || p.drunk || (s.role[p.seat] && s.role[p.seat] !== 3) || s.kind === 'stop' || s.kind === 'rank') return null; const look = this.c.view(p.tx, p.tz, s.y); if (look === null || this.c.rng() > 0.22) return null; p.act = 'photo'; p.th = p.face = look; return look;
  }

  /** One turn to think for someone standing with others. */
  loiter(p: Person): void {
    const s = this.all[p.site]; p.wx = p.wz = 0; if (!s) { p.job = Job.Pass; p.begin(Do.Walk); p.way = null; return; }
    if (Math.hypot(p.x - p.tx, p.z - p.tz) > 0.6 && !this.c.dodge.covered(p.tx, p.tz)) { p.begin(Do.Go); p.then = Do.Stand; return; }
    if ((p.left -= 7 / 60) <= 0 && this.busy(p, s, false) === null) { p.face = s.seats[p.seat * 3 + 2] + 0.7 * (this.c.rng() - 0.5); if (s.kind !== 'stop' && !s.role[p.seat]) { const mates: Person[] = []; s.who.forEach((q, i) => { if (q && q !== p && s.group[i] === s.group[p.seat]) mates.push(q); }); if (mates.length) { const q = mates[(this.c.rng() * mates.length) | 0]; p.face = Math.atan2(q.x - p.x, p.z - q.z); } } p.th = p.face; }
  }
}
