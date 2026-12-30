import { EdgeKind, type Building, type FacadeStyle } from '../../../contracts/tile';
import { LIT_STREETS, type P2 } from '../extras';
import { F, type Geo } from '../kit/geo';
import { K, type RGB } from '../kit/mats';
import { pr, prAspect } from '../kit/print';
import { hyp, hash } from '../kit/rng';
import type { SignStyle } from '../signs/style';
import type { BuildCtx } from './building';
import { balustrade, cornice, pilaster, roomGlass, skin, type Lod, type Skin, type WinSpec } from './parts';
import { lettering } from './shop';
import { specFor, type Spec } from './style';

/**
 * Places everyone knows, by map id. `adapt` mends the record and picks the look; `decorate` adds what no generator would: the screens at
 * Piccadilly Circus, columns, domes and statues, street stalls, and floodlight that comes up from the ledges.
 */
const SCREENS = 153661809, PAVILION = 369245408, PORTICO = 381538676, CRITERION = 149173459, LILLYWHITES = 153661783, COVENTRY = 153661791, SWAN = 183994034, SWAN_TWICE = 289660524, ROYAL = 290406000, FOUNTAIN = 583928480, TICKETS = 123346909, SOUVENIRS = 123346913, TURRETS = [381538692, 381538693];

const PORTLAND: RGB = [1.2, 1.08, .91], CREAM: RGB = [1.3, 1.18, 1], WHITE: RGB = [.78, .77, .72];
const ashlar = (tint: RGB): Skin => ({ layer: 'stone-ashlar', tint, dirt: .14 }), smooth = (tint: RGB): Skin => ({ layer: 'stone-smooth', tint, dirt: .16 });
const sash = (o: Partial<WinSpec> = {}): WinSpec => ({ share: .54, max: 1.9, tall: .68, sill: .62, kind: 'sash', nx: 2, ny: 2, head: 'architrave', reveal: .3, ...o });
/** Clean Portland stone: what the Crown Estate keeps along Regent Street and round the Circus. */
function stone(b: Building, o: Partial<Spec> = {}, tint: RGB = PORTLAND, style: FacadeStyle = 'portland-commercial'): Spec {
  return { ...specFor({ ...b, style }), wall: ashlar(tint), trim: smooth(tint), brick: ashlar(tint), gf: ashlar(tint), frame: WHITE, flood: 0, mansard: true, bay: 3.2, order: null, win: (f, n) => sash(f === 1 ? { head: 'pediment', tall: .7, balcony: 'stone', sill: .5 } : f === n - 1 ? { tall: .56, max: 1.3 } : { head: f === 2 ? 'keystone' : 'architrave' }), ...o };
}
/** Plain windows, for fronts with bills hung over them. */
const HUNG = (): WinSpec => sash();
const fronts = (b: Building, ...e: number[]): void => { for (const k of e) b.edges[k] = EdgeKind.Front; };
/** Does this building face one of the streets that are lit up at night? */
function onLitStreet(b: Building): boolean {
  const r = b.rings[0], n = r.length / 2; if (b.levels < 3) return false; for (let i = 0; i < n; i++) { if (b.edges[i] !== EdgeKind.Front) continue; const j = (i + 1) % n, x = (r[i * 2] + r[j * 2]) / 2, z = (r[i * 2 + 1] + r[j * 2 + 1]) / 2;
    for (const l of LIT_STREETS) for (let k = 0; k + 1 < l.length; k++) { const [ax, az] = l[k], dx = l[k + 1][0] - ax, dz = l[k + 1][1] - az, u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); if (hyp(ax + dx * u - x, az + dz * u - z) < 19) return true; } } return false;
}
/** West End houses: the name down the blade sign, the walls (by map order) with canopy and bills, and the colours of the sign. */
interface House { name: string; on: readonly number[]; /** Which show, 1 to 4. */ bill: number; bg: SignStyle['bg']; ink: SignStyle['ink'] }
const RED: SignStyle['bg'] = [.5, .008, .012], IVORY: SignStyle['bg'] = [1, .85, .62], NAVY: SignStyle['bg'] = [.01, .025, .12], GOLD: SignStyle['bg'] = [1, .72, .2];
const HOUSES: Record<number, House> = {
  149173469: { name: 'LYRIC', on: [3, 2], bill: 1, bg: IVORY, ink: RED }, 149173453: { name: 'APOLLO', on: [3], bill: 3, bg: RED, ink: IVORY }, 149173466: { name: 'GIELGUD', on: [5], bill: 2, bg: NAVY, ink: GOLD }, 149173477: { name: 'SONDHEIM', on: [5], bill: 4, bg: IVORY, ink: [.02, .02, .03] },
  149173471: { name: 'PALACE', on: [1, 12], bill: 4, bg: RED, ink: GOLD }, 149173474: { name: 'PRINCE EDWARD', on: [5], bill: 1, bg: NAVY, ink: IVORY }, 149173476: { name: 'PRINCE OF WALES', on: [28], bill: 1, bg: [.02, .09, .5], ink: IVORY }, 107056902: { name: 'PHOENIX', on: [17], bill: 2, bg: RED, ink: GOLD },
  149173473: { name: 'PICCADILLY', on: [6], bill: 3, bg: IVORY, ink: NAVY }, 180594280: { name: 'EMPIRE', on: [14], bill: 2, bg: RED, ink: IVORY }, 995954637: { name: 'HIPPODROME', on: [1], bill: 1, bg: RED, ink: GOLD },
};
interface Known { /** Strength of the floodlight, 0 to 1. */ light: number; spec(b: Building): Spec }
const KNOWN: Record<number, Known> = {
  [SCREENS]: { light: .62, spec: (b) => { b.eaves = b.base + 24.2; b.ridge = b.eaves; return stone(b); } },
  [PAVILION]: { light: 1, spec: (b) => { b.levels = 5; b.roof = 'flat'; b.ridge = b.eaves; return stone(b, { mansard: false, storeys: [1.3, 1.25, 1.1, .9, .8], bay: 3.12, attic: 2, win: (f, n) => sash({ share: .4, max: 1.25, tall: f === n - 1 ? .5 : .68, head: f === 1 ? 'pediment' : 'architrave' }) }, CREAM); } },
  [CRITERION]: { light: 1, spec: (b) => { fronts(b, 1); b.levels = 6; b.roof = 'mansard'; b.ridge = b.eaves + 3.2; return stone(b, { bay: 2.9, win: (f, n) => sash(f === 1 ? { head: 'arch', round: true, tall: .74, max: 1.7, share: .56, sill: .4, balcony: 'stone' } : f === n - 1 ? { tall: .56 } : { head: f === 2 ? 'pediment' : 'keystone' }) }, CREAM); } },
  [LILLYWHITES]: { light: .95, spec: (b) => { fronts(b, 1, 7); return stone(b, { bay: 3 }); } },
  [COVENTRY]: { light: .9, spec: (b) => { b.roof = 'mansard'; b.ridge = b.eaves + 3; return stone(b, { bay: 3.4 }); } },
  [SWAN]: { light: 1, spec: (b) => stone(b, { bay: 3.4 }) },
  [ROYAL]: { light: 1, spec: (b) => { if (b.edges.length === 17) { fronts(b, 4, 6); const r = b.rings[0]; for (const k of [14, 15, 16]) { r[k * 2] = -563.6; r[k * 2 + 1] = -652.83; } /* a sliver at the far end made the roof fold into a spike */ } return stone(b); } },
  176172886: { light: .72, spec: (b) => stone(b) }, 107803105: { light: .6, spec: (b) => stone(b, {}, CREAM) },
  33719501: { light: .5, spec: (b) => { b.roof = 'flat'; b.ridge = b.eaves; return stone(b); } },
  289660517: { light: .9, spec: (b) => stone(b, { bay: 3.6 }) },
  149173469: { light: .8, spec: (b) => ({ ...stone(b, { bands: 'all', quoins: true, win: HUNG }), wall: { layer: 'brick-red', tint: [1.25, 1.1, 1], dirt: .3 } }) }, 149173453: { light: .85, spec: (b) => stone(b, { win: HUNG }, CREAM) }, 149173466: { light: .85, spec: (b) => stone(b, { win: HUNG }, CREAM) },
  149173477: { light: .85, spec: (b) => { b.levels = 5; b.eaves = b.base + 17.4; b.ridge = b.eaves + 3; return stone(b, { bay: 2.6, win: HUNG }); } },
  180594280: { light: .85, spec: (b) => { b.roof = 'flat'; b.ridge = b.eaves; return stone(b, { win: HUNG }, CREAM); } },
  149173471: { light: .8, spec: (b) => ({ ...stone((b.levels = 5, b), { bands: 'all', quoins: true, stripes: true, bay: 3, win: (f, n) => sash({ head: f === n - 1 ? 'keystone' : 'arch', round: true, max: 1.6, share: .52, tall: .72 }) }), wall: { layer: 'terracotta', tint: [1.5, .78, .62], dirt: .25 } }) },
};
/** Floodlight on a building, 0 for none. */
const lightOf = (b: Building): number => KNOWN[b.id]?.light ?? (onLitStreet(b) ? .92 : 0);

