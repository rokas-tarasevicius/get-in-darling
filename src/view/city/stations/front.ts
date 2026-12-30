import type { Entrance, NameBoard } from '../../../contracts/stations';
import { light, paint } from '../build/houses';
import { skin } from '../build/parts';
import type { TextPage } from '../build/shop';
import { F, type Geo } from '../kit/geo';
import { K, type LayerName } from '../kit/mats';
import type { Lib, Lod } from '../walls/kit';
import { board, OPEN, SHUT, words } from './signs';

type V3 = [number, number, number];
const WALL: Record<string, [LayerName, string]> = { stone: ['stone-ashlar', '#bdb8ab'], brick: ['brick-stock', '#8b7a62'], tile: ['tiles-glazed', '#7a1f1c'], concrete: ['concrete', '#a29e94'], panel: ['metal-panel', '#c9cbcb'], steel: ['metal-panel', '#a9adb0'], rail: ['metal-panel', '#a9adb0'], glass: ['metal-panel', '#6d7378'] };
/** The room one sees through the doors: the ticket hall, or the nearest thing there is a picture of. */
export const hall = (lib: Lib): number => lib.byKind.station?.[0] ?? lib.byKind.bank?.[0] ?? 0;
/** As wide as the shader can be told a room is. */ const ROOM = 15.9;
/** A bright room: the shader reads the height of the sill, how much brighter than usual it is, and no goods in the window. */ const LIT: [number, number, number] = [0, 1.5 * (2.1 / 4) ** 2, 0];
/** An opening `w` wide and `h` high into the lit hall. `u` is how far along the hall it is, so that all openings show one room. */
function gap(g: Geo, lod: Lod, room: number, x: number, w: number, h: number, z: number, W: number, round: boolean, glass: boolean): void {
  g.raw(K.SHOP, room, 40, glass ? 128 : 138, LIT, Math.min(255, Math.round(Math.max(W, 3) * 16)), Math.min(255, Math.round(Math.max(h, 2.6) * 40)), OPEN * 8, SHUT * 8);
  if (!round || h < w) { g.rectUV(x, 0, x + w, h, z, x, 0, x + w, h); return; }
  const n = lod === 0 ? 16 : lod === 1 ? 10 : 6, r = w / 2, p: V3[] = [[x, 0, z], [x + w, 0, z]], c = h - r; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; p.push([x + r + Math.cos(a) * r, c + Math.sin(a) * r, z]); } g.poly(p, p.map((q) => [q[0], q[1]]));
}
/** The openings of a front, side by side between 0 and W, with the frame round them. Stands `out` before the wall. */
export function openings(g: Geo, lod: Lod, e: Entrance, W: number, lib: Lib, out: number, /** Where the hall begins: before whatever piers the wall behind has. */ z = .03): void {
  const o = e.open ?? { bays: 1, top: 2.7 }, n = Math.max(1, o.bays), pier = o.round ? .5 : n > 1 ? .16 : .1, w = (W - pier * (n + 1)) / n, room = hall(lib), frame = paint(o.round ? 'stone-smooth' : 'metal-paint', light(o.frame ?? '#2b2f34'), .25), top = o.top, head = o.round ? .4 : .1;
  skin(g, frame); const f = lod === 2 ? F.pz | F.py : F.pz | F.px | F.nx | F.py | F.ny;
  for (let k = 0; k <= n; k++) g.box(k * (w + pier), 0, 0, k * (w + pier) + pier, top + head, out, f); g.box(0, top, 0, W, top + head, out - .004, f);
  for (let k = 0; k < n; k++) {
    const x = pier + k * (w + pier); if (o.round && w < top) { skin(g, frame); const r = w / 2, c = top - r, m = lod === 2 ? 6 : 12; for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI, b = ((i + 1) / m) * Math.PI, P = (t: number): [number, number] => [x + r + Math.cos(t) * r, c + Math.sin(t) * r], [ax, ay] = P(a), [bx, by] = P(b); g.poly([[ax, ay, out - .006], [ax, top, out - .006], [bx, top, out - .006], [bx, by, out - .006]].reverse() as V3[]); } }
    // One room is 16 m wide at the most: behind a longer front every opening has its own, or the last ones would show a bare wall.
    if (W <= ROOM) gap(g, lod, room, x, w, top, z, W, !!o.round, !!o.glass); else { g.push().move(x, 0, 0); gap(g, lod, room, 0, w, top, z, w, !!o.round, !!o.glass); g.pop(); }
    if (o.glass && lod < 2) { skin(g, frame); const d = Math.max(1, Math.round(w / 1.05)); for (let i = 0; i <= d; i++) { const q = x + (w * i) / d; g.box(q - .025, 0, z, q + .025, top, z + .05, F.pz | F.px | F.nx); } g.box(x, 2.15 < top - .3 ? 2.15 : top - .05, z, x + w, (2.15 < top - .3 ? 2.15 : top - .05) + .06, z + .05, F.pz | F.py | F.ny); }
  }
  skin(g, { layer: 'granite', tint: [.8, .8, .8], dirt: .5 }); g.box(0, -.3, 0, W, .015, out + .1, F.pz | F.py);
}

