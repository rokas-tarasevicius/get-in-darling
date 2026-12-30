import { KERB, Surface, headingOf, type Lane, type RoadEdge, type RoadGraph, type SimMap, type Solid, type SolidKind } from '../../src/contracts';

export interface AirfieldOptions {
  surface?: Surface; /** Height at a point. */ height?: (x: number, z: number) => number;
  /** Solids as [kind, ring of x,z pairs in any order round the outline]. */ solids?: [SolidKind, number[]][]; /** Whether the solids are there yet, for things that turn up later. */ when?: () => boolean;
  /** A straight road running north through x = 0 with this kerb to kerb width; everything beside it is pavement. */ road?: number; humps?: RoadEdge['humps'];
  /** Half the size of the square world. */ size?: number;
}
/** A flat, open proving ground for measuring the cab: no streets, no traffic, unless you ask for them. */
export function airfield(o: AirfieldOptions = {}): SimMap {
  const size = o.size ?? 5000, height = o.height ?? (() => 0), pts = Float32Array.from([0, height(0, size), size, 0, height(0, -size), -size]);
  const lane = (id: number, dir: 1 | -1): Lane => { const x = -dir * (o.road ?? 8) * 0.25, p = dir === 1 ? [x, 0, size - 5, x, 0, 5 - size] : [x, 0, 5 - size, x, 0, size - 5]; return { id, edge: 0, dir, index: 0, kind: 'all', pts: Float32Array.from(p), length: 2 * size - 10, links: [], left: -1, right: -1 }; };
  const edge: RoadEdge = { id: 0, a: 0, b: 1, name: 0, cls: 'residential', oneway: false, lanesFwd: 1, lanesBack: 1, width: o.road ?? 8, limitMph: 20, layer: 0, bridge: false, tunnel: false, pts, length: 2 * size, cab: true, car: true, cabBack: true, carBack: true, lanes: [0, 1], borough: 0, postcode: '', ...(o.humps ? { humps: o.humps } : {}) };
  const graph: RoadGraph = {
    nodes: [{ id: 0, x: 0, y: 0, z: size, edges: [0], signal: -1 }, { id: 1, x: 0, y: 0, z: -size, edges: [0], signal: -1 }], edges: [edge], lanes: [lane(0, 1), lane(1, -1)], links: [], signals: [], names: [''], boroughs: [''],
    nearestEdge: (x, z, q) => (Math.abs(x) <= (q?.maxDist ?? Infinity) ? { edge: 0, t: Math.max(0, Math.min(2 * size, size - z)), dist: Math.abs(x), side: x < 0 ? 'left' : 'right' } : null), route: () => null,
  };
  const solids: Solid[] = (o.solids ?? []).map(([kind, r], id) => {
    let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; }
    const ring = Float32Array.from(a > 0 ? Array.from({ length: r.length / 2 }, (_, i) => [r[r.length - 2 - i * 2], r[r.length - 1 - i * 2]]).flat() : r), xs = r.filter((_, i) => i % 2 === 0), zs = r.filter((_, i) => i % 2 === 1);
    return { id, kind, ring, minY: -2, maxY: 12, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  });
  const surface = (x: number): Surface => (o.road ? (Math.abs(x) <= o.road / 2 ? Surface.Road : Surface.Pavement) : o.surface ?? Surface.Road);
  return {
    bounds: { minX: -size, maxX: size, minZ: -size, maxZ: size }, playable: [{ x: -size, z: -size }, { x: size, z: -size }, { x: size, z: size }, { x: -size, z: size }],
    graph, places: [{ id: 'start', name: '', kind: 'rank', x: 0, z: 0, area: '', stop: { x: o.road ? -o.road / 4 : 0, y: 0, z: 0, heading: headingOf(0, -1), edge: 0, t: size }, real: false }], place() { return this.places[0]; },
    terrain: height, surface,
    ground: (x, z, _h, out = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.Road, edge: -1 }) => {
      const e = 0.2, gx = o.height ? (height(x + e, z) - height(x - e, z)) / (2 * e) : 0, gz = o.height ? (height(x, z + e) - height(x, z - e)) / (2 * e) : 0, n = 1 / Math.hypot(gx, 1, gz);
      out.surface = surface(x); out.y = height(x, z) + (out.surface === Surface.Pavement ? KERB : 0); out.nx = -gx * n; out.ny = n; out.nz = -gz * n; out.edge = o.road && out.surface === Surface.Road ? 0 : -1; return out;
    },
    solidsNear: (x, z, r) => (o.when && !o.when() ? [] : solids).filter((s) => { const dx = Math.max(s.minX - x, 0, x - s.maxX), dz = Math.max(s.minZ - z, 0, z - s.maxZ); return dx * dx + dz * dz <= r * r; }),
    speedCameras: [],
  };
}
