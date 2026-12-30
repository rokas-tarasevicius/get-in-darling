import {
  NO_INPUT, Surface, forwardX, forwardZ, headingOf, wrapAngle,
  type CabInput, type Clock, type Crossing, type GroundHit, type Heading, type Lane, type LaneLink, type Ped, type PeopleSystem, type RoadClass, type SignalColour, type SimMap, type SimWorld,
  type SystemHost, type TrafficSystem, type Vehicle, type VehicleKind, type WeatherPreset,
} from '../../src/contracts';
import { createRng, hashString, type Rng } from '../../src/sim/rng';
import { createQuietPeople } from '../../src/sim/stubs';
import { boxGap, inRing } from '../../src/sim/traffic/geom';
import { CAB } from '../../src/sim/vehicle/spec';
import { SAVOY_LOCK, steerFor, steerLock } from '../../src/sim/vehicle/steering';
import { TICK as DT, createSimWorld } from '../../src/sim/world';

/**
 * The instrument that tells us whether the streets work. It builds a world, runs it headless and measures it from the
 * outside: where things are, what the lights show and what the map says. What the systems say about themselves is copied
 * into the listings to help find a cause, and never decides whether something passed.
 *
 * `runSoak` measures, `formatReport` prints one screen, `cabDriver` and `setUp` let a viewer show the same drive.
 * dev/soak.mjs is the command line.
 */

const MPH = 0.44704;
/** Slower than this is standing still, m/s. */ const STILL = 0.2;
/** Boxes may touch by this much before it counts, metres. */ const TOUCH = 0.05;
/** Further apart than this in height is another deck. */ const DECK = 2.5;
/** Whatever they say, nothing on wheels does more than this and nobody on foot more than that, m/s. */ const FASTEST = 45, RUN = 9;
const CL = CAB.length / 2, CW = CAB.width / 2, CR = Math.hypot(CL, CW);

// These are ours on purpose, not imported from the traffic: an instrument should not share its subject's opinions.
const TWO = new Set<VehicleKind>(['cycle', 'ebike', 'moped']);
/** May use bus lanes and bus-and-taxi turns. */
const LET_IN = new Set<VehicleKind>(['bus', 'cab', 'cycle', 'ebike', 'police', 'ambulance', 'fire']);
/** With the blue lights on these may go through red, over the limit and down the wrong side. */
const BLUE = new Set<VehicleKind>(['police', 'ambulance', 'fire']);
/** Passenger car units: how much of a green light each kind uses up, against a car. */
const PCU: Partial<Record<VehicleKind, number>> = { cycle: 0.2, ebike: 0.2, moped: 0.4, luton: 1.5, ambulance: 1.5, bus: 2, lorry: 2.3, fire: 2.3, 'bin-lorry': 2.3 };
const RANK: Record<RoadClass, number> = { motorway: 8, trunk: 7, primary: 6, secondary: 5, tertiary: 4, unclassified: 3, residential: 3, living_street: 1, service: 1, pedestrian: 0 };

/** Everything that can be wrong: what to call it, the unit of its size, then points for happening at all, points per unit of size and the most that size can add. */
const WHAT = {
  overlap: ['vehicles overlap', 'm', 60, 20, 25], solid: ['drove through something solid', 'm', 45, 20, 20], 'into-cab': ['drove into the cab', 'm/s', 72, 3, 18], 'cut-up': ['had no chance to miss the cab', 'm/s', 4, 0, 0], 'cab-into': ['was hit by the cab', 'm/s', 3, 0, 0],
  ring: ['gridlock', 's', 70, 0.1, 20], stuck: ['stuck', 's', 40, 0.25, 35], boxed: ['stopped in a junction', 's', 30, 0.25, 25],
  jump: ['jumped', 'm', 55, 1, 25], snap: ['snapped round', 'rad', 35, 15, 20], sideways: ['slid sideways', 'm/s', 35, 2, 15], backwards: ['went backwards', 'm/s', 20, 2, 15], brake: ['braked too hard', 'm/s2', 20, 0.3, 20],
  red: ['ran a red light', 's', 36, 1, 10], 'over-line': ['stopped past the line on red', 's', 12, 0.2, 6], early: ['went before green', 's', 8, 1, 2], 'bus-lane': ['in a bus lane', 's', 16, 0.5, 10], 'no-entry': ['went where it may not', 's', 30, 0.5, 10], 'wrong-side': ['on the wrong side', 's', 30, 1, 25], speeding: ['speeding', 'x limit', 8, 8, 12], pavement: ['on the pavement', 's', 28, 1, 15],
  'in-wall': ['person in a wall', 'm', 50, 10, 10], 'in-vehicle': ['person in a vehicle', 'm', 55, 10, 15], 'in-cab': ['person in the cab', 'm', 50, 10, 15], step: ['person jumped', 'm', 42, 2, 20], waits: ['person waits for ever', 's', 20, 0.05, 15],
  'pop-in': ['vehicle appeared in sight', 'm', 30, 0, 0], 'pop-out': ['vehicle vanished in sight', 'm', 32, 0, 0], 'ped-in': ['person appeared in sight', 'm', 24, 0, 0], 'ped-out': ['person vanished in sight', 'm', 26, 0, 0],
} as const satisfies Record<string, readonly [string, string, number, number, number]>;
export type What = keyof typeof WHAT;
export const LABEL = Object.fromEntries(Object.entries(WHAT).map(([k, v]) => [k, v[0]])) as Record<What, string>;
/** Broken rules. */
export const RULES: What[] = ['red', 'over-line', 'early', 'bus-lane', 'no-entry', 'wrong-side', 'speeding', 'pavement'];
/** Best looked at once they have gone on for a while. */
const SLOW = new Set<What>(['stuck', 'ring', 'boxed', 'wrong-side', 'waits']);
/** The cab's own doing, so not held against the streets. */
export const CAB_DID_IT: What[] = ['cut-up', 'cab-into'];

/** One thing that went wrong, from start to finish. */
export interface Fault {
  what: What; /** Metres deep, seconds long, metres jumped, closing speed when they hit the cab: the unit is in `WHAT`. Distance from the cab for things that appear or vanish. */ size: number;
  /** When it began and how long it went on, first and last included: in ticks, and in seconds. */ tick: number; at: number; ticks: number; lasted: number;
  x: number; y: number; z: number; /** Street, or streets at a junction. */ place: string;
  ids: number[]; kinds: string[]; note: string; /** What the system says about them itself. Only for finding the cause. */ debug: Record<string, string | number | boolean>[];
  /** 0 to 100 and a bit, for sorting. */ score: number; /** Shows it in the viewer. */ replay: string;
}
type Live = Fault & { last: number };
type Spread = { mean: number; p50: number; p90: number; p95: number; p99: number; worst: number };

export type CabMode = 'parked' | 'middle' | 'route' | 'menace';
export interface SoakOptions {
  map: SimMap; /** For the replay commands. */ mapName?: string; seed?: number; minutes?: number;
  /** Where the cab starts: the id of a place, or a point. */ at?: string | { x: number; z: number; heading?: Heading };
  clock?: Partial<Clock>; weather?: WeatherPreset; density?: number | Partial<SimWorld['density']>; cab?: CabMode;
  /** Left out: the real ones. `people: false` empties the pavements. */ traffic?: (h: SystemHost) => TrafficSystem; people?: ((h: SystemHost) => PeopleSystem) | false;
  /** Drives the cab instead of `cab`. */ drive?: (w: SimWorld) => CabInput;
  /** Seconds at the start in which things may appear in plain sight. */ settle?: number;
  /** Remember where everything was every second, for `compareRuns`. */ snapshots?: boolean;
}

// ------------------------------------------------------------------------------------------------ geometry

const hyp = (x: number, z: number): number => Math.sqrt(x * x + z * z);
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
/** Distance from a point to a box, 0 inside. */
const toBox = (px: number, pz: number, x: number, z: number, h: number, hl: number, hw: number): number => {
  const dx = px - x, dz = pz - z, s = Math.sin(h), c = Math.cos(h), u = Math.abs(dx * s - dz * c) - hl, v = Math.abs(dx * c + dz * s) - hw;
  return u <= 0 ? (v <= 0 ? 0 : v) : v <= 0 ? u : hyp(u, v);
};
/** How deep a point is inside a box, below 0 outside. */
const depthIn = (px: number, pz: number, x: number, z: number, h: number, hl: number, hw: number): number => {
  const dx = px - x, dz = pz - z, s = Math.sin(h), c = Math.cos(h); return Math.min(hl - Math.abs(dx * s - dz * c), hw - Math.abs(dx * c + dz * s));
};
/** Distance from a point to a piece of straight line. */
const toLine = (px: number, pz: number, ax: number, az: number, bx: number, bz: number): number => {
  const dx = bx - ax, dz = bz - az, t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return hyp(px - ax - dx * t, pz - az - dz * t);
};
const toRing = (r: ArrayLike<number>, x: number, z: number): number => { let best = Infinity; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) best = Math.min(best, toLine(x, z, r[k], r[k + 1], r[i], r[i + 1])); return best; };