/** Corrections for real buildings everyone knows, by map id. Called for every level before anything is built, so changes to `b` hold for all of them. */
export const adapt = (b: Building, s: Spec): Spec => KNOWN[b.id]?.spec(b) ?? (onLitStreet(b) ? stone(b, { order: { from: 1, span: 3, round: (b.seed & 1) === 0, every: 1 }, strip: b.seed % 3 !== 0 }) : s);

interface Wall { ax: number; az: number; tx: number; tz: number; L: number; kind: number }
/** Outer walls in the tile's frame, in map order. */
const walls = (b: Building, c: Pick<BuildCtx, 'ox' | 'oz'>): Wall[] => { const r = b.rings[0], n = r.length / 2; return Array.from({ length: n }, (_, i) => { const j = (i + 1) % n, dx = r[j * 2] - r[i * 2], dz = r[j * 2 + 1] - r[i * 2 + 1], L = hyp(dx, dz) || 1e-6; return { ax: r[i * 2] - c.ox, az: r[i * 2 + 1] - c.oz, tx: dx / L, tz: dz / L, L, kind: b.edges[i] }; }); };
/** Work in the frame of one wall: x along it, y above `y`, z out of it. */
const onWall = (g: Geo, w: Wall, y: number, f: (L: number) => void): void => { g.push(); g.wall(w.ax, y, w.az, w.tx, w.tz); f(w.L); g.pop(); };
const first = (g: Geo, slot: number): [vertex: number, index: number] => { let i = g.nv; while (i > 0 && g.slt[(i - 1) * 2] === slot) i--; let t = g.ni; while (t > 0 && g.idx[t - 1] >= i) t--; return [i, t]; };

