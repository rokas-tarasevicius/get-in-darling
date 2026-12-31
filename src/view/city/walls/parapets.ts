import { F, type Geo } from '../kit/geo';
import { arc, box2, extrude, m, paint, pierced, ring, skin, slot, type Lod, type P2, type Skin } from './kit';

/**
 * The parapets of London's bridges, one bay at a time, as they stand today (looked at in street photographs of 2015 to 2026). Frame: x along the bridge from 0 to
 * w, y up from the pavement, z = 0 the outside edge, z = -T the side a driver sees. Drawn alike from both sides.
 */
export interface Parapet { /** Metres of one bay. */ bay: number; /** Height above the pavement. */ top: number; draw(g: Geo, lod: Lod, w: number, i: number): void; /** The edge of the deck below, `drop` metres of it. */ edge: Skin; /** Second colour of the edge, for mouldings. */ trim: Skin }
const T = .3;

/** Westminster: House of Commons green, gone sage in the sun. */
/** Smooth and kept up. The photograph behind `paint` peels, and from the pavement beside it that is a soldier's jacket. */ const even = (hex: number, dirt: number, rough: number): Skin => { const p = paint(hex, dirt, rough), [r, g, b] = p.tint!; return { ...p, layer: 'plain', tint: [r * .771, g * .759, b * .728] }; };
export const GREEN = even(0x566957, .42, .82), GREEN2 = even(0x72866f, .4, .75), GILT: Skin = { layer: 'plain', tint: [.62, .42, .12], rough: .45, metal: .6, dirt: .3 };
const NAVY = paint(0x1c1d2a, .4, .7), ROSE = paint(0xb4595a, .4, .8), RED = paint(0xa62f2a, .4, .75), BLUE = paint(0x2c4a72, .5, .8), YELLOW = paint(0xd8a648, .4, .8), OXBLOOD = paint(0x5c1620, .35, .6), SCARLET = paint(0x84202b, .4, .65), CREAM = paint(0xe9e2d2, .45, .75), WHITE = paint(0xe4e2da, .5, .8), TEAL = paint(0x579083, .45, .8), GOLD = paint(0xd2a13c, .45, .8), BRONZE = paint(0x4d4a40, .5, .8), IRON = m('metal-paint', .034, .035, .038, .4, .8), PINK = paint(0xe0b0a0, .4, .85), VIOLET = paint(0x2b2b4c, .4, .7), GREY = paint(0x8b9093, .5, .8);
export const PORTLAND = m('stone-smooth', 1.05, 1.05, 1.06, .5), GRANITE = m('granite', 1.1, 1.03, .92, .35, 1.3), GRANITE2 = m('granite', .86, .8, .72, .4, 1.3), CONC = m('concrete', 1.0, 1.0, 1.0, .42), STEEL: Skin = { layer: 'plain', tint: [.5, .51, .52], rough: .38, metal: 1, dirt: .2 }, STOCK = m('brick-stock', .86, .8, .74, .6), COPING = m('stone-smooth', .8, .79, .76, .7);
export const PAINTS = { NAVY, ROSE, RED, BLUE, YELLOW, OXBLOOD, SCARLET, CREAM, WHITE, TEAL, GOLD, BRONZE, PINK, VIOLET, GREY };

const both = (g: Geo, s: Skin, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, faces: number = F.all): void => { skin(g, s).box(x0, y0, z0, x1, y1, z1, faces); };
const SIDES = F.pz | F.nz, LONG = F.pz | F.nz | F.py | F.ny;
/** Three round lobes, open to the river. */
export const trefoil = (cx: number, cy: number, r: number, n: number): P2[] => { const o: P2[] = [], d = r * .56, q = r * .5; for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + (k * Math.PI * 2) / 3, h = 2.25; o.push(...arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, q, a - h, a + h, n)); } return o; };
const quatrefoil = (cx: number, cy: number, r: number, n: number, turn = 0): P2[] => { const o: P2[] = [], d = r * .52, q = r * .48; for (let k = 0; k < 4; k++) { const a = turn + (k * Math.PI) / 2; o.push(...arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, q, a - 2.05, a + 2.05, n)); } return o; };
export const foils = { trefoil, quatrefoil };
const sym = (p: readonly P2[], c = -T / 2): P2[] => [...p.map(([z, y]): P2 => [c + z, y]), ...p.slice().reverse().map(([z, y]): P2 => [c - z, y])];