/** True when no building stands between two points. Exact: it tries every wall of every building near the line, and how high it is. */
export const inSight = (map: SimMap, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean => {
  const dx = x1 - x0, dz = z1 - z0, lx = Math.min(x0, x1), hx = Math.max(x0, x1), lz = Math.min(z0, z1), hz = Math.max(z0, z1);
  for (const s of map.solidsNear((x0 + x1) / 2, (z0 + z1) / 2, hyp(dx, dz) / 2)) {
    if ((s.kind !== 'building' && s.kind !== 'wall') || s.minX > hx || s.maxX < lx || s.minZ > hz || s.maxZ < lz) continue;
    const r = s.ring;
    for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) {
      const ex = r[i] - r[k], ez = r[i + 1] - r[k + 1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
      const fx = r[k] - x0, fz = r[k + 1] - z0, t = (fx * ez - fz * ex) / den, u = (fx * dz - fz * dx) / den;
      if (t <= 0 || t >= 1 || u < 0 || u > 1) continue;
      const y = y0 + (y1 - y0) * t; if (y > s.minY && y < s.maxY) return false;
    }
  }
  return true;
};

const spread = (list: ArrayLike<number>): Spread => {
  const a = Float64Array.from(list).sort(), n = a.length, q = (p: number): number => (n ? a[Math.min(n - 1, Math.floor(p * n))] : 0); let sum = 0; for (const v of a) sum += v;
  return { mean: n ? sum / n : 0, p50: q(0.5), p90: q(0.9), p95: q(0.95), p99: q(0.99), worst: n ? a[n - 1] : 0 };
};

// ------------------------------------------------------------------------------------------------ the map, as we see it

/** Somewhere on a way: metres along it, metres to the right of it, and metres off it. Runs on past both ends. */
interface Fix { s: number; lat: number; off: number; seg: number; h: number; y: number }
const newFix = (): Fix => ({ s: 0, lat: 0, off: 0, seg: 0, h: 0, y: 0 });

/** A lane or a link with distances along it. */
class Way {
  readonly n: number; readonly x: Float64Array; readonly y: Float64Array; readonly z: Float64Array; readonly s: Float64Array; readonly len: number;
  /** `node` is the one a lane runs into, or the junction a link crosses. `limit` is in m/s. */
  constructor(readonly lane: Lane | null, readonly link: LaneLink | null, readonly edge: number, readonly dir: 1 | -1, readonly node: number, readonly limit: number, p: ArrayLike<number>) {
    const keep: number[] = []; for (let i = 0, j = -1; i + 2 < p.length; i += 3) if (j < 0 || hyp(p[i] - p[j], p[i + 2] - p[j + 2]) > 0.02) { keep.push(i); j = i; }
    // Always one real piece, however broken the data.
    const n = (this.n = Math.max(2, keep.length)), at = (k: number, d: number): number => (p[(keep[Math.min(k, keep.length - 1)] ?? 0) + d] ?? 0) - (k >= keep.length && k && d === 2 ? 0.05 : 0), of = (d: number): Float64Array => Float64Array.from({ length: n }, (_, k) => at(k, d));
    this.x = of(0); this.y = of(1); this.z = of(2); this.s = new Float64Array(n); for (let k = 1; k < n; k++) this.s[k] = this.s[k - 1] + hyp(this.x[k] - this.x[k - 1], this.z[k] - this.z[k - 1]);
    this.len = this.s[n - 1];
  }
  /** Nearest place on this way. `hint` is the piece it was on last time, or -1 to try them all. */
  find(x: number, z: number, hint: number, f: Fix): Fix {
    let i0 = 0, i1 = this.n - 2, best = Infinity; if (hint >= 0) { i0 = Math.max(0, Math.min(i1, hint) - 2); i1 = Math.min(i1, hint + 3); }
    for (let i = i0; i <= i1; i++) {
      const l = this.s[i + 1] - this.s[i], ux = (this.x[i + 1] - this.x[i]) / l, uz = (this.z[i + 1] - this.z[i]) / l, ex = x - this.x[i], ez = z - this.z[i], u = ex * ux + ez * uz, r = ez * ux - ex * uz, c = u < 0 ? 0 : u > l ? l : u, d = hyp(u - c, r);
      if (d < best) { best = d; f.seg = i; f.off = d; f.lat = r; f.s = this.s[i] + ((i === 0 && u < 0) || (i === this.n - 2 && u > l) ? u : c); }
    }
    const i = f.seg, l = this.s[i + 1] - this.s[i]; f.h = Math.atan2(this.x[i + 1] - this.x[i], this.z[i] - this.z[i + 1]); f.y = this.y[i] + ((this.y[i + 1] - this.y[i]) * clamp(f.s - this.s[i], 0, l)) / l;
    return f;
  }
  /** Adds the point `s` metres along and `lat` metres to the right to a list of x,z pairs. */
  put(s: number, lat: number, out: number[]): void {
    let i = 0; while (i < this.n - 2 && s > this.s[i + 1]) i++;
    const l = this.s[i + 1] - this.s[i], ux = (this.x[i + 1] - this.x[i]) / l, uz = (this.z[i + 1] - this.z[i]) / l, u = s - this.s[i]; out.push(this.x[i] + ux * u - uz * lat, this.z[i] + uz * u + ux * lat);
  }
}

const CELL = 16;
/** Works out which lane or link something is on from where it is and which way it points, without asking the traffic. */
export class Roads {
  private readonly ways: (Way | undefined)[]; private readonly nLanes: number;
  private readonly i0: number; private readonly j0: number; private readonly w: number; private readonly h: number; private readonly head: Int32Array; private readonly items: Int32Array;
  private readonly seen: Int32Array; private stamp = 0; private readonly tmp = newFix(); private readonly tmp2 = newFix(); /** Middle of each road, by edge. */ private readonly middle: (Way | undefined)[] = []; private readonly walks = new Map<number, Crossing[]>(); /** Junctions that belong together, by node: big ones are drawn as several nodes a few metres apart. */ private readonly part: Int32Array;

  constructor(readonly map: SimMap) {
    const g = map.graph, b = map.bounds; this.nLanes = g.lanes.length; this.ways = new Array(g.lanes.length + g.links.length); this.seen = new Int32Array(this.ways.length);
    this.i0 = Math.floor(b.minX / CELL) - 2; this.j0 = Math.floor(b.minZ / CELL) - 2; this.w = Math.ceil(b.maxX / CELL) + 3 - this.i0; this.h = Math.ceil(b.maxZ / CELL) + 3 - this.j0;
    const cells = this.w * this.h, last = new Int32Array(cells), each = (fn: (cell: number, way: number) => void): void => {
      last.fill(-1);
      for (let id = 0; id < this.ways.length; id++) { const p = id < this.nLanes ? g.lanes[id].pts : g.links[id - this.nLanes].pts; for (let i = 3; i < p.length; i += 3) for (let c = this.col(Math.min(p[i], p[i - 3])); c <= this.col(Math.max(p[i], p[i - 3])); c++) for (let r = this.row(Math.min(p[i + 2], p[i - 1])); r <= this.row(Math.max(p[i + 2], p[i - 1])); r++) { const k = r * this.w + c; if (last[k] !== id) { last[k] = id; fn(k, id); } } }
    };
    this.head = new Int32Array(cells + 1); each((k) => this.head[k + 1]++); for (let k = 0; k < cells; k++) this.head[k + 1] += this.head[k];
    this.items = new Int32Array(this.head[cells]); const next = this.head.slice(); each((k, id) => { this.items[next[k]++] = id; });
    for (const c of map.crossings ?? []) { const x = (c.ax + c.bx) / 2, z = (c.az + c.bz) / 2, k = this.row(z) * this.w + this.col(x), l = this.walks.get(k); if (l) l.push(c); else this.walks.set(k, [c]); }
    this.part = Int32Array.from(g.nodes, (n) => n.id); for (let again = true; again; ) { again = false; for (const e of g.edges) if (e.length < 25 && this.junction(e.a) && this.junction(e.b) && this.part[e.a] !== this.part[e.b]) { this.part[e.a] = this.part[e.b] = Math.min(this.part[e.a], this.part[e.b]); again = true; } }
  }
  private col(x: number): number { return clamp(Math.floor(x / CELL) - this.i0, 0, this.w - 1); }
  private row(z: number): number { return clamp(Math.floor(z / CELL) - this.j0, 0, this.h - 1); }
  private cells(x: number, z: number, r: number, fn: (cell: number) => void): void { for (let j = this.row(z - r); j <= this.row(z + r); j++) for (let i = this.col(x - r); i <= this.col(x + r); i++) fn(j * this.w + i); }

  lane(id: number): Way {
    const l = this.map.graph.lanes[id], e = this.map.graph.edges[l.edge]; return (this.ways[id] ??= new Way(l, null, l.edge, l.dir, l.dir === 1 ? e.b : e.a, e.limitMph * MPH, l.pts));
  }
  link(id: number): Way {
    const at = id + this.nLanes, done = this.ways[at]; if (done) return done; const { links, lanes, edges } = this.map.graph, k = links[id], f = lanes[k.from], t = lanes[k.to], fe = edges[f.edge];
    return (this.ways[at] = new Way(null, k, t.edge, t.dir, f.dir === 1 ? fe.b : fe.a, Math.max(fe.limitMph, edges[t.edge].limitMph) * MPH, k.pts));
  }
  private each(x: number, z: number, r: number, lanesOnly: boolean, fn: (w: Way) => void): void {
    this.stamp++; this.cells(x, z, r, (c) => { for (let i = this.head[c]; i < this.head[c + 1]; i++) { const id = this.items[i]; if (this.seen[id] === this.stamp || (lanesOnly && id >= this.nLanes)) continue; this.seen[id] = this.stamp; fn(id < this.nLanes ? this.lane(id) : this.link(id - this.nLanes)); } });
  }
  /** The lane or link that best suits something here, pointing this way. Fills `f` with where on it. */
  locate(x: number, y: number, z: number, h: Heading, f: Fix, reach = 4.5): Way | null {
    let best = Infinity, way: Way | null = null; const t = this.tmp;
    this.each(x, z, reach, false, (w) => {
      w.find(x, z, -1, t); const turn = Math.abs(wrapAngle(t.h - h)); if (t.off > reach || turn > 1.1 || Math.abs(t.y - y) > DECK) return;
      const cost = t.off + 1.5 * turn + (w.link ? 0.4 : 0); if (cost < best) { best = cost; way = w; Object.assign(f, t); }
    });
    return way;
  }
  /** Which way a lane goes at a point, going by the middle of its road. Lanes round tight bends are sometimes drawn folded back on themselves. */
  private flow(w: Way, x: number, z: number): Heading { const e = this.map.graph.edges[w.edge], r = (this.middle[w.edge] ??= new Way(null, null, e.id, 1, -1, 0, e.pts)); r.find(x, z, -1, this.tmp2); return this.tmp2.h + (w.dir === 1 ? 0 : Math.PI); }
  /** Is it on the half of the road, or in the one-way street, that belongs to people coming the other way? Only where the lane and its road both say so. */
  wrongSide(x: number, y: number, z: number, h: Heading): boolean {
    let own = Infinity, theirs = Infinity; const t = this.tmp;
    this.each(x, z, 7, true, (w) => { w.find(x, z, -1, t); if (Math.abs(t.y - y) > DECK) return; const lane = Math.abs(wrapAngle(t.h - h)), road = Math.abs(wrapAngle(this.flow(w, x, z) - h)); if (Math.min(lane, road) < 1.1) own = Math.min(own, t.off); else if (Math.min(lane, road) > 2) theirs = Math.min(theirs, t.off); });
    return own > 1.2 && theirs < 2.2 && theirs + 0.4 < own;
  }
  /** A place to cross within `r` metres of a point, measured from the line people walk. */
  crossingAt(x: number, z: number, r: number, kind?: Crossing['kind']): Crossing | null {
    let out: Crossing | null = null, best = r; this.cells(x, z, 16 + r, (k) => { for (const c of this.walks.get(k) ?? []) { if (kind && c.kind !== kind) continue; const d = toLine(x, z, c.ax, c.az, c.bx, c.bz); if (d < best) { best = d; out = c; } } }); return out;
  }

  street(edge: number): string { const e = this.map.graph.edges[edge]; return e ? this.map.graph.names[e.name] || `unnamed ${e.cls}` : 'off the road'; }
  /** The two biggest streets at a junction. */
  corner(node: number): string {
    const g = this.map.graph, all = g.nodes.filter((n) => this.part[n.id] === this.part[node]).flatMap((n) => n.edges).sort((a, b) => RANK[g.edges[b].cls] - RANK[g.edges[a].cls] || a - b), names = [...new Set(all.map((e) => this.street(e)))]; return [...names.filter((n) => !n.startsWith('unnamed')), ...names].slice(0, 2).join(' / ') || 'nowhere';
  }
  /** The whole junction a node is part of, as the id of one of its nodes. */
  whole(node: number): number { return this.part[node]; }
  /** Between the stop lines: on a link where three roads meet, or on one of the little lanes that join up the parts of a big junction. */
  inside(w: Way): boolean { const e = this.map.graph.edges[w.edge]; return w.link ? this.junction(w.node) : w.len < 8 && this.junction(e.a) && this.junction(e.b) && this.part[e.a] === this.part[e.b]; }
  /** Three or more roads meet here. Two is only a change of name. */
  junction(node: number): boolean { return (this.map.graph.nodes[node]?.edges.length ?? 0) > 2; }
  place(x: number, y: number, z: number, way: Way | null): string { return way?.link ? (this.junction(way.node) ? this.corner(way.node) : this.street(way.edge)) : way ? this.street(way.edge) : this.street(this.map.graph.nearestEdge(x, z, { hintY: y, maxDist: 40 })?.edge ?? -1); }
}

const ORDER: Record<SignalColour, number> = { red: 0, 'red-amber': 1, amber: 2, green: 3 };
/** Watches the lights we have come across, and how long each has shown what it shows. */
class Lights {
  private readonly on = new Map<number, { now: SignalColour[]; since: number[] }>(); /** Goes up whenever a light changes. */ changes = 0;
  constructor(private readonly w: SimWorld) {}
  private group(id: number): { now: SignalColour[]; since: number[] } {
    let g = this.on.get(id); if (!g) { const n = Math.max(1, this.w.map.graph.signals[id]?.phases.length ?? 1); this.on.set(id, (g = { now: Array.from({ length: n }, (_, p) => this.w.signal(id, p)), since: Array<number>(n).fill(this.w.tick) })); } return g;
  }
  tick(): void { for (const [id, g] of this.on) for (let p = 0; p < g.now.length; p++) { const c = this.w.signal(id, p); if (c !== g.now[p]) { g.now[p] = c; g.since[p] = this.w.tick; this.changes++; } } }
  /** What a driver about to take this link sees: the best of its phases, and green where there is no light. */
  of(k: LaneLink): SignalColour { if (k.signal < 0 || !k.phases.length) return 'green'; const g = this.group(k.signal); let best: SignalColour = 'red'; for (const p of k.phases) { const c = g.now[p] ?? 'red'; if (ORDER[c] > ORDER[best]) best = c; } return best; }
  /** Seconds it has shown that. */
  age(k: LaneLink): number { if (k.signal < 0) return Infinity; const c = this.of(k), g = this.group(k.signal); let t = Infinity; for (const p of k.phases) if (g.now[p] === c) t = Math.min(t, this.w.tick - g.since[p]); return t * DT; }
}

// ------------------------------------------------------------------------------------------------ what we remember

/** Why a vehicle stands still, as far as anyone watching could tell. `ahead`: the one in front has just moved off. `queue`: behind somebody who has no reason. */
export type Reason = 'red' | 'people' | 'bus stop' | 'kerb' | 'give way' | 'hit' | 'ahead' | 'cab' | 'queue' | 'ring' | 'none';
const REASONS: Reason[] = ['red', 'people', 'bus stop', 'kerb', 'give way', 'hit', 'ahead', 'cab', 'queue', 'ring', 'none'];
/** Longest an excuse is believed, in seconds. After that the excuse itself is what is stuck. */
const BELIEVE: Partial<Record<Reason, number>> = { red: 150, people: 45, 'bus stop': 90, kerb: 120, 'give way': 60, hit: 20, ahead: 45 };

interface Spell { from: number; last: number; by: Record<Reason, number>; /** Most vehicles waiting behind it, and vehicle-seconds of that. */ queue: number; held: number; /** What it looked like when it last had no reason. */ hint: string; fault: Live | null }
/** The moment a front bumper went over a stop line, and what every way on showed. */
interface Gate { lane: Way; /** The way out it seems to be taking. */ link: LaneLink | null; tick: number; at: SignalColour[]; age: number[]; /** The same one metre and four metres further on; empty until it gets there. */ then: SignalColour[]; far: SignalColour[] }

/** Follows one point of a vehicle along the lanes and links, from position and heading alone. */
class Runner { way: Way | null = null; readonly fix = newFix(); lost = 0 }

/** One vehicle, as seen from the pavement. */
class Track {
  readonly id: number; readonly kind: VehicleKind; readonly hl: number; readonly hw: number; readonly r: number; readonly two: boolean; readonly barred: boolean;
  seen: number; x: number; y: number; z: number; h: number; /** Speed it says it has. */ said: number;
  /** Measured from how far it moved: over the ground, and along its heading. */ speed = 0; ahead = 0; vx = 0; vz = 0; /** The last six of `ahead`. */ readonly past = new Float64Array(6); filled = 0; sign = 0; signAt = 0;
  /** It may slide until this tick: the cab hit it. */ loose = 0; moved = false; /** At the kerb since it came: parked, not stuck. */ parked = false;
  /** The middle, and the front bumper, which is the one that matters at a stop line. */ readonly mid = new Runner(); readonly tip = new Runner(); gate: Gate | null = null;
  /** Seconds of doing it so far. */ inBus = 0; shut = 0; fast = 0; wrong = 0; inBox = 0; kerbed = 0; /** The street it turned into although it may not, and the offence. */ banned: { edge: number; fault: Live } | null = null;
  rest = 0; roll = 0; spell: Spell | null = null; longest = 0; block: Track | 'cab' | null = null; reason: Reason = 'none'; hint = ''; /** The reason in the end, in words. */ story = ''; /** Something outside is in the way: somebody standing in front, traffic to give way to, people. */ barredBy = false;
  /** Since when the cab has been in its way, how fast it was going then, and what we called it when they touched. */ warned = 0; warnedAt = 0; lastWarn = -99; touch: What = 'into-cab'; touchAt = -99; /** How fast the gap was closing, m/s. */ closing = 0;
  constructor(public v: Vehicle, readonly from: number) {
    this.id = v.id; this.kind = v.kind; this.hl = v.length / 2; this.hw = v.width / 2; this.r = hyp(this.hl, this.hw); this.two = TWO.has(v.kind); this.barred = !LET_IN.has(v.kind);
    this.seen = from; this.x = v.x; this.y = v.y; this.z = v.z; this.h = v.heading; this.said = v.speed;
  }
  get way(): Way | null { return this.mid.way; }
}
class Walk {
  readonly kind = 'person'; said: number; rest = 0; /** In the carriageway or on a crossing. */ road = false; way: Way | null = null;
  constructor(public v: Ped, public seen: number, public x = v.x, public y = v.y, public z = v.z) { this.said = v.speed; }
  get id(): number { return this.v.id; }
}
/** One lane with a light at the end of it. */
interface Arm { way: Way; green: boolean; /** Ticks of green, and vehicles over the line in all. */ lit: number; over: number; /** Who was queueing when it went green and is still behind the line. */ queue: Set<number> | null; from: number; first: number; last: number; n: number; greens: number; secs: number; /** Seconds of that in which the front one could not go: exit full, traffic to give way to, people. */ held: number; out: number; pcu: number; rolled: number; rollSecs: number; away: number }

const CONTRACT = new Set(['id', 'kind', 'x', 'y', 'z', 'heading', 'pitch', 'speed', 'steer', 'length', 'width', 'colour', 'variant', 'braking', 'indicator', 'siren', 'label', 'edge', 'lane', 'occupied', 'look', 'character', 'phase']);
const TELLING = ['why', 'state', 'mode', 'wait', 'stuck', 'plead', 'stopGap', 'leadGap', 'leadV', 'cap', 'capAt', 'wantWhy', 'passFor', 'backWait', 'back', 'gives', 'blockedBy', 's', 'lat', 'aim', 'anim', 'age'];
/** Copies whatever a system lets slip about itself, best-known names first. */
const debugOf = (v: object): Record<string, string | number | boolean> => {
  const all = v as Record<string, unknown>, out: Record<string, string | number | boolean> = {}; let n = 0;
  for (const k of [...TELLING, ...Object.keys(v)]) { const q = all[k]; if (n >= 14 || k in out || CONTRACT.has(k)) continue; if (typeof q === 'string' ? q : typeof q === 'boolean' ? q : typeof q === 'number' && Number.isFinite(q) && (q || k === 'why')) { out[k] = typeof q === 'number' ? Math.round(q * 100) / 100 : (q as string | boolean); n++; } }
  return out;
};
const carriageway = (s: Surface): boolean => s === Surface.Road || s === Surface.BusLane || s === Surface.CycleLane;
const compass = (h: Heading): string => ['north', 'east', 'south', 'west'][((Math.round(h / (Math.PI / 2)) % 4) + 4) % 4];
const mph = (v: number): string => `${(v / MPH).toFixed(0)} mph`;

type Demand = typeof import('../../src/sim/traffic/demand');

// ------------------------------------------------------------------------------------------------ the probe

/** Looks at the world after every tick and writes down what is wrong with it. */
export class Probe {
  readonly roads: Roads; readonly lights: Lights; readonly faults: Live[] = []; readonly count = Object.fromEntries(Object.keys(WHAT).map((k) => [k, 0])) as Record<What, number>; readonly byKind = {} as Record<What, Record<string, number>>;
  private readonly open = new Map<string, Live>(); private readonly tracks = new Map<number, Track>(); private readonly walks = new Map<number, Walk>(); private T: Track[] = []; private W: Walk[] = []; private tick = 0;
  private readonly g: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.None, edge: -1 }; private readonly f = newFix(); private readonly X = new Float64Array(4096); private readonly Z = new Float64Array(4096); private readonly R = new Float64Array(4096); private order: number[] = [];
  private readonly cabX = new Float64Array(16); private readonly cabZ = new Float64Array(16); private near: Track[] = []; private readonly struck = new Set<number>();
  private areas: ReturnType<Demand['areasOf']> | null = null; readonly longest: number[] = []; readonly why = Object.fromEntries(REASONS.map((r) => [r, 0])) as Record<Reason, number>; readonly cabHeld = new Map<number, number>();
  readonly arms = new Map<number, Arm>(); private readonly junctionIds: number[]; /** Junctions the cab has been within 250 m of: vehicles through, seconds of being near, and whether it is now. */ readonly nodes = new Map<number, { over: number; near: number; now: boolean }>(); private lightsSeen = -1; private moving = 0; private movingN = 0; private all = 0; private allN = 0;
  readonly minutes: Record<string, number> = {}; flips = 0; quickFlips = 0; hardest = 0; /** Rules broken with the blue lights on, which is allowed. */ blue = 0;
  readonly feet = { total: 0, crossing: 0, corner: 0, road: 0, walking: 0 }; readonly unseen = { vehicles: 0, people: 0 }; doors = 0; boarded = 0; nearest = { vehicle: Infinity, person: Infinity };
  readonly census: { at: number; vehicles: number; parked: number; people: number; walkers: number; kinds: Record<string, number>; want: number; wantKinds: Record<string, number>; wantWalkers: number }[] = [];
  /** Until this tick things may appear in plain sight. */ calm: number;
  /** The cab as one more vehicle in the queue, so that whoever holds it up is charged for those behind it as well. */ private readonly me: Track;

  /** `drives`: the cab is trying to get somewhere, rather than standing there on purpose. */
  constructor(readonly w: SimWorld, private readonly demand: Demand | null, settle: number, private readonly replay: (at: number, x: number, z: number) => string, private readonly drives = false) { this.roads = new Roads(w.map); this.lights = new Lights(w); this.junctionIds = w.map.graph.nodes.filter((n) => n.edges.length > 2 && this.roads.whole(n.id) === n.id).map((n) => n.id); this.calm = w.tick + settle / DT; this.cabX.fill(w.cab.x); this.cabZ.fill(w.cab.z);
    this.me = new Track({ id: 0, kind: 'cab', x: w.cab.x, y: w.cab.y, z: w.cab.z, heading: w.cab.heading, speed: 0, length: CAB.length, width: CAB.width, indicator: 0 } as Vehicle, w.tick);
  }

  /** Call after every step of the world. */
  look(): void {
    this.tick = this.w.tick; this.cabX[this.tick & 15] = this.w.cab.x; this.cabZ[this.tick & 15] = this.w.cab.z;
    this.lights.tick(); this.vehicles(); this.junctions(); this.overlaps(); this.contacts(); this.struck.clear(); this.people(); if (this.tick % 30 === 0) { this.reasons(); this.held(); } if (this.tick % 300 === 0) this.count5();
  }
  /** The cab's body touched this one during the last tick. The cab bounces off, so a moment later there may be nothing to see. */
  knocked(id: number): void { this.struck.add(id); const t = this.tracks.get(id); if (t) t.loose = this.w.tick + 300; }
  /** The cab was put somewhere else, so the streets round it may be filled in plain sight. */
  moved(): void { this.calm = Math.max(this.calm, this.w.tick + 60); this.cabX.fill(this.w.cab.x); this.cabZ.fill(this.w.cab.z); }

  // -------------------------------------------------------------- writing it down

  /** Something is wrong this tick. As long as it goes on it stays one event, which gets longer and may get worse. */
  private hit(what: What, who: (Track | Walk)[], size: number, note: () => string, at: { x: number; y: number; z: number } = who[0], since = this.tick): Live {
    const key = `${what} ${who.map((t) => t.id).join(' ')}`, f = this.open.get(key);
    if (f && this.tick - f.last <= 30) { f.last = this.tick; f.ticks = this.tick - f.tick + 1; f.lasted = (this.tick - f.tick + 1) * DT; if (size > f.size) { f.size = size; if (what !== 'overlap') { f.x = at.x; f.y = at.y; f.z = at.z; f.note = note(); } } return f; }
    const made = this.add(what, who, size, note(), at, since); this.open.set(key, made); return made;
  }
  private add(what: What, who: (Track | Walk)[], size: number, note: string, at: { x: number; y: number; z: number } = who[0], since = this.tick): Live {
    const f: Live = { what, size, tick: since, at: since * DT, ticks: this.tick - since + 1, lasted: (this.tick - since + 1) * DT, last: this.tick, x: at.x, y: at.y, z: at.z, place: this.roads.place(at.x, at.y, at.z, who[0].way), ids: who.map((t) => t.id), kinds: who.map((t) => t.kind), note, debug: who.map((t) => debugOf(t.v)), score: 0, replay: '' };
    this.count[what]++; const k = (this.byKind[what] ??= {}); k[f.kinds[0]] = (k[f.kinds[0]] ?? 0) + 1;
    if (this.count[what] <= 400) this.faults.push(f); return f;
  }

  // -------------------------------------------------------------- vehicles

  private vehicles(): void {
    const { tick, T, X, Z, R } = this; T.length = 0;
    for (const v of this.w.vehicles) {
      let t = this.tracks.get(v.id); if (t && t.kind !== v.kind) { this.gone(t); t = undefined; }
      if (!t) { t = new Track(v, tick); this.tracks.set(v.id, t); this.find(t.mid, t, 0); this.find(t.tip, t, t.hl); if (tick > this.calm) this.popped('pop-in', t); }
      else { t.seen = tick; t.v = v; this.motion(t, v); this.follow(t); this.rules(t); this.spell(t); }
      const i = T.length; X[i] = t.x; Z[i] = t.z; R[i] = t.r; T.push(t);
      if (!t.parked) { this.minutes[t.kind] = (this.minutes[t.kind] ?? 0) + DT / 60; if (!t.two) { this.all += t.speed; this.allN++; if (t.speed > 0.5) { this.moving += t.speed; this.movingN++; } } }
    }
    for (const t of this.tracks.values()) if (t.seen !== tick) this.gone(t);
  }
  private gone(t: Track): void { this.tracks.delete(t.id); this.close(t); if (this.tick > this.calm) this.popped('pop-out', t); for (const a of this.arms.values()) a.queue?.delete(t.id); }
  /** The last word on a vehicle that has left, or that is still here when we stop. */
  private close(t: Track): void { const { way, fix } = t.tip; if (!way?.link || fix.s < 0.7 * way.len) t.gate = null; this.judge(t); // too early to say where it was going
    this.rested(t); if ((this.tick - t.from) * DT > 10 && !t.parked) this.longest.push(t.longest); }

  /** Does it move like something with wheels and a weight? */
  private motion(t: Track, v: Vehicle): void {
    const dx = v.x - t.x, dz = v.z - t.z, d = hyp(dx, dz), told = Math.min(FASTEST, Math.max(Math.abs(v.speed), Math.abs(t.said))) * DT, turn = Math.abs(wrapAngle(v.heading - t.h)), loose = this.tick < t.loose, s = Math.sin(v.heading), c = Math.cos(v.heading), ahead = dx * s - dz * c;
    t.x = v.x; t.y = v.y; t.z = v.z; t.h = v.heading; t.said = v.speed; t.speed = d / DT; t.ahead = ahead / DT; t.vx = dx / DT; t.vz = dz / DT;
    if (d > told + TOUCH && (!loose || d > told + 0.4)) { this.hit('jump', [t], d - told, () => `${d.toFixed(2)} m in one tick while saying ${mph(v.speed)}`); t.filled = 0; t.sign = 0; t.speed = t.ahead = Math.abs(v.speed); t.vx = t.vz = 0; t.mid.way = t.tip.way = null; t.gate = null; return; }
    if (turn > 0.12 && !(loose && turn < 0.3)) this.hit('snap', [t], turn, () => `turned ${((turn * 180) / Math.PI).toFixed(0)} degrees in one tick at ${mph(t.speed)}`);
    if (t.speed > 2 && !loose) { if (Math.abs(ahead) < 0.7071 * d) { if (!t.two) this.hit('sideways', [t], t.speed, () => `moving ${mph(t.speed)} at ${((Math.acos(clamp(ahead / d, -1, 1)) * 180) / Math.PI).toFixed(0)} degrees to where it points`); } else if (ahead < 0) this.hit('backwards', [t], t.speed, () => `reversing at ${mph(t.speed)}`); }
    // Braking and jitter over a tenth of a second, so that one odd tick at walking pace does not count.
    const i = this.tick % 6, old = t.past[i]; t.past[i] = t.ahead; if (t.filled < 6) { t.filled++; return; }
    const a = (t.ahead - old) / (6 * DT); if (loose) return; if (-a > this.hardest) this.hardest = -a;
    if (a < -9.5) this.hit('brake', [t], -a, () => `from ${mph(old)} to ${mph(t.ahead)} in a tenth of a second`);
    const sign = a > 1 ? 1 : a < -1 ? -1 : 0; if (sign) { if (t.sign && sign !== t.sign) { this.flips++; if (this.tick - t.signAt < 60) this.quickFlips++; } t.sign = sign; t.signAt = this.tick; }
  }

  /** Looks a point `on` metres ahead of the middle up on the map. */
  private find(r: Runner, t: Track, on: number): void { r.way = this.roads.locate(t.x + forwardX(t.h) * on, t.y, t.z + forwardZ(t.h) * on, t.h, r.fix); r.lost = 0; }
  /** Moves a runner on to where its point is now. */
  private run(r: Runner, t: Track, on: number): void {
    const { roads, f } = this, { lanes } = roads.map.graph, x = t.x + forwardX(t.h) * on, z = t.z + forwardZ(t.h) * on; let w = r.way;
    if (!w) { if ((this.tick + t.id) % 6 === 0) this.find(r, t, on); return; }
    w.find(x, z, r.fix.seg, f);
    if (w.lane && f.s > w.len) w = this.fit(w.lane.links, x, z, t.h) ?? w;
    else if (w.lane) { if (Math.abs(f.lat) > 1.2) for (const id of [w.lane.left, w.lane.right]) if (id >= 0) { const q = roads.lane(id), g = q.find(x, z, -1, newFix()); if (Math.abs(g.lat) < Math.abs(f.lat) - 0.3) { w = q; Object.assign(f, g); } } }
    else if (f.s > w.len) { w = roads.lane(w.link!.to); w.find(x, z, -1, f); if (f.s > w.len) w = this.fit(w.lane!.links, x, z, t.h) ?? w; }
    else if (f.off + Math.abs(wrapAngle(f.h - t.h)) > 0.5) w = this.fit(lanes[w.link!.from].links, x, z, t.h) ?? w;
    r.lost = f.off > 4.5 || Math.abs(wrapAngle(f.h - t.h)) > 1.1 || Math.abs(f.y - t.y) > DECK ? r.lost + 1 : 0; r.way = r.lost > 10 ? null : w; Object.assign(r.fix, f);
  }
  /** Which of these links a point is most likely on. Leaves where on it in `f`. */
  private fit(links: LaneLink[], x: number, z: number, h: Heading): Way | null { let best = Infinity, w: Way | null = null; const g = newFix(); for (const k of links) { const q = this.roads.link(k.id); q.find(x, z, -1, g); const cost = g.off + 1.5 * Math.abs(wrapAngle(g.h - h)); if (cost < best) { best = cost; w = q; Object.assign(this.f, g); } } return w; }

  /** Works out which lane or link it is on, and notices its front bumper going over a stop line, which is where a lane ends. */
  private follow(t: Track): void {
    this.run(t.mid, t, 0); const { tip } = t, was = tip.way; this.run(tip, t, t.hl); const w = tip.way, { lights } = this; if (!w) { if (tip.lost > 10) t.gate = null; return; }
    if (was?.lane && w.link && w.link.from === was.lane.id) { const { links } = was.lane; if (t.gate) this.judge(t); t.gate = { lane: was, link: w.link, tick: this.tick, at: links.map((k) => lights.of(k)), age: links.map((k) => lights.age(k)), then: [], far: [] }; }
    const g = t.gate; if (!g) return; if (w.link && w.link.from === g.lane.lane!.id) g.link = w.link;
    if (!g.then.length && (w.lane ? w !== g.lane : tip.fix.s >= 1)) { g.then = g.lane.lane!.links.map((k) => lights.of(k)); this.crossed(t, g); }
    if (!g.far.length && (w.lane ? w !== g.lane : tip.fix.s >= 4)) g.far = g.lane.lane!.links.map((k) => lights.of(k));
    if (!w.lane) return; const { lanes } = this.w.map.graph, out = (k: LaneLink | null): boolean => !!k && lanes[k.to].edge === w.edge && lanes[k.to].dir === w.dir;
    if (!out(g.link)) g.link = g.lane.lane!.links.find(out) ?? null; this.judge(t); // judged by where it came out; back on its own street it only nosed over the line
  }

  /** It is through the junction, or gone, so now we know which way it went. Was that allowed, and was the light red for it? */
  private judge(t: Track): void {
    const g = t.gate; t.gate = null; if (!g || !g.then.length || !g.link) return; const from = g.lane.lane!, k = g.link, i = from.links.findIndex((q) => q.id === k.id), since = g.tick; if (i < 0) return;
    if (t.v.siren && BLUE.has(t.kind)) { if (g.at[i] === 'red' || g.at[i] === 'red-amber') this.blue++; return; }
    const street = `${from.kind === 'bus' ? 'the bus lane of ' : ''}${this.roads.street(g.lane.edge)}`;
    if (g.at[i] === 'red' && g.then[i] !== 'green') { const waited = g.far[i] === 'green'; this.hit(waited ? 'over-line' : 'red', [t], g.age[i], () => `over the line ${g.age[i].toFixed(1)} s into the red${waited ? ', then waited for green' : ''}, going ${k.turn} from ${street}`, t, since); }
    else if (g.at[i] === 'red-amber') this.hit('early', [t], g.age[i], () => `over the line on red and amber, going ${k.turn} from ${street}`, t, since);
    // If the street beyond is closed to it too, that is the same offence.
    if ((t.barred || t.kind === 'cab') && !this.mayTurn(k, t.barred ? 'car' : 'cab')) t.banned = { edge: this.w.map.graph.lanes[k.to].edge, fault: this.hit('no-entry', [t], 0, () => `went ${k.turn} from ${street}, which a ${t.kind} may not`, t, since) };
  }

  /** May it go this way at all, from any lane of the street? If only this lane is the wrong one, that is the bus lane rule's business. */
  private mayTurn(k: LaneLink, who: 'car' | 'cab'): boolean {
    const { lanes, edges } = this.w.map.graph, from = lanes[k.from], to = lanes[k.to]; return edges[from.edge].lanes.some((id) => lanes[id].dir === from.dir && lanes[id].links.some((q) => q[who] && lanes[q.to].edge === to.edge && lanes[q.to].dir === to.dir));
  }

  /** Rules it can break by just being there. A few metres of bus lane inside a junction do not count: everyone swings over those. */
  private rules(t: Track): void {
    const w = t.way, e = w ? this.w.map.graph.edges[w.edge] : null, lane = w?.lane ?? null;
    t.inBus = t.barred && lane?.kind === 'bus' && w!.len > 10 && Math.abs(t.mid.fix.lat) < 1.3 ? t.inBus + DT : 0; if (t.inBus > 1) this.hit('bus-lane', [t], t.inBus, () => `in the bus lane for ${t.inBus.toFixed(1)} s at ${mph(t.speed)}`, t, this.tick - Math.round(t.inBus / DT));
    const open = !lane || !e || (lane.dir === 1 ? (t.barred ? e.car : e.cab) : t.barred ? e.carBack : e.cabBack); t.shut = !open && (t.barred || t.kind === 'cab') ? t.shut + DT : 0;
    if (t.shut && t.banned?.edge === w?.edge) { const f = t.banned!.fault; f.last = this.tick; f.size = t.shut; f.ticks = this.tick - f.tick + 1; f.lasted = f.ticks * DT; } else if (t.shut > 1) t.banned = { edge: w!.edge, fault: this.hit('no-entry', [t], t.shut, () => `on a street a ${t.kind} may not use`, t, this.tick - Math.round(t.shut / DT)) };
    const blue = t.v.siren && BLUE.has(t.kind); t.fast = w && !blue && t.speed > 1.2 * w.limit ? t.fast + DT : 0; if (t.fast > 0.5) this.hit('speeding', [t], t.speed / w!.limit, () => `${mph(t.speed)} in a ${mph(w!.limit)} street`, t, this.tick - Math.round(t.fast / DT));
    if ((this.tick + t.id) % 12 === 0) { t.wrong = !w?.link && !blue && this.roads.wrongSide(t.x, t.y, t.z, t.h) ? t.wrong + 12 * DT : 0; if (t.wrong > 3) this.hit('wrong-side', [t], t.wrong, () => `on the wrong side for ${t.wrong.toFixed(0)} s, ${t.speed < STILL ? 'standing' : mph(t.speed)}`, t, this.tick - Math.round(t.wrong / DT)); }
    if ((this.tick + t.id) % 12 === 6) {
      const s = this.under(t.x, t.y, t.z); t.kerbed = s ? t.kerbed + 12 * DT : 0; this.through(t);
      if (t.kerbed > 1) this.hit('pavement', [t], t.kerbed, () => { const at = this.lanePoint(t); return `its middle is on ${s}, ${mph(t.speed)}${at && this.under(at[0], t.y, at[1]) ? '; its lane runs over it, so blame the map' : ''}`; }, t, this.tick - Math.round(t.kerbed / DT));
    }
    t.inBox = w && this.roads.inside(w) && t.speed < 0.5 && (w.link || t.reason !== 'red') ? t.inBox + DT : 0;
    if (t.inBox > 15) this.hit('boxed', [t], t.inBox, () => `stopped in the middle for ${t.inBox.toFixed(0)} s: ${t.story}`, t, this.tick - Math.round(t.inBox / DT));
  }

  /** What a point is on, if that is no place for a vehicle. */
  private under(x: number, y: number, z: number): string { const s = this.w.map.ground(x, z, y, this.g).surface; return s === Surface.Pavement || s === Surface.Plaza || s === Surface.Grass || s === Surface.Water ? Surface[s].toLowerCase() : ''; }
  /** Where the middle of its lane is, beside it. */
  private lanePoint(t: Track): number[] | null { const at: number[] = []; t.way?.put(t.mid.fix.s, 0, at); return at.length ? at : null; }
  /** Is part of its body inside a wall, a railing or a parked car? */
  private through(t: Track): void {
    for (const o of this.w.map.solidsNear(t.x, t.z, t.r)) {
      if (o.minY > t.y + 1.5 || o.maxY < t.y + 0.3) continue; const r = o.ring; let deep = 0;
      for (let i = 0; i < r.length; i += 2) deep = Math.max(deep, depthIn(r[i], r[i + 1], t.x, t.z, t.h, t.hl, t.hw));
      for (const a of [1, 0.5, 0, -0.5, -1]) for (const b of [1, -1]) { const x = t.x + forwardX(t.h) * t.hl * a + Math.cos(t.h) * t.hw * b, z = t.z + forwardZ(t.h) * t.hl * a + Math.sin(t.h) * t.hw * b; if (inRing(r, x, z)) deep = Math.max(deep, toRing(r, x, z)); }
      if (deep > 2 * TOUCH) this.hit('solid', [t], deep, () => { const at = this.lanePoint(t); return `${deep.toFixed(2)} m into ${o.kind === 'parked' ? 'a parked car' : `a ${o.kind}`} at ${mph(t.speed)}${at && (inRing(r, at[0], at[1]) || toRing(r, at[0], at[1]) < t.hw - 0.1) ? '; its lane runs through it, so blame the map' : ''}`; });
    }
  }

  /** Spells of standing still. A shuffle of less than 0.75 m does not end one. */
  private spell(t: Track): void {
    if (t.speed >= STILL) { t.roll += t.speed * DT; t.rest = 0; } else if (++t.rest > 300) t.roll = 0;
    if (t.speed < STILL) { if (t.spell) t.spell.last = this.tick; else { t.roll = 0; t.spell = { from: this.tick, last: this.tick, by: Object.fromEntries(REASONS.map((r) => [r, 0])) as Record<Reason, number>, queue: 0, held: 0, hint: '', fault: null }; } }
    else if (t.spell && t.roll > 0.75) { this.rested(t); t.moved = true; } else if (!t.spell) t.moved = true;
  }
  private rested(t: Track): void { const s = t.spell; if (!s) return; t.spell = null; t.longest = Math.max(t.longest, (s.last - s.from) * DT); if (s.fault) { s.fault.ticks = s.last - s.from + 1; s.fault.lasted = s.fault.ticks * DT; } if (s.by.cab > 0) this.cabHeld.set(t.id, Math.max(this.cabHeld.get(t.id) ?? 0, s.by.cab)); }

  // -------------------------------------------------------------- why is it standing there?

  /** The links it might take, going by its indicator, as anyone on the pavement would. */
  private options(t: Track, links: LaneLink[]): LaneLink[] { const i = t.v.indicator, want = links.filter((k) => (i === -1 ? k.turn === 'left' : i === 1 ? k.turn === 'right' || k.turn === 'uturn' : k.turn === 'straight')); return want.length ? want : links; }
  /** The ways on from its front bumper, as points a metre apart. `line`: metres to the stop line, below 0 once over it. `end`: metres to the far side of the junction. */
  private waysOn(t: Track): { pts: number[]; line: number; end: number; link: LaneLink | null }[] {
    const { way: w, fix } = t.tip, lat = (d: number): number => fix.lat * Math.max(0, 1 - d / 8);
    if (!w) { const pts: number[] = []; for (let d = 0; d <= 8; d++) pts.push(t.x + forwardX(t.h) * (t.hl + d), t.z + forwardZ(t.h) * (t.hl + d)); return [{ pts, line: Infinity, end: 0, link: null }]; }
    const nose = fix.s, line = w.lane ? w.len - nose : -nose, links = w.lane ? (line < 15 ? this.options(t, w.lane.links) : []) : [w.link!];
    if (!links.length) { const pts: number[] = []; for (let d = 0; d <= Math.min(8, Math.max(1, line)); d++) w.put(nose + d, lat(d), pts); return [{ pts, line, end: 0, link: null }]; }
    return links.map((k) => {
      const over = this.roads.link(k.id), next = this.roads.lane(k.to), end = line + over.len, reach = Math.min(70, Math.max(8, end + t.hl * 2 + 4)), pts: number[] = [];
      for (let d = 0; d <= reach; d++) { const s = d - line; if (s < 0) w.put(w.len + s, lat(d), pts); else if (s < over.len) over.put(s, lat(d), pts); else next.put(s - over.len, 0, pts); }
      return { pts, line, end, link: k };
    });
  }

  /** Sets who this one waits for, or its own reason for standing still. */
  private excuse(t: Track): void {
    t.block = null; t.reason = 'none'; t.hint = ''; const ways = this.waysOn(t), { near } = this, c = this.w.cab, { line } = ways[0]; near.length = 0;
    for (const u of this.T) if (u !== t && Math.abs(u.y - t.y) < DECK && (u.x - t.x) ** 2 + (u.z - t.z) ** 2 < 6400) near.push(u);
    let who: Track | 'cab' | null = null, at = Infinity, room = 0;
    for (const w of ways) for (let i = 0; i < w.pts.length && i / 2 < at; i += 2) {
      const x = w.pts[i], z = w.pts[i + 1]; let hit: Track | 'cab' | null = t !== this.me && toBox(x, z, c.x, c.z, c.heading, CL, CW) < t.hw - TOUCH && Math.abs(c.y - t.y) < DECK ? 'cab' : null;
      if (!hit) for (const u of near) if (toBox(x, z, u.x, u.z, u.h, u.hl, u.hw) < t.hw - TOUCH) { hit = u; break; }
      if (hit) { who = hit; at = i / 2; room = w.link && (w.line < 12 || t.tip.way?.link) ? w.end + t.hl * 2 + 4 : 0; }
    }
    const lit = ways.filter((w) => w.link && w.link.signal >= 0).map((w) => w.link!), before = who !== null && at < Math.max(0, line) + 0.5;
    const first = lit.length > 0 && line > -3 && line <= 15 && !before; if (first && lit.every((k) => this.lights.of(k) !== 'green')) { t.reason = 'red'; return; }
    if (who && (at <= 6 || (at <= room && (who === 'cab' ? Math.abs(c.speed) : who.speed) < 1))) { t.block = who; return; }
    if (first && lit.every((k) => this.lights.age(k) < 3)) { t.reason = 'ahead'; return; }
    const wedge = this.wedged(t, ways[0].pts); if (wedge) { t.block = wedge; return; }
    const front = ways.flatMap((w) => w.pts.slice(0, 30)), stop = this.w.map.busStops ?? [];
    if (this.W.some((p) => p.road && Math.abs(p.y - t.y) < DECK && this.close2(front, p.x, p.z, t.hw + 2.5)) || this.zebra(front)) { t.reason = 'people'; return; }
    if (t.kind === 'bus' && stop.some((b) => (b.x - t.x) * Math.cos(t.h) + (b.z - t.z) * Math.sin(t.h) < 0 && toBox(b.x, b.z, t.x, t.z, t.h, t.hl, t.hw) < 5)) { t.reason = 'bus stop'; return; }
    if (this.atKerb(t)) { t.reason = 'kerb'; return; }
    if (this.tick < t.loose) { t.reason = 'hit'; return; }
    if ((line < 8 || t.tip.way?.link) && this.passing(t, ways.flatMap((w) => w.pts.slice(0, Math.max(6, Math.ceil(w.end) * 2))))) { t.reason = 'give way'; return; }
    t.hint = lit.length && line < 15 ? `light ${this.lights.of(lit[0])} for ${Math.min(999, this.lights.age(lit[0])).toFixed(0)} s and ${line.toFixed(0)} m to the line` : who ? `${at.toFixed(0)} m clear to ${this.name(who)}` : t.tip.way?.link ? 'in the junction with nothing coming' : line < 8 ? 'at the give-way line with nothing coming' : t.way ? 'nothing in front' : 'not lined up with any lane';
  }
  /** Who would it touch if it rolled on a metre or so? Bodies swing when they turn, so looking in front of the bumper is not enough. */
  private wedged(t: Track, pts: number[]): Track | 'cab' | null {
    const c = this.w.cab, fx = forwardX(t.h), fz = forwardZ(t.h), nx = t.x + fx * t.hl, nz = t.z + fz * t.hl, k = Math.min(6, pts.length - 2), dx = pts[k] - nx, dz = pts[k + 1] - nz, l = hyp(dx, dz) || 1, along = Math.max(0, (dx * fx + dz * fz) / l);
    for (const go of [0.3, 0.8, 1.4]) { // the nose goes where it steers, the tail follows
      const ax = nx + (dx / l) * go, az = nz + (dz / l) * go, bx = t.x - fx * (t.hl - go * along), bz = t.z - fz * (t.hl - go * along), h = headingOf(ax - bx, az - bz), x = (ax + bx) / 2, z = (az + bz) / 2;
      if (t !== this.me && Math.abs(c.y - t.y) < DECK && boxGap(x, z, h, t.hl, t.hw, c.x, c.z, c.heading, CL, CW) < 0.1) return 'cab'; for (const u of this.near) if (boxGap(x, z, h, t.hl, t.hw, u.x, u.z, u.h, u.hl, u.hw) < 0.1) return u;
    }
    return null;
  }
  private name(u: Track | 'cab'): string { return u === 'cab' || u === this.me ? 'the cab' : `${u.kind} #${u.id}`; }
  private close2(pts: number[], x: number, z: number, r: number): boolean { for (let i = 0; i < pts.length; i += 2) if ((pts[i] - x) ** 2 + (pts[i + 1] - z) ** 2 < r * r) return true; return false; }
  /** Someone waiting at the kerb of a zebra it is about to drive over. */
  private zebra(pts: number[]): boolean {
    for (let i = 0; i < pts.length; i += 6) { const c = this.roads.crossingAt(pts[i], pts[i + 1], 2.5, 'zebra'); if (c && this.W.some((p) => Math.min(hyp(p.x - c.ax, p.z - c.az), hyp(p.x - c.bx, p.z - c.bz)) < 2.2)) return true; } return false;
  }
  /** Pulled in: left of the lane's middle, with the kerb within reach of the doors. Riders are always there, so it says nothing about them. */
  private atKerb(t: Track): boolean {
    if (t.two || (t.way && t.mid.fix.lat > -0.25)) return false; const d = t.hw + 0.6, s = this.w.map.ground(t.x - Math.cos(t.h) * d, t.z - Math.sin(t.h) * d, t.y, this.g).surface; return !carriageway(s) && s !== Surface.Crossing;
  }
  /** Is anything on the move about to go over one of these points within five seconds? Whoever comes up behind in the same lane does not count. */
  private passing(t: Track, pts: number[]): boolean {
    const c = this.w.cab, test = (x: number, z: number, vx: number, vz: number, hl: number, hw: number): boolean => {
      const v = hyp(vx, vz); if (v < 1.5 || Math.abs(x - t.x) > 80 || Math.abs(z - t.z) > 80) return false; const ux = vx / v, uz = vz / v, fx = forwardX(t.h), fz = forwardZ(t.h);
      if (ux * fx + uz * fz > 0.8 && (x - t.x) * fx + (z - t.z) * fz < t.hl && Math.abs((x - t.x) * -fz + (z - t.z) * fx) < 2) return false;
      for (let i = 0; i < pts.length; i += 2) { const dx = pts[i] - x, dz = pts[i + 1] - z, on = dx * ux + dz * uz; if (on > -hl && on < v * 5 + hl && Math.abs(dz * ux - dx * uz) < hw + 1.2) return true; }
      return false;
    };
    return this.T.some((u) => u !== t && Math.abs(u.y - t.y) < DECK && test(u.x, u.z, u.vx, u.vz, u.hl, u.hw)) || (t !== this.me && test(c.x, c.z, c.vx, c.vz, CL, CW));
  }

  /** Twice a second: gives everyone who stands still a reason, and charges the queues to whoever is at the front. */
  private reasons(): void {
    const { me } = this, c = this.w.cab; if (this.drives) { me.x = c.x; me.y = c.y; me.z = c.z; me.h = c.heading; me.v.indicator = c.indicator; this.find(me.mid, me, 0); this.find(me.tip, me, me.hl); this.excuse(me); }
    const still = this.T.filter((t) => t.spell && t.speed < STILL); for (const t of still) t.barredBy = false; for (const t of still) { if (!t.moved && !t.parked && this.tick - t.from > 300) t.parked = this.atKerb(t); }
    for (const t of still) if (!t.parked) this.excuse(t);
    for (const t of still) {
      if (t.parked) continue; const s = t.spell!, chain = [t]; let h = t, why: Reason | null = null, hint = t.hint, ring: Track[] | null = null;
      while (!why) {
        const b = h.block; if (!b) { why = h.reason; hint = h.hint; } else if (b === 'cab') { if (Math.abs(c.speed) >= 0.5) why = 'ahead'; else if (this.drives && (me.block || !['none', 'kerb', 'hit'].includes(me.reason)) && !chain.includes(me)) { h = me; chain.push(me); } else why = 'cab'; } else if (!b.spell || b.speed >= STILL) why = Math.abs(wrapAngle(b.h - h.h)) > 0.6 ? 'give way' : 'ahead';
        else if (b.parked) { // Nobody in front will move, so this is the one who has to go round.
          const side: number[] = []; if (h.tip.way) for (let d = 0; d < 28; d += 2) h.tip.way.put(h.tip.fix.s + d, 2.9, side); why = this.passing(h, side) ? 'give way' : 'none'; hint = `behind ${this.name(b)}, which is parked`;
        } else if (chain.includes(b)) { ring = chain.slice(chain.indexOf(b)); why = ring.includes(t) ? 'ring' : 'queue'; } else { h = b; chain.push(b); }
      }
      if (why === 'none' && h !== t) why = 'queue'; s.by[why] += 0.5; this.why[why] += 0.5; if (why === 'none') s.hint = hint; t.barredBy = h !== t || why === 'give way' || why === 'people'; t.story = why === 'none' ? hint : why === 'queue' ? `behind ${this.name(h)}, who has no reason` : h === t ? why : `${why}, behind ${this.name(h)}`;
      if (h !== t && !ring && h.spell) { const q = h.spell; q.held += 0.5; q.queue = Math.max(q.queue, chain.length - 1); }
      if (ring && why === 'ring' && t.id === Math.min(...ring.map((u) => u.id)) && s.by.ring > 20) { const all = ring; this.hit('ring', all, s.by.ring, () => `${all.length} waiting for each other: ${all.map((u) => this.name(u)).join(', ')}`, t, this.tick - Math.round(s.by.ring / DT)); }
      let lost = s.by.none; for (const r of REASONS) lost += Math.max(0, s.by[r] - (BELIEVE[r] ?? Infinity)); if (lost <= 20) continue;
      const f = (s.fault ??= this.add('stuck', [t], lost, '', t, s.from)), old = REASONS.filter((r) => s.by[r] > (BELIEVE[r] ?? Infinity)).map((r) => `${r} for ${s.by[r].toFixed(0)} s`);
      f.size = lost; f.last = this.tick; f.ticks = this.tick - s.from + 1; f.lasted = f.ticks * DT; f.debug = [debugOf(t.v)]; f.note = `${[...(s.hint ? [s.hint] : []), ...old].join(', ')}${s.queue ? `; ${s.queue} waiting behind it, ${s.held.toFixed(0)} vehicle-seconds` : ''}`;
    }
  }

  // -------------------------------------------------------------- junctions and lights

  /** Twice a second, after the reasons: is whoever is at the front of a clearing queue held up by something else? */
  private held(): void {
    for (const a of this.arms.values()) { if (!a.queue) continue; let front: Track | null = null; for (const id of a.queue) { const t = this.tracks.get(id); if (t && (!front || t.tip.fix.s > front.tip.fix.s)) front = t; } if (front?.spell && front.speed < STILL && front.barredBy) a.held += 0.5; }
  }

  /** Somebody's front bumper is a metre past a stop line. */
  private crossed(t: Track, g: Gate): void {
    const { roads } = this, n = this.nodes.get(roads.whole(g.lane.node)); if (n?.now && !roads.inside(g.lane)) n.over++;
    const a = this.arms.get(g.lane.lane!.id); if (!a) return; a.over++; if (!a.queue) return;
    a.n++; a.pcu += PCU[t.kind] ?? 1; if (a.first < 0) a.first = Math.max(a.from, g.tick); a.last = Math.max(a.from, g.tick); a.queue.delete(t.id); if (!a.queue.size) this.shut(a, this.tick);
  }
  /** The queue is through, or the light has changed. */
  private shut(a: Arm, tick: number): void { a.queue = null; a.greens++; a.secs += (tick - a.from) * DT; a.out += a.n; if (a.n > 1) { a.rolled += a.n - 1; a.rollSecs += (a.last - a.first) * DT; } if (a.first >= 0) a.away += (a.first - a.from) * DT; }
  private junctions(): void {
    const c = this.w.cab, nodes = this.w.map.graph.nodes;
    if (this.tick % 60 === 1) for (const id of this.junctionIds) { const near = hyp(nodes[id].x - c.x, nodes[id].z - c.z) < 250; let n = this.nodes.get(id); if (!n && near) this.nodes.set(id, (n = { over: 0, near: 0, now: true })); if (n) { n.now = near; if (near) n.near++; } }
    for (const t of this.T) { const l = t.tip.way?.lane; if (l && !this.arms.has(l.id) && l.links.some((k) => k.signal >= 0)) this.arms.set(l.id, { way: t.tip.way!, green: l.links.some((k) => k.signal >= 0 && this.lights.of(k) === 'green'), lit: 0, over: 0, queue: null, from: 0, first: -1, last: -1, n: 0, greens: 0, secs: 0, held: 0, out: 0, pcu: 0, rolled: 0, rollSecs: 0, away: 0 }); }
    for (const a of this.arms.values()) if (a.green) a.lit++;
    if (this.lights.changes === this.lightsSeen) return; this.lightsSeen = this.lights.changes;
    for (const a of this.arms.values()) {
      const green = a.way.lane!.links.some((k) => k.signal >= 0 && this.lights.of(k) === 'green');
      if (green && !a.green) { // who is queueing?
        const line = this.T.filter((t) => t.tip.way === a.way && t.speed < 1).sort((p, q) => q.tip.fix.s - p.tip.fix.s), ids = new Set<number>(); let edge = a.way.len; for (const t of line) { if (edge - t.tip.fix.s > (ids.size ? 9 : 14)) break; ids.add(t.id); edge = t.tip.fix.s - 2 * t.hl; }
        if (ids.size > 2) { a.queue = ids; a.from = this.tick; a.first = a.last = -1; a.n = 0; }
      } else if (!green && a.queue) this.shut(a, this.tick);
      a.green = green;
    }
  }

  // -------------------------------------------------------------- touching

  private overlaps(): void {
    // Sorted by x, which hardly changes between ticks, so that each is only compared with its neighbours.
    const { T, X, Z, R, order: o } = this, n = T.length; if (o.length !== n) { o.length = 0; for (let i = 0; i < n; i++) o.push(i); } let widest = 0;
    for (let i = 0; i < n; i++) { const v = o[i], x = X[v]; if (R[v] > widest) widest = R[v]; let k = i - 1; while (k >= 0 && X[o[k]] > x) { o[k + 1] = o[k]; k--; } o[k + 1] = v; }
    for (let p = 0; p < n; p++) for (let q = p + 1, i = o[p]; q < n; q++) {
      const j = o[q], dx = X[j] - X[i]; if (dx > R[i] + widest) break; const dz = Z[j] - Z[i], r = R[i] + R[j]; if (dx * dx + dz * dz > r * r) continue; const a = T[i], b = T[j]; if (Math.abs(a.y - b.y) > DECK) continue;
      const g = boxGap(a.x, a.z, a.h, a.hl, a.hw, b.x, b.z, b.h, b.hl, b.hw); if (g < 0.1 && (a.loose > this.tick || b.loose > this.tick)) a.loose = b.loose = Math.max(a.loose, b.loose); if (g >= -TOUCH) continue; // one that is shoved shoves the next
      const pair = a.id < b.id ? [a, b] : [b, a]; this.hit('overlap', pair, -g, () => this.meeting(pair[0], pair[1]), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });
    }
  }
  /** How two vehicles came together, in words. */
  private meeting(p: Track, q: Track): string {
    const turn = Math.abs(wrapAngle(p.h - q.h)), on = Math.abs((q.x - p.x) * forwardX(p.h) + (q.z - p.z) * forwardZ(p.h)), how = turn > 2.4 ? 'head on' : turn > 0.6 ? 'crossing' : on > (p.hl + q.hl) * 0.6 ? 'nose to tail' : 'side by side';
    return `${how}, ${mph(p.speed)} and ${mph(q.speed)}, heights ${p.y.toFixed(1)} and ${q.y.toFixed(1)}${Math.min(this.tick - p.from, this.tick - q.from) < 3 ? ', one had just appeared' : ''}`;
  }

  /** Vehicles touching the player's cab, and whose fault it was. */
  private contacts(): void {
    const c = this.w.cab, { T, tick } = this;
    for (const t of T) {
      const dx = c.x - t.x, dz = c.z - t.z, d2 = dx * dx + dz * dz; if (d2 > 2500 || Math.abs(c.y - t.y) > DECK) { t.warned = 0; continue; }
      const s = Math.sin(t.h), k = Math.cos(t.h), u = dx * s - dz * k, side = Math.abs(dx * k + dz * s), rs = Math.abs(Math.sin(c.heading - t.h)), rc = Math.abs(Math.cos(c.heading - t.h)), eu = CL * rc + CW * rs, ew = CL * rs + CW * rc;
      if (u + eu > t.hl && side < t.hw + ew + 0.1) { if (!t.warned) { t.warned = tick; t.warnedAt = t.speed; } t.lastWarn = tick; } else if (tick - t.lastWarn > 12) t.warned = 0;
      const hit = this.struck.has(t.id); if (!hit && d2 > (t.r + CR + 0.2) ** 2) continue; const g = boxGap(c.x, c.z, c.heading, CL, CW, t.x, t.z, t.h, t.hl, t.hw); if (g < 0.02) t.loose = Math.max(t.loose, tick + 180); if (!hit && g >= -TOUCH) continue;
      if (tick - t.touchAt > 30) this.blame(t); t.touchAt = tick; const deep = Math.max(0, -g);
      this.hit(t.touch, [t], t.closing, () => `${this.name(t)} and the cab came together at ${mph(t.closing)}, the cab doing ${mph(this.cabSpeed())}${deep > TOUCH ? `, ${deep.toFixed(2)} m deep` : ''}${t.warned && t.touch !== 'cab-into' ? `, in its way for ${((tick - t.warned) * DT).toFixed(1)} s, first seen at ${mph(t.warnedAt)}` : ''}`, { x: (t.x + c.x) / 2, y: t.y, z: (t.z + c.z) / 2 });
    }
  }
  /** How fast the cab was going a fifth of a second ago, before any bump. */
  private cabSpeed(): number { const { tick } = this; return hyp(this.w.cab.x - this.cabX[(tick + 4) & 15], this.w.cab.z - this.cabZ[(tick + 4) & 15]) / (12 * DT); }
  /** Whoever was closing the gap faster just before drove into the other. If it was them, did they have time to stop? */
  private blame(t: Track): void {
    const c = this.w.cab, { tick } = this; let best = -Infinity, nx = 0, nz = 0;
    for (const h of [c.heading, c.heading + Math.PI / 2, t.h, t.h + Math.PI / 2]) {
      const ax = forwardX(h), az = forwardZ(h), d = (t.x - c.x) * ax + (t.z - c.z) * az, half = (hh: number, l: number, w: number): number => l * Math.abs(Math.cos(hh - h)) + w * Math.abs(Math.sin(hh - h)), g = Math.abs(d) - half(c.heading, CL, CW) - half(t.h, t.hl, t.hw);
      if (g > best) { best = g; nx = d < 0 ? -ax : ax; nz = d < 0 ? -az : az; }
    }
    const cab = ((c.x - this.cabX[(tick + 4) & 15]) * nx + (c.z - this.cabZ[(tick + 4) & 15]) * nz) / (12 * DT); let v = 0; for (const p of t.past) if (Math.abs(p) > Math.abs(v)) v = p; const them = -(v * forwardX(t.h) * nx + v * forwardZ(t.h) * nz);
    const scrape = cab + them < 0.5; // too slow to tell: then it was whoever was on the move
    t.closing = Math.max(0, cab + them); t.touch = (scrape ? this.cabSpeed() > Math.abs(v) : cab >= them) ? 'cab-into' : t.warned && (tick - t.warned) * DT < 0.7 + t.warnedAt / 6 ? 'cut-up' : 'into-cab';
  }

  // -------------------------------------------------------------- people

  private people(): void {
    const { tick, W, T, X, Z, R, w } = this, c = w.cab, n = T.length; W.length = 0;
    for (const p of w.peds) {
      let k = this.walks.get(p.id); if (!k) { k = new Walk(p, tick); this.walks.set(p.id, k); if (tick > this.calm) this.popped('ped-in', k); }
      else {
        const d = hyp(p.x - k.x, p.z - k.z), told = Math.min(RUN, Math.max(p.speed, k.said)) * DT; k.v = p; k.seen = tick; k.x = p.x; k.y = p.y; k.z = p.z; k.said = p.speed; k.rest = d < 0.1 * DT ? k.rest + DT : 0;
        if (d > told + TOUCH) this.hit('step', [k], d - told, () => `${d.toFixed(2)} m in one tick while saying ${p.speed.toFixed(1)} m/s, ${p.anim}`);
      }
      W.push(k); if ((tick + p.id) % 12 === 0) this.footing(p, k); if ((tick + p.id) % 3) continue;
      for (let i = 0; i < n; i++) { const dx = X[i] - p.x, dz = Z[i] - p.z; if (dx * dx + dz * dz > R[i] * R[i]) continue; const t = T[i]; if (Math.abs(t.y - p.y) > DECK) continue; const deep = depthIn(p.x, p.z, t.x, t.z, t.h, t.hl, t.hw); if (deep > TOUCH) this.hit('in-vehicle', [k, t], deep, () => `${p.anim}, inside ${this.name(t)} doing ${mph(t.speed)}`); }
      const deep = Math.abs(c.y - p.y) > DECK ? -1 : depthIn(p.x, p.z, c.x, c.z, c.heading, CL, CW); if (deep > TOUCH) { const kk = k; this.hit('in-cab', [kk], deep, () => `${p.anim}, inside the cab doing ${mph(hyp(c.vx, c.vz))}`); }
    }
    for (const k of this.walks.values()) if (k.seen !== tick) { this.walks.delete(k.id); if (tick > this.calm) this.popped('ped-out', k); }
  }
  /** Five times a second: what they stand on, what they stand in, and how long they have stood there. */
  private footing(p: Ped, k: Walk): void {
    const { map } = this.w, s = map.ground(p.x, p.z, p.y, this.g), e = s.edge >= 0 ? map.graph.edges[s.edge] : null, { feet } = this; feet.total++; k.road = carriageway(s.surface) || s.surface === Surface.Crossing;
    if (carriageway(s.surface)) {
      const near = e ? [e.a, e.b].filter((n) => this.roads.junction(n)).map((n) => hyp(map.graph.nodes[n].x - p.x, map.graph.nodes[n].z - p.z)) : [];
      if (this.roads.crossingAt(p.x, p.z, 2.2)) feet.crossing++; else if (Math.min(...near) < 18) feet.corner++; else feet.road++;
      if (e && p.speed > 0.4) { const w = this.roads.locate(p.x, p.y, p.z, p.heading, this.f, 6), back = w ? null : this.roads.locate(p.x, p.y, p.z, p.heading + Math.PI, this.f, 6); if ((w ?? back)?.lane && Math.abs(Math.sin(this.f.h - p.heading)) < 0.5) feet.walking++; }
    } else if (s.surface === Surface.Crossing) feet.crossing++;
    for (const o of map.solidsNear(p.x, p.z, 0.02)) if (o.minY < p.y + 1.2 && o.maxY > p.y + 0.3 && inRing(o.ring, p.x, p.z)) { const deep = toRing(o.ring, p.x, p.z); if (deep > TOUCH) this.hit('in-wall', [k], deep, () => `${p.anim}, ${deep.toFixed(2)} m inside ${o.kind} ${o.id}`); }
    if (k.rest < 90) return; const c = this.roads.crossingAt(p.x, p.z, 3), kerb = c && Math.min(hyp(p.x - c.ax, p.z - c.az), hyp(p.x - c.bx, p.z - c.bz)) < 1.5, bus = (map.busStops ?? []).some((b) => hyp(b.x - p.x, b.z - p.z) < 8);
    // Outside a station or a pub people hang about for ages, and nobody minds.
    const about = map.places.some((q) => Math.min(hyp(q.x - p.x, q.z - p.z), hyp(q.stop.x - p.x, q.stop.z - p.z)) < 25), most = p.hailing || p.anim === 'hail' ? 180 : bus || (about && !kerb) ? 600 : kerb && !['talk', 'smoke', 'sit', 'dance'].includes(p.anim) ? 90 : p.anim === 'wait' ? 180 : Infinity;
    if (k.rest > most) this.hit('waits', [k], k.rest, () => `${p.anim} for ${k.rest.toFixed(0)} s ${p.hailing ? 'with an arm out' : bus ? 'at a bus stop' : kerb ? `at ${c!.kind} crossing ${c!.id}` : 'on the pavement'}`, k, this.tick - Math.round(k.rest / DT));
  }

  /** Something is here that was not a tick ago, or the other way round. Could the player see it happen? */
  private popped(what: 'pop-in' | 'pop-out' | 'ped-in' | 'ped-out', t: Track | Walk): void {
    const c = this.w.cab, { map } = this.w, ped = t instanceof Walk, dx = t.x - c.x, dz = t.z - c.z, d = hyp(dx, dz); if (d > (ped ? 90 : 200)) return;
    const eye = c.y + 1.7, ends = ped ? [0] : [0, t.hl * 0.9, -t.hl * 0.9], h = ped ? 0 : t.h; if (!ends.some((l) => inSight(map, c.x, eye, c.z, t.x + forwardX(h) * l, t.y + (ped ? 1.5 : 1.2), t.z + forwardZ(h) * l))) { this.unseen[ped ? 'people' : 'vehicles']++; return; }
    if (ped) {
      if (toBox(t.x, t.z, c.x, c.z, c.heading, CL, CW) < 1.8 || this.T.some((v) => (v.kind === 'bus' || v.kind === 'cab') && v.speed < 0.5 && toBox(t.x, t.z, v.x, v.z, v.h, v.hl, v.hw) < 1.8)) { this.boarded++; return; }
      const far = t.v.anim === 'enter' || t.v.anim === 'exit' ? 3 : 1; // plainly going through a door, or so close to a wall that it might be one
      if (map.solidsNear(t.x, t.z, far).some((s) => s.kind === 'building' && (inRing(s.ring, t.x, t.z) || toRing(s.ring, t.x, t.z) < far))) { this.doors++; return; }
    }
    const near = ped ? 'person' : 'vehicle', turn = wrapAngle(headingOf(dx, dz) - c.heading), deg = Math.round((Math.abs(turn) * 180) / Math.PI); this.nearest[near] = Math.min(this.nearest[near], d);
    const f = this.add(what, [t], d, `${d.toFixed(0)} m from the cab, ${deg < 12 ? 'straight ahead' : `${deg} degrees to the ${turn < 0 ? 'left' : 'right'}${deg > 100 ? ', behind it' : ''}`}${ped ? `, ${t.v.anim}` : `, ${mph(t.said)}`}`); f.score = (deg < 60 ? 1 : deg < 100 ? 0.6 : 0.3) * 35 * (1 - d / (ped ? 90 : 200));
  }

  // -------------------------------------------------------------- how many

  private count5(): void {
    const { w, demand } = this, c = w.cab, g = w.map.graph, kinds: Record<string, number> = {}; let parked = 0; for (const t of this.T) if (t.parked) parked++; else kinds[t.kind] = (kinds[t.kind] ?? 0) + 1;
    const near = g.nearestEdge(c.x, c.z, { hintY: c.y }), area = (near && demand ? (this.areas ??= demand.areasOf(w.map))(g.edges[near.edge]) : null) ?? 'west-end', road = demand?.roadDemand(w.clock, w.weather, area), foot = demand?.footDemand(w.clock, w.weather, area);
    // Pavement within 80 m, both sides, against the people walking on it.
    let metres = 0; const R = 80; for (const e of g.edges) { const p = e.pts; if (Math.abs(p[0] - c.x) > R + e.length || Math.abs(p[2] - c.z) > R + e.length) continue; for (let i = 3; i < p.length; i += 3) if (hyp((p[i] + p[i - 3]) / 2 - c.x, (p[i + 2] + p[i - 1]) / 2 - c.z) < R) metres += 2 * hyp(p[i] - p[i - 3], p[i + 2] - p[i - 1]); }
    const on = this.W.filter((p) => p.v.speed > 0.3 && !p.road && hyp(p.x - c.x, p.z - c.z) < R).length, sum = road ? Object.values(road.mix).reduce((a, b) => a + b, 0) : 1, want = (road?.count ?? 0) * w.density.traffic;
    this.census.push({ at: this.tick * DT, vehicles: this.T.length - parked, parked, people: this.W.length, walkers: metres ? (100 * on) / metres : 0, kinds, want, wantKinds: Object.fromEntries(Object.entries(road?.mix ?? {}).map(([k, v]) => [k, (v / sum) * want])), wantWalkers: (foot?.walkers ?? 0) * w.density.people });
  }

  /** Closes everything that is still going on, and puts the worst first. */
  finish(): Fault[] {
    for (const t of this.tracks.values()) this.close(t); for (const a of this.arms.values()) if (a.queue) this.shut(a, this.tick);
    for (const f of this.faults) {
      const [, , base, per, most] = WHAT[f.what], long = f.what === 'overlap' ? Math.min(10, f.lasted) : 0;
      f.score = Math.round((base + (f.score || Math.min(most, f.size * per)) + long) * 10) / 10; f.replay = this.replay(f.at + (SLOW.has(f.what) ? Math.min(f.lasted, 22) : 0), f.x, f.z);
    }
    return this.faults.sort((a, b) => b.score - a.score || a.tick - b.tick).map(({ last: _, ...f }) => ({ ...f, size: Math.round(f.size * 1000) / 1000, at: Math.round(f.at * 100) / 100, lasted: Math.round(f.lasted * 100) / 100, x: Math.round(f.x * 10) / 10, y: Math.round(f.y * 10) / 10, z: Math.round(f.z * 10) / 10 }));
  }
  get speeds(): { moving: number; all: number } { return { moving: this.moving / Math.max(1, this.movingN), all: this.all / Math.max(1, this.allN) }; }
}