/** Street plates the map hangs on buildings that are drawn by hand here would float in the air. */
export const unhung = (x: number, z: number): boolean => hyp(x + 442.3, z + 645.8) < 4.5 || hyp(x + 418.6, z + 670.2) < 4 || hyp(x + 478.9, z + 641.2) < 3;
/** Extra geometry on particular buildings, after the generated front. The frame is the tile's. */
export function decorate(g: Geo, lod: Lod, b: Building, c: BuildCtx, lines: readonly number[]): void {
  const id = b.id; if (id === SWAN_TWICE || id === FOUNTAIN || id === PORTICO || id === TICKETS || id === SOUVENIRS || TURRETS.includes(id)) {
    [g.nv, g.ni] = first(g, c.slot); // built by hand instead, or stands somewhere else already
    if (id === TICKETS) stall(g, lod, b, c, 20.22, -1.15, 'theatre', 'THEATRE TICKETS', [.012, .03, .11], [1, .84, .3]); else if (id === SOUVENIRS) stall(g, lod, b, c, 20.36, 0, 'supermarket', 'LONDON SOUVENIRS', [.42, .01, .012], [1, .95, .85]); else if (id !== SWAN_TWICE && id !== FOUNTAIN && id !== PORTICO) turret(g, lod, b, c); return;
  }
  const light = lightOf(b), house = HOUSES[id], ws = walls(b, c), H = b.eaves - b.base, n = lines.length - 1; if (!light) { if (house) theatre(g, lod, b, c, ws, house); return; }
  if (id === PAVILION) pavilion(g, lod, b, c, ws, lines); if (id === ROYAL && b.edges.length === 17) fireOffice(g, lod, b, c, ws, lines);
  late(g, b, c); lightUp(g, b, c, ws, light, lines[1], lines[id === PAVILION ? 3 : Math.max(1, n - 1)], H);
  if (house) theatre(g, lod, b, c, ws, house); if (id === ROYAL && b.edges.length === 17) { const w = ws[5]; g.push(); g.wall(w.ax, b.eaves - 1, w.az, w.tx, w.tz); g.move(w.L / 2, 0, -5); dome(g, lod, 8.4, 7.4, 6.2, PORTLAND); g.pop(); }
  if (id === SWAN) { const w = ws[0]; for (const x of [3.9, w.L - 3.9]) { g.push(); g.wall(w.ax, b.eaves - 1, w.az, w.tx, w.tz); g.move(x, 0, -4.1); dome(g, lod, 7, 7, 5.8, PORTLAND); g.pop(); } }
  if (id === SCREENS) screens(g, lod, b, c); if (id === 149173471) for (const [k, x] of [[1, 6], [12, 3.2]]) { const w = ws[k]; g.push(); g.wall(w.ax, b.eaves - .6, w.az, w.tx, w.tz); g.move(x, 0, -2.6); dome(g, lod, 4.6, 4.6, 4.4, PORTLAND); g.pop(); }
}

// ---- light ---------------------------------------------------------------
/** Shops round the Circus and along Regent Street stay lit well into the evening. */
function late(g: Geo, b: Building, c: BuildCtx): void {
  for (let i = first(g, c.slot)[0]; i < g.nv; i++) if (g.mt[i * 4] === K.SHOP && g.ext[i * 4 + 3] < 23 * 8) g.ext[i * 4 + 3] = 23 * 8;
  const r = b.rings[0]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]); x1 = Math.max(x1, r[k]); z0 = Math.min(z0, r[k + 1]); z1 = Math.max(z1, r[k + 1]); }
  for (let k = c.glows.length - 1; k >= 0; k--) { const q = c.glows[k]; if (q.x0 < x0 - 3 || q.x0 > x1 + 3 || q.z0 < z0 - 3 || q.z0 > z1 + 3) break; q.close = Math.max(q.close, 23); }
}
/** Floodlight on the fronts, from fittings on the ledge over the shops (`y1`) and on the main cornice (`y2`): stone just above them is bright, what leans over catches more, what faces up stays dark. */
function lightUp(g: Geo, b: Building, c: BuildCtx, ws: readonly Wall[], power: number, y1: number, y2: number, H: number): void {
  const [i0, t0] = first(g, c.slot), mid = new Float32Array(g.nv - i0), fr = ws.filter((w) => w.kind === EdgeKind.Front && w.L > .4);
  for (let t = t0; t < g.ni; t += 3) { let y = 0; for (let k = 0; k < 3; k++) y += g.pos[g.idx[t + k] * 3 + 1] / 3; for (let k = 0; k < 3; k++) mid[g.idx[t + k] - i0] = y - b.base; }
  for (let i = i0; i < g.nv; i++) {
    if (g.mt[i * 4] >= 200) continue; g.ext[i * 4] = 0; const m = mid[i - i0], y = g.pos[i * 3 + 1] - b.base; if (m < y1 - .25 || y > H + 3.2) continue;
    const x = g.pos[i * 3], z = g.pos[i * 3 + 2]; let out = -1, w: Wall | null = null; for (const q of fr) { const s = (x - q.ax) * q.tx + (z - q.az) * q.tz; if (s < -.9 || s > q.L + .9) continue; const d = -(x - q.ax) * q.tz + (z - q.az) * q.tx; if (d > -.5 && d < 3.4) { w = q; out = d; break; } } if (!w) continue;
    const ny = g.nrm[i * 4 + 1] / 127, nf = (-g.nrm[i * 4] * w.tz + g.nrm[i * 4 + 2] * w.tx) / 127, up = m >= y2 - .05, u = Math.min(1, Math.max(0, up ? (y - y2) / Math.max(1, H - y2 + .6) : (y - y1) / Math.max(1, y2 - y1)));
    const k = (up ? .82 - .34 * u : 1 - .58 * u ** .85) * (ny > .5 ? .3 : ny < -.35 ? 1.12 : .62 + .38 * Math.max(0, nf)) + Math.min(.16, Math.max(0, out) * .3); g.ext[i * 4] = Math.round(255 * Math.min(1, power * k));
  }
}

