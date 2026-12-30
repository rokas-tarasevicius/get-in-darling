import { hyp } from '../kit/rng';
import earcut from 'earcut';
import { F, Geo } from '../kit/geo';
import { K, type LayerName, type RGB } from '../kit/mats';
import type { Rng } from '../kit/rng';

export type Lod = 0 | 1 | 2;
export interface Skin { layer: LayerName; tint: RGB; dirt: number; rough?: number; /** Metres from one deep joint to the next one up. */ rustic?: number; blocks?: boolean }
export const skin = (g: Geo, s: Skin): Geo => { g.layer(s.layer, { tint: s.tint, dirt: s.dirt, rough: s.rough ?? 1 }); return s.rustic ? g.joints(s.rustic, s.blocks) : g; };
export interface Rect { x0: number; x1: number; y0: number; y1: number }

type Pt = readonly [number, number];
/** How a moulding ends: `k` is the mitre in metres along the wall per metre of projection (0 is square, 1 a right-angled corner), `c` closes the end. */
export interface Ends { k0: number; k1: number; c0: boolean; c1: boolean }
export const SQUARE: Ends = { k0: 0, k1: 0, c0: true, c1: true };
/** Light that reaches a moulding face, from the way it leans: undersides are dark, tops are open. */
const lean = (ny: number): number => (ny < -.6 ? .46 : ny < -.15 ? .66 : ny > .3 ? 1 : .9);
/** Sweep a profile of [z, y] points along a wall. Each end is cut on its own mitre, so walls that meet at an angle share one clean arris. */
export function sweep(g: Geo, pts: readonly Pt[], x0: number, x1: number, e: Ends = SQUARE): void {
  const { uo, vo } = g, n = pts.length, y0 = pts[0][1]; let L = 0;
  for (let i = 0; i + 1 < n; i++) {
    const [az, ay] = pts[i], [bz, by] = pts[i + 1], dz = bz - az, dy = by - ay, l = hyp(dz, dy); if (l < 1e-5) continue; const ny = -dz / l, nz = dy / l, a = lean(ny) * g.ao, v0 = y0 + L + vo, v1 = v0 + l;
    const p = g.v(x0 - az * e.k0, ay, az, 0, ny, nz, x0 + uo, v0, a), q = g.v(x1 + az * e.k1, ay, az, 0, ny, nz, x1 + uo, v0, a), r = g.v(x1 + bz * e.k1, by, bz, 0, ny, nz, x1 + uo, v1, a), t = g.v(x0 - bz * e.k0, by, bz, 0, ny, nz, x0 + uo, v1, a); g.tri(p, q, r); g.tri(p, r, t); L += l;
  }
  if (!e.c0 && !e.c1) return; const ring: Pt[] = [...pts]; if (pts[n - 1][0] > 1e-4) ring.push([0, pts[n - 1][1]]); if (pts[0][0] > 1e-4) ring.push([0, y0]); const t = earcut(ring.flatMap((p) => [p[0], p[1]]));
  for (const [on, x, d, k] of [[e.c0, x0, -1, -e.k0], [e.c1, x1, 1, e.k1]] as const) if (on) { const id = ring.map((p) => g.v(x + p[0] * k, p[1], p[0], d, 0, 0, p[0] + uo, p[1] + vo, .85 * g.ao)); for (let i = 0; i < t.length; i += 3) { const A = ring[t[i]], B = ring[t[i + 1]], C = ring[t[i + 2]], w = (B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]); if (w * d >= 0) g.tri(id[t[i]], id[t[i + 1]], id[t[i + 2]]); else g.tri(id[t[i]], id[t[i + 2]], id[t[i + 1]]); } }
}
/** Moulding that runs round the front and both ends of a block standing `d` off the wall: hoods, caps and capitals turn their corners. Points are [projection, y]. */
export function collar(g: Geo, pts: readonly Pt[], x0: number, x1: number, d: number): void {
  const m = { k0: 1, k1: 1, c0: false, c1: false }, [p, y] = pts[pts.length - 1];
  g.push().move(0, 0, d); sweep(g, pts, x0, x1, m); g.pop(); g.push().move(x1, 0, d).rotY(Math.PI / 2); sweep(g, pts, 0, d, { ...m, k1: 0 }); g.pop(); g.push().move(x0, 0, 0).rotY(-Math.PI / 2); sweep(g, pts, 0, d, { ...m, k0: 0 }); g.pop();
  g.flat(x0 - p, 0, x1 + p, d + p, y); const q = pts[0][0]; if (q > .004) { const a = g.ao; g.ao = a * .5; g.flat(x0 - q, 0, x1 + q, d + q, pts[0][1], false); g.ao = a; }
}
/** Four sloping faces between two rectangles at different depths: the moulding round a panel. */
function bezel(g: Geo, a: Rect, za: number, b: Rect, zb: number): void {
  const ao = g.ao, down = zb < za, face = (k: number, p: [number, number, number][]): void => { g.ao = ao * k; g.poly(p); };
  face(down ? 1 : .5, [[a.x0, a.y0, za], [a.x1, a.y0, za], [b.x1, b.y0, zb], [b.x0, b.y0, zb]]); face(.66, [[a.x1, a.y0, za], [a.x1, a.y1, za], [b.x1, b.y1, zb], [b.x1, b.y0, zb]]);
  face(down ? .4 : 1, [[a.x1, a.y1, za], [a.x0, a.y1, za], [b.x0, b.y1, zb], [b.x1, b.y1, zb]]); face(.66, [[a.x0, a.y1, za], [a.x0, a.y0, za], [b.x0, b.y0, zb], [b.x0, b.y1, zb]]); g.ao = ao;
}
const shrink = (r: Rect, d: number): Rect => ({ x0: r.x0 + d, x1: r.x1 - d, y0: r.y0 + d, y1: r.y1 - d });
/** Panel in a door, shutter or pilaster: the moulding falls to a sunk ground and the middle rises again. */
export function sunk(g: Geo, r: Rect, z: number, deep = .02, raised = true): void {
  const a = shrink(r, .018); bezel(g, r, z, a, z - deep); if (!raised || a.x1 - a.x0 < .1 || a.y1 - a.y0 < .1) { g.rect(a.x0, a.y0, a.x1, a.y1, z - deep, g.ao * .88, g.ao * .7); return; }
  const b = shrink(a, .012), c = shrink(b, .022), ao = g.ao; for (const [q, w, e, h] of [[a.x0, a.y0, a.x1, b.y0], [a.x0, b.y1, a.x1, a.y1], [a.x0, b.y0, b.x0, b.y1], [b.x1, b.y0, a.x1, b.y1]] as const) g.rect(q, w, e, h, z - deep, ao * .62); bezel(g, b, z - deep, c, z - deep * .3); g.rect(c.x0, c.y0, c.x1, c.y1, z - deep * .3, ao, ao * .95);
}