// ------------------------------------------------------------------------------------------------ the cab

const HOLD: CabInput = { ...NO_INPUT, brake: 1, handbrake: true };
/** Drives the player's cab about: from place to place, keeping the rules. `rude` is the customer every other driver dreads. */
class Chauffeur {
  private x: number[] = []; private z: number[] = []; private s: number[] = []; private i = 0; /** Metres along the line. */ private at = 0; /** Metres right of it. */ private side = 0; private wantSide = 0;
  private lines: { at: number; link: LaneLink; jump: boolean }[] = []; private rest = 0; private idle = 0; private back = 0; private backSteer = 0; private wait = 0; private act: 'none' | 'cut' | 'kerb' | 'brake' | 'stop' = 'none'; private actFor = 0; private nextAct = 4; private pushy = false;
  /** Places reached, metres driven, times it had to back out of something. */ readonly log = { trips: 0, metres: 0, backed: 0 };
  private readonly fence: number[];
  constructor(private readonly w: SimWorld, private readonly rng: Rng, private readonly rude: boolean) { this.nextAct = rng.range(3, 7); this.fence = w.map.playable.flatMap((p) => [p.x, p.z]); }

  /** Picks somewhere to go and works out the line there. */
  private plan(): boolean {
    const { cab, map } = this.w, g = map.graph, here = g.nearestEdge(cab.x, cab.z, { hintY: cab.y, profile: 'cab' }); if (!here) return false;
    const local = map.places.filter((q) => hyp(q.stop.x - cab.x, q.stop.z - cab.z) < 1800), goals = local.length > 3 ? local : map.places; // round here, not the other side of town
    for (let tries = 0; tries < 12; tries++) {
      const p = this.rng.pick(goals).stop, r = g.route({ edge: here.edge, t: here.t }, { edge: p.edge, t: p.t }, 'cab', { heading: cab.heading }); if (!r || r.length < 80) continue;
      if (tries < 9 && r.pts.length > 9 && Math.abs(wrapAngle(headingOf(r.pts[6] - r.pts[0], r.pts[8] - r.pts[2]) - cab.heading)) > 1.6) continue; // not one that begins by turning round
      if (tries < 11 && this.fence.length && r.pts.some((x, i) => i % 9 === 0 && !inRing(this.fence, x, r.pts[i + 2]))) continue; // nor one that leaves the map
      this.x = []; this.z = []; this.s = []; this.i = 0; this.at = 0; this.lines = []; this.wait = 0;
      for (let k = 0; k < r.pts.length; k += 3) { const n = this.x.length, d = n ? hyp(r.pts[k] - this.x[n - 1], r.pts[k + 2] - this.z[n - 1]) : 1; if (d < 0.05) continue; this.x.push(r.pts[k]); this.z.push(r.pts[k + 2]); this.s.push(n ? this.s[n - 1] + d : 0); }
      for (let k = 0, from = 0; k + 1 < r.steps.length; k++) {
        const a = r.steps[k], b = r.steps[k + 1]; let best = 3, at = 0, link: LaneLink | null = null;
        for (const id of g.edges[a.edge].lanes) if (g.lanes[id].dir === a.dir) for (const q of g.lanes[id].links) { const m = g.lanes[q.to]; if (q.signal < 0 || m.edge !== b.edge || m.dir !== b.dir) continue; for (let i = 0; i < this.x.length; i++) if (this.s[i] >= from) { const d = hyp(this.x[i] - q.pts[0], this.z[i] - q.pts[2]); if (d < best) { best = d; at = this.s[i]; link = q; } } }
        if (link) { this.lines.push({ at, link, jump: this.rude && this.rng.chance(0.8) }); from = at; }
      }
      return true;
    }
    return false;
  }
  /** Point on the line, shifted `side` metres to the right, with its heading. */
  private point(s: number, side: number): { x: number; z: number; h: number } {
    let i = this.i; while (i < this.x.length - 2 && this.s[i + 1] < s) i++; const l = this.s[i + 1] - this.s[i], ux = (this.x[i + 1] - this.x[i]) / l, uz = (this.z[i + 1] - this.z[i]) / l, u = s - this.s[i]; return { x: this.x[i] + ux * u - uz * side, z: this.z[i] + uz * u + ux * side, h: Math.atan2(ux, -uz) };
  }
  private light(k: LaneLink): SignalColour { let best: SignalColour = 'red'; for (const p of k.phases) { const c = this.w.signal(k.signal, p); if (ORDER[c] > ORDER[best]) best = c; } return best; }

