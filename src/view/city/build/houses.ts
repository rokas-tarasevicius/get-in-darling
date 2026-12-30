import type { Front, FrontFile, House, SeenRoof, Wall, WallMaterial } from '../../../contracts/front';
import { EdgeKind, type Building, type RoofKind } from '../../../contracts/tile';
import { MEAN, type LayerName, type RGB } from '../kit/mats';
import { hyp } from '../kit/rng';
import type { Skin } from './parts';
import type { Spec } from './style';

/**
 * From the photographs to buildings: an outline on the map that is really three houses is cut into three, each with its own height, walls and roof.
 * What is drawn on their fronts is in `seen.ts`.
 */

/** A front seen worse than this only gives the colours, the storeys and who trades there. */ export const CLEAR = .4;
type V = [number, number];
/** The stretch of a measured front that one wall shows. */
export interface Piece { front: Front; house: House; /** Measured metres along the front at the wall's left end. */ at: number; /** Measured metres in one metre of the map: the wall is stretched to fit the outline. */ k: number; /** On the foot of a building with a card: how high the front goes on above it (`goesUp` in card.ts). */ up?: number; /** The same where nothing stands on it: its top floor hides the roof, as an attic or a high parapet does, and has a back. */ alone?: number }
/** One real house. */
export interface Part { b: Building; /** The house its longest street wall belongs to. */ house: House; /** Measured walls, by edge of `b.rings[0]`. */ walls: Map<number, Piece>; n: number }

/** The file of a tile, by building. */
/** What each material looks like in London when nobody could see the wall itself. */
const NATURAL: Record<WallMaterial, string> = {
  'stock-brick': '#8d7754', 'red-brick': '#8a4f3c', 'brown-brick': '#6f5540', 'dark-brick': '#4a3f3a', 'glazed-brick': '#b9b4a6', 'painted-brick': '#d8d4c8', stucco: '#dcd8cc', render: '#cfcabd', 'portland-stone': '#c9c3b4', 'bath-stone': '#c4ae84', 'red-sandstone': '#9a5a45',
  granite: '#8a8885', marble: '#d0cdc8', terracotta: '#a3644a', faience: '#d6d0bd', tile: '#8f8b82', concrete: '#aaa598', glass: '#a5a29a', metal: '#8c9092', timber: '#5d5148', cladding: '#a8a59c',
};
/** Is this the colour of the tree in front of the wall? Dark, and greener than anything one builds with. */
export function leafy(hex: string): boolean { const v = parseInt(hex.slice(1), 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255, top = Math.max(r, g, b), low = Math.min(r, g, b); return g === top && top < 90 && g - b >= 8 && (top - low) / (top + low) > .13; }
/** Pale stuff is never this dark, however sooty: that was shade. */
const shaded = (w: { material: WallMaterial; colour: string }): boolean => /^(stucco|render|portland-stone|bath-stone|concrete|painted-brick)$/.test(w.material) && Math.max(...light(w.colour)) < .035;
/** Of a wall that was hardly seen, a machine measured the plane tree in front of it now and then. Then the wall is the colour its material usually has. */
export function unleafed(q: Front): Front {
  if (q.sure >= CLEAR) return q; const off = (w: { material: WallMaterial; colour: string }): boolean => leafy(w.colour) || shaded(w), wrong = q.houses.some((h) => off(h.wall) || h.storeys.some((r) => r.windows.some((o) => o.frame && leafy(o.frame)))); if (!wrong) return q;
  return { ...q, houses: q.houses.map((h) => ({ ...h, wall: off(h.wall) ? { ...h.wall, colour: NATURAL[h.wall.material] ?? '#a8a59c' } : h.wall, storeys: h.storeys.map((r) => ({ ...r, windows: r.windows.map((o) => (o.frame && leafy(o.frame) ? { ...o, frame: undefined } : o)) })) })) };
}
export function byBuilding(f: FrontFile | null): Map<number, Front[]> { const m = new Map<number, Front[]>(); for (const p of f?.fronts ?? []) { const q = unleafed(p); if (q.houses.length && q.edges.length) (m.get(q.building) ?? m.set(q.building, []).get(q.building)!).push(q); } return m; }

interface Edge { p: V; kind: EdgeKind; src: number; /** Metres of the map from the start of the original edge. */ off: number; front: Front | null; at: number; k: number }
const gap = (a: V, b: V): number => hyp(b[0] - a[0], b[1] - a[1]);
const mix = (a: V, b: V, u: number): V => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
const unit = (a: V, b: V): V => { const l = gap(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const area = (r: readonly Edge[]): number => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i].p, q = r[(i + 1) % r.length].p; a += q[0] * p[1] - p[0] * q[1]; } return a / 2; };

