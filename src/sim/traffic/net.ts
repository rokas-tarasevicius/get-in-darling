import { wrapAngle, type Lane, type LaneLink, type RoadClass, type RoadEdge, type RoadGraph, type SimMap } from '../../contracts';
import { areasOf, type Area } from './demand';
import { Path } from './geom';
import { deckRaster, isRoad, roadRaster, type Raster } from './raster';

export const MPH = 0.44704;
/** Metres between entries of `Seg.cap`. */
export const STEP = 2;
/** The speed for a turn of so many radians in so many metres. One drawn as a single point asks for less: the wheels need a few metres to get round it and run wide meanwhile. */
const corner = (turn: number, over: number): number => Math.max(1.8, Math.min(Math.sqrt((SIDEWAYS * over) / turn), over > 2 ? 2.3 / turn : 40));
/** Half a car, and how near its corners may come to the middle of another path before the two cannot be used at the same moment. */
const HALF = 0.95, TOUCH = 1.32;

/** Someone crossing the road, as drivers see them. `u` runs from 0 at kerb `a` to 1 at kerb `b`. */
export interface Walker { ped: number; u: number; dir: 1 | -1; speed: number; /** In the road. Otherwise at the kerb, wanting to go. */ on: boolean }
/** A line across a road. Official ones come from the map; the rest are places people cross anyway, like the mouth of a side street. */
export interface CrossingInfo {
  id: number; kind: 'zebra' | 'signal' | 'informal'; edge: number; t: number; ax: number; az: number; bx: number; bz: number; length: number; signal: number; island: boolean;
  walkers: Walker[]; /** Every lane and link it cuts. */ cuts: { seg: Seg; s: number; u: number }[];
}
export interface Cut { crossing: CrossingInfo; /** Distance along the lane or link. */ s: number; /** Where on the crossing. */ u: number }

/** Two links whose paths touch. `a0..a1` is where on mine, `b0..b1` where on theirs. */
export interface Meet { other: Seg; a0: number; a1: number; b0: number; b1: number; /** 1: they give way to me. -1: I give way. 0: whoever got there first. */ rank: -1 | 0 | 1; merge: boolean; /** Comes off the same road beside me: two lanes sorting themselves out, not traffic from somewhere else. */ kin: boolean }

/** Metres over which a corner counts as one: less than a car turns in. */ const CORNER = 2.6;
/** How hard people take a bend, m/s² sideways: a bit under a third of a g. */ export const SIDEWAYS = 2.9;
/** What a line that is not on the map gets, such as one drawn by the game: room for a van and a careful pace. */
const OPEN = new Float32Array([2.5]), CRAWL = new Float32Array([10]);

/** One piece of the way: a lane, or the link through a junction between two lanes. Built the first time a vehicle needs it. */
export class Seg {
  /** Legal top speed, m/s. */ limit = 9; /** Top speed for the bends and humps ahead, every 2 m, already allowing for braking. */ cap = CRAWL;
  /** Metres from the middle of the lane to the kerb on the left and to the far edge of the carriageway on the right. */ leftRoom = 1.6; rightRoom = 1.6; /** Half the lane. */ half = 1.6;
  /** Free width to the left and right every 2 m, up to the kerb or whatever is standing there: parked cars, bollards, walls. */ freeL = OPEN; freeR = OPEN; /** Metres to the middle of the road every 2 m, where there is one: the lines of the two directions come closer and drift apart along a street. */ mids: Float32Array | null = null;
  /** Metres to the middle of the road on the right, where oncoming traffic starts. Beyond `rightRoom` on a one-way street. */ centre = 1.6;
  cuts: Cut[] = []; meets: Meet[] | null = null; box: boolean | null = null; /** For a link: how far the road turns between the last metres before it and the first after it, radians, and to which side: -1 is left. */ bend = -1; hand: -1 | 0 | 1 = 0; /** And for a straight-on, how far to the right the lane beyond lies. */ step = NaN;
  /** Vehicles on this link or heading for it this tick, and how far the front bumper is past its start (negative before). Filled for links only. */
  readonly users: unknown[] = []; readonly usersAt: number[] = []; /** How many of those entries count this tick. */ busy = 0;
  enter(who: unknown, at: number): void { this.users[this.busy] = who; this.usersAt[this.busy++] = at; }
  readonly len: number;
  constructor(readonly id: number, readonly path: Path, readonly lane: Lane | null, readonly link: LaneLink | null, readonly edge: number, readonly dir: 1 | -1) { this.len = path.len; }
  /** Measures the free width. It means looking at every wall and parked car along the way, so it waits until somebody drives here. */ gauge: (() => void) | null = null;
  /** Least free width on one side between two distances along. */
  free(side: -1 | 1, from: number, to: number): number { if (this.gauge) { const g = this.gauge; this.gauge = null; g(); } const f = side < 0 ? this.freeL : this.freeR, a = Math.max(0, Math.min(f.length - 1, Math.floor(from / STEP))), b = Math.max(a, Math.min(f.length - 1, Math.ceil(to / STEP))); let w = f[a]; for (let i = a + 1; i <= b; i++) if (f[i] < w) w = f[i]; return w; }
  /** Least distance to the middle of the road between two distances along. */
  middle(from: number, to: number): number { const m = this.mids; if (!m) return this.centre; const a = Math.max(0, Math.min(m.length - 1, Math.floor(from / STEP))), b = Math.max(a, Math.min(m.length - 1, Math.ceil(to / STEP))); let w = m[a]; for (let i = a + 1; i <= b; i++) if (m[i] < w) w = m[i]; return w; }
  capAt(s: number): number { const i = Math.max(0, Math.min(this.cap.length - 1, Math.floor(s / STEP))), j = Math.min(this.cap.length - 1, i + 1); return this.cap[i] < this.cap[j] ? this.cap[i] : this.cap[j]; }
}

