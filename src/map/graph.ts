import { besideRamp, shutRoad } from './clear';
import type { BusRoute, BusStop, Crossing, Lane, LaneLink, Profile, RoadEdge, RoadGraph, RoadNode, SignalGroup } from '../contracts';
import type { Numbers } from './blt';
import type { CoreHead } from './head';
import { oneName } from './names';
import { turnPath } from './curve';
import type { Pieces } from './pieces';
import { along, planLength } from './line';
import { Router } from './route';

const TURNS = ['straight', 'left', 'right', 'uturn'] as const, HUMPS = ['hump', 'table', 'cushion'] as const, KINDS = ['zebra', 'signal', 'informal'] as const;

/** The square of 32 m with the middle of a link in it, as one number. The file says how far it is from the one its lane ends in. */
export const linkCell = (lane: Float32Array, di: number, dk: number): number => (Math.floor(lane[lane.length - 3] / 32) + di + 32768) * 65536 + Math.floor(lane[lane.length - 1] / 32) + dk + 32768;
/** Cuts one run of packed points into a view per line. */
export function split(count: Int32Array, pts: Float32Array, size: number): Float32Array[] {
  const out = new Array<Float32Array>(count.length);
  for (let i = 0, a = 0; i < count.length; i++) { out[i] = pts.subarray(a, a + count[i] * size); a += count[i] * size; }
  return out;
}

const CELL = 32;
/** The parts of the road graph that take time and need nothing but the file, so a worker works them out: how long everything is, and which stretch of road is in which square. */
export interface GraphMade { edgel: Float64Array; lanel: Float64Array; /** Squares of 32 m: the first of them, how many from west to east and from north to south, and for each pairs of edge and point in `cells`. */ i0: number; k0: number; ni: number; nk: number; start: Uint32Array; cells: Int32Array }
const starts = (count: Int32Array): Uint32Array => { const at = new Uint32Array(count.length + 1); for (let i = 0; i < count.length; i++) at[i + 1] = at[i] + 3 * count[i]; return at; };
/** Moves what stands too close to a ramp, and measures. `edgep` and `lanep` stay as they are otherwise: where a street lies on the ground its heights are not in the file, and NaN until somebody asks. */
export function measureGraph(all: Record<string, Int32Array | Float32Array>): GraphMade {
  const ep = all.edgep as Float32Array, lp = all.lanep as Float32Array, ea = starts(all.edgepn as Int32Array), la = starts(all.lanepn as Int32Array), ei = all.edgei as Int32Array, ew = all.edgew as Float32Array, ln = all.lane as Int32Array, n = ea.length - 1, edgel = new Float64Array(n), lanel = new Float64Array(la.length - 1);
  const street = (p: Float32Array): void => { for (let i = 1; i < p.length; i += 3) p[i] = NaN; };
  for (let i = 0; i < n; i++) { const p = ep.subarray(ea[i], ea[i + 1]); edgel[i] = planLength(p); if (ei[8 * i + 5] === 0) street(p); }
  for (let i = 0; i < lanel.length; i++) { const p = lp.subarray(la[i], la[i + 1]); besideRamp(p, 3); lanel[i] = planLength(p); if (ei[8 * ln[2 * i] + 5] === 0) street(p); }
  // A lane can be in the next cell even when its centre line never enters it.
  const each = (put: (a: number, b: number, e: number, i: number) => void): void => { for (let e = 0; e < n; e++) { const o = ea[e], m = ea[e + 1] - o, r = ew[e] / 2; for (let i = 3; i < m; i += 3) { const ax = ep[o + i - 3], az = ep[o + i - 1], bx = ep[o + i], bz = ep[o + i + 2], i1 = Math.floor((Math.max(ax, bx) + r) / CELL), k0 = Math.floor((Math.min(az, bz) - r) / CELL), k1 = Math.floor((Math.max(az, bz) + r) / CELL); for (let a = Math.floor((Math.min(ax, bx) - r) / CELL); a <= i1; a++) for (let b = k0; b <= k1; b++) put(a, b, e, i); } } };
  let i0 = Infinity, k0 = Infinity, i1 = -Infinity, k1 = -Infinity; each((a, b) => { if (a < i0) i0 = a; if (a > i1) i1 = a; if (b < k0) k0 = b; if (b > k1) k1 = b; }); const ni = n ? i1 - i0 + 1 : 0, nk = n ? k1 - k0 + 1 : 0; if (!n) i0 = k0 = 0;
  const start = new Uint32Array(ni * nk + 1); each((a, b) => { start[(a - i0) * nk + b - k0 + 1] += 2; }); for (let c = 0; c < ni * nk; c++) start[c + 1] += start[c]; const at = start.slice(), cells = new Int32Array(start[ni * nk]); each((a, b, e, i) => { const c = (a - i0) * nk + b - k0; cells[at[c]++] = e; cells[at[c]++] = i; }); return { edgel, lanel, i0, k0, ni, nk, start, cells };
}

