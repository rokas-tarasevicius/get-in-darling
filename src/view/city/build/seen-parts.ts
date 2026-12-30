import type { Thing, Upright } from '../../../contracts/front';
import { F, type Geo } from '../kit/geo';
import type { RGB } from '../kit/mats';
import { light, paint } from './houses';
import { collar, pilaster, skin, type Lod, type Skin } from './parts';

/** The big parts of a measured front: columns with their real depth, arches of wedge stones, strings across the street, folded glass. Same frame as `seen.ts`. */

const near = F.pz | F.px | F.nx, all = F.all & ~F.nz;

/** A turned shape of which only the part in front of the wall is made. `reach` is half the angle that shows. */
function turned(g: Geo, pts: readonly (readonly [number, number])[], n: number, x: number, z: number, reach: number, flutes = 0): void {
  const N = Math.max(4, Math.ceil((n * reach) / Math.PI)), id: number[][] = pts.map(([r, y], j) => {
    const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], dy = b[1] - a[1], dr = b[0] - a[0], l = Math.sqrt(dy * dy + dr * dr) || 1, nr = dy / l, ny = -dr / l;
    return Array.from({ length: N + 1 }, (_, i) => { const t = -reach + (2 * reach * i) / N, s = Math.sin(t), c = Math.cos(t); return g.v(x + s * r, y, z + c * r, s * nr, ny, c * nr, t * r, y, flutes && i % 2 ? g.ao * .58 : g.ao); });
  });
  for (let j = 0; j + 1 < id.length; j++) for (let i = 0; i < N; i++) { g.tri(id[j][i], id[j][i + 1], id[j + 1][i + 1]); g.tri(id[j][i], id[j + 1][i + 1], id[j + 1][i]); }
}