/** Drops points that a straight line would pass within 3 cm of, so a straight lane is two points however finely it was drawn. */
export const simplify = (p: ArrayLike<number>): number[] => {
  const n = Math.floor(p.length / 3), keep = new Uint8Array(n), stack: number[] = [0, n - 1];
  if (n < 3) return Array.from({ length: n * 3 }, (_, i) => p[i]);
  keep[0] = keep[n - 1] = 1;
  while (stack.length) {
    const b = stack.pop()!, a = stack.pop()!; if (b - a < 2) continue;
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2], dx = p[b * 3] - ax, dy = p[b * 3 + 1] - ay, dz = p[b * 3 + 2] - az, l2 = dx * dx + dz * dz;
    let worst = 1, at = -1;
    for (let i = a + 1; i < b; i++) {
      const ex = p[i * 3] - ax, ez = p[i * 3 + 2] - az, t = l2 > 0 ? Math.max(0, Math.min(1, (ex * dx + ez * dz) / l2)) : 0;
      const e = Math.max(Math.hypot(ex - dx * t, ez - dz * t) / 0.03, Math.abs(p[i * 3 + 1] - ay - dy * t) / 0.06);
      if (e > worst) { worst = e; at = i; }
    }
    if (at >= 0) { keep[at] = 1; stack.push(a, at, at, b); }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
  return out;
};

/** Removes points that would have a vehicle double back on itself, which short edges in real map data can produce. The two ends always stay. */
export const unfold = (p: number[]): number[] => {
  for (let guard = 0; guard < 12; guard++) {
    let worst = 0.35, at = -1;
    for (let i = 3; i + 3 < p.length; i += 3) {
      const ax = p[i] - p[i - 3], az = p[i + 2] - p[i - 1], bx = p[i + 3] - p[i], bz = p[i + 5] - p[i + 2], a = Math.hypot(ax, az), b = Math.hypot(bx, bz), c = a && b ? (ax * bx + az * bz) / (a * b) : -1;
      if (c < worst) { worst = c; at = i; }
    }
    if (at < 0) return p; p = [...p.slice(0, at), ...p.slice(at + 3)];
  }
  return p;
};

const RANK: Record<RoadClass, number> = { motorway: 8, trunk: 7, primary: 6, secondary: 5, tertiary: 4, unclassified: 3, residential: 3, living_street: 1, service: 1, pedestrian: 0 };
export const rankOf = (c: RoadClass): number => RANK[c];
const TURNS = ['straight', 'left', 'right', 'uturn'] as const;
export type Turn = (typeof TURNS)[number];

/** The road graph seen from behind a wheel. */
export class Net {
  readonly graph: RoadGraph;
  private readonly laneSegs: (Seg | undefined)[]; private readonly linkSegs: (Seg | undefined)[];
  /** Hops between directed edges, packed. Directed edge `d` is `edge * 2`, plus 1 when driven from b to a. */
  readonly hopAt: Int32Array; readonly hopTo: Int32Array; /** 1 cab, 2 car, 4 signal, then the turn in bits 3 and 4. */ readonly hopFlags: Uint8Array;
  private readonly linkCells = new Map<number, number[]>();
  private readonly crossingCells = new Map<number, CrossingInfo[]>();
  /** Map crossings first, by id. */ readonly crossings: CrossingInfo[] = []; /** What a vehicle can hit at street level, and up on a bridge. */ readonly solid: Raster; readonly deck: Raster;

  /** What sort of part of town a road is in. */ readonly areaOf: (e: RoadEdge) => Area;
  constructor(readonly map: SimMap) { this.back = new Uint8Array(map.graph.links.length); this.areaOf = areasOf(map); this.solid = roadRaster(map); this.deck = deckRaster(map);
    const g = (this.graph = map.graph);
    this.laneSegs = new Array(g.lanes.length); this.linkSegs = new Array(g.links.length);
    const nd = g.edges.length * 2, lists: number[][] = Array.from({ length: nd }, () => []);
    for (const k of g.links) {
      const f = g.lanes[k.from], t = g.lanes[k.to]; if (!f || !t) continue;
      const list = lists[this.dirId(f)], to = this.dirId(t), flags = (k.cab ? 1 : 0) | (k.car ? 2 : 0) | (k.signal >= 0 ? 4 : 0) | (TURNS.indexOf(k.turn) << 3);
      let i = 0; while (i < list.length && list[i] !== to) i += 2;
      if (i < list.length) list[i + 1] |= flags & 7; else list.push(to, flags);
      let key = k.cell; if (key === undefined) { const p = k.pts, m = Math.floor(p.length / 6) * 3; key = this.key(p[m], p[m + 2]); } const c = this.linkCells.get(key);
      if (c) c.push(k.id); else this.linkCells.set(key, [k.id]);
    }
    this.hopAt = new Int32Array(nd + 1); let n = 0; for (let d = 0; d < nd; d++) { this.hopAt[d] = n; n += lists[d].length / 2; } this.hopAt[nd] = n;
    this.hopTo = new Int32Array(n); this.hopFlags = new Uint8Array(n);
    for (let d = 0, k = 0; d < nd; d++) for (let i = 0; i < lists[d].length; i += 2, k++) { this.hopTo[k] = lists[d][i]; this.hopFlags[k] = lists[d][i + 1]; }
    if (g.pinched) for (const id of g.pinched) this.pinched.add(id); else this.layered();
    for (const c of map.crossings ?? []) this.addCrossing({ ...c, length: Math.hypot(c.bx - c.ax, c.bz - c.az), walkers: [], cuts: [] });
  }