// ---- classical pieces ----------------------------------------------------
/** Robed stone figure, `h` metres tall, on the current origin. */
function figure(g: Geo, lod: Lod, h: number, seed: number): void {
  if (lod === 2) { g.box(-h * .12, 0, -h * .1, h * .12, h, h * .1, F.pz | F.px | F.nx); return; } const n = lod === 0 ? 10 : 5, s = seed % 2 < 1 ? 1 : -1; g.push().scale(h / 1.95).rotY((seed % 1 - .5) * .8);
  g.lathe(lod === 0 ? [[.36, 0], [.33, .08], [.29, .5], [.22, .95], [.2, 1.05], [.25, 1.3], [.21, 1.48], [.08, 1.56], [.065, 1.64]] : [[.36, 0], [.21, 1], [.25, 1.32], [.07, 1.6]], n); g.sphere(0, 1.76, .02, .125, lod === 0 ? 8 : 5);
  g.bar(s * .2, 1.42, 0, s * .44, 1.72, .12, .055, lod === 0 ? 6 : 3); g.bar(s * .44, 1.72, .12, s * .4, 2.1, .14, .045, lod === 0 ? 6 : 3); g.bar(-s * .22, 1.42, 0, -s * .36, 1.02, .16, .055, lod === 0 ? 6 : 3); g.pop();
}
/** Square French dome in lead on a stone drum, with a lantern and a flagstaff. Middle of the base at the origin. */
function dome(g: Geo, lod: Lod, w: number, d: number, h: number, tint: RGB): void {
  const t = smooth(tint), y0 = 1.9, P = lod === 2 ? [[1, 0], [.84, .5], [.24, 1]] : [[1, 0], [.985, .13], [.945, .28], [.86, .46], [.72, .65], [.54, .81], [.36, .93], [.25, 1]], all = F.all & ~F.ny;
  skin(g, t); g.flood(.8); g.box(-w / 2, 0, -d / 2, w / 2, y0, d / 2, all); g.flood(.95); g.box(-w / 2 - .28, y0, -d / 2 - .28, w / 2 + .28, y0 + .32, d / 2 + .28);
  g.layer('lead', { tint: [1.7, 1.85, 1.8], dirt: .3 }); for (let q = 0; q < 4; q++) { g.push().rotY((q * Math.PI) / 2); const a = q % 2 ? d : w, e = q % 2 ? w : d; for (let i = 0; i + 1 < P.length; i++) { const [s0, t0] = P[i], [s1, t1] = P[i + 1]; g.flood(.62 * (1 - .5 * t0)); g.poly([[-a / 2 * s0, y0 + .32 + t0 * h, e / 2 * s0], [a / 2 * s0, y0 + .32 + t0 * h, e / 2 * s0], [a / 2 * s1, y0 + .32 + t1 * h, e / 2 * s1], [-a / 2 * s1, y0 + .32 + t1 * h, e / 2 * s1]]); }
    if (lod < 2) { skin(g, t); g.flood(.9); const r = h * .13, z = e / 2 * .93, y = y0 + .4 + h * .24; g.prism([[-r * 1.2, y - r * 1.5], [r * 1.2, y - r * 1.5], [r * 1.2, y], [r * .85, y + r * .85], [0, y + r * 1.25], [-r * .85, y + r * .85], [-r * 1.2, y]], z - e * .2, z + .16); g.emit([1, .78, .5], .5, 'night').push().move(0, y - r * .1, z + .17); g.poly(Array.from({ length: 10 }, (_, i) => [Math.cos(i / 10 * 6.283) * r * .7, Math.sin(i / 10 * 6.283) * r * .7, 0] as const)); g.pop(); g.layer('lead', { tint: [1.7, 1.85, 1.8], dirt: .3 }); } g.pop(); }
  const y = y0 + .32 + h, a = w * .125, e = d * .125; skin(g, t); g.flood(.85); g.box(-a - .12, y, -e - .12, a + .12, y + .22, e + .12); for (const q of [-1, 1]) for (const p of [-1, 1]) g.box(q * a - .13, y + .22, p * e - .13, q * a + .13, y + 1.5, p * e + .13, F.pz | F.px | F.nx | F.nz); g.box(-a - .2, y + 1.5, -e - .2, a + .2, y + 1.72, e + .2); g.emit([1, .8, .55], .7, 'night'); g.box(-a * .7, y + .22, -e * .7, a * .7, y + 1.5, e * .7, F.pz | F.px | F.nx | F.nz); g.layer('lead', { tint: [1.7, 1.85, 1.8], dirt: .3 }).flood(.4); g.lathe([[a * 1.25, y + 1.72], [a * 1.1, y + 2.1], [a * .55, y + 2.5], [.08, y + 2.75], [.05, y + 3.6]], lod === 0 ? 14 : 8); g.mat('iron-white'); g.bar(0, y + 3.4, 0, 0, y + 6.4, 0, .045, 5);
}
/** Row of stone arches standing `d` in front of a wall, joints cut in the piers, a lamp in every arch. */
function arcade(g: Geo, lod: Lod, L: number, H: number, n: number, d: number, tint: RGB): void {
  const bw = L / n, p = bw * .19, r = bw / 2 - p, sp = Math.min(H - 1 - r, 3.1), N = lod === 0 ? 14 : 8, t = ashlar(tint);
  for (let i = 0; i < n; i++) { const x = bw * i, m = x + bw / 2; skin(g, t); g.prism([[x, 0], [x + p, 0], [x + p, sp], ...Array.from({ length: N - 1 }, (_, k) => { const a = Math.PI - (Math.PI * (k + 1)) / N; return [m + Math.cos(a) * r, sp + Math.sin(a) * r] as const; }), [x + bw - p, sp], [x + bw - p, 0], [x + bw, 0], [x + bw, H], [x, H]], 0, d);
    skin(g, smooth(tint)); g.prism([[m - .16, sp + r - .06], [m + .16, sp + r - .06], [m + .26, H - .3], [m - .26, H - .3]], d, d + .1); g.box(x - p, sp - .16, d - .02, x + p, sp + .06, d + .08, F.pz | F.py | F.ny | F.px | F.nx);
    if (lod < 2) { g.ao = .45; skin(g, t); for (let y = .6; y < H - .5; y += .52) { const e = y > sp ? Math.sqrt(Math.max(0, r * r - (y - sp) ** 2)) : r; if (y < sp + r * .9) { g.rect(x, y, m - e, y + .035, d + .004); g.rect(m + e, y, x + bw, y + .035, d + .004); } } g.ao = 1; g.mat('iron-black').bar(m, sp + r, d * .45, m, sp + r - .7, d * .45, .014, 4); g.emit([1, .74, .42], 12, 'night').lathe([[.05, sp + r - 1.05], [.15, sp + r - .95], [.17, sp + r - .75], [.06, sp + r - .66]], lod === 0 ? 10 : 6, m, d * .45); } }
}