/** A column or a pilaster as far out as it was measured. `free`: the wall behind it stands back, so all of it shows. */
export function column(g: Geo, lod: Lod, u: Upright, s: Skin, free: boolean): void {
  const { x, w, y0, y1 } = u, tall = y1 - y0, round = u.kind === 'column', R = w / 2, order = u.order ?? (tall > 5 ? (round ? 'ionic' : 'corinthian') : round && w < .16 ? 'plain' : 'tuscan'), out = u.out ?? (round ? R * 1.32 : .13); if (tall < .3) return;
  if (!round && order === 'corinthian') { pilaster(g, lod, x, w, y0, y1, out, s, false, !!u.fluted); return; }
  skin(g, s); const zc = round ? out - R : 0, bare = order === 'plain', base = bare ? 0 : w * .42, cap = bare ? 0 : order === 'corinthian' ? w * 1.02 : order === 'ionic' ? w * .56 : w * .42, yb = y0 + base, yc = y1 - cap;
  const zb = free || zc > R ? zc - R : 0, block = (h: number, a: number, b: number): void => g.box(x - h, a, Math.min(zb, zc - (free ? h : 0)), x + h, b, round ? zc + h : out + h - R, free ? F.all : all);
  if (lod === 2) { g.box(x - R * .94, y0, free ? zc - R * .9 : 0, x + R * .94, y1, round ? zc + R * .88 : out, free ? F.all : near); return; }
  const reach = free || zc > R * .92 ? Math.PI : Math.acos(Math.max(-1, Math.min(1, -zc / R))), n = lod ? 9 : w > .6 ? 26 : 16;
  if (round) { const M = lod ? [0, 1] : [0, .34, .68, 1], thin = [1, .985, .935, .86], q = M.map((t, i): [number, number] => [R * (lod ? (i ? .86 : 1) : thin[i]), yb + (yc - yb) * t]); turned(g, q, u.fluted && lod === 0 ? 48 : n, x, zc, reach, u.fluted && lod === 0 ? 24 : 0); }
  else { g.box(x - R, yb, 0, x + R, yc, out, near); if (u.fluted && lod === 0) for (let i = 0; i < 6; i++) { const a = x - R * .84 + (i * R * 1.68) / 6, f = (R * 1.68) / 6; g.rect(a + f * .2, yb + .1, a + f * .5, yc - .1, out + .002, .46, .4); g.rect(a + f * .5, yb + .1, a + f * .8, yc - .1, out + .002, .88, .8); } }
  const ring = (pts: readonly (readonly [number, number])[]): void => { if (round) turned(g, pts, n, x, zc, reach); else collar(g, pts.map(([r, y]) => [r - R, y] as const), x - R, x + R, out); };
  if (!bare) {
    block(R * 1.36, y0, y0 + w * .16); const b = y0 + w * .16; ring(lod ? [[R * 1.3, b], [R * 1.05, yb]] : [[R * 1.24, b], [R * 1.33, b + w * .04], [R * 1.33, b + w * .07], [R * 1.22, b + w * .10], [R * 1.08, b + w * .115], [R * 1.07, b + w * .15], [R * 1.17, b + w * .175], [R * 1.17, b + w * .205], [R * 1.05, b + w * .235], [R, yb]]);
    const t = R * .86; if (order === 'tuscan') { ring(lod ? [[t, yc], [R * 1.16, y1 - w * .13]] : [[t, yc], [t * 1.1, yc + w * .03], [t * 1.1, yc + w * .06], [t, yc + w * .08], [t, yc + w * .16], [t * 1.12, yc + w * .19], [R * 1.17, y1 - w * .13]]); block(R * 1.24, y1 - w * .13, y1); }
    else if (order === 'ionic') {
      ring([[t, yc], [t * 1.09, yc + w * .04], [t * 1.09, yc + w * .07], [t, yc + w * .1], [R * 1.12, yc + w * .3]]); const zf = round ? zc + R * 1.02 : out + .04, zr = free ? zc - R * 1.02 : 0, r = R * .46, yv = yc + w * .2; g.box(x - R * 1.02, yv + r * .1, zr, x + R * 1.02, yv + r, zf - .03, free ? F.all : all);
      for (const d of [-1, 1]) { const cx = x + d * R * .98; g.push().move(cx, yv, 0).rotX(Math.PI / 2); const k = lod ? 8 : 16; g.lathe([[r, zr], [r * .8, (zr + zf) / 2], [r, zf - .02], [r * .86, zf], [r * .74, zf], [r * .66, zf - .03], [r * .52, zf - .03], [r * .46, zf + .005], [r * .3, zf + .01], [r * .24, zf - .02], [r * .14, zf + .02], [0, zf + .03]].slice(0, lod ? 4 : 12) as [number, number][], k); if (lod) g.lathe([[r * .86, zf], [0, zf + .02]], k); g.pop(); }
      block(R * 1.2, y1 - w * .11, y1);
    } else { // Corinthian: a bell, two rows of leaves that curl outwards, scrolls at the corners
      ring([[t, yc], [t * 1.07, yc + w * .03], [t * 1.07, yc + w * .06], [t, yc + w * .08], [t * 1.04, yc + w * .6], [R * 1.22, y1 - w * .13]]);
      if (lod === 0) for (let row = 0; row < 2; row++) for (let i = 0; i < 8; i++) { const a = ((i + row * .5) * Math.PI) / 4; let v = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(v) > reach) continue; if (!v) v = 1e-4; const y = yc + w * (.08 + row * .3), h = w * .36, L = R * .3, k = t * 1.02; g.push().move(x, 0, zc).rotY(v); g.poly([[-L, y, k], [L, y, k], [L * .95, y + h * .7, k + .05], [-L * .95, y + h * .7, k + .05]]); g.poly([[-L * .95, y + h * .7, k + .05], [L * .95, y + h * .7, k + .05], [L * .4, y + h, k + R * .3], [-L * .4, y + h, k + R * .3]]); const ao = g.ao; g.ao = ao * .45; g.poly([[-L * .4, y + h, k + R * .3], [L * .4, y + h, k + R * .3], [L * .5, y + h * .72, k + .03], [-L * .5, y + h * .72, k + .03]]); g.ao = ao; g.pop(); }
      if (lod === 0) for (const d of [-1, 1]) g.box(x + d * R * 1.05 - R * .15, y1 - w * .36, 0, x + d * R * 1.05 + R * .15, y1 - w * .13, (round ? zc + R * 1.12 : out + .06), all); block(R * 1.28, y1 - w * .13, y1);
    }
  }
  if (u.blocks && u.blocks > yb) { const c = Math.max(.34, Math.min(.72, w * .62)), k = Math.max(1, Math.round((Math.min(u.blocks, yc) - yb) / c)), p = (Math.min(u.blocks, yc) - yb) / k, h = R * 1.16; for (let i = 0; i < k; i++) { const a = yb + i * p, b = a + p * .64; if (lod === 0) g.bevel(x - h, a, Math.min(zb, zc - (free ? h : 0)), x + h, b, round ? zc + h : out + h - R, .035, true); else block(h, a, b); } }
}

