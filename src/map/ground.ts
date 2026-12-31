import { KERB, Surface, type GroundHit } from '../contracts';
import type { Numbers } from './blt';
import { strayDeck } from './clear';
import type { SimHead } from './head';

/**
 * Street heights. Every other post is stored; the ones between are drawn through their four neighbours, first along the rows and then
 * down the columns, plus a correction in whole centimetres where that is not close enough.
 */
function terrainGrid(f: Numbers<SimHead>, nx: number, nz: number, unit: number): Float32Array {
  const d = f.ints('terrain'), e = f.ints('fine'), h = new Float32Array(nx * nz), cx = (nx + 1) >> 1, cz = (nz + 1) >> 1;
  for (let j = 0, i = 0; j < cz; j++) for (let k = 0, v = 0; k < cx; k++, i++) h[2 * j * nx + 2 * k] = (v += d[i]) * unit;
  const mid = (a: number, b: number, c: number, g: number): number => (9 * (b + c) - a - g) / 16; let q = 0;
  for (let j = 0; j < nz; j += 2) { const r = j * nx; for (let i = 1; i < nx; i += 2) { const b = h[r + i - 1], c = i + 1 < nx ? h[r + i + 1] : b; h[r + i] = mid(i > 2 ? h[r + i - 3] : b, b, c, i + 3 < nx ? h[r + i + 3] : c) + e[q++] / 100; } }
  for (let j = 1; j < nz; j += 2) { const r = j * nx; for (let i = 0; i < nx; i++) { const b = h[r - nx + i], c = j + 1 < nz ? h[r + nx + i] : b; h[r + i] = mid(j > 2 ? h[r - 3 * nx + i] : b, b, c, j + 3 < nz ? h[r + 3 * nx + i] : c) + e[q++] / 100; } }
  return h;
}

const BIN = 8;
const raised = (s: Surface): boolean => s === Surface.Pavement || s === Surface.Plaza || s === Surface.Grass || s === Surface.Gravel;

/** What the ground is read from once everything has been worked out: plain lists of numbers, so a worker can do it and hand them over. */
export interface GroundMade { h: Float32Array; label: Int32Array; start: Uint32Array; list: Uint32Array; p: Float32Array; side: Uint8Array; dv: Float32Array; di: Int32Array; ds: Int32Array; /** Squares with a deck in them, where the triangles of each begin in `decks`, and those. */ keys: Int32Array; from: Uint32Array; decks: Uint32Array }

/**
 * Street height and what is underfoot. Height is a smooth 4 m grid. Surfaces are kept as their exact outlines, not a raster, so a
 * wheel meets the kerb where the eye sees it: a point belongs to whichever side of the nearest outline it is on.
 */
export class Ground {
  private readonly h: Float32Array; private readonly x0: number; private readonly z0: number; private readonly nx: number; private readonly nz: number; private readonly step: number;
  private readonly cx: number; private readonly cz: number; private readonly cn: number; private readonly cm: number; private readonly cell: number;
  private readonly label: Int32Array; private readonly start: Uint32Array; private readonly list: Uint32Array;
  private readonly p: Float32Array; private readonly side: Uint8Array; private readonly water: SimHead['water'];
  /** Bridge tops and underpass floors: corners, triangles, and per triangle the surface plus 16 times 0 bridge, 1 tunnel, 2 open cutting. */
  private readonly dv: Float32Array; private readonly di: Int32Array; private readonly ds: Int32Array; private readonly bins: Map<number, ArrayLike<number> & Iterable<number>> = new Map();