type Height = (x: number, z: number) => number;
/** A line on the map. Along a street its heights are those of the ground, and are only looked up when somebody asks for them: far away the ground may not have arrived. */
class Line {
  constructor(/** The points for whoever looks at x and z alone: a height may be missing (NaN). */ readonly line: Float32Array, private flat: boolean, private readonly ground: Height) {}
  /** Its heights have been looked up, or were in the file. */ get laid(): boolean { return !this.flat; }
  get pts(): Float32Array { if (this.flat) { const p = this.line; for (let i = 0; i < p.length; i += 3) p[i + 1] = this.ground(p[i], p[i + 2]); this.flat = false; } return this.line; }
}
export class Edge extends Line implements RoadEdge {
  readonly lanes: number[] = []; humps?: RoadEdge['humps']; declare a: number; declare b: number; declare name: number; declare cls: RoadEdge['cls']; declare oneway: boolean; declare lanesFwd: number; declare lanesBack: number; declare width: number; declare limitMph: number; declare layer: number; declare bridge: boolean; declare tunnel: boolean; declare length: number; declare cab: boolean; declare car: boolean; declare cabBack: boolean; declare carBack: boolean; declare borough: number; declare postcode: string;
  constructor(readonly id: number, line: Float32Array, flat: boolean, ground: Height, is: Omit<RoadEdge, 'id' | 'pts' | 'line' | 'lanes'>) { super(line, flat, ground); Object.assign(this, is); }
}
class LaneOf extends Line implements Lane {
  readonly links: LaneLink[] = []; right = -1;
  constructor(readonly id: number, line: Float32Array, flat: boolean, ground: Height, readonly edge: number, readonly dir: 1 | -1, readonly index: number, readonly kind: 'all' | 'bus', readonly length: number, readonly left: number) { super(line, flat, ground); }
}
/** What all links are made from. */
interface LinkSource { lanes: Lane[]; street(lane: number): boolean; ground: Height; bent: Map<number, number[]>; yields: Int32Array; from: Uint32Array }
const PHASES: number[][] = Array.from({ length: 256 }, (_, bits) => [0, 1, 2, 3, 4, 5, 6, 7].filter((p) => (bits >> p) & 1));
/** The way through a junction. Its line is worked out when somebody comes near: there are sixty thousand of them. */
class Link implements LaneLink {
  private run = -1; private shape: Float32Array | null = null; private laid = false; private gives: number[] | null = null;
  constructor(private readonly of: LinkSource, readonly id: number, readonly from: number, readonly to: number, readonly turn: LaneLink['turn'], readonly signal: number, readonly phases: number[], readonly cab: boolean, readonly car: boolean, readonly cell: number) {}
  get yieldTo(): number[] { if (!this.gives) { const { yields, from } = this.of, out: number[] = []; for (let e = from[this.id]; e < from[this.id + 1]; e++) out.push(this.id + yields[e]); this.gives = out; } return this.gives; }
  get length(): number { void this.line; return this.run; }
  /** The points for whoever looks at x and z alone. */
  get line(): Float32Array {
    if (this.shape) return this.shape; const { lanes, bent } = this.of, A = lanes[this.from], B = lanes[this.to], a = A.line!, b = B.line!, m = a.length - 3, [ax, az] = aim(a, A.length, true), [bx, bz] = aim(b, B.length, false), own = bent.get(this.id), q = own ? besideRamp(own.slice(), 2) : turnPath(a[m], a[m + 2], ax, az, b[0], b[2], bx, bz, this.turn), n = q.length / 2, pts = new Float32Array(3 * n);
    let run = 0; for (let j = 0; j < n; j++) { if (j) run += Math.hypot(q[2 * j] - q[2 * j - 2], q[2 * j + 1] - q[2 * j - 1]); pts[3 * j] = q[2 * j]; pts[3 * j + 1] = run; pts[3 * j + 2] = q[2 * j + 1]; }
    pts[0] = a[m]; pts[2] = a[m + 2]; pts[3 * n - 3] = b[0]; pts[3 * n - 1] = b[2]; this.run = run; return (this.shape = pts);
  }
  get pts(): Float32Array {
    const pts = this.line; if (this.laid) return pts; const { lanes, ground, street } = this.of, a = lanes[this.from].pts, b = lanes[this.to].pts, n = pts.length / 3, { run } = this, flat = street(this.from) && street(this.to), y0 = a[a.length - 2], y1 = b[1], t0 = y0 - ground(pts[0], pts[2]), t1 = y1 - ground(pts[3 * n - 3], pts[3 * n - 1]), y = new Float32Array(n);
    // First all of them and then in one go: if the ground is late, nothing is half done.
    for (let j = 0; j < n; j++) { const w = run > 0 ? pts[3 * j + 1] / run : 0; y[j] = flat ? ground(pts[3 * j], pts[3 * j + 2]) + t0 * (1 - w) + t1 * w : y0 + (y1 - y0) * w; } for (let j = 0; j < n; j++) pts[3 * j + 1] = y[j];
    pts[1] = y0; pts[3 * n - 2] = y1; this.laid = true; return pts;
  }
}
const o = { x: 0, y: 0, z: 0, dx: 0, dz: 0 };
/** Where a lane points at one of its ends, taken over the last two feet of it. */
const aim = (p: Float32Array, len: number, end: boolean): [number, number] => { const n = p.length, x = end ? p[n - 3] : p[0], z = end ? p[n - 1] : p[2]; along(p, end ? Math.max(0, len - 0.7) : Math.min(0.7, len), o); const dx = end ? x - o.x : o.x - x, dz = end ? z - o.z : o.z - z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };

