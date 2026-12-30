import type { Card, CardFile, CardPart, Look, Side } from '../../../contracts/card';
import type { Front, House, WallMaterial } from '../../../contracts/front';
import { EdgeKind, type Building, type Prop, type RoofKind, type TileData } from '../../../contracts/tile';
import type { RGB } from '../kit/mats';
import { hyp } from '../kit/rng';
import { light, paint, skinOf, type Piece } from './houses';
import type { Skin } from './parts';
import type { Spec } from './style';

/**
 * Building cards (`src/contracts/card.ts`): the map's pieces of a building are taken out of a tile as soon as it is unpacked and the parts on its card put in
 * their place, so that everything after that, every level of detail, the light, the veil and the skyline, works with the true building. How a face is
 * drawn is in `faces.ts`; an older style keeps its own way of drawing and only takes its walls and colours from here (`restyle`).
 */

export interface CardInfo {
  card: Card; part: CardPart; /** The face, or null where the map's style is right. */ look: Look | null; /** Other faces on single sides. */ sides: Partial<Record<Side, Look>>;
  /** For every edge of the outer ring the height above datum up to which something else stands against it. */ cover: Float32Array;
  /** The map's own pieces, for the fronts that were measured on them. */ from: readonly Building[]; /** Stands on another part. */ raised: boolean;
  /** All parts of the same building. */ kin?: readonly Carded[];
  /** Walls, by edge, on which a front measured from the pavement up goes on: they are that house's, and this part only draws what is above it (`cover`). */ worn?: ReadonlyMap<number, House>;
}
/** A building of a tile that comes from a card. */
export interface Carded extends Building { card?: CardInfo }
export const cardOf = (b: Building): CardInfo | undefined => (b as Carded).card;
/** Drawn by a pattern of its own and not by one of the city's older styles. */ export const patterned = (c: CardInfo | undefined): c is CardInfo & { look: Look } => !!c?.look && (!!c.look.kind || !c.look.style);

type V = readonly [number, number];
const at = (r: Float32Array, i: number): V => { const n = r.length / 2, k = ((i % n) + n) % n; return [r[k * 2], r[k * 2 + 1]]; };
const inside = (r: Float32Array, x: number, z: number): boolean => { let c = false; const n = r.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const az = r[i * 2 + 1], bz = r[j * 2 + 1]; if (az > z !== bz > z && x < ((r[j * 2] - r[i * 2]) * (z - az)) / (bz - az) + r[i * 2]) c = !c; } return c; };
const within = (b: Building, x: number, z: number): boolean => inside(b.rings[0], x, z) && !b.rings.slice(1).some((h) => inside(h, x, z));
/** Counter-clockwise seen from above, as every outline in a tile. */
const wound = (r: readonly number[]): Float32Array => { const n = r.length / 2; let a = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a += r[j * 2] * r[i * 2 + 1] - r[i * 2] * r[j * 2 + 1]; } if (a >= 0) return Float32Array.from(r); const o = new Float32Array(r.length); for (let i = 0; i < n; i++) { o[i * 2] = r[(n - 1 - i) * 2]; o[i * 2 + 1] = r[(n - 1 - i) * 2 + 1]; } return o; };
/** Outwards from edge i. */
const facing = (r: Float32Array, i: number): { a: V; b: V; L: number; nx: number; nz: number } => { const a = at(r, i), b = at(r, i + 1), L = hyp(b[0] - a[0], b[1] - a[1]) || 1e-6; return { a, b, L, nx: -(b[1] - a[1]) / L, nz: (b[0] - a[0]) / L }; };
/** Which side of its building a wall is on, by the way it faces. */
export function sideOf(nx: number, nz: number, axis: number): Side { const h = (Math.atan2(nx, -nz) * 180) / Math.PI - axis; return (['n', 'e', 's', 'w'] as const)[((Math.round(h / 90) % 4) + 4) % 4]; }

const ROOF: Record<NonNullable<CardPart['roof']>['kind'], RoofKind> = { flat: 'flat', gable: 'gable', hip: 'hip', mansard: 'mansard', pyramid: 'pyramid', dome: 'dome', slope: 'flat' };
const STOREY = 3.35;

