import type { Entrance, WellWall } from '../../../contracts/stations';
import { light, paint } from '../build/houses';
import { skin } from '../build/parts';
import type { TextPage } from '../build/shop';
import { F, type Geo } from '../kit/geo';
import type { LayerName, RGB } from '../kit/mats';
import { glow } from '../props/furniture-b-kit';
import type { Lod } from '../walls/kit';
import { board } from './signs';

const GOING = .3, RISE = .163, /** Where the passage at the foot begins. */ FLOOR = 3.5, LAMPLIGHT: RGB = [1, .9, .74];
const STUFF: Record<WellWall, { layer: LayerName; colour: string; thick: number; high: number }> = {
  rail: { layer: 'granite', colour: '#23272c', thick: .22, high: 1.12 }, stone: { layer: 'stone-ashlar', colour: '#bdb8ab', thick: .3, high: 1.05 }, brick: { layer: 'brick-stock', colour: '#8b7a62', thick: .26, high: 1.05 }, tile: { layer: 'tiles-glazed', colour: '#d9d6c8', thick: .26, high: 1.05 },
  concrete: { layer: 'concrete', colour: '#a29e94', thick: .24, high: 1.05 }, glass: { layer: 'granite', colour: '#9aa0a4', thick: .2, high: 1.15 }, steel: { layer: 'granite', colour: '#9aa0a4', thick: .2, high: 1.12 }, panel: { layer: 'metal-panel', colour: '#c9cbcb', thick: .12, high: 1.15 },
};
export const thickOf = (e: Entrance): number => STUFF[e.wall?.kind ?? 'rail'].thick;
const iron = (g: Geo, c: string): Geo => skin(g, { ...paint('metal-paint', light(c), .3), rough: .7 }), steel = (g: Geo): Geo => g.mat('steel', { metal: .75, rough: .42 });

/** One side of the well, `L` long in its own frame: x along it as seen from the pavement, z out of it, the hole behind z = 0. */
function side(g: Geo, lod: Lod, L: number, kind: WellWall, colour: string | undefined, high: number, ends: [boolean, boolean]): void {
  const s = STUFF[kind], T = s.thick, x0 = ends[0] ? -T : 0, x1 = L + (ends[1] ? T : 0);
  if (kind === 'rail' || kind === 'glass' || kind === 'steel') {
    skin(g, { layer: 'granite', tint: [.95, .94, .92], dirt: .5, rough: 1.3 }); const K = kind === 'rail' ? .2 : .1; g.box(x0, -.5, 0, x1, K, T, F.all & ~F.ny); const m = T / 2, W = x1 - x0, metal = (): Geo => (kind === 'rail' || colour ? iron(g, colour ?? s.colour) : steel(g)), n = Math.max(1, Math.round(W / (kind === 'glass' ? 1.25 : 1.9)));
    metal(); if (lod === 2) { g.box(x0, high - .05, m - .025, x1, high, m + .025, F.all); for (let k = 0; k <= n; k++) { const x = x0 + (W * k) / n; g.box(x - .03, K, m - .03, x + .03, high, m + .03, 51); } if (kind === 'rail') for (let x = x0 + .3; x < x1; x += .3) g.box(x - .012, K, m - .012, x + .012, high, m + .012, 51); return; }
    for (let k = 0; k <= n; k++) { const x = x0 + .04 + ((W - .08) * k) / n; if (kind === 'rail') { g.box(x - .03, K, m - .03, x + .03, high + .02, m + .03, 51); g.sphere(x, high + .07, m, .048, lod ? 6 : 10); } else g.box(x - .025, K, m - .012, x + .025, high, m + .012, 51); }
    g.bar(x0, high, m, x1, high, m, kind === 'rail' ? .022 : .026, lod ? 5 : 8);
    if (kind === 'rail') { g.box(x0, K + .08, m - .008, x1, K + .12, m + .008); g.box(x0, high - .16, m - .008, x1, high - .12, m + .008); const c = Math.max(2, Math.round(W / (lod ? .22 : .115))); for (let k = 1; k < c; k++) { const x = x0 + (W * k) / c; if (lod) g.box(x - .009, K, m - .009, x + .009, high, m + .009, 51); else g.bar(x, K, m, x, high, m, .0085, 5); } }
    else if (kind === 'steel') for (let y = K + .12; y < high - .1; y += .15) g.bar(x0, y, m, x1, y, m, .008, 4);
    else { g.raw(202, 14, 0, 40, [.2, .22, .22]); for (let k = 0; k < n; k++) { const a = x0 + (W * k) / n + .06, b = x0 + (W * (k + 1)) / n - .06; for (const y of [K + .1, high - .12]) g.box(a, y, m - .006, b, y + .012, m + .006); } }
    return;
  }
  const body = paint(s.layer, light(colour ?? s.colour), .45), cope = kind === 'panel' ? .03 : .12, over = kind === 'panel' ? 0 : .04; skin(g, body); g.ao = .8; g.box(x0, -.5, 0, x1, high - cope, T, F.all & ~F.ny & ~F.py); g.ao = 1;
  if (kind !== 'panel') skin(g, paint(kind === 'stone' ? 'stone-smooth' : kind === 'concrete' ? 'concrete' : 'granite', light(kind === 'stone' ? colour ?? s.colour : '#a6a39b'), .4)); if (lod === 0 && over) g.bevel(x0 - over, high - cope, -over, x1 + over, high, T + over, .018, true); else g.box(x0 - over, high - cope, -over, x1 + over, high, T + over, F.all);
}