export class Graph implements RoadGraph {
  readonly nodes: RoadNode[] = []; readonly edges: Edge[] = []; readonly lanes: Lane[] = []; readonly links: LaneLink[] = []; readonly signals: SignalGroup[]; readonly names: string[]; readonly boroughs: string[];
  /** Streets that say "access only": fine to end in, poor to cut through. */ readonly local: Uint8Array;
  private readonly router: Router; readonly pinched: Int32Array;

  constructor(f: Numbers<CoreHead>, private readonly terrain: Height, private readonly had: GraphMade, readonly pieces: Pieces) {
    const h = f.head, called = oneName(h.names); this.names = called.names; this.boroughs = h.boroughs;
    this.signals = h.signals.map(([x, z, offset, ph], id) => ({ id, x, z, offset, phases: ph.map(([green, amber, allRed], i) => (i === ph.length - 1 ? { green, amber, allRed, people: true } : { green, amber, allRed })) }));
    const np = f.floats('node'), ns = f.ints('nodes');
    for (let i = 0; i < ns.length; i++) this.nodes.push({ id: i, x: np[3 * i], y: np[3 * i + 1], z: np[3 * i + 2], edges: [], signal: ns[i] - 1 });
    const ab = f.ints('edge'), ei = f.ints('edgei'), ew = f.floats('edgew'), ef = f.ints('edgef'), ep = split(f.ints('edgepn'), f.floats('edgep'), 3); this.local = new Uint8Array(ef.length);
    for (let i = 0; i < ef.length; i++) {
      const k = 8 * i, b = ef[i], on = (n: number): boolean => ((b >> n) & 1) === 1, a = ab[2 * i], z = ab[2 * i + 1]; this.local[i] = on(7) ? 1 : 0;
      const shut = shutRoad(ep[i]); this.edges.push(new Edge(i, ep[i], ei[k + 5] === 0, terrain, { a, b: z, name: called.of[ei[k]] ?? ei[k], cls: h.classes[ei[k + 1]], oneway: on(0), lanesFwd: ei[k + 2], lanesBack: ei[k + 3], width: ew[i], limitMph: ei[k + 4], layer: ei[k + 5], bridge: on(1), tunnel: on(2), length: had.edgel[i], cab: on(3) && !shut, car: on(4) && !shut, cabBack: on(5) && !shut, carBack: on(6) && !shut, borough: ei[k + 6], postcode: h.postcodes[ei[k + 7]] ?? '' }));
      this.nodes[a].edges.push(i); if (z !== a) this.nodes[z].edges.push(i);
    }
    const he = f.ints('humpe'), hk = f.ints('humpk'); for (let i = 0; i < he.length; i++) (this.edges[he[i]].humps ??= []).push({ t: hk[2 * i] / 10, kind: HUMPS[hk[2 * i + 1]] });
    const ln = f.ints('lane'), lp = split(f.ints('lanepn'), f.floats('lanep'), 3);
    for (let i = 0; i < lp.length; i++) {
      const edge = ln[2 * i], v = ln[2 * i + 1], dir = v & 2 ? -1 : 1, index = v >> 2, same = i > 0 && index > 0 && this.lanes[i - 1].edge === edge && this.lanes[i - 1].dir === dir;
      this.lanes.push(new LaneOf(i, lp[i], this.edges[edge].layer === 0, terrain, edge, dir, index, v & 1 ? 'bus' : 'all', had.lanel[i], same ? i - 1 : -1)); if (same) this.lanes[i - 1].right = i;
      this.edges[edge].lanes.push(i);
    }
    const lk = f.ints('link'), li = f.ints('linki'), yn = f.ints('linkyn'), lc = f.ints('linkc'), from = new Uint32Array(yn.length + 1); for (let i = 0; i < yn.length; i++) from[i + 1] = from[i] + yn[i];
    const source: LinkSource = { lanes: this.lanes, street: (l) => this.edges[this.lanes[l].edge].layer === 0, ground: terrain, bent: new Map(h.bent ?? []), yields: f.ints('linky'), from };
    for (let i = 0; i < yn.length; i++) {
      const k = 4 * i, A = this.lanes[lk[2 * i]], a = A.line!, l = new Link(source, i, A.id, lk[2 * i + 1], TURNS[li[k]], li[k + 1] - 1, PHASES[li[k + 2] & 255], (li[k + 3] & 1) === 1, (li[k + 3] & 2) === 2, linkCell(a, lc[2 * i], lc[2 * i + 1])); this.links.push(l); A.links.push(l);
    }
    this.pinched = f.ints('pinch'); this.router = new Router(this, f.ints('ban'));
  }

