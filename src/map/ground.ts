import { KERB, Surface, type GroundHit } from '../contracts';
import type { Numbers } from './blt';
import type { SimHead } from './head';
import type { PieceGrid, Pieces } from './pieces';

const BIN = 8;
const raised = (s: Surface): boolean => s === Surface.Pavement || s === Surface.Plaza || s === Surface.Grass || s === Surface.Gravel;
/** Which posts of the whole grid a square needs: `i0` to `i1` and `j0` to `j1`, both included. The last ones belong to the next square too. */
export function postsOf(k: number, [px, pz, ni, , size]: PieceGrid, [x0, z0, nx, nz, step]: SimHead['terrain']): { i0: number; i1: number; j0: number; j1: number } {
  const at = (v: number, most: number): number => Math.max(0, Math.min(most, v)), a = Math.round((px + (k % ni) * size - x0) / step), b = Math.round((pz + Math.floor(k / ni) * size - z0) / step), n = size / step; return { i0: at(a, nx - 1), i1: at(a + n, nx - 1), j0: at(b, nz - 1), j1: at(b + n, nz - 1) };
}
/** The stored posts a square's heights are drawn through: every other one, and two more on each side of it. `e0` is the first even number from `lo` on. */
export const evens = (lo: number, hi: number, most: number): { e0: number; n: number } => { const a = Math.max(0, lo - 3), e0 = a + (a & 1), last = Math.min(most - 1, hi + 3); return { e0, n: Math.max(0, ((last - e0) >> 1) + 1) }; };

/**
 * Street heights of one square. Every other post is stored; the ones between are drawn through their four neighbours, first along the rows and then
 * down the columns, plus a correction in whole centimetres where that is not close enough.
 */
function heights(f: Numbers, w: ReturnType<typeof postsOf>, nx: number, nz: number, unit: number): Float32Array {
  const { i0, i1, j0, j1 } = w, d = f.ints('terrain'), e = f.ints('fine'), C = evens(i0, i1, nx), R = evens(j0, j1, nz), even = new Float32Array(C.n * R.n), wide = i1 - i0 + 1, rows = new Float32Array(R.n * wide), h = new Float32Array(wide * (j1 - j0 + 1));
  for (let r = 0, i = 0; r < R.n; r++) for (let c = 0, v = 0; c < C.n; c++, i++) even[i] = (v += d[i]) * unit;
  const mid = (a: number, b: number, c: number, g: number): number => (9 * (b + c) - a - g) / 16; let q = 0;
  for (let r = 0; r < R.n; r++) { const at = (i: number): number => even[r * C.n + ((i - C.e0) >> 1)]; for (let i = i0; i <= i1; i++) if (!(i & 1)) rows[r * wide + i - i0] = at(i); else { const b = at(i - 1), c = i + 1 < nx ? at(i + 1) : b; rows[r * wide + i - i0] = mid(i > 2 ? at(i - 3) : b, b, c, i + 3 < nx ? at(i + 3) : c) + e[q++] / 100; } }
  for (let j = j0; j <= j1; j++) { const o = (j - j0) * wide, row = (k: number): number => ((k - R.e0) >> 1) * wide; if (!(j & 1)) { const r = row(j); for (let i = 0; i < wide; i++) h[o + i] = rows[r + i]; continue; } const B = row(j - 1), D = j + 1 < nz ? row(j + 1) : B, A = j > 2 ? row(j - 3) : B, G = j + 3 < nz ? row(j + 3) : D; for (let i = 0; i < wide; i++) h[o + i] = mid(rows[A + i], rows[B + i], rows[D + i], rows[G + i]) + e[q++] / 100; }
  return h;
}

