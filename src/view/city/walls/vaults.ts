import type { Geo } from '../kit/geo';
import { hyp } from '../kit/rng';
import { m, piece, rise, skin, type Lod, type P2, type Site, type Skin } from './kit';
import { arched, ringOf } from './rail';
import type { Run } from './runs';

/**
 * Railway bridges that are not girders but brick barrels: Great Suffolk Street, the long tunnel of Bermondsey Street under London Bridge station, and the lanes
 * under the line into Waterloo. The map gives two edges of the deck and the walls between them; here the edges become brick with an arch in it, and a vault runs
 * from one to the other.
 */
type Box = readonly [x0: number, z0: number, x1: number, z1: number];
const ZONES: readonly Box[] = [[1862, 136, 1892, 156], [3130, -72, 3182, 40], [938, 545, 962, 625]];
const BRICK: Skin = m('brick-stock', .66, .60, .53, .85), RING: Skin = m('brick-dark', 1.9, 1.55, 1.5, .6);
const inZone = (x: number, z: number): boolean => ZONES.some(([a, b, c, d]) => x > a && x < c && z > b && z < d);
interface End { a: P2; b: P2; lo: number; hi: number; in: number }
export interface Vault { p: End; q: End; ground: number }

const endOf = (r: Run): End => { const n = r.x.length - 1; return { a: [r.x[0], r.z[0]], b: [r.x[n], r.z[n]], lo: Math.min(...r.lo), hi: Math.max(...r.hi), in: Math.min(...r.in) }; };
const mid = (e: End): P2 => [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
/** Pairs of deck edges that face away from each other over the same street. */
export function findVaults(site: Site, runs: readonly Run[]): { vaults: Vault[]; used: Set<Run> } {
  const S = runs.filter((r) => r.kind === 'span' && inZone(r.x[r.x.length >> 1], r.z[r.z.length >> 1]) && r.s[r.s.length - 1] > 5), used = new Set<Run>(), vaults: Vault[] = [];
  for (const r of S) { if (used.has(r)) continue; const p = endOf(r); let best: Run | null = null, d = 70; for (const o of S) { if (o === r || used.has(o)) continue; const q = endOf(o), ux = p.b[0] - p.a[0], uz = p.b[1] - p.a[1], vx = q.b[0] - q.a[0], vz = q.b[1] - q.a[1]; if ((ux * vx + uz * vz) / (hyp(ux, uz) * hyp(vx, vz)) > -.8) continue; const e = hyp(q.b[0] - p.a[0], q.b[1] - p.a[1]) + hyp(q.a[0] - p.b[0], q.a[1] - p.b[1]); if (e < d) { d = e; best = o; } }
    if (!best) continue; const q = endOf(best), [x, z] = mid(p), g = site.at(x, z), y = g && g.y < p.lo - 2 ? g.y : p.lo - 7; used.add(r); used.add(best); vaults.push({ p, q, ground: y }); }
  return { vaults, used };
}
/** Does a vault take the place of the flat ceiling here? */
export const under = (v: readonly Vault[], x: number, z: number): boolean => v.some(({ p, q }) => { const R: P2[] = [p.a, p.b, q.a, q.b]; let s = 0; for (let i = 0; i < 4; i++) { const [ax, az] = R[i], [bx, bz] = R[(i + 1) % 4], c = (bx - ax) * (z - az) - (bz - az) * (x - ax); if (Math.abs(c) < .5) continue; if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } return true; });

export function vault(site: Site, { p, q, ground }: Vault): void {
  const W = Math.min(hyp(p.b[0] - p.a[0], p.b[1] - p.a[1]), hyp(q.b[0] - q.a[0], q.b[1] - q.a[1])), half = W / 2, crown = Math.min(p.lo, q.lo) + .1, up = Math.min(half * .82, crown - ground - 1.9), spring = crown - up;
  const [mx, mz] = [(p.a[0] + p.b[0] + q.a[0] + q.b[0]) / 4, (p.a[1] + p.b[1] + q.a[1] + q.b[1]) / 4]; piece(site, mx, mz, crown, (g, lod) => barrel(g, lod, site, p, q, half, spring, up));
  for (const e of [p, q]) { const [x, z] = mid(e), dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], w = hyp(dx, dz); piece(site, x, z, e.hi, (g, lod) => { g.push().wall(e.a[0] - site.ox, 0, e.a[1] - site.oz, dx / w, dz / w); const n = lod === 0 ? 22 : lod === 1 ? 12 : 7, a = .02, b = w - .02; skin(g, BRICK); arched(g, 0, w, a, b, () => spring - .3, spring, up, () => e.hi, n); ringOf(g, RING, BRICK, a, b, spring - .3, spring, up, .5, n, lod === 2 ? 0 : .5); skin(g, m('stone-smooth', .6, .58, .54, .9)); g.box(0, e.in - .3, 0, w, e.in - .08, .14); g.box(0, e.hi, -.34, w, e.hi + .14, .1); g.pop(); }); }
}
function barrel(g: Geo, lod: Lod, site: Site, p: End, q: End, half: number, spring: number, up: number): void {
  const n = lod === 0 ? 20 : lod === 1 ? 10 : 6, L = Math.max(1, hyp(q.b[0] - p.a[0], q.b[1] - p.a[1])), cuts = [0, Math.min(.3, 4 / L), .5, 1 - Math.min(.3, 4 / L), 1], dark = [.62, .34, .24, .34, .62], at = (i: number, t: number): { x: number; y: number; z: number; o: number } => { const o = -Math.cos((i / n) * Math.PI), f = (o + 1) / 2, A = [p.a[0] + (p.b[0] - p.a[0]) * f, p.a[1] + (p.b[1] - p.a[1]) * f], B = [q.b[0] + (q.a[0] - q.b[0]) * f, q.b[1] + (q.a[1] - q.b[1]) * f]; return { x: A[0] + (B[0] - A[0]) * t - site.ox, z: A[1] + (B[1] - A[1]) * t - site.oz, y: spring + rise(o * half, half, up), o }; };
  skin(g, BRICK); const cx = (p.b[0] - p.a[0]) / (2 * half), cz = (p.b[1] - p.a[1]) / (2 * half); let arc = 0;
  for (let i = 0; i < n; i++) { const a = at(i, .5), b = at(i + 1, .5), l = hyp((b.o - a.o) * half, b.y - a.y), ox = (b.y - a.y) / l, oy = -((b.o - a.o) * half) / l; /* points down and to the middle */ for (let k = 0; k < 4; k++) { const v = [at(i, cuts[k]), at(i, cuts[k + 1]), at(i + 1, cuts[k + 1]), at(i + 1, cuts[k])], c = [0, 1, 1, 0], id = v.map((e, j) => g.v(e.x, e.y, e.z, ox * cx, oy, ox * cz, cuts[k + c[j]] * L, arc + (j > 1 ? l : 0), dark[k + c[j]])); const [A, B, C] = v, nx = (B.y - A.y) * (C.z - A.z) - (B.z - A.z) * (C.y - A.y), ny = (B.z - A.z) * (C.x - A.x) - (B.x - A.x) * (C.z - A.z), nz = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x); if (nx * ox * cx + ny * oy + nz * ox * cz > 0) { g.tri(id[0], id[1], id[2]); g.tri(id[0], id[2], id[3]); } else { g.tri(id[0], id[2], id[1]); g.tri(id[0], id[3], id[2]); } } arc += l; }
}