/** Boards that are the face of a canopy, not on the wall behind it. */
const onEdge = (e: Entrance, b: NameBoard): boolean => !!e.roof && (b.on ?? 'front') === 'front' && b.y1 > e.roof.top - .4 && b.y0 >= (e.open?.top ?? 2.7) - .35 && b.y0 < e.roof.top + .6;
/** A slab, a sheet of glass or a sloping roof that stands out over the doors. A deep one is as deep as the board on its face. */
export function canopy(g: Geo, lod: Lod, e: Entrance, W: number): void {
  const r = e.roof; if (!r) return; const out = r.out ?? 1.6, y = r.top, c = light(r.colour ?? '#3a3f45'), face = (e.boards ?? []).filter((b) => onEdge(e, b)), x0 = Math.min(-.15, ...face.map((b) => (b.x0 ?? 0) - .3)), x1 = Math.max(W + .15, ...face.map((b) => (b.x1 ?? W) + .3)), h = r.kind === 'glass' ? .07 : Math.max(.2, ...face.map((b) => Math.min(1.6, y - b.y0 + .04)));
  if (r.kind === 'glass') { g.glass([.10, .13, .13], .1); g.flat(x0, 0, x1, out, y, true); g.flat(x0, 0, x1, out, y - .03, false); skin(g, paint('metal-paint', c, .25)); g.box(x0, y - h, out - .06, x1, y + .02, out, F.all); const n = Math.max(1, Math.round(W / 1.5)); for (let k = 0; k <= n; k++) { const x = x0 + ((x1 - x0) * k) / n; g.box(x - .025, y - .1, 0, x + .025, y - .01, out, F.all & ~F.nz); if (lod < 2) g.bar(x, y, out - .1, x, y + out * .55, .02, .012, 5); } }
  else { skin(g, paint('metal-paint', c, .25)); g.box(x0, y - h, 0, x1, y, out, F.all & ~F.nz & ~F.ny); skin(g, { layer: 'plain', tint: [.62, .6, .54], rough: .8, dirt: .4 }); g.flat(x0, 0, x1, out, y - h, false, .75, .95); }
  if (out > 3) { skin(g, paint('metal-paint', c, .25)); const n = Math.max(1, Math.round(W / 4)); for (let k = 0; k <= n; k++) { const x = x0 + .15 + ((x1 - x0 - .3) * k) / n; g.cyl(x, out - .3, 0, y - h, .07, .07, lod ? 6 : 12); } }
  if (lod < 2) { g.emit([1, .95, .86], 7, 'night'); const n = Math.max(1, Math.round(W / 1.7)); for (let k = 0; k < n; k++) { const x = (W * (k + .5)) / n; g.box(x - .13, y - h - .012, out * .5 - .13, x + .13, y - h + .002, out * .5 + .13, F.ny); } }
}

/** A doorway in somebody else's wall. */
export function front(g: Geo, lod: Lod, e: Entrance, W: number, page: TextPage, lib: Lib): void {
  const out = .4, reach = Math.max(.5, e.roof?.out ?? 1.6); openings(g, lod, e, W, lib, out, .3); canopy(g, lod, e, W);
  for (const b of e.boards ?? []) {
    const on = b.on ?? 'front', w = (b.x1 ?? W) - (b.x0 ?? 0); if (on === 'front' || on === 'back') { board(g, lod, page, b, b.x0 ?? 0, b.x1 ?? W, onEdge(e, b) ? reach - .06 : b.bare ? .42 : out - .02, .08); continue; }
    g.push(); if (on === 'left') g.move(-.15, 0, 0).rotY(-Math.PI / 2); else g.move(W + .15, 0, e.roof ? reach : 1).rotY(Math.PI / 2); board(g, lod, page, b, 0, Math.min(w, e.roof ? reach : 1), 0, .04); g.pop();
  }
}

