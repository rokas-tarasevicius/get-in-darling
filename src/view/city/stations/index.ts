import type { Entrance, StationSign } from '../../../contracts/stations';
import type { FrontFile } from '../../../contracts/front';
import type { TileData } from '../../../contracts/tile';
import { entrancesIn, mouth, onStation, STATIONS, strayRail } from '../../../map/stations';
import { GroundMat } from '../../../contracts/tile';
import { cardOf } from '../build/card';
import { F, type Geo } from '../kit/geo';
import { piece, type Lod, type Site } from '../walls/kit';
import type { Run } from '../walls/runs';
import { front, lift, pavilion } from './front';
import { mark, markHeight, OPEN, SHUT } from './signs';
import { stair, thickOf } from './stair';
import { carve, wellOf, type Well } from './wells';

/** Buildings of the map that a pavilion takes the place of. */
export const takenOver = (list: readonly Entrance[]): number[] => list.flatMap((e) => (e.over !== undefined && e.kind !== 'none' ? [e.over] : []));
/** The ways in of one tile. The workshop hands over its own to show an answer before it has landed. */
export const entrancesOf = (t: TileData): readonly Entrance[] => t.stations ?? entrancesIn(t.i, t.j);
/** And those of the tiles beside it that reach over the border: their wells, and the walls and railings round them, are partly ours. */
export function entrancesNear(t: TileData): readonly Entrance[] {
  const own = entrancesOf(t), ids = new Set(own.map((e) => e.id)), more: Entrance[] = []; for (let i = t.i - 1; i <= t.i + 1; i++) for (let j = t.j - 1; j <= t.j + 1; j++) if (i !== t.i || j !== t.j) for (const e of entrancesIn(i, j)) { const x = e.a[0] / 256 - t.i, z = e.a[1] / 256 - t.j, r = (e.deep + 14) / 256; if (!ids.has(e.id) && x > -r && x < 1 + r && z > -r && z < 1 + r) more.push(e); }
  return more.length ? [...own, ...more] : own;
}

/** Doors in walls of this tile's houses: a long house reaches over the border, and its door may belong to the tile beside it. */
export function doorsNear(t: TileData): readonly Entrance[] {
  const own = entrancesOf(t), ids = new Set(own.map((e) => e.id)), more: Entrance[] = []; for (let i = t.i - 1; i <= t.i + 1; i++) for (let j = t.j - 1; j <= t.j + 1; j++) if (i !== t.i || j !== t.j) for (const e of entrancesIn(i, j)) if (e.kind === 'front' && !ids.has(e.id)) more.push(e);
  return more.length ? [...own, ...more] : own;
}

/** A post, a flag, a disc or a cube with the mark of the railway on it. The frame stands on the mouth, `y` at its foot. */
function sign(g: Geo, lod: Lod, s: StationSign, site: Site, /** Free on both sides, as on the beam over a stair. */ open = false): void {
  const h = markHeight(s.mark, s.size), turn = ((s.turn ?? 0) * Math.PI) / 180, y = s.top - h / 2, both = (d: number): void => { for (const k of [0, 1]) { g.push().rotY(k * Math.PI); mark(g, lod, site.page, s.mark, s.size, d); g.pop(); } };
  g.push().move(s.x, 0, s.z ?? 0).rotY(turn);
  if (s.kind === 'pole') { g.layer('metal-paint', { tint: [.28, .29, .31], rough: .6, dirt: .3 }); g.cyl(0, 0, -.1, s.top - h * .5, .055, .05, lod ? 6 : 12); g.push().move(0, y, 0); both(.045); g.pop(); }
  else if (s.kind === 'flag') { g.push().move(0, y, .35 + s.size / 2).rotY(Math.PI / 2); both(.05); g.layer('metal-paint', { tint: [.06, .06, .07], rough: .6 }); for (const v of [-.18, .18]) g.box(s.size / 2, v - .02, -.02, s.size / 2 + .36, v + .02, .02); g.pop(); }
  else if (s.kind === 'cube') { const a = s.size * .56; g.push().move(0, y, 0); g.layer('metal-paint', { tint: [.05, .055, .07], rough: .6 }); g.box(-a, h * .56, -a, a, h * .62, a); g.box(-a, -h * .62, -a, a, -h * .56, a); if (s.z !== undefined) g.cyl(0, 0, -y, -h * .6, .06, .06, lod ? 6 : 10); for (let k = 0; k < 4; k++) { g.push().rotY((k * Math.PI) / 2); g.push().move(0, 0, a - .06); mark(g, lod, site.page, s.mark, s.size, .05); g.pop(); g.pop(); } g.pop(); }
  else if (open) { g.push().move(0, y, 0); both(.085); g.pop(); }
  else { g.push().move(0, y, .5); mark(g, lod, site.page, s.mark, s.size, .06); g.pop(); }
  g.pop();
}

