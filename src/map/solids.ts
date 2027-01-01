import type { ParkedCar, Solid, SolidKind } from '../contracts';
import type { Numbers } from './blt';
import { barrierParts } from './barriers';
import { mendPosts } from './mends';
import type { PieceGrid, Pieces } from './pieces';
import { stationParts } from './stations';

export const KINDS: SolidKind[] = ['building', 'wall', 'railing', 'bollard', 'tree', 'post', 'parked'];
const BIN = 16;

/** Rectangle around a point: half length along the heading, half width across it. Counter-clockwise from above. */
const rect = (x: number, z: number, h: number, l: number, w: number): Float32Array => { const fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h); return Float32Array.of(x + fx * l + rx * w, z + fz * l + rz * w, x + fx * l - rx * w, z + fz * l - rz * w, x - fx * l - rx * w, z - fz * l - rz * w, x - fx * l + rx * w, z - fz * l + rz * w); };
const round = (x: number, z: number, r: number): Float32Array => { const o = new Float32Array(12); for (let k = 0; k < 6; k++) { o[2 * k] = x + r * Math.cos((k * Math.PI) / 3); o[2 * k + 1] = z - r * Math.sin((k * Math.PI) / 3); } return o; };
const extent = (box: Float32Array, id: number, r: ArrayLike<number>): void => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); } box[4 * id] = x0; box[4 * id + 1] = z0; box[4 * id + 2] = x1; box[4 * id + 3] = z1; };

/** Outlines that are made before those nobody has asked for lately are let go: a few streets have some thousands, the whole map has hundreds of thousands. */
export const MOST = 24000;
/** How many houses, bits of wall, posts and parked cars the whole map has. They are numbered in this order, and what the program itself puts in the street comes after them. */
export type SolidCounts = readonly [houses: number, walls: number, posts: number, parked: number];
/** Everything one can hit in one square. Things on the border are in both, under the same number. */
export interface SolidsMade {
  /** The number of each over the whole map, in order, and where in this list walls, posts and parked cars begin. */ ids: Int32Array; from: readonly [walls: number, posts: number, parked: number];
  /** The box round each. */ box: Float32Array; /** Squares of 16 m, from west to east and in each from north to south: the things in square c are `list` from `start[c]` to `start[c + 1]`. */ start: Uint32Array; list: Uint32Array;
  at: Uint32Array; solid: Float32Array; solidk: Int32Array; solidy: Float32Array; wall: Float32Array; walli: Int32Array; wally: Float32Array; post: Float32Array; posti: Int32Array; posty: Float32Array; park: Float32Array; parki: Int32Array;
}
/** Their outline, by their place in the list. */
export function outline(m: Omit<SolidsMade, 'box' | 'start' | 'list'>, q: number): Float32Array {
  const [a, b, c] = m.from; if (q < a) return m.solid.subarray(m.at[q], m.at[q + 1]);
  if (q < b) { const i = q - a; return rect(m.wall[2 * i], m.wall[2 * i + 1], m.walli[4 * i + 3] / 500, m.walli[4 * i + 1] / 100, m.walli[4 * i + 2] / 100); }
  if (q < c) { const i = q - b; return round(m.post[2 * i], m.post[2 * i + 1], m.posti[3 * i + 1] / 100); }
  const p = parkedAt(m, q - c); return rect(p.x, p.z, p.heading, p.length / 2, p.van ? 0.98 : 0.9);
}
const parkedAt = ({ park: k, parki: v }: Pick<SolidsMade, 'park' | 'parki'>, i: number): ParkedCar => ({ x: k[2 * i], z: k[2 * i + 1], heading: v[4 * i] / 500, van: v[4 * i + 1] === 1, variant: v[4 * i + 2], length: v[4 * i + 3] / 10 });
/** What a file has of them, `gap` being the numbers from one to the next. */
export function readSolids(f: Numbers, [n, nr, np]: SolidCounts): Omit<SolidsMade, 'box' | 'start' | 'list'> {
  const h = f.ints('solidi'), w = f.ints('wallid'), p = f.ints('postid'), k = f.ints('parkid'), ids = new Int32Array(h.length + w.length + p.length + k.length); ids.set(h); w.forEach((v, i) => { ids[h.length + i] = v + n; }); p.forEach((v, i) => { ids[h.length + w.length + i] = v + n + nr; }); k.forEach((v, i) => { ids[h.length + w.length + p.length + i] = v + n + nr + np; });
  const c = f.ints('solidn'), at = new Uint32Array(c.length + 1); for (let i = 0; i < c.length; i++) at[i + 1] = at[i] + 2 * c[i];
  return { ids, from: [h.length, h.length + w.length, h.length + w.length + p.length], at, solid: f.floats('solid'), solidk: f.ints('solidk'), solidy: f.floats('solidy'), wall: f.floats('wall'), walli: f.ints('walli'), wally: f.floats('wally'), post: f.floats('post'), posti: f.ints('posti'), posty: f.floats('posty'), park: f.floats('park'), parki: f.ints('parki') };
}
/** Works out once which thing reaches into which square. */
export function measureSolids(f: Numbers, k: number, [px, pz, ni, , size]: PieceGrid, counts: SolidCounts): SolidsMade {
  const m = readSolids(f, counts), total = m.ids.length, box = new Float32Array(total * 4), nb = size / BIN, i0 = (px + (k % ni) * size) / BIN, k0 = (pz + Math.floor(k / ni) * size) / BIN, start = new Uint32Array(nb * nb + 1); for (let q = 0; q < total; q++) extent(box, q, outline(m, q));
  // Counted first and filled second.
  const each = (put: (c: number, q: number) => void): void => { for (let q = 0; q < total; q++) for (let i = Math.max(0, Math.floor(box[4 * q] / BIN) - i0), i1 = Math.min(nb - 1, Math.floor(box[4 * q + 2] / BIN) - i0), ka = Math.max(0, Math.floor(box[4 * q + 1] / BIN) - k0), kb = Math.min(nb - 1, Math.floor(box[4 * q + 3] / BIN) - k0); i <= i1; i++) for (let j = ka; j <= kb; j++) put(i * nb + j, q); };
  each((c) => { start[c + 1]++; }); for (let c = 0; c < nb * nb; c++) start[c + 1] += start[c]; const next = start.slice(), list = new Uint32Array(start[nb * nb]); each((c, q) => { list[next[c]++] = q; }); return { ...m, box, start, list };
}

