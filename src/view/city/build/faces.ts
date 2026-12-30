import earcut from 'earcut';
import type { CardRoof, Look } from '../../../contracts/card';
import { F, tintByte, type Geo } from '../kit/geo';
import type { RGB } from '../kit/mats';
import { hyp, type Rng } from '../kit/rng';
import { area2, bestInset, cap, groundShops, plainGround, skirt, type Front } from './building';
import { sideOf, type CardInfo } from './card';
import { light, paint, skinOf } from './houses';
import { archTop, band, curtainFor, dirty, downpipe, pilaster, roomGlass, skin, sweep, wallRow, type Lod, type Rect, type Rooms, type Skin } from './parts';

/**
 * The faces of buildings that no old style describes: towers, flats, offices. One pattern each (`Look` in `src/contracts/card.ts`), drawn in the frame of a wall: x
 * along it, y up from its foot, z towards the street. Near by the grid has true depth; from further off the same rectangles lie flat on the wall.
 */
type P = [number, number];
const near = F.pz | F.px | F.nx, slab = F.pz | F.py | F.ny, noBack = F.all & ~F.nz;

/** Tints the shader knows for glass (`glassy` in `core/glsl-city.ts`): how it looks from the street by day. */
export const GLASS: readonly (readonly [RGB, string])[] = [[[0, 0, 0], ''], [[.36, .38, .40], 'grey'], [[.20, .33, .46], 'blue'], [[.22, .38, .33], 'green'], [[.34, .26, .17], 'bronze'], [[.07, .08, .09], 'black'], [[.60, .64, .68], 'silver'], [[.33, .47, .50], 'pale']];
export function glassTint(hex: string | undefined): number { if (!hex) return 0; const c = light(hex), k = (v: RGB): RGB => { const m = Math.max(.04, (v[0] + v[1] + v[2]) / 3); return [v[0] / m, v[1] / m, v[2] / m]; }, a = k(c), la = (c[0] + c[1] + c[2]) / 3; let best = 1, d = 1e9; GLASS.forEach(([q], i) => { if (!i) return; const b = k(q), lb = (q[0] + q[1] + q[2]) / 3, e = hyp(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * .8 + Math.abs(Math.log((la + .03) / (lb + .03))) * .35; if (e < d) { d = e; best = i; } }); return best; }

interface Face { g: Geo; look: Look; wall: Skin; panel: Skin; frame: RGB; rooms: Rooms; rng: Rng; W: number; bays: number; bw: number; accents: Skin[] }
const plain = (f: Face, l: Lod, x0: number, x1: number, y0: number, y1: number, s = f.wall): void => { skin(f.g, s); if (l === 2) dirty(f.g, x0, y0, x1, y1, 1, 1, s.dirt * .35, s.dirt * .8, -.05); else wallRow(f.g, x0, x1, y0, y1, [], 1, 1, s.dirt); };
/** Glass in a hole `deep` behind the wall: jambs, a frame drawn by the shader, a room behind it. */
function pane(f: Face, l: Lod, o: Rect, deep: number, nx: number, ny: number, sill: number, side: Skin = f.wall): void {
  const { g, rng, rooms, frame } = f; if (o.x1 - o.x0 < .15 || o.y1 - o.y0 < .15) return; if (l === 2) { roomGlass(g, o, o, 0, rooms, rng.f(), curtainFor(rng, rooms.cls), 2, nx, ny, frame, sill); return; }
  if (deep > .02) { skin(g, side); const d = -deep - .02; g.side(d, o.y0, 0, o.y1, o.x0, true, .6, .95); g.side(d, o.y0, 0, o.y1, o.x1, false, .6, .95); g.flat(o.x0, d, o.x1, 0, o.y1, false, .42, .62); g.flat(o.x0, d, o.x1, 0, o.y0, true, .6, .95); }
  roomGlass(g, o, o, -deep, rooms, rng.f(), curtainFor(rng, rooms.cls), 2, nx, ny, frame, sill);
  if (l === 0) { g.layer('metal-panel', { tint: frame, dirt: .2, rough: .7 }); const z = -deep + .045, b = .035; for (let i = 0; i <= nx; i++) { const x = o.x0 + ((o.x1 - o.x0) * i) / nx, a = Math.max(o.x0, x - b), c = Math.min(o.x1, x + b); g.box(a, o.y0, -deep, c, o.y1, z, near); } for (const y of [o.y0, o.y1 - .06]) g.box(o.x0, y, -deep, o.x1, y + .06, z, slab); }
}
/** A long run of glass, cut into rooms. */
function run(f: Face, l: Lod, o: Rect, deep: number, module: number, sill: number, every = 7): void {
  const w = o.x1 - o.x0, m = Math.max(1, Math.round(w / module)), per = Math.max(1, Math.min(12, Math.round((l === 2 ? 9 : 4.6) / module))), n = Math.max(1, Math.ceil(m / per)); void every;
  for (let i = 0; i < n; i++) { const a = o.x0 + (w * Math.min(m, i * per)) / m, b = o.x0 + (w * Math.min(m, (i + 1) * per)) / m; if (b - a < .05) continue; roomGlass(f.g, { ...o, x0: a, x1: b }, { ...o, x0: a, x1: b }, l === 2 ? 0 : -deep, f.rooms, f.rng.f(), f.rng.chance(.3) ? 4 : 0, 2, Math.max(1, Math.round((b - a) / (w / m))), 1, f.frame, sill); }
}
function rail(g: Geo, l: Lod, x0: number, x1: number, y: number, h: number, z: number, kind: 'glass' | 'bars' | 'solid', c: Skin): void {
  if (kind === 'solid') { skin(g, c); g.box(x0, y, z - .08, x1, y + h, z, l === 2 ? F.pz | F.py : noBack | F.nz); return; }
  if (kind === 'glass') { if (l < 2) { g.glass([.13, .16, .16], .06); g.box(x0, y + .06, z - .02, x1, y + h - .03, z, F.pz | F.nz); } else { g.glass([.13, .16, .16], .06); g.rect(x0, y, x1, y + h, z); } skin(g, c); g.box(x0, y + h - .04, z - .05, x1, y + h, z + .01, slab); return; }
  skin(g, c); g.box(x0, y + h - .05, z - .04, x1, y + h, z, slab); if (l === 2) { g.rect(x0, y + .05, x1, y + .12, z); return; } const s = l === 0 ? .12 : .3, w = l === 0 ? .011 : .022, n = Math.max(1, Math.round((x1 - x0) / s)); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; if (l) g.rect(x - w, y, x + w, y + h - .04, z - .01); else g.box(x - w, y, z - .03, x + w, y + h - .04, z - .008, near); }
}
/** A balcony that stands out: floor, rail, the two short sides. */
function balcony(f: Face, l: Lod, x0: number, x1: number, y: number, out: number, kind: 'glass' | 'bars' | 'solid', c: Skin): void {
  const { g } = f; g.layer('concrete', { tint: [1.9, 1.9, 1.9], dirt: .3 }); g.box(x0, y - .2, 0, x1, y, out, l === 2 ? slab : noBack); rail(g, l, x0, x1, y, 1.1, out, kind, c); if (l === 2) return;
  for (const [x, right] of [[x0, false], [x1, true]] as const) { if (kind === 'glass') g.glass([.13, .16, .16], .06); else skin(g, c); if (kind === 'bars') { g.box(x - .02, y + 1.05, 0, x + .02, y + 1.1, out, F.all); if (l === 0) for (let z = .15; z < out; z += .15) g.box(x - .01, y, z - .01, x + .01, y + 1.06, z + .01, near); } else g.side(0, y, out, y + 1.1, x, right); if (kind !== 'bars') g.side(0, y, out, y + 1.1, x + (right ? -.03 : .03), !right); }
}
/** A room cut into the wall behind a rail. */
function loggia(f: Face, l: Lod, o: Rect, kind: 'glass' | 'bars' | 'solid', c: Skin): void {
  const { g } = f, d = 1.5; if (l === 2) { roomGlass(g, o, o, -.03, f.rooms, f.rng.f(), 0, 2, 2, 1, f.frame, .1); rail(g, 2, o.x0, o.x1, o.y0, 1.1, 0, kind, c); return; }
  skin(g, f.wall); g.side(-d, o.y0, 0, o.y1, o.x0, true, .35, .9); g.side(-d, o.y0, 0, o.y1, o.x1, false, .35, .9); g.layer('concrete', { tint: [1.8, 1.8, 1.8], dirt: .3 }); g.flat(o.x0, -d, o.x1, 0, o.y1, false, .3, .7); g.flat(o.x0, -d, o.x1, 0, o.y0, true, .4, .85); const ao = g.dim; g.dim = .55; roomGlass(g, o, o, -d, f.rooms, f.rng.f(), curtainFor(f.rng, f.rooms.cls), 2, Math.max(2, Math.round((o.x1 - o.x0) / 1.1)), 1, f.frame, .1); g.dim = ao; rail(g, l, o.x0, o.x1, o.y0, 1.1, -.04, kind, c);
}

