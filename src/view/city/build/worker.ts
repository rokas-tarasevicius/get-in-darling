import '../../../contracts/hypot';
import type { FrontFile } from '../../../contracts/front';
import { underArches } from '../setpieces/arches';
import type { TileData } from '../../../contracts/tile';
import { Geo, transferables, type MeshOut } from '../kit/geo';
import { setPrint, type PrintIndex } from '../kit/print';
import type { PropLib } from '../kit/prop';
import { PROPS } from '../props/index';
import { parseTile } from '../../../map/tiles';
import { byBuilding } from './houses';
import { applyCards } from './card';
import type { CardFile, CardIndex } from '../../../contracts/card';
import { bounds, buildMid, buildNear, buildTile, respill, roomLib, type NearBuilt, type TileBuilt, type TileState } from './tile';
import { buildPlain, type RoomLib } from './building';
import { setPage, type SignJob } from './shop';
import { stuffIn, stuffOf } from './stuff';
import { rightful } from '../../../contracts/sites';
import { SLUG } from '../../../contracts/name';
import type { Marks } from '../../../contracts/kept';
import { workerPantry, type Pantry } from '../../core/pantry';
import type { SignFile } from '../../../contracts/signs';
import type { SkinFile, SkinIndex } from '../../../contracts/skins';
import { forget, setBook, type Book } from '../signs/book';
import { FLOOR_TRUST, type FloorFile, type FloorIndex } from '../../../contracts/floor';
import { joined, type FloorRound, type FloorSeen } from './laid';

export type Ask =
  | { id: number; do: 'init'; /** For the files that stay here between visits. */ kept?: Marks | null; rooms: { kind: string; avg: [number, number, number] }[]; print: PrintIndex; /** Folder of the measured fronts, or '' for none. */ fronts: string; /** Folder of the sign files. */ signs: string; /** Folder of the photographs that walls wear, or '' where there is no room for them. */ skins: string; /** The same for the photographs of the road. */ floor: string; /** Height of a page of lettering. */ page: number }
  | { id: number; do: 'tile'; replaced?: number[]; i: number; j: number; hour: number } | { id: number; do: 'mid'; i: number; j: number; q: number }
  | { id: number; do: 'near'; i: number; j: number; n: number } | { id: number; do: 'spill'; i: number; j: number; hour: number } | { id: number; do: 'drop'; i: number; j: number } | { id: number; do: 'forget'; i: number; j: number }
  | { id: number; do: 'plain'; i: number; j: number; /** Buildings that something else stands for (`distance.ts`). */ without?: number[]; /** There is a small file for this. */ slim?: boolean } | { id: number; do: 'prop'; kind: string; variant: number };
/** The worker needs a tile, and what it gets: the file, the tile itself, or neither where there is none. */
export interface Need { need: number; i: number; j: number; slim?: boolean }
export interface Have { have: number; file?: ArrayBuffer; tile?: TileData }
/** A mesh ready for the GPU, with the sphere and the box round it. */
export type Sent = MeshOut & ReturnType<typeof bounds>;
/** `far`: one mesh per quarter. */
export type TileSent = Omit<TileBuilt, 'far' | 'cuts' | 'ground' | 'decal'> & { far: Sent[]; ground: Sent; decal: Sent; /** Which pictures lie where on the ground (`stuff.ts`). */ stuff: Uint32Array<ArrayBuffer> };
export interface MidSent { cells: Sent[]; signs: SignJob[] }
export type NearSent = Omit<NearBuilt, 'mesh'> & { mesh: Sent; stuff: Uint32Array<ArrayBuffer> };
export type PropBuilt = { lods: Sent[]; /** The pictures it shows. */ stuff: number[] };
export type Answer = { id: number; ok: TileSent | NearSent | MidSent | Uint8Array | PropBuilt | { mesh: Sent; ground: number } | null; error?: string };
const send = (m: MeshOut): Sent => ({ ...m, ...bounds(m.position) });
/** Cut one quarter out of the far mesh of a tile. */
function quarter(m: MeshOut, c: number[], q: number): Sent {
  const a = c[q * 2], b = c[q * 2 + 2], index = m.index.slice(c[q * 2 + 1], c[q * 2 + 3]); for (let k = 0; k < index.length; k++) index[k] -= a;
  return send({ position: m.position.slice(a * 3, b * 3), normal: m.normal.slice(a * 4, b * 4), uv: m.uv.slice(a * 2, b * 2), color: m.color.slice(a * 4, b * 4), aMat: m.aMat.slice(a * 4, b * 4), aExt: m.aExt.slice(a * 4, b * 4), aSlot: m.aSlot.slice(a * 2, b * 2), ...(m.aSkin?.subarray(a * 2, b * 2).some((v) => v > 0) ? { aSkin: m.aSkin.slice(a * 2, b * 2) } : {}), index });
}

