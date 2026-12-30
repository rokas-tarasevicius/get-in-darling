import earcut from 'earcut';
import type { Building } from '../../../contracts/tile';
import { F } from '../kit/geo';
import { hyp } from '../kit/rng';
import { colour, m, piece, skin, type Site, type Skin } from './kit';
import { wall } from './bridges';

/**
 * Waterloo International, where it strides over Westminster Bridge Road: a wide belt of ribbed concrete with the glass and blue steel of the train shed on top,
 * bare concrete and black hoardings below, and small white lamps on the dark ceiling. The map has these as five station buildings, two of them in the air.
 */
export const INTERNATIONAL: ReadonlySet<number> = new Set([4300508, 4276751, 4284670, 4260913, 4371779]);
const RIB: Skin = m('concrete', .86, .84, .78, .5), GROOVE: Skin = m('concrete', .30, .29, .27, .6), BARE: Skin = m('concrete', .62, .61, .58, .6), HOARD: Skin = m('metal-paint', .022, .023, .026, .3, .8), BLUE: Skin = { layer: 'metal-paint', tint: colour(0x2f6fa8, .8) as never, dirt: .3, rough: .7 }, CEILING: Skin = m('concrete', .26, .26, .25, .6);
const BELT = 2.7, SHED = 4.6;

export function international(site: Site, b: Building): void {
  const r = b.rings[0], n = r.length / 2, up = b.base > 7, base = up ? b.base : 9.2; let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += r[i * 2] * r[j * 2 + 1] - r[j * 2] * r[i * 2 + 1]; }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [p, q] = area < 0 ? [i, j] : [j, i], ax = r[p * 2], az = r[p * 2 + 1], dx = r[q * 2] - ax, dz = r[q * 2 + 1] - az, L = hyp(dx, dz); if (L < .4) continue; const parts = Math.max(1, Math.round(L / 18)), foot = (k: number): number => (b.foot?.[k] ?? b.base) - .3;
    for (let k = 0; k < parts; k++) { const s = (L * k) / parts, w = L / parts, x = ax + (dx / L) * s, z = az + (dz / L) * s, y0 = foot(p) + ((foot(q) - foot(p)) * s) / L, y1 = foot(p) + ((foot(q) - foot(p)) * (s + w)) / L;
      piece(site, x + (dx / L) * w * .5, z + (dz / L) * w * .5, base + BELT + SHED, (g, lod) => {
        g.push().wall(x - site.ox, 0, z - site.oz, dx / L, dz / L); g.uo = s;
        if (!up) { skin(g, BARE); wall(g, w, y0, base, y1, base, 0, .55, .7); if (lod < 2) { skin(g, HOARD); const h = Math.max(y0, y1) + 3.9; for (let c = .5; c + 3 < w; c += 4.4) g.rect(c, Math.max(y0, y1), Math.min(w - .3, c + 3.7), h, .04); } }
        skin(g, GROOVE); g.box(0, base, -.2, w, base + BELT, .02, F.pz | F.ny); if (lod === 2) { skin(g, { ...RIB, tint: [.62, .60, .56] }); g.rect(0, base + .1, w, base + BELT, .1); } else { skin(g, RIB); const c = Math.max(1, Math.round(w / .3)); for (let e = 0; e < c; e++) { const u = ((e + .5) * w) / c, wide = e % 8 === 7 ? .05 : .1; g.box(u - wide, base + .06, .02, u + wide, base + BELT - .05, .16, F.pz | F.px | F.nx | F.ny); } g.box(0, base + BELT - .05, 0, w, base + BELT + .1, .22, F.pz | F.py | F.ny); }
        const t = base + BELT; g.glass([.06, .075, .085], .12); g.rect(0, t + .1, w, t + SHED, -.5); skin(g, BLUE); g.box(0, t + SHED - .1, -.7, w, t + SHED + .1, -.3, F.pz | F.py | F.ny); if (lod < 2) { const c = Math.max(1, Math.round(w / 2.2)); for (let e = 0; e <= c; e++) { const u = (e * w) / c; g.box(Math.max(0, u - .05), t, -.5, Math.min(w, u + .05), t + SHED, -.32, F.pz | F.px | F.nx); } for (const y of [t + 1.5, t + 3]) g.box(0, y - .03, -.5, w, y + .03, -.4, F.pz | F.py | F.ny); }
        g.uo = 0; g.pop();
      }); }
  }
  let x = 0, z = 0; for (let i = 0; i < n; i++) { x += r[i * 2] / n; z += r[i * 2 + 1] / n; } const t = earcut(Array.from(r));
  piece(site, x, z, base + BELT + SHED, (g, lod) => {
    const sheet = (y: number, ny: 1 | -1, ao: number): void => { const id = Array.from({ length: n }, (_, i) => g.v(r[i * 2] - site.ox, y, r[i * 2 + 1] - site.oz, 0, ny, 0, r[i * 2], r[i * 2 + 1], ao)); for (let i = 0; i < t.length; i += 3) { const [a, c, d] = [t[i], t[i + 1], t[i + 2]], s = (r[c * 2 + 1] - r[a * 2 + 1]) * (r[d * 2] - r[a * 2]) - (r[c * 2] - r[a * 2]) * (r[d * 2 + 1] - r[a * 2 + 1]); if (s * ny >= 0) g.tri(id[a], id[c], id[d]); else g.tri(id[a], id[d], id[c]); } };
    skin(g, m('metal-panel', .5, .52, .54, .5)); sheet(base + BELT + SHED, 1, 1); if (!up) return; skin(g, CEILING); sheet(base + .02, -1, .4); if (lod === 2) return;
    // lamps on the ceiling, five metres apart
    const inside = (px: number, pz: number): boolean => { let c = false; for (let i = 0, j = n - 1; i < n; j = i++) if (r[i * 2 + 1] > pz !== r[j * 2 + 1] > pz && px < ((r[j * 2] - r[i * 2]) * (pz - r[i * 2 + 1])) / (r[j * 2 + 1] - r[i * 2 + 1]) + r[i * 2]) c = !c; return c; }; g.emit([.95, .97, 1], 16, 'always'); for (let a = -12; a <= 12; a++) for (let c = -12; c <= 12; c++) { const px = x + a * 5, pz = z + c * 5; if (inside(px, pz)) g.box(px - site.ox - .16, base - .05, pz - site.oz - .16, px - site.ox + .16, base + .01, pz - site.oz + .16, F.ny | F.px | F.nx | F.pz | F.nz); }
  });
  if (up) for (let a = -4; a <= 4; a++) for (let c = -4; c <= 4; c++) { const px = x + a * 11, pz = z + c * 11, gr = site.at(px, pz); let hit = false; for (let i = 0, j = n - 1; i < n; j = i++) if (r[i * 2 + 1] > pz !== r[j * 2 + 1] > pz && px < ((r[j * 2] - r[i * 2]) * (pz - r[i * 2 + 1])) / (r[j * 2 + 1] - r[i * 2 + 1]) + r[i * 2]) hit = !hit; if (hit && gr) site.lamps.push({ x: px, y: base - .3, z: pz, height: 5, kelvin: 4600, power: .8, ...((a + c) & 1 ? { colour: [.5, .14, 1] } : {}) }); }
}
