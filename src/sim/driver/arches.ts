import type { Heading, RoadGraph, SimMap, Solid } from '../../contracts';
import { CAB } from '../vehicle/spec';

/** The lines of lanes that run through something solid, by its id. */
type Through = ReadonlyMap<number, readonly ArrayLike<number>[]>;
const known = new WeakMap<SimMap, Map<number, Through>>();

export const inside = (ring: ArrayLike<number>, x: number, z: number): boolean => { let c = false; for (let i = 0, k = ring.length - 2; i < ring.length; k = i, i += 2) if (ring[i + 1] > z !== ring[k + 1] > z && x < ((ring[k] - ring[i]) * (z - ring[i + 1])) / (ring[k + 1] - ring[i + 1]) + ring[i]) c = !c; return c; };

/** Buildings and walls that the lanes of one road, or the way straight on from them, run through. */
function throughs(map: SimMap, edge: number): Through {
  let by = known.get(map); if (!by) known.set(map, (by = new Map())); const was = by.get(edge); if (was) return was;
  const g: RoadGraph = map.graph, found = new Map<number, ArrayLike<number>[]>(); by.set(edge, found);
  for (const id of g.edges[edge].lanes) for (const p of [g.lanes[id].pts, ...g.lanes[id].links.filter((k) => k.turn === 'straight').map((k) => k.pts)]) for (let i = 3; i < p.length; i += 3) {
    const n = Math.max(1, Math.ceil(Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]) / 0.8));
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n, x = p[i - 3] + (p[i] - p[i - 3]) * f, y = p[i - 2] + (p[i + 1] - p[i - 2]) * f, z = p[i - 1] + (p[i + 2] - p[i - 1]) * f;
      for (const o of map.solidsNear(x, z, 0.05)) if ((o.kind === 'building' || o.kind === 'wall') && o.maxY > y + 0.3 && o.minY < y + CAB.height && inside(o.ring, x, z)) { const q = found.get(o.id); if (!q) found.set(o.id, [p]); else if (!q.includes(p)) q.push(p); }
    }
  }
  return found;
}

/**
 * Whether a building or wall is one the street runs through, whatever its outline on the map says. The cab may pass, as long as it keeps to the
 * lane and goes along it: the rule the cab itself goes by. `off` is how far from the middle of the lane counts as keeping to it: the cab allows
 * itself 1.5 m. With `Infinity` this only asks whether there is such a way through, not whether this is it.
 */
export function archway(map: SimMap, o: Solid, x: number, y: number, z: number, h: Heading, off = 1.3): boolean {
  if (o.kind !== 'building' && o.kind !== 'wall') return false; const { graph: g } = map, near = g.nearestEdge(x, z, { hintY: y, maxDist: 8 }); if (!near) return false; const e = g.edges[near.edge], s = Math.sin(h), c = Math.cos(h);
  for (const node of [e.a, e.b]) for (const id of g.nodes[node].edges) for (const p of throughs(map, id).get(o.id) ?? []) for (let i = 3; i < p.length; i += 3) {
    if (off === Infinity) return true; const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], n = Math.hypot(dx, dz); if (n < 0.01) continue; const t = ((x - p[i - 3]) * dx + (z - p[i - 1]) * dz) / n, side = ((x - p[i - 3]) * dz - (z - p[i - 1]) * dx) / n;
    if (t > -1 && t < n + 1 && Math.abs(side) < off && Math.abs(s * dx - c * dz) > 0.85 * n) return true;
  }
  return false;
}
