import { Surface, type GroundHit, type Place, type SimMap } from '../contracts';
import { openBlt, type MapSource } from './blt';
import { Graph, readBuses, readCrossings } from './graph';
import { Ground } from './ground';
import type { SimHead } from './head';
import { Solids } from './solids';
import plinths from './plinths.json';
import { readWalks } from './walks';

const ROADLIKE = new Set([Surface.Road, Surface.BusLane, Surface.CycleLane, Surface.Crossing, Surface.Setts]);

/** Loads `sim.blt`. Works the same in a browser, a worker and Node: only `source` differs. */
export async function loadSimMap(source: MapSource): Promise<SimMap> {
  const f = await openBlt<SimHead>(await source('sim.blt')), h = f.head, ground = new Ground(f), graph = new Graph(f, (x, z) => ground.terrain(x, z)), hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.None, edge: -1 }, solids = new Solids(f, (x, z) => ground.terrain(x, z), (x, z, y) => { ground.at(x, z, y, hit); return hit.surface !== Surface.None && hit.surface !== Surface.Water && Math.abs(hit.y - y) < 1.35; }), [minX, maxX, minZ, maxZ] = h.bounds;
  const places: Place[] = h.places.map(({ stop: [x, y, z, heading, edge, t], ...p }) => ({ ...p, stop: { x, y, z, heading, edge, t } })), byId = new Map(places.map((p) => [p.id, p]));
  return {
    bounds: { minX, maxX, minZ, maxZ }, playable: h.playable.map(([x, z]) => ({ x, z })), graph, places,
    place: (id) => { const p = byId.get(id); if (!p) throw new Error(`No place called ${id}`); return p; },
    terrain: (x, z) => ground.terrain(x, z), surface: (x, z) => ground.surface(x, z),
    ground: (x, z, hintY, out: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.None, edge: -1 }) => { ground.at(x, z, hintY, out); out.edge = ROADLIKE.has(out.surface) ? graph.edgeUnder(x, z, out.y) : -1; return out; },
    solidsNear: (x, z, r) => solids.near(x, z, r), speedCameras: h.cameras.map(([x, z, heading, limitMph]) => ({ x, z, heading, limitMph })), crossings: readCrossings(f), ...readBuses(f), parked: solids.parked, walks: readWalks(f, graph, (x, z) => ground.terrain(x, z)), plinths,
  };
}