/** Registers every way in of this tile: what it looks like, the light it throws on the pavement, and a lamp where there is one. */
export function stations(site: Site, list: readonly Entrance[]): void {
  for (const e of list) {
    const m = mouth(e), y = site.at(m.x + m.nx * .5, m.z + m.nz * .5)?.y ?? site.at(m.x, m.z)?.y; if (y === undefined || e.kind === 'none') continue; const W = m.wide, tx = (e.b[0] - e.a[0]) / W, tz = (e.b[1] - e.a[1]) / W;
    piece(site, m.x, m.z, y + 4.5, (g, lod) => {
      g.push().wall(e.a[0] - site.ox, y, e.a[1] - site.oz, tx, tz); g.uo = Math.round(Math.abs(e.a[0]) % 7); g.ao = 1;
      if (e.kind === 'stair') { g.push(); if (e.skew) for (let k = 0; k < 3; k++) g.m[6 + k]! -= (g.m[k]! * e.skew) / Math.max(.5, e.deep); stair(g, lod, e, W, site.page); g.pop(); } else if (e.kind === 'front') front(g, lod, e, W, site.page, site.lib); else if (e.kind === 'lift') lift(g, lod, e, W, site.page); else pavilion(g, lod, e, W, site.page, site.lib);
      for (const s of e.signs ?? []) sign(g, lod, s, site, e.kind === 'stair'); g.uo = g.vo = 0; g.ao = 1; g.pop();
    });
    const glow = (x0: number, x1: number, out: number, at: number, h: number, c: readonly [number, number, number]): void => { const P = (x: number): [number, number] => [e.a[0] + tx * x + m.nx * out, e.a[1] + tz * x + m.nz * out], [ax, az] = P(x0), [bx, bz] = P(x1); site.glows.push({ x0: ax, z0: az, x1: bx, z1: bz, nx: m.nx, nz: m.nz, y: y + at, h, c: [...c], open: OPEN, close: SHUT, after: .25 }); };
    if (e.kind === 'stair') glow(0, W, -.2, .4, 1.1, [3.4, 3.2, 2.8]); else if (e.kind !== 'lift') glow(0, W, .45, 1.4, 2.4, [6.5, 6.3, 5.8]);
    for (const b of e.boards ?? []) if (b.lit !== false && (b.on ?? 'front') === 'front') glow(b.x0 ?? 0, b.x1 ?? W, .12, b.y0, b.y1 - b.y0, [.8, .85, 1]);
    if (e.kind === 'box' && e.wall?.kind === 'glass') for (const [x, nx, nz] of [[0, -tx, -tz], [W, tx, tz]] as const) { const ax = e.a[0] + tx * x, az = e.a[1] + tz * x; site.glows.push({ x0: ax, z0: az, x1: ax - m.nx * e.deep, z1: az - m.nz * e.deep, nx, nz, y: y + 1.5, h: 2.4, c: [1.6, 1.55, 1.4], open: OPEN, close: SHUT, after: .25 }); }
  }
}