/** Steps down from the pavement. The frame stands on the mouth: x along it, z out of it, y from the pavement. */
export function stair(g: Geo, lod: Lod, e: Entrance, W: number, page: TextPage): void {
  const D = e.deep, kind = e.wall?.kind ?? 'rail', T = STUFF[kind].thick, high = Math.max(.35, e.wall?.high ?? STUFF[kind].high), q = Math.PI / 2;
  // three sides, corner to corner
  g.push().move(0, 0, -D).rotY(-q); side(g, lod, D, kind, e.wall?.colour, high, [true, false]); g.pop(); g.push().move(W, 0, 0).rotY(q); side(g, lod, D, kind, e.wall?.colour, high, [false, true]); g.pop(); g.push().move(W, 0, -D).rotY(Math.PI); side(g, lod, W, kind, e.wall?.colour, high, [false, false]); g.pop();
  // the flight
  const down = Math.min(FLOOR, ((D + 2.4) / GOING) * RISE), n = Math.floor(down / RISE), run = n * GOING, head = Math.min(down, (D / GOING) * RISE), lintel = head > 2.35 ? -Math.min(.7, head - 2.1) : -head, passage = lintel > -head + .01, dim = (y: number): number => Math.max(.16, 1 + y * .24);
  if (lod === 2) { skin(g, { layer: 'concrete', tint: [.9, .88, .84], dirt: .5 }); const v = (x: number, y: number, z: number): number => g.v(x, y, z, 0, .88, -.47, x, z, dim(y)), a = v(0, 0, 0), b = v(W, 0, 0), c = v(W, -down, -run), d = v(0, -down, -run); g.tri(a, b, c); g.tri(a, c, d); }
  else for (let k = 0; k < n; k++) {
    const z = -k * GOING, y = -(k + 1) * RISE, a = dim(y); skin(g, { layer: 'concrete', tint: [1.05, 1.03, .98], dirt: .5 }); g.ao = a; g.flat(0, z - GOING, W, z, y, true); g.push().move(W, 0, z).rotY(Math.PI); g.ao = a * .6; g.rect(0, y, W, y + RISE, 0); g.pop();
    if (!lod) { g.ao = a; g.layer('plain', { tint: [.46, .4, .2], rough: .9, dirt: .6 }); g.flat(.05, z - GOING, W - .05, z - GOING + .04, y + .003, true); }
  }
  g.ao = 1;
  // glazed walls going down, brighter where the lamps of the passage reach them
  const far = passage ? run + .2 : D, tile = (w: number, open: boolean): void => {
    const cols = lod === 2 ? 1 : Math.max(1, Math.round(w / 1.5)); skin(g, { layer: 'tiles-glazed', tint: [1.05, 1.03, .95], dirt: .4 });
    for (let k = 0; k < cols; k++) { const a = (w * k) / cols, b = (w * (k + 1)) / cols, y0 = open ? lintel : -down - .02; g.rect(a, y0, b, .02, 0, dim(y0), 1); }
  };
  g.push().rotY(q); g.push().move(0, 0, .002); tile(far, false); g.pop(); g.pop(); g.push().move(W, 0, -far).rotY(-q); g.push().move(0, 0, .002); tile(far, false); g.pop(); g.pop(); g.push().move(0, 0, -D + .002); tile(W, true); g.pop();
  const lit = (w: number, z: number, y0: number, y1: number, p: number): void => glow(g, LAMPLIGHT, (_, t) => p * (1 - t * .7), 0, y0, w, y1, z, 1, lod === 2 ? 1 : 2, 'always', false, .55);
  if (passage) { lit(W, -run - .19, -down, lintel + .4, .3); g.emit([1, .97, .9], 5, 'always'); if (lod < 2) for (let z = -D - .5; z > -run; z -= 1.3) g.box(W / 2 - .5, lintel - .06, z - .07, W / 2 + .5, lintel, z + .07, F.ny | F.pz | F.nz); }
  else lit(W, -D + .012, -head, Math.min(-.1, -head + 1), .16);
  // hand rails
  if (lod < 2) { const at = W > 3 ? [.09, W / 2, W - .09] : [.09, W - .09], k = RISE / GOING; steel(g); for (const x of at) { const mid = x > .1 && x < W - .1; g.tube([[x, mid ? 0 : .92, mid ? .25 : -.05], ...(mid ? [[x, .98, .25] as const] : []), [x, .95, -.05], [x, .95 - k * (run - .1), -run + .1]], .021, lod ? 5 : 8); if (mid) for (let s = .9; s < run; s += 1.5) g.bar(x, -s * k - RISE, -s, x, .95 - s * k, -s, .016, 5); } }
  frame(g, lod, e, W, T, page);
  if (e.roof) shelter(g, lod, e, W, D, T);
}

