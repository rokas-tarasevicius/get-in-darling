import type { ParkedCar, Solid, SolidKind } from '../contracts';
import type { Entrance } from '../contracts/stations';
import type { Numbers } from './blt';
import type { SimHead } from './head';
import { barrierParts } from './barriers';
import { overRoad } from './clear';
import { felled, mendPosts } from './mends';
import { stationParts, STATIONS, strayRail } from './stations';

const KINDS: SolidKind[] = ['building', 'wall', 'railing', 'bollard', 'tree', 'post', 'parked'], BIN = 16;
/** What the bake makes of a bridge's parapet (`bridge()` in `tools/map/bake/structures.py`): half as wide in centimetres, metres from its foot to the deck and from the deck to its top. */
const PARAPET = { kind: 'wall' as SolidKind, half: 15, foot: .6, high: 1.22 };

/** Quickly whether any stair is anywhere near, for tens of thousands of railings: squares of 32 m round each. A railing asks up to 4 m to each side of its middle, 1.4 m further than the stair goes. */
function vicinity(wells: readonly Entrance[]): (x: number, z: number) => boolean {
  const near = new Set<number>(), cell = (v: number): number => Math.floor(v / 32), key = (i: number, k: number): number => i * 65536 + k;
  for (const e of wells) { const r = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]) + Math.max(.5, e.deep) + 4 * Math.abs(e.skew ?? 0) + 8; for (let i = cell(e.a[0] - r); i <= cell(e.a[0] + r); i++) for (let k = cell(e.a[1] - r); k <= cell(e.a[1] + r); k++) near.add(key(i, k)); }
  return (x, z) => near.has(key(cell(x), cell(z)));
}

/** Outlines that are made before those nobody has asked for lately are let go: a few streets have some thousands, the whole map has hundreds of thousands. */
export const MOST = 24000;
/** What is worked out once about all of them: the box round each, and a grid of squares from `i0`, `k0` on, `ni` by `nk` of them. For square c the outlines are `list` from `start[c]` to `start[c + 1]`. */
export interface SolidsMade { box: Float32Array; i0: number; k0: number; ni: number; nk: number; start: Uint32Array; list: Uint32Array }
/** Everything you can hit. Outlines of posts, trees, railings and parked cars are only made when something comes near them. */
export class Solids {
  readonly parked: ParkedCar[] = [];
  private readonly made: (Solid | undefined)[]; private readonly make: ((id: number) => Solid)[] = []; private readonly box: Float32Array; private readonly from: number[] = [];
  /** Which outlines reach into which square, square by square. */ private readonly grid: Pick<SolidsMade, 'i0' | 'k0' | 'ni' | 'nk' | 'start' | 'list'>; private readonly seen: Uint32Array; private stamp = 0; /** Which are made, the stamp when that was last looked through, and how many there may be until the next time. */ private live: number[] = []; private marked = 0; private full = MOST;