/** Who lives behind the glass. Filled once per building. */
export interface Rooms { /** Texture-array layers to pick from. */ ids: number[]; /** 0 home, 1 office, 2 hotel, 3 never lit. */ cls: 0 | 1 | 2 | 3; /** How the glass itself is coloured, by `GLASS` in `faces.ts`. */ tint?: number }

export type Head = 'none' | 'gauged' | 'soldier' | 'lintel' | 'architrave' | 'hood' | 'pediment' | 'arch' | 'keystone';
export interface WinSpec {
  /** Width as a share of the bay, or metres when above 1.6 is not possible: see `max`. */ share: number; max: number; /** Share of the storey height. */ tall: number; /** Metres from the floor to the sill. */ sill: number;
  kind: 'sash' | 'casement' | 'fixed'; nx: number; ny: number; head: Head; reveal: number; /** Iron balconette or stone balustrade in front. */ balcony?: 'iron' | 'stone'; /** Arched heads: a full half circle. */ round?: boolean; /** Lights side by side in one opening. */ lights?: number; noSill?: boolean;
}

/** Piece of wall that is dirtier at one edge: rain runs off sills and ledges and streaks what is under them. */
export function dirty(g: Geo, x0: number, y0: number, x1: number, y1: number, aoB: number, aoT: number, dB: number, dT: number, z = 0): void {
  if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4) return; const { uo, vo } = g; g.dirt(dB); const a = g.v(x0, y0, z, 0, 0, 1, x0 + uo, y0 + vo, aoB), b = g.v(x1, y0, z, 0, 0, 1, x1 + uo, y0 + vo, aoB); g.dirt(dT); const c = g.v(x1, y1, z, 0, 0, 1, x1 + uo, y1 + vo, aoT), d = g.v(x0, y1, z, 0, 0, 1, x0 + uo, y1 + vo, aoT); g.tri(a, b, c); g.tri(a, c, d);
}
/** Wall with holes: one storey between y0 and y1. Openings sorted by x. `soil` is how dirty this wall is. With `flush` what goes into the openings lies on the wall, which then needs no holes: it runs through, a hand's breadth further back. */
export function wallRow(g: Geo, x0: number, x1: number, y0: number, y1: number, ops: readonly Rect[], aoB = g.ao, aoT = g.ao, soil = .3, flush = false): void {
  let x = x0; const mix = (y: number): number => aoB + ((aoT - aoB) * (y - y0)) / (y1 - y0), lo = soil * .35, hi = Math.min(1, soil * .8), drip = Math.min(1, soil * 1.7);
  if (flush) { dirty(g, x0, y0, x1, y1, aoB, aoT, lo, hi, -.05); return; }
  for (const o of ops) { if (o.x0 > x) dirty(g, x, y0, o.x0, y1, aoB, aoT, lo, hi); if (o.y0 > y0) dirty(g, o.x0, y0, o.x1, o.y0, aoB, mix(o.y0), lo * .6, drip); if (o.y1 < y1) dirty(g, o.x0, o.y1, o.x1, y1, mix(o.y1), aoT, lo, hi); x = o.x1; }
  if (x < x1) dirty(g, x, y0, x1, y1, aoB, aoT, lo, hi);
}

/** Pane of glass with a room behind it. `style` 0 draws no frame (real geometry does), 1 a sash, 2 a plain casement or fixed light. */
export function roomGlass(g: Geo, o: Rect, win: Rect, z: number, r: Rooms, seed: number, curtain: number, style: 0 | 1 | 2, nx: number, ny: number, frame: RGB, sill: number): void {
  const w = win.x1 - win.x0, h = win.y1 - win.y0, id = r.ids.length ? r.ids[Math.floor(seed * 9973) % r.ids.length] : 0;
  g.raw(K.ROOM, id, Math.floor(seed * 255), curtain | (r.cls << 3) | ((r.tint ?? 0) << 5), frame, Math.min(255, Math.round(w * 32)), Math.min(255, Math.round(h * 32)), Math.min(15, nx) + 16 * Math.min(15, ny), Math.min(255, Math.round(sill * 64)), style);
  g.rectUV(o.x0, o.y0, o.x1, o.y1, z, o.x0 - win.x0, o.y0 - win.y0, o.x1 - win.x0, o.y1 - win.y0);
}
export const curtainFor = (rng: Rng, cls: number): number => (cls === 1 ? rng.w([[0, 6], [3, 2], [4, 4]]) : rng.w([[0, 4], [1, 5], [2, 2], [3, 3], [4, 2], [5, 3], [6, 1.6]]));