const port = self as unknown as { onmessage: ((e: MessageEvent<Ask | Have>) => void) | null; postMessage(m: Answer | Need, move?: Transferable[]): void };
let lib: RoomLib = { byKind: {}, avg: [] }, asked = 0; const orders = new Map<number, (h: Have) => void>(), fetchTile = async (i: number, j: number, slim = false): Promise<TileData | null> => { const h = await new Promise<Have>((got) => { const need = ++asked; orders.set(need, got); port.postMessage({ need, i, j, slim }); }); return h.tile ?? (h.file ? parseTile(h.file) : null); };
const cache = new Map<string, Promise<TileData | null>>(), states = new Map<string, TileState>(), /** Which building of a tile still counts: one that was let go while it went up must not be remembered, for nobody would ever let go of it again. */ turns = new Map<string, number>(), lib2: PropLib = PROPS; let turn = 0;
/** Tiles each worker keeps unpacked, and what was measured in them: those it is at, with the eight round each. Five workers keep five lots of them, so every one more is five more. */
const KEEP = 36;
/** A tile as it really stands: the map's, put right, with the true buildings of its cards. The small files of the skyline go the same way. */
const trueTile = async (i: number, j: number, slim = false): Promise<TileData | null> => { const card = take<CardFile>(cards, i, j), t = underArches(await fetchTile(i, j, slim)); return t && { ...applyCards(t, await card), ...(slim ? {} : { plots: t.buildings }) }; };
const tile = (i: number, j: number): Promise<TileData | null> => { const k = `${i}_${j}`; let p = cache.get(k); if (!p) { p = trueTile(i, j).catch(() => null); cache.set(k, p); if (cache.size > KEEP) for (const old of cache.keys()) { if (cache.size <= KEEP) break; if (old !== k && !states.has(old)) cache.delete(old); } } else { cache.delete(k); cache.set(k, p); /* the ones in use are the last to go */ } return p; };

/** What stayed in the browser since the last visit. */ let pantry: Pantry | null = null; const ask = (url: string, init?: RequestInit): Promise<Response> => (pantry ? pantry.fetch(url, init) : fetch(url, init));
/** Measured fronts, one small file beside each tile that has any. A street waits a moment for them and no longer: without them it is drawn from its style. `spare`: photographs over what is drawn anyway; once they have been late (their site may be down) nobody waits as long for the next ones. */
type Shelf = { folder: string; index: Promise<ReadonlySet<string>>; files: Map<string, Promise<unknown>>; spare: boolean; late: boolean }; const shelf = (spare = false): Shelf => ({ folder: '', index: Promise.resolve(new Set<string>()), files: new Map(), spare, late: false }), json = async <T>(f: string, ms = 0): Promise<T | null> => { const r = await ask(rightful(f), ms ? { signal: AbortSignal.timeout(ms) } : {}); return r.ok ? ((await r.json()) as T) : null; };
/**
 * A list from a site that may be down. Where a browser has six lines to an address (Safari, or anybody behind a proxy that speaks HTTP/1.1), questions that are never answered
 * hold them all, and the whole game waits. So each one is hung up after a while and asked again later: a slow line gets its photographs all the same.
 */