/** Where an edge of a new outline lies on an edge of the map, what the map knew of that wall still holds. */
function inherit(ring: Float32Array, old: readonly Building[], raised: boolean): { edges: Uint8Array; shops: Building['shops'] } {
  const n = ring.length / 2, edges = new Uint8Array(n).fill(raised ? EdgeKind.Upper : EdgeKind.Side), shops: Building['shops'] = [], taken = new Set<string>(); if (raised) return { edges, shops };
  for (let i = 0; i < n; i++) {
    const w = facing(ring, i), tx = (w.b[0] - w.a[0]) / w.L, tz = (w.b[1] - w.a[1]) / w.L; let best = 4, most = 0;
    for (const b of old) for (let k = 0; k < b.edges.length; k++) {
      const q = facing(b.rings[0], k); if (q.nx * w.nx + q.nz * w.nz < .9) continue; const s0 = (q.a[0] - w.a[0]) * tx + (q.a[1] - w.a[1]) * tz, s1 = s0 + q.L, d = Math.abs((q.a[0] + q.b[0]) / 2 * w.nx + (q.a[1] + q.b[1]) / 2 * w.nz - w.a[0] * w.nx - w.a[1] * w.nz), over = Math.min(w.L, s1) - Math.max(0, s0); if (d > 2.5 || over < .5) continue;
      if (over > most) { most = over; best = b.edges[k]; }
      if (d < 2.5) for (const s of b.shops) { const id = `${b.id}/${k}/${s.from}`; if (s.edge !== k || taken.has(id)) continue; const from = Math.max(0, s0 + s.from), to = Math.min(w.L, s0 + s.to); if (to - from < Math.min(2, (s.to - s.from) * .5)) continue; taken.add(id); shops.push({ ...s, edge: i, from, to }); }
    }
    if (most > 0) edges[i] = best === EdgeKind.Party || best === EdgeKind.Upper ? EdgeKind.Side : best;
  }
  return { edges, shops };
}

/** Boards round a plot whose building was pulled down, where the map has none yet. One still bumps into the outline of the old building, so they stand on it. */
function hoardings(old: readonly Building[], have: readonly Prop[]): Prop[] {
  const out: Prop[] = [];
  for (const b of old) for (let i = 0; i < b.edges.length; i++) {
    if (b.edges[i] === EdgeKind.Party || b.edges[i] === EdgeKind.Upper) continue; const w = facing(b.rings[0], i), n = Math.ceil(w.L / 7.2), j = (i + 1) % b.edges.length; if (w.L < 1.2) continue;
    for (let k = 0; k < n; k++) {
      const u = (k + .5) / n, x = w.a[0] + (w.b[0] - w.a[0]) * u, z = w.a[1] + (w.b[1] - w.a[1]) * u, y = b.foot ? b.foot[i] + (b.foot[j] - b.foot[i]) * u : b.base; if (old.some((o) => o !== b && within(o, x + w.nx * .5, z + w.nz * .5))) continue;
      if (!have.some((p) => p.kind === 'hoarding' && hyp(p.x - x, p.z - z) < (p.length ?? 2.4) / 2 + 4)) out.push({ kind: 'hoarding', x, y, z, heading: Math.atan2(w.nx, -w.nz), variant: k & 1, length: w.L / n });
    }
  }
  return out;
}

