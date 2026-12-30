import { GroundMat, type Prop } from '../../../contracts/tile';
import { F } from '../kit/geo';
import { hyp } from '../kit/rng';
import { bridgeAt, post, wall } from './bridges';
import { bays, extrude, joints, legs, m, on, pierced, ring, skin, stand, turned, type P2, type Site, type Skin } from './kit';
import { CONC, STEEL } from './parapets';
import type { Run } from './runs';

/**
 * The river's edge. Bazalgette's embankments of the 1870s are grey granite with a rolled coping, a cast-iron dolphin lamp on a block every 60 feet and a bronze
 * lion with a mooring ring under each. Millbank is plain ashlar, the rest of the river brick, concrete and iron rails on a stone kerb.
 */
type Style = 'lamps' | 'ashlar' | 'rail' | 'concrete';
const GRAN: Skin = m('granite', 1.02, .95, .84, .34, 1.25), CUT: Skin = m('stone-ashlar', .46, .44, .40, .6), SLIME: Skin = m('stone-ashlar', .17, .20, .10, 1), WEED: Skin = m('concrete', .30, .36, .17, .42), LION: Skin = { layer: 'metal-paint', tint: [.06, .075, .06], rough: .7, metal: .5, dirt: .5 }, RAIL: Skin = m('metal-paint', .03, .032, .035, .4, .7);
/** Which bank a point is on and what stands there. In world metres; the river runs in a great S, so the banks are cut into boxes. */
function style(x: number, z: number): Style {
  if (z < 342 && x > 280 && x < 1640 && z < -.75 * (x - 330) + 340 && !(x > 640 && z > -520)) return 'lamps'; // Victoria Embankment
  if (x > 440 && x < 700 && z > 330 && z < 1950) return 'lamps'; // St Thomas' and the Albert Embankment
  if (x < -1490 && z < 2730) return 'lamps'; // Chelsea and Cheyne Walk
  if (x > 100 && x < 440 && z > 1040 && z < 1800) return 'ashlar'; if (x > -1490 && x < 110 && z < 2110 && z > 1700) return 'ashlar'; // Millbank, Grosvenor Road
  if (x > 520 && x < 640 && z > -60 && z <= 330) return 'lamps'; /* County Hall */ return x > 1900 && x < 2300 && z < -780 || x > 3000 && z < -540 ? 'concrete' : 'rail';
}
/** 1 when the water is on the outside of a wall, -1 when it is behind it, 0 when it is not near. */
export function waterSide(site: Site, r: Run): number {
  let a = 0, b = 0; const n = r.x.length; for (let q = 0; q < 3; q++) { const i = Math.min(n - 2, Math.floor(((q + .5) / 3) * (n - 1))), x = (r.x[i] + r.x[i + 1]) / 2, z = (r.z[i] + r.z[i + 1]) / 2, l = hyp(r.x[i + 1] - r.x[i], r.z[i + 1] - r.z[i]) || 1, nx = -(r.z[i + 1] - r.z[i]) / l, nz = (r.x[i + 1] - r.x[i]) / l; for (const d of [.6, 1.6, 3, 5, 8, 12]) { const p = site.at(x + nx * d, z + nz * d), o = site.at(x - nx * (d + r.thick), z - nz * (d + r.thick)); if (p?.mat === GroundMat.Water && p.y < r.lo[i] - 1) a++; if (o?.mat === GroundMat.Water && o.y < r.lo[i] - 1) b++; } } return a > b && a > 1 ? 1 : b > a && b > 1 ? -1 : 0;
}
/** Wall or railing along the top of the bank. False when the run is not by the river. */
export function riverWall(site: Site, r0: Run): boolean {
  const side = waterSide(site, r0); if (!side) return false; const r = side > 0 ? r0 : turned(r0), k = r.x.length >> 1, st = style(r.x[k], r.z[k]);
  for (const l of legs(r)) {
    if (st === 'lamps') { // blocks sit at a fixed step along the whole river, so tiles agree
      const P = 18.3, L = l.s1 - l.s0, n = Math.round(L / P); const blocks = n ? Array.from({ length: n }, (_, i) => l.s0 + ((i + .5) * L) / n) : [], half = .72; let s = l.s0;
      for (const b of [...blocks, NaN]) { const e = Number.isNaN(b) ? l.s1 : b - half; if (e - s > .05) granite(site, r, s, e); if (!Number.isNaN(b)) { const A = on(r, b - half), B = on(r, b + half), c = on(r, b), y = c.hi - 1.1; stand(site, r, b - half, b + half, y, y, c.hi + .4, (g, lod, w) => {
        skin(g, GRAN); g.box(0, -.5, -.62, w, 1.12, .42, F.all & ~F.ny); g.bevel(-.05, 1.12, -.67, w + .05, 1.28, .47, .035); g.box(-.05, -.5, -.68, w + .05, .16, .48, F.all & ~F.ny); g.box(.18, 1.28, -.48, w - .18, 1.36, .28, F.all & ~F.ny); skin(g, CUT); wall(g, w, 1 - y, -.5, 1 - y, -.5, .42, .7, 1); g.side(-.62, 1 - y, .42, -.5, 0, false); g.side(-.62, 1 - y, .42, -.5, w, true);
        if (lod === 0) { skin(g, LION); const cx = w / 2, cy = -.75; g.push().move(cx, cy, .42); pierced(g, ring(0, 0, .30, 14), [], 0, .05, false); g.sphere(0, .02, .08, .19, 10); g.sphere(0, -.05, .22, .10, 8, .85); for (const e of [-1, 1]) { g.sphere(e * .14, .17, .08, .06, 6); g.sphere(e * .07, .05, .235, .028, 5); } g.tube(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return [Math.cos(a) * .19, -.27 + Math.sin(a) * .19, .27] as const; }), .02, 5); g.pop(); } });
        const h = Math.atan2(B.z - A.z, B.x - A.x), nx = -Math.sin(h), nz = Math.cos(h); if (!(bridgeAt(c.x, c.z, 4))) post(site, { kind: 'lamp-dolphin' as Prop['kind'], x: c.x - nx * .1, y: y + 1.36, z: c.z - nz * .1, heading: Math.atan2(-nx, nz), variant: 0 }, 4.1, 2850, 1.05, y); s = b + half; } }
    } else if (st === 'ashlar') granite(site, r, l.s0, l.s1, 1.24, true); else if (st === 'concrete') for (const [u, v] of bays(l, 6)) { const A = on(r, u), B = on(r, v); stand(site, r, u, v, A.hi - 1.1, B.hi - 1.1, A.hi, (g, lod, w) => { skin(g, CONC); extrude(g, [[.08, -.4], [.08, .9], [.14, .96], [.14, 1.1], [-.40, 1.1], [-.40, .96], [-.32, .9], [-.32, -.4]], 0, w); if (!lod) { g.ao = .4; g.rect(.0, -.3, .02, .95, .085); g.ao = 1; } }); }
    else if (r.x[k] > 1690 && r.x[k] < 2760) for (const [u, v] of bays(l, 2.6)) { const A = on(r, u), B = on(r, v), y = A.hi - 1.1; stand(site, r, u, v, y, B.hi - 1.1, y + 1.2, (g, lod, w) => { // Bankside: a low wall with a single rail
      skin(g, GRAN); g.box(0, -.4, -.4, w, .72, .06, F.all & ~F.ny); g.box(0, .72, -.46, w, .84, .12, F.all); skin(g, RAIL); g.box(-.035, .84, -.2, .035, 1.16, -.13, F.all & ~F.ny); if (lod) g.box(0, 1.08, -.19, w, 1.14, -.14, F.pz | F.nz | F.py); else { g.tube([[0, 1.11, -.165], [w, 1.11, -.165]], .03, 7); g.sphere(0, 1.2, -.165, .06, 8); } }); }
    else for (const [u, v] of bays(l, 1.9)) { const A = on(r, u), B = on(r, v), y = A.hi - 1.1; stand(site, r, u, v, y, B.hi - 1.1, y + 1.15, (g, lod, w) => { // stone kerb, posts and three rails
      skin(g, GRAN); g.box(0, -.4, -.36, w, .16, .1, F.all & ~F.ny); skin(g, RAIL); if (lod === 2) { for (const h of [.4, .72, 1.1]) g.box(0, h - .025, -.16, w, h + .025, -.1, F.pz | F.nz | F.py); return; } g.box(-.04, .16, -.17, .04, 1.1, -.09, F.all & ~F.ny); for (const h of [.38, .62, .86]) { if (lod) g.box(0, h - .015, -.145, w, h + .015, -.115, F.pz | F.nz | F.py); else g.tube([[0, h, -.13], [w, h, -.13]], .016, 6); } if (!lod) { skin(g, STEEL).tube([[0, 1.12, -.13], [w, 1.12, -.13]], .034, 8); skin(g, RAIL).sphere(0, 1.12, -.13, .05, 7); } else g.box(0, 1.08, -.16, w, 1.14, -.1, F.pz | F.nz | F.py); }); }
  }
  return true;
}
function granite(site: Site, r: Run, s0: number, s1: number, top = 1.1, flat = false): void {
  const n = Math.max(1, Math.round((s1 - s0) / 6)); for (let i = 0; i < n; i++) {
    const u = s0 + ((s1 - s0) * i) / n, v = s0 + ((s1 - s0) * (i + 1)) / n, A = on(r, u), B = on(r, v), y0 = A.hi - 1.1, y1 = B.hi - 1.1; stand(site, r, u, v, y0, y1, Math.max(A.hi, B.hi) + .15, (g, lod, w) => {
      skin(g, GRAN); const t = top, p: P2[] = flat ? [[.24, -.5], [.24, t - .26], [.32, t - .22], [.32, t - .04], [.28, t], [-.40, t], [-.44, t - .04], [-.44, t - .22], [-.36, t - .26], [-.36, -.5]] : lod === 2 ? [[.24, -.5], [.24, t - .3], [.32, t - .2], [-.04, t], [-.40, t - .2], [-.32, t - .3], [-.32, -.5]] : [[.24, -.5], [.24, t - .33], [.31, t - .30], [.335, t - .20], [.27, t - .08], [.12, t - .015], [-.04, t], [-.20, t - .015], [-.35, t - .08], [-.415, t - .20], [-.39, t - .30], [-.32, t - .33], [-.32, .12], [-.38, .08], [-.38, -.5]]; extrude(g, p, 0, w);
      if (!lod) { const from = g.uo + w; g.push().move(w, 0, 0).rotY(Math.PI); joints(g, w, flat ? [.02, t / 3 - .03, (t / 3) * 2 - .08] : [.12, .46], 1.24, flat ? .363 : .323, t - (flat ? .26 : .33), from, -1); joints(g, w, [t - (flat ? .22 : .30)], 1.55, flat ? .444 : .412, t - (flat ? .04 : .12), from, -1, .008, .4); g.pop(); }
      skin(g, CUT); const f = 1 - y0; g.push(); g.m[1] = 0; wall(g, w, f, -.5, f, y1 - y0 - .5, .24, .75, 1); g.pop();
    }, .4);
  }
}
/** The face down to the water: stone on the embankments, brick, concrete and piles elsewhere, slimy below the high-water mark. */
export function bank(site: Site, r: Run): void {
  const thames = Math.abs(r.lo[0] - 1) < .05; for (const l of legs(r)) for (const [u, v] of bays(l, 7)) {
    const A = on(r, u), B = on(r, v), st = style(A.x, A.z), tide = thames ? 4.6 : A.lo + 1.1; stand(site, r, u, v, 0, 0, Math.max(A.hi, B.hi), (g, lod, w) => {
      const top = Math.min(A.hi, B.hi), stone = st === 'lamps' || st === 'ashlar', s: Skin = !thames ? m('brick-stock', .62, .6, .55, .8) : stone ? CUT : (Math.floor(A.x / 90) + Math.floor(A.z / 90)) & 1 ? m('brick-stock', .7, .64, .56, .85) : m('concrete', .82, .82, .78, .42), k = Math.min(top, tide); skin(g, stone ? SLIME : WEED); wall(g, w, A.lo, k, B.lo, k, 0, .6, .95); if (k < Math.max(A.hi, B.hi)) { skin(g, s); wall(g, w, k, Math.max(k, A.hi), k, Math.max(k, B.hi)); }
      if (thames && stone && lod < 2 && top > 5) { skin(g, GRAN); g.push(); extrude(g, [[0, top - .5], [.10, top - .42], [.13, top - .3], [.10, top - .18], [0, top - .1]], 0, w); g.pop(); }
      if (thames && !stone && lod < 2) { skin(g, m('wood-paint', .10, .085, .065, .8)); for (const x of [w * .25, w * .75]) g.box(x - .15, .8, 0, x + .15, Math.min(top - .2, 5.6), .3, F.all & ~F.ny); }
    });
  }
}
