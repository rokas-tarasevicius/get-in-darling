import type { MapArrival, RoadEdge, SimMap } from '../../contracts';
import { along } from '../../map/line';
import { Path, clamp, pathPoint } from '../traffic/geom';
import type { CrossingInfo, Net } from '../traffic/net';
import { hash01 } from '../traffic/rng';
import { FOOT, HOUSE, ROAD, THING, WALL, type Feet, type Level } from './feet';
import { Over, Way, spot, type Fork, type Landing, type Part } from './way';

/** Metres between cuts across a strip, and between looks sideways from the middle of the road. */ const STEP = 1, LOOK = 0.25;
/** How far the middle of a person stays from the kerb, and from where the wall was found. */ const KERB_GAP = 0.25, WALL_GAP = 0.1;
/** Ids of crossings that are ours: mouths of side streets and places people cross anyway. */ const OWN = 100000;

/** One end of an edge as seen from the node there. */
interface Arm { e: RoadEdge; end: 0 | 1; /** Heading away from the node. */ out: number }
/** One side of an edge near one of its ends. Side 0 is left of a to b, 1 is right. */
interface Half { e: RoadEdge; side: 0 | 1; end: 0 | 1 }
/** What was found along one edge. */
interface Kerb { path: Path; level: Level; sides: [Way[], Way[]]; /** Metres from node a at which pavement starts and stops, by side. */ from: [number, number]; to: [number, number]; mid: boolean }

/** A crossing to be made walkable. */
interface Plan { info: CrossingInfo; level: Level; /** At a junction. */ mouth: boolean; /** Ours, not on the map. */ own: boolean }
/** Somewhere a crossing could reach the kerb, `v` metres along the road from where the map says. `land` is worked out when needed. */
interface End { v: number; x: number; z: number; land: Landing | null | undefined }
const SHIFTS = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.2, -2.2, 3, -3, 4, -4, 5, -5];
/** Half a crossing: its good end on the pavement at `x, z`, `off` metres beyond the end on the map, and its other end in the middle of the road. */
interface Stub { plan: Plan; land: Landing; x: number; z: number; mx: number; mz: number; flip: boolean; off: number }

const pt = pathPoint(), sp = spot(), sq = spot();
const other = (e: 0 | 1): 0 | 1 => (e ? 0 : 1);
const cross = (ax: number, az: number, bx: number, bz: number): number => ax * bz - az * bx;

/** The pavements round the player, worked out from what is really on the ground as they are needed. */
export class Pave {
  readonly ways: Way[] = []; readonly overs: Over[] = [];
  private readonly kerbs = new Map<number, Kerb>(); private readonly cells = new Map<number, Way[]>(); private readonly edgeCells = new Map<number, number[]>();
  private readonly armsAt = new Map<number, Arm[]>(); private readonly joined = new Set<number>(); private readonly official = new Map<number, CrossingInfo[]>();
  /** Work waiting its turn: nodes to join up, then crossings to lay, then edges to measure, nearest last. */
  private nodes: number[] = []; private plans: Plan[] = []; private halves: { plan: Plan; x: number; z: number }[] = []; private readonly stubs: Stub[] = []; private wanted: number[] = [];
  private ax = Infinity; private az = Infinity; private rest = 0; private lo = NaN; private hi = NaN; private why = 0; private own = 0; private searches = 0;

  /** The streets of the graph and then those for walking only. */ private readonly edges: RoadEdge[];

  constructor(private readonly map: SimMap, private readonly net: Net, private readonly feet: Feet) {
    this.edges = [...map.graph.edges, ...(map.walks ?? [])];
    for (const e of this.edges) {
      if (e.tunnel || e.layer < 0) continue; const at = e.line ?? e.pts; let last = -1;
      for (let i = 0; i < at.length; i += 3) { const k = this.key(at[i], at[i + 2], 48); if (k === last) continue; last = k; const l = this.edgeCells.get(k); if (!l) this.edgeCells.set(k, [e.id]); else if (l[l.length - 1] !== e.id) l.push(e.id); }
    }
    for (const c of net.crossings) if (c.id < OWN) { const l = this.official.get(c.edge); if (l) l.push(c); else this.official.set(c.edge, [c]); }
  }

  private key(x: number, z: number, size: number): number { return (Math.floor(x / size) + 32768) * 65536 + Math.floor(z / size) + 32768; }

  /** Every strip with a cut within about `r` metres of a point. */
  near(x: number, z: number, r: number, out: Way[] = []): Way[] {
    out.length = 0; const mark = ++this.searches;
    for (let i = Math.floor((x - r) / 16); i <= Math.floor((x + r) / 16); i++) for (let j = Math.floor((z - r) / 16); j <= Math.floor((z + r) / 16); j++) { const l = this.cells.get((i + 32768) * 65536 + j + 32768); if (l) for (const w of l) if (w.mark !== mark) { w.mark = mark; out.push(w); } }
    return out;
  }

  /** One small piece of building work, nearest first. Returns false when everything within `r` metres is done. */
  tend(x: number, z: number, r: number): boolean {
    if (this.nodes.length) { const n = this.nodes.pop()!; if (this.ready(n)) this.join(n); else this.later.push(n); return true; }
    if (this.plans.length) { this.lay(this.plans.pop()!); return true; }
    if ((--this.rest < 0 && Math.hypot(x - this.ax, z - this.az) > 12) || (!this.wanted.length && this.ax === Infinity)) this.survey(x, z, r);
    const id = this.wanted.pop(); if (id === undefined) return false;
    if (!this.kerbs.has(id)) this.measure(this.edges[id]); return true;
  }
  /** Builds everything within `r` metres at once. */
  fill(x: number, z: number, r: number): void { this.ax = Infinity; this.wanted.length = 0; while (this.tend(x, z, r)); }

  private survey(x: number, z: number, r: number): void {
    this.ax = x; this.az = z; this.rest = 10; this.nodes.push(...this.later.splice(0)); const seen = new Set<number>(), list: { id: number; d: number }[] = [], e = this.edges;
    for (let i = Math.floor((x - r) / 48); i <= Math.floor((x + r) / 48); i++) for (let j = Math.floor((z - r) / 48); j <= Math.floor((z + r) / 48); j++) for (const id of this.edgeCells.get((i + 32768) * 65536 + j + 32768) ?? []) {
      if (seen.has(id) || this.kerbs.has(id)) continue; seen.add(id);
      const p = e[id].line ?? e[id].pts; let d = Infinity; for (let k = 0; k < p.length; k += 3) d = Math.min(d, Math.hypot(p[k] - x, p[k + 2] - z)); if (d < r && this.here(id)) list.push({ id, d });
    }
    this.wanted = list.sort((a, b) => b.d - a.d || a.id - b.id).map((k) => k.id);
  }