/** The outline as edges that know which front they show. A front that runs over several nearly straight edges becomes one wall. */
function edges(b: Building, fronts: readonly Front[]): Edge[] {
  const r = b.rings[0], n = r.length / 2, P = (i: number): V => [r[(i % n) * 2], r[(i % n) * 2 + 1]], out: Edge[] = Array.from({ length: n }, (_, i) => ({ p: P(i), kind: (b.edges[i] ?? EdgeKind.Front) as EdgeKind, src: i, off: 0, front: null, at: 0, k: 1 })), gone = new Set<number>();
  for (const f of [...fronts].sort((p, q) => q.length - p.length)) {
    const run: number[] = []; for (const e of f.edges) { if (e < 0 || e >= n || (run.length && e !== (run[run.length - 1] + 1) % n)) break; run.push(e); } if (!run.length || run.some((e) => out[e].front)) continue;
    const a = P(run[0]), z = P(run[run.length - 1] + 1), t = unit(a, z), bend = Math.max(0, ...run.slice(1).map((e) => { const p = P(e); return Math.abs((p[0] - a[0]) * t[1] - (p[1] - a[1]) * t[0]); })), one = bend < .35, all = one ? gap(a, z) : run.reduce((s, e) => s + gap(P(e), P(e + 1)), 0), k = f.length > 1 ? f.length / Math.max(.5, all) : 1; let at = 0;
    for (const e of one ? run.slice(0, 1) : run) { Object.assign(out[e], { front: f, at, k, kind: EdgeKind.Front }); at += gap(P(e), P(e + 1)) * k; } if (one) for (const e of run.slice(1)) gone.add(e);
  }
  return out.filter((e) => !gone.has(e.src));
}
/** The part of a ring on one side of the line through q along d. What is left open is closed with a party wall. */
function clip(r: readonly Edge[], q: V, d: V, side: 1 | -1): Edge[] {
  const s = r.map((e) => ((e.p[0] - q[0]) * d[1] - (e.p[1] - q[1]) * d[0]) * side), out: Edge[] = [];
  r.forEach((a, i) => { const j = (i + 1) % r.length, b = r[j]; if (s[i] >= 0) out.push({ ...a }); if (s[i] >= 0 === s[j] >= 0) return; const u = s[i] / (s[i] - s[j]), p = mix(a.p, b.p, u), l = gap(a.p, p); out.push(s[i] >= 0 ? { p, kind: EdgeKind.Party, src: -1, off: 0, front: null, at: 0, k: 1 } : { ...a, p, off: a.off + l, at: a.at + l * a.k }); });
  return out.filter((e, i) => gap(e.p, out[(i + 1) % out.length].p) > .02);
}
/** Cuts a ring wherever one house of a front ends and the next begins, along the lie of the party walls beside it. */
function cut(r: Edge[], deep = 0): Edge[][] {
  const n = r.length; let best: { i: number; u: number; n: number } | null = null; if (deep < 14) r.forEach((e, i) => { if (!e.front) return; const z = e.at + gap(e.p, r[(i + 1) % n].p) * e.k, at = e.front.houses.slice(0, -1).map((h) => h.x1).find((x) => x > e.at + .6 && x < z - .6); if (at !== undefined && (!best || e.front.houses.length > best.n)) best = { i, u: (at - e.at) / (z - e.at), n: e.front.houses.length }; });
  if (!best) return [r]; const { i, u } = best as { i: number; u: number }, a = r[i].p, b = r[(i + 1) % n].p, t = unit(a, b), inw: V = [t[1], -t[0]], back = (d: V): V => (d[0] * inw[0] + d[1] * inw[1] > .8 ? d : inw), d0 = back(unit(a, r[(i + n - 1) % n].p)), d1 = back(unit(b, r[(i + 2) % n].p)), q = mix(a, b, u), d = unit([0, 0], [d0[0] * (1 - u) + d1[0] * u, d0[1] * (1 - u) + d1[1] * u]);
  const side = (a[0] - q[0]) * d[1] - (a[1] - q[1]) * d[0] > 0 ? 1 : -1, l = clip(r, q, d, side), m = clip(r, q, d, side > 0 ? -1 : 1); if (l.length < 3 || m.length < 3 || Math.abs(area(l)) < 3 || Math.abs(area(m)) < 3) return [r]; return [...cut(l, deep + 1), ...cut(m, deep + 1)];
}
const ROOF: Record<SeenRoof['kind'], RoofKind> = { parapet: 'flat', mansard: 'mansard', pitched: 'gable', gable: 'flat', 'dutch-gable': 'flat', hip: 'hip', 'set-back': 'flat', glass: 'flat', turret: 'flat' };