const DEFAULT: Look = { kind: 'windows', wall: { material: 'brown-brick', colour: '#9a8a78' } };

/** One wall of a part. `from` is how high something else stands against it, above the wall's foot; nothing below that is drawn. */
export function cardWall(q0: Front, c: CardInfo, nx: number, nz: number, from: number): void {
  const look = c.sides[sideOf(nx, nz, c.card.axis ?? 0)] ?? c.look ?? DEFAULT, own = look === c.look ? undefined : look.ground?.wall ?? look.wall ?? look.split?.map((z) => c.card.looks[z.look]).map((l) => l?.ground?.wall ?? l?.wall).find(Boolean); // the ground floor of a side with a face of its own is made of what that face is made of
  const q: Front = own ? { ...q0, s: { ...q0.s, gf: skinOf(own) } } : q0, { g, lod, W, H, lines, s, rooms, rng, e } = q, n = lines.length - 1; if (from >= H - .35 || W < .05) return;
  const make = (k: Look, w: number): Face => { const bay = Math.max(.6, k.bay ?? (k.kind === 'curtain' || k.kind === 'bands' ? 1.5 : 3.4)), bays = Math.max(1, Math.round(w / bay)), wall = k.wall ? skinOf(k.wall) : s.wall, panel = k.panel ? skinOf(k.panel) : k.kind === 'curtain' ? { layer: 'metal-panel' as const, tint: [.09, .10, .11] as RGB, dirt: .15, rough: .5 } : wall; return { g, look: k, wall, panel, frame: k.frame ? paint('metal-paint', light(k.frame)).tint : s.frame, rooms: { ...rooms, tint: glassTint(k.glass) }, rng, W: w, bays, bw: w / bays, accents: (k.accents ?? []).map((h) => paint('metal-panel', light(h), .15)) }; };
  g.uo = rng.r(0, 9); g.vo = 0; g.ao = 1; const grounded = !c.raised && from < 1; if (grounded) { skin(g, s.gf); g.rect(0, -q.below, W, 0, 0, .7, .8); }
  const main = make(look, W); let first = 0; if (grounded && look.ground?.kind !== 'same' && look.kind !== 'blank' && look.kind !== 'louvres' && W > 1.1) { groundFloor(q, main, look, lines[1]); first = 1; }
  for (let fl = first; fl < n && lines[fl] < from - .05; fl++) first = fl + 1; const low = Math.max(0, from);
  // the corners first, then the strips between them
  const k = look.corners, room = k && W > 2.4 * k.wide && first < n, l0 = room && e.k0 > .5 ? k.wide : 0, l1 = room && e.k1 > .5 ? k.wide : 0; if (l0) corner(main, lod, lines, first, 0, l0, H, k!); if (l1) corner(main, lod, lines, first, W - l1, W, H, k!);
  const zones = look.split?.length ? look.split : [{ look: '', w: 1 }], all = zones.reduce((a, z) => a + z.w, 0), wide = W - l0 - l1; let x = l0;
  for (const z of zones) { const w = (wide * z.w) / all, own = z.look ? c.card.looks[z.look] ?? DEFAULT : look, f = z.look ? make(own, w) : wide === W ? main : make(own, w); g.push().move(x, 0, 0); strip(f, lod, lines, first, low, H); if (H > lines[n] + .02) { if (own.kind === 'curtain') { skin(g, f.panel); g.rect(0, Math.max(low, lines[n]), w, H, lod === 2 ? -.02 : 0); } else plain(f, lod, 0, w, Math.max(low, lines[n]), H); } g.pop(); x += w; }
  skin(g, look.kind === 'curtain' ? { layer: 'metal-panel', tint: main.frame, dirt: .2 } : main.wall); sweep(g, [[.03, H - .02], [.03, H + .05], [-.3, H + .06]], 0, W, { ...e, c0: false, c1: false }); const lit = c.part.roof?.lit; if (lit && !c.part.roof?.screen) { g.emit(light(lit), 5, 'night'); g.rect(0, H - .32, W, H - .1, .03); }
}
/** The floors of one strip of a wall, from floor `first` up; `low` is where it begins to show. */
function strip(f: Face, lod: Lod, lines: readonly number[], first: number, low: number, H: number): void {
  const { g, look, W, wall, bays } = f, n = lines.length - 1, top = lines[n], kind = look.kind ?? 'windows', lv = (fl: number): Lod => (lod === 0 ? (fl > 7 ? 1 : 0) : lod === 1 && fl > 15 ? 2 : lod); if (W < .05) return;
  if (W < 1.1 || kind === 'blank') { const foot = Math.max(low, first === 1 && low < 1 ? lines[1] : 0); if (W < 1.1) plain(f, lod, 0, W, foot, top); else windowless(f, lod, foot, top); if (kind === 'blank' && lod === 0 && wall.layer === 'metal-panel') { g.layer('plain', { tint: [.02, .02, .02], rough: 1 }); for (let y = Math.max(low, 0) + 1.2; y < Math.min(top, 24); y += 1.2) g.rect(0, y, W, y + .012, .003); } return; }
  if (first > 0 && low > 1) plain(f, lod, 0, W, low, Math.min(H, lines[Math.min(first, n)])); if (first >= n) return;
  const b = look.balcony, holds = (i: number): boolean => !!b && (i - (b.at ?? 0)) % Math.max(1, b.every ?? 1) === 0 && i >= (b.at ?? 0), rails: Skin = b?.colour ? paint('metal-paint', light(b.colour)) : { layer: 'metal-paint', tint: [.12, .125, .13], dirt: .2 }, bay = f.bw;
  const cells = kind === 'frame' ? Math.max(1, look.cell ?? 1) : 1; let fl = first;
  while (fl < n) {
    const up = Math.min(n, Math.max(fl + 1, kind === 'frame' ? (Math.floor((fl - 1) / cells) + 1) * cells + 1 : fl + 1)), y0 = lines[fl], y1 = lines[up], l = lv(fl), odd = ((kind === 'frame' ? Math.floor((fl - 1) / cells) : fl) & 1) === 1, off = odd && look.shift ? look.shift * f.bw : 0;
    if (kind === 'curtain') curtain(f, l, y0, y1);
    else if (kind === 'bands') { const h = y1 - y0, sill = Math.min(h - .8, look.win?.[2] ?? .95), o = { x0: 0, x1: W, y0: y0 + sill, y1: Math.min(y1 - .12, y0 + sill + (look.win?.[1] ?? h - sill - .4)) }, d = l === 2 ? 0 : look.deep ?? .14; plain(f, l, 0, W, y0, o.y0); plain(f, l, 0, W, o.y1, y1); run(f, l, o, d, look.panes ? bay / look.panes[0] : Math.min(bay, 3), sill); if (l < 2) { skin(g, wall); g.flat(0, -d, W, 0, o.y1, false, .42, .62); g.flat(0, -d, W, 0, o.y0, true, .6, .95); for (const x of [0, W]) g.side(-d, o.y0, 0, o.y1, x, x === 0, .6, .95); } if (look.pier) { skin(g, look.panel ? f.panel : wall); for (let i = 0; i <= bays; i++) { const x = Math.min(W - look.pier / 2, Math.max(look.pier / 2, i * bay)); if (l < 2) g.box(x - look.pier / 2, o.y0, -d, x + look.pier / 2, o.y1, 0, near); else g.rect(x - look.pier / 2, o.y0, x + look.pier / 2, o.y1, .03); } } }
    else if (kind === 'louvres') { g.layer('metal-shutter', { tint: paint('metal-shutter', light(look.wall?.colour ?? '#8a8f92')).tint, dirt: .3 }); g.rect(0, y0, W, y1); }
    else if (kind === 'decks') decks(f, l, y0, y1, fl);
    else if (kind === 'frame') grid(f, l, lines, fl, up, off, holds, rails);
    else windows(f, l, y0, y1, off, holds, rails);
    if (b && b.kind !== 'inset') for (let i = 0; i < bays; i++) { if (!holds(i) || fl === 0) continue; const w = Math.min(W - .1, b.wide ?? bay * .82), x = Math.min(W - w / 2 - .05, Math.max(w / 2 + .05, bay * (i + .5) + off)); for (let k = fl; k < up; k++) balcony(f, lv(k), x - w / 2, x + w / 2, lines[k] + .02, b.out ?? 1.4, b.kind, rails); }
    fl = up;
  }
  if (look.fins) { const { out, every = 1, colour } = look.fins, y0 = Math.max(low, lines[first]); skin(g, colour ? paint('metal-panel', light(colour), .2) : wall); for (let i = 0; i <= bays; i += Math.max(1, every)) { const x = Math.min(W - .06, Math.max(.06, i * bay)); if (lod < 2) g.box(x - .06, y0, 0, x + .06, top, out, near | F.py | F.ny); else g.rect(Math.max(0, x - .07), y0, Math.min(W, x + .07), top, .05); } }
}
const MASONRY = /^(brick|stone|stucco|render|terracotta|concrete)/;
/** A wall without windows is seldom a bare sheet: blind arches or sunk panels with pilasters between them where the card says so, else at least a pipe from the gutter. */
function windowless(f: Face, lod: Lod, y0: number, y1: number): void {
  const { g, look, W, bays, bw, wall, rng } = f, h = y1 - y0, between = !!look.order || !!look.fins, blind = look.blind ?? (between && bw >= 2.2 ? 'panels' : undefined);
  if (!blind || h < 2.6 || bw < 1.4) { plain(f, lod, 0, W, y0, y1); if (lod < 2 && W > 7 && h > 5 && h < 40 && MASONRY.test(wall.layer)) for (let x = rng.r(.12, .3) * Math.min(W, 16); x < W - .5; x += rng.r(13, 19)) downpipe(g, lod, x, y0, y1 - .12); return; }
  const tiers = Math.max(1, Math.round(h / 9)), t = h / tiers, m = Math.min(.9, bw * (between ? .2 : .13)), d = .2, trim: Skin = look.fins?.colour ? skinLike(wall, look.fins.colour) : wall;
  for (let k = 0; k < tiers; k++) {
    const a = y0 + t * k, b = a + t, ops: Rect[] = Array.from({ length: bays }, (_, i) => ({ x0: bw * i + m, x1: bw * (i + 1) - m, y0: a + Math.min(1.1, t * .16), y1: b - Math.min(1.1, t * .16) })); skin(g, wall); wallRow(g, 0, W, a, b, ops, 1, 1, wall.dirt, lod === 2);
    for (const o of ops) {
      if (lod === 2) { skin(g, wall); g.rect(o.x0, o.y0, o.x1, o.y1, .02, .8, .66); continue; }
      skin(g, wall); g.rect(o.x0, o.y0, o.x1, o.y1, -d, .86, .68); g.side(-d, o.y0, 0, o.y1, o.x0, true, .6, .95); g.side(-d, o.y0, 0, o.y1, o.x1, false, .6, .95); g.flat(o.x0, -d, o.x1, 0, o.y1, false, .42, .62); g.flat(o.x0, -d, o.x1, 0, o.y0, true, .6, .95);
      if (blind === 'arches') archTop(g, lod, o.x0, o.x1, o.y1, Math.min((o.x1 - o.x0) / 2 - .002, (o.y1 - o.y0) * .5), d, wall, trim, .3, rng);
    }
    if (lod < 2 || k === tiers - 1) band(g, lod, 0, W, b - .42, .3, .16, trim);
  }
  if (between) { const every = Math.max(1, Math.round(look.fins?.every ?? 1)), out = Math.min(.45, Math.max(.14, look.fins?.out ?? .2)), w = Math.min(.95, m * 1.25); for (let i = 0; i <= bays; i += every) pilaster(g, lod, Math.min(W - w * .65, Math.max(w * .65, i * bw)), w, y0, y1 - .44, out, trim, false); }
}
/** The same stuff in another colour. */
function skinLike(s: Skin, hex: string): Skin { return paint(s.layer, light(hex), s.dirt); }
/** Balconies in the corner of a tower: floors and rails at the line of the wall, the rooms set back behind them. The wall round the corner draws its own half. */
function corner(f: Face, lod: Lod, lines: readonly number[], first: number, x0: number, x1: number, H: number, k: NonNullable<Look['corners']>): void {
  const { g, rng } = f, d = x1 - x0, n = lines.length - 1, c: Skin = k.colour ? paint('metal-paint', light(k.colour)) : { layer: 'metal-paint', tint: [.12, .125, .13], dirt: .2 };
  for (let fl = first; fl < n; fl++) {
    const y0 = lines[fl], y1 = lines[fl + 1], l: Lod = lod === 0 ? (fl > 7 ? 1 : 0) : lod === 1 && fl > 15 ? 2 : lod, o = { x0, x1, y0: y0 + .05, y1: y1 - .22 };
    if (l === 2) { g.dim = .7; roomGlass(g, o, o, -.05, f.rooms, rng.f(), 0, 2, 2, 1, f.frame, .1); g.dim = 1; } else { g.dim = .55; roomGlass(g, o, o, -d, f.rooms, rng.f(), curtainFor(rng, f.rooms.cls), 2, 2, 1, f.frame, .1); g.dim = 1; g.layer('concrete', { tint: [1.8, 1.8, 1.8], dirt: .3 }); g.flat(x0, -d, x1, 0, y1 - .2, false, .3, .7); g.flat(x0, -d, x1, 0, y0 + .02, true, .4, .85); }
    g.layer('concrete', { tint: [2, 2, 2], dirt: .3 }); g.rect(x0, y1 - .22, x1, y1 + .02, .02); if (fl > 0) rail(g, l, x0, x1, y0, 1.1, 0, k.kind, c);
  }
  const top = lines[n]; if (H > top) plain(f, lod, x0, x1, top, H);
}
function windows(f: Face, l: Lod, y0: number, y1: number, off: number, holds: (i: number) => boolean, rails: Skin): void {
  const { g, look, W, bays, bw, wall, panel, rng } = f, h = y1 - y0, w = Math.min(bw - .2, look.win?.[0] ?? bw * .5), sill = Math.min(h - .7, look.win?.[2] ?? .55), tall = Math.min(h - sill - .18, look.win?.[1] ?? h * .62), ops: (Rect & { inset: boolean })[] = [];
  for (let i = 0; i < bays; i++) { const x = bw * (i + .5) + off, inset = look.balcony?.kind === 'inset' && holds(i), ww = inset ? Math.min(bw - .35, look.balcony?.wide ?? bw - .5) : w, o = { x0: Math.max(.1, x - ww / 2), x1: Math.min(W - .1, x + ww / 2), y0: inset ? y0 + .1 : y0 + sill, y1: inset ? y1 - .28 : y0 + sill + tall, inset }; if (o.x1 - o.x0 > .3) ops.push(o); }
  skin(g, wall); wallRow(g, 0, W, y0, y1, ops, 1, 1, wall.dirt, l === 2); const px = look.panes?.[0] ?? Math.max(1, Math.round(w / 1.05)), py = look.panes?.[1] ?? 1, d = look.deep ?? .2;
  for (const o of ops) { if (o.inset) { loggia(f, l, o, 'bars', rails); continue; } pane(f, l, o, d, px, py, sill); const c = f.accents.length ? (rng.chance(.4) ? rng.pick(f.accents) : null) : null, p = c ?? (look.panel ? panel : null); if (p) { skin(g, p); if (sill > .35) { if (l < 2) g.box(o.x0, y0 + .12, -.02, o.x1, o.y0 - .02, .015, F.pz | F.py); else g.rect(o.x0, y0 + .12, o.x1, o.y0, -.02); } else { const e = Math.min(bw - w - .25, w * .45); if (e > .25 && o.x1 + e < W) { if (l < 2) g.box(o.x1, o.y0, -.02, o.x1 + e, o.y1, .012, near); else g.rect(o.x1, o.y0, o.x1 + e, o.y1, -.02); } } } }
}
/** Piers and floor edges in front, glass in the cells between them. */
function grid(f: Face, l: Lod, lines: readonly number[], a: number, b: number, off: number, holds: (i: number) => boolean, rails: Skin): void {
  const { g, look, W, bays, bw, wall, panel, rng } = f, y0 = lines[a], y1 = lines[b], pier = Math.min(bw * .8, look.pier ?? .5), edge = look.slab ?? .5, d = look.deep ?? .35, ops: (Rect & { i: number })[] = [];
  for (let i = off ? -1 : 0; i < bays; i++) { const o = { x0: Math.max(pier / 2, bw * i + off + pier / 2), x1: Math.min(W - pier / 2, bw * (i + 1) + off - pier / 2), y0: y0 + edge / 2, y1: y1 - edge / 2, i }; if (o.x1 - o.x0 > .45 && o.y1 - o.y0 > .5) ops.push(o); }
  skin(g, wall); wallRow(g, 0, W, y0, y1, ops, 1, 1, wall.dirt, l === 2);
  for (const o of ops) {
    if (look.balcony?.kind === 'inset' && holds(o.i) && b === a + 1) { loggia(f, l, o, 'bars', rails); continue; }
    if (l < 2) { skin(g, wall); g.side(-d - .02, o.y0, 0, o.y1, o.x0, true, .55, .95); g.side(-d - .02, o.y0, 0, o.y1, o.x1, false, .55, .95); g.flat(o.x0, -d - .02, o.x1, 0, o.y1, false, .4, .62); g.flat(o.x0, -d - .02, o.x1, 0, o.y0, true, .6, .95); }
    const w = o.x1 - o.x0, nx = look.panes?.[0] ?? Math.max(1, Math.min(8, Math.round(w / 1.45))), ny = look.panes?.[1] ?? 1, sp = look.spandrel ?? (b - a > 1 || look.panel ? .6 : 0), z = l === 2 ? 0 : -d;
    for (let k = a; k < b; k++) { const lo = k === a ? o.y0 : lines[k] - .12, hi = k === b - 1 ? o.y1 : lines[k + 1] - .12, c = f.accents.length && rng.chance(.45) ? rng.pick(f.accents) : panel, foot = lo + (k === a && !look.panel && !look.spandrel ? 0 : sp); if (foot > lo + .05) { skin(g, c); g.rect(o.x0, lo, o.x1, foot, z + .02, .9, .9); } const r = { x0: o.x0, x1: o.x1, y0: foot, y1: hi }; if (l === 0) { g.push().move(0, 0, -d); pane(f, 0, r, 0, nx, ny, Math.max(.05, foot - lines[k])); g.pop(); } else roomGlass(g, r, r, z, f.rooms, rng.f(), curtainFor(rng, f.rooms.cls), 2, nx, ny, f.frame, Math.max(.05, foot - lines[k])); }
  }
}
function curtain(f: Face, l: Lod, y0: number, y1: number): void {
  const { g, look, W, bays, bw, rng } = f, sp = look.spandrel ?? .8, ys = y0 + sp;
  if (sp > .05) { if (f.accents.length && l < 2) for (let i = 0; i < bays; i++) { skin(g, rng.chance(.5) ? rng.pick(f.accents) : f.panel); g.rect(bw * i, y0, bw * (i + 1), ys); } else { skin(g, f.panel); g.rect(0, y0, W, ys, 0); } }
  run(f, l, { x0: 0, x1: W, y0: ys, y1 }, 0, bw, Math.max(.05, sp)); g.layer('metal-panel', { tint: f.frame, dirt: .2, rough: .7 });
  if (l === 2) { g.rect(0, y1 - .1, W, y1 + .04, .02); return; } g.box(0, y1 - .08, 0, W, y1 + .04, look.slab ? .25 : .06, slab); const step = l === 0 ? 1 : Math.max(1, Math.round(2.6 / bw)); for (let i = 0; i <= bays; i += step) { const x = i * bw; g.box(Math.max(0, x - .03), y0, 0, Math.min(W, x + .03), y1, .06, near); }
}
/** Galleries in front of the doors of flats. */
function decks(f: Face, l: Lod, y0: number, y1: number, fl: number): void {
  const { g, look, W, bays, bw, wall, rng } = f, d = look.deep ?? 1.35, h = 1.08, o = { x0: 0, x1: W, y0: y0 + h, y1: y1 - .28 }, back = look.panel ? skinOf(look.panel) : wall; void fl;
  if (l === 2) { plain(f, 2, 0, W, y0, o.y0); plain(f, 2, 0, W, o.y1, y1); g.dim = .3; skin(g, back); g.rect(0, o.y0, W, o.y1, -.04); for (let i = 0; i < bays; i++) { const r = { x0: bw * (i + .3), x1: bw * (i + .72), y0: o.y0, y1: o.y1 - .25 }; roomGlass(g, r, r, 0, f.rooms, rng.f(), curtainFor(rng, 0), 2, 2, 1, f.frame, .9); } g.dim = 1; return; }
  skin(g, wall); g.box(0, y0 - .02, -.14, W, y0 + h, 0, F.pz | F.py | F.nz); g.box(0, o.y1, -.2, W, y1, 0, F.pz | F.ny); g.layer('concrete', { tint: [1.5, 1.5, 1.5], dirt: .5 }); g.flat(0, -d, W, -.1, o.y1 + .02, false, .25, .6); g.flat(0, -d, W, -.1, y0 + .03, true, .35, .7);
  const save = g.dim; g.dim = .6; skin(g, back); g.rect(0, y0, W, y1 - .25, -d, .6, .5); for (let i = 0; i < bays; i++) { const c = bw * i, r = { x0: c + bw * .36, x1: c + bw * .82, y0: y0 + 1, y1: y0 + 2.2 }; roomGlass(g, r, r, -d + .02, f.rooms, rng.f(), curtainFor(rng, 0), 2, 2, 1, f.frame, 1); g.layer('wood-paint', { tint: rng.pick([[.03, .05, .12], [.12, .02, .02], [.02, .07, .05], [.4, .4, .38]] as RGB[]), dirt: .3 }); g.rect(c + bw * .1, y0 + .04, c + bw * .1 + .88, y0 + 2.08, -d + .02); } g.dim = save; if (bays > 2) { skin(g, wall); for (let i = 0; i <= bays; i += 2) { const x = Math.min(W - .12, Math.max(.12, i * bw)); g.box(x - .12, y0, -.24, x + .12, y1, 0, near); } }
}
function groundFloor(q: Front, f: Face, look: Look, H: number): void {
  const { g, W, bays, bw, rng } = f, lod = q.lod, s = q.s, kind = look.ground?.kind ?? (look.kind === 'decks' ? 'wall' : 'glass'); q.rng = rng;
  if (kind !== 'wall' && kind !== 'columns' && q.shops.length) { groundShops(q); return; } if (kind === 'wall' || kind === 'shops') { plainGround(q, 0, W, rng); return; }
  const big = Math.max(1, Math.round(W / Math.max(3, look.kind === 'curtain' || look.kind === 'bands' ? 4.5 : bw))), w = W / big, col = Math.min(.8, w * .18), rooms: Rooms = { ...f.rooms, cls: 1 }, y1 = H - Math.min(.7, H * .16); void bays;
  if (kind === 'columns' && lod < 2) { const d = 2.6; skin(g, s.gf); g.rect(0, y1, W, H); g.layer('concrete', { tint: [2, 2, 2], dirt: .3 }); g.flat(0, -d, W, 0, y1, false, .3, .75); g.layer('paving', { dirt: .4 }); g.flat(0, -d, W, 0, .01, true, .4, .9); g.dim = .65; for (let i = 0; i < big; i++) { const r = { x0: i * w, x1: (i + 1) * w, y0: .1, y1 }; roomGlass(g, r, r, -d, rooms, rng.f(), 0, 2, Math.max(2, Math.round(w / 1.5)), 1, f.frame, .1); } g.dim = 1; skin(g, s.gf); for (let i = 0; i <= big; i++) { const x = Math.min(W - col / 2, Math.max(col / 2, i * w)); g.box(x - col / 2, 0, -col, x + col / 2, y1, 0, noBack | F.nz); } return; }
  const ops = Array.from({ length: big }, (_, i): Rect => ({ x0: i * w + col / 2, x1: (i + 1) * w - col / 2, y0: .12, y1 })).filter((o) => o.x1 - o.x0 > .5), door = big >> 1; skin(g, s.gf); wallRow(g, 0, W, 0, H, ops, .85, 1, s.gf.dirt, lod === 2);
  ops.forEach((o, i) => { const m = Math.max(1, Math.round((o.x1 - o.x0) / 1.5)); if (lod === 2) { roomGlass(g, o, o, 0, rooms, rng.f(), 0, 2, m, 1, f.frame, .12); return; } const old = f.rooms; f.rooms = rooms; pane(f, lod, o, .22, m, 1, .12, s.gf); f.rooms = old; if (i === door && W > 6) { const x = (o.x0 + o.x1) / 2, h = Math.min(2.4, y1 - .3); g.layer('metal-panel', { tint: f.frame, dirt: .15 }); for (const a of [x - 1, x, x + .94]) g.box(a, .05, -.22, a + .06, h, -.12, near); g.box(x - 1, h, -.22, x + 1, h + .1, -.1, slab); } });
}