  /** Junctions whose streets lead on to where the map has not arrived yet. */ private readonly later: number[] = [];
  /** Is the ground under all of a street here? A path through a park goes on for a kilometre. */
  private here(id: number): boolean { const { arrived } = this.map; return !arrived || arrived.whole || this.around(this.edges[id], arrived); }
  /** As far as `measure` looks: to both sides of it, and round its middle for what stands in the way. */
  private around(e: RoadEdge, arrived: MapArrival): boolean { const p = e.line ?? e.pts, m = along(p, e.length / 2); return arrived.under(p, 32) && arrived.here(m.x, m.z, e.length / 2 + e.width / 2 + 40); }
  /** The same for every street that `join` may want to measure. */
  private ready(node: number): boolean {
    if (this.map.arrived?.whole ?? true) return true; const known = (id: number): boolean => this.kerbs.has(id) || this.here(id), own = node - this.map.graph.nodes.length;
    if (own >= 0) { const e = this.edges[this.map.graph.edges.length + (own >> 1)], at = e.line ?? e.pts, o = own & 1 ? at.length - 3 : 0; for (let i = Math.floor((at[o] - 16) / 48); i <= Math.floor((at[o] + 16) / 48); i++) for (let j = Math.floor((at[o + 2] - 16) / 48); j <= Math.floor((at[o + 2] + 16) / 48); j++) if (!(this.edgeCells.get((i + 32768) * 65536 + j + 32768) ?? []).every(known)) return false; return true; }
    for (const a of this.arms(node)) for (const side of [0, 1] as const) { let h = this.facing({ e: a.e, side, end: a.end }); for (let n = 0; h && n < 5; n++) { if (!known(h.e.id)) return false; h = this.facing({ e: h.e, side: h.side, end: other(h.end) }); } } return true;
  }

  // ---- Pavements along an edge ----

  /** Looks sideways from the middle of the road for the best stretch to walk on, and leaves its near and far edge in `lo` and `hi`. `was` is the middle of the last one. */
  private scan(cx: number, cz: number, ox: number, oz: number, half: number, level: Level, shared: number, was: number): void {
    const { feet } = this, first = shared ? LOOK : Math.max(LOOK, half - 2.5), far = half + 11; let from = NaN, best = 0; this.lo = this.hi = NaN; this.why = 0;
    for (let d = first; ; d += LOOK) {
      const x = cx + ox * d, z = cz + oz * d, f = d > far ? WALL : feet.at(x, z, level) & (WALL | HOUSE), g = f ? 0 : feet.under(x, z, level), ok = g === FOOT || (shared > 1 && g === ROAD);
      if (ok && !(from >= 0)) from = d;
      const full = ok && d - from > 7.5;
      if (from >= 0 && (!ok || full)) {
        const to = full ? d : d - LOOK, score = Math.min(to - from, 3) - 0.2 * Math.max(0, from - half) + (was >= from - 0.5 && was <= to + 0.5 ? 1 : 0);
        if (to - from >= 0.5 && score > best && from < half + 4) { best = score; this.lo = shared && from === LOOK ? -KERB_GAP : from; this.hi = to; this.why = g; }
        from = NaN; if (full) return;
      }
      if (d > far || f & HOUSE || (best && g === ROAD)) return;
    }
  }

  private measure(e: RoadEdge): void {
    const path = new Path(e.pts), level: Level = e.bridge || e.layer > 0 ? 1 : 0, n = Math.max(2, Math.ceil(path.len / STEP)), step = path.len / n, shared = e.cls === 'pedestrian' ? 1 : 0, walk = e.id >= this.map.graph.edges.length, half = e.width / 2;
    const k: Kerb = { path, level, sides: [[], []], from: [NaN, NaN], to: [NaN, NaN], mid: false }; this.kerbs.set(e.id, k);
    const cx: number[] = [], cz: number[] = [], rx: number[] = [], rz: number[] = [], bend: number[] = [];
    for (let i = 0; i <= n; i++) {
      path.at(Math.max(0, i * step - 1.5), pt); const x0 = pt.x, z0 = pt.z; path.at(Math.min(path.len, i * step + 1.5), pt); const dx = pt.x - x0, dz = pt.z - z0, l = Math.hypot(dx, dz) || 1;
      path.at(i * step, pt); cx.push(pt.x); cz.push(pt.z); rx.push(-dz / l); rz.push(dx / l); // right of travel
    }
    for (let i = 0; i <= n; i++) { const p = Math.max(0, i - 1), q = Math.min(n, i + 1); bend.push(Math.asin(clamp(cross(rx[p], rz[p], rx[q], rz[q]), -1, 1)) / ((q - p) * step)); }
    const small = this.small(cx[n >> 1], cz[n >> 1], path.len / 2 + half + 10);
    for (const side of [0, 1] as const) {
      const sg = side ? 1 : -1, lo: number[] = [], hi: number[] = []; let was = NaN, median = 0, good = 0;
      for (let i = 0; i <= n; i++) {
        this.scan(cx[i], cz[i], rx[i] * sg, rz[i] * sg, half, level, shared && (!walk || this.feet.under(cx[i], cz[i], level) === ROAD ? 2 : 1), was); // tarmac belongs to a street for walking only where its middle is tarmac: Oxford Street
        const tight = bend[i] * sg > 0.02 ? 0.85 / (bend[i] * sg) : Infinity; if (this.lo + 0.4 > tight) this.lo = NaN; // inside of a hairpin
        lo.push(this.lo); hi.push(this.lo >= -1 ? Math.min(this.hi, tight) : NaN); was = (this.lo + this.hi) / 2; if (was === was) { good++; if (this.why === ROAD) median++; }
      }
      // Cells are square and kerbs are not: take the worst over a metre either way, then smooth.
      const pick = (a: number[], i: number, fn: (p: number, q: number) => number): number => { let v = a[i]; if (v === v) for (const j of [i - 1, i + 1]) if (a[j] === a[j] && a[j] !== undefined) v = fn(v, a[j]); return v; };
      const lo1 = lo.map((_, i) => pick(lo, i, Math.max)), hi1 = hi.map((_, i) => pick(hi, i, Math.min));
      const soft = (a: number[], i: number): number => { let s = 0, c = 0; for (let j = Math.max(0, i - 2); j <= Math.min(n, i + 2); j++) if (a[j] === a[j]) { s += a[j]; c++; } return s / c; };
      const near: number[] = [], room: number[] = [];
      for (let i = 0; i <= n; i++) {
        let a = Math.max(soft(lo1, i), lo[i] - 0.25) + KERB_GAP, w = Math.min(soft(hi1, i), hi1[i]) - WALL_GAP - a;
        if (!(w >= 0.1)) { if (hi[i] - lo[i] >= 0.5) { a = (lo[i] + hi[i]) / 2 - 0.05; w = 0.1; } else w = NaN; }
        near.push(a); room.push(w); if (w === w) { if (!(k.from[side] >= 0)) k.from[side] = i * step; k.to[side] = i * step; }
      }
      const runs: [number, number][] = []; for (let i = 0; i <= n; i++) if (room[i] === room[i]) { const r = runs[runs.length - 1]; if (r && r[1] === i - 1 && Math.abs(near[i] - near[i - 1]) < 0.7 * step) r[1] = i; else runs.push([i, i]); } // a kerb that jumps sideways is a different kerb
      if (good && median / good > 0.6 && [...room].filter((w) => w === w).reduce((p, q) => p + q, 0) / good < 3) continue; // a strip between two carriageways
      for (const [i0, i1] of runs) this.cutUp(e, level, sg, step, i0, i1, (i) => [cx[i] + rx[i] * sg * near[i], cz[i] + rz[i] * sg * near[i], rx[i] * sg, rz[i] * sg, room[i]], small, k.sides[side]);
      const ways = k.sides[side]; for (let i = 1; i < ways.length; i++) if (ways[i].t0 - ways[i - 1].t0 - ways[i - 1].len < 16) this.link(ways[i - 1], 1, ways[i], 0);
    }
    for (const side of k.sides) for (let i = 1; i < side.length; i++) if (!side[i].ends[0]) { this.across(e, side[i - 1].t0 + side[i - 1].s1 - 1.2, false, 6); this.across(e, side[i].t0 + side[i].s0 + 1.2, false, 6); } // the pavement gives out: over the road
    for (const end of [e.a, e.b]) if (!this.joined.has(end) && !this.nodes.includes(end) && (end >= this.map.graph.nodes.length || this.arms(end).every((a) => this.kerbs.has(a.e.id)))) this.nodes.push(end);
  }