// ---- the Circus ----------------------------------------------------------
/** London Pavilion: giant half columns on the two street fronts, a portico with a pediment, and stone ladies along the parapet. */
function pavilion(g: Geo, lod: Lod, b: Building, c: BuildCtx, ws: readonly Wall[], lines: readonly number[]): void {
  const t = smooth(CREAM), H = b.eaves - b.base; ws.forEach((w, k) => { if (w.L < 6) return; onWall(g, w, b.base, (L) => {
    const n = Math.max(1, Math.round((L - .3) / 3.12)), main = k !== 2; for (let i = 0; i <= n; i++) { const x = Math.min(L - .56, Math.max(.56, (L * i) / n)); if (main) { pilaster(g, lod, x, .94, lines[1] + .18, lines[3] - .18, .34, t, true, true); if (i % 2 === 0) { skin(g, t); g.box(x - .42, H, -.5, x + .42, H + .5, .3, F.all & ~F.ny); g.push().move(x, H + .5, -.1); figure(g, lod, 2.3, hash(i, k) * 9); g.pop(); } } else pilaster(g, 2, x, .7, lines[1] + .18, lines[3] - .18, .2, t, false); }
    if (k !== 16) return; // portico over the pavement in the middle of the south front
    const x0 = L / 2 - 4.4, x1 = L / 2 + 4.4, d = 2.7, y0 = lines[1] - .1, y1 = lines[3] + .1; skin(g, t); g.box(x0 - .2, y0 - .55, 0, x1 + .2, y0, d + .2, F.all & ~F.nz); balustrade(g, lod, x0, x1, y0, .9, d + .1, t);
    for (let i = 0; i < 4; i++) { const x = x0 + .6 + ((x1 - x0 - 1.2) * i) / 3; skin(g, t); g.cyl(x, d - .6, y0, y0 + .5, .56, .52, lod === 0 ? 16 : 8, true); g.lathe([[.46, y0 + .5], [.455, y0 + 3], [.39, y1 - .75], [.44, y1 - .7], [.6, y1 - .1]], lod === 0 ? 16 : 8, x, d - .6); g.box(x - .62, y1 - .1, d - 1.22, x + .62, y1, d + .02); g.lathe([[.4, -.55], [.36, y0 - .55]], lod === 0 ? 14 : 7, x, d - .6); }
    skin(g, t); g.box(x0 - .1, y1, 0, x1 + .1, y1 + .8, d + .05, F.all & ~F.nz); g.push().move(0, 0, d + .05); cornice(g, lod, 'classical', x0 - .1, x1 + .1, y1 + .8, t); g.pop(); const yp = y1 + 1.3, m = (x0 + x1) / 2; skin(g, t); g.prism([[x0 - .4, yp], [x1 + .4, yp], [m, yp + 2.1]], 0, d - .1); for (const s of [0, 1]) { const len = hyp(4.9, 2.2), a = Math.atan2(2.2, 4.9); g.push(); if (s) g.move(m, yp + 2.2, 0).rotZ(-a); else g.move(x0 - .5, yp, 0).rotZ(a); g.box(0, 0, 0, len, .34, d + .35, F.all & ~F.nz); g.pop(); }
    for (const x of [x0 + .2, m, x1 - .2]) { g.push().move(x, x === m ? yp + 2.4 : yp + .35, d - .7); figure(g, lod, 2.2, x); g.pop(); }
  }); });
}
/** County Fire Office: the arcade that closes the view up Lower Regent Street, columns over it, Britannia's dome on top. */
function fireOffice(g: Geo, lod: Lod, b: Building, c: BuildCtx, ws: readonly Wall[], lines: readonly number[]): void {
  const t = smooth(PORTLAND), n = lines.length - 1, w = ws[5]; onWall(g, w, b.base, (L) => {
    arcade(g, lod, L, lines[1], 5, .95, PORTLAND); balustrade(g, lod, 0, L, lines[1], .85, .95, t); const y0 = lines[1] + .1, y1 = lines[n - 1] - .15; for (let i = 0; i <= 6; i++) pilaster(g, lod, Math.min(L - .55, Math.max(.55, (L * i) / 6)), .9, y0, y1, .3, t, true, true);
    g.push().move(L / 2, b.eaves - b.base, -.2); skin(g, t); g.box(-2.6, 0, -.5, 2.6, 1.5, .4, F.all & ~F.ny); g.push().move(0, 1.5, 0); figure(g, lod, 3, 1.5); g.pop(); for (const x of [-1.9, 1.9]) { g.push().move(x, 1.5, 0); figure(g, lod, 1.7, x); g.pop(); } g.pop(); });
  const at = (x: number): P2 => [w.ax + c.ox + w.tx * x - w.tz * .6, w.az + c.oz + w.tz * x + w.tx * .6], p = at(0), q = at(w.L); c.glows.push({ x0: p[0], z0: p[1], x1: q[0], z1: q[1], nx: -w.tz, nz: w.tx, y: b.base + 3.4, h: 2, c: [2, 1.35, .7], open: 0, close: 24, after: 1 });
}
/** Rounded bay that climbs the corner of the Criterion from a corbel over the pavement and ends in a little lead dome. */
function turret(g: Geo, lod: Lod, b: Building, c: BuildCtx): void {
  const ws = walls(b, c), H = b.eaves - b.base + 2.6, n = 5, fh = (H - .5) / n, t = smooth(CREAM), ids = c.lib.byKind.office ?? [0], m = ws.length; let cx = 0, cz = 0; for (const w of ws) { cx += w.ax / m; cz += w.az / m; } const R = ws.map((w) => hyp(w.ax - cx, w.az - cz)).sort((p, q) => p - q)[m >> 1] + .08, N = lod === 0 ? 20 : 10; g.ao = 1;
  for (const w of ws) { if (w.L > 3) continue; onWall(g, w, b.base, (L) => { for (let f = 0; f < n; f++) { const y = .1 + f * fh, u = 1 - .5 * (f / n), side = Math.min(.2, L * .16), o = { x0: side, x1: L - side, y0: y + .85, y1: y + fh - .5 }; skin(g, t).flood(u); g.rect(0, y, L, o.y0); g.rect(0, o.y1, L, y + fh); g.rect(0, o.y0, o.x0, o.y1); g.rect(o.x1, o.y0, L, o.y1); const k = hash(b.id, f, Math.round(w.ax * 9)); if (L > .6) roomGlass(g, o, o, -.02, { ids, cls: 2 }, k, k > .5 ? 3 : 0, 1, 1, 3, WHITE, .8); else { skin(g, t).flood(u * .8); g.rect(o.x0, o.y0, o.x1, o.y1); }
      skin(g, t).flood(Math.min(1, u + .1)); g.box(-.05, y + fh - .32, 0, L + .05, y + fh - .1, .14, F.pz | F.ny | F.py); g.box(-.03, o.y0 - .12, 0, L + .03, o.y0, .08, F.pz | F.ny | F.py); } g.box(-.12, H - .42, 0, L + .12, H, .3, F.pz | F.ny | F.py); }); }
  g.push().move(cx, b.base, cz); skin(g, t).flood(.9); g.lathe([[.12, -2.5], [.3, -2.35], [.34, -2.1], [R * .5, -1.5], [R * .6, -1.42], [R * .82, -.75], [R * .92, -.66], [R, -.1], [R + .06, .1]], N);
  g.layer('lead', { tint: [1.7, 1.85, 1.8], dirt: .3 }).flood(.5); g.lathe([[R + .2, H], [R * .97, H + .5], [R * .84, H + 1.15], [R * .6, H + 1.75], [R * .28, H + 2.15], [.12, H + 2.35], [.1, H + 2.8], [.2, H + 2.95], [.1, H + 3.1], [.02, H + 4]], N); g.pop();
}
/** Street stall on the footprint of a small mapped building, moved `dx` to clear what stands beside it: lit counter behind glass, a glowing name board on every side, posters on the ends. */
function stall(g: Geo, lod: Lod, b: Building, c: BuildCtx, y: number, dx: number, room_: string, name: string, bg: SignStyle['bg'], ink: SignStyle['ink']): void {
  const ws = walls(b, c).map((w) => ({ ...w, ax: w.ax + dx })), T = 2.95, room = (c.lib.byKind[room_] ?? [0])[0], st: SignStyle = { font: 3, caps: 'upper', tracking: .04, bg, ink, lit: 'box', glow: [1, 1, 1] }, body = { tint: [bg[0] * .5 + .006, bg[1] * .5 + .006, bg[2] * .5 + .006] as RGB, rough: .5, dirt: .25 }; g.ao = 1;
  ws.forEach((w, k) => onWall(g, w, y, (L) => {
    g.layer('metal-paint', body); const bill = L < 2.6 && k % 2 === 0; g.box(-.02, -.5, -.1, L + .02, .98, 0, F.pz | F.py); if (!bill) g.box(-.06, .92, -.2, L + .06, .98, .22, F.all & ~F.nz); for (const x of [0, L]) g.box(x - .05, 0, -.05, x + .05, T, .03, F.pz | F.px | F.nx); if (L > 3) g.box(L / 2 - .03, .98, -.05, L / 2 + .03, 2.3, .02, F.pz | F.px | F.nx);
    if (bill) { const p = `theatre-${1 + (b.id + k) % 4}`, h = 1.8, q = h * (prAspect(p) || .5); g.print(pr(p), L / 2 - q / 2, .45, L / 2 + q / 2, .45 + h, .03, .9, 'night'); g.layer('metal-paint', body); g.rect(.05, .98, L - .05, 2.32, -.02); }
    else { g.raw(K.SHOP, room, 150, 0, [1, 1, 1], Math.min(255, Math.round(L * 16)), Math.round(2.6 * 40), 0, 24 * 8 - 1); g.rectUV(.05, .98, L - .05, 2.32, -.08, .05, .98, L - .05, 2.32); }
    g.layer('metal-paint', body); g.box(-.14, 2.32, -.1, L + .14, T, .14, F.all & ~F.nz); lettering(g, c.page, L > 2.6 ? name : name.split(' ')[1], st, -.1, 2.37, L + .1, T - .05, .15, 0, 24, 'fascia');
    const at = (x: number): P2 => [w.ax + c.ox + w.tx * x, w.az + c.oz + w.tz * x], p = at(0), q = at(L); c.glows.push({ x0: p[0], z0: p[1], x1: q[0], z1: q[1], nx: -w.tz, nz: w.tx, y: y + 1.6, h: 1.3, c: [1.5, 1.2, .85], open: 7, close: 23.5, after: .05 });
  }));
  g.layer('metal-paint', body); g.poly(ws.map((w) => [w.ax, y + T, w.az] as const));
  void lod;
}