/** Holes in the pavement for the stairs of this tile, as far as there is pavement: a map that has the road there keeps its road. */
export function wells(site: Pick<Site, 'at' | 'ox' | 'oz'>, list: readonly Entrance[], ...grounds: Geo[]): void {
  const all: Well[] = []; for (const e of list) { if (e.kind !== 'stair') continue; const m = mouth(e); let q: ReturnType<Site['at']> = null; for (const d of [.4, -.4, e.deep * .3, e.deep * .6, e.deep * .95]) q ??= site.at(m.x - m.nx * d, m.z - m.nz * d); if (q && q.mat !== GroundMat.Water) all.push(wellOf(e, q.y)); }
  for (const g of grounds) carve(g, all, site.ox, site.oz);
}

/** Where a stair brings the walls of its well, the garden wall that the map has there ends: it is two metres high by default and would hide the whole stair. */
export function parted(runs: readonly Run[], list: readonly Entrance[]): Run[] {
  const own = list.filter((e) => e.kind === 'stair' || e.kind === 'box'); if (!own.length) return [...runs];
  return runs.flatMap((r) => {
    if (r.kind !== 'wall' || !r.x.some((x, i) => own.some((e) => Math.hypot(x - e.a[0], r.z[i]! - e.a[1]) < 90))) return [r]; const o: Run[] = []; let now: Run | null = null, cut = false; const last = r.x.length - 1, all = r.s[last]! - r.s[0]!, reach = all < 12 ? 3 : 1.5; /* a short one is the parapet of the stair itself and goes as a whole */
    const add = (i: number, t: number): void => { const L = (l: number[]): number => l[i]! + (l[Math.min(last, i + 1)]! - l[i]!) * t; now ??= { ...r, x: [], z: [], lo: [], hi: [], in: [], s: [], ring: false }; for (const k of ['x', 'z', 'lo', 'hi', 'in', 's'] as const) now[k].push(L(r[k])); }, end = (): void => { if (now && now.s.length > 1 && now.s.at(-1)! - now.s[0]! > 7) o.push(now); now = null; };
    for (let i = 0; i < last; i++) { const dx = r.x[i + 1]! - r.x[i]!, dz = r.z[i + 1]! - r.z[i]!, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .25)); for (let k = 0; k < n; k++) { const t = (k + .5) / n; if (onStation(own, r.x[i]! + dx * t, r.z[i]! + dz * t, reach)) { if (now) add(i, k / n); end(); cut = true; } else if (!now || !k) add(i, k / n); } }
    if (now) add(last, 0); end(); return cut ? o : [r];
  });
}