  /** Fastest it may go for what is in front, and whether that is something standing in the road. `now` is how far right of the line it really is: it takes a few metres to move over. */
  private clear(v: number, now: number): { v: number; stuck: boolean } {
    const c = this.w.cab, look = 6 + v * 1.2 + (v * v) / 7, near = this.w.vehicles.filter((u) => Math.abs(u.y - c.y) < DECK && hyp(u.x - c.x, u.z - c.z) < look + 14 + Math.abs(u.speed) * 2), peds = this.w.peds.filter((p) => hyp(p.x - c.x, p.z - c.z) < look + 4 && carriageway(this.w.map.surface(p.x, p.z))); let top = Infinity, stuck = false;
    for (let d = 0; d <= look; d += 1) {
      const p = this.point(this.at + CL + d, now + (this.side - now) * clamp((d + 2) / 8, 0, 1)), t = d / Math.max(2, v);
      for (const u of near) {
        const turn = wrapAngle(u.heading - p.h), on = Math.cos(turn) * u.speed;
        if (toBox(p.x, p.z, u.x, u.z, u.heading, u.length / 2, u.width / 2) < CW + 0.25) { const go = Math.sqrt(Math.max(0, Math.max(0, on) ** 2 + 6 * (d - 2))); if (go < top) { top = go; stuck = Math.abs(u.speed) < 0.3; } }
        // Somebody crossing: will they be there when we are?
        else if (Math.abs(turn) > 0.5 && u.speed > 1 && t < 3 && this.wait < 6 && toBox(p.x, p.z, u.x + forwardX(u.heading) * u.speed * t, u.z + forwardZ(u.heading) * u.speed * t, u.heading, u.length / 2 + 1, u.width / 2) < CW + 0.3) top = Math.min(top, Math.sqrt(6 * Math.max(0, d - 4)));
      }
      for (const q of peds) if (hyp(q.x + forwardX(q.heading) * q.speed * Math.min(t, 1.5) - p.x, q.z + forwardZ(q.heading) * q.speed * Math.min(t, 1.5) - p.z) < CW + 0.8 || hyp(q.x - p.x, q.z - p.z) < CW + 0.8) top = Math.min(top, Math.sqrt(6 * Math.max(0, d - 2.5)));
    }
    return { v: top, stuck };
  }