/** Moulded timber sash: box frame, two sashes one behind the other, slim glazing bars, wavy glass. */
export function sash(g: Geo, lod: Lod, o: Rect, z: number, nx: number, ny: number, tint: RGB, r: Rooms, rng: Rng, sill: number): void {
  const seed = rng.f(), cur = curtainFor(rng, r.cls);
  if (lod > 0) { roomGlass(g, o, o, z - .03, r, seed, cur, 1, nx, ny, tint, sill); return; }
  const f = .045, zf = z; g.layer('wood-paint', { tint, rough: .75, dirt: .35 }); const A = F.pz | F.px, B = F.pz | F.nx, C = F.pz | F.ny, D = F.pz | F.py;
  g.box(o.x0, o.y0, zf - .12, o.x0 + f, o.y1, zf, A); g.box(o.x1 - f, o.y0, zf - .12, o.x1, o.y1, zf, B); g.box(o.x0 + f, o.y1 - f, zf - .12, o.x1 - f, o.y1, zf, C); g.box(o.x0 + f, o.y0, zf - .12, o.x1 - f, o.y0 + .05, zf, D);
  const x0 = o.x0 + f, x1 = o.x1 - f, mid = (o.y0 + o.y1) / 2, open = rng.chance(.07) ? rng.r(.05, .3) : 0, s = .042, e = F.pz | F.px | F.nx, v = F.pz | F.py | F.ny, up = Math.max(1, Math.ceil(ny / 2)), lo = Math.max(1, ny - up); if (open) { g.layer('plain', { tint: [.012, .012, .013], rough: 1, dirt: 0 }); g.rect(x0, o.y0 + .05, x1, o.y0 + .06 + open, zf - .116); } // a raised sash shows a dark room, not the yard behind
  for (const [ya, yb, zz, n] of [[mid - .018, o.y1 - f, zf - .022, up], [o.y0 + .05 + open, mid + .018 + open, zf - .07, lo]] as const) {
    g.layer('wood-paint', { tint, rough: .75, dirt: .35 }); const low = n === lo && zz < zf - .05;
    g.box(x0, ya, zz - .04, x0 + s, yb, zz, e); g.box(x1 - s, ya, zz - .04, x1, yb, zz, e); g.box(x0 + s, yb - .034, zz - .04, x1 - s, yb, zz, v); g.box(x0 + s, ya, zz - .04, x1 - s, ya + (low ? .062 : .034), zz, v);
    const gx0 = x0 + s, gx1 = x1 - s, gy0 = ya + (low ? .062 : .034), gy1 = yb - .034;
    for (let i = 1; i < nx; i++) { const x = gx0 + ((gx1 - gx0) * i) / nx; g.box(x - .0095, gy0, zz - .032, x + .0095, gy1, zz - .004, e); }
    for (let i = 1; i < n; i++) { const y = gy0 + ((gy1 - gy0) * i) / n; g.box(gx0, y - .0095, zz - .032, gx1, y + .0095, zz - .004, v); }
    roomGlass(g, { x0: gx0, x1: gx1, y0: gy0, y1: gy1 }, o, zz - .024, r, seed, cur, 0, 1, 1, tint, sill);
  }
}
/** Casements and fixed lights in timber or steel. */
export function casement(g: Geo, lod: Lod, o: Rect, z: number, nx: number, ny: number, tint: RGB, r: Rooms, rng: Rng, sill: number, bar = .05, metal = false): void {
  const seed = rng.f(), cur = curtainFor(rng, r.cls); if (lod > 0) { roomGlass(g, o, o, z - .03, r, seed, cur, 2, nx, ny, tint, sill); return; }
  g.layer(metal ? 'metal-paint' : 'wood-paint', { tint, rough: .75, dirt: .3 }); const e = F.pz | F.px | F.nx, v = F.pz | F.py | F.ny, d = .06;
  g.box(o.x0, o.y0, z - d, o.x0 + bar, o.y1, z, e); g.box(o.x1 - bar, o.y0, z - d, o.x1, o.y1, z, e); g.box(o.x0 + bar, o.y1 - bar, z - d, o.x1 - bar, o.y1, z, v); g.box(o.x0 + bar, o.y0, z - d, o.x1 - bar, o.y0 + bar, z, v);
  for (let i = 1; i < nx; i++) { const x = o.x0 + ((o.x1 - o.x0) * i) / nx; g.box(x - bar * .4, o.y0 + bar, z - d, x + bar * .4, o.y1 - bar, z - .008, e); }
  for (let i = 1; i < ny; i++) { const y = o.y0 + ((o.y1 - o.y0) * i) / ny; g.box(o.x0 + bar, y - bar * .4, z - d, o.x1 - bar, y + bar * .4, z - .012, v); }
  roomGlass(g, o, o, z - d * .6, r, seed, cur, 0, 1, 1, tint, sill);
}