/** A building of its own: a pavilion of glass, a stone box, a hut over the stairs. The mouth is its front. */
export function pavilion(g: Geo, lod: Lod, e: Entrance, W: number, page: TextPage, lib: Lib): void {
  const D = e.deep, r = e.roof ?? { kind: 'flat' as const, top: 3.6 }, H = Math.max(2.4, r.top - (r.kind === 'gable' ? W * .2 : .25)), kind = e.wall?.kind ?? 'glass', glass = kind === 'glass', [layer, usual] = WALL[kind], wall = paint(layer, light(e.wall?.colour ?? usual), .3), q = Math.PI / 2, room = hall(lib);
  const face = (L: number): void => {
    if (!glass) { skin(g, wall); g.rect(0, -.4, L, H, 0, .75, 1); return; } g.raw(K.SHOP, room, 90, 128, LIT, Math.min(255, Math.round(Math.max(L, 3) * 16)), Math.min(255, Math.round(H * 40)), OPEN * 8, SHUT * 8); g.rectUV(0, 0, L, H, 0, 0, 0, L, H); skin(g, paint('metal-paint', light(e.wall?.colour ?? usual), .2)); const n = Math.max(1, Math.round(L / 1.6)); for (let k = 0; k <= n; k++) { const x = (L * k) / n; g.box(Math.max(0, x - .035), -.3, 0, Math.min(L, x + .035), H, .06, F.pz | F.px | F.nx); } g.box(0, -.3, 0, L, .12, .07, F.pz | F.py); if (H > 3.2 && lod < 2) g.box(0, 2.5, 0, L, 2.57, .05, F.pz | F.py | F.ny);
  };
  const faces: [string, () => void, number][] = [['left', () => g.move(0, 0, -D).rotY(-q), D], ['right', () => g.move(W, 0, 0).rotY(q), D], ['back', () => g.move(W, 0, -D).rotY(Math.PI), W]];
  for (const [on, go, L] of faces) { g.push(); go(); face(L); for (const b of e.boards ?? []) if (b.on === on) board(g, lod, page, b, b.x0 ?? L * .1, b.x1 ?? L * .9, 0, .1); g.pop(); }
  const o = e.open ?? { bays: Math.max(1, Math.round(W / 2)), top: Math.min(2.7, H - .5) }; openings(g, lod, { ...e, open: o }, W, lib, .1); if (H > o.top + .1) { skin(g, glass ? paint('metal-paint', light(e.wall?.colour ?? usual), .2) : wall); g.rect(0, o.top + .1, W, H, .02); }
  for (const b of e.boards ?? []) if ((b.on ?? 'front') === 'front') board(g, lod, page, b, b.x0 ?? 0, b.x1 ?? W, .03, .12);
  const s = r.out ?? .35, a = [-s, W + s, -D - s, s] as const, c = light(r.colour ?? '#8d9296'); skin(g, paint(r.kind === 'glass' ? 'metal-paint' : 'metal-panel', c, .3));
  if (r.kind === 'gable') { const m = W / 2; for (const [p0, p1] of [[[a[0], H], [m, r.top]], [[m, r.top], [a[1], H]]] as [[number, number], [number, number]][]) { g.poly([[p0[0], p0[1], a[3]], [p1[0], p1[1], a[3]], [p1[0], p1[1], a[2]], [p0[0], p0[1], a[2]]]); g.poly([[p0[0], p0[1] - .06, a[2]], [p1[0], p1[1] - .06, a[2]], [p1[0], p1[1] - .06, a[3]], [p0[0], p0[1] - .06, a[3]]]); } g.poly([[0, H, 0], [W, H, 0], [m, r.top, 0]]); g.poly([[W, H, -D], [0, H, -D], [m, r.top, -D]]); }
  else if (r.kind === 'glass') { g.box(a[0], H, a[2], a[1], H + .1, a[3], F.all & ~F.py); g.glass([.12, .15, .15], .1); g.flat(a[0], a[2], a[1], a[3], H + .1, true); }
  else g.box(a[0], H, a[2], a[1], r.top, a[3]);
}

/** A lift that comes up in the street: a small house of steel and dark glass with its doors in front. */
export function lift(g: Geo, lod: Lod, e: Entrance, W: number, page: TextPage): void {
  const D = e.deep, H = (e.roof?.top ?? 3.1) - .14, wall = e.wall?.kind, solid = wall && wall !== 'glass', c = light(e.wall?.colour ?? '#8e9498'), q = Math.PI / 2, metal = paint(solid ? WALL[wall][0] : 'metal-panel', c, .3), m = W / 2;
  for (const [x, z, t, L] of [[0, -D, -q, D], [W, 0, q, D], [W, -D, Math.PI, W], [0, 0, 0, W]] as const) { g.push().move(x, 0, z).rotY(t); if (solid) { skin(g, metal); g.rect(0, -.4, L, H, 0, .8, 1); } else { g.glass([.05, .06, .062], .08); g.rect(0, .1, L, H, 0); skin(g, metal); g.box(0, -.3, 0, L, .12, .05, F.pz | F.py); for (const p of [0, L]) g.box(Math.max(0, p - .07), 0, 0, Math.min(L, p + .07), H, .05, F.pz | F.px | F.nx); g.box(0, H - .12, 0, L, H, .05, F.pz | F.ny); } g.pop(); }
  g.mat('steel', { metal: .7, rough: .45 }); g.box(m - .62, 0, 0, m + .62, 2.2, .07, F.pz | F.px | F.nx | F.py); g.mat('iron-black'); g.rect(m - .008, 0, m + .008, 2.12, .073); g.rect(m - .56, 2.12, m + .56, 2.13, .073); skin(g, paint('metal-panel', light(e.roof?.colour ?? '#8e9498'), .3)); const o = e.roof?.out ?? .15; g.box(-o, H, -D - o, W + o, H + .14, o);
  const own = (e.boards ?? []).filter((b) => b.text.trim()); for (const b of own) if ((b.on ?? 'front') === 'front') board(g, lod, page, b, b.x0 ?? 0, b.x1 ?? W, .05, .06); if (!own.length) words(g, page, 'Lift', m - .24, 2.4, m + .24, 2.62, .06, [.85, .85, .83], [.05, .05, .06], true); g.emit([1, .96, .9], 8, 'night'); g.box(m - .3, H - .03, .06, m + .3, H - .005, .2, F.ny);
}