/** What the ground of a square is read from once everything has been worked out: plain lists of numbers, so a worker can do it and hand them over. */
export interface GroundMade {
  /** Heights, and the first post of them. */ h: Float32Array; hi: number; hj: number; wide: number;
  /** Squares of outlines: the first of them, how many side by side and one below the other, what each is made of, and which outlines cross it. */ ci: number; ck: number; cn: number; cm: number; label: Int32Array; start: Uint32Array; list: Uint32Array; p: Float32Array; side: Uint8Array;
  /** Bridge tops and underpass floors: corners, triangles, and per triangle the surface plus 16 times 0 bridge, 1 tunnel, 2 open cutting; and which of them reach into which square of 8 m. */ dv: Float32Array; di: Int32Array; ds: Int32Array; ds0: Uint32Array; decks: Uint32Array;
}
/** How far the line from one point to the next reaches into which squares of the grid: calls `fn` with column and row of each. */
export function crossed(cx: number, cz: number, cell: number, cn: number, cm: number, px: number, pz: number, qx: number, qz: number, fn: (i: number, k: number) => void): void {
  const ax = (px - cx) / cell, az = (pz - cz) / cell, bx = (qx - cx) / cell, bz = (qz - cz) / cell, e = 1e-4;
  const k0 = Math.max(0, Math.floor(Math.min(az, bz) - e)), k1 = Math.min(cm - 1, Math.floor(Math.max(az, bz) + e));
  for (let k = k0; k <= k1; k++) {
    let lo = Math.min(ax, bx), hi = Math.max(ax, bx);
    if (Math.abs(bz - az) > 1e-9) { const t0 = (k - e - az) / (bz - az), t1 = (k + 1 + e - az) / (bz - az), u0 = Math.max(0, Math.min(t0, t1)), u1 = Math.min(1, Math.max(t0, t1)), q0 = ax + (bx - ax) * u0, q1 = ax + (bx - ax) * u1; lo = Math.min(q0, q1); hi = Math.max(q0, q1); }
    for (let i = Math.max(0, Math.floor(lo - e)); i <= Math.min(cn - 1, Math.floor(hi + e)); i++) fn(i, k);
  }
}
/** The squares of outlines that lie in a piece, counted over the whole map. */
export function cellsOf(k: number, [px, pz, ni, , size]: PieceGrid, [cx, cz, cn, cm, cell]: SimHead['cells']): { ci: number; ck: number; cn: number; cm: number } {
  const a = Math.round((px + (k % ni) * size - cx) / cell), b = Math.round((pz + Math.floor(k / ni) * size - cz) / cell), n = size / cell, ci = Math.max(0, Math.min(cn, a)), ck = Math.max(0, Math.min(cm, b)); return { ci, ck, cn: Math.max(0, Math.min(cn, a + n) - ci), cm: Math.max(0, Math.min(cm, b + n) - ck) };
}
/** Unpacks and measures the ground of one square. `head` is that of the whole map. */
export function measureGround(f: Numbers, k: number, grid: PieceGrid, head: Pick<SimHead, 'terrain' | 'cells'>): GroundMade {
  const [, , nx, nz, , unit] = head.terrain, w = postsOf(k, grid, head.terrain), h = heights(f, w, nx, nz, unit), [cx, cz, CN, CM, cell] = head.cells, c = cellsOf(k, grid, head.cells);
  const n = f.ints('surfn'), pts = f.floats('surf'), kind = f.ints('surfk'); let total = 0; for (let i = 0; i < n.length; i++) total += n[i] - 1;
  const p = new Float32Array(total * 4), side = new Uint8Array(total), start = new Uint32Array(c.cn * c.cm + 1);
  for (let i = 0, a = 0, s = 0; i < n.length; i++) { for (let q0 = 0; q0 < n[i] - 1; q0++, s++) { const q = 2 * (a + q0); p[4 * s] = pts[q] * 0.01; p[4 * s + 1] = pts[q + 1] * 0.01; p[4 * s + 2] = pts[q + 2] * 0.01; p[4 * s + 3] = pts[q + 3] * 0.01; side[s] = kind[i]; } a += n[i]; }
  // Which outlines cross which square, counted first and filled second.
  const each = (s: number, fn: (at: number) => void): void => crossed(cx, cz, cell, CN, CM, p[4 * s], p[4 * s + 1], p[4 * s + 2], p[4 * s + 3], (i, j) => { const a = i - c.ci, b = j - c.ck; if (a >= 0 && b >= 0 && a < c.cn && b < c.cm) fn(b * c.cn + a); });
  for (let s = 0; s < total; s++) each(s, (q) => { start[q + 1]++; }); for (let q = 0; q < c.cn * c.cm; q++) start[q + 1] += start[q]; const at = start.slice(), list = new Uint32Array(start[c.cn * c.cm]); for (let s = 0; s < total; s++) each(s, (q) => { list[at[q]++] = s; });
  const dv = f.floats('deckv'), di = f.ints('decki'), ds = f.ints('decks'), [px, pz, ni, , size] = grid, bi = Math.round((px + (k % ni) * size) / BIN), bk = Math.round((pz + Math.floor(k / ni) * size) / BIN), nb = size / BIN, ds0 = new Uint32Array(nb * nb + 1);
  const bins = (t: number, fn: (at: number) => void): void => deckBins(dv, di, t, (i, j) => { const a = i - bi, b = j - bk; if (a >= 0 && b >= 0 && a < nb && b < nb) fn(b * nb + a); });
  for (let t = 0; t < ds.length; t++) bins(t, (q) => { ds0[q + 1]++; }); for (let q = 0; q < nb * nb; q++) ds0[q + 1] += ds0[q]; const to = ds0.slice(), decks = new Uint32Array(ds0[nb * nb]); for (let t = 0; t < ds.length; t++) bins(t, (q) => { decks[to[q]++] = t; });
  return { h, hi: w.i0, hj: w.j0, wide: w.i1 - w.i0 + 1, ...c, label: f.ints('cells'), start, list, p, side, dv, di, ds, ds0, decks };
}
/** The squares of 8 m a triangle's box reaches into. */
export function deckBins(v: Float32Array, di: ArrayLike<number>, t: number, fn: (i: number, k: number) => void): void {
  const a = 3 * di[3 * t], b = 3 * di[3 * t + 1], c = 3 * di[3 * t + 2], x0 = Math.min(v[a], v[b], v[c]), x1 = Math.max(v[a], v[b], v[c]), y0 = Math.min(v[a + 2], v[b + 2], v[c + 2]), y1 = Math.max(v[a + 2], v[b + 2], v[c + 2]);
  for (let i = Math.floor(x0 / BIN); i <= Math.floor(x1 / BIN); i++) for (let k = Math.floor(y0 / BIN); k <= Math.floor(y1 / BIN); k++) fn(i, k);
}

