import { EdgeKind, type NamePlate, type Prop, type ShopKind, type TileData, type Tree } from '../../../contracts/tile';
import { Geo, tintByte, transferables, type MeshOut } from '../kit/geo';
import { K, type RGB } from '../kit/mats';
import { hyp, hash } from '../kit/rng';
import { plateLines } from '../signs/style';
import type { LampRec } from '../../core/lights';
import { extrasFor } from '../extras';
import type { Front, FrontFile } from '../../../contracts/front';
import { buildBuilding, type BuildCtx, type RoomLib } from './building';
import { piccadillyShops } from './piccadilly-shops';
import { buildGround, type GroundIndex } from './ground';
import { hung, strips } from './hung';
import { byBuilding } from './houses';
import { plots } from './plots';
import { replacedToo } from './card';
import { bySigns, type Signs } from './signed';
import { Wardrobe, type Worn } from './worn';
import type { SkinFile } from '../../../contracts/skins';
import type { SignFile } from '../../../contracts/signs';
import type { FloorRound, LaidOut } from './laid';
import { standLamps } from './lamps';
import { buildLamps, buildSpill, buildVis, Walls } from './light';
import { letterSize, lines, TextPage, type Glow, type SignJob } from './shop';
import { doorsNear, entrancesNear, entrancesOf, quiet, takenOver, wells, withStations } from '../stations';
import { findRuns, planWalls, underCover, withLamps, type WallPlan } from '../walls';
import { clearWalls, landmarkProps, landmarkTrees, openSites } from '../walls/landmark';

export interface TileBuilt {
  i: number; j: number; /** The whole tile, quarter by quarter; `cuts` says where each one starts. */ far: MeshOut; /** First vertex and first index of each quarter of `far`, and the ends. */ cuts: number[]; ground: MeshOut; decal: MeshOut; lamps: LampRec[]; polar: Uint16Array; spill: Uint8Array; vis: Uint8Array;
  signs: SignJob[]; props: Prop[]; trees: Tree[]; /** x, z, radius, top per building. */ boxes: Float32Array; /** Level-of-detail slot per building. */ slots: Uint16Array; /** Road height every 8 m, 33 x 33. */ heights: Float32Array; ground0: number; /** Walls that wear their photograph, and its pages. */ worn: Worn | null; /** The photographed road, and its pages. */ laid: LaidOut | null; ms: number;
}
/** What a worker remembers about a tile, for near detail and for changes of the hour. */
export interface TileState { /** Walls, bridges and viaducts; their slots follow those of the buildings. */ walls: WallPlan; data: TileData; fronts: ReadonlyMap<number, readonly Front[]>; signs: Signs; skins: Wardrobe; page: TextPage; glows: Glow[]; kerb: Uint8Array; painted: number; slots: Uint16Array; /** Height of the ground, for things that stand on it. */ ground: (x: number, z: number) => number | null; across: NonNullable<BuildCtx['across']> }
/** Level-of-detail slots come in groups of 1024, one group per quarter (128 m) of the 4 x 4 wrapped tiles, so each quarter changes level by itself. The last slot of a group is the quarter, the one before it is for street plates. */
export const slotBase = (i: number, j: number, q: number): number => (((i & 3) + (j & 3) * 4) * 4 + q) * 1024;
/** Cell of 64 m (0 to 15) a point of the tile is in, and the quarter (0 to 3) that cell belongs to. */
const cellOf = (x: number, z: number): number => Math.min(3, Math.max(0, Math.floor(x / 64))) + 4 * Math.min(3, Math.max(0, Math.floor(z / 64)));
export const quarterOf = (cell: number): number => ((cell & 3) >> 1) + 2 * (cell >> 3);
/** Middle, radius and corners of a mesh, worked out here so the main thread never walks a big array. */
export function bounds(p: Float32Array): { ball: [number, number, number, number]; box: [number, number, number, number, number, number] } {
  const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let k = 0; k < p.length; k += 3) for (let c = 0; c < 3; c++) { const v = p[k + c]; if (v < a[c]) a[c] = v; if (v > b[c]) b[c] = v; } if (!p.length) return { ball: [0, 0, 0, 0], box: [0, 0, 0, 0, 0, 0] };
  const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, z = (a[2] + b[2]) / 2; let r = 0; for (let k = 0; k < p.length; k += 3) r = Math.max(r, (p[k] - x) ** 2 + (p[k + 1] - y) ** 2 + (p[k + 2] - z) ** 2); return { ball: [x, y, z, Math.sqrt(r)], box: [a[0], a[1], a[2], b[0], b[1], b[2]] };
}
export const roomLib = (rooms: readonly { kind: string; avg: RGB }[]): RoomLib => { const byKind: Record<string, number[]> = {}; rooms.forEach((r, i) => (byKind[r.kind] ??= []).push(i)); return { byKind, avg: rooms.map((r) => r.avg) }; };