/** How far the pavement before these measured walls lies above the foot of the whole building. Photographs are measured from the pavement, so on a hill
 * every house of a long building starts at its own height, or its door sinks into the street. */
function uphill(b: Building, r: readonly Edge[], walls: Iterable<number>): number {
  const ring = b.rings[0], foot = b.foot, n = ring.length / 2; if (!foot || foot.length < n) return 0;
  const at = (p: V): number => { let near = 1e9, y = b.base; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = ring[i * 2], az = ring[i * 2 + 1], dx = ring[j * 2] - ax, dz = ring[j * 2 + 1] - az, u = Math.min(1, Math.max(0, ((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz || 1))), d = hyp(ax + dx * u - p[0], az + dz * u - p[1]); if (d < near) { near = d; y = foot[i] + (foot[j] - foot[i]) * u; } } return y; };
  let low = 1e9; for (const i of walls) low = Math.min(low, at(r[i].p), at(r[(i + 1) % r.length].p)); const up = low - b.base; return up > .15 && up < 9 ? up : 0;
}

/** The real houses inside one outline. A single one when the photographs show no more. */
export function houses(b: Building, fronts: readonly Front[]): Part[] {
  const inside = (r: readonly Edge[], x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const p = r[i].p, q = r[j].p; if (p[1] > z !== q[1] > z && x < ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]) + p[0]) c = !c; } return c; };
  return cut(edges(b, fronts)).map((r, n): Part | null => {
    const walls = new Map<number, Piece>(), len = r.map((e, i) => gap(e.p, r[(i + 1) % r.length].p)); let main: Piece | null = null, most = 0, top = 0;
    r.forEach((e, i) => { if (!e.front || len[i] < .3) return; const m = e.at + (len[i] * e.k) / 2, h = e.front.houses.find((q) => m >= q.x0 && m < q.x1) ?? e.front.houses.reduce((p, q) => (Math.abs((q.x0 + q.x1) / 2 - m) < Math.abs((p.x0 + p.x1) / 2 - m) ? q : p)), w: Piece = { front: e.front, house: h, at: e.at, k: e.k }; walls.set(i, w); top = Math.max(top, h.top); if (len[i] > most) { most = len[i]; main = w; } }); if (!main) return null;
    const house = (main as Piece).house, down = uphill(b, r, walls.keys()), base = b.base + down, ridge = house.roof?.ridge ?? top, ring = new Float32Array(r.flatMap((e) => e.p));
    return { house, walls, n, b: { ...b, base, ...(down ? { down } : {}), rings: [ring, ...b.rings.slice(1).filter((h) => inside(r, h[0], h[1]))], edges: Uint8Array.from(r.map((e) => e.kind)), eaves: base + top, ridge: base + Math.max(top, ridge), roof: house.roof ? ROOF[house.roof.kind] : 'flat', levels: house.storeys.length + 1, style: house.style ?? b.style, seed: (b.seed + n * 977) & 0xffff, shops: [...r.flatMap((e, i) => (e.front && e.front.sure < CLEAR ? e.front.houses.flatMap((h) => h.ground.shops).filter((q) => q.x1 > e.at + .5 && q.x0 < e.at + len[i] * e.k - .5).map((q) => ({ edge: i, from: Math.max(0, (q.x0 - e.at) / e.k), to: Math.min(len[i], (q.x1 - e.at) / e.k), kind: q.kind, name: q.name, sign: { ...q, x0: Math.max(q.x0, e.at), x1: Math.min(q.x1, e.at + len[i] * e.k), source: 'photo' as const } })) : [])), ...b.shops.flatMap((s) => r.flatMap((e, i) => (e.src === s.edge && (!e.front || (e.front.sure < CLEAR && !e.front.houses.some((h) => h.ground.shops.length))) && s.to > e.off + 1 && s.from < e.off + len[i] - 1 ? [{ ...s, edge: i, from: Math.max(0, s.from - e.off), to: Math.min(len[i], s.to - e.off) }] : [])))] } };
  }).filter((p): p is Part => !!p);
}