const patient = async <T>(f: string): Promise<T | null> => { for (let n = 1; ; n++) try { return await json<T>(f, 6000); } catch (e) { if (n === 12) throw e; await new Promise((go) => setTimeout(go, 30000)); } };
const take = <T>(s: Shelf, i: number, j: number): Promise<T | null> => { const k = `${i}_${j}`; let p = s.files.get(k) as Promise<T | null> | undefined; if (!p) { let over = false; p = Promise.race([s.index.then((has) => (has.has(k) ? json<T>(`${s.folder}${k}.json`, s.spare ? 15000 : 0) : null)).catch(() => null).then((f) => { over = true; s.late = false; return f; }), new Promise<null>((f) => setTimeout(() => { if (!over) s.late = s.spare; f(null); }, s.late ? 1200 : 5000))]); s.files.set(k, p); if (s.files.size > KEEP) s.files.delete(s.files.keys().next().value!); } return p; };
declare const __PLAIN__: boolean | undefined; /** Published with what the skyline needs of the measured fronts in files of its own (`tools/map/plain.ts`): `PLAIN=1`. */ const SLIM = typeof __PLAIN__ !== 'undefined' && __PLAIN__;
/** What the photographs show, and what every shop is called. */ const cards = shelf(), distant = shelf(), real = shelf(), named = shelf(), photos = shelf(true), seen = (i: number, j: number): Promise<FrontFile | null> => take<FrontFile>(real, i, j), signs = (i: number, j: number): Promise<SignFile | null> => take<SignFile>(named, i, j), skins = (i: number, j: number): Promise<SkinFile | null> => take<SkinFile>(photos, i, j);
/** The photographed road of a tile, with its picture of trust unpacked. Like everything else that is measured it has five seconds, then the road is drawn. */
const roads = shelf(true), unpacked = new Map<string, Promise<FloorSeen | null>>(), unpack = async (i: number, j: number): Promise<FloorSeen | null> => {
  const file = await take<FloorFile>(roads, i, j); if (!file || typeof OffscreenCanvas === 'undefined') return null; const read = async (): Promise<FloorSeen | null> => {
    const r = await ask(rightful(roads.folder + file.trust), { signal: AbortSignal.timeout(15000) }); if (!r.ok) return null; const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); if (b.width !== FLOOR_TRUST || b.height !== FLOOR_TRUST) return null;
    const c = new OffscreenCanvas(FLOOR_TRUST, FLOOR_TRUST).getContext('2d', { willReadFrequently: true }); if (!c) return null; c.drawImage(b, 0, 0); b.close(); const d = c.getImageData(0, 0, FLOOR_TRUST, FLOOR_TRUST).data, trust = new Uint8Array(FLOOR_TRUST * FLOOR_TRUST); for (let k = 0; k < trust.length; k++) trust[k] = d[k * 4]!; return { file, trust };
  }; return Promise.race([read().catch(() => null), new Promise<null>((f) => setTimeout(() => f(null), 5000))]);
}, floor = (i: number, j: number): Promise<FloorSeen | null> => { const k = `${i}_${j}`; let p = unpacked.get(k); if (!p) { p = unpack(i, j).catch(() => null); unpacked.set(k, p); if (unpacked.size > KEEP) unpacked.delete(unpacked.keys().next().value!); } return p; };
const floorRound = async (i: number, j: number): Promise<FloorRound | null> => { const all = await Promise.all([-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => floor(i + a, j + b)))); return all.some(Boolean) ? joined({ own: all[4]!, trust: all.map((f) => f?.trust ?? null), gone: all.flatMap((f) => f?.file.gone ?? []) }) : null; };