/** A ring over an opening: a smooth moulding, or wedge stones with deep joints and a keystone. */
export function arch(g: Geo, lod: Lod, q: Thing, s: Skin): void {
  const { x, y, w, h } = q, r = Math.min(h, w / 2 - .001), R = (w * w * .25 + r * r) / (2 * r), ph = Math.asin(Math.min(1, w / 2 / R)), d = q.out ?? .06, t = q.ring ?? .2, cy = y + r - R, P = (a: number, e: number): [number, number] => [x + Math.sin(a) * (R + e), cy + Math.cos(a) * (R + e)]; skin(g, s);
  const slice = (a0: number, a1: number, e0: number, e1: number, z: number, sides: boolean): void => { const [ax, ay] = P(a0, e0), [bx, by] = P(a1, e0), [cx, cy_] = P(a1, e1), [ex, ey] = P(a0, e1); g.poly([[ax, ay, z], [bx, by, z], [cx, cy_, z], [ex, ey, z]]); if (!sides) return; const ao = g.ao; g.ao = ao * .5; g.poly([[ax, ay, 0], [bx, by, 0], [bx, by, z], [ax, ay, z]]); g.ao = ao; g.poly([[ex, ey, z], [cx, cy_, z], [cx, cy_, 0], [ex, ey, 0]]); };
  if (!q.wedges || lod === 2) { const n = lod === 0 ? 14 : lod === 1 ? 7 : 4; for (let i = 0; i < n; i++) slice(-ph + (2 * ph * i) / n, -ph + (2 * ph * (i + 1)) / n, 0, t, d, lod < 2); }
  else {
    const n = q.wedges | 1, gap = .035 / (R + t * .5), mid = n >> 1; for (let i = 0; i < n; i++) {
      const key = q.keystone && i === mid, a0 = -ph + (2 * ph * i) / n + (i ? gap / 2 : 0), a1 = -ph + (2 * ph * (i + 1)) / n - (i < n - 1 ? gap / 2 : 0), e0 = key ? -t * .16 : 0, e1 = key ? t * 1.18 : t, z = d + (key ? Math.max(.05, d * .5) : 0), v = lod ? 0 : .028, dv = v / (R + t * .5); if (lod) { slice(a0, a1, e0, e1, z, true); continue; }
      // the face, a chamfer all round it, and the sides down into the joint
      slice(a0 + dv, a1 - dv, e0 + v, e1 - v, z, false); const O = [P(a0, e0), P(a1, e0), P(a1, e1), P(a0, e1)], I = [P(a0 + dv, e0 + v), P(a1 - dv, e0 + v), P(a1 - dv, e1 - v), P(a0 + dv, e1 - v)], zz = z - v, ao = g.ao; for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; g.poly([[O[k][0], O[k][1], zz], [O[m][0], O[m][1], zz], [I[m][0], I[m][1], z], [I[k][0], I[k][1], z]]); g.ao = ao * (k === 2 ? .9 : k ? .14 : .42); g.poly([[O[k][0], O[k][1], 0], [O[m][0], O[m][1], 0], [O[m][0], O[m][1], zz], [O[k][0], O[k][1], zz]]); g.ao = ao; }
    }
    if (lod === 0) { const ao = g.ao; g.ao = ao * .3; for (let i = 0; i < 12; i++) slice(-ph + (ph * i) / 6, -ph + (ph * (i + 1)) / 6, .005, t - .005, .006, false); g.ao = ao; }
  }
}

/** Paper lanterns or bulbs on a wire from this wall to the one opposite. */
export function garland(g: Geo, lod: Lod, q: Thing, across: number): void {
  const L = q.out ?? across, sag = Math.max(.02, q.h), paper = q.w >= .15, n = Math.max(1, Math.round(q.n ?? L / (paper ? q.w * 1.35 : .45))), Y = (z: number): number => q.y - sag * 4 * (z / L) * (1 - z / L), wire = lod === 0 ? 10 : lod === 1 ? 5 : 0; g.mat('black-rubber'); for (let i = 0; i < wire; i++) { const a = (L * i) / wire, b = (L * (i + 1)) / wire; g.bar(q.x, Y(a), a, q.x, Y(b), b, .006, 3); }
  const c = light(q.colour ?? (paper ? '#c8261c' : '#ffd9a0')), tint: RGB = paint('plain', c, .1).tint;
  for (let i = 0; i < n; i++) {
    const z = (L * (i + .5)) / n, y = Y(z), r = q.w / 2; if (!paper) { g.emit([1, .62, .28], 6, 'night'); if (lod === 0) g.lathe([[0, y - .085], [.028, y - .05], [.013, y - .012]], 5, q.x, z); else g.box(q.x - .02 * lod, y - .07, z - .02 * lod, q.x + .02 * lod, y - .03, z + .02 * lod); continue; }
    // the paper glows when the lamp inside is lit; gold rims and a tassel
    const top = y - .05, H = q.w * 1.02, k = lod === 0 ? 10 : lod === 1 ? 6 : 4; g.layer('plain', { tint, rough: .8, dirt: .1 }).flood(1); g.lathe(lod === 0 ? [[r * .42, top - H], [r * .8, top - H * .88], [r, top - H * .62], [r, top - H * .38], [r * .8, top - H * .12], [r * .42, top]] : [[r * .4, top - H], [r, top - H * .5], [r * .4, top]], k, q.x, z);
    if (lod < 2) { g.layer('plain', { tint: [.62, .36, .06], rough: .6, dirt: .1 }).flood(.6); g.lathe([[0, top - H - .035], [r * .44, top - H - .03], [r * .44, top - H + .01]], k, q.x, z); g.lathe([[r * .44, top - .01], [r * .44, top + .03], [0, top + .035]], k, q.x, z); if (lod === 0) g.box(q.x - .012, top - H - .22, z - .012, q.x + .012, top - H - .03, z + .012, F.all & ~F.py); }
  }
}

