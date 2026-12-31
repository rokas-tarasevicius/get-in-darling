import { besideRamp, shutRoad } from './clear';
import type { BusRoute, BusStop, Crossing, Lane, LaneLink, Profile, RoadEdge, RoadGraph, RoadNode, SignalGroup } from '../contracts';
import type { Numbers } from './blt';
import type { SimHead } from './head';
import { oneName } from './names';
import { turnPath } from './curve';
import { along, planLength } from './line';
import { Router } from './route';

const TURNS = ['straight', 'left', 'right', 'uturn'] as const, HUMPS = ['hump', 'table', 'cushion'] as const, KINDS = ['zebra', 'signal', 'informal'] as const;

/** Cuts one run of packed points into a view per line. */
export function split(count: Int32Array, pts: Float32Array, size: number): Float32Array[] {
  const out = new Array<Float32Array>(count.length);
  for (let i = 0, a = 0; i < count.length; i++) { out[i] = pts.subarray(a, a + count[i] * size); a += count[i] * size; }
  return out;
}

const CELL = 32;
export class Graph implements RoadGraph {
  readonly nodes: RoadNode[] = []; readonly edges: RoadEdge[] = []; readonly lanes: Lane[] = []; readonly links: LaneLink[] = []; readonly signals: SignalGroup[]; readonly names: string[]; readonly boroughs: string[];
  /** Streets that say "access only": fine to end in, poor to cut through. */ readonly local: Uint8Array;
  private readonly cells = new Map<number, number[]>(); private readonly router: Router;