/** What stands over the mouth: two posts and a beam with the board, or the wrought arch of the twenties with a globe at each end. */
/** Dark enough to be the paint of iron posts. */
const dark = (c: string): boolean => parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) + parseInt(c.slice(5, 7), 16) < 330;
function frame(g: Geo, lod: Lod, e: Entrance, W: number, T: number, page: TextPage): void {
  const front = e.boards?.find((b) => (b.on ?? 'front') === 'front'), back = e.boards?.find((b) => b.on === 'back'); if (!e.head || e.head === 'none') { if (front) over(g, lod, page, front, back, W, 0); return; }
  const m = T / 2, y0 = front?.y0 ?? 2.35, y1 = front?.y1 ?? 2.8, disc = e.signs?.find((s) => s.kind === 'disc' && s.x > 0 && s.x < W);
  if (e.head === 'beam') { iron(g, front && dark(front.colour) ? front.colour : '#1a2550'); for (const x of [-m, W + m]) { if (lod) g.box(x - .055, 0, -.055, x + .055, y1 + .04, .055, 55); else g.bevel(x - .055, 0, -.055, x + .055, y1 + .04, .055, .01); } g.box(-m, y1, -.07, W + m, y1 + .05, .07); g.box(-m, y0 - .05, -.07, W + m, y0, .07); for (const b of e.boards ?? []) if ((b.on ?? 'front') === 'front') over(g, lod, page, b, b === front ? back : undefined, W, 0, disc?.x, (disc?.size ?? 0) * .54); return; }
  if (e.head === 'lanterns') { lanterns(g, lod, W, m, y0, y1); if (front) { // the roundel sits in the middle of the beam and parts the words
    const two = front.text.split(front.text.includes('|') ? /\s*\|\s*/ : ' '), mid = disc ? disc.size * .54 : 0; for (const [b, turn] of [[front, 0], [back ?? front, 1]] as const) { g.push(); if (turn) g.move(W, 0, 0).rotY(Math.PI); if (disc && two.length === 2) { const c = turn ? W - disc.x : disc.x; board(g, lod, page, { ...b, text: two[0]!, x0: undefined, x1: undefined }, .02, c - mid, -.01, .06); board(g, lod, page, { ...b, text: two[1]!, x0: undefined, x1: undefined }, c + mid, W - .02, -.01, .06); } else board(g, lod, page, b, b.x0 ?? .02, b.x1 ?? W - .02, -.01, .06); g.pop(); } } return; }
  const post = (x: number): void => { g.push().move(x, 0, 0); iron(g, '#1b2230'); if (lod === 2) { g.box(-.05, 0, -.05, .05, y1 + .1, .05, 51); g.emit([1, .9, .72], 12, 'night'); g.box(-.13, y1 + .12, -.13, .13, y1 + .4, .13, 55); g.pop(); return; } g.lathe([[.11, 0], [.11, .28], [.08, .34], [.06, .44], [.052, 1.2], [.072, 1.25], [.052, 1.3], [.045, y1 - .3], [.066, y1 - .25], [.05, y1 - .18], [.05, y1], [.1, y1 + .04], [.11, y1 + .08], [.06, y1 + .1]], lod ? 7 : 14); g.emit([1, .9, .72], 12, 'night'); g.sphere(0, y1 + .26, 0, .165, lod ? 9 : 18); iron(g, '#1b2230'); g.lathe([[.06, y1 + .41], [.05, y1 + .44], [.015, y1 + .48], [0, y1 + .56]], 8); g.pop(); };
  post(-m); post(W + m); iron(g, '#1b2230'); g.bar(-m, y0 - .04, 0, W + m, y0 - .04, 0, .017, 6); g.bar(-m, y1 + .04, 0, W + m, y1 + .04, 0, .017, 6); if (front) over(g, lod, page, front, back, W, .03);
  if (lod < 2) { iron(g, '#1b2230'); const s = lod ? 8 : 20, up = Math.min(.5, W * .16); g.tube(Array.from({ length: s + 1 }, (_, i): [number, number, number] => { const t = i / s; return [-m + (W + 2 * m) * t, y1 + .06 + Math.sin(t * Math.PI) * up, 0]; }), .02, lod ? 4 : 7); if (!lod) for (const d of [-1, 1]) for (const [c, r] of [[.12, .13], [.3, .09]] as const) g.tube(Array.from({ length: 18 }, (_, i): [number, number, number] => { const a = -Math.PI / 2 + (i / 17) * 7, R = r * (1 - (i / 17) * .8); return [W / 2 + d * (W * c + Math.cos(a) * R), y1 + .06 + r + Math.sin(a) * R, 0]; }), .009, 5); }
}
/** Iron standards of the twenties: a square foot, a slim shaft, a glazed lantern with six sides and a crown on it, and the beam between them. */
function lanterns(g: Geo, lod: Lod, W: number, m: number, y0: number, y1: number): void {
  const T = y1 + .28; for (const x of [-m, W + m]) {
    g.push().move(x, 0, 0); iron(g, '#15171a'); if (lod === 2) { g.box(-.09, 0, -.09, .09, .5, .09, 55); g.box(-.05, .5, -.05, .05, T, .05, 51); } else { g.box(-.13, 0, -.13, .13, .42, .13, 55); g.box(-.1, .42, -.1, .1, .5, .1, 55); g.lathe([[.085, .5], [.06, .62], [.058, 1.25], [.08, 1.3], [.058, 1.36], [.052, y0 - .1], [.075, y0 - .05], [.075, y1 + .05], [.05, y1 + .1], [.045, T]], lod ? 7 : 14); }
    const n = 6, ring = (r: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [Math.sin((i / n) * 6.2832) * r, Math.cos((i / n) * 6.2832) * r]), pane = (r0: number, h0: number, r1: number, h1: number): void => { const a = ring(r0), b = ring(r1); for (let i = 0; i < n; i++) g.poly([[a[i]![0], h0, a[i]![1]], [a[i + 1]![0], h0, a[i + 1]![1]], [b[i + 1]![0], h1, b[i + 1]![1]], [b[i]![0], h1, b[i]![1]]]); };
    pane(.05, T, .16, T + .06); g.emit([1, .8, .48], 6, 'night'); pane(.15, T + .06, .24, T + .4); iron(g, '#15171a'); if (lod < 2) for (const [a, b] of ring(1).slice(0, n)) g.bar(a * .155, T + .06, b * .155, a * .245, T + .4, b * .245, .012, 4); pane(.27, T + .4, .25, T + .44); pane(.25, T + .44, .07, T + .6); g.cyl(0, 0, T + .58, T + .68, .05, .03, 6); g.sphere(0, T + .72, 0, .04, 6); g.pop();
  }
  iron(g, '#15171a'); g.box(-m, y1, -.06, W + m, y1 + .05, .06); g.box(-m, y0 - .05, -.06, W + m, y0, .06);
}
/** The board over the mouth, read from the street and, if it has another side, from behind. */
function over(g: Geo, lod: Lod, page: TextPage, b: NonNullable<Entrance['boards']>[number], back: typeof b | undefined, W: number, inset: number, /** Middle and half the width of a roundel that parts the words. */ mid?: number, half = 0): void {
  const x0 = b.x0 ?? inset, x1 = b.x1 ?? W - inset; if (b.text.includes('|')) { const two = b.text.split('|').map((q) => q.trim()), c = mid ?? (x0 + x1) / 2, r = mid === undefined ? .02 : half; for (const turn of [0, 1]) { g.push(); if (turn) g.move(W, 0, -.03).rotY(Math.PI); const at = turn ? W - c : c, l = turn ? W - x1 : x0, k = turn ? W - x0 : x1; board(g, lod, page, { ...b, text: two[0]! }, l, at - r, turn ? 0 : -.03, turn ? .05 : .08); board(g, lod, page, { ...b, text: two[1]! }, at + r, k, turn ? 0 : -.03, turn ? .05 : .08); g.pop(); } return; } board(g, lod, page, b, x0, x1, -.03, .08); g.push().move(W, 0, -.03).rotY(Math.PI); board(g, lod, page, back ?? { ...b, text: back ? b.text : b.text }, W - x1, W - x0, 0, .05); g.pop();
}