  step(): CabInput {
    const { cab: c, map } = this.w, v = c.speed; this.log.metres += Math.abs(v) * DT;
    if (this.back > 0) { this.back -= DT; if (this.back <= 0 && !this.wantSide) this.x = []; return { ...NO_INPUT, reverse: true, throttle: v > -3 ? 0.6 : 0, steer: this.backSteer }; }
    if (this.rest > 0) { this.rest -= DT; return HOLD; }
    if (!this.x.length && !this.plan()) { this.rest = 5; return HOLD; }
    // Where are we along the line?
    let best = Infinity; for (let i = Math.max(0, this.i - 2); i < Math.min(this.x.length - 1, this.i + 8); i++) { const l = this.s[i + 1] - this.s[i], u = clamp(((c.x - this.x[i]) * (this.x[i + 1] - this.x[i]) + (c.z - this.z[i]) * (this.z[i + 1] - this.z[i])) / l, 0, l), d = hyp(c.x - this.x[i] - ((this.x[i + 1] - this.x[i]) * u) / l, c.z - this.z[i] - ((this.z[i + 1] - this.z[i]) * u) / l); if (d < best) { best = d; this.at = this.s[i] + u; this.i = i; } }
    const left = this.s[this.s.length - 1] - this.at; if (best > 14) { this.x = []; this.rest = 1.5; return { ...NO_INPUT, brake: 0.5 }; } // lost: stop and think, not every tick
    if (left < 1 || (left < 3 && v < 0.4)) { this.log.trips++; this.x = []; this.rest = this.rng.range(2, 6); return HOLD; }

    const limit = c.edge >= 0 ? map.graph.edges[c.edge].limitMph * MPH : 7; let want = this.rude ? limit * 1.6 + 2 : limit * 0.95; const grip = this.rude ? 6 : 2.2, stop = this.rude ? 6 : 2.4;
    for (let d = 0; d < 45; d += 3) { const bend = Math.abs(wrapAngle(this.point(this.at + d + 5, 0).h - this.point(this.at + d, 0).h)) / 5; if (bend > 0.01) want = Math.min(want, Math.sqrt(grip / bend + 2 * stop * d)); }
    want = Math.min(want, Math.sqrt(2 * Math.min(stop, 2.4) * Math.max(0, left - 1.5) + 0.3)); let red = false;
    for (const l of this.lines) { const gap = l.at - this.at - CL; if (gap < -1 || gap > 70 || l.jump) continue; const col = this.light(l.link); if (col === 'green' || (col === 'amber' && (v * v) / 9 > gap)) continue; if (gap < 25) red = true; want = Math.min(want, Math.sqrt(2 * stop * Math.max(0, gap - 0.7))); }

    const here = this.point(this.at, 0), now = (c.x - here.x) * Math.cos(here.h) + (c.z - here.z) * Math.sin(here.h); if (this.rude) this.misbehave(limit); const front = this.clear(v, now), timid = !this.rude || (!this.pushy && front.v < 1);
    if (timid) want = Math.min(want, front.v); if (this.act === 'brake' || this.act === 'stop') want = 0;
    // Someone has stopped in the road for good: go round, if the other side is free.
    this.wait = v < 0.3 && !red ? this.wait + DT : 0; if (!this.rude) {
      if (this.wait > 5 && front.stuck && !this.wantSide) { const way = this.round(); if (way) { this.wantSide = way; this.wait = 0; if (Math.abs(way) > 1 && this.free(now, -9, -3)) { this.back = 1.3; this.backSteer = 0; return HOLD; } } } else if (this.wantSide && this.free(0, -8, 9)) this.wantSide = 0; if (this.wait > 60) { this.wait = 0; this.x = []; return HOLD; }
    }
    this.side += clamp(this.wantSide - this.side, -2.2 * DT, 2.2 * DT) * (this.rude ? 2.5 : 1);
    // Pushing against something that will not move: back out and think again.
    this.idle = want > 1 && Math.abs(v) < 0.3 ? this.idle + DT : 0; if (this.idle > 3) { this.idle = 0; this.back = this.rng.range(1.2, 2.6); this.backSteer = this.rng.range(-1, 1); this.log.backed++; this.wantSide = this.side = 0; }

    const ahead = clamp(2.8 + 0.5 * Math.abs(v), 3, 14), p = this.point(this.at + ahead, this.side), rx = c.x + forwardX(c.heading) * CAB.rear, rz = c.z + forwardZ(c.heading) * CAB.rear, dx = p.x - rx, dz = p.z - rz, off = wrapAngle(headingOf(dx, dz) - c.heading);
    const round = Math.abs(off) > 1.1, bend = (2 * Math.sin(off)) / Math.max(2, hyp(dx, dz)), tight = round || (Math.abs(Math.atan(CAB.wheelbase * bend)) > steerLock(v) && Math.abs(v) < 5); if (tight) want = Math.min(want, round ? 2.6 : 3.5);
    return { ...NO_INPUT, steer: round ? Math.sign(off) : tight ? clamp(Math.atan(CAB.wheelbase * bend) / SAVOY_LOCK, -1, 1) : steerFor(bend, Math.abs(v)), savoy: tight, throttle: v < want - 0.15 ? clamp((want - v) * 0.4, 0.12, 1) : 0, brake: want < 0.15 && v < 0.6 ? 1 : v > want + 0.3 ? clamp((v - want) * 0.3, 0.05, 1) : 0 };
  }
  /** Is there nobody on the strip `side` metres to the right of our line, from so far behind to so far ahead? */
  private free(side: number, from: number, to: number): boolean { const c = this.w.cab; for (const u of this.w.vehicles) if (Math.abs(u.y - c.y) < DECK) for (let d = from; d < to; d += 2) { const p = this.point(this.at + d, side); if (toBox(p.x, p.z, u.x, u.z, u.heading, u.length / 2, u.width / 2) < CW + 0.2) return false; } return true; }
  /** The smallest step to one side that gets us past whatever stands in front, or 0. Over the middle of the road only if nobody is coming. */
  private round(): number {
    const road = (side: number): boolean => { for (let d = 0; d < 13; d += 2) for (const e of [-CW, CW]) { const p = this.point(this.at + d, side + e), s = this.w.map.surface(p.x, p.z); if (!carriageway(s) && s !== Surface.Crossing && s !== Surface.Setts) return false; } return true; };
    for (const side of [0.7, -0.7, 1.3, -1.3, 2, -2, 3]) if (this.free(side, -3, side > 1.5 ? 45 : 13) && road(side)) return side; return 0;
  }
  /** Every few seconds it does something nobody would forgive. */
  private misbehave(limit: number): void {
    if (this.actFor > 0) { if ((this.actFor -= DT) <= 0) { this.act = 'none'; this.wantSide = 0; this.pushy = this.rng.chance(0.6); } return; }
    if ((this.nextAct -= DT) > 0) return; this.nextAct = this.rng.range(3, 8); this.act = this.rng.pick(['cut', 'kerb', 'brake', 'cut', 'kerb', 'stop'] as const); const e = this.w.cab.edge, w = e >= 0 ? this.w.map.graph.edges[e].width : 8;
    this.actFor = this.act === 'brake' ? 1.2 : this.act === 'stop' ? this.rng.range(3, 9) : this.rng.range(1.5, 3.5); this.wantSide = this.act === 'cut' ? this.rng.range(2.5, Math.max(3, w * 0.55)) : this.act === 'kerb' ? -this.rng.range(2, 3.6) : 0; if (limit < 5) this.wantSide *= 0.4;
  }
}