  constructor(f: Numbers<SimHead>, had?: GroundMade) {
    this.water = f.head.water ?? []; const [x0, z0, nx, nz, step, unit] = f.head.terrain, [cx, cz, cn, cm, cell] = f.head.cells; this.x0 = x0; this.z0 = z0; this.nx = nx; this.nz = nz; this.step = step; this.cx = cx; this.cz = cz; this.cn = cn; this.cm = cm; this.cell = cell;
    if (had) { this.h = had.h; this.label = had.label; this.start = had.start; this.list = had.list; this.p = had.p; this.side = had.side; this.dv = had.dv; this.di = had.di; this.ds = had.ds; for (let i = 0; i < had.keys.length; i++) this.bins.set(had.keys[i]!, had.decks.subarray(had.from[i], had.from[i + 1])); return; }
    const bins = new Map<number, number[]>(); this.bins = bins; this.dv = f.floats('deckv'); this.di = f.ints('decki'); this.ds = f.ints('decks');
    for (let t = 0; t < this.ds.length; t++) {
      const a = 3 * this.di[3 * t], b = 3 * this.di[3 * t + 1], c = 3 * this.di[3 * t + 2], v = this.dv, x0 = Math.min(v[a], v[b], v[c]), x1 = Math.max(v[a], v[b], v[c]), y0 = Math.min(v[a + 2], v[b + 2], v[c + 2]), y1 = Math.max(v[a + 2], v[b + 2], v[c + 2]); if (strayDeck((v[a] + v[b] + v[c]) / 3, (v[a + 1] + v[b + 1] + v[c + 1]) / 3, (v[a + 2] + v[b + 2] + v[c + 2]) / 3, (this.ds[t] & 15) === Surface.Pavement)) continue;
      for (let i = Math.floor(x0 / BIN); i <= Math.floor(x1 / BIN); i++) for (let k = Math.floor(y0 / BIN); k <= Math.floor(y1 / BIN); k++) { const key = i * 65536 + k, l = bins.get(key); if (l) l.push(t); else bins.set(key, [t]); }
    }
    this.h = terrainGrid(f, nx, nz, unit);

    this.label = f.ints('cells');
    const n = f.ints('surfn'), pts = f.floats('surf'), kind = f.ints('surfk'); let total = 0;
    for (let i = 0; i < n.length; i++) total += n[i] - 1;
    const p = this.p = new Float32Array(total * 4), side = this.side = new Uint8Array(total);
    for (let i = 0, a = 0, s = 0; i < n.length; i++) { for (let k = 0; k < n[i] - 1; k++, s++) { const q = 2 * (a + k); p[4 * s] = pts[q] * 0.01; p[4 * s + 1] = pts[q + 1] * 0.01; p[4 * s + 2] = pts[q + 2] * 0.01; p[4 * s + 3] = pts[q + 3] * 0.01; side[s] = kind[i]; } a += n[i]; }
    // Which outlines cross which square, counted first and filled second.
    const start = this.start = new Uint32Array(cn * cm + 1);
    const each = (s: number, fn: (c: number) => void): void => {
      const ax = (p[4 * s] - cx) / cell, az = (p[4 * s + 1] - cz) / cell, bx = (p[4 * s + 2] - cx) / cell, bz = (p[4 * s + 3] - cz) / cell, e = 1e-4;
      const k0 = Math.max(0, Math.floor(Math.min(az, bz) - e)), k1 = Math.min(cm - 1, Math.floor(Math.max(az, bz) + e));
      for (let k = k0; k <= k1; k++) {
        let lo = Math.min(ax, bx), hi = Math.max(ax, bx);
        if (Math.abs(bz - az) > 1e-9) { const t0 = (k - e - az) / (bz - az), t1 = (k + 1 + e - az) / (bz - az), u0 = Math.max(0, Math.min(t0, t1)), u1 = Math.min(1, Math.max(t0, t1)), q0 = ax + (bx - ax) * u0, q1 = ax + (bx - ax) * u1; lo = Math.min(q0, q1); hi = Math.max(q0, q1); }
        for (let i = Math.max(0, Math.floor(lo - e)); i <= Math.min(cn - 1, Math.floor(hi + e)); i++) fn(k * cn + i);
      }
    };
    for (let s = 0; s < total; s++) each(s, (c) => { start[c + 1]++; });
    for (let c = 0; c < cn * cm; c++) start[c + 1] += start[c];
    const at = start.slice(), list = this.list = new Uint32Array(start[cn * cm]);
    for (let s = 0; s < total; s++) each(s, (c) => { list[at[c]++] = s; });
  }

  /** Everything that took time. */
  get made(): GroundMade { const { h, label, start, list, p, side, dv, di, ds, bins } = this, from = new Uint32Array(bins.size + 1); let i = 0; for (const l of bins.values()) { from[i + 1] = from[i]! + l.length; i++; } const decks = new Uint32Array(from[i]!); i = 0; for (const l of bins.values()) decks.set(l, from[i++]); return { h, label, start, list, p, side, dv, di, ds, keys: Int32Array.from(bins.keys()), from, decks }; }

