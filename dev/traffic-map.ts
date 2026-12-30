import type { Crossing, Lane, LaneLink, P2, ParkedCar, RoadEdge, SignalColour, SimMap, SimWorld } from '../src/contracts';
import { Path, pathPoint } from '../src/sim/traffic/geom';
import { gridMap } from '../tests/fixtures/gridMap';

/** Whatever the map team exports. Empty until src/map exists; then the page picks it up by itself. */
const LOADERS = import.meta.glob(['/src/map/index.ts', '/src/map/load.ts', '/src/map/loader.ts']);

/** The one function to change if the real loader turns out to have another name or shape. */
async function realMap(): Promise<SimMap> {
  const tried: string[] = [];
  for (const [file, load] of Object.entries(LOADERS)) {
    const m = (await load()) as Record<string, unknown>;
    for (const name of ['loadSimMap', 'loadMap', 'createSimMap', 'createMap', 'default']) {
      if (typeof m[name] !== 'function') continue;
      tried.push(`${name} in ${file}`);
      const got = (await (m[name] as (from: unknown) => unknown)(typeof m.httpSource === 'function' ? (m.httpSource as (base: string) => unknown)('/map/') : '/map/sim.blt')) as (SimMap & { map?: SimMap; sim?: SimMap }) | undefined;
      const map = [got, got?.map, got?.sim].find((v) => v?.graph?.edges && typeof v.surface === 'function');
      if (map) return map;
    }
  }
  throw new Error(tried.length ? `no map came back from ${tried.join(', ')}` : 'src/map has no loader yet');
}

/** `grid` is the invented test map, `real` the West End. Without a name: the real one if it loads, else the test map. */
export async function openMap(name: string | null): Promise<{ map: SimMap; name: string; note: string }> {
  if (name !== 'grid' && (name === 'real' || Object.keys(LOADERS).length)) {
    try { return { map: await realMap(), name: 'real', note: '' }; } catch (e) { return { map: gridMap(), name: 'grid', note: `Real map: ${String((e as Error).message ?? e)}. Showing the test map.` }; }
  }
  return { map: gridMap(), name: 'grid', note: '' };
}

/** Finds things by place: buckets by bounding box. */
export class Cells<T> {
  private readonly at = new Map<number, T[]>();
  constructor(private readonly size = 64) {}
  private each(x0: number, z0: number, x1: number, z1: number, fn: (key: number) => void): void {
    const s = this.size; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) fn((i + 32768) * 65536 + j + 32768);
  }
  add(v: T, x0: number, z0: number, x1: number, z1: number): void { this.each(x0, z0, x1, z1, (k) => { const b = this.at.get(k); if (b) b.push(v); else this.at.set(k, [v]); }); }
  /** Everything whose box may touch this one, each once. */
  find(x0: number, z0: number, x1: number, z1: number): Set<T> { const out = new Set<T>(); this.each(x0, z0, x1, z1, (k) => { for (const v of this.at.get(k) ?? []) out.add(v); }); return out; }
}

/** A line moved `d` metres to the right of its direction of travel, as x,z pairs. */
export const beside = (p: ArrayLike<number>, d: number): number[] => {
  const n = Math.floor(p.length / 3), out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, dx = p[b] - p[a], dz = p[b + 2] - p[a + 2], l = Math.hypot(dx, dz) || 1;
    out.push(p[i * 3] - (dz / l) * d, p[i * 3 + 2] + (dx / l) * d);
  }
  return out;
};

/** The end of a lane: a line across it, `half` metres either side, and which way the traffic comes. */
export interface LaneEnd { lane: Lane; links: LaneLink[]; x: number; y: number; z: number; dx: number; dz: number; half: number }
/** What is painted on one road. */
export interface RoadPaint { lines: { pts: number[]; kind: 'centre' | 'lane' | 'bus' }[]; arrows: { x: number; z: number; h: number; turns: string[] }[]; giveWay: LaneEnd[] }
/** The part of a road that is up in the air: kerb to kerb and parapet to parapet, as x,z rings. */
export interface Deck { edge: RoadEdge; road: number[]; full: number[]; minX: number; minZ: number; maxX: number; maxZ: number }

