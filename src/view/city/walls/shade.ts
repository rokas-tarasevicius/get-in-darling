import type { TileData } from '../../../contracts/tile';
import type { Found } from './runs';

/** Same grid as `buildVis` in `build/light.ts`: 64 x 64 points of 4 m, 16 levels of 4 m from 0.5 m above datum. */
const VIS = 64, LEVELS = 16, STEP = 4, AZ = 12, REACH = 12;
/**
 * It is dark under a bridge. The map of how much sky each point sees knows only buildings, so what lies below a deck is darkened here: the sky comes in at the
 * sides, less the wider and lower the bridge. A tunnel keeps a third of the light, for the lamps it has day and night.
 *
 * It is also dry there. Under open sky, however narrow the street, the sky overhead counts for at least as much as the sky all round; under a deck it is made
 * to count for clearly less, and the shader reads from that whether there is a roof (`roofless` in `core/glsl.ts`).
 */
/** A building over a street, as far as the light goes: `base` is its underside, `lit` when lights burn there day and night. */
export interface Cover { ring: ArrayLike<number>; base: number; lit: boolean }
export function underCover(vis: Uint8Array, t: TileData, f: Found, covers: readonly Cover[] = [], ground: (x: number, z: number) => number | null = () => null): Uint8Array {
  const T = f.under.tris; if (!T.length && !covers.length) return vis; const p = t.ground.position, C = new Float32Array(VIS * VIS).fill(1e9), ox = t.i * 256, oz = t.j * 256; let any = false;
  for (let i = 0; i < T.length; i += 3) {
    const [a, b, c] = [T[i] * 3, T[i + 1] * 3, T[i + 2] * 3], x = [p[a] - ox, p[b] - ox, p[c] - ox], z = [p[a + 2] - oz, p[b + 2] - oz, p[c + 2] - oz], y = (p[a + 1] + p[b + 1] + p[c + 1]) / 3, d = (z[1] - z[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (z[0] - z[2]); if (Math.abs(d) < 1e-6) continue;
    const i0 = Math.max(0, Math.floor(Math.min(...x) / STEP)), i1 = Math.min(VIS - 1, Math.floor(Math.max(...x) / STEP)), j0 = Math.max(0, Math.floor(Math.min(...z) / STEP)), j1 = Math.min(VIS - 1, Math.floor(Math.max(...z) / STEP));
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) { const px = (k + .5) * STEP, pz = (j + .5) * STEP, u = ((z[1] - z[2]) * (px - x[2]) + (x[2] - x[1]) * (pz - z[2])) / d, v = ((z[2] - z[0]) * (px - x[2]) + (x[0] - x[2]) * (pz - z[2])) / d; if (u >= -.01 && v >= -.01 && u + v <= 1.01) { C[j * VIS + k] = Math.min(C[j * VIS + k], y); any = true; } }
  }
  const bare = new Uint8Array(VIS * VIS), glow = new Uint8Array(VIS * VIS), inside = (r: ArrayLike<number>, x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
  for (const q of covers) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < q.ring.length; i += 2) { x0 = Math.min(x0, q.ring[i]!); x1 = Math.max(x1, q.ring[i]!); z0 = Math.min(z0, q.ring[i + 1]!); z1 = Math.max(z1, q.ring[i + 1]!); }
    for (let j = Math.max(0, Math.floor((z0 - oz) / STEP)); j <= Math.min(VIS - 1, Math.floor((z1 - oz) / STEP)); j++) for (let k = Math.max(0, Math.floor((x0 - ox) / STEP)); k <= Math.min(VIS - 1, Math.floor((x1 - ox) / STEP)); k++) {
      let n = 0; for (const u of [.2, .5, .8]) for (const v of [.2, .5, .8]) if (inside(q.ring, ox + (k + u) * STEP, oz + (j + v) * STEP)) n++; if (n < 5) continue; const y = ground(ox + (k + .5) * STEP, oz + (j + .5) * STEP); if (y === null || q.base - y < 2.2) continue;
      const c = j * VIS + k; C[c] = Math.min(C[c]!, q.base); bare[c] = 1; if (q.lit) glow[c] = 1; any = true;
    }
  }
  if (!any) return vis; const roofs = f.runs.filter((r) => r.kind === 'tunnel'), lit = new Uint8Array(VIS * VIS); for (const r of roofs) for (let i = 0; i < r.x.length; i++) for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const k = Math.floor((r.x[i] - ox) / STEP) + di, j = Math.floor((r.z[i] - oz) / STEP) + dj; if (k >= 0 && j >= 0 && k < VIS && j < VIS) lit[j * VIS + k] = 1; }
  // a tunnel is hardly wider than a cell, and its walls are in the ground: let its roof reach one cell further, or daylight and rain come through the sides
  const D = C.slice(); for (let j = 0; j < VIS; j++) for (let k = 0; k < VIS; k++) if (lit[j * VIS + k] && D[j * VIS + k] > 1e8) for (let b = Math.max(0, j - 1); b <= Math.min(VIS - 1, j + 1); b++) for (let a = Math.max(0, k - 1); a <= Math.min(VIS - 1, k + 1); a++) if (lit[b * VIS + a]) C[j * VIS + k] = Math.min(C[j * VIS + k], D[b * VIS + a]);
  for (let c = 0; c < VIS * VIS; c++) if (glow[c]) lit[c] = 1;
  for (let j = 0; j < VIS; j++) for (let k = 0; k < VIS; k++) {
    const roof = C[j * VIS + k]; if (roof > 1e8) continue; const out: number[] = []; for (let q = 0; q < AZ; q++) { const s = Math.sin((q * Math.PI * 2) / AZ), c = Math.cos((q * Math.PI * 2) / AZ); let r = 1; for (; r < REACH; r++) { const a = Math.round(k + s * r), b = Math.round(j + c * r); if (a < 0 || b < 0 || a >= VIS || b >= VIS || C[b * VIS + a] > 1e8) break; } out.push((r - .5) * STEP); }
    for (let l = 0; l < LEVELS; l++) { const low = l * STEP + .5; if (roof - low <= (lit[j * VIS + k] ? -.6 : 0)) break; const h = Math.max(0, roof - low) + 1.8; let up = 0, all = 0; for (const r of out) { const q = h / Math.sqrt(h * h + r * r); up += (q * q) / AZ; all += q / AZ; } if (bare[j * VIS + k]) { const o = (l * VIS * VIS + j * VIS + k) * 4; vis[o] = vis[o + 2] = 128; vis[o + 1] = vis[o + 3] = 255; } /* the map of light took the building for one that stands on the ground */ const least = lit[j * VIS + k] ? .34 : .05, u = Math.max(least, up * .5), a = Math.max(least, all * .42), o = (l * VIS * VIS + j * VIS + k) * 4; for (const c of [0, 1, 2]) vis[o + c] = Math.round(127.5 + (vis[o + c] - 127.5) * (c === 1 ? u : a)); vis[o + 3] = Math.round(vis[o + 3] * a); vis[o + 1] = Math.min(vis[o + 1], Math.round(127.5 + vis[o + 3] * .5 * .5)); }
  }
  return vis;
}