  /** Is everything round the player measured and joined up? */
  get done(): boolean { return this.ax < Infinity && !this.nodes.length && !this.plans.length && !this.wanted.length; }

  /** Ground to walk on before a door that opens on to a square, a concourse or a stretch of paving away from any kerb: along the front of it, and from there to the nearest strip somebody already walks on. `nx, nz` points out of the door. */
  forecourt(x: number, z: number, nx: number, nz: number): void {
    const { feet } = this, cx = x + nx * 2, cz = z + nz * 2, paved = (ax: number, az: number, bx: number, bz: number): boolean => feet.paved(ax, az, bx, bz, 0); if (feet.at(cx, cz, 0) || feet.under(cx, cz, 0) !== FOOT) return;
    const reach = (d: 1 | -1): number => { let r = 0; while (r < 13 && paved(cx - nz * d * r, cz + nx * d * r, cx - nz * d * (r + 1), cz + nx * d * (r + 1))) r++; return r * d; }, a = reach(-1), b = reach(1), to: { x: number; z: number; d: number }[] = [], roads = this.map.graph.edges.length;
    for (const w of this.near(cx, cz, 60)) if (w.kind === 'side' && !w.level) for (let s = w.s0 + 1.5; s < w.s1 - 1.5; s += 3) { const p = w.at(s, 0, sp), v = Math.min(p.w / 2, 2), X = p.x + p.ux * v, Z = p.z + p.uz * v, d = Math.hypot(X - cx, Z - cz); if (d < 60) to.push({ x: X, z: Z, d: w.edge.id < roads ? d : d + 60 }); } // to the street, or if there is no way through to it, to others who walk here
    to.sort((p, q) => p.d - q.d || p.x - q.x); if (b - a >= 5) this.walk([cx - nz * a, cz + nx * a, cx - nz * b, cz + nx * b], cx, cz);
    let line: number[] | null = null; for (const p of to.slice(0, 400)) if (paved(cx, cz, p.x, p.z)) { line = [cx, cz, p.x, p.z]; break; }
    if (!line) for (let k = 0; k < to.length && k < 24 && !line; k += 6) if (to[k].d % 60 < 30) line = this.detour(cx, cz, to[k].x, to[k].z, 0); if (line) this.walk(line, cx, cz);
  }
  private walk(line: number[], x: number, z: number): void {
    const g = this.map.graph, k = this.edges.length - g.edges.length, a = g.nodes.length + 2 * k, pts = new Float32Array(line.length * 1.5); let length = 0; for (let i = 0; i < line.length; i += 2) { pts[i * 1.5] = line[i]; pts[i * 1.5 + 2] = line[i + 1]; if (i) length += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]); } if (length < 5) return;
    const e: RoadEdge = { id: this.edges.length, a, b: a + 1, name: 0, cls: 'pedestrian', oneway: false, lanesFwd: 0, lanesBack: 0, width: 4, limitMph: 0, layer: 0, bridge: false, tunnel: false, pts, length, cab: false, car: false, cabBack: false, carBack: false, lanes: [], borough: 0, postcode: g.edges[g.nearestEdge(x, z, { maxDist: 150 })?.edge ?? 0]?.postcode ?? '' };
    this.edges.push(e); this.measure(e);
  }

  /** Middles of the posts, bollards and trees near a point, as x,z pairs. */
  private small(x: number, z: number, r: number): number[] { const out: number[] = []; for (const s of this.map.solidsNear(x, z, r)) if (s.kind !== 'wall' && s.kind !== 'railing' && s.maxX - s.minX < 1.8 && s.maxZ - s.minZ < 1.8) out.push((s.minX + s.maxX) / 2, (s.minZ + s.maxZ) / 2); return out; }

  /** Makes strips from cuts `i0` to `i1`, splitting them where street furniture leaves no way past. */
  private cutUp(e: RoadEdge, level: Level, sg: 1 | -1, step: number, i0: number, i1: number, cut: (i: number) => [number, number, number, number, number], small: number[], out: Way[]): void {
    const n = i1 - i0 + 1; if (n < 5) return; // odd bits in the middle of a junction
    const w = this.build(e, 'side', level, sg, step, n, (i) => cut(i0 + i)); w.t0 = i0 * step;
    const shut = this.furnish(w, small); if (shut < 0) { this.add(w); out.push(w); return; }
    const m = i0 + Math.round(shut / step); this.cutUp(e, level, sg, step, i0, m - 2, cut, small, out); this.cutUp(e, level, sg, step, m + 2, i1, cut, small, out);
  }

  private build(e: RoadEdge, kind: Way['kind'], level: Level, hand: 1 | -1, step: number, n: number, cut: (i: number) => [number, number, number, number, number]): Way {
    const a = [0, 1, 2, 3, 4].map(() => new Float32Array(n)); for (let i = 0; i < n; i++) { const c = cut(i); for (let k = 0; k < 5; k++) a[k][i] = c[k]; }
    return new Way(this.ways.length, kind, e, level, hand, step, a[0], a[1], a[2], a[3], a[4]);
  }

  /** Notes what there is to step round on a strip. Returns -1, or the `s` of something nobody can get past. */
  private furnish(w: Way, small: number[]): number {
    const { feet } = this; let shut = -1;
    for (let k = 0; k < small.length; k += 2) {
      const x = small[k], z = small[k + 1], n = w.w.length >> 1; if (Math.hypot(x - w.ax[n], z - w.az[n]) > w.len * 0.6 + 12) continue;
      const a = w.locate(x, z, w.len * clamp(((x - w.ax[0]) * (w.ax[2 * n] - w.ax[0]) + (z - w.az[0]) * (w.az[2 * n] - w.az[0])) / Math.max(1, (w.ax[2 * n] - w.ax[0]) ** 2 + (w.az[2 * n] - w.az[0]) ** 2), 0, 1), sp), s = a.s, v = a.v, room = a.w;
      if (s < -1 || s > w.len + 1 || v < -1.3 || v > room + 1.3) continue;
      let s0 = Infinity, s1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (let ds = -1.2; ds <= 1.2; ds += 0.2) for (let dv = -1.2; dv <= 1.2; dv += 0.15) { const q = w.at(s + ds, v + dv, sq); if (feet.at(q.x, q.z, w.level) & THING) { s0 = Math.min(s0, s + ds); s1 = Math.max(s1, s + ds); v0 = Math.min(v0, v + dv); v1 = Math.max(v1, v + dv); } }
      if (!(s1 >= s0)) continue; w.things.push(s0 - 0.1, s1 + 0.1, v0 - 0.1, v1 + 0.1); if (v0 < -0.05 && v1 > room - 0.1 && s > 0 && s < w.len) shut = s;
    }
    return shut;
  }

  private add(w: Way): void {
    this.ways.push(w); let last = -1;
    for (let i = 0; i < w.w.length; i++) { const k = this.key(w.ax[i] + w.ux[i] * w.w[i] * 0.5, w.az[i] + w.uz[i] * w.w[i] * 0.5, 16); if (k === last) continue; last = k; const l = this.cells.get(k); if (!l) this.cells.set(k, [w]); else if (l[l.length - 1] !== w) l.push(w); }
    if (w.kind === 'side') for (let s = 2.5 + 5 * hash01(w.id, 1), j = 0; s < w.len - 2.5; s += 6 + 7 * hash01(w.id * 97 + j++, 2)) { const p = w.at(s, 0, sp); if (p.w < 0.5 || this.feet.at(p.x + p.ux * p.w, p.z + p.uz * p.w, w.level) || this.feet.under(p.x + p.ux * p.w, p.z + p.uz * p.w, w.level) !== FOOT) continue; for (let d = 0.2; d < 1; d += 0.2) if (this.feet.at(p.x + p.ux * (p.w + d), p.z + p.uz * (p.w + d), w.level) & HOUSE) { w.doors.push(s); break; } }
  }

  // ---- Corners ----

  /** The roads at a node, clockwise. Tunnels leave from underneath and do not count. */
  private arms(node: number): Arm[] {
    let a = this.armsAt.get(node); if (a) return a; a = [];
    const g = this.map.graph; for (const id of new Set(g.nodes[node].edges)) {
      const e = g.edges[id]; if (e.tunnel || e.layer < 0) continue; const p = e.line ?? e.pts, n = p.length;
      for (const end of [0, 1] as const) {
        if ((end ? e.b : e.a) !== node) continue; const o = end ? n - 3 : 0; let k = o, l = 0; // look 8 m up the road
        while (l < 8) { const j = k + (end ? -3 : 3); if (j < 0 || j >= n) break; l += Math.hypot(p[j] - p[k], p[j + 2] - p[k + 2]); k = j; }
        a.push({ e, end, out: Math.atan2(p[k] - p[o], -(p[k + 2] - p[o + 2])) });
      }
    }
    a.sort((p, q) => p.out - q.out || p.e.id - q.e.id); this.armsAt.set(node, a); return a;
  }

  /** The side of a road that faces this one across the corner. */
  private facing(h: Half): Half | null {
    const list = this.arms(h.end ? h.e.b : h.e.a), i = list.findIndex((a) => a.e === h.e && a.end === h.end); if (i < 0) return null;
    const clockwise = h.side !== h.end, a = list[(i + (clockwise ? 1 : list.length - 1)) % list.length]; // the right-hand side looking out is side 1 at end a, side 0 at end b
    return { e: a.e, end: a.end, side: (clockwise ? a.end : other(a.end)) };
  }

  /** The strip nearest one end of one side of an edge, if it comes anywhere near. */
  private last(h: Half): Way | null {
    const k = this.kerbs.get(h.e.id), l = k?.sides[h.side]; if (!k || !l?.length) return null; const w = l[h.end ? l.length - 1 : 0];
    return (h.end ? k.path.len - w.t0 - w.len : w.t0) < 32 ? w : null;
  }

  /** Joins up the pavements round a node, and marks out where people cross each road there. */
  private join(node: number): void {
    if (this.joined.has(node)) return; this.joined.add(node); const own = node - this.map.graph.nodes.length; if (own >= 0) { this.spill(this.edges[this.map.graph.edges.length + (own >> 1)], (own & 1) as 0 | 1); return; }
    const list = this.arms(node);
    for (const a of list) for (const side of [0, 1] as const) {
      const p = this.last({ e: a.e, side, end: a.end }); if (!p || p.ends[a.end]) continue;
      // A road with no pavement of its own on this side is walked past, on to the one after.
      let h = this.facing({ e: a.e, side, end: a.end }), q: Way | null = null;
      for (let n = 0; h && n < 5; n++) { if (!this.kerbs.has(h.e.id)) this.measure(this.edges[h.e.id]); q = this.last(h); if (q) break; h = this.facing({ e: h.e, side: h.side, end: other(h.end) }); }
      if (q && h && !(q === p && h.end === a.end)) this.link(p, a.end, q, h.end);
    }
    // Whatever is still loose is tied to the nearest other loose end, or failing that to the far side of the road.
    const loose: { w: Way; end: 0 | 1; x: number; z: number; e: Arm }[] = [];
    for (const a of list) for (const side of [0, 1] as const) { const w = this.last({ e: a.e, side, end: a.end }); if (w && !w.ends[a.end]) { const p = w.at(w.end(a.end), 0, sp); loose.push({ w, end: a.end, x: p.x + p.ux * p.w * 0.5, z: p.z + p.uz * p.w * 0.5, e: a }); } }
    for (const a of loose) for (const b of loose.filter((q) => q !== a && !(q.w === a.w)).sort((q, r) => Math.hypot(q.x - a.x, q.z - a.z) - Math.hypot(r.x - a.x, r.z - a.z))) if (!a.w.ends[a.end] && Math.hypot(a.x - b.x, a.z - b.z) < 22) this.link(a.w, a.end, b.w, b.end);
    for (const a of list) this.mouths(a, list.length);
    for (const a of loose) if (!a.w.ends[a.end]) this.across(a.e.e, a.w.t0 + a.w.end(a.end) + (a.end ? -1.2 : 1.2), true, 9);
  }

  /** A street for walking ends on a pavement or in a square that others walk through: from its end on to whatever strip passes there, and off that strip into it. */
  private spill(e: RoadEdge, end: 0 | 1): void {
    const k = this.kerbs.get(e.id)!, at = e.line ?? e.pts, o = end ? at.length - 3 : 0, x = at[o], z = at[o + 2];
    for (let i = Math.floor((x - 16) / 48); i <= Math.floor((x + 16) / 48); i++) for (let j = Math.floor((z - 16) / 48); j <= Math.floor((z + 16) / 48); j++) for (const id of this.edgeCells.get((i + 32768) * 65536 + j + 32768) ?? []) {
      if (this.kerbs.has(id)) continue; const p = this.edges[id].line ?? this.edges[id].pts; let d = Infinity; for (let q = 3; q < p.length; q += 3) { const ax = p[q - 3], az = p[q - 1], ux = p[q] - ax, uz = p[q + 2] - az, u = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1), 0, 1); d = Math.min(d, Math.hypot(ax + ux * u - x, az + uz * u - z)); } if (d < 16) this.measure(this.edges[id]);
    }
    for (const side of k.sides) {
      const w = side[end ? side.length - 1 : 0]; if (!w || w.ends[end]) continue; const dir = end ? 1 : -1; let best: Fork | null = null, on: Way | null = null, off = 1;
      for (let back = 0; back < Math.min(7, w.len / 2); back += 0.5) {
        const at = w.end(end) - dir * back, m = w.at(at, 0, sp), v = Math.min(m.w / 2, 1.5), px = m.x + m.ux * v, pz = m.z + m.uz * v;
        for (const y of this.near(px, pz, 9)) {
          if (y.kind !== 'side' || y.edge === e || y.level !== w.level) continue; const a = y.locate(px, pz, y.len / 2, sq), s = clamp(a.s, y.s0 + 1, y.s1 - 1), v = a.v, past = Math.abs(a.s - s); if (past > 8 || y.s1 - y.s0 < 3) continue;
          // best in the middle of a pavement that runs across; next best where one stops at the kerb of the closed road
          const b = y.at(s, 0, sq), out = Math.max(0, -v, v - b.w), miss = out + 0.25 * Math.abs(v - Math.min(b.w / 2, 2)) / Math.max(1, b.w) + (past ? 0.5 + past / 20 - Math.min(out, 6) * 0.95 : 0); if (miss >= off) continue;
          b.x += b.ux * clamp(v, 0, b.w); b.z += b.uz * clamp(v, 0, b.w); if (this.feet.clear(px, pz, b.x, b.z, w.level)) { off = miss; on = y; best = { s, way: w, dir: -dir as 1 | -1, at }; }
        }
      }
      if (!best || !on) continue; if (end) w.s1 = best.at; else w.s0 = best.at; w.ends[end] = { way: on, dir: 1, s: best.s }; on.forks.push(best);
    }
  }

  /** Lays the way from one end of a strip to one end of another, round whatever corner there is between them. */
  private link(p: Way, pe: 0 | 1, q: Way, qe: 0 | 1): void {
    if (p.ends[pe] || q.ends[qe]) return;
    const dp = pe ? 1 : -1, dq = qe ? -1 : 1, hand = (p.hand * dp) as 1 | -1;
    const level: Level = p.level || q.level ? 1 : 0, vp = Math.min(p.typ / 2, 1.3), vq = Math.min(q.typ / 2, 1.3);
    // Two straight lines, one running out along `p`, one coming in along `q`, and where they and the kerbs and walls beside them meet.
    const s0 = p.end(pe) - dp * Math.min(3, p.len / 2), t0 = q.end(qe) + dq * Math.min(3, q.len / 2), a = p.at(s0, 0, sp), b = q.at(t0, 0, sq);
    const px = a.fx * dp, pz = a.fz * dp, qx = b.fx * dq, qz = b.fz * dq, turn = cross(px, pz, qx, qz); let sp1 = p.end(pe), sq0 = q.end(qe);
    if (Math.abs(turn) > 0.26) {
      let gate = Infinity, open = -Infinity;
      for (const [o1, o2] of [[0, 0], [p.typ, q.typ]]) { const ex = b.x + b.ux * o2 - a.x - a.ux * o1, ez = b.z + b.uz * o2 - a.z - a.uz * o1; gate = Math.min(gate, cross(ex, ez, qx, qz) / turn); open = Math.max(open, -cross(px, pz, ex, ez) / turn); }
      const back = clamp(gate - 0.3, -9, dp * (p.end(pe) - s0)), on = clamp(open + 0.3, dq * (q.end(qe) - t0), 9); sp1 = s0 + dp * back; sq0 = t0 + dq * on;
    } else { // straight on: leave a metre or so between the two to get from one line to the other
      const ex = b.x + b.ux * vq - a.x - a.ux * vp, ez = b.z + b.uz * vq - a.z - a.uz * vp, gap = ex * px + ez * pz - dp * (sp1 - s0) - dq * (t0 - sq0), short = Math.max(0, 1.2 + 1.5 * Math.abs(cross(px, pz, ex, ez)) - gap) / 2; sp1 -= dp * short; sq0 += dq * short;
    }
    const p1 = p.end(other(pe)) + dp, q1 = q.end(other(qe)) - dq, cp = clamp(dp > 0 ? Math.max(sp1, p1) : Math.min(sp1, p1), 0, p.len), cq = clamp(dq > 0 ? Math.min(sq0, q1) : Math.max(sq0, q1), 0, q.len);
    const P = p.at(cp, Math.min(vp, p.at(cp, 0, sp).w / 2), spot()), Q = q.at(cq, Math.min(vq, q.at(cq, 0, sq).w / 2), spot()), far = Math.hypot(Q.x - P.x, Q.z - P.z); if (far > 45) return;
    let line: number[] | null = null;
    for (const arm of [0.38, 0.2, 0.6]) { line = this.curve(P.x, P.z, P.fx * dp, P.fz * dp, Q.x, Q.z, Q.fx * dq, Q.fz * dq, far * arm, level); if (line) break; }
    line ??= this.detour(P.x, P.z, Q.x, Q.z, level); if (!line) return;
    const c = this.ribbon(line, p, cp, q, cq, hand, level); if (!c) return;
    if (pe) p.s1 = cp; else p.s0 = cp; if (qe) q.s1 = cq; else q.s0 = cq;
    this.add(c); p.ends[pe] = { way: c, dir: 1 }; q.ends[qe] = { way: c, dir: -1 }; c.ends[0] = { way: p, dir: -dp as 1 | -1 }; c.ends[1] = { way: q, dir: dq };
  }

  /** A smooth curve between two points with the given directions, or null if it leaves the pavement. */
  private curve(x0: number, z0: number, dx0: number, dz0: number, x1: number, z1: number, dx1: number, dz1: number, arm: number, level: Level): number[] | null {
    const n = Math.max(3, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.7)), out: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t, a = u * u * (u + 3 * t), b = 3 * u * u * t * arm, c = -3 * u * t * t * arm, d = t * t * (t + 3 * u); out.push(a * x0 + b * dx0 + c * dx1 + d * x1, a * z0 + b * dz0 + c * dz1 + d * z1);
      if (i && !this.feet.paved(out[i * 2 - 2], out[i * 2 - 1], out[i * 2], out[i * 2 + 1], level)) return null;
    }
    return out;
  }

  /** Turns a line into a strip as wide as the ground allows, meeting the strips at its two ends exactly. */
  private ribbon(line: number[], p: Way, ps: number, q: Way, qs: number, hand: 1 | -1, level: Level): Way | null {
    const { feet } = this, n0 = line.length >> 1, run = [0]; for (let i = 1; i < n0; i++) run.push(run[i - 1] + Math.hypot(line[i * 2] - line[i * 2 - 2], line[i * 2 + 1] - line[i * 2 - 1]));
    const len = run[n0 - 1], n = Math.max(2, Math.round(len / 0.8)), step = len / n, x: number[] = [], z: number[] = []; if (len < 0.2) return null;
    for (let i = 0, k = 1; i <= n; i++) { const s = i * step; while (k < n0 - 1 && run[k] < s) k++; const f = clamp((s - run[k - 1]) / Math.max(1e-6, run[k] - run[k - 1]), 0, 1); x.push(line[k * 2 - 2] + (line[k * 2] - line[k * 2 - 2]) * f); z.push(line[k * 2 - 1] + (line[k * 2 + 1] - line[k * 2 - 1]) * f); }
    const cuts: [number, number, number, number, number][] = [], tx: number[] = [], tz: number[] = [];
    for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 1), b = Math.min(n, i + 1), l = Math.hypot(x[b] - x[a], z[b] - z[a]) || 1; tx.push((x[b] - x[a]) / l); tz.push((z[b] - z[a]) / l); }
    for (let i = 0; i <= n; i++) {
      if (i === 0 || i === n) { const g = i ? q.at(qs, 0, sq) : p.at(ps, 0, sq); cuts.push([g.x, g.z, g.ux, g.uz, g.w]); continue; }
      const ux = -tz[i] * hand, uz = tx[i] * hand, a = cross(tx[i - 1], tz[i - 1], tx[i + 1], tz[i + 1]) / (2 * step) * hand, reach = [0, 0];
      for (const s of [0, 1]) { const g = s ? 1 : -1, most = Math.min(6, a * g > 0.02 ? 0.85 / (a * g) : 6); let d = 0; while (d < most) { const X = x[i] + ux * g * (d + LOOK), Z = z[i] + uz * g * (d + LOOK); if (feet.at(X, Z, level) & WALL || feet.under(X, Z, level) !== FOOT) break; d += LOOK; } reach[s] = Math.max(0.05, d - (s ? WALL_GAP : KERB_GAP - 0.1)); }
      cuts.push([x[i] - ux * reach[0], z[i] - uz * reach[0], ux, uz, reach[0] + reach[1]]);
    }
    const w = this.build(p.edge, 'corner', level, hand, step, n + 1, (i) => cuts[i]); this.furnish(w, this.small(x[n >> 1], z[n >> 1], len / 2 + 7)); return w;
  }

  // For the search below: how each cell was reached, and the queue.
  private readonly came = new Int16Array(4096); private readonly queue = new Int16Array(4096); private readonly known = new Uint8Array(4096);
  /** The shortest walk over pavement between two points, for corners that no simple curve gets round. Keeps off the walls if it can. */
  private detour(x0: number, z0: number, x1: number, z1: number, level: Level): number[] | null {
    const { feet, came, queue } = this, ox = Math.floor(x0 + x1) / 2 - 16, oz = Math.floor(z0 + z1) / 2 - 16, cell = (x: number, z: number): number => { const i = Math.floor((x - ox) * 2), j = Math.floor((z - oz) * 2); return i > 0 && j > 0 && i < 63 && j < 63 ? j * 64 + i : -1; };
    const X = (c: number): number => ox + ((c & 63) + 0.5) / 2, Z = (c: number): number => oz + ((c >> 6) + 0.5) / 2, a = cell(x0, z0), b = cell(x1, z1); if (a < 0 || b < 0) return null;
    this.known.fill(0); const free = (c: number): boolean => { let k = this.known[c]; if (!k) this.known[c] = k = !feet.at(X(c), Z(c), level) && feet.under(X(c), Z(c), level) === FOOT ? 1 : 2; return k === 1; };
    for (const roomy of [true, false]) {
      came.fill(-1); came[a] = a; queue[0] = a;
      for (let head = 0, tail = 1; head < tail && came[b] < 0; head++) {
        const c = queue[head]; for (const d of [1, -1, 64, -64, 65, 63, -65, -63]) { const t = c + d; if ((t & 63) === 0 || (t & 63) === 63 || t < 64 || t >= 4032 || came[t] >= 0 || (t !== b && !free(t)) || (roomy && t !== b && !(free(t + 1) && free(t - 1) && free(t + 64) && free(t - 64)))) continue; came[t] = c; queue[tail++] = t; }
      }
      if (came[b] < 0) continue;
      const back: number[] = [x1, z1]; for (let c = came[b]; c !== a; c = came[c]) back.push(X(c), Z(c)); back.push(x0, z0); if (back.length > 110) return null;
      // Pull the line tight, then round it off.
      const pts: number[] = []; for (let i = back.length - 2; i >= 0; i -= 2) pts.push(back[i], back[i + 1]);
      for (let k = 0; k < 24; k++) for (let i = 2; i < pts.length - 2; i += 2) { const mx = (pts[i - 2] + pts[i + 2]) / 2, mz = (pts[i - 1] + pts[i + 3]) / 2; if (feet.paved(pts[i - 2], pts[i - 1], mx, mz, level) && feet.paved(mx, mz, pts[i + 2], pts[i + 3], level) && !feet.at(mx, mz, level)) { pts[i] = mx; pts[i + 1] = mz; } }
      return pts;
    }
    return null;
  }

  // ---- Crossings ----

  /** Somewhere people cross without being told to, `t` metres from node a, unless there is a crossing within `apart` metres already. Returns false if there is no pavement on one side or something is parked there. */
  private across(e: RoadEdge, t: number, mouth: boolean, apart: number): boolean {
    const k = this.kerbs.get(e.id)!, len = k.path.len; if (e.cls === 'motorway' || e.cls === 'pedestrian' || e.width > 17) return false; if (mouth && this.crossedNearby(e, t > len / 2 ? 1 : 0)) return true;
    if (this.official.get(e.id)?.some((c) => Math.abs((c.t * len) / e.length - t) < apart) || this.plans.some((q) => q.info.edge === e.id && Math.abs(q.info.t - t) < apart)) return true;
    const [p, q] = [0, 1].map((s) => { const w = k.sides[s].find((y) => t >= y.t0 - 0.01 && t <= y.t0 + y.len + 0.01); return w ? w.at(t - w.t0, -KERB_GAP - 0.1, spot()) : null; }); if (!p || !q || !this.feet.clear(p.x, p.z, q.x, q.z, k.level)) return false;
    this.plans.push({ info: { id: OWN + this.own++, kind: 'informal', edge: e.id, t: (t * e.length) / len, ax: p.x, az: p.z, bx: q.x, bz: q.z, length: Math.hypot(q.x - p.x, q.z - p.z), signal: -1, island: false, walkers: [], cuts: [] }, level: k.level, mouth, own: true }); return true;
  }

  /** Lines up the crossings near one end of an edge: the ones on the map, and one at the mouth of a side street that has none. */
  private mouths(a: Arm, arms: number): void {
    const { e, end } = a, k = this.kerbs.get(e.id)!, len = k.path.len, mine = this.official.get(e.id) ?? []; let marked = false; if (e.cls === 'pedestrian') return;
    for (const c of mine) if (c.t < e.length / 2 === !end) { const t = end ? e.length - c.t : c.t; this.plans.push({ info: c, level: k.level, mouth: t < e.width + 14, own: false }); if (t < 16) marked = true; }
    if (e.cls === 'motorway' || e.width > 17) return;
    const first = Math.max(...[0, 1].map((s) => (end ? len - k.to[s] : k.from[s])));
    if (arms !== 2 && !marked && first < Math.min(25, len / 2)) for (const more of [0.9, 1.9, 0.3]) if (this.across(e, end ? len - first - more : first + more, true, 0)) break;
    if (k.mid || e.width > 13 || len < 60) return; k.mid = true;
    for (let j = 0, n = Math.floor(len / 45); j < n; j++) { const t = ((j + 0.3 + 0.4 * hash01(e.id * 31 + j, 5)) * len) / n; if (t > 20 && t < len - 20) for (let d = 0; d < 8 && !this.across(e, t + (d & 1 ? d : -d), false, 18); d++); }
  }

  /**
   * On a main road, or on one of the bits of road in the middle of a big junction, with lights to cross at a few steps away: nobody walks through
   * the middle of that. In the Strand at Aldwych forty people a minute did, and the traffic never got out of each other's way.
   */
  private crossedNearby(e: RoadEdge, end: 0 | 1): boolean {
    if (e.length > 14 && e.cls !== 'trunk' && e.cls !== 'primary') return false; const at = e.line ?? e.pts, n = at.length, x = end ? at[n - 3] : at[0], z = end ? at[n - 1] : at[2];
    for (const c of this.net.crossings) if (c.id < OWN && c.kind === 'signal' && Math.abs((c.ax + c.bx) / 2 - x) < 26 && Math.abs((c.az + c.bz) / 2 - z) < 26) return true; return false;
  }

  /** The nearest pavement to a kerb point. `ox, oz` points away from the road. */
  private landing(x: number, z: number, ox: number, oz: number, level: Level): Landing | null {
    let best: Landing | null = null, near = 3.2;
    for (const w of this.near(x, z, 6)) {
      if (w.kind === 'over' || w.level !== level && w.kind === 'side') continue;
      for (let i = Math.max(0, Math.ceil(w.s0 / w.step)), n = Math.min(w.w.length - 1, Math.floor(w.s1 / w.step)); i <= n; i++) { const d = Math.hypot(w.ax[i] - x, w.az[i] - z); if (d < near && this.feet.clear(x + ox * 0.4, z + oz * 0.4, w.ax[i] + w.ux[i] * 0.2, w.az[i] + w.uz[i] * 0.2, level)) { near = d; best = { way: w, s: i * w.step }; } }
    }
    return best;
  }

  /** How far beyond the end of a crossing the pavement really starts, or NaN. The map's idea of a kerb can be a metre or two out where it curves. */
  private kerbOff(x: number, z: number, ox: number, oz: number, level: Level): number { const { feet } = this; for (let d = -0.8; d < 3.5; d += 0.1) { const X = x + ox * d, Z = z + oz * d; if (feet.under(X, Z, level) === FOOT && !(feet.at(X, Z, level) & WALL) && feet.under(X + ox * 0.4, Z + oz * 0.4, level) === FOOT) return d; } return NaN; }

  /** Makes a crossing walkable: the line nearest to the one on the map that starts and ends on pavement and has nothing in the way. */
  private lay(plan: Plan): void {
    const { info: c, level, mouth, own } = plan, { feet } = this, l = c.length || 1, dx = (c.bx - c.ax) / l, dz = (c.bz - c.az) / l, ends: End[][] = [[], []];
    for (const e of [0, 1] as const) for (const v of c.kind === 'informal' ? SHIFTS : SHIFTS.slice(0, 11)) {
      const px = (e ? c.bx : c.ax) - dz * v, pz = (e ? c.bz : c.az) + dx * v, ox = e ? dx : -dx, oz = e ? dz : -dz, d = this.kerbOff(px, pz, ox, oz, level), x = px + ox * d, z = pz + oz * d;
      if (d < 5 && !feet.at(x + ox * 0.45, z + oz * 0.45, level) && feet.under(x + ox * 0.45, z + oz * 0.45, level) === FOOT) ends[e].push({ v, x, z, land: undefined });
    }
    const land = (e: End, far: number): Landing | null => (e.land === undefined ? (e.land = this.landing(e.x, e.z, far ? dx : -dx, far ? dz : -dz, level)) : e.land), pairs: [number, End, End][] = [];
    for (const a of ends[0]) for (const b of ends[1]) pairs.push([Math.abs(a.v) + Math.abs(b.v) + 0.6 * Math.abs(a.v - b.v), a, b]); pairs.sort((p, q) => p[0] - q[0]); pairs.length = Math.min(pairs.length, 40);
    if (own && pairs.some(([, a, b]) => land(a, 0) && land(b, 1))) this.net.addCrossing(c);
    for (const [, a, b] of pairs) { const la = land(a, 0), lb = la && land(b, 1); if (!la || !lb) continue; const m = Math.hypot(b.x - a.x, b.z - a.z) || 1, along = (x: number, z: number): number => 0.35 + ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / m; if (this.open(la, lb, a.x, a.z, b.x, b.z, [{ info: c, s0: along(c.ax, c.az), s1: along(c.bx, c.bz), flip: false }], level, mouth)) return; }
    const A = ends[0].find((e) => land(e, 0)), B = ends[1].find((e) => land(e, 1));
    if (A && !B && ends[1].length) { if (this.refuge(plan, ends[1][0].x + dx * 0.5, ends[1][0].z + dz * 0.5)) return; } else if (B && !A && ends[0].length) { if (this.refuge(plan, ends[0][0].x - dx * 0.5, ends[0][0].z - dz * 0.5)) return; }
    if (c.kind === 'informal') { if (!own) this.across(this.edges[c.edge], clamp(c.t, 3, this.edges[c.edge].length - 3), mouth, 0); return; } // it was only a guess
    if (!A === !B) return; const g = (A ?? B)!, s: Stub = { plan, land: g.land!, x: g.x, z: g.z, mx: A ? c.bx : c.ax, mz: A ? c.bz : c.az, flip: !A, off: A ? Math.hypot(g.x - c.ax, g.z - c.az) : Math.hypot(g.x - c.bx, g.z - c.bz) };
    const m = this.stubs.find((q) => q.plan.level === level && q.plan.info.signal === c.signal && Math.hypot(q.mx - s.mx, q.mz - s.mz) < 4.5); if (!m) { this.stubs.push(s); return; }
    const far = Math.hypot(m.x - s.x, m.z - s.z) + 0.7; this.open(s.land, m.land, s.x, s.z, m.x, m.z, [{ info: c, s0: 0.35 + s.off, s1: 0.35 + s.off + l, flip: s.flip }, { info: m.plan.info, s0: far - 0.35 - m.off - m.plan.info.length, s1: far - 0.35 - m.off, flip: !m.flip }], level, mouth);
  }

  /** Lays the strip over the road between two kerb points, as wide as there is pavement behind both and nothing parked in between. */
  private open(a: Landing, b: Landing, ax: number, az: number, bx: number, bz: number, parts: Part[], level: Level, mouth: boolean): boolean {
    const { feet } = this, l = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / l, dz = (bz - az) / l, rx = -dz, rz = dx, dry = (x: number, z: number): boolean => !feet.at(x, z, level) && feet.under(x, z, level) === FOOT;
    const good = (v: number): boolean => dry(ax - dx * 0.45 + rx * v, az - dz * 0.45 + rz * v) && dry(bx + dx * 0.45 + rx * v, bz + dz * 0.45 + rz * v) && feet.clear(ax + rx * v, az + rz * v, bx + rx * v, bz + rz * v, level);
    let l0 = 0, l1 = -1; for (let v = -2, from = NaN; v <= 2.25; v += LOOK) { const ok = v <= 2 && good(v); if (ok && !(from <= v)) from = v; if (!ok) { if (v - LOOK - from > l1 - l0) { l0 = from; l1 = v - LOOK; } from = NaN; } }
    if (l1 < l0) return false; if (l1 - l0 > 2.8) { const m = clamp((l0 + l1) / 2, -0.4, 0.4); l0 = Math.max(l0, m - 1.4); l1 = Math.min(l1, m + 1.4); } if (l1 - l0 < 0.4) { l0 -= 0.1; l1 += 0.1; }
    for (const p of parts) this.net.complete(p.info);
    const len = l + 0.7, n = Math.max(2, Math.round(len)), w = this.build(this.edges[parts[0].info.edge], 'over', level, 1, len / n, n + 1, (i) => { const s = (i * len) / n - 0.35; return [ax + dx * s + rx * l0, az + dz * s + rz * l0, rx, rz, l1 - l0]; });
    this.furnish(w, this.small((ax + bx) / 2, (az + bz) / 2, l / 2 + 1.5)); this.ways.push(w); const o = new Over(parts, w, [a, b], mouth); this.overs.push(o);
    for (const end of [0, 1] as const) {
      const at = o.land[end], list = at.way.exits; list.push({ s: at.s, over: o, end }); list.sort((p, q) => p.s - q.s);
      // Places to wait: the front row at the kerb, then behind, with a gap in the middle for the people coming the other way.
      const g = end ? -1 : 1, x0 = (end ? bx : ax) - dx * g * 0.45, z0 = (end ? bz : az) - dz * g * 0.45, m = (l0 + l1) / 2;
      for (let row = 0, k = parts[0].info.id * 64; row < 3; row++) for (const u of [0.62, -0.62, 1.28, -1.28, 1.94, -1.94, 2.6, -2.6]) { const v = u + 0.16 * (hash01(k++, 31) - 0.5), b = row * 0.72 + 0.14 * hash01(k++, 32), x = x0 - dx * g * b + rx * (m + v), z = z0 - dz * g * b + rz * (m + v); if (o.spots[end].length < 40 && dry(x, z) && feet.clear(x, z, x0 + rx * m, z0 + rz * m, level)) o.spots[end].push(x, z); }
    }
    return true;
  }

  /** A crossing that ends on an island in the road waits here for the one that goes on from there. Returns true once both are laid. */
  private refuge(plan: Plan, x: number, z: number): boolean {
    const mate = this.halves.find((h) => h.plan !== plan && h.plan.level === plan.level && Math.hypot(h.x - x, h.z - z) < 10 && this.feet.paved(x, z, h.x, h.z, plan.level)); if (!mate) { if (!this.halves.some((h) => h.plan === plan)) this.halves.push({ plan, x, z }); return false; }
    const dx = mate.x - x, dz = mate.z - z, l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l, n = Math.max(2, Math.round(l)), len = Math.max(0.6, l), reach = (g: number): number => { let d = 0; while (d < 1.25 && this.feet.paved(x - fz * g * (d + LOOK), z + fx * g * (d + LOOK), mate.x - fz * g * (d + LOOK), mate.z + fx * g * (d + LOOK), plan.level)) d += LOOK; return Math.max(0.05, d - 0.1); }, r0 = reach(-1), r1 = reach(1);
    this.add(this.build(this.edges[plan.info.edge], 'corner', plan.level, 1, len / n, n + 1, (i) => [x + (fx * len * i) / n + fz * r0, z + (fz * len * i) / n - fx * r0, -fz, fx, r0 + r1]));
    this.halves = this.halves.filter((h) => h.plan !== plan && h.plan !== mate.plan); this.lay(plan); this.lay(mate.plan); return true;
  }
}
