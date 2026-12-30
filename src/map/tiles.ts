import { mendLines } from './mends';
import { spelled } from './names';
import { TILE, type Building, type FacadeStyle, type FarData, type Lamp, type MapManifest, type Mark, type MarkKind, type NamePlate, type Prop, type PropKind, type RoofKind, type ShopKind, type TileData, type Tree } from '../contracts';
import { openBlt, type BltHead, type MapSource } from './blt';
import afloat from './afloat.json';
import { split } from './graph';
import { acrossLane, besideRamp, clearGround, clearKerbs, overRoad } from './clear';
import { mendProps, mendTrees } from './mends';

/** Ships, houseboats and pier sheds that the map has as buildings. They float now: `src/view/river` draws them. */
const AFLOAT = new Set<number>(afloat.buildings);
/** What the map has standing in open water: the boards and bags of a floating pub, the hoardings of works that are over, a tree on a bridge pier. */
const dry = (what: string, x: number, z: number): boolean => !afloat.clear.some(({ what: w, box: [x0, z0, x1, z1] }) => x > x0 && x < x1 && z > z0 && z < z1 && w.includes(what));
// The order here is the numbering in the files. Add at the end; `tools/map/bake/tiles.py` has the same lists.
const PROPS: PropKind[] = ['lamp', 'lamp-ornate', 'signal', 'signal-ped', 'belisha', 'bollard', 'phonebox', 'pillarbox', 'bin', 'bench', 'bus-stop', 'bus-shelter', 'cycle-dock', 'cycle-rack', 'cab-shelter', 'cab-rank', 'speed-camera', 'railing', 'sign-post', 'tube-entrance', 'statue', 'fountain', 'scaffold', 'hoarding', 'roadworks', 'skip', 'binbags', 'aboard', 'planter', 'parked-car', 'parked-van', 'kiosk', 'clock', 'flagpole'];
const MARKS: MarkKind[] = ['centre', 'lane', 'edge', 'double-yellow', 'single-yellow', 'double-red', 'single-red', 'stop', 'giveway', 'zebra', 'zigzag', 'box', 'bus-edge', 'cycle', 'arrow', 'text', 'studs', 'parking'];
const ROOFS: RoofKind[] = ['flat', 'gable', 'hip', 'mansard', 'butterfly', 'dome', 'pyramid', 'sawtooth'];
const STYLES: FacadeStyle[] = ['georgian-brick', 'georgian-stucco', 'victorian-brick', 'victorian-stucco', 'mansion-block', 'portland-commercial', 'edwardian-baroque', 'warehouse', 'interwar-stone', 'estate-brick', 'postwar-concrete', 'postwar-office', 'glass-tower', 'modern-glass', 'modern-brick', 'mews', 'pub', 'church', 'station', 'industrial', 'landmark'];
const SHOPS: ShopKind[] = ['shop', 'cafe', 'restaurant', 'pub', 'bar', 'club', 'takeaway', 'supermarket', 'pharmacy', 'bank', 'hotel', 'theatre', 'cinema', 'office', 'station', 'salon', 'bookshop', 'fashion', 'offlicence', 'betting', 'empty'];
const SPECIES: Tree['species'][] = ['plane', 'lime', 'cherry', 'birch', 'oak', 'conifer', 'generic'];
interface TileHead extends BltHead { i: number; j: number; names: string[] }