  constructor(f: Numbers<SimHead>, terrain: (x: number, z: number) => number, /** Is there something to walk or drive on here, at about this height? */ floor: (x: number, z: number, y: number) => boolean = () => false, /** Worked out before, by a worker. */ had?: SolidsMade) {
    const n = f.ints('solidn'), p = f.floats('solid'), sk = f.ints('solidk'), sy = f.floats('solidy'), at = new Uint32Array(n.length + 1); for (let i = 0; i < n.length; i++) at[i + 1] = at[i] + 2 * n[i];
    const wa = f.floats('wall'), wi = f.ints('walli'), wy = f.floats('wally'), po = f.floats('post'), pi = f.ints('posti'), py = f.floats('posty'), pk = f.floats('park'), qi = f.ints('parki'), nr = wa.length / 2, np = po.length / 2, nk = pk.length / 2, bars = barrierParts(), ways = stationParts(), total = n.length + nr + np + nk + bars.length + ways.length + mendPosts.length, box = (this.box = had?.box ?? new Float32Array(total * 4)); this.made = new Array(total); this.seen = new Uint32Array(total);
    for (let i = 0; i < nk; i++) this.parked.push({ x: pk[2 * i], z: pk[2 * i + 1], heading: qi[4 * i] / 500, van: qi[4 * i + 1] === 1, variant: qi[4 * i + 2], length: qi[4 * i + 3] / 10 });
    const solid = (id: number, kind: SolidKind, ring: Float32Array, minY: number, maxY: number): Solid => ({ id, kind, ring, minY, maxY, minX: box[4 * id], minZ: box[4 * id + 1], maxX: box[4 * id + 2], maxZ: box[4 * id + 3] });
    /** Rectangle around a point: half length along the heading, half width across it. Counter-clockwise from above. */
    const rect = (x: number, z: number, h: number, l: number, w: number): Float32Array => { const fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h); return Float32Array.of(x + fx * l + rx * w, z + fz * l + rz * w, x + fx * l - rx * w, z + fz * l - rz * w, x - fx * l - rx * w, z - fz * l - rz * w, x - fx * l + rx * w, z - fz * l + rz * w); };
    const extent = (id: number, r: ArrayLike<number>, a: number, b: number): void => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (let i = a; i < b; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); } box[4 * id] = x0; box[4 * id + 1] = z0; box[4 * id + 2] = x1; box[4 * id + 3] = z1; };
    const group = (count: number, ringOf: (i: number) => Float32Array | null, make: (i: number, id: number) => Solid): void => { const base = this.from.length ? this.from[this.from.length - 1] : 0; if (!had) for (let i = 0; i < count; i++) { const r = ringOf(i); if (r) extent(base + i, r, 0, r.length); } this.from.push(base + count); this.make.push((id) => make(id - base, id)); };
    group(n.length, (i) => p.subarray(at[i], at[i + 1]), (i, id) => solid(id, KINDS[sk[i]], p.subarray(at[i], at[i + 1]), sy[2 * i], sy[2 * i + 1]));
    const wall = (i: number): Float32Array => rect(wa[2 * i], wa[2 * i + 1], wi[4 * i + 3] / 500, wi[4 * i + 1] / 100, wi[4 * i + 2] / 100);
    group(nr, wall, (i, id) => solid(id, KINDS[wi[4 * i]], wall(i), wy[2 * i], wy[2 * i + 1]));
    // At its ends the bake runs the parapet of a bridge round traffic islands and across the pavement that goes on beyond it. A parapet stands over a drop: with the
    // street at the same height on both sides nobody built one. The view leaves these out too (`overDrop` in `src/view/city/walls/bridges.ts`).
    const gone = new Set<number>(); if (!had) for (let i = 0; i < nr; i++) { if (KINDS[wi[4 * i]] !== PARAPET.kind || Math.abs(wi[4 * i + 2] - PARAPET.half) > .5) continue; const y = wy[2 * i] + PARAPET.foot; const over = wy[2 * i + 1] - y - PARAPET.high; if (over < -.02 || over > .8) continue; const h = wi[4 * i + 3] / 500, nx = Math.cos(h), nz = Math.sin(h), x = wa[2 * i], z = wa[2 * i + 1]; if ([-2.6, -1.3, 1.3, 2.6].every((d) => floor(x + nx * d, z + nz * d, y))) gone.add(n.length + i); }
    if (!had) for (let i = 0; i < nr; i++) if (overRoad(wa[2 * i], wy[2 * i], wa[2 * i + 1])) gone.add(n.length + i);
    const post = (i: number): Float32Array => { const r = pi[3 * i + 1] / 100, o = new Float32Array(12); for (let k = 0; k < 6; k++) { o[2 * k] = po[2 * i] + r * Math.cos((k * Math.PI) / 3); o[2 * k + 1] = po[2 * i + 1] - r * Math.sin((k * Math.PI) / 3); } return o; };
    group(np, post, (i, id) => solid(id, KINDS[pi[3 * i]], post(i), py[i] - 0.5, py[i] + pi[3 * i + 2] / 10));
    const car = (i: number): Float32Array => { const c = this.parked[i]; return rect(c.x, c.z, c.heading, c.length / 2, c.van ? 0.98 : 0.9); };
    group(nk, car, (i, id) => { const c = this.parked[i], y = terrain(c.x, c.z); return solid(id, 'parked', car(i), y, y + (c.van ? 2.3 : 1.5)); });
    const bar = (i: number): Float32Array => { const b = bars[i]; return rect(b.x, b.z, b.heading, b.l, b.w); };
    group(bars.length, bar, (i, id) => solid(id, 'railing', bar(i), bars[i].minY, bars[i].maxY));
    // Stairs down to the trains, lifts and pavilions, as they are drawn (`src/view/city/stations`).
    const way = (i: number): Float32Array => { const q = ways[i]; return rect(q.x, q.z, q.heading, q.l, q.w); };
    group(ways.length, way, (i, id) => { const q = ways[i], y = terrain(q.x, q.z); return solid(id, q.kind, way(i), y - .4, y + q.high); });
    const stem = (i: number): Float32Array => { const { x, z, r } = mendPosts[i]!, o = new Float32Array(12); for (let k = 0; k < 6; k++) { o[2 * k] = x + r * Math.cos((k * Math.PI) / 3); o[2 * k + 1] = z - r * Math.sin((k * Math.PI) / 3); } return o; };
    group(mendPosts.length, stem, (i, id) => solid(id, mendPosts[i]!.kind, stem(i), mendPosts[i]!.y - .5, mendPosts[i]!.y + mendPosts[i]!.high));
    if (had) { this.grid = had; return; }
    for (let i = 0; i < np; i++) if (KINDS[pi[3 * i]] === 'tree' && felled(po[2 * i], po[2 * i + 1])) gone.add(n.length + nr + i);
    // The map has railings round many stairs, some of them across the way in. The stairs bring their own.
    const wells = STATIONS.entrances.filter((e) => e.kind !== 'none' && e.kind !== 'front'), nearWell = vicinity(wells); for (let i = 0; i < nr; i++) if (KINDS[wi[4 * i]] === 'railing' && nearWell(wa[2 * i], wa[2 * i + 1]) && strayRail(wells, wa[2 * i], wa[2 * i + 1], wi[4 * i + 3] / 500 - Math.PI / 2, wi[4 * i + 1] / 100)) gone.add(n.length + i);
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (let id = 0; id < total; id++) if (!gone.has(id)) { x0 = Math.min(x0, box[4 * id]!); z0 = Math.min(z0, box[4 * id + 1]!); x1 = Math.max(x1, box[4 * id + 2]!); z1 = Math.max(z1, box[4 * id + 3]!); }
    const i0 = Math.floor(x0 / BIN), k0 = Math.floor(z0 / BIN), ni = total ? Math.floor(x1 / BIN) - i0 + 1 : 0, nw = total ? Math.floor(z1 / BIN) - k0 + 1 : 0, start = new Uint32Array(ni * nw + 1);
    // Counted first and filled second.
    const each = (put: (c: number, id: number) => void): void => { for (let id = 0; id < total; id++) if (!gone.has(id)) for (let i = Math.floor(box[4 * id]! / BIN), i1 = Math.floor(box[4 * id + 2]! / BIN), ka = Math.floor(box[4 * id + 1]! / BIN), k1 = Math.floor(box[4 * id + 3]! / BIN); i <= i1; i++) for (let k = ka; k <= k1; k++) put((i - i0) * nw + k - k0, id); };
    each((c) => { start[c + 1]!++; }); for (let c = 0; c < ni * nw; c++) start[c + 1]! += start[c]!; const next = start.slice(), list = new Uint32Array(start[ni * nw]!); each((c, id) => { list[next[c]!++] = id; }); this.grid = { i0, k0, ni, nk: nw, start, list };
  }

  /** Everything that took time. */ get measured(): SolidsMade { const { i0, k0, ni, nk, start, list } = this.grid; return { box: this.box, i0, k0, ni, nk, start, list }; }
  get count(): number { return this.made.length; }
  /** Outlines in memory now. */ get kept(): number { return this.live.length; }
  get(id: number): Solid { const had = this.made[id]; if (had) return had; let g = 0; while (id >= this.from[g]) g++; this.live.push(id); return (this.made[id] = this.make[g](id)); }
  /** Lets go of everything nobody came near since the last time. It is made again, the same, if somebody comes back. */
  private tidy(): void { const { seen, made, marked } = this; this.live = this.live.filter((id) => { if (seen[id]! > marked) return true; made[id] = undefined; return false; }); this.marked = this.stamp; this.full = this.live.length + MOST; }

  near(x: number, z: number, r: number): Solid[] {
    if (this.live.length > this.full) this.tidy();
    const out: Solid[] = [], b = this.box, s = ++this.stamp, { i0, k0, ni, nk, start, list } = this.grid;
    for (let i = Math.max(0, Math.floor((x - r) / BIN) - i0), i1 = Math.min(ni - 1, Math.floor((x + r) / BIN) - i0); i <= i1; i++) for (let k = Math.max(0, Math.floor((z - r) / BIN) - k0), k1 = Math.min(nk - 1, Math.floor((z + r) / BIN) - k0); k <= k1; k++) {
      for (let c = i * nk + k, a = start[c]!, e = start[c + 1]!; a < e; a++) { const id = list[a]!; if (this.seen[id] === s) continue; this.seen[id] = s; const q = 4 * id, dx = x < b[q] ? b[q] - x : x > b[q + 2] ? x - b[q + 2] : 0, dz = z < b[q + 1] ? b[q + 1] - z : z > b[q + 3] ? z - b[q + 3] : 0; if (dx * dx + dz * dz <= r * r) out.push(this.get(id)); }
    }
    return out;
  }
}