/**
 * Street height and what is underfoot. Height is a smooth 4 m grid. Surfaces are kept as their exact outlines, not a raster, so a
 * wheel meets the kerb where the eye sees it: a point belongs to whichever side of the nearest outline it is on.
 */
export class Ground {
  private readonly x0: number; private readonly z0: number; private readonly nx: number; private readonly nz: number; private readonly step: number;
  private readonly cx: number; private readonly cz: number; private readonly cn: number; private readonly cm: number; private readonly cell: number; private readonly water: SimHead['water'];
  private readonly px: number; private readonly pz: number; private readonly ni: number; private readonly nk: number; private readonly size: number; /** The square last asked about, and how far its first post is from that of the whole grid. */ private last = -1; private g!: GroundMade;

  constructor(head: Pick<SimHead, 'terrain' | 'cells' | 'water'>, private readonly pieces: Pieces) {
    this.water = head.water ?? []; [this.x0, this.z0, this.nx, this.nz, this.step] = head.terrain; [this.cx, this.cz, this.cn, this.cm, this.cell] = head.cells; [this.px, this.pz, this.ni, this.nk, this.size] = pieces.grid;
  }
  private piece(k: number): GroundMade { if (k !== this.last) { this.g = this.pieces.get(k).ground; this.last = k; } return this.g; }
  /** The square that holds the four posts round post i, j. */
  private byPost(i: number, j: number): GroundMade { return this.piece(Math.floor(((j * this.step + this.z0 - this.pz) / this.size)) * this.ni + Math.floor((i * this.step + this.x0 - this.px) / this.size)); }
  /** The square with this point in it, or null where no triangle can be over it: `from` and `to` are the part of `decks` to look at. */
  private deck(x: number, z: number): GroundMade | null {
    const n = this.size / BIN, a = Math.floor(x / BIN) - this.px / BIN, b = Math.floor(z / BIN) - this.pz / BIN, i = Math.floor(a / n), k = Math.floor(b / n); if (!(i >= 0 && k >= 0 && i < this.ni && k < this.nk)) return null;
    const g = this.piece(k * this.ni + i), c = (b - k * n) * n + a - i * n; this.from = g.ds0[c]; this.to = g.ds0[c + 1]; return this.from === this.to ? null : g;
  }
  private from = 0; private to = 0;