export interface Trim { wall: Skin; trim: Skin; brick: Skin; frame: RGB }
/** Flat arch of rubbed bricks: every voussoir tapers towards one centre below the opening, with thin putty joints between. */
function gauged(g: Geo, x0: number, x1: number, y: number, h: number, t: Skin, rng: Rng): void {
  const w = x1 - x0, sp = h * .34, n = Math.round((w + sp) / .074) | 1, at = (i: number, v: number): number => x0 - sp * v + ((w + 2 * sp * v) * i) / n, j = .0021, red = t.layer === 'brick-red';
  g.layer('plain', { tint: red ? [.5, .42, .33] : [.6, .56, .48], rough: .95, dirt: .5 }); g.poly([[x0, y, .003], [x1, y, .003], [x1 + sp, y + h, .003], [x0 - sp, y + h, .003]]);
  for (let i = 0; i < n; i++) { const cut = y > 7.5 ? 1 : i % 2 ? .34 : .67, k = rng.r(.82, 1.16), c: RGB = red ? [.62 * k, .235 * k, .145 * k] : [t.tint[0] * .5 * k, t.tint[1] * .42 * k, t.tint[2] * .3 * k]; g.layer('stone-smooth', { tint: c, rough: 1, dirt: t.dirt }); for (const [a, b] of [[0, cut], [cut, 1]] as const) { if (b <= a) continue; const ya = y + h * a + (a ? j : 0), yb = y + h * b - (b < 1 ? j : 0); g.poly([[at(i, a) + j, ya, .007], [at(i + 1, a) - j, ya, .007], [at(i + 1, b) - j, yb, .007], [at(i, b) + j, yb, .007]]); } }
}
/** Curved head over a square opening: brickwork fills the two corners in front of the frame and a ring of voussoirs follows the curve. `rise` is its height. */
export function archTop(g: Geo, lod: Lod, x0: number, x1: number, y1: number, rise: number, reveal: number, wall: Skin, ring: Skin, h: number, rng: Rng, z = 0): void {
  const w = x1 - x0, R = (w * w * .25 + rise * rise) / (2 * rise), c = (x0 + x1) / 2, ph = Math.asin(Math.min(1, w / 2 / R)), N = lod === 0 ? Math.max(8, Math.round((ph * R) / (ring.layer.startsWith('brick') ? .075 : .3)) * 2 | 1) : rise > w * .3 ? 6 : 3, cy = y1 - R, P = (i: number, r: number): [number, number] => { const a = -ph + (2 * ph * i) / N; return [c + Math.sin(a) * r, cy + Math.cos(a) * r]; };
  skin(g, wall); const ao = g.ao; for (let i = 0; i < N; i++) { const [ax, ay] = P(i, R), [bx, by] = P(i + 1, R); g.ao = ao; g.poly([[ax, ay, z], [bx, by, z], [bx, y1 + .0005, z], [ax, y1 + .0005, z]]); g.ao = ao * .5; g.poly([[ax, ay, z - reveal], [bx, by, z - reveal], [bx, by, z], [ax, ay, z]]); } g.ao = ao;
  if (h <= 0) return; if (lod > 0) { skin(g, ring); for (let i = 0; i < N; i++) { const [ax, ay] = P(i, R), [bx, by] = P(i + 1, R), [cx, cy2] = P(i + 1, R + h), [dx, dy] = P(i, R + h); g.poly([[ax, ay, z + .008], [bx, by, z + .008], [cx, cy2, z + .008], [dx, dy, z + .008]]); } return; }
  const red = ring.layer === 'brick-red', brick = ring.layer.startsWith('brick'); g.layer('plain', { tint: [.5, .43, .35], rough: .95, dirt: .5 }); if (brick) for (let i = 0; i < N; i += 2) { const j = Math.min(N, i + 2), [ax, ay] = P(i, R), [mx, my] = P((i + j) / 2, R), [bx, by] = P(j, R), [cx, y3] = P(j, R + h), [nx, ny] = P((i + j) / 2, R + h), [dx, dy] = P(i, R + h); g.poly([[ax, ay, z + .003], [mx, my, z + .003], [bx, by, z + .003], [cx, y3, z + .003], [nx, ny, z + .003], [dx, dy, z + .003]]); }
  const q = brick ? .03 : .004; for (let i = 0; i < N; i++) { const k = rng.r(.82, 1.14); if (red) g.layer('stone-smooth', { tint: [.6 * k, .225 * k, .14 * k], dirt: ring.dirt }); else if (brick) g.layer('stone-smooth', { tint: [ring.tint[0] * .3 * k, ring.tint[1] * .25 * k, ring.tint[2] * .2 * k], dirt: ring.dirt }); else skin(g, { ...ring, tint: [ring.tint[0] * (.94 + .06 * k), ring.tint[1] * (.94 + .06 * k), ring.tint[2] * (.94 + .06 * k)] }); const [ax, ay] = P(i + q, R), [bx, by] = P(i + 1 - q, R), [cx, y3] = P(i + 1 - q, R + h), [dx, dy] = P(i + q, R + h); g.poly([[ax, ay, z + .008], [bx, by, z + .008], [cx, y3, z + .008], [dx, dy, z + .008]]); }
}
/** Stone or painted sill with a drip and a weathered slope. */
export function sill_(g: Geo, lod: Lod, x0: number, x1: number, y: number, r: number, t: Skin): void {
  skin(g, t); const j = .055, p = .055, ao = g.ao; g.ao = .95; if (lod === 0) sweep(g, [[0, y - .085], [p - .012, y - .085], [p, y - .075], [p, y - .02], [p - .01, y - .008], [-r - .02, y + .012]], x0 - j, x1 + j); else { g.rect(x0 - j, y - .085, x1 + j, y - .005, p); g.flat(x0 - j, -r, x1 + j, p, y - .005); } g.ao = ao;
}
/** What is over the opening: arches, lintels, mouldings, hoods and pediments. */
export function head(g: Geo, lod: Lod, o: Rect, s: WinSpec, t: Trim, rng: Rng, reveal: number): void {
  const { x0, x1, y0, y1 } = o, w = x1 - x0, hd = s.head; if (hd === 'none') return;
  if (hd === 'gauged' && lod === 0) gauged(g, x0, x1, y1, .3, t.brick, rng);
  else if (hd === 'gauged' || hd === 'soldier') { skin(g, hd === 'gauged' ? t.brick : { ...t.wall, tint: [t.wall.tint[0] * .86, t.wall.tint[1] * .8, t.wall.tint[2] * .78] }); const k = hd === 'gauged' ? .3 : .225, sp = hd === 'gauged' ? .1 : 0, z = .006; const u = g.uo; g.uo += .11; g.poly([[x0, y1, z], [x1, y1, z], [x1 + sp, y1 + k, z], [x0 - sp, y1 + k, z]], [[y1, x0], [y1, x1], [y1 + k, x1 + sp], [y1 + k, x0 - sp]]); g.uo = u; }
  else if (hd === 'lintel') { skin(g, t.trim); if (lod === 0) g.bevel(x0 - .12, y1, -.05, x1 + .12, y1 + .24, .025, .008, true); else g.box(x0 - .12, y1, 0, x1 + .12, y1 + .24, .025, F.front); }
  else if (hd === 'arch') archTop(g, lod, x0, x1, y1, w * (s.round ? .5 : .15), reveal, t.wall, t.brick.layer === t.wall.layer ? t.trim : t.brick, .225, rng);
  else {
    skin(g, t.trim); const a = Math.min(.17, w * .16), z = .05;
    if (lod === 0) { for (const [e0, e1, zz] of [[0, a * .55, z * .55], [a * .55, a, z]] as const) { g.box(x0 - e1, y0, 0, x0 - e0, y1 + e1, zz, F.pz | F.px | F.nx | F.py); g.box(x1 + e0, y0, 0, x1 + e1, y1 + e1, zz, F.pz | F.px | F.nx | F.py); g.box(x0 - e0, y1 + e0, 0, x1 + e0, y1 + e1, zz, F.pz | F.py | F.ny); } }
    else { g.rect(x0 - a, y0, x0, y1 + a, z); g.rect(x1, y0, x1 + a, y1 + a, z); g.rect(x0, y1, x1, y1 + a, z); }
    if (hd === 'keystone') { const c = (x0 + x1) / 2; g.prism([[c - .09, y1 - .01], [c + .09, y1 - .01], [c + .14, y1 + a + .14], [c - .14, y1 + a + .14]], 0, .1); }
    if (hd === 'hood' || hd === 'pediment') {
      const y = y1 + a + .14, X0 = x0 - a - .1, X1 = x1 + a + .1, d = .24; g.box(X0 + .1, y1 + a, 0, X1 - .1, y, .05, F.pz);
      for (const c of [X0 + .06, X1 - .2]) { g.box(c, y - .34, 0, c + .13, y, d * .75, lod ? F.pz | F.ny : F.pz | F.px | F.nx | F.ny); if (lod === 0) g.box(c + .015, y - .5, 0, c + .115, y - .34, d * .4, F.pz | F.px | F.nx | F.ny); }
      if (lod === 0) collar(g, [[0, y - .03], [.02, y], [.03, y + .03], [.1, y + .045], [.1, y + .1], [.12, y + .115], [.14, y + .15], [.14, y + .165]], X0 + .14, X1 - .14, .1); else g.box(X0, y, 0, X1, y + .16, d, F.pz | F.py | F.ny);
      if (hd === 'pediment') { const c = (X0 + X1) / 2, k = (X1 - X0) * .19; g.prism([[X0 + .04, y + .16], [X1 - .04, y + .16], [c, y + .16 + k]], 0, .07); for (const q of [-1, 1]) { const len = hyp(c - X0, k), th = Math.atan2(k, c - X0); g.push(); if (q < 0) g.move(X0, y + .16, 0).rotZ(th); else g.move(c, y + .16 + k, 0).rotZ(-th); if (lod === 0) sweep(g, [[.07, 0], [.13, .012], [.2, .03], [.2, .075], [.24, .1], [.24, .115], [0, .125]], q < 0 ? -.01 : 0, len + (q < 0 ? 0 : .01)); else g.box(q < 0 ? 0 : -.02, 0, 0, len + (q < 0 ? .02 : 0), .1, d, F.pz | F.py | F.ny); g.pop(); } }
    }
  }
}
/** A window bricked up long ago: sill and head stay, the filling sits back and never quite matches. */
export function blind(g: Geo, lod: Lod, o: Rect, s: WinSpec, t: Trim, rng: Rng): void {
  const d = lod === 2 ? 0 : .075, k = rng.r(.8, 1.12), { x0, x1, y0, y1 } = o; skin(g, { ...t.wall, tint: [t.wall.tint[0] * k, t.wall.tint[1] * k, t.wall.tint[2] * k * .97], dirt: Math.min(1, t.wall.dirt + .15) }); const u = g.uo; g.uo += .37; g.rect(x0, y0, x1, y1, -d, .84, .6); g.uo = u; if (lod === 2) return;
  skin(g, t.wall); g.side(-d, y0, 0, y1, x0, true, .7, .95); g.side(-d, y0, 0, y1, x1, false, .7, .95); g.flat(x0, -d, x1, 0, y1, false, .45, .6); if (s.noSill) g.flat(x0, -d, x1, 0, y0); else sill_(g, lod, x0, x1, y0, d, t.trim); if (s.head === 'gauged' || s.head === 'soldier' || s.head === 'lintel' || s.head === 'arch') head(g, lod, o, s, t, rng, d);
}
/** A complete window: reveal, frame, glass, sill, head and whatever hangs in front. */
export function window_(g: Geo, lod: Lod, o: Rect, s: WinSpec, t: Trim, rooms: Rooms, rng: Rng): void {
  const r = s.reveal, { x0, x1, y0, y1 } = o, w = x1 - x0;
  if (lod === 2) { const save = g.ao; g.ao = .8; roomGlass(g, o, o, 0, rooms, rng.f(), curtainFor(rng, rooms.cls), s.kind === 'sash' ? 1 : 2, s.nx * (s.lights ?? 1), s.ny, t.frame, s.sill); g.ao = save; return; }
  // reveal: plastered or brick, dark at the head
  const white = t.wall.layer.startsWith('brick') && lod === 0; skin(g, white ? { ...t.trim, layer: 'stucco', dirt: .5 } : t.wall); const ao = g.ao;
  g.side(-r - .02, y0, 0, y1, x0, true, .6, .95); g.side(-r - .02, y0, 0, y1, x1, false, .6, .95); g.flat(x0, -r - .02, x1, 0, y1, false, .42, .62);
  if (s.noSill) g.flat(x0, -r - .02, x1, 0, y0, true, .6, .95); else sill_(g, lod, x0, x1, y0, r, t.trim); g.ao = ao;
  const n = s.lights ?? 1, m = .11; for (let i = 0; i < n; i++) {
    const a = x0 + ((w + m) / n) * i, b = a + (w + m) / n - m, q = { x0: a, x1: b, y0, y1 };
    if (s.kind === 'sash') sash(g, lod, q, -r, s.nx, s.ny, t.frame, rooms, rng, s.sill); else casement(g, lod, q, -r, s.nx, s.ny, t.frame, rooms, rng, s.sill, s.kind === 'fixed' ? .06 : .05, s.kind === 'fixed');
    if (i + 1 < n) { skin(g, t.trim); g.box(b, y0, -r - .05, b + m, y1, -.02, F.pz | F.px | F.nx); }
  }
  head(g, lod, o, s, t, rng, r);
  // things in front
  if (s.balcony === 'iron') { const yb = y0 - .03, d = .34, xa = x0 - .16, xb = x1 + .16; skin(g, t.trim); if (lod === 0) collar(g, [[0, yb - .1], [.02, yb - .08], [.03, yb - .05], [.03, yb]], xa + .03, xb - .03, d - .03); else g.box(xa, yb - .09, 0, xb, yb, d, F.all & ~F.nz); ironRail(g, lod, xa, xb, yb, .85, d); }
  if (s.balcony === 'stone') balustrade(g, lod, x0 - .2, x1 + .2, y0 - .05, .8, .3, t.trim);
  if (lod === 0 && s.kind === 'sash' && !s.balcony && rng.chance(.07)) windowBox(g, x0, x1, y0, rng); skin(g, t.wall);
}
/** Painted iron balconette or area railing with returns to the wall. */
export function ironRail(g: Geo, lod: Lod, x0: number, x1: number, y: number, h: number, d: number, returns = true): void {
  g.mat('iron-black'); const n = Math.max(2, Math.round((x1 - x0) / (lod === 0 ? .115 : .34))), t = .009;
  const run = (a: number, b: number, along: 'x' | 'z', c: number): void => {
    const k = along === 'x' ? n : Math.max(1, Math.round((b - a) / .13)); const B = (p: number, q: number, y0: number, y1: number, r: number): void => { if (along === 'x') g.box(p, y0, c - r, q, y1, c + r, F.all & ~F.nz); else g.box(c - r, y0, p, c + r, y1, q, F.pz | F.px | F.nx | F.py); };
    if (lod > 0 && along === 'z') { g.side(a, y + .06, b, y + h, c, false); g.side(a, y + h - .025, b, y + h, c + .01, true); return; } B(a, b, y + h - .025, y + h, .02); B(a, b, y + .06, y + .08, .01); if (lod === 0) B(a, b, y + h - .13, y + h - .115, .008);
    for (let i = 0; i <= k; i++) { const p = a + ((b - a) * i) / k; if (lod > 0 && along === 'x') g.rect(p - t * 1.4, y, p + t * 1.4, y + h - .02, c + t); else B(p - t, p + t, y, y + h - .02, t); }
  };
  run(x0, x1, 'x', d); if (returns) { run(0, d, 'z', x0); run(0, d, 'z', x1); }
}
export function balustrade(g: Geo, lod: Lod, x0: number, x1: number, y: number, h: number, d: number, t: Skin): void {
  skin(g, t); g.box(x0, y, 0, x1, y + .13, d, F.all & ~F.nz); g.box(x0 - .02, y + h - .12, d - .26, x1 + .02, y + h, d + .03, F.all); const n = Math.max(2, Math.round((x1 - x0) / (lod === 0 ? .24 : .3)));
  for (let i = 0; i < n; i++) { const x = x0 + ((x1 - x0) * (i + .5)) / n; if (lod === 0 && y < 9) g.lathe([[.05, y + .13], [.05, y + .17], [.028, y + .2], [.062, y + .34], [.03, y + h - .22], [.05, y + h - .15], [.05, y + h - .12]], 6, x, d - .11); else if (lod === 0) g.lathe([[.05, y + .13], [.062, y + .34], [.03, y + h - .22], [.05, y + h - .12]], 5, x, d - .11); else g.rect(x - .055, y + .13, x + .055, y + h - .12, d - .08); }
}
export function windowBox(g: Geo, x0: number, x1: number, y: number, rng: Rng): void {
  g.mat('timber-dark', { tint: [.03, .035, .03] }); g.bevel(x0 + .04, y - .01, -.06, x1 - .04, y + .19, .13, .006);
  const n = Math.round((x1 - x0) / .017); for (let i = 0; i < n; i++) { const x = rng.r(x0 + .06, x1 - .06), z = rng.r(-.03, .15), h = rng.r(.05, .19), a = rng.r(-1.2, 1.2), w = rng.r(.012, .032); const col: RGB = rng.chance(.16) ? rng.pick([[.55, .05, .08], [.6, .5, .45], [.35, .08, .3]] as RGB[]) : [.028 + rng.f() * .035, .05 + rng.f() * .05, .018 + rng.f() * .012]; g.layer('plain', { tint: col, rough: .6, dirt: .1 }); const c = Math.cos(a) * w, s = Math.sin(a) * w, y0 = y + .14; g.poly([[x - c, y0, z - s], [x + c, y0, z + s], [x + c * .6 + .03, y0 + h, z + s * .6 + .03], [x - c * .6 + .03, y0 + h, z - s * .6 + .03]]); g.poly([[x + c, y0, z + s], [x - c, y0, z - s], [x - c * .6 + .03, y0 + h, z - s * .6 + .03], [x + c * .6 + .03, y0 + h, z + s * .6 + .03]]); }
}