// ---- theatres ------------------------------------------------------------
/** Milky plastic with tubes behind it, brightest along the middle. */
const lightbox = (g: Geo, x0: number, y0: number, x1: number, y1: number, z: number, c: RGB): void => { g.raw(K.TEXT, 0, 8, 0, c, 0, 0, 0, 0, 256 * 192); g.rect(x0, y0, x1, y1, z, 0, 1); };
/** What a West End theatre hangs on its front: a canopy of bulbs over the doors, the show in lit frames above it, and its name down a tall blade sign that reads from the far end of the street. */
function theatre(g: Geo, lod: Lod, b: Building, c: BuildCtx, ws: readonly Wall[], o: House): void {
  const H = b.eaves - b.base, iron = { tint: [.02, .02, .022] as RGB, rough: .6, dirt: .3 }, st: SignStyle = { font: 10, caps: 'upper', tracking: .1, bg: o.bg, ink: o.ink, lit: 'box', glow: [1, .9, .7] }; g.ao = 1;
  o.on.forEach((k, i) => { const w = ws[k]; if (!w || w.L < 5) return; onWall(g, w, b.base, (L) => {
    const cw = Math.min(L - .8, 15), x0 = (L - cw) / 2, x1 = x0 + cw, y0 = 3.2, y1 = 3.95, d = 2.1; g.layer('metal-paint', iron); g.box(x0, y0, 0, x1, y1, d, F.all & ~F.nz & ~F.ny); g.mat('gold-leaf'); for (const y of [y0 - .01, y1 - .02]) g.box(x0 - .03, y, 0, x1 + .03, y + .05, d + .04, F.all & ~F.nz);
    g.emit([1, .8, .52], .8, 'night'); g.flat(x0 + .06, .05, x1 - .06, d - .06, y0 - .012, false); g.emit([1, .82, .55], 9, 'night'); if (lod === 0) for (let x = x0 + .3; x < x1 - .2; x += .5) for (const z of [.5, 1.05, 1.6]) g.sphere(x, y0 - .03, z, .04, 6); if (lod < 2) { const s = lod ? .9 : .24; for (let x = x0 + .1; x < x1 - .05; x += s) for (const y of [y0 + .05, y1 - .05]) if (lod) g.rect(x, y - .014, x + .45, y + .014, d + .046); else g.sphere(x, y, d + .05, .026, 5); }
    const nm = o.name === 'EMPIRE' || o.name === 'HIPPODROME' ? o.name : `${o.name} THEATRE`, tw = Math.min(cw - .4, nm.length * .46); lightbox(g, x0 + .08, y0 + .1, x1 - .08, y1 - .1, d + .008, IVORY); lettering(g, c.page, nm, { ...st, bg: IVORY, ink: [.02, .02, .025], tracking: .06 }, (L - tw) / 2, y0 + .12, (L + tw) / 2, y1 - .12, d + .014, 0, 24, 'fascia', { cut: true });
    const n = Math.max(1, Math.floor(cw / 4.4)), h = Math.min(5.6, H - y1 - 1.6), a = prAspect('theatre-1') || .5, pw = h * a; for (let j = 0; j < n; j++) { const X = x0 + (cw * (j + .5)) / n, y = y1 + .55; g.layer('metal-paint', iron); g.box(X - pw / 2 - .1, y - .1, 0, X + pw / 2 + .1, y + h + .1, .44, F.all & ~F.nz); g.print(pr(`theatre-${o.bill}`), X - pw / 2, y, X + pw / 2, y + h, .447, 1.5, 'night'); }
    if (i === 0) { const X = L - .42, by = y1 + .8, bh = Math.min(8.4, H - by + 1.4), bw = 1.05, z0 = .92, z = z0 + bw / 2; g.layer('metal-paint', iron); g.box(X - .17, by - .08, z0 - .07, X + .17, by + bh + .08, z0 + bw + .07); for (const y of [by + .5, by + bh - .5]) g.bar(X, y, 0, X, y, z0, .035, 4);
      for (const s of [1, -1]) { g.push().move(X + s * .176, by + bh, z).rotY((s * Math.PI) / 2).rotZ(-Math.PI / 2); lightbox(g, 0, -bw / 2, bh, bw / 2, 0, o.bg); lettering(g, c.page, o.name, st, .2, -bw * .44, bh - .2, bw * .44, .006, 0, 24, 'fascia', { ppm: 80, cut: true }); g.emit([1, .84, .58], 7, 'night'); if (lod < 2) for (let q = .15; q < bh; q += lod ? 1 : .3) for (const e of [-1, 1]) if (lod) g.rect(q, e * (bw / 2 + .02) - .016, q + .55, e * (bw / 2 + .02) + .016, .008); else g.sphere(q, e * (bw / 2 + .02), .01, .028, 5); g.pop(); } }
    const at = (x: number): P2 => [w.ax + c.ox + w.tx * x - w.tz * d * .5, w.az + c.oz + w.tz * x + w.tx * d * .5], p = at(x0), q = at(x1); for (const s of [1, -1]) c.glows.push({ x0: p[0], z0: p[1], x1: q[0], z1: q[1], nx: -w.tz * s, nz: w.tx * s, y: b.base + y0, h: 1.5, c: [1.9, 1.4, .85], open: 9, close: 24, after: .08 });
  }); });
}