  terrain(x: number, z: number): number {
    const u = Math.max(0, Math.min(this.nx - 1.001, (x - this.x0) / this.step)), v = Math.max(0, Math.min(this.nz - 1.001, (z - this.z0) / this.step)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, m = this.byPost(i, j), h = m.h, a = (j - m.hj) * m.wide + i - m.hi, b = a + m.wide;
    return (h[a] * (1 - f) + h[a + 1] * f) * (1 - g) + (h[b] * (1 - f) + h[b + 1] * f) * g;
  }

  /** Seen from above: a bridge hides what it crosses, a street hides a tunnel. */
  surface(x: number, z: number): Surface {
    const g = this.deck(x, z);
    if (g) for (let q = this.from, e = this.to; q < e; q++) { const t = g.decks[q]; if (g.ds[t] >> 4 !== 1 && this.inside(g, t, x, z)) return g.ds[t] & 15; }
    return this.street(x, z);
  }

  /** Is x,z over this triangle? Leaves the height there in `hy` and the slope in `hu`, `hw`. */
  private inside(g: GroundMade, t: number, x: number, z: number): boolean {
    const v = g.dv, d = g.di, a = 3 * d[3 * t], b = 3 * d[3 * t + 1], c = 3 * d[3 * t + 2], x0 = v[a], z0 = v[a + 2], ux = v[b] - x0, uz = v[b + 2] - z0, wx = v[c] - x0, wz = v[c + 2] - z0, den = ux * wz - uz * wx; if (Math.abs(den) < 1e-9) return false;
    const px = x - x0, pz = z - z0, s = (px * wz - pz * wx) / den, r = (ux * pz - uz * px) / den; if (s < -1e-4 || r < -1e-4 || s + r > 1.0001) return false;
    const du = v[b + 1] - v[a + 1], dw = v[c + 1] - v[a + 1]; this.hy = v[a + 1] + s * du + r * dw; this.hu = (du * wz - dw * uz) / den; this.hw = (dw * ux - du * wx) / den; return true;
  }
  private hy = 0; private hu = 0; private hw = 0;

  /** Packed street outlines alone, including the streets under flyovers. */
  street(x: number, z: number): Surface {
    const i = Math.floor((x - this.cx) / this.cell), k = Math.floor((z - this.cz) / this.cell);
    if (i < 0 || k < 0 || i >= this.cn || k >= this.cm) return Surface.None;
    const m = this.piece(Math.floor((this.cz + k * this.cell - this.pz) / this.size) * this.ni + Math.floor((this.cx + i * this.cell - this.px) / this.size)), c = (k - m.ck) * m.cn + i - m.ci, a = m.start[c], b = m.start[c + 1];
    if (a === b) return m.label[c];
    const x0 = this.cx + i * this.cell - 0.01, z0 = this.cz + k * this.cell - 0.01, x1 = x0 + this.cell + 0.02, z1 = z0 + this.cell + 0.02, p = m.p, { list, side: sides } = m; let best = Infinity, off = 0, out = m.label[c], other = Infinity;
    for (let q = a; q < b; q++) {
      const s = 4 * list[q], ax = p[s], az = p[s + 1], dx = p[s + 2] - ax, dz = p[s + 3] - az, l2 = dx * dx + dz * dz || 1e-12; let t = ((x - ax) * dx + (z - az) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      let px = ax + dx * t, pz = az + dz * t;
      if (px < x0 || px > x1 || pz < z0 || pz > z1) { // only the part inside this square decides, or an outline next door could answer for us
        let t0 = 0, t1 = 1; if (Math.abs(dx) > 1e-9) { const u = (x0 - ax) / dx, w = (x1 - ax) / dx; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)); } if (Math.abs(dz) > 1e-9) { const u = (z0 - az) / dz, w = (z1 - az) / dz; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)); }
        if (t0 > t1) continue; t = t < t0 ? t0 : t > t1 ? t1 : t; px = ax + dx * t; pz = az + dz * t;
      }
      const d = (x - px) * (x - px) + (z - pz) * (z - pz), cross = (dx * (z - az) - dz * (x - ax)) / Math.sqrt(l2);
      const kd = sides[list[q]], side = cross < 0 ? kd >> 4 : kd & 15;
      if (d < best - 1e-7 || (d < best + 1e-7 && Math.abs(cross) > off)) {
        if (side !== out) other = best;
        best = Math.min(best, d); off = Math.abs(cross); out = side;
      } else if (side !== out && d < other) other = d;
    }
    // At the tip of a narrow wedge two outlines can round onto one
    // another. Trace from here towards the labelled centre of the cell.
    if (other < best + 0.06 * (1 + best) && best > 0.01) {
      const u = (x0 + x1) / 2 - x, v = (z0 + z1) / 2 - z;
      // Near a boundary the 8 m cell's label can be on the other side
      // after the outline is simplified and quantised. In that case the
      // closest edge is more reliable than a ray ending on the boundary.
      const nearest = out;
      let first = 1, uncertain = false; out = m.label[c];
      for (let q = a; q < b; q++) {
        const s = 4 * list[q], ax = p[s] - x, az = p[s + 1] - z, dx = p[s + 2] - p[s], dz = p[s + 3] - p[s + 1];
        if (!uncertain) {
          const sx = u - ax, sz = v - az;
          const along = Math.min(1, Math.max(0, (sx * dx + sz * dz) / (dx * dx + dz * dz || 1)));
          const ex = sx - along * dx, ez = sz - along * dz;
          uncertain = ex * ex + ez * ez < 0.06 * 0.06;
        }
        const den = u * dz - v * dx;
        if (!den) continue;
        const t = (ax * dz - az * dx) / den, f = (ax * v - az * u) / den;
        if (t < 0 || t >= first || f < 0 || f > 1) continue;
        const kd = sides[list[q]]; first = t; out = den < 0 ? kd >> 4 : kd & 15;
      }
      if (uncertain && first === 1) return nearest;
    }
    return out;
  }

  /** The highest thing at or a little above `hint`: what a wheel at that height would come down on. */
  at(x: number, z: number, hint: number, out: GroundHit): GroundHit {
    this.low(x, z, out);
    const g = this.deck(x, z); if (!g) return out;
    const reach = hint + 1.4; let cut = false, bridge = false, y = -Infinity, u = 0, w = 0, s = 0, lowest = Infinity;
    for (let q = this.from, e = this.to; q < e; q++) {
      const t = g.decks[q]; if (!this.inside(g, t, x, z)) continue; if (g.ds[t] >> 4 === 2) cut = true;
      const better = this.hy <= reach ? this.hy > y : y === -Infinity && this.hy < lowest;
      if (better) { if (this.hy <= reach) y = this.hy; else lowest = this.hy; u = this.hu; w = this.hw; s = g.ds[t] & 15; bridge = g.ds[t] < 16; }
    }
    if (s === 0) return out; // no structure here
    const h = y > -Infinity ? y : lowest;
    // Where a bridge runs into its bank, the pavement or even the
    // interpolated water level can be above the road. The deck wins there.
    const bank = bridge && y > -Infinity && out.y - h < 1.4;
    if (!cut && !bank && (out.y <= reach ? y === -Infinity || out.y > y : y === -Infinity && out.y <= h)) return out;
    const n = 1 / Math.sqrt(u * u + w * w + 1); out.y = h; out.nx = -u * n; out.ny = n; out.nz = -w * n; out.surface = s; return out;
  }

  private low(x: number, z: number, out: GroundHit): GroundHit {
    const u = Math.max(0, Math.min(this.nx - 1.001, (x - this.x0) / this.step)), v = Math.max(0, Math.min(this.nz - 1.001, (z - this.z0) / this.step)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, m = this.byPost(i, j), h = m.h, a = (j - m.hj) * m.wide + i - m.hi, b = a + m.wide;
    const h0 = h[a], h1 = h[a + 1], h2 = h[b], h3 = h[b + 1], gx = ((h1 - h0) * (1 - g) + (h3 - h2) * g) / this.step, gz = ((h2 - h0) * (1 - f) + (h3 - h1) * f) / this.step, n = 1 / Math.sqrt(gx * gx + gz * gz + 1), s = this.street(x, z);
    if (s === Surface.Water) { const w = this.water.find((q) => x >= q[0] && x <= q[2] && z >= q[1] && z <= q[3]); if (w) { out.y = w[4]; out.nx = 0; out.ny = 1; out.nz = 0; out.surface = s; return out; } }
    out.y = (h0 * (1 - f) + h1 * f) * (1 - g) + (h2 * (1 - f) + h3 * f) * g + (raised(s) ? KERB : 0); out.nx = -gx * n; out.ny = n; out.nz = -gz * n; out.surface = s;
    return out;
  }
}
