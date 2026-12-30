import { F } from '../kit/geo';
import { hyp } from '../kit/rng';
import { wall } from './bridges';
import { inSteel, screen, steel } from './clad';
import { bays, extrude, joints, legs, m, on, skin, stand, type P2, type Site, type Skin } from './kit';
import type { Run } from './runs';

/** Road underpasses. The walls carry white or cream tiles over a dark kick course, with a line of strip lights above them day and night. */
interface Dress { tile: Skin; low: Skin; cap: Skin; rail: boolean; panel: number }
const GRAN = m('granite', .92, .88, .8, .6, 1.25);
function dress(x: number, z: number): Dress {
  if (x > 560 && x < 760 && z < -580 && z > -1300) return { tile: m('tiles-glazed', .82, .81, .75, .5), low: m('tiles-glazed', .16, .17, .16, .7), cap: GRAN, rail: true, panel: 0 }; // the old tram subway under Kingsway
  if (x > -1950 && x < -1350 && z > -60 && z < 320) return { tile: m('stone-smooth', .98, .96, .9, .42), low: m('granite', .5, .49, .47, .6), cap: m('stone-ashlar', .70, .68, .62, .4), rail: false, panel: 1.5 }; // Hyde Park Corner
  if (x > -900 && x < -500 && z > -2480 && z < -2240) return { tile: m('tiles-glazed', .72, .72, .68, .5), low: m('concrete', .55, .55, .54, .42), cap: m('concrete', .95, .95, .93, .42), rail: true, panel: 1.2 }; // Euston
  return { tile: m('concrete', 1.02, 1.02, 1, .42), low: m('concrete', .6, .6, .6, .42), cap: m('concrete', 1.1, 1.1, 1.08, .42), rail: false, panel: 2.4 };
}
const RAIL = m('metal-paint', .03, .031, .034, .4, .8);
/** Wall of an open ramp: from the sunken road up to the street, and a parapet above it. */
export function cut(site: Site, r: Run): void {
  for (const l of legs(r)) { const p = on(r, l.s0), D = dress(p.x, p.z); for (const [u, v] of bays(l, 4)) { const A = on(r, u), B = on(r, v); stand(site, r, u, v, 0, 0, Math.max(A.hi, B.hi) + .3, (g, lod, w) => {
    if (inSteel((A.x + B.x) / 2, (A.z + B.z) / 2)) { steel(g, lod, w, A.lo - .1, B.lo - .1, A.hi + .05, B.hi + .05, Math.round(A.x * 5 + A.z)); skin(g, RAIL); g.push(); g.m[1] = (B.hi - A.hi) / w; g.box(0, A.hi + .02, -.3, w, A.hi + .12, .05, F.pz | F.nz | F.py | F.ny); g.pop(); return; } const a = A.hi - .95, b = B.hi - .95, k0 = Math.min(a, A.lo + .7), k1 = Math.min(b, B.lo + .7); skin(g, D.low); wall(g, w, A.lo - .1, k0, B.lo - .1, k1, 0, .6, .8); skin(g, D.tile); wall(g, w, k0, a, k1, b, 0, .8, 1); if (D.panel && !lod) { g.ao = .45; const n = Math.round(w / D.panel); for (let i = 0; i < n; i++) { const x = (i * w) / n; g.rect(x - .006, Math.max(k0, k1), x + .006, Math.min(a, b), .004); } g.ao = 1; }
    g.push(); g.m[1] = (b - a) / w; skin(g, D.cap); const t = D.rail ? .42 : .95, prof: P2[] = [[.05, a - .16], [.05, a + t - .1], [.08, a + t - .08], [.08, a + t], [-.38, a + t], [-.38, a + t - .08], [-.35, a + t - .1], [-.35, a - .16]]; extrude(g, prof, 0, w); if (!lod && !D.rail) { g.push().move(w, 0, 0).rotY(Math.PI); joints(g, w, [a + .02, a + .45], 1.3, .353, a + t - .1, g.uo + w, -1); g.pop(); }
    if (D.rail) { skin(g, RAIL); for (const y of [a + .6, a + 1.12]) g.box(0, y - .025, -.18, w, y + .025, -.12, F.pz | F.nz | F.py | F.ny); const n = lod ? Math.round(w / .5) : Math.round(w / .125); if (lod < 2) for (let i = 0; i < n; i++) { const x = ((i + .5) * w) / n; g.box(x - .009, a + .42, -.16, x + .009, a + 1.12, -.142, F.pz | F.nz | F.px | F.nx); } for (const x of [.03, w / 2]) g.box(x - .03, a + .42, -.185, x + .03, a + 1.2, -.115, F.all & ~F.ny); } g.pop();
  }); } }
}
/** The beam over a tunnel mouth, with the street's railing on it. */
export function portal(site: Site, r: Run): void {
  for (const l of legs(r)) { const p = on(r, l.s0), D = dress(p.x, p.z); for (const [u, v] of bays(l, 4)) { const A = on(r, u), B = on(r, v); stand(site, r, u, v, 0, 0, Math.max(A.hi, B.hi) + .2, (g, lod, w) => {
    skin(g, D.cap); wall(g, w, A.lo, A.in, B.lo, B.in, 0, .7, 1); if (inSteel(A.x, A.z) && A.z - B.z > Math.abs(B.x - A.x) * .2) { g.push(); g.m[1] = (B.lo - A.lo) / w; screen(g, lod, w, A.lo + .02, u); g.pop(); } g.push(); g.m[1] = (B.in - A.in) / w; const y = A.in, H = Math.max(1, Math.min(A.hi, B.hi) - A.in + .05); if (lod < 2) g.box(0, y - .5, 0, w, y - .3, .06, F.pz | F.py | F.ny); extrude(g, D.rail ? [[.06, y - .1], [.06, y + .28], [-.3, y + .28], [-.3, y - .1]] : [[.04, y - .1], [.04, y + H - .14], [.09, y + H - .12], [.09, y + H], [-.4, y + H], [-.4, y + H - .12], [-.35, y + H - .14], [-.35, y - .1]], 0, w, lod < 2);
    if (D.rail) { skin(g, RAIL); for (const q of [y + .42, y + H]) g.box(0, q - .025, -.15, w, q + .025, -.09, F.pz | F.nz | F.py | F.ny); const n = Math.round(w / (lod ? .5 : .125)); if (lod < 2) for (let i = 0; i < n; i++) { const x = ((i + .5) * w) / n; g.box(x - .009, y + .28, -.13, x + .009, y + H, -.112, F.pz | F.nz | F.px | F.nx); } } g.pop(); g.push(); g.m[1] = (B.lo - A.lo) / w; skin(g, D.low); g.box(0, A.lo - .02, -.5, w, A.lo + .1, .05, F.pz | F.ny); g.pop();
  }); } }
}
/** Closed tunnel: 4.6 m from the road to the roof. */
export function tunnel(site: Site, r: Run): void {
  for (const l of legs(r)) { const p = on(r, l.s0), D = dress(p.x, p.z); bays(l, 4.8).forEach(([u, v], i, all) => { const A = on(r, u), B = on(r, v), L = hyp(B.x - A.x, B.z - A.z) || 1, nx = -(B.z - A.z) / L, nz = (B.x - A.x) / L; stand(site, r, u, v, A.lo, B.lo, A.hi, (g, lod, w) => {
    const H = A.hi - A.lo, t = Math.min(3.1, H - .6); skin(g, m('concrete', .7, .7, .68, .42)); extrude(g, [[0, -.05], [.32, -.05], [.32, .2], [.26, .26], [0, .26]], 0, w); g.ao = .85; skin(g, D.low); wall(g, w, .26, .8, .26, .8, 0, .7, .8); skin(g, D.tile); wall(g, w, .8, t, .8, t, 0, .85, .95); skin(g, m('concrete', .82, .82, .78, .42)); wall(g, w, t, H, t, H, 0, .8, .5); if (lod < 2) { skin(g, D.low); g.box(0, t - .04, 0, w, t + .05, .03, F.pz | F.py | F.ny); }
    if (i === 0) { skin(g, D.tile); g.side(-.6, -.05, .0, H, 0, false); } if (i === all.length - 1) { skin(g, D.tile); g.side(-.6, -.05, 0, H, w, true); } // the nose where two tubes part
    // strip lights end to end, two metres on and a little gap
    g.layer('metal-paint', { tint: [.4, .4, .4], rough: .8, dirt: .5 }); g.box(.2, H - .62, 0, w - .2, H - .44, .2, F.all & ~F.nz); /* the lens looks white by day, when the light in it does not count */ g.layer('plain', { tint: [1.3, 1.28, 1.2], rough: .5, dirt: 0 }); g.ao = 1; g.box(.25, H - .67, .03, w - .25, H - .6, .205, F.pz); g.emit([1, .95, .85], 64, 'always'); if (lod) g.box(.25, H - .67, .03, w - .25, H - .62, .17, F.ny | F.pz); else for (const [a, b] of [[.25, w / 2 - .06], [w / 2 + .06, w - .25]]) g.box(a, H - .67, .03, b, H - .62, .17, F.ny | F.pz); g.ao = 1;
  }); if (i % 2 === 0) { const c = on(r, (u + v) / 2); site.lamps.push({ x: c.x + nx * .7, y: c.lo + 3.9, z: c.z + nz * .7, height: 3.9, kelvin: 3700, power: 1 }); } }); }
}