/** A roof on posts over the whole well. */
function shelter(g: Geo, lod: Lod, e: Entrance, W: number, D: number, T: number): void {
  const r = e.roof!, y = r.top, o = r.out ?? .4, x0 = -T - .1, x1 = W + T + .1, z0 = -D - T - .1, z1 = o, c = r.colour ?? '#3a3f45'; iron(g, c);
  const n = Math.max(1, Math.round((z1 - z0) / 2.8)); for (const x of [x0 + .12, x1 - .12]) for (let k = 0; k <= n; k++) { const z = z0 + .15 + ((z1 - z0 - .3) * k) / n; if (z > -.2 && z < z1 - .4) continue; g.box(x - .05, 0, z - .05, x + .05, y - .1, z + .05, 51); }
  if (r.kind === 'gable') { const m = (x0 + x1) / 2, h = (x1 - x0) * .22; for (const s of [-1, 1]) { const a = s < 0 ? x0 : x1; g.poly(s < 0 ? [[a, y - h, z1], [m, y, z1], [m, y, z0], [a, y - h, z0]] : [[m, y, z1], [a, y - h, z1], [a, y - h, z0], [m, y, z0]]); g.poly(s < 0 ? [[a, y - h, z0], [m, y, z0], [m, y, z1], [a, y - h, z1]] : [[m, y, z0], [a, y - h, z0], [a, y - h, z1], [m, y, z1]]); } g.poly([[x0, y - h, z1], [x1, y - h, z1], [m, y, z1]]); return; }
  if (r.kind === 'glass') { g.box(x0, y - .1, z0, x0 + .08, y, z1); g.box(x1 - .08, y - .1, z0, x1, y, z1); const k = Math.max(1, Math.round((z1 - z0) / 1.2)); for (let i = 0; i <= k; i++) { const z = z0 + ((z1 - z0) * i) / k; g.box(x0, y - .09, z - .025, x1, y - .01, z + .025); } g.glass([.10, .13, .13], .1); g.flat(x0, z0, x1, z1, y - .02, true); g.flat(x0, z0, x1, z1, y - .03, false); }
  else { g.box(x0, y - .18, z0, x1, y, z1); }
  g.emit([1, .96, .88], 6, 'night'); if (lod < 2) for (let z = z0 + .8; z < z1 - .3; z += 1.8) g.box((x0 + x1) / 2 - .3, y - .21, z - .05, (x0 + x1) / 2 + .3, y - .185, z + .05, F.ny | F.pz | F.nz);
}