function plate(g: Geo, p: NamePlate, page: TextPage, ox: number, oz: number, slot: number): void {
  const l = plateLines(p.name, p.borough, p.postcode), w = Math.min(1.35, Math.max(.7, l.title.length * .068 + .22)), h = .33, uv = page.put(`plate${p.name}${p.postcode}`, w, h, 170, { text: l.title, sub: `${l.borough}|${l.code}`, font: 0, caps: 'upper', tracking: 0, kind: 'plate' }); if (!uv) return;
  // the plate faces along its heading
  const nx = Math.sin(p.heading), nz = -Math.cos(p.heading); g.push(); g.wall(p.x - ox + nx * .04, p.y + 1.5, p.z - oz + nz * .04, nz, -nx); g.slot(slot); g.raw(K.TEXT, page.layer, 6, 40, [0, 0, 0], tintByte(.8), tintByte(.8), tintByte(.78), 0, 0); g.rectUV(-w / 2, -h / 2, w / 2, h / 2, .014, uv[0], uv[1], uv[2], uv[3]); g.mat('iron-white'); g.box(-w / 2, -h / 2, 0, w / 2, h / 2, .013, 63 & ~32 & ~16); g.pop();
}

/** How far it is to the houses opposite. Only few tiles have anything hanging across a street, so the walls are gathered when the first one asks. */
const opposite = (t: TileData): NonNullable<BuildCtx['across']> => { let w: Walls | null = null; return (x, z, dx, dz, y) => (w ??= new Walls([t])).ray(x, z, dx, dz, y); };

/** The laser sometimes took a roof for the ground. Stand every building on the pavement outside its own street front. */
function level(t: TileData, at: GroundIndex): void {
  for (const b of t.buildings) {
    const r = b.rings[0], m = r.length / 2, h: number[] = []; for (const want of [EdgeKind.Front, EdgeKind.Side]) { if (h.length) break; for (let k = 0; k < m; k++) { if (b.edges[k] !== want) continue; const a = k * 2, c = ((k + 1) % m) * 2, dx = r[c] - r[a], dz = r[c + 1] - r[a + 1], L = hyp(dx, dz) || 1, g = at.at((r[a] + r[c]) / 2 - (dz / L) * .7, (r[a + 1] + r[c + 1]) / 2 + (dx / L) * .7); if (g) h.push(g.y); } }
    if (!h.length) continue; const lo = Math.min(...h); if (Math.abs(b.base - lo) > .6) { b.base = lo; b.eaves = Math.max(b.eaves, lo + 2.8); b.ridge = Math.max(b.ridge, b.eaves); }
  }
}