/** Drives the cab in one of the soak's modes. The same world, mode and seed always give the same drive, so a viewer that uses this shows exactly what the soak saw. */
export function cabDriver(w: SimWorld, mode: CabMode, seed: number): { input(): CabInput; log: { trips: number; metres: number; backed: number } | null } {
  if (mode === 'parked' || mode === 'middle') return { input: () => HOLD, log: null };
  const man = new Chauffeur(w, createRng(seed).fork(`soak ${mode}`), mode === 'menace'); return { input: () => man.step(), log: man.log };
}

/** The lane the cab blocks in `middle` mode: at a given point the nearest one, near a place the busiest. */
const busyLane = (map: SimMap, x: number, z: number, exact: boolean): { x: number; z: number; heading: Heading } => {
  let best = -Infinity, out = { x, z, heading: 0 }; const f = newFix(), at: number[] = [];
  for (const l of map.graph.lanes) {
    const e = map.graph.edges[l.edge], m = Math.floor(l.pts.length / 6) * 3; if (l.length < 30 || hyp(l.pts[m] - x, l.pts[m + 2] - z) > 260 + l.length) continue; const w = new Way(l, null, l.edge, l.dir, 0, 0, l.pts); w.find(x, z, -1, f); if (f.off > (exact ? 12 : 160)) continue;
    const s = exact ? clamp(f.s, 8, w.len - 8) : w.len / 2, score = exact ? -f.off : RANK[e.cls] * 10 + (l.kind === 'all' ? 6 : 0) + Math.min(w.len, 120) / 20 - f.off / 40; if (score <= best) continue; best = score; at.length = 0; w.put(s, 0, at); w.put(s + 1, 0, at); out = { x: at[0], z: at[1], heading: headingOf(at[2] - at[0], at[3] - at[1]) };
  }
  return out;
};