/** Puts the cards of a tile in the place of what they are about. */
export function applyCards(t: TileData, f: CardFile | null): TileData {
  if (!f?.cards.length) return t; const gone = new Set<number>(), made: Carded[] = [], boards: Prop[] = [], byId = new Map(t.buildings.map((b) => [b.id, b]));
  for (const c of f.cards) {
    const old = c.of.map((id) => byId.get(id)).filter((b): b is Building => !!b); if (!old.length || old.some((b) => b.hero || gone.has(b.id))) continue;
    const main = byId.get(c.id) ?? old[0], ground = old.filter((b) => !b.edges.length || b.edges.some((e) => e !== EdgeKind.Upper)), y0 = c.y ?? (ground.includes(main) ? main : ground[0] ?? main).base; for (const b of old) gone.add(b.id); let kept = false; if (c.fenced && !c.parts.length) boards.push(...hoardings(old, t.props));
    c.parts.forEach((p, k) => {
      const src = p.piece === undefined ? undefined : byId.get(p.piece), ring = src ? src.rings[0] : p.ring && p.ring.length >= 6 ? wound(p.ring) : null; if (!ring) return;
      const low = p.base ?? 0, raised = low > 1.5, look = p.look ? c.looks[p.look] ?? null : null, base = y0 + low, eaves = Math.max(base + .4, y0 + p.top), rise = p.roof?.rise ?? (p.roof && p.roof.kind !== 'flat' ? 3 : 0), took = src && !raised ? { edges: src.edges, shops: src.shops } : inherit(ring, old, raised), floors = p.floors ?? Math.max(1, Math.round((p.top - low) / STOREY));
      const b: Carded = {
        id: src && !raised && !made.some((q) => q.id === src.id) ? src.id : !src && !raised && !kept ? main.id : 2 ** 30 + ((c.id * 32 + k) % 2 ** 30), rings: src ? src.rings : [ring], edges: took.edges.slice(), base, eaves, ridge: eaves + Math.max(0, rise), roof: p.roof ? ROOF[p.roof.kind] : src && !raised ? src.roof : 'flat', levels: Math.max(1, floors), style: look?.style ?? (look ? (look.kind === 'curtain' ? 'modern-glass' : 'modern-brick') : (src ?? main).style), seed: (main.seed + k * 977) & 0xffff, shops: took.shops, hero: '',
        ...(src?.foot && !raised ? { foot: src.foot } : {}), card: { card: c, part: p, look, sides: Object.fromEntries(Object.entries(p.sides ?? {}).map(([s, l]) => [s, c.looks[l]]).filter(([, l]) => l)) as CardInfo['sides'], cover: new Float32Array(ring.length / 2).fill(-1e3), from: old, raised },
      };
      if (b.id === main.id) { if (kept) b.id = 2 ** 30 + ((c.id * 32 + k) % 2 ** 30); kept = true; } if (!p.roof && src) b.ridge = Math.max(b.eaves, b.eaves + src.ridge - src.eaves); made.push(b);
    });
    const kin = made.filter((b) => b.card!.card === c); if (kin.length > 1) for (const b of kin) b.card!.kin = kin;
  }
  if (!gone.size) return t; const buildings: Building[] = [...t.buildings.filter((b) => !gone.has(b.id)), ...made];
  const box = buildings.map((b) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const r = b.rings[0]; for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]); x1 = Math.max(x1, r[k]); z0 = Math.min(z0, r[k + 1]); z1 = Math.max(z1, r[k + 1]); } return [x0 - 1, z0 - 1, x1 + 1, z1 + 1]; });
  for (const b of made) { // what stands against each wall, and how high
    const c = b.card!, r = b.rings[0], q = box[buildings.indexOf(b)], near = buildings.filter((o, i) => o !== b && box[i][0] < q[2] && box[i][2] > q[0] && box[i][1] < q[3] && box[i][3] > q[1]);
    for (let i = 0; i < b.edges.length; i++) { const w = facing(r, i); let low = 1e9; for (const u of w.L < 1 ? [.5] : [.12, .5, .88]) { const x = w.a[0] + (w.b[0] - w.a[0]) * u + w.nx * .4, z = w.a[1] + (w.b[1] - w.a[1]) * u + w.nz * .4; let top = -1e3; for (const o of near) if (o.base < Math.max(b.base, top) + 1 && o.eaves > top && within(o, x, z)) top = o.eaves; low = Math.min(low, top); } c.cover[i] = low; }
  }
  return { ...t, buildings, ...(boards.length ? { props: [...t.props, ...boards] } : {}) };
}

/** Cards that belong to a building someone has made a model of. The model replaces the whole of it, whatever parts we made. */
export const replacedToo = (b: Building, ids: ReadonlySet<number>): boolean => !!cardOf(b)?.card.of.some((id) => ids.has(id));

