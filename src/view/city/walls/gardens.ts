import { GroundMat } from '../../../contracts/tile';
import { F, type Geo } from '../kit/geo';
import type { RGB } from '../kit/mats';
import { hash, Rng } from '../kit/rng';
import { bays, box2, extrude, joints, legs, m, on, pierced, skin, stand, type Lod, type P2, type Site, type Skin } from './kit';
import { trefoil } from './parapets';
import type { Run } from './runs';

/** Garden, yard and area walls. What they are made of goes by district, then by plot. */
interface Look { wall: Skin; cap: Skin; piers: number; high?: number; kind?: 'palace' | 'pancras' | 'stone' }
const STOCK: Skin = m('brick-stock', .82, .74, .64, .62), DARK: Skin = m('brick-stock', .5, .45, .41, .75), RED: Skin = m('brick-red', .9, .84, .78, .55), YORK: Skin = m('stone-smooth', .6, .58, .54, .85), PORT: Skin = m('stone-smooth', .95, .94, .9, .7), CONC: Skin = m('concrete', .95, .95, .93, .42);
const stucco = (r: Rng): Skin => ({ layer: 'stucco', tint: r.pick([[.86, .85, .8], [.92, .89, .8], [.78, .77, .74]] as RGB[]), dirt: r.r(.3, .6) });
/** The middle of Grosvenor Place from Hyde Park Corner down to Lower Grosvenor Place. The King's garden begins at its east side. */
const GROSVENOR: readonly P2[] = [[-1577, 292], [-1561, 325], [-1485, 397], [-1413, 473], [-1351, 554], [-1313, 616], [-1288, 661], [-1260, 676]];
/** Is this the wall round the garden of Buckingham Palace? Brick, spiked and wired, all the way round: along Constitution Hill, down Grosvenor Place and back by the Mews. */
export function palace(x: number, z: number): boolean {
  if (x > -925 || z < 90 || z > 1010 || (z < 214 && x < -1460)) return false;
  let i = GROSVENOR.findIndex((p) => p[1] > z); if (i === 0) return x > GROSVENOR[0][0]; if (i < 0) return x > GROSVENOR[GROSVENOR.length - 1][0];
  const a = GROSVENOR[--i], b = GROSVENOR[i + 1]; return x > a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]);
}
function look(site: Site, x: number, z: number, h: number, plaza: boolean): Look {
  if (h > 1.6 && palace(x, z)) return { wall: { ...STOCK, tint: [.78, .69, .55], dirt: .7 }, cap: YORK, piers: 0, high: z < 330 && x > -1400 ? 2.5 : 3.35, kind: 'palace' }; // Buckingham Palace garden
  if (x > -1960 && x < -1340 && z > -70 && z < 330) return { wall: m('stone-ashlar', .62, .6, .55, .4), cap: m('stone-smooth', .66, .64, .6, .4), piers: 0, high: 1.15 }; // round the Hyde Park Corner underpass
  if (x > 225 && x < 310 && z > 334 && z < 480) return { wall: m('stone-ashlar', .8, .72, .56, .55), cap: m('stone-smooth', .78, .7, .56, .5), piers: 0, high: .9 }; // New Palace Yard: the plinth of the railings under Big Ben
  if (x > 550 && x < 700 && z > 690 && z < 962 && h > 1.2) return { wall: { ...RED, tint: [.55, .44, .4], dirt: .8 }, cap: YORK, piers: 0, high: 2.6 }; // Lambeth Palace
  if (x > 20 && x < 215 && z > -2905 && z < -2780 && h > 1.2) return { wall: RED, cap: { ...YORK, tint: [.62, .50, .40] }, piers: 0, high: 2.75, kind: 'pancras' }; // St Pancras on the Euston Road
  const by = site.beside(x, z); if (plaza || by === 'public') return hash(Math.floor(x / 120), Math.floor(z / 120), 12) < .45 && !plaza ? { wall: m('stone-ashlar', .86, .85, .8, .5), cap: PORT, piers: 0, kind: 'stone' } : { wall: m('granite', .98, .96, .92, .3, 1.25), cap: m('granite', 1.12, 1.1, 1.05, .25, 1.2), piers: 0, kind: 'stone' }; if (by === 'office' && h < 1.5) return { wall: m('granite', .74, .74, .75, .25, .9), cap: m('granite', .86, .86, .87, .2, .8), piers: 0, kind: 'stone' }; // forecourts of offices: thin polished slabs
  const seed = Math.floor(hash(Math.floor(x / 34), Math.floor(z / 34), 61) * 1e6), r = new Rng(seed), white = x < -2700 && z < 900 || x < -900 && x > -2300 && z > 480 && z < 1500 || x < -3500 && z > 1500 && z < 2050, red = x < -1800 && z > 900 && z < 2700, east = x > 2700 || z > 1500 && x > 300;
  const q = r.f(); if (white && q < .55) { const s = stucco(r); return { wall: s, cap: s, piers: r.chance(.6) ? r.r(3, 4.4) : 0 }; } if (east && q < .2) return { wall: CONC, cap: CONC, piers: 0 }; if (red && q < .5) return { wall: RED, cap: r.chance(.6) ? RED : YORK, piers: r.r(3, 4) }; const s = q > .82 ? DARK : { ...STOCK, tint: [STOCK.tint[0] * r.r(.85, 1.15), STOCK.tint[1] * r.r(.85, 1.12), STOCK.tint[2] * r.r(.82, 1.1)] as RGB }; return { wall: s, cap: r.chance(.45) ? s : YORK, piers: r.chance(.65) ? r.r(2.8, 4.2) : 0 };
}
/** Walls on the map that no photograph of 2015 to 2026 shows: middle of the run, and how far round it. */
const NOT_THERE: readonly (readonly [x: number, z: number, r: number])[] = [[134.5, -2847, 5], [180, -2877.5, 5]];
export function garden(site: Site, r: Run): void {
  const mid = on(r, r.s[r.s.length - 1] / 2); if (NOT_THERE.some(([x, z, d]) => Math.abs(mid.x - x) + Math.abs(mid.z - z) < d) && mid.hi - mid.lo < 1.6) return;
  for (const l of legs(r)) {
    const p = on(r, (l.s0 + l.s1) / 2), h = p.hi - p.lo - .4, side = (d: number): number => { const a = on(r, l.s0), b = on(r, l.s1), q = Math.hypot(b.x - a.x, b.z - a.z) || 1; return site.at(p.x - ((b.z - a.z) / q) * d, p.z + ((b.x - a.x) / q) * d)?.mat ?? -1; }, L = look(site, p.x, p.z, h, side(1.4) === GroundMat.Plaza || side(-1.8) === GroundMat.Plaza || side(4) === GroundMat.Plaza), T = r.thick || .32, H = L.high && (h > 1.2 || L.high < 1.2) ? L.high : h, all = bays(l, L.kind === 'pancras' ? 3.7 : L.piers || 5.5);
    all.forEach(([u, v], i) => { const A = on(r, u), B = on(r, v), y0 = A.hi - h, y1 = B.hi - h; stand(site, r, u, v, y0, y1, Math.max(y0, y1) + H + .2, (g, lod, w) => {
      if (L.kind === 'pancras') { pancras(g, lod, w, T); return; }
      skin(g, L.wall); g.box(0, -.45, -T, w, H - .08, 0, F.pz | F.nz | (i === 0 ? F.nx : 0) | (i === all.length - 1 ? F.px : 0)); const same = L.cap === L.wall && L.wall.layer.startsWith('brick'); skin(g, L.cap); if (same) { g.ao = .92; g.box(0, H - .08, -T - .015, w, H + .03, .015, F.all & ~F.px & ~F.nx); g.ao = 1; } else extrude(g, lod === 2 ? [[.05, H - .08], [.05, H], [-T - .05, H], [-T - .05, H - .08]] : [[.045, H - .08], [.05, H - .02], [-T / 2, H + .05], [-T - .05, H - .02], [-T - .045, H - .08]], 0, w, lod < 2);
      if (lod < 2 && L.piers && H > .9) { skin(g, L.wall); const e = .11; g.box(-.23, -.45, -T - e, .23, H + .06, e, F.all & ~F.ny); skin(g, L.cap); g.bevel(-.28, H + .06, -T - e - .05, .28, H + .16, e + .05, .02, true); }
      if (L.kind === 'palace' && lod < 2) { skin(g, YORK); g.box(0, H - .42, -T - .03, w, H - .34, .03, F.pz | F.nz | F.py | F.ny); g.layer('metal-paint', { tint: [.04, .042, .045], rough: .8, dirt: .5 }); if (!lod) { const n = Math.round(w / .16); for (let k = 0; k < n; k++) { const x = ((k + .5) * w) / n; for (const s of [-1, 1]) g.bar(x, H + .02, -T / 2, x + s * .05, H + .24, -T / 2 + s * .10, .006, 3); } } for (const y of [.34, .5]) g.box(0, H + y, -T / 2 - .004, w, H + y + .008, -T / 2 + .004, F.pz | F.nz); if (i % 1 === 0) g.box(-.02, H, -T / 2 - .02, .02, H + .58, -T / 2 + .02, F.pz | F.nz | F.px | F.nx); }
      if (!lod && L.kind === 'stone' && L.wall.layer === 'granite') { const ys = H > 1.3 ? [.02, H * .34, H * .67] : [.02, H * .5]; joints(g, w, ys, 1.32, .004, H - .08, g.uo); g.push().move(w, 0, -T).rotY(Math.PI); joints(g, w, ys, 1.32, .004, H - .08, g.uo + w, -1); g.pop(); }
      if (!lod && L.wall.layer === 'concrete') { g.ao = .5; for (let x = 0; x < w; x += 1.22) g.rect(x - .005, -.3, x + .005, H - .1, .003); g.ao = 1; }
    }, T); });
  }
}
/** Rim of a fountain or an ornamental pool: a rolled kerb of granite. */
export function basin(site: Site, r: Run): void {
  const S: Skin = m('granite', 1.05, 1.02, .97, .3, 1.2); for (const l of legs(r, .5)) for (const [u, v] of bays(l, 2.4)) { const A = on(r, u), B = on(r, v); stand(site, r, u, v, A.hi, B.hi, Math.max(A.hi, B.hi) + .1, (g, lod, w) => { skin(g, S); const h = Math.max(.3, A.hi - A.lo); extrude(g, lod === 2 ? [[.06, -h], [.06, .02], [-.42, .02], [-.42, -.6]] : [[.04, -h], [.04, -.2], [.10, -.14], [.12, -.04], [.05, .03], [-.36, .04], [-.44, -.03], [-.42, -.12], [-.36, -.18], [-.36, -.6]], 0, w); if (!lod) { g.ao = .4; g.box(-.004, -h, -.36, .004, .036, .045, F.pz | F.py); g.ao = 1; } }, .42); }
}
/** The Midland Railway's terrace: red Nottingham brick under a gothic parapet of Ancaster stone. */
function pancras(g: Geo, lod: Lod, w: number, T: number): void {
  const S: Skin = { ...YORK, tint: [.58, .47, .37] }, half = -T / 2; skin(g, RED); g.box(0, -.4, -T, w, 1.72, 0, F.pz | F.nz); skin(g, S); extrude(g, [[.06, -.4], [.06, .26], [0, .34], [-T, .34], [-T - .06, .26], [-T - .06, -.4]], 0, w); extrude(g, [[0, 1.62], [.10, 1.74], [.14, 1.82], [.14, 1.92], [-T - .14, 1.92], [-T - .14, 1.82], [-T - .10, 1.74], [-T, 1.62]], 0, w); extrude(g, [[.05, 2.56], [.10, 2.62], [.10, 2.72], [.03, 2.80], [-T - .03, 2.80], [-T - .10, 2.72], [-T - .10, 2.62], [-T - .05, 2.56]], 0, w); g.box(-.3, 1.92, half - .2, .3, 2.6, half + .2, F.pz | F.nz | F.px | F.nx);
  if (lod === 2) { g.box(.3, 1.92, half - .06, w - .3, 2.56, half + .06, F.pz | F.nz); return; } const n = 4, q = (w - .6) / n, holes: P2[][] = []; for (let i = 0; i < n; i++) { const x = .3 + (i + .5) * q; holes.push(trefoil(x, 2.24, Math.min(.29, q * .42), lod ? 2 : 5)); if (i) for (const y of [2.05, 2.43]) holes.push([[x - q / 2 - .07, y], [x - q / 2, y - .07], [x - q / 2 + .07, y], [x - q / 2, y + .07]]); } pierced(g, box2(.3, 1.92, w - .3, 2.56), holes, half - .09, half + .09); if (!lod) joints(g, w, [2.0], w / 2, .145, 2.0, 0);
}