/** '#rrggbb' as light. */
export function light(hex: string): RGB { const v = parseInt(hex.slice(1), 16), c = (k: number): number => { const s = ((v >> k) & 255) / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }; return Number.isFinite(v) ? [c(16), c(8), c(0)] : [.4, .4, .4]; }
/** Which texture a material is, and which one takes over for a colour too pale for it. */
const STUFF: Record<WallMaterial, { layer: LayerName; pale?: LayerName; rough?: number }> = {
  'stock-brick': { layer: 'brick-stock', pale: 'brick-painted' }, 'red-brick': { layer: 'brick-red', pale: 'brick-modern' }, 'brown-brick': { layer: 'brick-stock', pale: 'brick-modern' }, 'dark-brick': { layer: 'brick-dark', pale: 'brick-stock' }, 'glazed-brick': { layer: 'tiles-glazed' }, 'painted-brick': { layer: 'brick-painted' },
  stucco: { layer: 'stucco' }, render: { layer: 'stucco', rough: 1.1 }, 'portland-stone': { layer: 'stone-ashlar', pale: 'stucco' }, 'bath-stone': { layer: 'stone-ashlar', pale: 'stucco' }, 'red-sandstone': { layer: 'stone-ashlar' }, granite: { layer: 'granite', pale: 'stone-smooth' }, marble: { layer: 'stone-smooth', pale: 'plain', rough: .4 },
  terracotta: { layer: 'terracotta', pale: 'stone-smooth' }, faience: { layer: 'tiles-glazed' }, tile: { layer: 'tiles-glazed' }, concrete: { layer: 'concrete', pale: 'stucco' }, glass: { layer: 'plain', rough: .12 }, metal: { layer: 'metal-panel' }, timber: { layer: 'wood-paint' }, cladding: { layer: 'metal-panel' },
};
/** A texture painted so that, seen as a whole, it has this colour. */
export function paint(layer: LayerName, c: RGB, dirt = .3, rough = 1): Skin { const m = MEAN[layer]; return { layer, tint: [Math.min(1.5, c[0] / m[0]), Math.min(1.5, c[1] / m[1]), Math.min(1.5, c[2] / m[2])], dirt, rough }; }
export function skinOf(w: { material: WallMaterial; colour: string; dirt?: number; rustic?: number; blocks?: boolean }): Skin {
  const s = STUFF[w.material] ?? STUFF.stucco, c = light(w.colour), own: LayerName = w.rustic && s.layer === 'stone-ashlar' ? 'stone-smooth' : s.layer, m = MEAN[own], over = Math.max(c[0] / m[0], c[1] / m[1], c[2] / m[2]) > 1.5, k = paint(over && s.pale ? s.pale : own, c, .12 + .6 * (w.dirt ?? .25), s.rough ?? 1); return w.rustic && w.rustic > .12 ? { ...k, rustic: w.rustic, blocks: w.blocks } : k;
}
/** What goes for the whole house when only its street front was seen: the sides and the back are of the same stuff, and nothing on them is dreamt up. */
export function specOf(s: Spec, h: House, frame?: string): Spec {
  const wall = skinOf(h.wall), band = h.bands?.find((b) => b.colour)?.colour ?? h.storeys.flatMap((q) => q.windows).find((w) => w.around?.colour)?.around?.colour, trim: Skin = band ? paint('stone-smooth', light(band), .3) : h.wall.second ? skinOf(h.wall.second) : wall.layer.startsWith('brick') ? s.trim : wall, w = h.storeys.flatMap((q) => q.windows).find((q) => q.frame)?.frame ?? frame;
  return { ...s, wall, trim, gf: h.ground.wall ? skinOf(h.ground.wall) : wall, brick: h.wall.second ? skinOf(h.wall.second) : s.brick, frame: w ? paint('wood-paint', light(w)).tint : s.frame, unit: 0, order: null, oriel: 0, gables: false, stripes: false, quoins: false, attic: 0, bands: 'none', flood: 0, strip: false, arched: false, curtain: null, mansard: h.roof?.kind === 'mansard', cornice: 'coping', parapet: Math.min(.9, Math.max(.35, h.top - (h.storeys[h.storeys.length - 1]?.y1 ?? h.ground.top))), ground: s.ground === 'arcade' || s.ground === 'office' ? 'plain' : s.ground };
}
/** Floor levels above the pavement, ending under the parapet. */
export function floors(h: House, H: number, parapet: number): number[] { const y = [0, Math.min(H - .5, h.ground.top)]; for (const s of h.storeys) { const t = Math.min(H - .3, s.y1); if (t > y[y.length - 1] + 1) y.push(t); } const last = Math.max(y[y.length - 1], H - parapet); if (last > y[y.length - 1] + .01) { if (y.length > 2) y[y.length - 1] = last; else y.push(last); } return y; }
export type { Wall };