  private key(x: number, z: number): number { return (Math.floor(x / 32) + 32768) * 65536 + Math.floor(z / 32) + 32768; }
  private cells<T>(m: Map<number, T[]>, x: number, z: number, r: number, fn: (v: T) => void): void {
    for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++) for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++) for (const v of m.get((i + 32768) * 65536 + j + 32768) ?? []) fn(v);
  }

  dirId(l: Lane): number { return l.edge * 2 + (l.dir === 1 ? 0 : 1); }
  edgeOf(d: number): RoadEdge { return this.graph.edges[d >> 1]; }
  hopTurn(k: number): Turn { return TURNS[(this.hopFlags[k] >> 3) & 3]; }
  /** Lanes of a directed edge, kerb first. */
  lanesOf(d: number): Lane[] { const e = this.edgeOf(d), dir = d & 1 ? -1 : 1, out: Lane[] = []; for (const id of e.lanes) { const l = this.graph.lanes[id]; if (l.dir === dir) out.push(l); } return out.sort((p, q) => p.index - q.index); }
  allows(d: number, cab: boolean): boolean { const e = this.edgeOf(d); return d & 1 ? (cab ? e.cabBack : e.carBack) : cab ? e.cab : e.car; }
  /** True when there is no way on from here except turning round. */
  deadEnd(d: number, cab: boolean): boolean { for (let k = this.hopAt[d]; k < this.hopAt[d + 1]; k++) if (this.hopFlags[k] & (cab ? 1 : 2) && ((this.hopFlags[k] >> 3) & 3) !== 3) return false; return true; }
  /** The node a lane runs into. */
  endNode(l: Lane): number { const e = this.graph.edges[l.edge]; return l.dir === 1 ? e.b : e.a; }

  lane(id: number): Seg {
    let s = this.laneSegs[id]; if (s) return s;
    const l = this.graph.lanes[id], e = this.graph.edges[l.edge], path = new Path(unfold(simplify(l.pts)));
    s = this.laneSegs[id] = new Seg(id, path, l, null, l.edge, l.dir);
    s.limit = Math.max(4, e.limitMph * MPH);
    // Where this lane sits across the road, measured half way along against the centre line.
    const n = l.dir === 1 ? e.lanesFwd : e.lanesBack, m = path.at(path.len / 2, { x: 0, y: 0, z: 0, h: 0, i: 0 }), p = e.line ?? e.pts;
    let best = Infinity, off = 0;
    for (let i = 3; i < p.length; i += 3) {
      const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], q = Math.hypot(dx, dz) || 1, t = Math.max(0, Math.min(1, ((m.x - p[i - 3]) * dx + (m.z - p[i - 1]) * dz) / (q * q)));
      const ex = m.x - p[i - 3] - dx * t, ez = m.z - p[i - 1] - dz * t, d = Math.hypot(ex, ez);
      if (d < best) { best = d; off = Math.sign(ez * dx - ex * dz) * d * l.dir; } // right of travel is positive
    }
    const w = e.width / 2; s.half = Math.max(1.1, Math.min(2.2, e.width / Math.max(1, e.lanesFwd + e.lanesBack) / 2)); s.centre = e.oneway ? 99 : Math.max(0.6, (n - l.index - 0.5) * s.half * 2);
    // The lines on the map know better where the middle of the road is: half way to the nearest lane coming the other way.
    const mine = this.lanesOf(this.dirId(l)), inner = mine[mine.length - 1], theirs = e.oneway ? [] : this.lanesOf(this.dirId(l) ^ 1), beside = mine.find((k) => Math.abs(k.index - l.index) === 1);
    if (beside) { const d = this.apart(path, beside); if (d > 1.8) s.half = Math.min(s.half, Math.max(1.1, d / 2)); }
    if (theirs.length) { const d = this.apart(path, theirs[theirs.length - 1]), i = inner.id === l.id ? 0 : this.apart(path, inner); if (d > i + 1.6) { s.centre = (d + i) / 2; if (inner.id === l.id) s.half = Math.min(s.half, Math.max(1.1, s.centre)); } }
    const against = theirs[theirs.length - 1], gauge = (): void => { if (!against || s!.centre > 9) return; const k = Math.max(2, Math.ceil(path.len / STEP) + 1), m = (s!.mids = new Float32Array(k)), own = inner.id === l.id ? 0 : this.apart(path, inner); for (let i = 0; i < k; i++) { const d = this.apart(path, against, Math.min(path.len, i * STEP)); m[i] = d > own + 1.6 && d < s!.centre * 2 - own + 3 ? (d + own) / 2 : s!.centre; } };
    s.leftRoom = Math.max(1.1, Math.min(w + off, 12)); s.rightRoom = Math.max(1.1, Math.min(w - off, 14));
    this.finish(s, (e.humps ?? []).map((h) => ({ s: l.dir === 1 ? h.t - (e.length - path.len) / 2 : e.length - h.t - (e.length - path.len) / 2, v: h.kind === 'cushion' ? 7 : h.kind === 'table' ? 6 : 5 })));
    const measure = s.gauge; s.gauge = () => { measure?.(); gauge(); };
    return s;
  }

  /** Metres between the line of one lane and another, half way along or `at` metres on. */
  private apart(p: Path, l: Lane, at = p.len / 2): number { const m = p.at(at, { x: 0, y: 0, z: 0, h: 0, i: 0 }), q = l.line ?? l.pts; let best = Infinity; for (let i = 3; i < q.length; i += 3) { const dx = q[i] - q[i - 3], dz = q[i + 2] - q[i - 1], n = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((m.x - q[i - 3]) * dx + (m.z - q[i - 1]) * dz) / n)); best = Math.min(best, Math.hypot(m.x - q[i - 3] - dx * t, m.z - q[i - 1] - dz * t)); } return best; }

  link(id: number): Seg {
    let s = this.linkSegs[id]; if (s) return s;
    const k = this.graph.links[id], to = this.graph.lanes[k.to], from = this.graph.lanes[k.from];
    s = this.linkSegs[id] = new Seg(id, new Path(k.turn === 'uturn' ? simplify(k.pts) : (this.sweep(k) ?? this.round(k) ?? unfold(simplify(k.pts)))), null, k, to.edge, to.dir);
    s.limit = Math.max(4, Math.min(this.graph.edges[from.edge].limitMph, this.graph.edges[to.edge].limitMph) * MPH);
    s.leftRoom = s.rightRoom = 2.6; s.centre = 99;
    this.finish(s, []);
    return s;
  }

  /**
   * The line a driver takes through a junction: one smooth curve from the way they are pointing at the end of one lane to the way they want to be
   * pointing at the start of the next. The map's own line has kinks in it, and nobody steers those. Null where the curve would stray too far from
   * that line, which then has a reason to be where it is.
   */
  private sweep(k: LaneLink): number[] | null {
    const p = k.pts, n = p.length, x0 = p[0], z0 = p[2], x1 = p[n - 3], z1 = p[n - 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 2.5) return null;
    const h0 = this.way(k.from, true), h1 = this.way(k.to, false), turn = Math.abs(Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)));
    if (k.turn !== 'straight') { let wiggle = 0; for (let i = 6; i < n; i += 3) { const ax = p[i - 3] - p[i - 6], az = p[i - 1] - p[i - 4], bx = p[i] - p[i - 3], bz = p[i + 2] - p[i - 1]; if (Math.hypot(ax, az) > 0.02 && Math.hypot(bx, bz) > 0.02) wiggle += Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)); } if (wiggle < turn + 0.35) return null; } else if (turn > 1.1) return null;
    const d = turn < 0.1 ? L * 0.36 : Math.min(0.6 * L, ((4 / 3) * Math.tan(turn / 4) * L) / (2 * Math.sin(turn / 2))), ax = x0 + Math.sin(h0) * d, az = z0 - Math.cos(h0) * d, bx = x1 - Math.sin(h1) * d, bz = z1 + Math.cos(h1) * d, m = Math.max(4, Math.ceil(L / 1.2)), out: number[] = [], far = k.turn === 'straight' ? 1.5 : 1.1;
    // How far along the map's line each point of the curve is, for its height, and how far off.
    const s = [0]; for (let i = 3; i < n; i += 3) s.push(s[s.length - 1] + Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1])); const all = s[s.length - 1];
    for (let j = 0; j <= m; j++) {
      const t = j / m, u = 1 - t, x = u * u * u * x0 + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * x1, z = u * u * u * z0 + 3 * u * u * t * az + 3 * u * t * t * bz + t * t * t * z1; let off = Infinity;
      for (let i = 3; i < n; i += 3) { const ex = p[i] - p[i - 3], ez = p[i + 2] - p[i - 1], q = ex * ex + ez * ez, f = q > 0 ? Math.max(0, Math.min(1, ((x - p[i - 3]) * ex + (z - p[i - 1]) * ez) / q)) : 0; off = Math.min(off, Math.hypot(x - p[i - 3] - ex * f, z - p[i - 1] - ez * f)); }
      if (off > far) return null; const at = t * all; let i = 1; while (i < s.length - 1 && s[i] < at) i++; const f = s[i] > s[i - 1] ? (at - s[i - 1]) / (s[i] - s[i - 1]) : 0; out.push(x, p[i * 3 - 2] + (p[i * 3 + 1] - p[i * 3 - 2]) * Math.max(0, Math.min(1, f)), z);
    }
    return out;
  }

  /** Which way a lane points over its first or last three metres. */
  private way(id: number, end: boolean): number { const { path } = this.lane(id), m = Math.min(3, path.len), o = { x: 0, y: 0, z: 0, h: 0, i: 0 }, a = path.at(end ? path.len - m : 0, o), ax = a.x, az = a.z, b = path.at(end ? path.len : m, o); return Math.atan2(b.x - ax, az - b.z); }

  /**
   * Some turns are drawn as a straight with a corner at the end that no car could get round. Drivers take them in one round curve, as long as both
   * sides of the car stay on the road. Null if the map's own line will do, or nothing rounder fits.
   */
  private round(k: LaneLink): number[] | null {
    if (k.turn !== 'left' && k.turn !== 'right') return null; const p = k.pts, n = p.length, x0 = p[0], z0 = p[2], x1 = p[n - 3], z1 = p[n - 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 5) return null;
    const h0 = this.way(k.from, true), h1 = this.way(k.to, false), turn = Math.abs(wrapAngle(h1 - h0)), o = { x: 0, y: 0, z: 0, h: 0, i: 0 }; if (turn < 0.7) return null;
    // The most the wheel has to do over any couple of metres, the ends of the lanes included.
    const sharp = (q: Path): number => { const h = (s: number): number => (s < 0 ? h0 : s > q.len ? h1 : q.at(s, o).h); let most = 0; for (let s = -CORNER; s < q.len; s += 0.4) most = Math.max(most, Math.abs(wrapAngle(h(s + CORNER) - h(s)))); return most; };
    let best = sharp(new Path(unfold(simplify(p)))), out: number[] | null = null; if (best < CORNER / 4) return null; best -= 0.08; const arc = ((4 / 3) * Math.tan(turn / 4) * L) / (2 * Math.sin(turn / 2));
    for (const f of [1.25, 1, 0.8, 0.62]) {
      const d = f * Math.min(0.8 * L, arc), pts: number[] = [], m = Math.ceil(L / 0.8); for (let j = 0; j <= m; j++) { const t = j / m, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t; pts.push(a * x0 + b * (x0 + Math.sin(h0) * d) + c * (x1 - Math.sin(h1) * d) + e * x1, p[1] + (p[n - 2] - p[1]) * t, a * z0 + b * (z0 - Math.cos(h0) * d) + c * (z1 + Math.cos(h1) * d) + e * z1); }
      const q = new Path(pts); let on = true; for (let s = 0.8; s < q.len - 0.8 && on; s += 0.8) { q.at(s, o); for (const w of [-0.95, 0, 0.95]) on &&= isRoad(this.map.surface(o.x + Math.cos(o.h) * w, o.z + Math.sin(o.h) * w)); }
      const s = on ? sharp(q) : Infinity; if (s < best) { best = s; out = pts; }
    }
    return out;
  }

  /** Speed caps and crossings. */
  private finish(s: Seg, humps: { s: number; v: number }[]): void {
    const p = s.path, n = Math.max(2, Math.ceil(p.len / STEP) + 1), cap = (s.cap = new Float32Array(n).fill(40));
    const put = (at: number, r: number, v: number): void => { for (let i = Math.max(0, Math.floor((at - r) / STEP)); i <= Math.min(n - 1, Math.ceil((at + r) / STEP)); i++) if (v < cap[i]) cap[i] = v; };
    for (let i = 1; i < p.n - 1; i++) {
      const turn = Math.abs(Math.atan2(p.dx[i - 1] * p.dz[i] - p.dz[i - 1] * p.dx[i], p.dx[i - 1] * p.dx[i] + p.dz[i - 1] * p.dz[i]));
      const over = Math.max(0.5, Math.min(8, (p.s[i + 1] - p.s[i - 1]) / 2));
      if (turn > 0.01) put(p.s[i], 0, corner(turn, over));
    }
    // Straight on is as fast as its real bend allows, and the step to one side if the lane goes on a little further over. That is taken over a few more metres than the junction itself.
    if (s.link?.turn === 'straight') { const turn = this.bendOf(s), step = Math.abs(this.stepOf(s)); cap.fill(Math.min(40, Math.sqrt((SIDEWAYS * (p.len + Math.max(1, Math.min(6, 8 - 7 * turn)))) / Math.max(0.02, turn)), Math.sqrt((SIDEWAYS * (p.len + 12) ** 2) / (5.8 * Math.max(0.05, step))))); } // the sharper it is, the less room there is either side to begin early
    // Where a turn does not leave its lane, or does not meet the next one, in quite the same direction.
    if (s.link && s.link.turn !== 'uturn' && p.len > 1) { const o = { x: 0, y: 0, z: 0, h: 0, i: 0 }, a = Math.abs(wrapAngle(p.at(0.6, o).h - this.way(s.link.from, true))), b = Math.abs(wrapAngle(this.way(s.link.to, false) - p.at(p.len - 0.6, o).h)); if (a > 0.25) put(0, 0, corner(a, 3)); if (b > 0.25) put(p.len, 0, corner(b, 3)); }
    s.gauge = () => this.measure(s, n);
    for (const h of humps) if (h.s > 0 && h.s < p.len) put(h.s, 1, h.v);
    for (let i = n - 2; i >= 0; i--) cap[i] = Math.min(cap[i], Math.sqrt(cap[i + 1] * cap[i + 1] + 2 * 1.6 * STEP));
    const mx = (p.x[0] + p.x[p.n - 1]) / 2, mz = (p.z[0] + p.z[p.n - 1]) / 2;
    this.cells(this.crossingCells, mx, mz, p.len / 2 + 24, (c) => this.cut(s, c));
  }

  /** Lanes with a spot too tight for a car, found as roads are driven on. Routes avoid them. */ readonly pinched = new Set<number>();
  /**
   * Now and then the two halves of a dual carriageway are drawn so close that the inner lane of one lies on the inner lane of the other, and
   * everybody meets nose to nose. Where there is another lane to use, those count as too tight for a car.
   */
  private layered(): void {
    const { edges, lanes } = this.graph, cells = new Map<number, number[]>(), S = 32, key = (x: number, z: number): number => (Math.floor(x / S) + 32768) * 65536 + Math.floor(z / S) + 32768, one = edges.filter((e) => e.oneway && e.length > 10 && (e.car || e.carBack));
    const spots = (e: RoadEdge): [number, number][] => { const p = e.pts, out: [number, number][] = []; let next = 0, d = 0; for (let i = 3; i < p.length; i += 3) { const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz); for (; next <= d + l && l > 0; next += 24) out.push([p[i - 3] + (dx * (next - d)) / l, p[i - 1] + (dz * (next - d)) / l]); d += l; } return out; };
    for (const e of one) { let last = NaN; for (const [x, z] of spots(e)) { const k = key(x, z); if (k === last) continue; last = k; const c = cells.get(k); if (c) c.push(e.id); else cells.set(k, [e.id]); } }
    /** Metres of `a` that lie on `b`, coming the other way. */
    const on = (a: Lane, b: Lane): number => {
      const p = a.pts, q = b.pts; let m = 0; for (let i = 3; i < p.length; i += 3) {
        const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz); if (l < 1e-6) continue; for (let d = Math.min(2, l / 2); d < l; d += 4) {
          const x = p[i - 3] + (dx * d) / l, z = p[i - 1] + (dz * d) / l; for (let j = 3; j < q.length; j += 3) { const ex = q[j] - q[j - 3], ez = q[j + 2] - q[j - 1], n = ex * ex + ez * ez; if (dx * ex + dz * ez > -0.85 * l * Math.sqrt(n)) continue; const t = ((x - q[j - 3]) * ex + (z - q[j - 1]) * ez) / n; if (t < 0 || t > 1 || Math.hypot(x - q[j - 3] - ex * t, z - q[j - 1] - ez * t) > 1.9 || Math.abs(p[i - 2] - q[j - 2]) > 2.5) continue; m += Math.min(4, l); break; }
        }
      } return m;
    };
    for (const e of one) {
      const near = new Set<number>(); for (const [x, z] of spots(e)) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const f of cells.get(key(x + i * S, z + j * S)) ?? []) if (f > e.id) near.add(f);
      for (const f of near) for (const a of e.lanes) for (const b of edges[f].lanes) { const la = lanes[a], lb = lanes[b]; if ((la.left < 0 && lb.left < 0) || on(la, lb) < 8) continue; if (la.left >= 0) this.pinched.add(a); if (lb.left >= 0) this.pinched.add(b); }
    }
  }
  /** Is this lane too tight for a car somewhere? */ narrow(lane: number): boolean { this.lane(lane).free(1, 0, 0); return this.pinched.has(lane); }
  /** Radius of the sharpest part of a turn, straight from the map: searches ask this of thousands of turns. */
  radius(k: LaneLink): number { const p = k.line ?? k.pts; let r = 99; for (let i = 6; i < p.length; i += 3) { const ax = p[i - 3] - p[i - 6], az = p[i - 1] - p[i - 4], bx = p[i] - p[i - 3], bz = p[i + 2] - p[i - 1], a = Math.hypot(ax, az), b = Math.hypot(bx, bz); if (a < 0.05 || b < 0.05) continue; const t = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)); if (t > 0.02) r = Math.min(r, (a + b) / 2 / t); } return r; }
  /**
   * Finds the gap a vehicle can use at each step along the line. Usually that is kerb to kerb round the middle of the lane, but
   * where something stands in the lane it is whichever gap beside it is wide enough, so `freeL` or `freeR` can be negative.
   */
  private measure(s: Seg, n: number): void {
    s.freeL = new Float32Array(n); s.freeR = new Float32Array(n); const o = { x: 0, y: 0, z: 0, h: 0, i: 0 }, L = Math.min(s.leftRoom, 7), R = Math.min(s.rightRoom, 7), D = 0.25, m = Math.floor((L + R) / D);
    // A post is a hand wide and a step is two metres: look all along each step, half a metre at a time, or nearly all of them are missed.
    const ALONG = [-0.75, -0.25, 0.25, 0.75];
    for (let i = 0; i < n; i++) {
      s.freeL[i] = L; s.freeR[i] = R;
      s.path.at(Math.min(s.path.len, i * STEP), o, o.i); const lift = o.y - this.map.terrain(o.x, o.z), solid = lift > 1.4 ? this.deck : this.solid; if (lift < -1.4) continue; // nothing stands about in an underpass
      const rx = Math.cos(o.h), rz = Math.sin(o.h), near = i * STEP - 0.75 < 0 ? 2 : 0, last = i * STEP + 0.75 > s.path.len ? 1 : 3; let best = -Infinity, from = NaN, lo = -L, hi = R, any = false; // not past either end: what is there is the next piece's business
      const shut = (u: number): boolean => { for (let q = near; q <= last; q++) if (solid.solid(o.x + rx * u + rz * ALONG[q], o.z + rz * u - rx * ALONG[q])) return true; return near > last && solid.solid(o.x + rx * u, o.z + rz * u); };
      for (let k = 0; k <= m + 1; k++) {
        const u = -L + k * D, wall = k > m || shut(u); if (wall && k <= m) any = true;
        if (!wall) { if (Number.isNaN(from)) from = u; continue; } if (Number.isNaN(from)) continue;
        // Wide enough for a car matters most, then being where the lane is, then more room.
        const a = from <= -L + D ? -L : from - 0.1, b = k > m ? R : u - 0.15, w = b - a, away = a > 0 ? a : b < 0 ? -b : 0, score = Math.min(w, 2.3) * 4 - away * 1.5 + Math.min(w, 6) * 0.2; from = NaN; if (score > best) { best = score; lo = a; hi = b; }
      }
      if (any && best > -Infinity) { s.freeL[i] = -lo; s.freeR[i] = hi; }
      if (!s.lane || s.freeL[i] + s.freeR[i] > 3.6) continue; const x = { ...o }, before = s.path.at(Math.max(0, i * STEP - 2.5), x).h, bend = Math.abs(wrapAngle(s.path.at(Math.min(s.path.len, i * STEP + 2.5), x).h - before)) / 5;
      if (s.freeL[i] + s.freeR[i] < 2.15 + Math.min(1.3, 4.2 * bend)) this.pinched.add(s.id); // in a bend the back wheels cut the corner
    }
  }

  /** Records where a crossing cuts a piece of road, if it does. */
  private cut(s: Seg, c: CrossingInfo): void {
    if (s.cuts.some((k) => k.crossing === c)) return;
    const p = s.path, dx = c.bx - c.ax, dz = c.bz - c.az;
    for (let i = 0; i < p.n - 1; i++) {
      const den = p.dx[i] * dz - p.dz[i] * dx; if (Math.abs(den) < 1e-6) continue;
      const ex = c.ax - p.x[i], ez = c.az - p.z[i], t = (ex * dz - ez * dx) / den, u = (ex * p.dz[i] - ez * p.dx[i]) / den;
      if (t < 0 || t > p.s[i + 1] - p.s[i] || u < -0.02 || u > 1.02) continue;
      const e = this.graph.edges[c.edge], y = e.pts[Math.min(e.pts.length - 2, Math.floor(((e.pts.length / 3 - 1) * c.t) / Math.max(1, e.length)) * 3 + 1)];
      if (Math.abs(y - p.y[i]) > 3) return; // on the bridge above, or the road below
      s.cuts.push({ crossing: c, s: p.s[i] + t, u }); s.cuts.sort((a, b) => a.s - b.s); c.cuts.push({ seg: s, s: p.s[i] + t, u });
      return;
    }
  }

  addCrossing(c: CrossingInfo): CrossingInfo {
    this.crossings.push(c);
    const seen = new Set<number>();
    for (const [x, z] of [[c.ax, c.az], [c.bx, c.bz], [(c.ax + c.bx) / 2, (c.az + c.bz) / 2]]) { const k = this.key(x, z); if (seen.has(k)) continue; seen.add(k); const l = this.crossingCells.get(k); if (l) l.push(c); else this.crossingCells.set(k, [c]); }
    // Roads already in use have to hear about it too; the others look for themselves when they are built.
    const e = this.graph.edges[c.edge];
    for (const id of e.lanes) { const s = this.laneSegs[id]; if (s) this.cut(s, c); }
    for (const n of [e.a, e.b]) for (const id of this.graph.nodes[n].edges) for (const lid of this.graph.edges[id].lanes) for (const k of this.graph.lanes[lid].links) { const s = this.linkSegs[k.id]; if (s) this.cut(s, c); }
    return c;
  }
  /** Makes sure every lane and link a crossing cuts has been built, so `cuts` is complete. */
  complete(c: CrossingInfo): void {
    const e = this.graph.edges[c.edge], g = this.graph; for (const id of e.lanes) this.lane(id);
    for (const n of [e.a, e.b]) for (const id of g.nodes[n].edges) for (const lid of g.edges[id].lanes) for (const k of g.lanes[lid].links) if (g.lanes[k.from].edge === c.edge || g.lanes[k.to].edge === c.edge) this.link(k.id);
  }
  crossingsNear(x: number, z: number, r: number, fn: (c: CrossingInfo) => void): void { const seen = new Set<CrossingInfo>(); this.cells(this.crossingCells, x, z, r, (c) => { if (!seen.has(c)) { seen.add(c); fn(c); } }); }

  private readonly fit = new Map<number, boolean>();
  /** The answer to `fits` if it is known, or else a guess from the width of the road and the sharpness of the turn. */
  mayFit(k: LaneLink): boolean { const known = this.fit.get(k.id); if (known !== undefined) return known; const to = this.graph.edges[this.graph.lanes[k.to].edge]; return to.width >= 5.4 && to.cls !== 'living_street' && k.turn !== 'uturn' && this.radius(k) > 6; }
  /** Can a ten-metre lorry take this link without its flank going over the stop lines of the lanes it turns past? Tried once, by rolling one round. */
  fits(k: LaneLink): boolean {
    let ok = this.fit.get(k.id); if (ok !== undefined) return ok;
    const g = this.graph, to = g.edges[g.lanes[k.to].edge]; ok = to.width >= 5.4 && to.cls !== 'living_street' && k.turn !== 'uturn';
    if (ok && k.turn !== 'straight') {
      const pts: number[] = [], add = (s: Seg, from: number, upto: number): void => { const o = { x: 0, y: 0, z: 0, h: 0, i: 0 }; for (let d = from; d < upto; d += 0.5) { s.path.at(d, o); pts.push(o.x, o.z); } };
      const a = this.lane(k.from), b = this.link(k.id), c = this.lane(k.to); add(a, Math.max(0, a.len - 8), a.len); add(b, 0, b.len); add(c, 0, Math.min(c.len, 10));
      // The far corners of the lanes that arrive here, where someone will be waiting.
      const node = g.nodes[this.endNode(a.lane!)], waiting: [number, number][] = [];
      for (const id of node.edges) for (const l of g.edges[id].lanes) { const w = g.lanes[l]; if (w.id === k.from || w.edge === g.lanes[k.from].edge || this.endNode(w) !== node.id) continue; const s = this.lane(l), o = { x: 0, y: 0, z: 0, h: 0, i: 0 }; for (const back of [0.6, 2.4]) { s.path.at(s.len - back, o); for (const side of [-0.85, 0.85]) waiting.push([o.x + Math.cos(o.h) * side, o.z + Math.sin(o.h) * side]); } }
      let bx = pts[0], bz = pts[1]; const wb = 6.2; { const dx = pts[2] - pts[0], dz = pts[3] - pts[1], l = Math.hypot(dx, dz) || 1; bx -= (dx / l) * wb; bz -= (dz / l) * wb; }
      for (let i = 2; i < pts.length && ok; i += 2) {
        const dx = pts[i] - bx, dz = pts[i + 1] - bz, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; bx = pts[i] - ux * wb; bz = pts[i + 1] - uz * wb;
        for (const [x, z] of waiting) { const on = (x - bx) * ux + (z - bz) * uz, off = Math.abs(-(x - bx) * uz + (z - bz) * ux); if (on > -1.8 && on < wb + 1.5 && off < 1.35) { ok = false; break; } }
      }
    }
    this.fit.set(k.id, ok); return ok;
  }

  private readonly backs = new Map<number, number>();
  /**
   * How far short of the end of a lane its front bumpers have to wait, so that nobody turning past has to drive through them.
   * Nearly always 0: it is for places where a road comes in at a slant, or a long corner is cut close.
   */
  setback(lane: number): number {
    let back = this.backs.get(lane); if (back !== undefined) return back; back = 0;
    const l = this.graph.lanes[lane], s = this.lane(lane), p = s.path, x = p.x[p.n - 1], z = p.z[p.n - 1], most = Math.min(7, s.len - 6); if (most <= 0) { this.backs.set(lane, 0); return 0; }
    const o = { x: 0, y: 0, z: 0, h: 0, i: 0 }, pts: number[] = []; for (let d = 9; d >= 0; d -= 1.5) { p.at(Math.max(0, s.len - d), o); pts.push(o.x, o.y, o.z); } const end = new Path(pts);
    this.cells(this.linkCells, x, z, 26, (id) => {
      const k = this.graph.links[id], zip = this.graph.lanes[k.from].edge === l.edge && l.links.some((q) => q.to === k.to); if (k.from === lane || (this.graph.lanes[k.from].edge === l.edge && !zip) || k.to === lane || !(k.cab || k.car) || k.turn === 'uturn') return;
      const q = this.link(id).path; if (Math.hypot(q.x[q.n >> 1] - x, q.z[q.n >> 1] - z) > q.len / 2 + 9) return;
      const t = touch(end, q, zip ? 2.35 : TOUCH); if (t && t[1] > end.len - 1.2) back = Math.max(back!, Math.min(most, end.len - t[0] + 0.2));
    });
    this.backs.set(lane, back); return back;
  }

  /** How much of a bend a way through a junction is, whatever the map calls it. */
  bendOf(s: Seg): number {
    if (s.bend >= 0 || !s.link) return Math.max(0, s.bend); const a = this.lane(s.link.from), b = this.lane(s.link.to), o = { x: 0, y: 0, z: 0, h: 0, i: 0 }, h0 = a.path.at(Math.max(0, a.len - 5), o).h, h1 = b.path.at(Math.min(b.len, 5), o).h; const by = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)); s.hand = by < -0.5 ? -1 : by > 0.5 ? 1 : 0; return (s.bend = Math.abs(by));
  }
  /** Which way a link really goes, whatever the map calls it: -1 left, 1 right, 0 more or less straight on. */
  handOf(s: Seg): -1 | 0 | 1 { if (!s.link) return 0; if (s.link.turn === 'straight') { this.bendOf(s); return s.hand; } return s.link.turn === 'left' ? -1 : 1; }

  /** Metres to the right that the lane beyond a straight-on lies from where this one was heading. */
  stepOf(s: Seg): number {
    if (!Number.isNaN(s.step) || !s.link) return s.step || 0; const p = s.link.line ?? s.link.pts, n = p.length, a = this.lane(s.link.from), b = this.lane(s.link.to), o = { x: 0, y: 0, z: 0, h: 0, i: 0 }, h0 = a.path.at(Math.max(0, a.len - 5), o).h, h1 = b.path.at(Math.min(b.len, 5), o).h, mean = h0 + Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)) / 2;
    return (s.step = (p[n - 3] - p[0]) * Math.cos(mean) + (p[n - 1] - p[2]) * Math.sin(mean));
  }

  /** Would anyone from another road be held up by a car standing on this link? If not it is only a join in the road, with nothing to keep clear. */
  crossed(s: Seg): boolean { return (s.box ??= this.meetsOf(s).some((m) => !m.kin)); }

  private readonly open = new Map<number, boolean>(); /** By link: 0 not looked at yet, 1 no, 2 leads back the way it came. */ private readonly back: Uint8Array;
  /**
   * Would a driver turning right here have to stand in the middle of the junction, waiting for a gap in a stream that nobody holds back for them?
   * Most such turns off main roads are banned in the real London, and drivers who know it go another way. `undefined` as long as nobody has looked.
   */
  exposed(k: LaneLink): boolean | undefined { return this.open.get(k.id); }
  /** Does this turn lead back the way it came, round the end of an island? The map calls many of those a right turn. */
  doubles(k: LaneLink): boolean {
    let v = this.back[k.id]; if (!v) { const A = this.graph.lanes[k.from], B = this.graph.lanes[k.to], a = A.line ?? A.pts, b = B.line ?? B.pts, n = a.length, ax = a[n - 3] - a[n - 6], az = a[n - 1] - a[n - 4], bx = b[3] - b[0], bz = b[5] - b[2]; this.back[k.id] = v = ax * bx + az * bz < -0.76 * Math.hypot(ax, az) * Math.hypot(bx, bz) ? 2 : 1; } return v === 2;
  }
  /** Looks, which takes a moment. */
  look(k: LaneLink): void {
    if (k.turn !== 'right' || this.open.has(k.id)) return; const { lanes, edges } = this.graph, stub = lanes[k.to], ways = [k, ...(stub.length < 9 ? stub.links.filter((q) => q.turn !== 'uturn') : [])];
    this.open.set(k.id, ways.some((w) => this.meetsOf(this.link(w.id)).some((m) => { const o = m.other.link!, e = edges[lanes[o.from].edge]; if (m.kin || m.rank > 0 || rankOf(e.cls) < 4) return false; return o.signal < 0 || o.signal !== k.signal || o.phases.some((p) => k.phases.includes(p)); })));
  }

  private readonly cuts2 = new Map<number, number>();
  /** How many of the ways out of the lanes beside this one it cuts across: 0 for a turn from the lane that is meant for it. Straight from the map, for searches. */
  cutsAcross(k: LaneLink): number {
    let n = this.cuts2.get(k.id); if (n !== undefined) return n; const { lanes } = this.graph, from = lanes[k.from], all: { k: LaneLink; i: number; side: number }[] = [], p = from.line ?? from.pts, m = p.length - 3, dx = p[m] - p[m - 3], dz = p[m + 2] - p[m - 1], l = Math.hypot(dx, dz) || 1;
    // Where each way out ends up, measured across the road: further right than its neighbour on the right means their paths cross.
    for (const id of this.graph.edges[from.edge].lanes) { const w = lanes[id]; if (w.dir === from.dir) for (const q of w.links) if (q.turn !== 'uturn') { const t = q.line ?? q.pts, e = t.length - 3; all.push({ k: q, i: w.index, side: (-(t[e] - p[m]) * dz + (t[e + 2] - p[m + 2]) * dx) / l }); } }
    for (const a of all) { n = 0; for (const b of all) if ((a.i < b.i && a.side > b.side + 1) || (a.i > b.i && a.side < b.side - 1)) n++; this.cuts2.set(a.k.id, n); } return this.cuts2.get(k.id) ?? 0;
  }

  /** Every other link whose path touches this one, with who gives way. */
  meetsOf(s: Seg): Meet[] {
    if (s.meets) return s.meets;
    const me = s.link!, out: Meet[] = (s.meets = []), p = s.path, mx = p.x[p.n >> 1], mz = p.z[p.n >> 1];
    this.cells(this.linkCells, mx, mz, p.len / 2 + 22, (id) => {
      const o = this.graph.links[id]; if (o === me || o.from === me.from || o.from === me.to || o.to === me.from) return;
      const t = this.link(id), q = t.path; if (Math.hypot(q.x[q.n >> 1] - mx, q.z[q.n >> 1] - mz) > (p.len + q.len) / 2 + 5) return;
      const a = touch(p, q), b = a && touch(q, p); if (!a || !b) return;
      const merge = o.to === me.to; if (merge) { a[1] = p.len; b[1] = q.len; }
      const f = this.graph.lanes[me.from], h = this.graph.lanes[o.from]; out.push({ other: t, a0: a[0], a1: a[1], b0: b[0], b1: b[1], rank: this.rank(me, o), merge, kin: f.edge === h.edge && f.dir === h.dir });
    });
    out.sort((x, y) => x.a0 - y.a0);
    return out;
  }

  private rank(me: LaneLink, o: LaneLink): -1 | 0 | 1 {
    const mine = me.yieldTo.includes(o.id), theirs = o.yieldTo.includes(me.id);
    if (mine !== theirs) return mine ? -1 : 1;
    if (mine) return 0;
    if (me.signal >= 0 && me.signal === o.signal && !me.phases.some((p) => o.phases.includes(p))) return 0;
    if (me.signal >= 0 !== o.signal >= 0) return 0;
    const weight = (k: LaneLink): number => (k.turn === 'uturn' ? -20 : 0) + (me.signal >= 0 ? 0 : rankOf(this.graph.edges[this.graph.lanes[k.from].edge].cls) * 2) + (k.turn === 'right' ? -1 : 0);
    const a = weight(me), b = weight(o);
    return a > b ? 1 : a < b ? -1 : 0;
  }
}

