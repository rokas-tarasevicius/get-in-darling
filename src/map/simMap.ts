import { Surface, type GroundHit, type Place, type SimMap } from '../contracts';
import { openBlt, readBlt, Unpacked, type Numbers, type MapSource } from './blt';
import { Graph, measureGraph, readBuses, readCrossings, type GraphMade } from './graph';
import { Ground, measureGround } from './ground';
import type { CoreHead } from './head';
import { gunzipNow } from './inflate';
import { CORE, LONG, Pieces, pieceName, type PieceMade } from './pieces';
import { Solids, measureSolids } from './solids';
import { loosen, SCALES } from './tight';
import plinths from './plinths.json';
import { readWalks } from './walks';

const ROADLIKE = new Set([Surface.Road, Surface.BusLane, Surface.CycleLane, Surface.Crossing, Surface.Setts]);

/** The core, unpacked and measured: plain numbers. This is most of the work of opening it, and a worker can do it (`src/app/map-worker.ts`). */
export interface MapMade { head: CoreHead; all: Record<string, Int32Array | Float32Array>; graph: GraphMade }
export async function measureMap(file: ArrayBuffer | Uint8Array): Promise<MapMade> {
  const f = await openBlt<CoreHead>(file), ints: Record<string, Int32Array> = {}; for (const name of Object.keys(f.head.arrays)) ints[name] = f.ints(name); const routes = loosen(ints, f.head.routes), all: MapMade['all'] = ints;
  for (const [name, scale] of Object.entries(SCALES)) { const v = ints[name]; if (!v) continue; const out = new Float32Array(v.length); for (let i = 0; i < v.length; i++) out[i] = v[i] * scale; all[name] = out; }
  return { head: { ...f.head, routes }, all, graph: measureGraph(all) };
}
/** One square, from its file. */
export const measurePiece = async (file: ArrayBuffer | Uint8Array, k: number, head: PieceHead): Promise<PieceMade> => measure(await openBlt(file), k, head);
/** The same at once, for somebody who cannot wait. */
export const measureNow = (file: Uint8Array, k: number, head: PieceHead): PieceMade => measure(readBlt(file[0] === 0x1f ? gunzipNow(file) : file), k, head);
export type PieceHead = Pick<CoreHead, 'pieces' | 'counts' | 'terrain' | 'cells'>;
export const measure = (f: Numbers, k: number, h: PieceHead): PieceMade => ({ ground: measureGround(f, k, h.pieces, h), solids: measureSolids(f, k, h.pieces, h.counts) });
/** Everything in it that can be handed over instead of copied. */
export const mapBuffers = (m: MapMade | PieceMade): ArrayBuffer[] => [...new Set(Object.values(m).flatMap((o) => Object.values(o as object).flatMap((v) => (ArrayBuffer.isView(v) ? [v.buffer as ArrayBuffer] : []))))];

/** The whole map at once, for Node, for tests and for the workshop pages. The game has the squares come one by one (`src/app/map.ts`). */
export async function loadSimMap(source: MapSource): Promise<SimMap> {
  const m = await measureMap(await source(CORE)), pieces = new Pieces(m.head.pieces); await Promise.all(Array.from({ length: pieces.count }, async (_, k) => pieces.put(k, await measurePiece(await source(pieceName(k, m.head.pieces)), k, m.head)))); return openMap(m, pieces);
}
export function openMap(m: MapMade, pieces: Pieces): SimMap {
  const h = m.head, f = new Unpacked(h, m.all), ground = new Ground(h, pieces), high = (x: number, z: number): number => ground.terrain(x, z), graph = new Graph(f, high, m.graph, pieces), solids = new Solids(h.counts, pieces, high), [minX, maxX, minZ, maxZ] = h.bounds;
  const places: Place[] = h.places.map(({ stop: [x, y, z, heading, edge, t], ...p }) => ({ ...p, stop: { x, y, z, heading, edge, t } })), byId = new Map(places.map((p) => [p.id, p])); let parked: SimMap['parked'];
  const walks = readWalks(f, graph, high); pieces.long = graph.edges.filter((e) => e.length > LONG).map((e) => e.line);
  return {
    bounds: { minX, maxX, minZ, maxZ }, playable: h.playable.map(([x, z]) => ({ x, z })), graph, places,
    place: (id) => { const p = byId.get(id); if (!p) throw new Error(`No place called ${id}`); return p; },
    terrain: high, surface: (x, z) => ground.surface(x, z),
    ground: (x, z, hintY, out: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.None, edge: -1 }) => { ground.at(x, z, hintY, out); out.edge = ROADLIKE.has(out.surface) ? graph.edgeUnder(x, z, out.y) : -1; return out; },
    solidsNear: (x, z, r) => solids.near(x, z, r), speedCameras: h.cameras.map(([x, z, heading, limitMph]) => ({ x, z, heading, limitMph })), crossings: readCrossings(f), ...readBuses(f), get parked() { return (parked ??= solids.parked); }, walks, plinths, arrived: pieces,
  };
}