// ---- the screens ---------------------------------------------------------
interface At { x: number; z: number; nx: number; nz: number }
/** A run of wall as one smooth line held `out` metres in front of it, by share of the length. */
function bend(p: readonly P2[], out: number, soft: number): (f: number) => At {
  const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const T = L[L.length - 1];
  const raw = (s: number): P2 => { let i = 0; while (i < p.length - 2 && s > L[i + 1]) i++; const t = (s - L[i]) / (L[i + 1] - L[i]); return [p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t]; };
  const soften = (s: number): P2 => { let x = 0, z = 0; for (let k = -6; k <= 6; k++) { const q = raw(s + (k / 6) * soft); x += q[0]; z += q[1]; } return [x / 13, z / 13]; };
  return (f) => { const s = f * T, a = soften(s - .4), b = soften(s + .4), q = soften(s), l = hyp(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; return { x: q[0] + nx * out, z: q[1] + nz * out, nx, nz }; };
}
/** Upright strip along a bent line. */
function strip(g: Geo, at: (f: number) => At, f0: number, f1: number, y0: number, y1: number, n: number, uv: readonly [number, number, number, number]): void {
  let a = -1, d = -1; for (let i = 0; i <= n; i++) { const t = i / n, q = at(f0 + (f1 - f0) * t), u = uv[0] + (uv[2] - uv[0]) * t, p = g.v(q.x, y0, q.z, q.nx, 0, q.nz, u, uv[1]), r = g.v(q.x, y1, q.z, q.nx, 0, q.nz, u, uv[3]); if (i) { g.tri(a, p, r); g.tri(a, r, d); } a = p; d = r; }
}
/** Level strip between two bent lines. */
function shelf(g: Geo, a: (f: number) => At, b: (f: number) => At, y: number, n: number, up: boolean): void {
  let p0 = -1, q0 = -1; for (let i = 0; i <= n; i++) { const p = a(i / n), q = b(i / n), P = g.v(p.x, y, p.z, 0, up ? 1 : -1, 0, p.x, p.z), Q = g.v(q.x, y, q.z, 0, up ? 1 : -1, 0, q.x, q.z); if (i) { if (up) { g.tri(p0, Q, q0); g.tri(p0, P, Q); } else { g.tri(p0, q0, Q); g.tri(p0, Q, P); } } p0 = P; q0 = Q; }
}
/** The wall of light as a patchwork: along the wall and up it as shares, which picture (bottom row of the sheet first), and the part of the square picture that shows. */
const FULL = [.003, .003, .997, .997] as const;
const ADS: { f0: number; f1: number; y0: number; y1: number; pic: number; uv: readonly [number, number, number, number] }[] = [
  { f0: 0, f1: .392, y0: .5, y1: 1, pic: 7, uv: [.003, .27, .997, .77] }, { f0: 0, f1: .196, y0: 0, y1: .5, pic: 4, uv: FULL }, { f0: .196, f1: .392, y0: 0, y1: .5, pic: 3, uv: FULL },
  { f0: .392, f1: .6, y0: .5, y1: 1, pic: 5, uv: FULL }, { f0: .392, f1: .6, y0: 0, y1: .5, pic: 0, uv: FULL }, { f0: .6, f1: 1, y0: 0, y1: 1, pic: 6, uv: FULL },
];
/** The curved screen over the north side of Piccadilly Circus, 45 by 17 metres, and the light it throws across the junction. */
function screens(g: Geo, lod: Lod, b: Building, c: BuildCtx): void {
  const p = screenPath(b, c);
  const wall = bend(p, .1, 3), face = bend(p, 1.05, 3), rim = bend(p, 1.12, 3), y0 = b.base + 5.1, y1 = b.base + 22.4, H = y1 - y0, N = lod === 0 ? 48 : lod === 1 ? 24 : 14; g.ao = 1;
  ADS.forEach((s, i) => { g.raw(K.SCREEN, 0, 0, 0, [1, 1, 1], [2, 3, 1, 2, 3, 1][i], s.pic, 255); strip(g, face, s.f0, s.f1, y0 + H * s.y0, y0 + H * s.y1, Math.max(2, Math.round(N * (s.f1 - s.f0))), s.uv); });
  // steel tray round it
  g.mat('black-plastic', { tint: [.03, .031, .034], rough: .5 }); for (const [q0, q1] of [[y0 - .22, y0], [y1, y1 + .22]]) strip(g, rim, 0, 1, q0, q1, N, [0, 0, 44, .2]); shelf(g, wall, rim, y0 - .22, N, false); shelf(g, wall, rim, y1 + .22, N, true);
  for (const f of [0, 1]) { const q = rim(f), w = wall(f); if (f) g.poly([[q.x, y0 - .22, q.z], [w.x, y0 - .22, w.z], [w.x, y1 + .22, w.z], [q.x, y1 + .22, q.z]]); else g.poly([[w.x, y0 - .22, w.z], [q.x, y0 - .22, q.z], [q.x, y1 + .22, q.z], [w.x, y1 + .22, w.z]]); }
  screenSpill(b, c);
}

function screenPath(b: Building, c: Pick<BuildCtx, 'ox' | 'oz'>) {
  const ws = walls(b, c), e = ws[13], p: P2[] = [7, 8, 9, 10, 11, 12, 13].map((k): P2 => [ws[k].ax, ws[k].az]); p.push([e.ax + e.tx * 5.2, e.az + e.tz * 5.2]);
  return p;
}

/** Both the model and its generated fallback cast light onto the road. */
export function screenSpill(b: Building, c: Pick<BuildCtx, 'ox' | 'oz' | 'glows'>) {
  const p = screenPath(b, c);
  // light on the wet junction: rows of soft strips parallel to the screen, dying away towards the statue and beyond
  const hue = (f: number): RGB => (f < .2 ? [1, .8, .45] : f < .42 ? [.5, .78, .9] : f < .62 ? [1, .5, .72] : [1, .34, .34]);
  for (const d of [.6, 3.2, 6.4, 10, 14, 18, 22, 26, 30, 34, 38, 42, 46, 50]) { const line = bend(p, 1 + d, 3 + d * .3), n = 6, k = 4.2 / (1 + (d / 17) ** 2); for (let i = 0; i < n; i++) { const f0 = i / n, f1 = (i + 1) / n, q0 = line(f0), q1 = line(f1), m = line((f0 + f1) / 2); if (d > 13 && m.nx > .45) continue; const h0 = hue((f0 + f1) / 2), mix = Math.min(.8, d / 32), h = [1, .78, .66].map((v, q) => h0[q] + (v - h0[q]) * mix), w = hyp(q1.x - q0.x, q1.z - q0.z) || 1; c.glows.push({ x0: q0.x + c.ox, z0: q0.z + c.oz, x1: q1.x + c.ox, z1: q1.z + c.oz, nx: -(q1.z - q0.z) / w, nz: (q1.x - q0.x) / w, y: b.base + 12, h: 1, c: [h[0] * k, h[1] * k, h[2] * k], open: 0, close: 24, after: 1 }); } }
}