// ------------------------------------------------------------------------------------------------ running it

/** The real systems, looked up when needed, so that the instrument still loads while somebody is half way through editing them. */
const OPTIONAL = import.meta.glob<Record<string, unknown>>(['../../src/sim/traffic/index.ts', '../../src/sim/people/index.ts', '../../src/sim/traffic/demand.ts']);
const load = async (file: string, notes: string[]): Promise<Record<string, unknown> | null> => {
  const get = OPTIONAL[`../../src/sim/${file}`]; if (!get) { notes.push(`${file} does not exist yet`); return null; } try { return await get(); } catch (e) { notes.push(`${file} does not load: ${String((e as Error).message ?? e).split('\n')[0].slice(0, 160)}`); return null; }
};

/** `heading` in radians is `degrees` turned round exactly the way the viewer does it, so that a replay starts from the same last bit. */
export interface Start { x: number; z: number; heading: Heading; degrees: number; name: string }
/** A world exactly as the soak runs it, so that a viewer can show what the soak saw: `world.step(drive())` once a tick. */
export interface Rig { world: SimWorld; drive: () => CabInput; start: Start; cab: CabMode; demand: Demand | null; notes: string[]; log: { trips: number; metres: number; backed: number } | null }
type Spy = { traffic(ms: number): void; people(ms: number): void; knock(id: number): void };

export async function setUp(o: SoakOptions, spy?: Spy): Promise<Rig> {
  const { map, seed = 1, cab = 'route' } = o, notes: string[] = [], at = o.at ?? (map.places.find((p) => p.kind === 'station') ?? map.places[0])?.id ?? { x: 0, z: 0 };
  const cents = (v: number): number => Math.round(v * 100) / 100, exact = (p: { x: number; z: number; heading: number }, name: string): Start => { const degrees = Math.round((((p.heading * 180) / Math.PI) % 360) * 10) / 10; return { x: cents(p.x), z: cents(p.z), heading: (degrees * Math.PI) / 180, degrees, name }; };
  let start: Start; if (typeof at === 'string') { const p = map.places.find((q) => q.id === at); if (!p) throw new Error(`No place called ${at}. There are: ${map.places.map((q) => q.id).slice(0, 60).join(', ')}`); start = exact(p.stop, p.name); }
  else start = exact({ x: at.x, z: at.z, heading: at.heading ?? busyLane(map, at.x, at.z, true).heading }, 'a point');
  if (cab === 'middle' && !(typeof at === 'object' && at.heading !== undefined)) start = exact(busyLane(map, start.x, start.z, typeof at === 'object'), start.name);
  const real = o.traffic ? null : await load('traffic/index.ts', notes), folk = o.people === undefined ? await load('people/index.ts', notes) : null, demand = (await load('traffic/demand.ts', notes)) as Demand | null;
  const traffic = o.traffic ?? (real?.createTraffic as ((h: SystemHost) => TrafficSystem) | undefined), people = o.people || (folk?.createPeople as ((h: SystemHost) => PeopleSystem) | undefined) || createQuietPeople;
  if (!traffic) notes.push('no traffic: the streets are empty'); if (folk && !folk.createPeople) notes.push('people/index.ts has no createPeople');
  /** Times a system by wrapping its `step` where it is, so it stays the same object to everyone else. */
  const timed = <S extends { step(dt: number, x: never): void }>(s: S, tell?: (ms: number) => void): S => { if (tell) { const step = s.step; s.step = ((dt: number, x: never) => { const t = performance.now(); step.call(s, dt, x); tell(performance.now() - t); }) as S['step']; } return s; };
  const world = createSimWorld({
    map, seed, cab: start, clock: o.clock, weather: o.weather, density: typeof o.density === 'number' ? { traffic: o.density, people: o.density } : o.density,
    traffic: traffic && ((h) => { const s = timed(traffic(h), spy?.traffic); if (spy) { const knock = s.knock; s.knock = (id, ...j) => { spy.knock(id); knock.call(s, id, ...j); }; } return s; }), people: (h) => timed(people(h), spy?.people),
  });
  const man = cabDriver(world, cab, seed); return { world, drive: o.drive ? () => o.drive!(world) : man.input, start, cab, demand, notes, log: man.log };
}