  constructor(f: Numbers<SimHead>, terrain: (x: number, z: number) => number) {
    const h = f.head, called = oneName(h.names); this.names = called.names; this.boroughs = h.boroughs;
    this.signals = h.signals.map(([x, z, offset, ph], id) => ({ id, x, z, offset, phases: ph.map(([green, amber, allRed], i) => (i === ph.length - 1 ? { green, amber, allRed, people: true } : { green, amber, allRed })) }));
    const np = f.floats('node'), ns = f.ints('nodes');
    for (let i = 0; i < ns.length; i++) this.nodes.push({ id: i, x: np[3 * i], y: np[3 * i + 1], z: np[3 * i + 2], edges: [], signal: ns[i] - 1 });
    const ab = f.ints('edge'), ei = f.ints('edgei'), ew = f.floats('edgew'), ef = f.ints('edgef'), ep = split(f.ints('edgepn'), f.floats('edgep'), 3); /** Street-level lines are stored flat: their height is the street's. */ const lay = (p: Float32Array): void => { for (let i = 0; i < p.length; i += 3) p[i + 1] = terrain(p[i], p[i + 2]); }; this.local = new Uint8Array(ef.length);
    for (let i = 0; i < ef.length; i++) {
      const k = 8 * i, b = ef[i], on = (n: number): boolean => ((b >> n) & 1) === 1, a = ab[2 * i], z = ab[2 * i + 1]; this.local[i] = on(7) ? 1 : 0; if (ei[k + 5] === 0) lay(ep[i]);
      const shut = shutRoad(ep[i]); this.edges.push({ id: i, a, b: z, name: called.of[ei[k]] ?? ei[k], cls: h.classes[ei[k + 1]], oneway: on(0), lanesFwd: ei[k + 2], lanesBack: ei[k + 3], width: ew[i], limitMph: ei[k + 4], layer: ei[k + 5], bridge: on(1), tunnel: on(2), pts: ep[i], length: planLength(ep[i]), cab: on(3) && !shut, car: on(4) && !shut, cabBack: on(5) && !shut, carBack: on(6) && !shut, lanes: [], borough: ei[k + 6], postcode: h.postcodes[ei[k + 7]] ?? '' });
      this.nodes[a].edges.push(i); if (z !== a) this.nodes[z].edges.push(i);
    }
    const he = f.ints('humpe'), hk = f.ints('humpk'); for (let i = 0; i < he.length; i++) (this.edges[he[i]].humps ??= []).push({ t: hk[2 * i] / 10, kind: HUMPS[hk[2 * i + 1]] });
    const ln = f.ints('lane'), lp = split(f.ints('lanepn'), f.floats('lanep'), 3);
    for (let i = 0; i < lp.length; i++) {
      const edge = ln[2 * i], v = ln[2 * i + 1], dir = v & 2 ? -1 : 1, index = v >> 2, same = i > 0 && index > 0 && this.lanes[i - 1].edge === edge && this.lanes[i - 1].dir === dir;
      besideRamp(lp[i], 3); if (this.edges[edge].layer === 0) lay(lp[i]);
      this.lanes.push({ id: i, edge, dir, index, kind: v & 1 ? 'bus' : 'all', pts: lp[i], length: planLength(lp[i]), links: [], left: same ? i - 1 : -1, right: -1 }); if (same) this.lanes[i - 1].right = i;
      this.edges[edge].lanes.push(i);
    }
    const lk = f.ints('link'), li = f.ints('linki'), yn = f.ints('linkyn'), ys = f.ints('linky'), o = { x: 0, y: 0, z: 0, dx: 0, dz: 0 }, bent = new Map(h.bent ?? []);
    /** Where a lane points at one of its ends, taken over the last two feet of it. */
    const aim = (p: Float32Array, len: number, end: boolean): [number, number] => { const n = p.length, x = end ? p[n - 3] : p[0], z = end ? p[n - 1] : p[2]; along(p, end ? Math.max(0, len - 0.7) : Math.min(0.7, len), o); const dx = end ? x - o.x : o.x - x, dz = end ? z - o.z : o.z - z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
    for (let i = 0, y = 0; i < yn.length; i++) {
      const k = 4 * i, phases: number[] = [], yieldTo: number[] = []; for (let p = 0; p < 8; p++) if ((li[k + 2] >> p) & 1) phases.push(p); for (let e = y + yn[i]; y < e; y++) yieldTo.push(i + ys[y]);
      const A = this.lanes[lk[2 * i]], B = this.lanes[lk[2 * i + 1]], a = A.pts, b = B.pts, m = a.length - 3, turn = TURNS[li[k]], [ax, az] = aim(a, A.length, true), [bx, bz] = aim(b, B.length, false), own = bent.get(i), q = own ? besideRamp(own.slice(), 2) : turnPath(a[m], a[m + 2], ax, az, b[0], b[2], bx, bz, turn), n = q.length / 2, pts = new Float32Array(3 * n), street = this.edges[A.edge].layer === 0 && this.edges[B.edge].layer === 0;
      let run = 0; for (let j = 0; j < n; j++) { if (j) run += Math.hypot(q[2 * j] - q[2 * j - 2], q[2 * j + 1] - q[2 * j - 1]); pts[3 * j] = q[2 * j]; pts[3 * j + 1] = run; pts[3 * j + 2] = q[2 * j + 1]; }
      pts[0] = a[m]; pts[2] = a[m + 2]; pts[3 * n - 3] = b[0]; pts[3 * n - 1] = b[2];
      const y0 = a[m + 1], y1 = b[1], t0 = y0 - terrain(pts[0], pts[2]), t1 = y1 - terrain(pts[3 * n - 3], pts[3 * n - 1]); for (let j = 0; j < n; j++) { const w = run > 0 ? pts[3 * j + 1] / run : 0; pts[3 * j + 1] = street ? terrain(pts[3 * j], pts[3 * j + 2]) + t0 * (1 - w) + t1 * w : y0 + (y1 - y0) * w; }
      pts[1] = y0; pts[3 * n - 2] = y1;
      const l: LaneLink = { id: i, from: A.id, to: B.id, pts, length: run, turn, signal: li[k + 1] - 1, phases, yieldTo, cab: (li[k + 3] & 1) === 1, car: (li[k + 3] & 2) === 2 };
      this.links.push(l); A.links.push(l);
    }
    for (const e of this.edges) for (let i = 3; i < e.pts.length; i += 3) {
      // A lane can be in the next cell even when its centre line never enters it.
      const p = e.pts, r = e.width / 2, i0 = Math.floor((Math.min(p[i - 3], p[i]) - r) / CELL), i1 = Math.floor((Math.max(p[i - 3], p[i]) + r) / CELL), k0 = Math.floor((Math.min(p[i - 1], p[i + 2]) - r) / CELL), k1 = Math.floor((Math.max(p[i - 1], p[i + 2]) + r) / CELL);
      for (let a = i0; a <= i1; a++) for (let b = k0; b <= k1; b++) { const key = a * 65536 + b, c = this.cells.get(key); if (c) c.push(e.id, i); else this.cells.set(key, [e.id, i]); }
    }
    this.router = new Router(this, f.ints('ban'));
  }

  route: RoadGraph['route'] = (from, to, profile, opts) => this.router.route(from, to, profile, opts);

  nearestEdge: RoadGraph['nearestEdge'] = (x, z, opts = {}) => {
    const max = opts.maxDist ?? 400, ci = Math.floor(x / CELL), ck = Math.floor(z / CELL), last = Math.ceil(max / CELL); let cost = Infinity, dist = 0, edge = -1, at = 0, f = 0, side = 0;
    for (let r = 0; r <= last && cost > (r - 1) * CELL; r++) for (let a = ci - r; a <= ci + r; a++) for (let b = ck - r; b <= ck + r; b++) {
      if (Math.max(Math.abs(a - ci), Math.abs(b - ck)) !== r) continue;
      const c = this.cells.get(a * 65536 + b); if (!c) continue;
      for (let q = 0; q < c.length; q += 2) {
        const e = this.edges[c[q]], i = c[q + 1], p = e.pts; if (opts.profile && !usable(e, opts.profile)) continue;
        const ax = p[i - 3], az = p[i - 1], dx = p[i] - ax, dz = p[i + 2] - az, l2 = dx * dx + dz * dz, t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0, d = Math.hypot(ax + dx * t - x, az + dz * t - z);
        const away = opts.hintY === undefined ? 0 : Math.max(0, Math.abs(opts.hintY - (p[i - 2] + (p[i + 1] - p[i - 2]) * t)) - 1.5) * 10;
        if (d <= max && d + away < cost) { cost = d + away; dist = d; edge = e.id; at = i; f = t; side = (z - az) * dx - (x - ax) * dz; }
      }
    }
    if (edge < 0) return null;
    const p = this.edges[edge].pts; let t = f * Math.hypot(p[at] - p[at - 3], p[at + 2] - p[at - 1]); for (let i = 3; i < at; i += 3) t += Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]);
    return { edge, t, dist, side: side > 0 ? 'right' : 'left' };
  };

  /** The road a point of carriageway belongs to: the one whose kerb it is furthest inside. -1 when none is close. */
  edgeUnder(x: number, z: number, y: number): number {
    const c = this.cells.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)); let best = 7, edge = -1;
    if (c) for (let q = 0; q < c.length; q += 2) {
      const e = this.edges[c[q]], i = c[q + 1], p = e.pts, ax = p[i - 3], az = p[i - 1], dx = p[i] - ax, dz = p[i + 2] - az, l2 = dx * dx + dz * dz, t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
      if (Math.abs(p[i - 2] + (p[i + 1] - p[i - 2]) * t - y) > 2.5) continue;
      const d = Math.hypot(ax + dx * t - x, az + dz * t - z) - e.width / 2; if (d < best) { best = d; edge = e.id; }
    }
    return edge;
  }
}
export const usable = (e: RoadEdge, p: Profile): boolean => (p === 'cab' ? e.cab || e.cabBack : e.car || e.carBack);