/** What a card says about a roof beyond what every roof has: a block for the machines, a screen, a slope, a dome, a spire. `ring` is the outline as it was built, `y` the roof line. */
export function cardRoof(g: Geo, lod: Lod, ring: readonly P[], y: number, r: CardRoof, c: CardInfo, wall: Skin, ox: number, oz: number): void {
  const A = area2(ring); void ox; void oz; const metal: Skin = r.colour ? paint('metal-panel', light(r.colour), .3) : { layer: 'metal-panel', tint: [.34, .35, .36], dirt: .35 }, dark: Skin = r.colour ? paint('lead', light(r.colour), .3) : { layer: 'lead', dirt: .4, tint: [1, 1, 1] };
  if (r.screen) { const [q, d] = bestInset(ring, .5); if (d > .1) { const look = c.look?.kind; if (look === 'curtain') g.glass([.16, .19, .2], .08); else skin(g, r.colour ? metal : wall); skirt(g, q, y - .2, q, y + r.screen); const [i] = bestInset(ring, .75); skin(g, metal); skirt(g, i, y - .2, i, y + r.screen, false); g.layer('metal-panel', { tint: [.3, .31, .32], dirt: .3 }); for (let k = 0; k < q.length; k++) { const j = (k + 1) % q.length; g.poly([[q[k][0], y + r.screen, q[k][1]], [q[j][0], y + r.screen, q[j][1]], [i[j][0], y + r.screen, i[j][1]], [i[k][0], y + r.screen, i[k][1]]]); } if (r.lit) { g.emit(light(r.lit), 3.5, 'night'); skirt(g, q.map((p, k) => [p[0] + (q[k][0] - i[k][0]) * .2, p[1] + (q[k][1] - i[k][1]) * .2] as P), y + r.screen - .5, q.map((p, k) => [p[0] + (q[k][0] - i[k][0]) * .2, p[1] + (q[k][1] - i[k][1]) * .2] as P), y + r.screen - .15); } } }
  if (r.plant) { const [q, d] = bestInset(ring, Math.min(4.5, Math.max(1.6, Math.sqrt(A) * .16))); if (d > .7 && area2(q) > 12) { skin(g, r.screen ? { layer: 'metal-panel', tint: [.34, .35, .36], dirt: .35 } : metal); skirt(g, q, y - 1.1, q, y + r.plant); if (lod < 2) { g.layer('metal-shutter', { tint: metal.tint, dirt: .3 }); skirt(g, q.map((p) => [p[0], p[1]] as P), y + r.plant * .25, q.map((p) => [p[0], p[1]] as P), y + r.plant * .85); } g.layer('roof-felt', { dirt: .5 }); cap(g, q, y + r.plant); } }
  const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length, cz = ring.reduce((a, p) => a + p[1], 0) / ring.length, rise = r.rise ?? 4;
  if (r.kind === 'dome') { const n = lod === 2 ? 3 : 7, at = (k: number): [P[], number] => { const t = (k / n) * Math.PI * .5; return [ring.map((p) => [cx + (p[0] - cx) * Math.cos(t), cz + (p[1] - cz) * Math.cos(t)] as P), y + rise * Math.sin(t)]; }; skin(g, dark); for (let k = 0; k < n; k++) { const [a, ya] = at(k), [b, yb] = at(k + 1); if (k === n - 1) { for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; g.poly([[a[i][0], ya, a[i][1]], [a[j][0], ya, a[j][1]], [cx, yb, cz]]); } } else skirt(g, a, ya, b, yb); } }
  if (r.kind === 'pyramid') { skin(g, r.colour ? paint('slate', light(r.colour), .3) : { layer: 'slate', tint: [.95, .92, .88], dirt: .4 }); for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; g.poly([[ring[i][0], y, ring[i][1]], [ring[j][0], y, ring[j][1]], [cx, y + rise, cz]]); } }
  if (r.kind === 'slope') {
    const a = ((c.card.axis ?? 0) + { n: 0, e: 90, s: 180, w: 270 }[r.to ?? 'n']) * Math.PI / 180, dx = Math.sin(a), dz = -Math.cos(a), s = ring.map((p) => p[0] * dx + p[1] * dz), lo = Math.min(...s), hi = Math.max(...s), h = s.map((v) => y + (rise * (v - lo)) / Math.max(.1, hi - lo));
    if (c.look?.kind === 'curtain') g.glass([.16, .19, .21], .08); else skin(g, wall); for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; if (h[i] < y + .05 && h[j] < y + .05) continue; const q: [number, number, number][] = [[ring[i][0], y, ring[i][1]], [ring[j][0], y, ring[j][1]]]; if (h[j] > y + .05) q.push([ring[j][0], h[j], ring[j][1]]); if (h[i] > y + .05) q.push([ring[i][0], h[i], ring[i][1]]); g.poly(q); }
    skin(g, metal); const t = earcut(ring.flatMap((p) => [p[0], p[1]])), k = Math.cos(Math.atan2(rise, hi - lo)), id = ring.map((p, i) => g.v(p[0], h[i], p[1], -dx * Math.sqrt(1 - k * k), k, -dz * Math.sqrt(1 - k * k), p[0], -p[1])); for (let i = 0; i < t.length; i += 3) { const u = ring[t[i]], v = ring[t[i + 1]], w = ring[t[i + 2]], cr = (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); if (cr < 0) g.tri(id[t[i]], id[t[i + 1]], id[t[i + 2]]); else g.tri(id[t[i]], id[t[i + 2]], id[t[i + 1]]); }
  }
  void tintByte;
}