/** Where everything was, once a second: id, x, z, heading and speed for the cab, then every vehicle, then every person. */
export interface Snapshot { tick: number; hash: string; vehicles: number; data: Float64Array }
const snap = (w: SimWorld): Snapshot => {
  const data = new Float64Array(5 * (1 + w.vehicles.length + w.peds.length)); let i = 0; const put = (id: number, p: { x: number; z: number; heading: number; speed: number }): void => { data[i++] = id; data[i++] = p.x; data[i++] = p.z; data[i++] = p.heading; data[i++] = p.speed; };
  put(0, w.cab); for (const v of w.vehicles) put(v.id, v); for (const p of w.peds) put(p.id, p); const bits = new Uint32Array(data.buffer); let h = hashString(`${w.vehicles.length} ${w.peds.length}`); for (let k = 0; k < bits.length; k++) h = Math.imul(h ^ bits[k], 16777619); return { tick: w.tick, hash: (h >>> 0).toString(16).padStart(8, '0'), vehicles: w.vehicles.length, data };
};
/** Compares two runs second by second. Null when they are the same to the last bit; otherwise when they part, and who first. */
export const compareRuns = (a: Snapshot[], b: Snapshot[]): { tick: number; what: string } | null => {
  for (let k = 0; k < Math.max(a.length, b.length); k++) {
    const p = a[k], q = b[k]; if (p && q && p.hash === q.hash) continue; if (!p || !q) return { tick: (p ?? q).tick, what: 'one run is longer' }; const who: string[] = [], n = Math.min(p.data.length, q.data.length);
    if (p.vehicles !== q.vehicles || p.data.length !== q.data.length) who.push(`${p.vehicles} vehicles and ${p.data.length / 5 - 1 - p.vehicles} people against ${q.vehicles} and ${q.data.length / 5 - 1 - q.vehicles}`);
    for (let i = 0; i < n && who.length < 6; i += 5) if ([0, 1, 2, 3, 4].some((d) => p.data[i + d] !== q.data[i + d])) who.push(`${i === 0 ? 'the cab' : `${i / 5 <= p.vehicles ? 'vehicle' : 'person'} #${p.data[i]}${p.data[i] === q.data[i] ? '' : ` against #${q.data[i]}`}`} at ${p.data[i + 1].toFixed(2)},${p.data[i + 2].toFixed(2)}, ${hyp(p.data[i + 1] - q.data[i + 1], p.data[i + 2] - q.data[i + 2]).toExponential(1)} m apart`); return { tick: p.tick, what: who.join('; ') };
  }
  return null;
};

export interface SoakReport {
  run: { map: string; seed: number; minutes: number; ticks: number; start: Start; clock: { month: number; day: number; weekday: number; minutes: number }; weather: string; density: { traffic: number; people: number }; cab: CabMode; /** Wall clock, seconds. */ took: number; drove: { trips: number; metres: number; backed: number } | null };
  notes: string[]; /** Worst first, at most 400 of each. */ faults: Fault[]; /** All of them. */ count: Record<What, number>; byKind: Partial<Record<What, Record<string, number>>>;
  /** Red lights gone through with the blue lights on. */ blue: number; vehicleMinutes: Record<string, number>;
  still: { /** Longest spell of each vehicle, seconds. */ longest: Spread; over20: number; over60: number; over120: number; unexplained20: number; unexplained60: number; /** Vehicle-seconds. */ why: Record<Reason, number>; heldByCab: { vehicles: number; longest: number } };
  flow: { moving: number; all: number; /** Lanes with a light: vehicles over the line, seconds of green, and while a queue of three or more was clearing: vehicles a second of green, the same leaving out the share of time the front one was held up by something else, car units, and seconds until the first was over the line. `rolling` counts from the first to the last over the line. */ arms: { name: string; lane: number; x: number; z: number; over: number; green: number; perGreen: number; greens: number; queue: number; free: number; held: number; pcu: number; away: number }[]; queue: number; free: number; held: number; rolling: number; pcu: number; away: number; greens: number; junctions: { name: string; x: number; z: number; perMinute: number }[] };
  motion: { hardest: number; flips: number; quickFlips: number }; people: { seconds: number; crossing: number; corner: number; road: number; along: number };
  going: { nearestVehicle: number; nearestPerson: number; unseenVehicles: number; unseenPeople: number; atDoors: number; boarded: number }; census: Probe['census'];
  horns: { perMinute: number; why: Record<string, number> }; events: Record<string, number>;
  cost: { step: Spread; traffic: Spread; people: Spread; first: number; heap: number; garbage: number }; snapshots?: Snapshot[];
}

/** Runs a world and measures it. If the people fall over it says so and runs again without them; if anything else does, it says when. */
export async function runSoak(o: SoakOptions): Promise<SoakReport> {
  try { return await measure(o); } catch (e) {
    const { stack = String(e) } = e as Error, lines = stack.split('\n').map((l) => l.trim()); if (o.people !== undefined || !/\/sim\/people\//.test(stack)) throw e;
    const r = await measure({ ...o, people: false }); r.notes.unshift(`the people broke, so this is without them: ${lines[0]} ${(lines.find((l) => /\/sim\/people\//.test(l)) ?? '').replace(/^at |\(?\/.*\/src\/|\)$/g, '')}`); return r;
  }
}
async function measure(o: SoakOptions): Promise<SoakReport> {
  const began = performance.now(), { seed = 1, minutes = 2 } = o, ticks = Math.max(1, Math.round(minutes * 3600)), ms = { step: new Float32Array(ticks), traffic: new Float32Array(ticks), people: new Float32Array(ticks) }; let i = 0; const knocks: number[] = [];
  const rig = await setUp(o, { traffic: (t) => (ms.traffic[Math.min(i, ticks - 1)] += t), people: (t) => (ms.people[Math.min(i, ticks - 1)] += t), knock: (id) => knocks.push(id) }), { world: w, drive, start, cab } = rig;
  const k = { ...w.clock }, place = (v: number): string => String(Math.round(v * 10) / 10), pad = (n: number): string => String(Math.floor(n)).padStart(2, '0');
  // What the viewer takes for granted is left out: month 1, day 8, cloudy, density 1.
  const said = (flag: string, v: string | number, usual: string | number): string => (v === usual ? '' : ` --${flag} ${v}`);
  const command = `node dev/watch.mjs --map ${o.mapName ?? 'grid'} --seed ${seed} --at ${start.x},${start.z} --heading ${start.degrees} --cab ${cab === 'middle' ? 'parked' : cab} --time ${pad(k.minutes / 60)}:${pad(k.minutes % 60)}${said('month', k.month, 1)}${said('day', k.day, 8)}${said('weather', w.weather.preset, 'cloudy')}${said('density', w.density.traffic, 1)}${said('people', w.density.people, 1)} --standins 0`;
  const probe = new Probe(w, rig.demand, o.settle ?? 1, (at, x, z) => `${command} --run ${Math.max(0, Math.floor(at) - 2)} --seconds 8 --every 1 --close ${place(x)},${place(z)},12`, !!o.drive || cab === 'route' || cab === 'menace'), snapshots: Snapshot[] = [], horns: Record<string, number> = {}, events: Record<string, number> = {};
  const count = (key: string): void => { events[key] = (events[key] ?? 0) + 1; };
  w.on('horn', (e) => { horns[e.why] = (horns[e.why] ?? 0) + 1; }); w.on('collision', (e) => count(`cab hit a ${e.with}`)); w.on('pedScared', () => count('people scared')); w.on('nearMiss', (e) => count(`cab just missed a ${e.kind}`)); w.on('rescued', () => { count('cab put back on the road'); probe.moved(); });
  const [v8, vm] = await Promise.all([import('node:v8'), import('node:vm')]); let gc: (() => void) | null = null; try { v8.setFlagsFromString('--expose_gc'); gc = vm.runInNewContext('gc') as () => void; } catch { /* no exact heap then */ }
  const heap = (): number => v8.getHeapStatistics().used_heap_size, from = Math.min(1800, Math.floor(ticks / 4)); let live = 0, garbage = 0, sampled = 0; const long = ticks - from > 1800;
  for (; i < ticks; i++) {
    const input = drive(); if (i === from && long) { gc?.(); live = heap(); }
    const sample = i > 120 && i % 16 === 0, h0 = sample ? heap() : 0, t0 = performance.now(); try { w.step(input); } catch (e) { (e as Error).stack = `the world stopped at ${w.time.toFixed(2)} s, tick ${w.tick}: ${(e as Error).stack}`; throw e; } ms.step[i] = performance.now() - t0; if (sample) { const d = heap() - h0; if (d >= 0) { garbage += d; sampled++; } }
    for (const id of knocks) probe.knocked(id); knocks.length = 0; probe.look(); if (o.snapshots && w.tick % 60 === 0) snapshots.push(snap(w));
  }
  const faults = probe.finish(); if (long) gc?.(); const grown = gc && long ? ((heap() - live) / 1048576 / (ticks - from)) * 3600 : NaN, { roads } = probe, nodes = w.map.graph.nodes, skip = Math.min(120, Math.floor(ticks / 2)), cost = (a: Float32Array): Spread => spread(a.subarray(skip));
  const arms = [...probe.arms.values()].filter((a) => a.over || a.lit).map((a) => {
    const l = a.way.lane!, n = a.way.n - 1, h = Math.atan2(a.way.x[n] - a.way.x[n - 1], a.way.z[n - 1] - a.way.z[n]), green = a.lit * DT;
    return { name: `${roads.street(a.way.edge)} ${compass(h)}bound lane ${l.index + 1}`, lane: l.id, x: a.way.x[n], z: a.way.z[n], over: a.over, green, perGreen: a.over / Math.max(1, green), greens: a.greens, queue: a.out / Math.max(0.1, a.secs), free: a.out / Math.max(0.1, a.secs - a.held), held: a.held / Math.max(0.1, a.secs), pcu: a.pcu / Math.max(0.1, a.secs - a.held), away: a.away / Math.max(1, a.greens) };
  }).sort((a, b) => b.greens - a.greens || b.over - a.over), sum = (f: (a: Arm) => number): number => [...probe.arms.values()].reduce((s, a) => s + f(a), 0), { feet, longest } = probe, share = (n: number): number => n / Math.max(1, feet.total);
  return {
    run: { map: o.mapName ?? 'grid', seed, minutes, ticks, start, clock: { month: k.month, day: k.day, weekday: k.weekday, minutes: k.minutes }, weather: w.weather.preset, density: { ...w.density }, cab, took: (performance.now() - began) / 1000, drove: rig.log && { ...rig.log } },
    notes: rig.notes, faults, count: probe.count, byKind: probe.byKind, blue: probe.blue, vehicleMinutes: probe.minutes,
    still: { longest: spread(longest), over20: longest.filter((s) => s > 20).length, over60: longest.filter((s) => s > 60).length, over120: longest.filter((s) => s > 120).length, unexplained20: probe.count.stuck, unexplained60: faults.filter((f) => f.what === 'stuck' && f.size > 60).length, why: probe.why, heldByCab: { vehicles: probe.cabHeld.size, longest: Math.max(0, ...probe.cabHeld.values()) } },
    flow: { ...probe.speeds, arms, queue: sum((a) => a.out) / Math.max(0.1, sum((a) => a.secs)), free: sum((a) => a.out) / Math.max(0.1, sum((a) => a.secs - a.held)), held: sum((a) => a.held) / Math.max(0.1, sum((a) => a.secs)), rolling: sum((a) => a.rolled) / Math.max(0.1, sum((a) => a.rollSecs)), pcu: sum((a) => a.pcu) / Math.max(0.1, sum((a) => a.secs - a.held)), away: sum((a) => a.away) / Math.max(1, sum((a) => a.greens)), greens: sum((a) => a.greens), junctions: [...probe.nodes].filter(([, n]) => n.over).map(([id, n]) => ({ name: roads.corner(id), x: nodes[id].x, z: nodes[id].z, perMinute: (n.over * 60) / Math.max(10, n.near) })).sort((a, b) => b.perMinute - a.perMinute) },
    motion: { hardest: probe.hardest, flips: probe.flips, quickFlips: probe.quickFlips }, people: { seconds: feet.total / 5, crossing: share(feet.crossing), corner: share(feet.corner), road: share(feet.road), along: share(feet.walking) },
    going: { nearestVehicle: probe.nearest.vehicle, nearestPerson: probe.nearest.person, unseenVehicles: probe.unseen.vehicles, unseenPeople: probe.unseen.people, atDoors: probe.doors, boarded: probe.boarded }, census: probe.census,
    horns: { perMinute: Object.values(horns).reduce((a, b) => a + b, 0) / minutes, why: horns }, events, cost: { step: cost(ms.step), traffic: cost(ms.traffic), people: cost(ms.people), first: ms.step[0], heap: grown, garbage: sampled ? (garbage / sampled / 1048576) * 3600 : 0 }, ...(o.snapshots ? { snapshots } : {}),
  };
}

// ------------------------------------------------------------------------------------------------ printing it

const fix = (v: number, d = 1): string => (Number.isFinite(v) ? v.toFixed(d) : '-'), clockOf = (m: number): string => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`, minute = (s: number): string => `${Math.floor(s / 60)}:${fix(s % 60).padStart(4, '0')}`;
const tally = (o: Record<string, number>, most = 5): string => Object.entries(o).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, most).map(([k, n]) => `${k} ${n}`).join(', '), mean = (a: number[]): number => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
/** Picks the worst for the listing, but no more than two of a kind until every kind has had its turn. */
export const worst = <T extends { what: What; score: number }>(faults: T[], n: number): T[] => {
  const seen: Partial<Record<What, number>> = {}, first: T[] = [], rest: T[] = []; for (const f of faults) { if (CAB_DID_IT.includes(f.what)) continue; (((seen[f.what] = (seen[f.what] ?? 0) + 1) <= 2 ? first : rest) as T[]).push(f); } return [...first, ...rest].slice(0, n).sort((a, b) => b.score - a.score);
};
const UNITS = Object.fromEntries(Object.entries(WHAT).map(([k, v]) => [k, v[1]])) as Record<What, string>;
export const describe = (f: Fault): string => {
  const who = f.kinds.map((k, i) => `${k} #${f.ids[i]}`).join(' and '), says = f.debug.map((d) => Object.entries(d).slice(0, 5).map(([k, v]) => `${k}=${v}`).join(' ')).filter(Boolean).join(' | ');
  const size = ['pop-in', 'pop-out', 'ped-in', 'ped-out'].includes(f.what) || (!f.size && f.what === 'no-entry') ? '' : ` ${fix(f.size, UNITS[f.what] === 's' ? 0 : 2)} ${UNITS[f.what]}`;
  return `${LABEL[f.what]}${size}${f.lasted > 0.1 && UNITS[f.what] !== 's' && size ? ` for ${fix(f.lasted)} s` : ''} at ${minute(f.at)}, ${f.place}, ${who}: ${f.note}${says ? `   [${says}]` : ''}`;
};

/** One screen: a line for each thing we measure, `!` in front where something is wrong, then the worst offenders with a command to look at each. */
export function formatReport(r: SoakReport, offenders = 10): string {
  const c = r.count, out: string[] = [], day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][r.run.clock.weekday], n = (...w: What[]): number => w.reduce((s, k) => s + c[k], 0), seen = r.census, last = seen.length ? seen : [{ at: 0, vehicles: 0, parked: 0, people: 0, walkers: 0, kinds: {}, want: 0, wantKinds: {}, wantWalkers: 0 }];
  const row = (name: string, text: string, bad = 0): void => { out.push(`${bad ? '!' : ' '} ${name.padEnd(11)}${text}`); }, by = (w: What): string => `${c[w]}${c[w] ? ` (${tally(r.byKind[w] ?? {}, 2)})` : ''}`, ms = (s: Spread): string => `${fix(s.mean, 2)} (${fix(s.p50, 2)}, ${fix(s.p95, 2)}, ${fix(s.p99, 1)}, ${fix(s.worst, 0)})`;
  const { still, flow, going, people } = r, stood = Math.max(0.1, Object.values(still.why).reduce((a, b) => a + b, 0)), kinds = [...new Set(last.flatMap((s) => [...Object.keys(s.kinds), ...Object.keys(s.wantKinds)]))], minutes = Math.max(0.1, Object.values(r.vehicleMinutes).reduce((a, b) => a + b, 0));
  out.push(`SOAK  ${r.run.map} map, seed ${r.run.seed}, ${r.run.start.name} (${r.run.start.x},${r.run.start.z}), ${day} ${clockOf(r.run.clock.minutes)} month ${r.run.clock.month}, ${r.run.weather}, density ${r.run.density.traffic}/${r.run.density.people}, cab ${r.run.cab}, ${fix(r.run.minutes)} min in ${fix(r.run.took)} s${r.run.drove ? `; the cab drove ${fix(r.run.drove.metres / 1000)} km, ${r.run.drove.trips} trips` : ''}`);
  for (const note of r.notes) out.push(`  note       ${note}`);
  row('overlaps', `vehicles ${by('overlap')}   with solid things ${by('solid')}   into the cab ${by('into-cab')}   (not their fault: no time to stop ${c['cut-up']}, hit by the cab ${c['cab-into']})`, n('overlap', 'solid', 'into-cab'));
  row('stuck', `no reason >20 s ${by('stuck')}, >60 s ${still.unexplained60}   gridlocks ${c.ring}   inside a junction >15 s ${by('boxed')}   held by the cab ${still.heldByCab.vehicles}, longest ${fix(still.heldByCab.longest, 0)} s`, n('stuck', 'ring', 'boxed'));
  row('  standing', `longest per vehicle: p50 ${fix(still.longest.p50, 0)} s, p90 ${fix(still.longest.p90, 0)}, p99 ${fix(still.longest.p99, 0)}, worst ${fix(still.longest.worst, 0)}   >20 s ${still.over20}, >60 s ${still.over60}, >120 s ${still.over120}   why: ${Object.entries(still.why).filter(([, s]) => s > 0.005 * stood).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, s]) => `${k} ${fix((100 * s) / stood, 0)}%`).join(', ') || '-'}`);
  row('flow', `moving ${fix(flow.moving / MPH)} mph, with stops ${fix(flow.all / MPH)}   ${flow.greens ? `queues clear at ${fix(flow.free, 2)} vehicles a second of green, ${fix(flow.pcu, 2)} car units (want 0.45 to 0.55), first away in ${fix(flow.away)} s; ${flow.greens} greens, held up for ${fix(100 * flow.held, 0)}%` : 'no queues at green'}`, flow.greens > 4 && (flow.free < 0.4 || flow.held > 0.3) ? 1 : 0);
  if (flow.junctions.length) row('  through', flow.junctions.slice(0, 3).map((j) => `${j.name} ${fix(j.perMinute)}/min`).join('   '));
  for (const a of flow.arms.slice(0, 3)) row('  arm', `${a.name.slice(0, 42).padEnd(43)}${String(a.over).padStart(3)} over in ${fix(a.green, 0).padStart(3)} s of green, ${fix(a.perGreen, 2)}/s   ${a.greens ? `with a queue ${fix(a.queue, 2)}/s, ${fix(a.free, 2)} when not held up, ${a.greens} greens` : 'no queue'}`);
  row('motion', `jumps ${by('jump')}   snaps ${by('snap')}   sideways ${by('sideways')}   backwards ${by('backwards')}   brakes >9.5 m/s2 ${by('brake')}, hardest ${fix(r.motion.hardest)}   jitter ${fix(r.motion.flips / minutes)} a vehicle-minute, ${fix(r.motion.quickFlips / minutes)} of them within 1 s`, n('jump', 'snap', 'sideways', 'backwards', 'brake'));
  row('rules', `red ${by('red')}   past the line ${c['over-line']}   before green ${c.early}   bus lane ${by('bus-lane')}   no entry ${by('no-entry')}   wrong side ${by('wrong-side')}   speeding ${by('speeding')}   pavement ${by('pavement')}`, n('red', 'bus-lane', 'no-entry', 'wrong-side', 'pavement'));
  row('people', `in walls ${c['in-wall']}   in vehicles ${c['in-vehicle']}   in the cab ${c['in-cab']}   jumps ${c.step}   waiting for ever ${c.waits}   time in the road: crossings ${fix(100 * people.crossing)}%, corners ${fix(100 * people.corner)}%, elsewhere ${fix(100 * people.road)}%, along it ${fix(100 * people.along)}%`, n('in-wall', 'in-vehicle', 'in-cab', 'step', 'waits'));
  row('in sight', `vehicles appeared ${c['pop-in']}, vanished ${c['pop-out']}, nearest ${fix(going.nearestVehicle, 0)} m   people appeared ${c['ped-in']}, vanished ${c['ped-out']}, nearest ${fix(going.nearestPerson, 0)} m   (at a wall ${going.atDoors}, boarding ${going.boarded}; unseen ${going.unseenVehicles} vehicles, ${going.unseenPeople} people)`, n('pop-in', 'pop-out', 'ped-in', 'ped-out'));
  row('numbers', `vehicles ${fix(mean(last.map((s) => s.vehicles)), 0)} of ${fix(mean(last.map((s) => s.want)), 0)} wanted${last.some((s) => s.parked) ? ` and ${fix(mean(last.map((s) => s.parked)), 0)} parked` : ''}   people ${fix(mean(last.map((s) => s.people)), 0)}, walking per 100 m of pavement ${fix(mean(last.map((s) => s.walkers)))} of ${fix(mean(last.map((s) => s.wantWalkers)))} wanted`);
  row('  kinds', kinds.map((k) => ({ k, is: mean(last.map((s) => s.kinds[k] ?? 0)), want: mean(last.map((s) => s.wantKinds[k] ?? 0)) })).filter((q) => q.is >= 0.5 || q.want >= 0.5).sort((a, b) => b.want - a.want).map((q) => `${q.k} ${fix(q.is, 0)}/${fix(q.want, 0)}`).join('  '));
  row('events', `horns ${fix(r.horns.perMinute)}/min${r.horns.perMinute ? ` (${tally(r.horns.why)})` : ''}   blue lights through red ${r.blue}${Object.keys(r.events).length ? `   ${tally(r.events, 4)}` : ''}`);
  row('cost', `ms a tick, mean (p50, p95, p99, worst): all ${ms(r.cost.step)}   traffic ${ms(r.cost.traffic)}   people ${ms(r.cost.people)}   first ${fix(r.cost.first, 0)}   memory +${fix(r.cost.heap, 1)} MB a minute, garbage ${fix(r.cost.garbage, 0)}`);
  const list = worst(r.faults, offenders), all = Object.values(c).reduce((a, b) => a + b, 0) - n(...CAB_DID_IT); out.push('', all ? `  WORST ${list.length} of ${all}` : '  NOTHING WRONG'); for (const f of list) out.push(`${fix(f.score, 0).padStart(5)}  ${describe(f).slice(0, 190)}`, `       ${f.replay}`);
  return out.join('\n');
}

/** Columns for `lineOf`. */
export const LINE_HEAD = 'place          time  dens cab     | overlap  cab | stuck  >60 ring  box | jump snap side brake | red  bus entry wrong speed | wall inveh step wait | veh pop ped pop | flow   mph  veh  ped |  ms    p95  worst';
/** A whole run on one line, for a table of many. */
export function lineOf(r: SoakReport): string {
  const c = r.count, p = (v: number | string, w: number): string => String(v).padStart(w), m = (f: (s: SoakReport['census'][0]) => number): string => fix(mean(r.census.map(f)), 0);
  return `${(typeof r.run.start.name === 'string' ? r.run.start.name : '').slice(0, 14).padEnd(14)} ${clockOf(r.run.clock.minutes)} ${p(r.run.density.traffic, 4)} ${r.run.cab.padEnd(7)} |${p(c.overlap, 8)}${p(c['into-cab'], 5)} |${p(c.stuck, 6)}${p(r.still.unexplained60, 5)}${p(c.ring, 5)}${p(c.boxed, 5)} |${p(c.jump, 5)}${p(c.snap, 5)}${p(c.sideways + c.backwards, 5)}${p(c.brake, 6)} |${p(c.red, 4)}${p(c['bus-lane'], 5)}${p(c['no-entry'], 6)}${p(c['wrong-side'], 6)}${p(c.speeding, 6)} |${p(c['in-wall'], 5)}${p(c['in-vehicle'] + c['in-cab'], 6)}${p(c.step, 5)}${p(c.waits, 5)} |${p(c['pop-in'] + c['pop-out'], 8)}${p(c['ped-in'] + c['ped-out'], 8)} |${p(r.flow.greens ? fix(r.flow.free, 2) : '-', 5)}${p(fix(r.flow.moving / MPH), 6)}${p(m((s) => s.vehicles), 5)}${p(m((s) => s.people), 5)} |${p(fix(r.cost.step.mean, 2), 5)}${p(fix(r.cost.step.p95, 1), 6)}${p(fix(r.cost.step.worst, 0), 6)}`;
}