/** A screen of glass and metal folded into points, in one row or in several that are shifted against each other. */
export function folded(g: Geo, lod: Lod, q: Thing, frame: RGB): void {
  const n = Math.max(1, q.folds ?? Math.round(q.w / 1.2)), rows = Math.max(1, q.n ?? 1), p = q.w / n, h = q.h / rows, d = lod === 2 ? .12 : q.out ?? p * .4, x0 = q.x - q.w / 2, x1 = q.x + q.w / 2, back = -.02, metal = (): void => { g.layer('metal-panel', { tint: q.colour ? paint('metal-panel', light(q.colour)).tint : [.62, .65, .68], rough: .45, metal: .55, dirt: .2 }); }, lid = (x: number): number => Math.max(x0, Math.min(x1, x));
  if (rows === 1) { for (let i = 0; i < n; i++) { const a = x0 + i * p, m = a + p / 2, b = a + p; g.glass([.05, .06, .065], .05); g.poly([[a, q.y, .02], [m, q.y, d], [m, q.y + h, d], [a, q.y + h, .02]]); g.poly([[m, q.y, d], [b, q.y, .02], [b, q.y + h, .02], [m, q.y + h, d]]); if (lod < 2) { g.layer('metal-panel', { tint: frame, rough: .7, dirt: .2 }); g.bar(m, q.y, d, m, q.y + h, d, .025, 4); g.bar(a, q.y, .03, a, q.y + h, .03, .025, 4); g.poly([[a, q.y + h, .02], [m, q.y + h, d], [b, q.y + h, .02]]); g.ao = .5; g.poly([[b, q.y, .02], [m, q.y, d], [a, q.y, .02]]); g.ao = 1; } } return; }
  for (let j = 0; j < rows; j++) for (let i = j % 2 ? -1 : 0; i < n; i++) {
    // a tall pane stands out, metal slopes back from its head to the foot of the pane above, and glass runs from its sides to the wall
    const c = x0 + (i + .5 + (j % 2) * .5) * p, y = q.y + j * h, a = lid(c - p * .2), b = lid(c + p * .2), l = lid(c - p * .5), r = lid(c + p * .5), yt = y + h * .78, ym = y + h * .42, yn = Math.min(q.y + q.h, y + h * 1.32); if (r - l < p * .3) continue;
    g.glass([.045, .052, .055], .06); if (b - a > .05) g.rect(a, y, b, yt, d); g.poly([[l, ym, back], [a, y, d], [a, yt, d]]); g.poly([[b, y, d], [r, ym, back], [b, yt, d]]); metal(); g.poly([[a, yt, d], [b, yt, d], [b, yn, back], [a, yn, back]]); g.poly([[l, ym, back], [a, yt, d], [a, yn, back]]); g.poly([[b, yt, d], [r, ym, back], [b, yn, back]]); if (lod === 2) continue;
    g.ao = .45; g.poly([[b, y, d], [a, y, d], [a, y - h * .2, back], [b, y - h * .2, back]]); g.ao = 1; if (lod === 0) { g.layer('metal-panel', { tint: frame, rough: .7, dirt: .2 }); for (const v of [a, b]) g.bar(v, y, d, v, yt, d, .018, 4); for (const v of [y, yt]) g.bar(a, v, d, b, v, d, .018, 4); }
  }
  g.ao = 1;
}