export type Cornice = 'none' | 'coping' | 'simple' | 'classical' | 'bracket' | 'heavy';
/** Moulding across the whole front, mitred into its neighbours. Returns how high it is. */
export function cornice(g: Geo, lod: Lod, kind: Cornice, x0: number, x1: number, y: number, t: Skin, e: Ends = SQUARE): number {
  if (kind === 'none') return 0; skin(g, t); const m: Ends = lod === 2 ? { ...e, c0: false, c1: false } : e;
  if (kind === 'coping') { sweep(g, lod === 2 ? [[.05, y], [.05, y + .08], [-.3, y + .09]] : [[0, y], [.05, y], [.05, y + .075], [-.3, y + .095]], x0, x1, m); return .08; }
  const [d, h] = kind === 'simple' ? [.2, .24] : kind === 'classical' ? [.42, .5] : kind === 'bracket' ? [.48, .42] : [.72, .85];
  if (lod === 2) { sweep(g, [[0, y], [d * .75, y + h * .45], [d * .75, y + h], [0, y + h + .02]], x0, x1, m); return h; }
  const P: Pt[] = kind === 'simple' ? [[0, y], [.05, y], [.05, y + .05], [.12, y + .1], [.12, y + .13], [d, y + .16], [d, y + h - .03], [d - .02, y + h], [-.3, y + h + .02]]
    : [[0, y], [d * .12, y], [d * .12, y + h * .18], [d * .26, y + h * .3], [d * .26, y + h * .42], [d * .42, y + h * .45], [d * .42, y + h * .52], [d * .86, y + h * .54], [d * .86, y + h * .74], [d * .94, y + h * .82], [d, y + h * .93], [d, y + h], [-.3, y + h + .03]];
  sweep(g, lod === 1 ? P.filter((_, i) => i === 0 || i >= P.length - 2 || i % 2 === 0) : P, x0, x1, m);
  const L = x1 - x0; if (lod === 0 && (kind === 'classical' || kind === 'heavy')) { const n = Math.max(1, Math.round(L / .17)), w = L / n; for (let i = 0; i < n; i++) g.box(x0 + w * i + w * .25, y + h * .3, d * .2, x0 + w * i + w * .8, y + h * .45, d * .42, y > 11 ? F.pz | F.ny : F.pz | F.px | F.nx | F.ny); }
  if ((kind === 'bracket' || kind === 'heavy') && L > .5) { const n = Math.max(1, Math.round(L / ((kind === 'heavy' ? .85 : .62) * (lod ? 1.45 : 1)))), w = lod ? .095 : .075; for (let i = 0; i < n; i++) { const x = x0 + (L * (i + .5)) / n; g.box(x - w, y + h * (kind === 'heavy' ? .44 : .1), 0, x + w, y + h * .56, d * .8, lod ? F.pz | F.ny : F.pz | F.px | F.nx | F.ny); if (lod === 0) g.box(x - w * .8, y - h * .16, 0, x + w * .8, y + h * .12, d * .34, F.pz | F.px | F.nx | F.ny); } }
  return h;
}
/** Flat band or moulded string course. */
export function band(g: Geo, lod: Lod, x0: number, x1: number, y: number, h: number, d: number, t: Skin, e: Ends = SQUARE): void { skin(g, t); sweep(g, lod === 0 ? [[0, y], [d * .6, y + h * .12], [d, y + h * .3], [d, y + h * .85], [d * .8, y + h], [0, y + h + d * .25]] : [[0, y], [d, y], [d, y + h], [0, y + h]], x0, x1, lod ? { ...e, c0: false, c1: false } : e); }

