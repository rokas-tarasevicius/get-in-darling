import { hyp } from '../kit/rng';
import type { Building, Lamp, TileData } from '../../../contracts/tile';
import type { LampRec } from '../../core/lights';
import type { Glow } from './shop';

/** Must match `GRID` in core/shared (kept apart so the worker does not pull in three.js). */
const ANG = 256, REACH = 30, SPILL = 512, VIS = 64, VISY = 16, STEP = 4;

const toHalf = (() => { const f = new Float32Array(1), u = new Uint32Array(f.buffer); return (v: number): number => { f[0] = v; const x = u[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 255) - 112, m = (x >> 13) & 1023; return e <= 0 ? s : e >= 31 ? s | 0x7bff : s | (e << 10) | m; }; })();
/** Linear colour of a lamp by temperature, brightest channel 1. */
export function kelvin(k: number): [number, number, number] {
  const t = Math.min(12000, Math.max(1500, k)) / 100; const r = t <= 66 ? 255 : 329.7 * (t - 60) ** -.1332, g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -.0755, b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; const l = (v: number): number => (Math.min(255, Math.max(0, v)) / 255) ** 2.2; const c: [number, number, number] = [l(r), l(g), l(b)], m = Math.max(...c); return [c[0] / m, c[1] / m, c[2] / m];
}
export interface Seg { ax: number; az: number; bx: number; bz: number; top: number }
/** Outer walls of the buildings near a tile, in a coarse grid. */
export class Walls {
  private m = new Map<number, Seg[]>(); constructor(tiles: readonly TileData[]) { for (const t of tiles) for (const b of t.buildings) this.add(b); }
  private key(i: number, j: number): number { return (i + 4000) * 9001 + j + 4000; }
  private add(b: Building): void { const r = b.rings[0], n = r.length / 2; let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += r[i * 2] * -r[j * 2 + 1] + r[j * 2] * r[i * 2 + 1]; } for (let i = 0; i < n; i++) { const j = (i + 1) % n, s: Seg = area >= 0 ? { ax: r[i * 2], az: r[i * 2 + 1], bx: r[j * 2], bz: r[j * 2 + 1], top: b.eaves } : { ax: r[j * 2], az: r[j * 2 + 1], bx: r[i * 2], bz: r[i * 2 + 1], top: b.eaves }; const i0 = Math.floor(Math.min(s.ax, s.bx) / 16), i1 = Math.floor(Math.max(s.ax, s.bx) / 16), j0 = Math.floor(Math.min(s.az, s.bz) / 16), j1 = Math.floor(Math.max(s.az, s.bz) / 16); for (let a = i0; a <= i1; a++) for (let c = j0; c <= j1; c++) { const k = this.key(a, c), l = this.m.get(k); if (l) l.push(s); else this.m.set(k, [s]); } } }
  near(x: number, z: number, r: number): Set<Seg> { const o = new Set<Seg>(); for (let a = Math.floor((x - r) / 16); a <= Math.floor((x + r) / 16); a++) for (let c = Math.floor((z - r) / 16); c <= Math.floor((z + r) / 16); c++) for (const s of this.m.get(this.key(a, c)) ?? []) o.add(s); return o; }
  /** Metres from a point along a direction to the first wall that faces it and is taller than `y`. Null when there is none within `reach`. */
  ray(x: number, z: number, dx: number, dz: number, y: number, reach = 36): number | null { const L = hyp(dx, dz) || 1, ux = dx / L, uz = dz / L; let best = reach; for (const s of this.near(x + (ux * reach) / 2, z + (uz * reach) / 2, reach / 2)) { if (s.top < y) continue; const ex = s.bx - s.ax, ez = s.bz - s.az, det = ux * ez - uz * ex; if (Math.abs(det) < 1e-6 || ux * -ez + uz * ex > 0) continue; const px = s.ax - x, pz = s.az - z, t = (px * ez - pz * ex) / det, v = (px * uz - pz * ux) / det; if (t > .5 && t < best && v >= 0 && v <= 1) best = t; } return best < reach ? best : null; }
}