export function buildTile(t: TileData, around: readonly TileData[], lib: RoomLib, hour: number, now: () => number, seen: FrontFile | null = null, sign: SignFile | null = null, replaced: readonly number[] = [], skin: SkinFile | null = null, floor: FloorRound | null = null): { out: TileBuilt; state: TileState } {
  t = withStations(t); seen = quiet(seen, doorsNear(t), t); replaced = [...replaced, ...takenOver(entrancesOf(t))];
  // Keep the original tile in the neighbourhood for lighting. Some replacement
  // footprints also need paving or a run of generated wall taken away.
  const displaced: TileData['buildings'] = [];
  if (replaced.length) {
    around = openSites(around, replaced);
    const ids = new Set(replaced);
    const buildings: TileData['buildings'] = [];
    for (const b of t.buildings) (ids.has(b.id) || replacedToo(b, ids) ? displaced : buildings).push(b);
    t = { ...t, buildings, props: landmarkProps(t.props, displaced, replaced), trees: landmarkTrees(t.trees, replaced) };
  }
  const t0 = now(), fronts = byBuilding(seen), signs = bySigns(sign), skins = new Wardrobe(skin, (t.i & 3) + (t.j & 3) * 4), ox = t.i * 256, oz = t.j * 256, page = new TextPage((t.i & 3) + (t.j & 3) * 4, letterSize(lines(seen?.fronts))), glows: Glow[] = [], far = new Geo(65536), nb = t.buildings.length, found = findRuns(t.ground), boxes = new Float32Array((nb + 16) * 4).fill(1e9), slots = new Uint16Array(nb + 16), used = [0, 0, 0, 0], cuts: number[] = [];
  const { ground, decal, index, laid } = buildGround(t, ox, oz, found.gone, floor), at = (x: number, z: number): number | null => index.at(x, z)?.y ?? null; level(t, index); const across = opposite(t);
  plots(ground, t, index, ox, oz); wells({ at: (x, z) => index.at(x, z), ox, oz }, entrancesNear(t), ground, decal);
  if (replaced.length) clearWalls(found, replaced);
  const walled = planWalls(t, found, (x, z) => index.at(x, z), lib, page, glows, (id) => fronts.has(id), displaced, site => piccadillyShops(site, displaced, fronts));
  let y0 = 0, yn = 0; t.buildings.forEach((b, n) => {
    const q = quarterOf(cellOf(b.rings[0][0] - ox, b.rings[0][1] - oz)); slots[n] = slotBase(t.i, t.j, q) + Math.min(used[q]++, 1021);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const r = b.rings[0]; for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]); x1 = Math.max(x1, r[k]); z0 = Math.min(z0, r[k + 1]); z1 = Math.max(z1, r[k + 1]); } boxes.set([(x0 + x1) / 2, (z0 + z1) / 2, hyp(x1 - x0, z1 - z0) / 2, b.ridge], n * 4); y0 += b.base; yn++;
  });
  walled.chunks.forEach((c, k) => { const q = quarterOf(c.cell); slots[nb + k] = slotBase(t.i, t.j, q) + Math.min(used[q]++, 1020); boxes.set([c.x, c.z, c.r, c.top], (nb + k) * 4); });
  for (let q = 0; q < 4; q++) { cuts.push(far.nv, far.ni); walled.chunks.forEach((c, k) => { if ((slots[nb + k] >> 10 & 3) === q) c.draw(far.slot(slots[nb + k]), 2); }); t.buildings.forEach((b, n) => { if (!b.hero && !walled.arches.has(n) && (slots[n] >> 10 & 3) === q) buildBuilding(far, 2, b, { ox, oz, page, glows, lib, slot: slots[n], fronts, signs, skins, across }); }); } cuts.push(far.nv, far.ni); // shop names and shop light come from here
  for (const b of t.buildings) if (!b.hero) strips(b).forEach((l, k) => { if (k % 3 === 0) walled.lamps.push({ x: l.x, y: b.base - .3, z: l.z, height: 4.5, kelvin: 3900, power: .9 }); });
  const walls = new Walls(around), lit = withLamps(standLamps(t, around, walls, index), walled), { lamps, polar } = buildLamps(lit.lamps, walls, at), spill = buildSpill(t.i, t.j, glows, t.kerbs, hour), kerb = new Uint8Array(512 * 512); for (let k = 0; k < kerb.length; k++) kerb[k] = spill[k * 4 + 3];
  const props = [...lit.rest, ...lit.posts, ...extrasFor(t.i, t.j, at, replaced)];
  const heights = new Float32Array(33 * 33).fill(NaN), mean = yn ? y0 / yn : t.ground.position[1] ?? 0; for (let b = 0; b < 33; b++) for (let a = 0; a < 33; a++) { const h = index.at(ox + Math.min(255.9, a * 8 + .01), oz + Math.min(255.9, b * 8 + .01)); if (h) heights[b * 33 + a] = h.y; }
  for (let pass = 0; pass < 40 && heights.some(Number.isNaN); pass++) { const c = heights.slice(); for (let b = 0; b < 33; b++) for (let a = 0; a < 33; a++) if (Number.isNaN(c[b * 33 + a])) { let s = 0, n = 0; for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = a + da, q = b + db; if (p >= 0 && q >= 0 && p < 33 && q < 33 && !Number.isNaN(c[q * 33 + p])) { s += c[q * 33 + p]; n++; } } if (n) heights[b * 33 + a] = s / n; } } for (let k = 0; k < heights.length; k++) if (Number.isNaN(heights[k])) heights[k] = mean;
  const out: TileBuilt = { i: t.i, j: t.j, far: far.out(), cuts, ground: ground.out(), decal: decal.out(), lamps, polar, spill, vis: underCover(buildVis(t.i, t.j, around), t, found, t.buildings.filter((b) => hung(b) && !b.hero).map((b) => ({ ring: b.rings[0]!, base: b.base, lit: strips(b).length > 0 })), at), signs: page.jobs.slice(), props, trees: t.trees, boxes, slots, heights, ground0: mean, worn: skins.worn, laid, ms: now() - t0 };
  return { out, state: { walls: walled, data: t, fronts, signs, skins, page, glows, kerb, painted: page.jobs.length, slots, ground: at, across } };
}
/** Signs that a later level of detail has added since the last ones were handed out. */
const fresh = (s: TileState): SignJob[] => { const o = s.page.jobs.slice(s.painted); s.painted = s.page.jobs.length; return o; };
/** Middle detail of one quarter in four cells of 64 m, so that most of it can be skipped when it is out of view. */
export function buildMid(s: TileState, q: number, lib: RoomLib): { cells: MeshOut[]; signs: SignJob[] } {
  const t = s.data, ox = t.i * 256, oz = t.j * 256, g = Array.from({ length: 4 }, () => new Geo(8192)), inner = (c: number): Geo => g[(c & 1) + 2 * ((c >> 2) & 1)];
  s.walls.chunks.forEach((c, k) => { if (quarterOf(c.cell) === q) c.draw(inner(c.cell).slot(s.slots[t.buildings.length + k]), 1); });
  t.buildings.forEach((b, n) => { if (!b.hero && !s.walls.arches.has(n) && (s.slots[n] >> 10 & 3) === q) buildBuilding(inner(cellOf(b.rings[0][0] - ox, b.rings[0][1] - oz)), 1, b, { ox, oz, page: s.page, glows: [], lib, slot: s.slots[n], fronts: s.fronts, signs: s.signs, skins: s.skins, across: s.across }); });
  for (const p of t.plates) { const c = cellOf(p.x - ox, p.z - oz); if (quarterOf(c) === q) plate(inner(c), p, s.page, ox, oz, slotBase(t.i, t.j, q) + 1022); } return { cells: g.map((m) => m.out()), signs: fresh(s) };
}
export interface NearBuilt { i: number; j: number; n: number; mesh: MeshOut; signs: SignJob[] }
export function buildNear(s: TileState, n: number, lib: RoomLib): NearBuilt {
  const t = s.data, b = t.buildings[n], g = new Geo(16384); if (!b) s.walls.chunks[n - t.buildings.length]?.draw(g.slot(s.slots[n]), 0); else if (!s.walls.arches.has(n)) buildBuilding(g, 0, b, { ox: t.i * 256, oz: t.j * 256, page: s.page, glows: [], lib, slot: s.slots[n], ground: s.ground, fronts: s.fronts, signs: s.signs, skins: s.skins, across: s.across }); return { i: t.i, j: t.j, n, mesh: g.out(), signs: fresh(s) };
}
export const respill = (s: TileState, hour: number): Uint8Array => buildSpill(s.data.i, s.data.j, s.glows, s.data.kerbs, hour, s.kerb);
export const tileTransfer = (o: TileBuilt): ArrayBuffer[] => [...transferables(o.far), o.heights.buffer as ArrayBuffer, ...transferables(o.ground), ...transferables(o.decal), o.polar.buffer as ArrayBuffer, o.spill.buffer as ArrayBuffer, o.vis.buffer as ArrayBuffer, o.boxes.buffer as ArrayBuffer];
export type { ShopKind };