/** What the program puts in the street by itself, all over town: barriers on the bridges, the ways down to the trains, and what reviewers found missing. */
interface Extra { ring: Float32Array; make(id: number): Solid }
/** Everything you can hit. Outlines of posts, trees, railings and parked cars are only made when something comes near them. */
export class Solids {
  private readonly made: (Solid | undefined)[]; private readonly extra: Extra[] = []; private readonly box: Float32Array; private readonly corner = new Map<number, number[]>(); private readonly base: number;
  private readonly seen: Uint32Array; private stamp = 0; /** Which are made, the stamp when that was last looked through, and how many there may be until the next time. */ private live: number[] = []; private marked = 0; private full = MOST;

  constructor(private readonly counts: SolidCounts, private readonly pieces: Pieces, private readonly terrain: (x: number, z: number) => number) {
    const base = (this.base = counts.reduce((a, b) => a + b, 0)), add = (ring: Float32Array, kind: SolidKind, y: () => [number, number]): void => { this.extra.push({ ring, make: (id) => { const [lo, hi] = y(); return this.solid(id, kind, ring, lo, hi, this.box, id - base); } }); };
    for (const b of barrierParts()) add(rect(b.x, b.z, b.heading, b.l, b.w), 'railing', () => [b.minY, b.maxY]);
    // Stairs down to the trains, lifts and pavilions, as they are drawn (`src/view/city/stations`).
    for (const q of stationParts()) add(rect(q.x, q.z, q.heading, q.l, q.w), q.kind, () => { const y = terrain(q.x, q.z); return [y - .4, y + q.high]; });
    for (const m of mendPosts) add(round(m.x, m.z, m.r), m.kind, () => [m.y - .5, m.y + m.high]);
    this.box = new Float32Array(this.extra.length * 4); this.extra.forEach(({ ring }, q) => { extent(this.box, q, ring); const b = this.box; for (let i = Math.floor(b[4 * q] / BIN); i <= Math.floor(b[4 * q + 2] / BIN); i++) for (let k = Math.floor(b[4 * q + 1] / BIN); k <= Math.floor(b[4 * q + 3] / BIN); k++) { const c = i * 65536 + k, l = this.corner.get(c); if (l) l.push(q); else this.corner.set(c, [q]); } });
    this.made = new Array(this.count); this.seen = new Uint32Array(this.count);
  }