  /**
   * Height of a point of a street, without fetching anything: that of the ground where it has arrived, and otherwise about that, on the straight from one junction to the next. For looking ahead
   * across the town while the map is still on its way. Whoever drives there asks for `pts`.
   */
  private about(e: RoadEdge, x: number, z: number): number { const k = this.pieces.of(x, z); if (k < 0 || this.pieces.has(k)) return this.terrain(x, z); const a = this.nodes[e.a], b = this.nodes[e.b], u = Math.hypot(x - a.x, z - a.z), v = Math.hypot(x - b.x, z - b.z); return a.y + (b.y - a.y) * (u / (u + v || 1)); }
  /** A road for whoever has to tell one deck from another. */
  private heights(e: Edge): Float32Array { if (e.laid || this.pieces.under(e.line)) return e.pts; const p = e.line.slice(); for (let i = 0; i < p.length; i += 3) p[i + 1] = this.about(e, p[i], p[i + 2]); return p; }
  /** A lane, or a way through a junction, with its heights as far as they are known. What is missing for them is added to `late`. */
  drawn(l: Lane | LaneLink, late: Set<number>): Float32Array {
    const { pieces, edges, lanes } = this, of = 'edge' in l ? [l] : [lanes[l.from], lanes[l.to]], street = of.filter((q) => edges[q.edge].layer === 0), own = new Set<number>(); if (pieces.whole || ('edge' in l && !street.length)) return l.pts;
    for (const q of street) pieces.missing(q.line!, own); pieces.missing(l.line!, own); if (!own.size) return l.pts; for (const k of own) late.add(k);
    // Through a junction from the height of one road to that of the other.
    const p = l.line!.slice(), n = p.length / 3, ends = of.map((q, i) => { const a = q.line!, k = i ? 0 : a.length - 3; return edges[q.edge].layer === 0 ? this.about(edges[q.edge], a[k], a[k + 2]) : a[k + 1]; });
    for (let j = 0; j < n; j++) p[3 * j + 1] = ends.length > 1 ? ends[0] + (ends[1] - ends[0]) * (j / Math.max(1, n - 1)) : this.about(edges[of[0].edge], p[3 * j], p[3 * j + 2]); return p;
  }

  route: RoadGraph['route'] = (from, to, profile, opts) => this.router.route(from, to, profile, opts);