export function readCrossings(f: Numbers<SimHead>): Crossing[] {
  const p = f.floats('cross'), v = f.ints('crossi'), out: Crossing[] = [];
  for (let i = 0; i * 5 < v.length; i++) out.push({ id: i, edge: v[5 * i], t: v[5 * i + 1] / 100, kind: KINDS[v[5 * i + 2]], signal: v[5 * i + 3] - 1, island: v[5 * i + 4] === 1, ax: p[4 * i], az: p[4 * i + 1], bx: p[4 * i + 2], bz: p[4 * i + 3] });
  return out;
}
export function readBuses(f: Numbers<SimHead>): { busStops: BusStop[]; busRoutes: BusRoute[] } {
  const p = f.floats('stop'), v = f.ints('stopi'), busStops: BusStop[] = [];
  for (let i = 0; i * 4 < v.length; i++) busStops.push({ id: i, name: f.head.names[v[4 * i]], x: p[2 * i], z: p[2 * i + 1], edge: v[4 * i + 1], t: v[4 * i + 2] / 100, dir: v[4 * i + 3] ? -1 : 1 });
  return { busStops, busRoutes: f.head.routes.map((r) => ({ ref: r.ref, to: r.to, night: r.night, stops: r.stops, steps: r.steps.map((s) => ({ edge: s >> 1, dir: (s & 1 ? -1 : 1) as 1 | -1 })) })) };
}
