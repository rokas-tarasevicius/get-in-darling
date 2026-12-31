import { Surface, type GroundHit, type Place, type SimMap } from '../contracts';
import { openBlt, Unpacked, type MapSource } from './blt';
import { Graph, readBuses, readCrossings } from './graph';
import { Ground, type GroundMade } from './ground';
import type { SimHead } from './head';
import { Solids, type SolidsMade } from './solids';
import plinths from './plinths.json';
import { readWalks } from './walks';

const ROADLIKE = new Set([Surface.Road, Surface.BusLane, Surface.CycleLane, Surface.Crossing, Surface.Setts]);

/** The map, unpacked and measured: plain numbers. This is two thirds of the work of opening it, and a worker can do it (`src/app/map-worker.ts`). */
export interface MapMade { head: SimHead; all: Record<string, Int32Array | Float32Array>; ground: GroundMade; solids: SolidsMade }
/** What only the ground is made from. */
const EARTH = new Set(['terrain', 'fine', 'surf', 'surfn', 'surfk', 'cells', 'deckv', 'decki', 'decks']);
export async function measureMap(file: ArrayBuffer | Uint8Array): Promise<MapMade> {
  const f = await openBlt<SimHead>(file), all: MapMade['all'] = {}; for (const [name, [, , , , scale]] of Object.entries(f.head.arrays)) if (!EARTH.has(name)) all[name] = scale ? f.floats(name) : f.ints(name);
  const ground = new Ground(f), hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.None, edge: -1 }, solids = new Solids(new Unpacked(f.head, all), (x, z) => ground.terrain(x, z), (x, z, y) => { ground.at(x, z, y, hit); return hit.surface !== Surface.None && hit.surface !== Surface.Water && Math.abs(hit.y - y) < 1.35; });
  return { head: f.head, all, ground: ground.made, solids: solids.measured };
}
/** Everything in it that can be handed over instead of copied. */
export const mapBuffers = (m: MapMade): ArrayBuffer[] => [...new Set([m.all, m.ground, m.solids].flatMap((o) => Object.values(o).flatMap((v) => (ArrayBuffer.isView(v) ? [v.buffer as ArrayBuffer] : []))))];

/** Loads `sim.blt`. Works the same in a browser, a worker and Node: only `source` differs. */
export const loadSimMap = async (source: MapSource): Promise<SimMap> => openMap(await measureMap(await source('sim.blt')));
export function openMap(m: MapMade): SimMap {
  const h = m.head, f = new Unpacked(h, m.all), ground = new Ground(f, m.ground), graph = new Graph(f, (x, z) => ground.terrain(x, z)), solids = new Solids(f, (x, z) => ground.terrain(x, z), undefined, m.solids), [minX, maxX, minZ, maxZ] = h.bounds;
  const places: Place[] = h.places.map(({ stop: [x, y, z, heading, edge, t], ...p }) => ({ ...p, stop: { x, y, z, heading, edge, t } })), byId = new Map(places.map((p) => [p.id, p]));
  return {
    bounds: { minX, maxX, minZ, maxZ }, playable: h.playable.map(([x, z]) => ({ x, z })), graph, places,
    place: (id) => { const p = byId.get(id); if (!p) throw new Error(`No place called ${id}`); return p; },
    terrain: (x, z) => ground.terrain(x, z), surface: (x, z) => ground.surface(x, z),
    ground: (x, z, hintY, out: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.None, edge: -1 }) => { ground.at(x, z, hintY, out); out.edge = ROADLIKE.has(out.surface) ? graph.edgeUnder(x, z, out.y) : -1; return out; },
    solidsNear: (x, z, r) => solids.near(x, z, r), speedCameras: h.cameras.map(([x, z, heading, limitMph]) => ({ x, z, heading, limitMph })), crossings: readCrossings(f), ...readBuses(f), parked: solids.parked, walks: readWalks(f, graph, (x, z) => ground.terrain(x, z)), plinths,
  };
}