/** Clipped privet and yew: a dark body with leaves standing out of it. */
export function hedge(site: Site, r: Run): void {
  for (const l of legs(r)) for (const [u, v] of bays(l, 2.2)) { const A = on(r, u), B = on(r, v), h = A.hi - A.lo - .4, T = r.thick || .7; stand(site, r, u, v, A.hi - h, B.hi - h, A.hi + .1, (g, lod, w) => {
    const seed = Math.floor(hash(Math.round(A.x * 3), Math.round(A.z * 3), 9) * 1e6), k = hash(Math.floor(A.x / 40), Math.floor(A.z / 40), 3), body: Skin = m('grass', .30 + .16 * k, .43 + .16 * k, .28, .3); skin(g, body); g.ao = .75; if (lod === 2) { g.box(0, -.2, -T, w, h, 0, F.all & ~F.ny & ~F.px & ~F.nx); g.ao = 1; return; }
    // a lumpy skin: a grid of points pushed in and out
    const nx = lod ? 3 : 9, prof: P2[] = [[0, -.1], [.02, h * .3], [.03, h * .62], [-.01, h * .92], [-.12, h], [-T / 2, h + .03], [-T + .12, h], [-T + .01, h * .92], [-T - .03, h * .62], [-T - .02, h * .3], [-T, -.1]], bump = (i: number, j: number): number => (hash(Math.round((g.uo + (i * w) / nx) * 4), j, 77) - .5) * (lod ? .06 : .10), id: number[][] = [];
    for (let i = 0; i <= nx; i++) { const row: number[] = []; for (let j = 0; j < prof.length; j++) { const [z, y] = prof[j], p = prof[Math.max(0, j - 1)], q = prof[Math.min(prof.length - 1, j + 1)], dz = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dz, dy) || 1, b = i === 0 || i === nx ? 0 : bump(i, j); row.push(g.v((i * w) / nx, y - (dz / L) * b, z + (dy / L) * b, b * 5, -dz / L, dy / L, g.uo + (i * w) / nx, j * .3, .55 + .45 * Math.max(0, y / h) + b * 2)); } id.push(row); }
    for (let i = 0; i < nx; i++) for (let j = 0; j + 1 < prof.length; j++) { g.tri(id[i][j], id[i + 1][j], id[i + 1][j + 1]); g.tri(id[i][j], id[i + 1][j + 1], id[i][j + 1]); }
    const rg = new Rng(seed), n = lod ? 60 : 420; for (let i = 0; i < n; i++) { const x = rg.r(0, w), t = rg.f(), j = Math.min(prof.length - 2, Math.floor(t * (prof.length - 1))), f = t * (prof.length - 1) - j, z = prof[j][0] + (prof[j + 1][0] - prof[j][0]) * f, y = prof[j][1] + (prof[j + 1][1] - prof[j][1]) * f, dz = prof[j + 1][0] - prof[j][0], dy = prof[j + 1][1] - prof[j][1], L = Math.hypot(dz, dy) || 1, oy = -dz / L, oz = dy / L, s = rg.r(.02, .042) * (lod ? 2.2 : 1), a = rg.r(0, 6.28), c = Math.cos(a) * s, q = Math.sin(a) * s, e = rg.r(.02, .07), vv = rg.r(.55, 1.25); g.layer('plain', { tint: [.036 * vv, .062 * vv + .015 * k, .025 * vv], rough: .7, dirt: 0 }); g.ao = .5 + .5 * Math.max(0, y / h); const P = (p: number, d: number, out: number): [number, number, number] => [x + p * c - d * q, y + (p * q + d * c) * oz + oy * out, z - (p * q + d * c) * oy + oz * out]; g.poly([P(-1, 0, e * .3), P(0, -.6, e), P(1.2, 0, e * 1.2), P(0, .6, e)]); }
    g.ao = 1;
  }, T); }
}