/** The city's own way of drawing, with the walls and colours of the card. For a modern face this is what the roof and the skyline go by. */
export function restyle(b: Building, s: Spec): Spec {
  const k = cardOf(b)?.look; if (!k) return s; const wall = k.wall ? skinOf(k.wall) : s.wall, frame: RGB = k.frame ? paint('metal-paint', light(k.frame)).tint : s.frame, panel = k.panel ? skinOf(k.panel) : null;
  if (!patterned(cardOf(b))) return { ...s, wall, frame, trim: panel ?? s.trim, gf: k.ground?.wall ? skinOf(k.ground.wall) : s.gf === s.wall ? wall : s.gf, unit: k.wall ? 0 : s.unit, order: k.order ? s.order ?? { from: 1, span: 2, round: true, every: 1 } : null, strip: false, bay: k.bay ?? s.bay, ...(k.win ? { win: (f: number, n: number) => ({ ...s.win(f, n), max: k.win![0], share: Math.min(.92, k.win![0] / Math.max(.5, k.bay ?? s.bay)), tall: Math.min(.92, k.win![1] / STOREY), sill: k.win![2], ...(k.panes ? { nx: k.panes[0], ny: k.panes[1] } : {}) }) } : {}) };
  const glassy = k.kind === 'curtain', stone: Skin = { layer: 'metal-panel', tint: [.3, .31, .32], dirt: .2 };
  return { ...s, wall: glassy && !k.wall ? (k.glass ? paint('metal-panel', light(k.glass), .15) : stone) : wall, trim: panel ?? (wall.layer.startsWith('brick') ? { layer: 'concrete', tint: [1.2, 1.2, 1.18], dirt: .4 } : wall), gf: k.ground?.wall ? skinOf(k.ground.wall) : wall, frame, bay: k.bay ?? (glassy ? 1.5 : 3.2), unit: 0, order: null, attic: 0, bands: 'none', quoins: false, mansard: false, oriel: 0, gables: false, stripes: false, strip: false, arched: false, flood: 0, cornice: 'coping', parapet: cardOf(b)!.part.roof?.screen ? .3 : 1.1, ground: 'office', office: 1, win: () => ({ share: k.kind === 'bands' ? .98 : k.kind === 'blank' || k.kind === 'louvres' ? .02 : Math.min(.95, (k.win?.[0] ?? (k.kind === 'frame' ? (k.bay ?? 3.4) - (k.pier ?? .5) : (k.bay ?? 3.4) * .5)) / (k.bay ?? 3.4)), max: 9, tall: .62, sill: .6, kind: 'fixed', nx: 2, ny: 1, head: 'none', reveal: .2, noSill: true }), curtain: !glassy ? null : { module: k.bay ?? 1.5, spandrel: k.spandrel ?? .8, frame, glass: [.03, .036, .04], fins: !!k.fins } };
}
/** What goes on above a measured front that is lower than its part, where the city's own style draws the rest: the same wall with windows in it. */
export const above = (c: CardInfo, w: { material: WallMaterial; colour: string }, bay: number): CardInfo => ({ ...c, sides: {}, look: { kind: 'windows', wall: c.look?.wall ?? { material: w.material, colour: w.colour }, bay, win: [Math.min(1.15, bay * .42), 1.7, .8], panes: [2, 2], ground: { kind: 'same' } } });
/** Floor levels above the foot of the part, ending at the roof line. */
export function cardLines(b: Building, parapet: number): number[] | null {
  const c = cardOf(b); if (!patterned(c)) return null; const H = b.eaves - b.base, n = Math.max(1, b.levels), use = Math.max(2.3, H - (H > 6 ? parapet : .2)); let first = c.part.first ?? 0;
  if (c.raised || n === 1) first = first || use / n; else if (!first) first = Math.min(6.5, Math.max(use / n, Math.min(4.4, use / n + 1))); first = Math.min(first, n > 1 ? use - (n - 1) * 2 : use);
  return [0, ...Array.from({ length: n }, (_, i) => first + (n > 1 ? ((use - first) * i) / (n - 1) : 0))];
}