/** How high something has to be above the bare ground to count as being on a bridge. */
export const UP = 1.6;

/** The road network, arranged for drawing. */
export class Plan {
  private readonly roads = new Cells<RoadEdge>(); private readonly ends = new Cells<LaneEnd>(); private readonly walks = new Cells<Crossing>(); private readonly air = new Cells<Deck>(); private readonly cars = new Cells<ParkedCar>();
  private readonly paints = new Map<number, RoadPaint>();

  constructor(readonly map: SimMap) {
    const g = map.graph;
    for (const e of g.edges) {
      const b = box(e.pts, e.width / 2 + 4); this.roads.add(e, ...b);
      if (e.bridge || e.layer > 0) for (const d of this.decks(e)) this.air.add(d, d.minX, d.minZ, d.maxX, d.maxZ);
    }
    for (const l of g.lanes) { const links = l.links.filter((k) => k.signal >= 0); if (links.length) { const q = this.end(l, links); this.ends.add(q, q.x - 4, q.z - 4, q.x + 4, q.z + 4); } }
    for (const c of map.crossings ?? []) this.walks.add(c, Math.min(c.ax, c.bx) - 3, Math.min(c.az, c.bz) - 3, Math.max(c.ax, c.bx) + 3, Math.max(c.az, c.bz) + 3);
    for (const p of map.parked ?? []) this.cars.add(p, p.x - 3, p.z - 3, p.x + 3, p.z + 3);
  }

  roadsIn(x0: number, z0: number, x1: number, z1: number): Set<RoadEdge> { return this.roads.find(x0, z0, x1, z1); }
  /** Lane ends with a light. */
  lightsIn(x0: number, z0: number, x1: number, z1: number): Set<LaneEnd> { return this.ends.find(x0, z0, x1, z1); }
  crossingsIn(x0: number, z0: number, x1: number, z1: number): Set<Crossing> { return this.walks.find(x0, z0, x1, z1); }
  parkedIn(x0: number, z0: number, x1: number, z1: number): Set<ParkedCar> { return this.cars.find(x0, z0, x1, z1); }
  decksIn(x0: number, z0: number, x1: number, z1: number): Set<Deck> { return this.air.find(x0, z0, x1, z1); }

  /** Half a lane, worked out the way the drivers do it. */
  half(e: RoadEdge): number { return Math.max(1, Math.min(2.2, e.width / Math.max(1, e.lanesFwd + e.lanesBack) / 2)); }
  private end(lane: Lane, links: LaneLink[]): LaneEnd {
    const p = lane.pts, n = p.length; let i = n - 6; while (i > 0 && Math.hypot(p[n - 3] - p[i], p[n - 1] - p[i + 2]) < 0.5) i -= 3;
    const dx = p[n - 3] - p[i], dz = p[n - 1] - p[i + 2], l = Math.hypot(dx, dz) || 1;
    return { lane, links, x: p[n - 3], y: p[n - 2], z: p[n - 1], dx: dx / l, dz: dz / l, half: this.half(this.map.graph.edges[lane.edge]) - 0.12 };
  }

  paint(e: RoadEdge): RoadPaint {
    let out = this.paints.get(e.id); if (out) return out;
    const lanes = this.map.graph.lanes, half = this.half(e), pt = pathPoint(); out = { lines: [], arrows: [], giveWay: [] };
    for (const id of e.lanes) {
      const l = lanes[id], n = l.dir === 1 ? e.lanesFwd : e.lanesBack, path = new Path(l.pts);
      if (l.index < n - 1) out.lines.push({ pts: beside(l.pts, half), kind: (l.kind === 'bus') !== (e.lanes.some((o) => lanes[o].dir === l.dir && lanes[o].index === l.index + 1 && lanes[o].kind === 'bus')) ? 'bus' : 'lane' });
      else if (l.dir === 1 && !e.oneway && e.lanesBack && e.width > 5) out.lines.push({ pts: beside(l.pts, half), kind: 'centre' });
      const add = (s: number, turns: string[]): void => { path.at(s, pt); out!.arrows.push({ x: pt.x, z: pt.z, h: pt.h, turns }); };
      for (let s = 8; s < path.len - 17; s += 26) add(s, []);
      if (path.len > 14) add(path.len - 6.5, [...new Set(l.links.map((k) => k.turn))]);
      if (l.links.length && l.links.every((k) => k.signal < 0) && l.links.some((k) => k.yieldTo.length)) out.giveWay.push(this.end(l, l.links));
    }
    this.paints.set(e.id, out);
    return out;
  }