  terrain(x: number, z: number): number {
    const u = Math.max(0, Math.min(this.nx - 1.001, (x - this.x0) / this.step)), v = Math.max(0, Math.min(this.nz - 1.001, (z - this.z0) / this.step)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, h = this.h, a = j * this.nx + i, b = a + this.nx;
    return (h[a] * (1 - f) + h[a + 1] * f) * (1 - g) + (h[b] * (1 - f) + h[b + 1] * f) * g;
  }

  /** Seen from above: a bridge hides what it crosses, a street hides a tunnel. */
  surface(x: number, z: number): Surface {
    const l = this.bins.get(Math.floor(x / BIN) * 65536 + Math.floor(z / BIN));
    if (l) for (const t of l) if (this.ds[t] >> 4 !== 1 && this.inside(t, x, z)) return this.ds[t] & 15;
    return this.street(x, z);
  }

  /** Is x,z over this triangle? Leaves the height there in `hy` and the slope in `hu`, `hw`. */
  private inside(t: number, x: number, z: number): boolean {
    const v = this.dv, d = this.di, a = 3 * d[3 * t], b = 3 * d[3 * t + 1], c = 3 * d[3 * t + 2], x0 = v[a], z0 = v[a + 2], ux = v[b] - x0, uz = v[b + 2] - z0, wx = v[c] - x0, wz = v[c + 2] - z0, den = ux * wz - uz * wx; if (Math.abs(den) < 1e-9) return false;
    const px = x - x0, pz = z - z0, s = (px * wz - pz * wx) / den, r = (ux * pz - uz * px) / den; if (s < -1e-4 || r < -1e-4 || s + r > 1.0001) return false;
    const du = v[b + 1] - v[a + 1], dw = v[c + 1] - v[a + 1]; this.hy = v[a + 1] + s * du + r * dw; this.hu = (du * wz - dw * uz) / den; this.hw = (dw * ux - du * wx) / den; return true;
  }
  private hy = 0; private hu = 0; private hw = 0;

  /** Packed street outlines alone, including the streets under flyovers. */
  street(x: number, z: number): Surface {
    const i = Math.floor((x - this.cx) / this.cell), k = Math.floor((z - this.cz) / this.cell);
    if (i < 0 || k < 0 || i >= this.cn || k >= this.cm) return Surface.None;
    const c = k * this.cn + i, a = this.start[c], b = this.start[c + 1];
    if (a === b) return this.label[c];
    const x0 = this.cx + i * this.cell - 0.01, z0 = this.cz + k * this.cell - 0.01, x1 = x0 + this.cell + 0.02, z1 = z0 + this.cell + 0.02, p = this.p; let best = Infinity, off = 0, out = this.label[c], other = Infinity;
    for (let q = a; q < b; q++) {
      const s = 4 * this.list[q], ax = p[s], az = p[s + 1], dx = p[s + 2] - ax, dz = p[s + 3] - az, l2 = dx * dx + dz * dz || 1e-12; let t = ((x - ax) * dx + (z - az) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      let px = ax + dx * t, pz = az + dz * t;
      if (px < x0 || px > x1 || pz < z0 || pz > z1) { // only the part inside this square decides, or an outline next door could answer for us
        let t0 = 0, t1 = 1; if (Math.abs(dx) > 1e-9) { const u = (x0 - ax) / dx, w = (x1 - ax) / dx; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)); } if (Math.abs(dz) > 1e-9) { const u = (z0 - az) / dz, w = (z1 - az) / dz; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)); }
        if (t0 > t1) continue; t = t < t0 ? t0 : t > t1 ? t1 : t; px = ax + dx * t; pz = az + dz * t;
      }
      const d = (x - px) * (x - px) + (z - pz) * (z - pz), cross = (dx * (z - az) - dz * (x - ax)) / Math.sqrt(l2);
      const kd = this.side[this.list[q]], side = cross < 0 ? kd >> 4 : kd & 15;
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
      let first = 1, uncertain = false; out = this.label[c];
      for (let q = a; q < b; q++) {
        const s = 4 * this.list[q], ax = p[s] - x, az = p[s + 1] - z, dx = p[s + 2] - p[s], dz = p[s + 3] - p[s + 1];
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
        const kd = this.side[this.list[q]]; first = t; out = den < 0 ? kd >> 4 : kd & 15;
      }
      if (uncertain && first === 1) return nearest;
    }
    return out;
  }

  /** The highest thing at or a little above `hint`: what a wheel at that height would come down on. */
  at(x: number, z: number, hint: number, out: GroundHit): GroundHit {
    this.low(x, z, out);
    const l = this.bins.get(Math.floor(x / BIN) * 65536 + Math.floor(z / BIN)); if (!l) return out;
    const reach = hint + 1.4; let cut = false, bridge = false, y = -Infinity, u = 0, w = 0, s = 0, lowest = Infinity;
    for (const t of l) {
      if (!this.inside(t, x, z)) continue; if (this.ds[t] >> 4 === 2) cut = true;
      const better = this.hy <= reach ? this.hy > y : y === -Infinity && this.hy < lowest;
      if (better) { if (this.hy <= reach) y = this.hy; else lowest = this.hy; u = this.hu; w = this.hw; s = this.ds[t] & 15; bridge = this.ds[t] < 16; }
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
    const u = Math.max(0, Math.min(this.nx - 1.001, (x - this.x0) / this.step)), v = Math.max(0, Math.min(this.nz - 1.001, (z - this.z0) / this.step)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, h = this.h, a = j * this.nx + i, b = a + this.nx;
    const h0 = h[a], h1 = h[a + 1], h2 = h[b], h3 = h[b + 1], gx = ((h1 - h0) * (1 - g) + (h3 - h2) * g) / this.step, gz = ((h2 - h0) * (1 - f) + (h3 - h1) * f) / this.step, n = 1 / Math.sqrt(gx * gx + gz * gz + 1), s = this.street(x, z);
    if (s === Surface.Water) { const w = this.water.find((q) => x >= q[0] && x <= q[2] && z >= q[1] && z <= q[3]); if (w) { out.y = w[4]; out.nx = 0; out.ny = 1; out.nz = 0; out.surface = s; return out; } }
    out.y = (h0 * (1 - f) + h1 * f) * (1 - g) + (h2 * (1 - f) + h3 * f) * g + (raised(s) ? KERB : 0); out.nx = -gx * n; out.ny = n; out.nz = -gz * n; out.surface = s;
    return out;
  }
}