const westminster: Parapet = {
  bay: 2.6, top: 1.16, edge: GREEN, trim: GREEN2, draw(g, lod, w) {
    if (lod === 2) { both(g, GREEN, 0, w, 0, 1.16, -.26, -.04, LONG); return; }
    skin(g, GREEN); extrude(g, sym(lod ? [[.15, -.2], [.15, .2], [.09, .27]] : [[.15, -.2], [.15, .16], [.135, .2], [.10, .235], [.085, .30]]), 0, w);
    extrude(g, sym(lod ? [[.08, .82], [.15, .98], [.12, 1.16]] : [[.07, .80], [.085, .84], [.085, .88], [.125, .945], [.15, .985], [.155, 1.06], [.135, 1.125], [.08, 1.16]]), 0, w);
    const n = Math.max(1, Math.round(w / .43)), p = w / n, holes: P2[][] = []; for (let i = 0; i < n; i++) { const x = (i + .5) * p; holes.push(trefoil(x, .545, .185, lod ? 2 : 6)); }
    pierced(g, box2(0, .26, w, .84), holes, -T / 2 - .035, -T / 2 + .035); if (lod) return;
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const x = i * p; if (i === 0 || i === n) { g.box(x - (i ? .045 : 0), .27, -T / 2 + (s > 0 ? .035 : -.095), x + (i ? 0 : .045), .84, -T / 2 + (s > 0 ? .095 : -.035)); continue; } /* raised darts between the openings */ const z = -T / 2 + s * .035, h = s * .022, top: P2[] = [[x - .07, .80], [x + .07, .80], [x, .60]], foot: P2[] = [[x - .075, .285], [x + .075, .285], [x, .46]]; for (const t of [top, foot]) for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], c: P2 = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3], up = (a[0] - c[0]) * (b[1] - c[1]) - (a[1] - c[1]) * (b[0] - c[0]) > 0, q = [[a[0], a[1], z], [b[0], b[1], z], [c[0], c[1], z + h]] as const; g.poly(up === s > 0 ? q : [q[1], q[0], q[2]]); } }
  },
};
const lambeth: Parapet = {
  bay: 1.92, top: 1.12, edge: ROSE, trim: NAVY, draw(g, lod, w) {
    const a = .36, b = w - .36, y0 = .26, y1 = .9;
    if (lod === 2) { both(g, NAVY, 0, w, 0, 1.12, -.25, -.05, LONG); both(g, ROSE, a, b, y0, y1, -.27, -.03, SIDES); return; }
    skin(g, NAVY); extrude(g, sym([[.15, -.2], [.15, .13], [.12, .18]]), 0, w); extrude(g, sym(lod ? [[.12, .96], [.15, 1], [.15, 1.09], [.11, 1.12]] : [[.10, .955], [.15, .985], [.155, 1.05], [.145, 1.095], [.10, 1.12]]), 0, w); for (const [p, q] of [[0, a], [b, w]]) { g.box(p, .18, -.25, q, .96, -.05, LONG | F.px | F.nx); if (!lod && p === 0) for (const s of [-1, 1]) { const z = -.15 + s * .1; g.box(.0, .30, s > 0 ? z : z - .015, .2, .84, s > 0 ? z + .015 : z); } }
    g.box(a, .18, -.22, b, y0, -.08, LONG); g.box(a, y1, -.22, b, .96, -.08, LONG);
    // lattice of diagonal straps with a rose on every crossing
    skin(g, ROSE); const W = b - a, H = y1 - y0, n = Math.max(2, Math.round(W / .4)), px = W / n, py = H / 2, c = -.15, bar = .034, strap = (x0: number, ya: number, x1: number, yb: number): void => { const dx = x1 - x0, dy = yb - ya, L = Math.hypot(dx, dy), nx = (-dy / L) * bar, ny = (dx / L) * bar, o: P2[] = [[x0 - nx, ya - ny], [x1 - nx, yb - ny], [x1 + nx, yb + ny], [x0 + nx, ya + ny]]; pierced(g, o, [], c - .022, c + .022, true, false); if (!lod) for (const [p, q, s] of [[o[0], o[1], -1], [o[3], o[2], 1]] as const) g.poly(s < 0 ? [[p[0], p[1], c - .022], [q[0], q[1], c - .022], [q[0], q[1], c + .022], [p[0], p[1], c + .022]] : [[p[0], p[1], c + .022], [q[0], q[1], c + .022], [q[0], q[1], c - .022], [p[0], p[1], c - .022]]); };
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const x = a + i * px, y = y0 + j * py; strap(x, y, x + px, y + py); strap(x, y + py, x + px, y); if (!lod) pierced(g, ring(x + px / 2, y + py / 2, .075, 8), [], c - .036, c + .036, true); }
    for (let i = 0; i <= n; i++) pierced(g, ring(Math.min(b - .05, Math.max(a + .05, a + i * px)), y0 + py, .06, lod ? 4 : 8), [], c - .034, c + .034, true);
    if (!lod) for (const q of [y0 + .015, y1 - .015]) g.box(a, q - .015, c - .03, b, q + .015, c + .03, LONG);
  },
};
const vauxhall: Parapet = {
  bay: 3.05, top: 1.14, edge: RED, trim: BLUE, draw(g, lod, w) {
    const a = .15, b = w - .15; if (lod === 2) { both(g, RED, 0, w, 0, 1.14, -.25, -.05, LONG); both(g, YELLOW, a, b, .42, .88, -.262, -.038, SIDES); return; }
    skin(g, BLUE); g.box(0, -.2, -.29, w, .24, -.01, LONG); skin(g, RED); g.box(0, .24, -.27, w, .42, -.03, LONG); extrude(g, sym(lod ? [[.10, .88], [.14, .93], [.14, 1.12], [.12, 1.14]] : [[.09, .88], [.10, .915], [.145, .94], [.145, 1.10], [.125, 1.14]]), 0, w); for (const [p, q] of [[0, a], [b, w]]) g.box(p, .42, -.26, q, .9, -.04, SIDES | F.px | F.nx);
    if (!lod) { for (const s of [-1, 1]) for (const x of [.075, w - .075]) g.box(x - .045, .47, s > 0 ? -.04 : -.275, x + .045, .85, s > 0 ? -.025 : -.26); }
    skin(g, YELLOW); const n = Math.round((b - a) / .135), p = (b - a) / n; for (let i = 0; i < n; i++) { const x = a + (i + .5) * p, k = i % 8 === 7 ? .05 : .03; g.box(x - k, .42, -.185, x + k, .88, -.115, SIDES | F.px | F.nx); if (!lod) { g.box(x - .052, .42, -.195, x + .052, .465, -.105, SIDES | F.px | F.nx | F.py); g.box(x - .052, .835, -.195, x + .052, .88, -.105, SIDES | F.px | F.nx | F.ny); } }
  },
};
const waterloo: Parapet = {
  bay: 2.75, top: 1.28, edge: PORTLAND, trim: PORTLAND, draw(g, lod, w, i) {
    skin(g, PORTLAND); extrude(g, lod === 2 ? [[0, -.2], [0, .47], [-.34, .47], [-.34, -.2]] : [[0, -.2], [0, .40], [-.03, .455], [-.09, .47], [-.27, .47], [-.33, .44], [-.36, .38], [-.36, -.2]], 0, w);
    skin(g, WHITE); if (lod === 2) { for (const y of [.72, .97, 1.22]) g.box(0, y - .04, -.21, w, y + .04, -.12, LONG); return; }
    for (const [y, r] of [[.72, .046], [.97, .046], [1.22, .052]]) { if (lod) g.box(0, y - r, -.165 - r, w, y + r, -.165 + r, LONG); else g.tube([[0, y, -.165], [w, y, -.165]], r, 8); }
    if (lod) { g.box(-.055, .45, -.22, .055, 1.29, -.11, F.all & ~F.ny); return; } g.bevel(-.06, .45, -.225, .06, 1.30, -.105, .014); g.box(-.085, .47, -.25, .085, .495, -.08); g.mat('steel'); for (const s of [-.06, .06]) for (const z of [-.225, -.105]) g.cyl(s, z, .495, .515, .012, .012, 5); void i;
  },
};
const blackfriars: Parapet = {
  bay: 3.2, top: 1.16, edge: OXBLOOD, trim: CREAM, draw(g, lod, w) {
    if (lod === 2) { both(g, OXBLOOD, 0, w, 0, 1.16, -.24, -.06, LONG); both(g, CREAM, 0, w, .34, .82, -.255, -.045, SIDES); return; }
    skin(g, OXBLOOD); extrude(g, sym(lod ? [[.15, -.2], [.15, .22], [.10, .28]] : [[.15, -.2], [.15, .17], [.12, .22], [.10, .28]]), 0, w); extrude(g, sym(lod ? [[.08, .98], [.15, 1.02], [.13, 1.16]] : [[.07, .98], [.12, 1.0], [.155, 1.04], [.155, 1.10], [.12, 1.15], [.06, 1.165]]), 0, w);
    const n = Math.max(2, Math.round(w / .246)), p = w / n, c = -.15; skin(g, OXBLOOD); g.box(0, .80, c - .02, w, .985, c + .02, LONG);
    skin(g, CREAM); for (let i = 0; i < n; i++) { const x = (i + .5) * p; if (lod) { g.box(x - .042, .28, c - .042, x + .042, .8, c + .042, SIDES | F.px | F.nx); continue; } g.lathe([[.062, .28], [.062, .32], [.045, .34], [.040, .40], [.058, .47], [.062, .53], [.043, .60], [.033, .70], [.058, .74], [.058, .78]], 8, x, c); }
    // interlaced arches over the balusters, white on red
    const R = p * .98, k = lod ? 3 : 7; for (let i = -1; i < n; i++) { const o = arc((i + 1) * p, .775, R, 0, Math.PI, k * 2, .17).filter(([x]) => x >= -.001 && x <= w + .001); for (let q = 0; q + 1 < o.length; q++) { const A = o[q], B = o[q + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = (-(B[1] - A[1]) / L) * .013, ny = ((B[0] - A[0]) / L) * .013; for (const s of [1, -1]) { const z = c + s * .034, f = [[A[0] - nx, A[1] - ny, z], [B[0] - nx, B[1] - ny, z], [B[0] + nx, B[1] + ny, z], [A[0] + nx, A[1] + ny, z]] as [number, number, number][]; g.poly(s > 0 ? f.reverse() : f); } } }
  },
};
const southwark: Parapet = {
  bay: 3.5, top: 1.15, edge: TEAL, trim: GOLD, draw(g, lod, w) {
    const posts = [[0, .17], [w * .33, w * .33 + .24], [w - .17, w]], open = [[.17, w * .33], [w * .33 + .24, w - .17]], y0 = .3, y1 = .88;
    if (lod === 2) { both(g, TEAL, 0, w, 0, 1.15, -.25, -.05, LONG); for (const [a, b] of open) both(g, GOLD, a, b, y0, y1, -.262, -.038, SIDES); return; }
    skin(g, TEAL); extrude(g, sym(lod ? [[.15, -.2], [.15, .2], [.11, .3]] : [[.15, -.2], [.15, .17], [.13, .2], [.13, .25], [.11, .3]]), 0, w); extrude(g, sym(lod ? [[.10, .88], [.15, .96], [.15, 1.12], [.12, 1.15]] : [[.10, .88], [.115, .92], [.15, .95], [.155, 1.09], [.14, 1.135], [.09, 1.15]]), 0, w); for (const [a, b] of posts) g.box(a, .28, -.255, b, .9, -.045, SIDES | F.px | F.nx);
    skin(g, GOLD); for (const [a, b] of open) { const n = Math.max(2, Math.round((b - a - .04) / .152)), p = (b - a) / n, holes: P2[][] = []; for (let i = 0; i < n; i++) holes.push(slot(a + (i + .5) * p, y0 + .045, y1 - .045, p * .29, lod ? 2 : 4)); pierced(g, box2(a, y0, b, y1), holes, -.185, -.115); if (!lod) for (const s of [-1, 1]) for (let i = 1; i < n; i++) g.box(a + i * p - .012, y0 + .03, s > 0 ? -.115 : -.2, a + i * p + .012, y1 - .03, s > 0 ? -.1 : -.185, F.all & ~F.py & ~F.ny); }
  },
};
const london: Parapet = {
  bay: 2.44, top: 1.13, edge: m('concrete', 1.05, 1.05, 1.05, .42), trim: GRANITE2, draw(g, lod, w) {
    skin(g, GRANITE2); if (lod === 2) { g.box(0, -.2, -.3, w, .93, 0, LONG); skin(g, STEEL).box(0, 1.06, -.2, w, 1.13, -.1, LONG); return; }
    g.box(.008, -.2, -.29, w - .008, .92, -.01, F.all & ~F.ny); skin(g, m('granite', .3, .3, .3, .6)).box(-.008, -.2, -.27, .008, .9, -.03, LONG); if (lod) { skin(g, STEEL).box(0, 1.065, -.185, w, 1.135, -.115, LONG); g.box(w / 2 - .025, .92, -.17, w / 2 + .025, 1.07, -.13, SIDES | F.px | F.nx); return; }
    skin(g, STEEL).tube([[0, 1.1, -.15], [w, 1.1, -.15]], .042, 10); for (const x of [w * .25, w * .75]) { g.cyl(x, -.15, .92, 1.07, .018, .018, 7, false); g.cyl(x, -.15, .92, .932, .05, .05, 9); }
  },
};
const holborn: Parapet = {
  bay: 1.42, top: 1.2, edge: SCARLET, trim: GILT, draw(g, lod, w, i) {
    if (lod === 2) { both(g, SCARLET, 0, w, 0, 1.2, -.22, -.08, LONG); return; }
    skin(g, SCARLET); extrude(g, sym([[.12, -.2], [.12, .10], [.07, .14]]), 0, w); extrude(g, sym(lod ? [[.05, 1.08], [.10, 1.12], [.08, 1.2]] : [[.05, 1.07], [.095, 1.10], [.105, 1.15], [.07, 1.195]]), 0, w); g.box(0, .24, -.17, w, .275, -.13, LONG); g.box(0, .96, -.17, w, .995, -.13, LONG); g.bevel(-.065, 0, -.225, .065, 1.2, -.075, .015); if (!lod) { g.sphere(0, .72, -.07, .06, 8); g.sphere(0, .72, -.23, .06, 8); g.sphere(0, 1.22, -.15, .055, 8); }
    // octagons linked in a chain, a small ring at every joint
    const n = Math.max(2, Math.round(w / .355)), p = w / n, holes: P2[][] = [], k = lod ? 6 : 8; for (let q = 0; q < n; q++) { const x = (q + .5) * p; holes.push(ring(x, .62, p * .34, k, .255)); } for (let q = 1; q < n; q++) for (const y of [.36, .88]) holes.push(ring(q * p, y, .062, lod ? 4 : 7)); for (let q = 1; q < n; q++) holes.push([[q * p, .50], [q * p + .045, .62], [q * p, .74], [q * p - .045, .62]]);
    pierced(g, box2(0, .275, w, .96), holes, -.168, -.132); pierced(g, box2(0, .14, w, .24), Array.from({ length: n * 2 }, (_, q) => ring((q + .5) * (p / 2), .19, .036, lod ? 4 : 6)), -.165, -.135); pierced(g, box2(0, .995, w, 1.08), Array.from({ length: n * 2 }, (_, q) => ring((q + .5) * (p / 2), 1.037, .03, lod ? 4 : 6)), -.165, -.135); void i;
  },
};
const battersea: Parapet = {
  bay: 2.34, top: 1.22, edge: BRONZE, trim: GILT, draw(g, lod, w) {
    if (lod === 2) { both(g, BRONZE, 0, w, 0, 1.22, -.24, -.06, LONG); return; }
    skin(g, BRONZE); extrude(g, sym([[.15, -.2], [.15, .16], [.11, .2]]), 0, w); extrude(g, sym(lod ? [[.10, 1.06], [.155, 1.12], [.15, 1.22]] : [[.09, 1.05], [.12, 1.08], [.16, 1.13], [.16, 1.18], [.11, 1.22]]), 0, w); const n = Math.max(2, Math.round(w / .468)), p = w / n, holes: P2[][] = []; for (let i = 0; i < n; i++) { const x = (i + .5) * p; holes.push([[x + p * .33, .24], ...arc(x, .80, p * .33, 0, Math.PI, lod ? 3 : 8), [x - p * .33, .24]]); }
    pierced(g, box2(0, .2, w, 1.06), holes, -.215, -.085); if (lod) return;
    for (let i = 0; i < n; i++) { const x = (i + .5) * p; for (const z of [-.225, -.075]) { for (const s of [-1, 1]) g.cyl(x + s * p * .40, z, .24, .80, .021, .021, 6, false); g.tube(arc(x, .80, p * .385, 0, Math.PI, 8).map(([a, b]) => [a, b, z] as const), .015, 4); } // moorish trellis across the opening
      for (let q = 0; q < 4; q++) for (const s of [-1, 1]) { const y = .26 + q * .17; g.bar(x - s * p * .33, y, -.15, x + s * p * .33, y + .3, -.15, .008, 3); } }
  },
};
const albert: Parapet = {
  bay: 1.55, top: 1.24, edge: PINK, trim: CREAM, draw(g, lod, w) {
    if (lod === 2) { both(g, PINK, 0, w, 0, 1.1, -.2, -.1, LONG); both(g, CREAM, 0, w, 1.02, 1.24, -.26, -.04, LONG); return; }
    skin(g, GREY); g.box(0, -.2, -.24, w, .1, -.06, LONG); skin(g, PINK); g.box(0, .1, -.17, w, 1.0, -.13, SIDES); skin(g, CREAM); extrude(g, sym(lod ? [[.10, .98], [.14, 1.04], [.14, 1.18], [.09, 1.24]] : [[.045, .96], [.10, 1.0], [.10, 1.06], [.145, 1.09], [.145, 1.17], [.10, 1.22], [.04, 1.24]]), 0, w); for (const s of [-1, 1]) g.box(-.035, .1, s > 0 ? -.13 : -.27, .035, 1.0, s > 0 ? -.03 : -.17, F.all & ~F.ny & ~F.py);
    const c = w / 2, y = .56; skin(g, paint(0xd8cd98, .4, .8)); for (const s of [-1, 1]) { const z = -.15 + s * .02, n = lod ? 8 : 18; g.push().move(c, y, z); if (s < 0) g.rotY(Math.PI); pierced(g, ring(0, 0, .235, n), [ring(0, 0, .165, n)], 0, .03, false); if (!lod) { for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; g.push().rotZ(a); g.poly([[0, 0, .022], [.05, -.022, .012], [.155, 0, .02], [.05, .022, .012]]); g.pop(); } g.sphere(0, 0, .01, .03, 6); } g.pop(); } skin(g, m('plain', .1, .1, .08)).box(c - .15, y - .15, -.172, c + .15, y + .15, -.128, SIDES);
  },
};
const chelsea: Parapet = {
  bay: 1.82, top: 1.2, edge: WHITE, trim: RED, draw(g, lod, w) {
    if (lod === 2) { both(g, WHITE, 0, w, .98, 1.2, -.23, -.07, LONG); both(g, VIOLET, 0, w, .1, .98, -.17, -.13, SIDES); return; }
    skin(g, WHITE); g.box(0, -.2, -.26, w, .1, -.04, LONG); g.box(0, 1.04, -.23, w, 1.2, -.07, LONG); g.box(-.07, .1, -.24, .07, 1.04, -.06, SIDES | F.px | F.nx); g.box(0, .16, -.18, w, .21, -.12, LONG); g.box(0, .93, -.18, w, .98, -.12, LONG); skin(g, VIOLET); const n = Math.round((w - .14) / .125), p = (w - .14) / n; for (let i = 1; i < n; i++) { const x = .07 + i * p; if (lod) g.box(x - .013, .21, -.163, x + .013, .93, -.137, SIDES | F.px | F.nx); else { g.box(x - .012, .21, -.165, x + .012, .93, -.135, SIDES | F.px | F.nx); if (i % 2) g.box(x - .03, .52, -.17, x + .03, .62, -.13); } }
  },
};
/** Bottle balusters under a stone rail: the Serpentine, and the ends of Holborn Viaduct. */
const balustrade: Parapet = {
  bay: 3.1, top: 1.14, edge: m('stone-ashlar', 1.0, .98, .92, .7), trim: PORTLAND, draw(g, lod, w) {
    const S = m('stone-smooth', .84, .82, .76, .85); skin(g, S); if (lod === 2) { g.box(0, -.2, -.3, w, .24, 0, LONG); g.box(0, .24, -.21, w, .94, -.09, SIDES); g.box(0, .94, -.32, w, 1.14, .02, LONG); return; }
    g.box(0, -.2, -.32, w, .22, .02, LONG); extrude(g, sym([[.12, .92], [.17, .97], [.18, 1.05], [.15, 1.12], [.08, 1.14]]), 0, w); g.box(0, .22, -.27, .42, .93, -.03, SIDES | F.px | F.nx); const n = Math.max(3, Math.round((w - .42) / .235)), p = (w - .42) / n; for (let i = 0; i < n; i++) { const x = .42 + (i + .5) * p; g.lathe(lod ? [[.075, .22], [.045, .32], [.082, .48], [.036, .78], [.07, .93]] : [[.082, .22], [.082, .27], [.045, .30], [.055, .34], [.086, .43], [.088, .50], [.055, .66], [.036, .78], [.055, .82], [.036, .84], [.075, .88], [.075, .93]], lod ? 5 : 9, x, -.15); }
  },
};
/** Railway company brickwork: the parapet of nearly every road that crosses a line. */
const brick: Parapet = {
  bay: 3.4, top: 1.32, edge: STOCK, trim: COPING, draw(g, lod, w, i) {
    skin(g, STOCK); g.box(0, -.2, -.3, w, 1.2, 0, LONG); skin(g, COPING); if (lod === 2) { g.box(0, 1.2, -.33, w, 1.32, .03, LONG); return; } extrude(g, [[.045, 1.2], [.045, 1.28], [-.15, 1.34], [-.345, 1.28], [-.345, 1.2]], 0, w); if (i % 2) { skin(g, STOCK).box(0, -.2, -.36, .46, 1.2, .06, F.all & ~F.ny); skin(g, COPING).bevel(-.04, 1.2, -.41, .5, 1.36, .11, .02); }
  },
};
/** Motorway: a concrete edge with two rails on posts. */
const flyover: Parapet = {
  bay: 2.7, top: 1.05, edge: CONC, trim: CONC, draw(g, lod, w) {
    skin(g, CONC); extrude(g, [[0, -.2], [0, .52], [-.3, .52], [-.36, .10], [-.36, -.2]], 0, w); const s: Skin = { layer: 'plain', tint: [.36, .37, .38], rough: .55, metal: .7, dirt: .5 }; skin(g, s); for (const y of [.74, 1.0]) g.box(0, y - .045, -.22, w, y + .045, -.13, LONG); if (lod < 2) g.box(-.035, .5, -.2, .035, 1.05, -.1, F.all & ~F.ny);
  },
};
/** Flat steel plate over canals and railways, painted. */
const plate: Parapet = {
  bay: 2, top: 1.25, edge: GREY, trim: GREY, draw(g, lod, w) {
    skin(g, GREY); g.box(0, -.2, -.17, w, 1.18, -.13, SIDES); g.box(0, 1.16, -.26, w, 1.25, -.04, LONG); g.box(0, -.2, -.26, w, .08, -.04, LONG); if (lod < 2) for (const s of [-1, 1]) g.box(-.02, .08, s > 0 ? -.13 : -.25, .02, 1.16, s > 0 ? -.05 : -.17, SIDES | F.px | F.nx);
  },
};
/** Round the mouths of the old tram subway: a stone kerb and heavy black iron, square posts with flat bars between them. */
const ramp: Parapet = {
  bay: 2.1, top: 1.24, edge: m('stone-ashlar', .72, .70, .65, .7), trim: GRANITE2, draw(g, lod, w) {
    skin(g, m('stone-smooth', .74, .71, .65, .8)); g.box(0, -.2, -.42, w, .26, .04, LONG); skin(g, IRON); if (lod === 2) { g.box(0, .3, -.2, w, 1.1, -.18, SIDES); g.box(0, 1.08, -.25, w, 1.24, -.13, LONG); return; }
    g.box(0, 1.10, -.255, w, 1.22, -.125, LONG); g.box(0, .34, -.215, w, .40, -.165, LONG); g.box(-.07, .26, -.26, .07, 1.24, -.12, F.all & ~F.ny); const n = Math.round(w / .15); for (let i = 1; i < n; i++) { const x = (i * w) / n; g.box(x - .028, .40, -.205, x + .028, 1.10, -.175, SIDES | F.px | F.nx); }
  },
};
/** Sides of the railway bridges over the river, from the track up. */
const truss: Parapet = {
  bay: 3.05, top: 2.9, edge: paint(0x4a6358, .5, .8), trim: paint(0x5b7568, .5, .8), draw(g, lod, w) {
    skin(g, truss.edge); const y0 = -.25, y1 = 2.8; g.box(0, y0 - .55, -.34, w, y0 + .32, .06, LONG); g.box(0, y1 - .2, -.34, w, y1 + .12, .06, LONG); g.box(-.13, y0, -.28, .13, y1, 0, SIDES | F.px | F.nx); if (lod === 2) return; skin(g, truss.trim); const L = Math.hypot(w, y1 - y0 - .2), a = Math.atan2(y1 - y0 - .2, w); for (const s of [1, -1]) { g.push().move(s > 0 ? 0 : w, y0 + .2, s > 0 ? -.10 : -.2); if (s < 0) g.rotZ(Math.PI - a); else g.rotZ(a); g.box(0, -.085, -.02, L, .085, .02); g.pop(); } if (!lod) { skin(g, truss.edge); g.box(w / 2 - .22, (y0 + y1) / 2 - .16, -.17, w / 2 + .22, (y0 + y1) / 2 + .3, -.13, SIDES); }
  },
};
const railplate: Parapet = { bay: 2.2, top: 1.3, edge: paint(0x8794a0, .5, .8), trim: paint(0x9aa6b0, .45, .8), draw(g, lod, w) { skin(g, railplate.edge); g.box(0, -.2, -.2, w, 1.2, -.12, SIDES); g.box(0, 1.18, -.3, w, 1.3, -.02, LONG); if (lod < 2) g.box(-.05, -.1, -.26, .05, 1.2, -.06, SIDES | F.px | F.nx); } };
const railgirder: Parapet = { bay: 2.6, top: 1.5, edge: paint(0x5f6a5c, .55, .85), trim: paint(0x737d6e, .5, .85), draw(g, lod, w) { skin(g, railgirder.edge); g.box(0, -.2, -.2, w, 1.4, -.12, SIDES); g.box(0, 1.36, -.36, w, 1.5, .06, LONG); if (lod < 2) g.box(-.04, -.1, -.3, .04, 1.4, .0, SIDES | F.px | F.nx); } };
/** Blackfriars station stands on its bridge: glass screens between pale posts under a saw-toothed roof of solar panels. */
const solar: Parapet = { bay: 3, top: 7.4, edge: paint(0x8794a0, .5, .8), trim: paint(0x9aa6b0, .45, .8), draw(g, lod, w) {
  skin(g, solar.edge); g.box(0, -.2, -.24, w, .95, -.12, LONG); g.box(0, 5.4, -.5, w, 5.8, .1, LONG); g.box(-.09, .9, -.3, .09, 5.6, -.08, SIDES | F.px | F.nx); g.glass([.05, .07, .075], .1); g.box(.09, .95, -.2, w - .09, 3.4, -.17, SIDES); if (lod < 2) { skin(g, solar.trim); g.box(0, 3.38, -.24, w, 3.5, -.14, LONG); g.box(w / 2 - .03, .95, -.22, w / 2 + .03, 3.4, -.14, SIDES | F.px | F.nx); }
  g.emit([.95, .97, 1], 7, 'night'); g.box(.2, 5.02, -1.6, w - .2, 5.08, -1.45, F.ny | F.pz | F.nz); g.box(0, .1, -4.2, w, .12, -.6, F.py);
  const q: [number, number, number][] = [[0, 5.9, .9], [w * .92, 7.2, .9], [w * .92, 7.2, -9], [0, 5.9, -9]]; g.glass([.02, .025, .045], .12); g.poly(q); skin(g, solar.edge); g.poly(q.slice().reverse()); g.box(0, 5.8, -9, w, 5.92, .95, LONG); g.poly([[0, 5.9, .9], [w * .92, 5.9, .9], [w * .92, 7.2, .9]]); g.poly([[w * .92, 5.9, .9], [w * .92, 5.9, -9], [w * .92, 7.2, -9], [w * .92, 7.2, .9]]);
} };
export const PARAPETS = { ramp, solar, truss, railplate, railgirder, westminster, lambeth, vauxhall, waterloo, blackfriars, southwark, london, holborn, battersea, albert, chelsea, balustrade, brick, flyover, plate };
export type ParapetName = keyof typeof PARAPETS;