  /** The stretches of a bridge that are clear of the ground, with the width found by feeling for the edge of the deck. */
  private decks(e: RoadEdge): Deck[] {
    const { map } = this, p = e.pts, n = p.length / 3, out: Deck[] = []; let run: { x: number; z: number; rx: number; rz: number; l: number; r: number }[] = [];
    const flush = (): void => {
      if (run.length > 1) {
        const ring = (l: (q: (typeof run)[0]) => number, r: (q: (typeof run)[0]) => number): number[] => [...run.flatMap((q) => [q.x - q.rx * l(q), q.z - q.rz * l(q)]), ...[...run].reverse().flatMap((q) => [q.x + q.rx * r(q), q.z + q.rz * r(q)])];
        const w = e.width / 2, full = ring((q) => q.l, (q) => q.r), [minX, minZ, maxX, maxZ] = box(full, 1, 2);
        out.push({ edge: e, road: ring(() => w, () => w), full, minX, minZ, maxX, maxZ });
      }
      run = [];
    };
    for (let i = 0; i < n; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; if (y - map.terrain(x, z) < UP) { flush(); continue; }
      const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, dx = p[b] - p[a], dz = p[b + 2] - p[a + 2], l = Math.hypot(dx, dz) || 1, rx = -dz / l, rz = dx / l;
      const feel = (side: number): number => { let d = e.width / 2; while (d < e.width / 2 + 8 && Math.abs(map.ground(x + rx * side * (d + 0.4), z + rz * side * (d + 0.4), y).y - y) < 0.7) d += 0.4; return Math.max(d, e.width / 2 + 0.4); };
      run.push({ x, z, rx, rz, l: feel(-1), r: feel(1) });
    }
    flush();
    return out;
  }
}

/** Bounding box of a line, grown by `by`. `step` is 3 for x,y,z triples and 2 for x,z pairs. */
export const box = (p: ArrayLike<number>, by = 0, step: 2 | 3 = 3): [number, number, number, number] => {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i + step - 1 < p.length; i += step) { const x = p[i], z = p[i + step - 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  return [x0 - by, z0 - by, x1 + by, z1 + by];
};

const BEST: Record<SignalColour, number> = { red: 0, 'red-amber': 1, amber: 2, green: 3 };
/** The light a driver sees who wants to take this link. */
export const lightFor = (w: SimWorld, k: LaneLink): SignalColour => {
  if (k.signal < 0 || !k.phases.length) return 'green';
  let best: SignalColour = 'red'; for (const p of k.phases) { const c = w.signal(k.signal, p); if (BEST[c] > BEST[best]) best = c; }
  return best;
};

/** The lane a cab would be in at this point, and which way it would face. Null when no road is near. */
export const laneAt = (map: SimMap, at: P2, maxDist = 14): { x: number; z: number; heading: number; lane: Lane } | null => {
  const near = map.graph.nearestEdge(at.x, at.z, { maxDist, profile: 'cab' }); if (!near) return null;
  const pt = pathPoint(); let best = Infinity, out: ReturnType<typeof laneAt> = null;
  for (const id of map.graph.edges[near.edge].lanes) {
    const lane = map.graph.lanes[id], p = new Path(lane.pts); p.at(p.project(at.x, at.z, p.len / 2, p.len, p.len), pt);
    const d = Math.hypot(pt.x - at.x, pt.z - at.z); if (d < best) { best = d; out = { x: pt.x, z: pt.z, heading: pt.h, lane }; }
  }
  return out;
};