/** Unpacks one tile. Pure, so it can run in a worker; pass `tileBuffers(tile)` as the transfer list. */
export async function parseTile(file: ArrayBuffer | Uint8Array): Promise<TileData> {
  const f = await openBlt<TileHead>(file), { i, j } = f.head, names = f.head.names.map(spelled), ox = i * TILE, oz = j * TILE;
  /** Tile-relative centimetres to world metres. */
  const world = (name: string): Float32Array => { const v = f.ints(name), o = new Float32Array(v.length); for (let k = 0; k < v.length; k += 3) { o[k] = ox + v[k] / 100; o[k + 1] = v[k + 1] / 100; o[k + 2] = oz + v[k + 2] / 100; } return o; };
  const gx = f.ints('gx'), gy = f.ints('gy'), gz = f.ints('gz'), gn = f.ints('gn'), gm = f.ints('gm'), n = gx.length, position = new Float32Array(3 * n), normal = new Float32Array(3 * n);
  for (let k = 0; k < n; k++) { position[3 * k] = ox + gx[k] / 100; position[3 * k + 1] = gy[k] / 100; position[3 * k + 2] = oz + gz[k] / 100; const a = gn[2 * k] / 127, b = gn[2 * k + 1] / 127; normal[3 * k] = a; normal[3 * k + 1] = Math.sqrt(Math.max(0, 1 - a * a - b * b)) * (gm[k] & 16 ? -1 : 1); normal[3 * k + 2] = b; }
  // A corner is stored as how far back it was last numbered: 0 is the next new one.
  const back = f.ints('gb'), index = new Uint32Array(back.length); for (let k = 0, next = 0; k < back.length; k++) { index[k] = next - back[k]; if (back[k] === 0) next++; }
  const own = (l: Float32Array[]): Float32Array[] => l.map((p) => p.slice());
  const mk = f.ints('markk'), mw = f.floats('markw'), mt = f.ints('markt'), marks: Mark[] = own(split(f.ints('markn'), world('mark'), 3)).map((pts, k) => ({ kind: MARKS[mk[k]], pts: besideRamp(pts, 3), width: mw[k], ...(mt[k] ? { text: names[mt[k]] } : {}) }));

  const rc = f.ints('br'), rn = f.ints('bn'), rp = f.ints('bp'), be = f.ints('be'), bh = f.floats('bh'), bs = f.ints('bs'), bi = f.ints('bi'), bf = f.ints('bf'), id = f.ints('bid'), buildings: Building[] = [];
  for (let b = 0, r = 0, p = 0, e = 0; b < rc.length; b++) {
    const rings: Float32Array[] = []; const outer = rn[r];
    for (let k = 0; k < rc[b]; k++, r++) { const o = new Float32Array(2 * rn[r]); for (let q = 0; q < rn[r]; q++, p += 2) { o[2 * q] = ox + rp[p] / 100; o[2 * q + 1] = oz + rp[p + 1] / 100; } rings.push(o); }
    buildings.push({ id: id[b], rings, edges: Uint8Array.from(be.subarray(e, e + outer)), base: bh[3 * b], ...(bf.length ? { foot: Float32Array.from(bf.subarray(e, e + outer), (v) => bh[3 * b] + v * 0.05) } : {}), eaves: bh[3 * b + 1], ridge: bh[3 * b + 2], roof: ROOFS[bs[3 * b]], levels: bs[3 * b + 1], style: STYLES[bs[3 * b + 2]], seed: bi[2 * b], shops: [], hero: names[bi[2 * b + 1]] }); e += outer;
  }
  const sb = f.ints('sb'), se = f.ints('se'), sx = f.floats('sx'); for (let k = 0; k < sb.length; k++) buildings[sb[k]].shops.push({ edge: se[3 * k], from: sx[2 * k], to: sx[2 * k + 1], kind: SHOPS[se[3 * k + 1]], name: names[se[3 * k + 2]] });

  const pk = f.ints('pk'), pp = world('pp'), pd = f.floats('pd'), pv = f.ints('pv'), pl = f.floats('pl'), pt = f.ints('pt'), props: Prop[] = [];
  for (let k = 0; k < pk.length; k++) { const q: Prop = { kind: PROPS[pk[k]], x: pp[3 * k], y: pp[3 * k + 1], z: pp[3 * k + 2], heading: pd[k], variant: pv[k] }; if (pl[k]) q.length = pl[k]; if (pt[k]) q.text = names[pt[k]]; props.push(q); }
  const tp = world('tp'), ts = f.ints('ts'), trees: Tree[] = []; for (let k = 0; k < tp.length; k += 3) trees.push({ x: tp[k], y: tp[k + 1], z: tp[k + 2], height: ts[k] / 10, radius: ts[k + 1] / 10, species: SPECIES[ts[k + 2]] });
  const lp = world('lp'), ls = f.ints('ls'), lamps: Lamp[] = []; for (let k = 0; k < lp.length; k += 3) lamps.push({ x: lp[k], y: lp[k + 1], z: lp[k + 2], height: ls[k] / 10, kelvin: ls[k + 1] * 100, power: ls[k + 2] / 10 });
  const np = world('np'), nd = f.floats('nd'), nn = f.ints('nn'), plates: NamePlate[] = []; for (let k = 0; k < nd.length; k++) plates.push({ x: np[3 * k], y: np[3 * k + 1], z: np[3 * k + 2], heading: nd[k], name: names[nn[3 * k]], borough: names[nn[3 * k + 1]], postcode: names[nn[3 * k + 2]] });
  const kerbs = clearKerbs(i, j, own(split(f.ints('kerbn'), world('kerb'), 3)));
  return { i, j, ground: clearGround(i, j, { position, index, normal, mat: Uint8Array.from(gm, (m) => m & 15) }), kerbs, marks: mendLines(marks, kerbs), buildings: buildings.filter((b) => !AFLOAT.has(b.id)), props: mendProps(i, j, props.filter((q) => dry(q.kind, q.x, q.z) && !overRoad(q.x, q.y, q.z) && !acrossLane(q.kind, q.x, q.z))), trees: mendTrees(i, j, trees.filter((q) => dry('tree', q.x, q.z))), lamps, plates, ...(f.has('ec') ? { earth: { cells: Int8Array.from(f.ints('ec')), heights: f.floats('eh') } } : {}) };
}