  /** All the parked cars, in order. Only once the whole map is here. */
  get parked(): ParkedCar[] { const [n, nr, np, nk] = this.counts, out = new Array<ParkedCar>(nk); for (let k = 0; k < this.pieces.count; k++) { const m = this.pieces.get(k).solids, [, , c] = m.from; for (let q = c; q < m.ids.length; q++) out[m.ids[q] - n - nr - np] ??= parkedAt(m, q - c); } return out; }
  get count(): number { return this.base + this.extra.length; }
  /** Outlines in memory now. */ get kept(): number { return this.live.length; }
  private solid(id: number, kind: SolidKind, ring: Float32Array, minY: number, maxY: number, b: Float32Array, q: number): Solid { return { id, kind, ring, minY, maxY, minX: b[4 * q], minZ: b[4 * q + 1], maxX: b[4 * q + 2], maxZ: b[4 * q + 3] }; }
  private make(id: number, m: SolidsMade, q: number): Solid {
    const [a, b, c] = m.from, ring = outline(m, q), of = (kind: SolidKind, lo: number, hi: number): Solid => this.solid(id, kind, ring, lo, hi, m.box, q); if (q < a) return of(KINDS[m.solidk[q]], m.solidy[2 * q], m.solidy[2 * q + 1]);
    if (q < b) return of(KINDS[m.walli[4 * (q - a)]], m.wally[2 * (q - a)], m.wally[2 * (q - a) + 1]);
    if (q < c) { const i = q - b; return of(KINDS[m.posti[3 * i]], m.posty[i] - 0.5, m.posty[i] + m.posti[3 * i + 2] / 10); }
    const p = parkedAt(m, q - c), y = this.terrain(p.x, p.z); return of('parked', y, y + (p.van ? 2.3 : 1.5));
  }
  private keep(id: number, s: Solid): Solid { this.live.push(id); return (this.made[id] = s); }
  /** Lets go of everything nobody came near since the last time. It is made again, the same, if somebody comes back. */
  private tidy(): void { const { seen, made, marked } = this; this.live = this.live.filter((id) => { if (seen[id]! > marked) return true; made[id] = undefined; return false; }); this.marked = this.stamp; this.full = this.live.length + MOST; }

  near(x: number, z: number, r: number): Solid[] {
    if (this.live.length > this.full) this.tidy();
    const out: Solid[] = [], s = ++this.stamp, { made, seen, base } = this, [px, pz, ni, nk, size] = this.pieces.grid, nb = size / BIN, pi = px / BIN, pk = pz / BIN, k0 = Math.floor((z - r) / BIN), k1 = Math.floor((z + r) / BIN);
    const touches = (b: Float32Array, q: number): boolean => { const dx = x < b[q] ? b[q] - x : x > b[q + 2] ? x - b[q + 2] : 0, dz = z < b[q + 1] ? b[q + 1] - z : z > b[q + 3] ? z - b[q + 3] : 0; return dx * dx + dz * dz <= r * r; };
    for (let i = Math.floor((x - r) / BIN), i1 = Math.floor((x + r) / BIN); i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const a = Math.floor((i - pi) / nb), b = Math.floor((k - pk) / nb); if (a >= 0 && b >= 0 && a < ni && b < nk) {
        const m = this.pieces.get(b * ni + a).solids, c = (i - pi - a * nb) * nb + k - pk - b * nb;
        for (let t = m.start[c], e = m.start[c + 1]; t < e; t++) { const q = m.list[t], id = m.ids[q]; if (seen[id] === s) continue; seen[id] = s; if (touches(m.box, 4 * q)) out.push(made[id] ?? this.keep(id, this.make(id, m, q))); }
      }
      const more = this.corner.get(i * 65536 + k); if (more) for (const q of more) { const id = base + q; if (seen[id] === s) continue; seen[id] = s; if (touches(this.box, 4 * q)) out.push(made[id] ?? this.keep(id, this.extra[q].make(id))); }
    }
    return out;
  }
}