/** Stretch of `p` over which a car's front corners come within `TOUCH` metres of the middle of `q`, or null. */
const touch = (p: Path, q: Path, reach = TOUCH): [number, number] | null => {
  let lo = Infinity, hi = -Infinity; const { box } = q, far = reach + HALF + 0.01; // a corner further than this from all of the other path cannot touch it
  for (let s = 0; ; s += 0.6) {
    const end = s >= p.len, at = end ? p.len : s, i = p.seg(at), x = p.x[i] + p.dx[i] * (at - p.s[i]), z = p.z[i] + p.dz[i] * (at - p.s[i]);
    if (x < box[0] - far || x > box[1] + far || z < box[2] - far || z > box[3] + far) { if (end) break; continue; }
    let near = Infinity, y = 0;
    for (const side of [-HALF, 0, HALF]) for (let k = 0; k < q.n - 1; k++) {
      const cx = x - p.dz[i] * side, cz = z + p.dx[i] * side, l = q.s[k + 1] - q.s[k], t = Math.max(0, Math.min(l, (cx - q.x[k]) * q.dx[k] + (cz - q.z[k]) * q.dz[k])), d = Math.hypot(cx - q.x[k] - q.dx[k] * t, cz - q.z[k] - q.dz[k] * t);
      if (d < near) { near = d; y = q.y[k]; }
    }
    if (near < reach && Math.abs(y - p.y[i]) < 2.5) { if (at < lo) lo = at; if (at > hi) hi = at; }
    if (end) break;
  }
  return hi >= lo ? [Math.max(0, lo - 0.3), Math.min(p.len, hi + 0.3)] : null;
};