/** Pilaster or engaged column between two heights, with base and capital. */
export function pilaster(g: Geo, lod: Lod, x: number, w: number, y0: number, y1: number, d: number, t: Skin, round: boolean, flutes = false): void {
  skin(g, t); const b = w * .55, c = w * .95, zc = round ? w * .16 : 0, D = round ? zc + w * .5 : d, e = F.pz | F.px | F.nx;
  if (lod === 2) { g.box(x - w / 2, y0, 0, x + w / 2, y1, D * .9, e); return; }
  g.box(x - w * .64, y0, 0, x + w * .64, y0 + b * .5, D + w * .12, e | F.py); if (lod === 0) collar(g, [[.0, y0 + b * .5], [w * .05, y0 + b * .56], [w * .06, y0 + b * .68], [w * .02, y0 + b * .8], [w * .03, y0 + b * .9], [0, y0 + b]], x - w * .52, x + w * .52, D + .01); else g.box(x - w * .56, y0 + b * .5, 0, x + w * .56, y0 + b, D + w * .05, e | F.py);
  if (round) { const N = lod === 0 ? 16 : 8, id: number[] = [], ys = lod ? [y0 + b, y1 - c] : [y0 + b, y0 + (y1 - y0) * .35, y1 - c], rs = lod ? [w * .5, w * .43] : [w * .5, w * .495, w * .425], M = ys.length; for (let j = 0; j < M; j++) for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 - .3 + ((Math.PI + .6) * i) / N, u = Math.sin(a), k = Math.cos(a); id.push(g.v(x + u * rs[j], ys[j], zc + k * rs[j], u, 0, k, a * w * .5, ys[j], flutes && lod === 0 && i % 2 ? .62 : 1)); } for (let j = 0; j + 1 < M; j++) for (let i = 0; i < N; i++) { const p = j * (N + 1) + i; g.tri(id[p], id[p + 1], id[p + N + 2]); g.tri(id[p], id[p + N + 2], id[p + N + 1]); } }
  else { g.box(x - w / 2, y0 + b, 0, x + w / 2, y1 - c, d, e); if (lod === 0 && flutes) { const n = 5, f = (w * .78) / n; for (let i = 0; i < n; i++) { const a = x - w * .39 + f * i; g.rect(a + f * .22, y0 + b + .12, a + f * .5, y1 - c - .1, d + .002, .5, .42); g.rect(a + f * .5, y0 + b + .12, a + f * .78, y1 - c - .1, d + .002, .86, .8); } } }
  // Corinthian-ish capital: a bell with two rows of leaves, abacus on top
  const yc = y1 - c, dd = round ? zc + w * .43 : d; if (lod === 0) { collar(g, [[0, yc - .05], [.022, yc - .03], [.022, yc - .01], [0, yc]], x - w * .46, x + w * .46, dd); g.prism([[x - w * .44, yc], [x + w * .44, yc], [x + w * .6, y1 - .11], [x - w * .6, y1 - .11]], 0, dd + .02); for (let r = 0; r < 2; r++) for (let i = -1; i <= 1; i++) { const px = x + i * w * .36, py = yc + .05 + r * c * .33; g.prism([[px - w * .14, py], [px + w * .14, py], [px + w * .17, py + c * .24], [px, py + c * .33], [px - w * .17, py + c * .24]], 0, dd + .055 + r * .02); } } else g.box(x - w * .56, yc, 0, x + w * .56, y1 - .1, dd + .04, e | F.ny);
  g.box(x - w * .7, y1 - .11, 0, x + w * .7, y1, dd + .1, F.all & ~F.nz);
}
/** Cast-iron rainwater pipe: hopper under the parapet, collars and ears, a shoe over the pavement. */
export function downpipe(g: Geo, lod: Lod, x: number, y0: number, y1: number, white = false): void {
  g.mat(white ? 'iron-white' : 'iron-black'); const r = .04, z = .085, e = F.pz | F.px | F.nx; if (y1 - y0 < 2) return;
  if (lod > 0) { g.rect(x - r, y0, x + r, y1 - .25, z + r); g.box(x - .12, y1 - .26, 0, x + .12, y1, .2, F.pz | F.ny); return; }
  g.bar(x, y0 + .15, z, x, y1 - .3, z, r, 8); g.tube([[x, y0 + .16, z], [x, y0 + .09, z + .012], [x, y0 + .035, z + .075]], r, 8); for (let y = y0 + .95; y < y1 - .7; y += 1.83) { g.box(x - .054, y, z - .05, x + .054, y + .065, z + .054, e | F.py | F.ny); g.box(x - .085, y + .012, 0, x + .085, y + .052, z - .02, e | F.py | F.ny); }
  g.prism([[x - .055, y1 - .36], [x + .055, y1 - .36], [x + .085, y1 - .26], [x + .135, y1 - .13], [x + .135, y1], [x - .135, y1], [x - .135, y1 - .13], [x - .085, y1 - .26]], 0, .2); g.box(x - .15, y1 - .035, 0, x + .15, y1 + .012, .215, F.all & ~F.nz); g.bar(x, y1 + .09, -.02, x, y1 - .02, .1, .038, 6);
}
export function quoins(g: Geo, lod: Lod, x: number, dir: 1 | -1, y0: number, y1: number, t: Skin): void { skin(g, t); if (lod === 2) { g.rect(dir > 0 ? x : x - .37, y0, dir > 0 ? x + .37 : x, y1, .025); return; } const h = .34, n = Math.floor((y1 - y0) / h); for (let i = 0; i < n; i++) { const w = i % 2 ? .28 : .46, a = dir > 0 ? x : x - w; if (lod === 0) g.box(a, y0 + i * h + .008, 0, a + w, y0 + (i + 1) * h - .008, .03, F.pz | F.px | F.nx | F.py | F.ny); else g.box(a, y0 + i * h, 0, a + w, y0 + (i + 1) * h, .025, F.pz | (dir > 0 ? F.px : F.nx)); } }