async function run(q: Ask): Promise<{ ok: Answer['ok']; move: ArrayBuffer[] }> {
  switch (q.do) {
    case 'init': pantry = workerPantry(SLUG, q.kept); lib = roomLib(q.rooms); setPrint(q.print); setPage(q.page); real.folder = q.fronts; named.folder = q.signs; photos.folder = q.skins; roads.folder = q.floor; if (q.floor) roads.index = patient<FloorIndex>(`${q.floor}index.json`).then((f) => new Set(f?.tiles ?? []), () => new Set<string>()); if (q.skins) photos.index = patient<SkinIndex>(`${q.skins}index.json`).then((f) => new Set(f?.tiles ?? []), () => new Set<string>()); if (q.fronts) { cards.folder = q.fronts.replace(/fronts\/$/, 'cards/'); cards.index = json<CardIndex>(`${cards.folder}index.json`).then((f) => new Set(f?.tiles ?? []), () => new Set<string>()); } if (q.fronts) real.index = json<{ tiles: string[] }>(`${q.fronts}index.json`).then((f) => new Set(f?.tiles ?? []), () => new Set<string>()); distant.folder = q.fronts.replace(/fronts\/$/, 'plain/'); distant.index = real.index; if (q.signs) named.index = json<Book>(`${q.signs}book.json`).then((b) => { setBook(b); return new Set(b?.tiles ?? []); }, () => new Set<string>()); return { ok: null, move: [] };
    case 'tile': { const name = `${q.i}_${q.j}`, mine = ++turn; turns.set(name, mine); const front = seen(q.i, q.j), sign = signs(q.i, q.j), skin = skins(q.i, q.j), road = floorRound(q.i, q.j), t = await tile(q.i, q.j); if (!t || turns.get(name) !== mine) return { ok: null, move: [] }; const around = (await Promise.all([-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => tile(q.i + a, q.j + b))))).filter((x): x is TileData => !!x); // Leave the original walls in the neighbourhood for street lamps and sky visibility.
      const signed = await sign, [measured, worn] = forget(t.fronts ?? await front, await skin), { out, state } = buildTile(t, around, lib, q.hour, () => performance.now(), measured, signed, q.replaced, worn, await road); if (turns.get(name) === mine) states.set(name, state);
      const { far, cuts, ...rest } = out, ok: TileSent = { ...rest, stuff: stuffOf([out.ground, out.decal], true), ground: send(out.ground), decal: send(out.decal), far: [0, 1, 2, 3].map((k) => quarter(far, cuts, k)) };
      return { ok, move: [...[ok.ground, ok.decal, ...ok.far].flatMap(transferables), ...[ok.heights, ok.stuff, ok.polar, ok.spill, ok.vis, ok.boxes, ...(ok.laid ? [ok.laid.map] : [])].map((a) => a.buffer as ArrayBuffer)] }; } // `slots` is copied, not moved: the worker still needs its own
    case 'mid': { const s = states.get(`${q.i}_${q.j}`); if (!s) return { ok: null, move: [] }; const o = buildMid(s, q.q, lib), ok: MidSent = { cells: o.cells.map(send), signs: o.signs }; return { ok, move: ok.cells.flatMap(transferables) }; }
    case 'near': { const s = states.get(`${q.i}_${q.j}`); if (!s || q.n >= s.slots.length) return { ok: null, move: [] }; const o = buildNear(s, q.n, lib), ok: NearSent = { ...o, stuff: stuffOf([o.mesh]), mesh: send(o.mesh) }; return { ok, move: [...transferables(ok.mesh), ok.stuff.buffer] }; }
    case 'spill': { const s = states.get(`${q.i}_${q.j}`); if (!s) return { ok: null, move: [] }; const o = respill(s, q.hour); return { ok: o, move: [o.buffer as ArrayBuffer] }; }
    case 'plain': { const front = SLIM ? take<FrontFile>(distant, q.i, q.j) : seen(q.i, q.j), t = (q.slim ? await trueTile(q.i, q.j, true).catch(() => null) : null) ?? await tile(q.i, q.j); if (!t) return { ok: null, move: [] }; const gone = new Set(q.without), { ground, ...m } = buildPlain(gone.size ? { ...t, buildings: t.buildings.filter((b) => !gone.has(b.id)) } : t, byBuilding(await front)), mesh = send(m); return { ok: { mesh, ground }, move: transferables(mesh) }; }
    case 'forget': cache.delete(`${q.i}_${q.j}`); states.delete(`${q.i}_${q.j}`); return { ok: null, move: [] };
    case 'drop': states.delete(`${q.i}_${q.j}`); turns.delete(`${q.i}_${q.j}`); return { ok: null, move: [] };
    case 'prop': { const d = lib2[q.kind]; if (!d) return { ok: null, move: [] }; const lods = ([0, 1, 2] as const).map((l) => { const g = new Geo(4096); d.build(g, l, q.variant); return send(g.out()); }); return { ok: { lods, stuff: stuffIn(lods[0]!) }, move: lods.flatMap(transferables) }; }
  }
}
port.onmessage = ({ data: q }) => {
  if ('have' in q) { const got = orders.get(q.have); orders.delete(q.have); got?.(q); return; }
  run(q).then(({ ok, move }) => port.postMessage({ id: q.id, ok }, move), (err: unknown) => port.postMessage({ id: q.id, ok: null, error: String((err as Error)?.stack ?? err) }));
};