  nearestEdge: RoadGraph['nearestEdge'] = (x, z, opts = {}) => {
    const max = opts.maxDist ?? 400, ci = Math.floor(x / CELL), ck = Math.floor(z / CELL), last = Math.ceil(max / CELL), c = this.had.cells; let cost = Infinity, dist = 0, edge = -1, at = 0, f = 0, side = 0;
    for (let r = 0; r <= last && cost > (r - 1) * CELL; r++) for (let a = ci - r; a <= ci + r; a++) for (let b = ck - r; b <= ck + r; b++) {
      if (Math.max(Math.abs(a - ci), Math.abs(b - ck)) !== r) continue;
      const sq = this.cell(a, b); if (sq < 0) continue;
      for (let q = this.had.start[sq], end = this.had.start[sq + 1]; q < end; q += 2) {
        const e = this.edges[c[q]], i = c[q + 1]; if (opts.profile && !usable(e, opts.profile)) continue; const p = opts.hintY === undefined ? e.line : this.heights(e);
        const ax = p[i - 3], az = p[i - 1], dx = p[i] - ax, dz = p[i + 2] - az, l2 = dx * dx + dz * dz, t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0, d = Math.hypot(ax + dx * t - x, az + dz * t - z);
        const away = opts.hintY === undefined ? 0 : Math.max(0, Math.abs(opts.hintY - (p[i - 2] + (p[i + 1] - p[i - 2]) * t)) - 1.5) * 10;
        if (d <= max && d + away < cost) { cost = d + away; dist = d; edge = e.id; at = i; f = t; side = (z - az) * dx - (x - ax) * dz; }
      }
    }
    if (edge < 0) return null;
    const p = this.edges[edge].line; let t = f * Math.hypot(p[at] - p[at - 3], p[at + 2] - p[at - 1]); for (let i = 3; i < at; i += 3) t += Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]);
    return { edge, t, dist, side: side > 0 ? 'right' : 'left' };
  };

  private cell(i: number, k: number): number { const { i0, k0, ni, nk } = this.had, a = i - i0, b = k - k0; return a < 0 || b < 0 || a >= ni || b >= nk ? -1 : a * nk + b; }
  /** The road a point of carriageway belongs to: the one whose kerb it is furthest inside. -1 when none is close. */
  edgeUnder(x: number, z: number, y: number): number {
    const c = this.had.cells, at = this.cell(Math.floor(x / CELL), Math.floor(z / CELL)); let best = 7, edge = -1;
    if (at >= 0) for (let q = this.had.start[at], end = this.had.start[at + 1]; q < end; q += 2) {
      const e = this.edges[c[q]], i = c[q + 1], p = this.heights(e), ax = p[i - 3], az = p[i - 1], dx = p[i] - ax, dz = p[i + 2] - az, l2 = dx * dx + dz * dz, t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
      if (Math.abs(p[i - 2] + (p[i + 1] - p[i - 2]) * t - y) > 2.5) continue;
      const d = Math.hypot(ax + dx * t - x, az + dz * t - z) - e.width / 2; if (d < best) { best = d; edge = e.id; }
    }
    return edge;
  }
}
export const usable = (e: RoadEdge, p: Profile): boolean => (p === 'cab' ? e.cab || e.cabBack : e.car || e.carBack);

export function readCrossings(f: Numbers<CoreHead>): Crossing[] {
  const p = f.floats('cross'), v = f.ints('crossi'), out: Crossing[] = [];
  for (let i = 0; i * 5 < v.length; i++) out.push({ id: i, edge: v[5 * i], t: v[5 * i + 1] / 100, kind: KINDS[v[5 * i + 2]], signal: v[5 * i + 3] - 1, island: v[5 * i + 4] === 1, ax: p[4 * i], az: p[4 * i + 1], bx: p[4 * i + 2], bz: p[4 * i + 3] });
  return out;
}
export function readBuses(f: Numbers<CoreHead>): { busStops: BusStop[]; busRoutes: BusRoute[] } {
  const p = f.floats('stop'), v = f.ints('stopi'), busStops: BusStop[] = [];
  for (let i = 0; i * 4 < v.length; i++) busStops.push({ id: i, name: f.head.names[v[4 * i]], x: p[2 * i], z: p[2 * i + 1], edge: v[4 * i + 1], t: v[4 * i + 2] / 100, dir: v[4 * i + 3] ? -1 : 1 });
  return { busStops, busRoutes: f.head.routes.map((r) => ({ ref: r.ref, to: r.to, night: r.night, stops: r.stops, steps: r.steps.map((s) => ({ edge: s >> 1, dir: (s & 1 ? -1 : 1) as 1 | -1 })) })) };
}