/** The bake's own guess at stairs goes, and what the shop units of a wall would draw where a station door is. Houses of the railway lose the red tiles they never had. */
export function withStations(t: TileData): TileData {
  const list = doorsNear(t), styles = { green: 'station', stone: 'interwar-stone', brick: 'victorian-brick', glass: 'modern-glass', concrete: 'postwar-concrete' } as const, doors = list.filter((e) => e.kind === 'front');
  const buildings = t.buildings.map((b) => {
    const h = STATIONS.houses[b.id], style = b.style === 'station' || h ? styles[h ?? 'brick'] : b.style; let shops = b.shops;
    for (const e of doors) { const m = mouth(e), r = b.rings[0]!, n = r.length / 2; for (const u of shops) { const i = u.edge * 2, j = ((u.edge + 1) % n) * 2, dx = r[j]! - r[i]!, dz = r[j + 1]! - r[i + 1]!, L = Math.hypot(dx, dz) || 1, off = Math.abs(((m.x - r[i]!) * dz - (m.z - r[i + 1]!) * dx) / L), s = ((m.x - r[i]!) * dx + (m.z - r[i + 1]!) * dz) / L; if (off < 1.6 && s + m.wide / 2 > u.from + .4 && s - m.wide / 2 < u.to - .4) { const cut = [{ ...u, to: s - m.wide / 2 - .1 }, { ...u, from: s + m.wide / 2 + .1 }].filter((q) => q.to - q.from > 2); shops = shops.flatMap((q) => (q === u ? cut : [q])); break; } } }
    return style === b.style && shops === b.shops ? b : { ...b, style, shops };
  });
  /* the map's railings round a stair have done their duty: ours stand there now, and none across the mouth */
  const near = entrancesNear(t);
  return { ...t, buildings, props: t.props.filter((p) => p.kind !== 'tube-entrance' && (p.kind === 'railing' ? !strayRail(near, p.x, p.z, p.heading, (p.length ?? 0) / 2) : !onStation(near, p.x, p.z, .1))), trees: t.trees.filter((q) => !onStation(near, q.x, q.z, .3)) };
}
/** Measured fronts that stand behind a monument of a station: their cornices would look out over it. By building, the first edge of each. */
const BEHIND: Record<number, number[]> = { /* Waterloo, east wing of the Victory Arch */ 4245075: [128] };
/** A front measured from photographs keeps its walls. The boards and the canopy over a station's doors come from the station itself, or there would be two of them. */
export function quiet(f: FrontFile | null, list: readonly Entrance[], t: TileData): FrontFile | null {
  if (f?.fronts.some((q) => BEHIND[q.building]?.includes(q.edges[0]!))) f = { ...f, fronts: f.fronts.filter((q) => !BEHIND[q.building]?.includes(q.edges[0]!)) }; const doors = list.filter((e) => e.kind === 'front').map((e) => ({ ...mouth(e), e })); if (!f || !doors.length) return f; /* a building from a card has an outline of its own; fronts count the edges of the map's */ const at = new Map(t.buildings.flatMap((b) => cardOf(b)?.from ?? [b]).map((b) => [b.id, b.rings[0]!]));
  return { ...f, fronts: f.fronts.map((q) => {
    const r = at.get(q.building); if (!r) return q; const n = r.length / 2, spans: { x0: number; x1: number; roof: boolean; named: boolean }[] = []; let run = 0; const L = q.edges.map((e) => Math.hypot(r[((e + 1) % n) * 2]! - r[e * 2]!, r[((e + 1) % n) * 2 + 1]! - r[e * 2 + 1]!)), k = q.length / (L.reduce((p, v) => p + v, 0) || 1);
    q.edges.forEach((e, i) => { const j = ((e + 1) % n) * 2, l = L[i] || 1, dx = (r[j]! - r[e * 2]!) / l, dz = (r[j + 1]! - r[e * 2 + 1]!) / l; for (const m of doors) { const u = (m.x - r[e * 2]!) * dx + (m.z - r[e * 2 + 1]!) * dz, off = Math.abs((m.x - r[e * 2]!) * dz - (m.z - r[e * 2 + 1]!) * dx); if (off < 2.6 && u > -1 && u < l + 1) spans.push({ x0: (run + u - m.wide / 2) * k, x1: (run + u + m.wide / 2) * k, roof: !!m.e.roof, named: !!m.e.boards?.length }); } run += l; });
    if (!spans.length) return q; const hit = (x0: number, x1: number, roof = false): boolean => spans.some((s) => (!roof || s.roof) && x1 > s.x0 - .5 && x0 < s.x1 + .5), named = spans.some((s) => s.named);
    return { ...q, houses: q.houses.map((h) => ({ ...h, things: h.things?.filter((o) => !(o.kind === 'canopy' && hit(o.x - o.w / 2, o.x + o.w / 2, true)) && !(named && o.kind === 'blade' && /underground|station/i.test(o.text ?? ''))),
      ground: { ...h.ground, shops: h.ground.shops.map((s) => { const c = s.awning && hit(s.awning.x0, s.awning.x1, true) ? { ...s, awning: undefined } : s; return s.kind !== 'station' || !named ? c : { ...c, name: '', brand: undefined, unread: true, signs: undefined, fascia: c.fascia && { ...c.fascia, signs: [] } }; }) } })) };
  }) };
}
export { thickOf };
void F;