export function buildLamps(lamps: readonly Lamp[], w: Walls, ground: (x: number, z: number) => number | null): { lamps: LampRec[]; polar: Uint16Array } {
  const out: LampRec[] = [], polar = new Uint16Array(lamps.length * ANG), inv = new Float32Array(ANG);
  lamps.forEach((l, n) => {
    const h = Math.min(14, Math.max(2.6, l.height || 6)), g0 = ground(l.x, l.z) ?? l.y - h, y = l.y - g0 > 2 || l.y < g0 - 1 ? l.y : g0 + h; /* the map gives the height of the lantern itself; one well below the top surface hangs under a bridge */ let x = l.x, z = l.z; const near = w.near(x, z, REACH); inv.fill(1 / 80);
    // a lamp mapped a hair inside a wall is a wall lamp: bring it out
    let bd = 1e9, bs: Seg | null = null; for (const s of near) { const dx = s.bx - s.ax, dz = s.bz - s.az, L = hyp(dx, dz); if (L < .05) continue; const t = ((x - s.ax) * dx + (z - s.az) * dz) / (L * L); if (t < 0 || t > 1) continue; const d = ((x - s.ax) * -dz + (z - s.az) * dx) / L; if (d < .5 && d > -1.2 && Math.abs(d) < bd) { bd = Math.abs(d); bs = s; } } if (bs) { const dx = bs.bx - bs.ax, dz = bs.bz - bs.az, L = hyp(dx, dz), d = ((x - bs.ax) * -dz + (z - bs.az) * dx) / L, k = .85 - d; x += (-dz / L) * k; z += (dx / L) * k; }
    for (const s of near) {
      if (s.top < y - .5) continue; const dx = s.bx - s.ax, dz = s.bz - s.az, L = hyp(dx, dz); if (L < .05) continue; const nx = -dz / L, nz = dx / L, d = (x - s.ax) * nx + (z - s.az) * nz; if (d <= .02) continue; // only walls that face the lamp
      let a = Math.atan2(s.ax - x, s.az - z), b = Math.atan2(s.bx - x, s.bz - z); if (b < a) { const q = a; a = b; b = q; } if (b - a > Math.PI) { const q = a; a = b; b = q + 2 * Math.PI; }
      const k0 = Math.ceil((a / (2 * Math.PI) + .5) * ANG - .5), k1 = Math.floor((b / (2 * Math.PI) + .5) * ANG - .5); for (let k = k0; k <= k1; k++) { const th = ((k + .5) / ANG - .5) * 2 * Math.PI, v = -(Math.sin(th) * nx + Math.cos(th) * nz) / d, q = ((k % ANG) + ANG) % ANG; if (v > inv[q]) inv[q] = v; }
    }
    for (let k = 0; k < ANG; k++) polar[n * ANG + k] = toHalf(inv[k]);
    const c = l.colour ?? kelvin(l.kelvin || 3500), lum = c[0] * .2126 + c[1] * .7152 + c[2] * .0722, p = l.power > 4 ? l.power / 60 : l.power || 1, E = (1.45 * p * h * h * (h > 7 ? .85 : 1)) / lum; out.push({ x, y, z, r: c[0] * E, g: c[1] * E, b: c[2] * E, reach: REACH, down: h > 4 ? 1 : .55, size: .17 });
  });
  return { lamps: out, polar };
}
const openAt = (h: number, o: number, c: number): boolean => (h >= o && h < c) || h + 24 < c;
/** Light from shop windows and signs on the pavement, and metres to the kerb in the last channel. */
export function buildSpill(i: number, j: number, glows: readonly Glow[], kerbs: readonly Float32Array[], hour: number, kerbCache?: Uint8Array): Uint8Array {
  const o = new Uint8Array(SPILL * SPILL * 4), f = new Float32Array(SPILL * SPILL * 3), s = 256 / SPILL, X = i * 256, Z = j * 256, R = 10;
  for (const g of glows) {
    const k = openAt(hour, g.open, g.close) ? 1 : g.after; if (k < .004) continue; const L = hyp(g.x1 - g.x0, g.z1 - g.z0), n = Math.max(1, Math.min(6, Math.round(L / 1.2))), A = (L * g.h) / n, a0 = Math.max(0, Math.floor((Math.min(g.x0, g.x1) - R - X) / s)), a1 = Math.min(SPILL - 1, Math.ceil((Math.max(g.x0, g.x1) + R - X) / s)), b0 = Math.max(0, Math.floor((Math.min(g.z0, g.z1) - R - Z) / s)), b1 = Math.min(SPILL - 1, Math.ceil((Math.max(g.z0, g.z1) + R - Z) / s));
    const yh = g.h > 1 ? 1.25 : 2.6; for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const px = X + (a + .5) * s, pz = Z + (b + .5) * s, d0 = (px - g.x0) * g.nx + (pz - g.z0) * g.nz; if (d0 < -.3 || d0 > R) continue; let e = 0; for (let q = 0; q < n; q++) { const u = (q + .5) / n, dx = px - g.x0 - (g.x1 - g.x0) * u, dz = pz - g.z0 - (g.z1 - g.z0) * u, d2 = dx * dx + dz * dz + yh * yh, dd = Math.max(.05, d0 + .15); e += (dd * yh) / (d2 * d2); } const w = 1 - Math.min(1, Math.max(0, d0) / R) ** 2, m = e * A * k * w * .36, t = (b * SPILL + a) * 3; f[t] += g.c[0] * m; f[t + 1] += g.c[1] * m; f[t + 2] += g.c[2] * m; }
  }
  for (let t = 0; t < SPILL * SPILL; t++) { if (f[t * 3] + f[t * 3 + 1] + f[t * 3 + 2] === 0) continue; for (let c = 0; c < 3; c++) o[t * 4 + c] = Math.min(255, Math.sqrt(f[t * 3 + c] / 6) * 255 + .5); }
  if (kerbCache) { for (let t = 0; t < SPILL * SPILL; t++) o[t * 4 + 3] = kerbCache[t]; return o; }
  const D = new Float32Array(SPILL * SPILL).fill(6); for (const l of kerbs) for (let q = 0; q + 5 < l.length; q += 3) { const x0 = l[q], z0 = l[q + 2], x1 = l[q + 3], z1 = l[q + 5], dx = x1 - x0, dz = z1 - z0, LL = dx * dx + dz * dz || 1e-6, a0 = Math.max(0, Math.floor((Math.min(x0, x1) - 6 - X) / s)), a1 = Math.min(SPILL - 1, Math.ceil((Math.max(x0, x1) + 6 - X) / s)), b0 = Math.max(0, Math.floor((Math.min(z0, z1) - 6 - Z) / s)), b1 = Math.min(SPILL - 1, Math.ceil((Math.max(z0, z1) + 6 - Z) / s)); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const px = X + (a + .5) * s - x0, pz = Z + (b + .5) * s - z0, u = Math.min(1, Math.max(0, (px * dx + pz * dz) / LL)), ex = px - dx * u, ez = pz - dz * u, e = Math.sqrt(ex * ex + ez * ez), t = b * SPILL + a; if (e < D[t]) D[t] = e; } }
  for (let t = 0; t < SPILL * SPILL; t++) o[t * 4 + 3] = Math.round((D[t] / 6) * 255); return o;
}
/** Sky seen from each point of a coarse grid, as first-order spherical harmonics: the soft grey light in a London street. */
export function buildVis(i: number, j: number, tiles: readonly TileData[]): Uint8Array {
  const P = 24, N = VIS + P * 2, H = new Float32Array(N * N).fill(-50), X = i * 256 - P * STEP, Z = j * 256 - P * STEP;
  for (const t of tiles) for (const b of t.buildings) { const r = b.rings[0], n = r.length / 2, top = b.eaves + Math.max(0, b.ridge - b.eaves) * .5; let z0 = 1e9, z1 = -1e9; for (let k = 0; k < n; k++) { z0 = Math.min(z0, r[k * 2 + 1]); z1 = Math.max(z1, r[k * 2 + 1]); } for (let c = Math.max(0, Math.floor((z0 - Z) / STEP)); c <= Math.min(N - 1, Math.floor((z1 - Z) / STEP)); c++) { const zz = Z + (c + .5) * STEP, xs: number[] = []; for (let k = 0; k < n; k++) { const q = (k + 1) % n, a = r[k * 2 + 1], d = r[q * 2 + 1]; if (a > zz !== d > zz) xs.push(r[k * 2] + ((zz - a) / (d - a)) * (r[q * 2] - r[k * 2])); } xs.sort((a, d) => a - d); for (let k = 0; k + 1 < xs.length; k += 2) for (let a = Math.max(0, Math.ceil((xs[k] - X) / STEP - .5)); a <= Math.min(N - 1, Math.floor((xs[k + 1] - X) / STEP - .5)); a++) if (top > H[c * N + a]) H[c * N + a] = top; } }
  const o = new Uint8Array(VIS * VIS * VISY * 4), AZ = 12, dir = Array.from({ length: AZ }, (_, k) => [Math.sin((k + .5) * 2 * Math.PI / AZ), Math.cos((k + .5) * 2 * Math.PI / AZ)]), rad = [1.1, 2.1, 3.2, 4.5, 6, 8, 10.5, 14, 18.5, 23.5], NR = rad.length, W = 1 / AZ, val = new Float32Array(VIS * VIS * 4), ok = new Uint8Array(VIS * VIS);
  const off = dir.flatMap(([dx, dz]) => rad.map((q) => Math.round(dz * q) * N + Math.round(dx * q))), inv = rad.map((q) => 1 / (q * STEP)), look = new Float32Array(VIS * VIS * AZ * NR), high = new Float32Array(VIS * VIS).fill(-50);
  for (let c = 0; c < VIS; c++) for (let a = 0; a < VIS; a++) { const t = c * VIS + a, at = (c + P) * N + a + P; for (let k = 0; k < AZ * NR; k++) { const h = H[at + off[k]]; look[t * AZ * NR + k] = h; if (h > high[t]) high[t] = h; } }
  for (let y = 0; y < VISY; y++) {
    const Y = y * STEP + .5; for (let c = 0; c < VIS; c++) for (let a = 0; a < VIS; a++) {
      const t = c * VIS + a; if (H[(c + P) * N + a + P] > Y + 1) { ok[t] = 0; continue; } ok[t] = 1; if (high[t] <= Y) { val[t * 4] = 0; val[t * 4 + 1] = 1; val[t * 4 + 2] = 0; val[t * 4 + 3] = 1; continue; } let v0 = 0, vx = 0, vy = 0, vz = 0;
      for (let d = 0, p = t * AZ * NR; d < AZ; d++) { let tn = 0; for (let q = 0; q < NR; q++, p++) { const k = (look[p] - Y) * inv[q]; if (k > tn) tn = k; } const l = Math.sqrt(1 + tn * tn), s = tn / l, co = 1 / l, hz = Math.PI / 4 - Math.atan(tn) / 2 - (s * co) / 2; v0 += (1 - s) * W; vy += co * co * W; vx += dir[d][0] * hz * W * 2; vz += dir[d][1] * hz * W * 2; }
      val[t * 4] = vx; val[t * 4 + 1] = vy; val[t * 4 + 2] = vz; val[t * 4 + 3] = v0;
    }
    for (let pass = 0; pass < 4; pass++) { const add: number[] = []; for (let c = 0; c < VIS; c++) for (let a = 0; a < VIS; a++) { const t = c * VIS + a; if (ok[t]) continue; let m = 0; const s = [0, 0, 0, 0]; for (let dc = -1; dc <= 1; dc++) for (let da = -1; da <= 1; da++) { const p = a + da, q = c + dc; if (p < 0 || q < 0 || p >= VIS || q >= VIS || !ok[q * VIS + p]) continue; m++; for (let k = 0; k < 4; k++) s[k] += val[(q * VIS + p) * 4 + k]; } if (m) { for (let k = 0; k < 4; k++) val[t * 4 + k] = s[k] / m; add.push(t); } } for (const t of add) ok[t] = 1; }
    for (let t = 0; t < VIS * VIS; t++) { const q = (y * VIS * VIS + t) * 4, k = t * 4; if (!ok[t]) { o[q] = 128; o[q + 1] = 150; o[q + 2] = 128; o[q + 3] = 60; continue; } o[q] = Math.round((Math.max(-1, Math.min(1, val[k])) * .5 + .5) * 255); o[q + 1] = Math.round((val[k + 1] * .5 + .5) * 255); o[q + 2] = Math.round((Math.max(-1, Math.min(1, val[k + 2])) * .5 + .5) * 255); o[q + 3] = Math.round(val[k + 3] * 255); }
  }
  return o;
}