/**
 * The measured fronts that lie on the walls of a part, found by where they are, not by the number of the edge: an outline of a card's own has other edges than the
 * map. Edges are cut where one measured house ends and the next begins.
 */
export function measuredWalls(b: Building, fronts: ReadonlyMap<number, readonly Front[]>): { b: Carded; walls: Map<number, Piece> } | null {
  const c = cardOf(b); if (!c || c.raised) return null; const list = c.from.flatMap((o) => (fronts.get(o.id) ?? []).map((f) => ({ o, f }))).filter((q) => q.f.sure >= .4 && q.f.houses.length && !c.card.over?.includes(`${q.o.id}/${q.f.edges[0]}`)); if (!list.length) return null;
  const r = b.rings[0], n = r.length / 2, ring: number[] = [], edges: number[] = [], cover: number[] = [], walls = new Map<number, Piece>(), start: { edge: number; from: number }[] = [];
  for (let i = 0; i < n; i++) {
    const w = facing(r, i), tx = (w.b[0] - w.a[0]) / w.L, tz = (w.b[1] - w.a[1]) / w.L, cuts: { s0: number; s1: number; piece: Piece }[] = [];
    for (const { o, f } of list) {
      const m = o.edges.length, a = at(o.rings[0], f.edges[0]), z = at(o.rings[0], f.edges[f.edges.length - 1] + 1), L = hyp(z[0] - a[0], z[1] - a[1]) || 1, ux = (z[0] - a[0]) / L, uz = (z[1] - a[1]) / L; if (f.edges.some((e) => e >= m) || Math.abs(L - f.length) > .2 * f.length + 1.5) continue;
      if (Math.abs(ux * tx + uz * tz) < .985) continue; const same = ux * tx + uz * tz > 0; if (!same) continue; const d = Math.abs((a[0] - w.a[0]) * w.nx + (a[1] - w.a[1]) * w.nz); if (d > 1.6) continue;
      const s0 = (a[0] - w.a[0]) * tx + (a[1] - w.a[1]) * tz, k = f.length / L; for (const h of f.houses) { const p = Math.max(0, s0 + h.x0 / k), q = Math.min(w.L, s0 + h.x1 / k); if (q - p > 1.2) cuts.push({ s0: p, s1: q, piece: { front: f, house: h, at: (p - s0) * k, k } }); }
    }
    cuts.sort((p, q) => p.s0 - q.s0); let x = 0; const put = (s: number, piece?: Piece): void => { if (piece) walls.set(edges.length, piece); start.push({ edge: i, from: s }); ring.push(w.a[0] + tx * s, w.a[1] + tz * s); edges.push(piece ? EdgeKind.Front : b.edges[i]); cover.push(c.cover[i]); };
    for (const q of cuts) { if (q.s0 < x - .3) continue; const s = Math.abs(q.s0 - x) < .35 ? x : q.s0; if (s > x) put(x); put(s, q.piece); x = q.s1; } if (w.L - x > .35 || !cuts.length) put(x);
  }
  for (const [i, p] of walls) { const w = facing(Float32Array.from(ring), i), up = goesUp(b, w, p.house); if (up) p.up = up; else if (hidesRoof(b, w, p.house)) p.alone = p.house.top; }
  if (!walls.size) return null; const long = start.map((s, i) => { const j = (i + 1) % start.length; return start[j].edge === s.edge && start[j].from > s.from ? start[j].from : facing(r, s.edge).L; });
  const shops = b.shops.flatMap((s) => start.flatMap((q, i) => (q.edge === s.edge && !walls.has(i) && s.to > q.from + 1 && s.from < long[i] - 1 ? [{ ...s, edge: i, from: Math.max(0, s.from - q.from), to: Math.min(long[i], s.to) - q.from }] : [])));
  return { b: { ...b, rings: [Float32Array.from(ring), ...b.rings.slice(1)], edges: Uint8Array.from(edges), foot: undefined, shops, card: { ...c, cover: Float32Array.from(cover) } }, walls };
}
/** How far two walls that face the same way lie on each other: from and to, in metres along the first; null when one stands in front of the other. */
const along = (w: Side_, v: Side_): [number, number] | null => { const tx = (w.b[0] - w.a[0]) / w.L, tz = (w.b[1] - w.a[1]) / w.L; if (w.nx * v.nx + w.nz * v.nz < .985 || Math.abs((v.a[0] - w.a[0]) * w.nx + (v.a[1] - w.a[1]) * w.nz) > 1.6) return null; const s = (v.a[0] - w.a[0]) * tx + (v.a[1] - w.a[1]) * tz; return [Math.max(0, s), Math.min(w.L, s + v.L)]; };
type Side_ = ReturnType<typeof facing>;
/** A front is measured from the pavement to the parapet, a card may have cut the building into a foot and what stands on it. Where the wall simply goes on, the foot draws the whole front: this high. */
function goesUp(b: Building, w: Side_, h: House): number {
  let top = 0; const H = b.eaves - b.base; if (h.top < H + 1.5) return 0;
  for (const o of cardOf(b)?.kin ?? []) { if (!cardOf(o)!.raised || o.base > b.eaves + 1.5) continue; const r = o.rings[0]; let on = 0; for (let i = 0; i < r.length / 2; i++) { const q = along(w, facing(r, i)); if (q) on += Math.max(0, q[1] - q[0]); } if (on > .7 * w.L) top = Math.max(top, o.eaves - b.base); }
  return top > H + 1 ? (h.top > top * .92 ? top : Math.min(top, h.top)) : 0;
}
/** A laser from above sees the gutter behind the top floor and a card calls that the top, while the wall goes on for a floor more. No higher than that: above it the photograph shows what stands further back. */
const FLOOR = 4.6;
function hidesRoof(b: Building, w: Side_, h: House): boolean {
  const more = h.top - (b.eaves - b.base), x = (w.a[0] + w.b[0]) / 2 - w.nx * 3, z = (w.a[1] + w.b[1]) / 2 - w.nz * 3; if (more < .3 || more > FLOOR || w.L < 2) return false;
  return !(cardOf(b)?.kin ?? []).some((o) => cardOf(o)!.raised && o.eaves > b.eaves + 1 && within(o, x, z));
}
/** The part that stands on it leaves its wall out there, or both would lie in one plane and flicker through each other. */
export function wornWalls(b: Building, fronts: ReadonlyMap<number, readonly Front[]>): Carded | null {
  const c = cardOf(b); if (!c?.raised || !c.kin) return null;
  const up = c.kin.filter((o) => !cardOf(o)!.raised).flatMap((o) => { const m = measuredWalls(o, fronts); return m ? [...m.walls].filter(([, p]) => p.up && o.base + p.up > b.base + 1).map(([i, p]) => ({ w: facing(m.b.rings[0], i), top: o.base + p.up!, house: p.house })) : []; }); if (!up.length) return null;
  const r = b.rings[0], ring: number[] = [], edges: number[] = [], cover: number[] = [], worn = new Map<number, House>();
  for (let i = 0; i < r.length / 2; i++) {
    const w = facing(r, i), tx = (w.b[0] - w.a[0]) / w.L, tz = (w.b[1] - w.a[1]) / w.L, put = (s: number, q?: (typeof up)[number]): void => { if (q) worn.set(edges.length, q.house); ring.push(w.a[0] + tx * s, w.a[1] + tz * s); edges.push(b.edges[i]); cover.push(q ? Math.max(q.top, c.cover[i]) : c.cover[i]); }; let x = 0;
    for (const { q, on } of up.map((q) => ({ q, on: along(w, q.w) })).filter((v): v is { q: (typeof up)[number]; on: [number, number] } => !!v.on && v.on[1] - v.on[0] > .6).sort((p, q) => p.on[0] - q.on[0])) { if (on[1] <= x + .3) continue; const s = Math.abs(on[0] - x) < .35 || on[0] < x ? x : on[0]; if (s > x) put(x); put(s, q); x = on[1]; } if (w.L - x > .35 || !x) put(x);
  }
  return worn.size ? { ...b, rings: [Float32Array.from(ring), ...b.rings.slice(1)], edges: Uint8Array.from(edges), foot: undefined, card: { ...c, cover: Float32Array.from(cover), worn } } : null;
}