export const DOORS: RGB[] = [[.012, .013, .015], [.012, .013, .015], [.012, .03, .06], [.09, .008, .01], [.01, .045, .03], [.16, .02, .018], [.05, .07, .075], [.3, .22, .05], [.02, .05, .09], [.4, .4, .38]];
/** Panelled door in a frame, with furniture. Glazed above when `fan` is set. */
export function door(g: Geo, lod: Lod, x0: number, x1: number, y0: number, y1: number, z: number, tint: RGB, o: { fan?: 'round' | 'flat'; panels?: number; number?: boolean; glass?: boolean }, rooms: Rooms, rng: Rng, frame: RGB): void {
  const w = x1 - x0, top = o.fan ? y1 - Math.min(.55, (y1 - y0) * .2) : y1, f = .07;
  g.layer('wood-paint', { tint: frame, rough: .8, dirt: .35 }); g.box(x0, y0, z - .06, x0 + f, y1, z + .02, F.pz | F.px); g.box(x1 - f, y0, z - .06, x1, y1, z + .02, F.pz | F.nx); g.box(x0 + f, y1 - f, z - .06, x1 - f, y1, z + .02, F.pz | F.ny); if (o.fan) { if (lod === 0) sweep(g, [[z - .02, top - .05], [z + .03, top - .045], [z + .045, top - .015], [z + .06, top - .01], [z + .06, top + .012], [z - .02, top + .03]], x0 + f, x1 - f, { ...SQUARE, c0: false, c1: false }); else g.box(x0 + f, top - .05, z - .06, x1 - f, top + .03, z + .035, F.pz | F.py | F.ny); }
  const a = x0 + f, b = x1 - f, yb = y0 + .022, yt = o.fan ? top - .05 : y1 - f, c = (a + b) / 2; g.layer('wood-paint', { tint, rough: .36, dirt: .2 }); g.ao = .92;
  if (lod > 0) g.rect(a, yb, b, yt, z - .03, .9, .72); else {
    // stiles and rails in one plane, every panel sunk into it and raised again
    const zf = z - .022, st = .105, ms = .095, rows = o.panels === 4 ? [.4, .6] : [.29, .47, .24], bot = .2, rail = .125, H = yt - yb - bot - rail * rows.length, dim = (y: number): number => .95 - .28 * Math.max(0, (y - yb) / (yt - yb) - .6); for (const [p, q] of [[a, a + st], [c - ms / 2, c + ms / 2], [b - st, b]] as const) g.rect(p, yb, q, yt, zf, .92, .7); let y = yb;
    for (let i = 0; i <= rows.length; i++) { const h = i ? rail : bot, y2 = Math.min(yt, y + h); for (const [p, q] of [[a + st, c - ms / 2], [c + ms / 2, b - st]] as const) { g.rect(p, y, q, y2, zf, dim(y), dim(y2)); if (i < rows.length) { g.ao = dim(y2 + H * rows[i]); sunk(g, { x0: p, x1: q, y0: y2, y1: y2 + H * rows[i] }, zf, .021); g.ao = .92; } } y = y2 + H * (rows[i] ?? 0); }
    g.ao = .5; g.flat(a, z - .08, b, z, yb - .004); g.ao = 1; const yl = yb + bot + H * rows[0] + .022, brassy = rng.chance(.72), hx = rng.chance(.5) ? a + .052 : b - .052, yk = yl + .1; // letterplate in the lock rail, knob, cylinder, knocker
    g.mat(brassy ? 'brass' : 'steel'); g.bevel(c - .132, yl, zf - .004, c + .132, yl + .078, zf + .007, .004, true); g.ao = .5; g.rect(c - .1, yl + .02, c + .1, yl + .024, zf + .0078); g.ao = 1; g.bevel(c - .1, yl + .024, zf, c + .1, yl + .058, zf + .011, .003, true);
    g.push().move(hx, yk, zf).rotX(Math.PI / 2); g.lathe([[.034, 0], [.034, .006], [.014, .012], [.012, .034], [.03, .044], [.034, .058], [.024, .072], [0, .076]], 12); g.pop(); g.push().move(hx, yk + .4, zf).rotX(Math.PI / 2); g.lathe([[.018, 0], [.018, .01], [0, .011]], 10); g.pop();
    if (rng.chance(.6)) { const y3 = yb + bot + rail + H * (rows[0] + (rows[1] ?? .4)) + .055; g.push().move(c, y3, zf).rotX(Math.PI / 2); g.lathe([[.03, 0], [.028, .014], [.012, .024], [0, .026]], 10); g.pop(); g.tube([[c - .012, y3, zf + .02], [c - .04, y3 - .05, zf + .022], [c - .03, y3 - .115, zf + .024], [c, y3 - .135, zf + .025], [c + .03, y3 - .115, zf + .024], [c + .04, y3 - .05, zf + .022], [c + .012, y3, zf + .02]], .0075, 6); g.push().move(c, y3 - .14, zf).rotX(Math.PI / 2); g.lathe([[.015, 0], [.015, .01], [0, .013]], 8); g.pop(); }
  }
  g.ao = 1;
  if (o.fan) { const r = { x0: a, x1: b, y0: top + .03, y1: y1 - f }; roomGlass(g, r, r, z - .04, { ids: rooms.ids, cls: 0 }, rng.f(), 0, lod ? 2 : 0, o.fan === 'round' ? 5 : 3, 1, frame, 2.2); if (lod === 0) { g.layer('wood-paint', { tint: frame, rough: .8 }); const H = r.y1 - r.y0, R = w * .42; if (o.fan === 'round') { for (let i = 1; i < 6; i++) { const t = (Math.PI * i) / 6; g.bar(c, r.y0, z - .025, c + Math.cos(t) * R, r.y0 + Math.sin(t) * H, z - .025, .008, 4); } for (const q of [.42, .97]) g.tube(Array.from({ length: 11 }, (_, i) => { const t = (Math.PI * i) / 10; return [c + Math.cos(t) * R * q, r.y0 + Math.sin(t) * H * q, z - .025] as const; }), q > .5 ? .009 : .008, 4); } else for (let i = 1; i < 3; i++) { const x = a + ((b - a) * i) / 3; g.box(x - .01, r.y0, z - .05, x + .01, r.y1, z - .02, F.pz | F.px | F.nx); } } }
}