export const loadTile = async (source: MapSource, i: number, j: number): Promise<TileData> => parseTile(await source(`tiles/${i}_${j}.blt`));
export const loadManifest = async (source: MapSource): Promise<MapManifest> => JSON.parse(new TextDecoder().decode(await source('manifest.json'))) as MapManifest;
/** The skyline beyond the tiles. One file, read once. */
export async function loadFar(source: MapSource): Promise<FarData> {
  const f = await openBlt<BltHead & { ground: [number, number, number, number]; step: number; water: number; chunks: [number, number, number, number][] }>(await source('far.blt')), [x0, z0, nx, nz] = f.head.ground, r = f.floats('rv'), river = new Float32Array(r.length * 1.5);
  for (let i = 0, k = 0; i < r.length; i += 2, k += 3) { river[k] = r[i]; river[k + 1] = f.head.water; river[k + 2] = r[i + 1]; }
  return { position: f.floats('v'), index: Uint32Array.from(f.ints('t')), chunks: f.head.chunks.map(([i, j, first, count]) => ({ i, j, first, count })), ground: { x0, z0, nx, nz, step: f.head.step, height: f.floats('h') }, river: { position: river, index: Uint32Array.from(f.ints('rt')) } };
}
/** The buffers a worker can hand over instead of copying. */
export function tileBuffers(t: TileData): ArrayBuffer[] {
  const s = new Set<ArrayBufferLike>([t.ground.position.buffer, t.ground.index.buffer]); if (t.ground.normal) s.add(t.ground.normal.buffer); if (t.ground.mat) s.add(t.ground.mat.buffer);
  for (const k of t.kerbs) s.add(k.buffer); for (const m of t.marks) s.add(m.pts.buffer); for (const b of t.buildings) { s.add(b.edges.buffer); if (b.foot) s.add(b.foot.buffer); for (const r of b.rings) s.add(r.buffer); }
  return [...s] as ArrayBuffer[];
}
