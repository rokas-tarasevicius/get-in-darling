import type { RoadEdge } from '../contracts';
import type { Numbers } from './blt';
import type { SimHead } from './head';
import type { Graph } from './graph';
import { split } from './graph';
import { planLength } from './line';

/** The streets for walking only, in the shape of edges, so that the crowd can treat them like any other street. */
export function readWalks(f: Numbers<SimHead>, graph: Graph, terrain: (x: number, z: number) => number): RoadEdge[] {
  if (!f.has('walkn')) return []; const at = split(f.ints('walkn'), f.floats('walkp'), 2), info = f.ints('walki'), n0 = graph.edges.length, m0 = graph.nodes.length;
  return at.map((p, k) => {
    const pts = new Float32Array((p.length / 2) * 3); for (let i = 0; i < p.length / 2; i++) { pts[3 * i] = p[2 * i]!; pts[3 * i + 2] = p[2 * i + 1]!; pts[3 * i + 1] = terrain(p[2 * i]!, p[2 * i + 1]!); }
    return { id: n0 + k, a: m0 + 2 * k, b: m0 + 2 * k + 1, name: info[2 * k]!, cls: 'pedestrian', oneway: false, lanesFwd: 0, lanesBack: 0, width: 4, limitMph: 0, layer: 0, bridge: false, tunnel: false, pts, length: planLength(pts), cab: false, car: false, cabBack: false, carBack: false, lanes: [], borough: 0, postcode: f.head.postcodes[info[2 * k + 1]!] ?? '' };
  });
}
