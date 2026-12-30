import type { RoadGraph, SignalColour } from '../../contracts';
import type { SimLike } from '../state';

const priority = { red: 0, 'red-amber': 1, amber: 2, green: 3 };
/** Only report a single light when all possible turns from the nearest lane agree. */
export function lightAhead(graph: RoadGraph, sim: SimLike): SignalColour | null {
  const { x, z, heading, edge } = sim.cab, road = graph.edges[edge];
  if (!road || !sim.signal) return null;
  const dx = Math.sin(heading), dz = -Math.cos(heading);
  let distance = 46, lane;
  for (const id of road.lanes) {
    const candidate = graph.lanes[id], points = candidate.pts, n = points.length;
    if (n < 6 || !candidate.links.some(l => l.signal >= 0)) continue;
    const a = points[n - 3] - x, b = points[n - 1] - z;
    if (a * dx + b * dz < -1 || dx * (points[n - 3] - points[n - 6]) + dz * (points[n - 1] - points[n - 4]) <= 0) continue;
    const d = Math.hypot(a, b);
    if (d < distance) { distance = d; lane = candidate; }
  }
  let common: SignalColour | null = null;
  for (const turn of lane?.links ?? []) {
    if (!turn.cab || turn.turn === 'uturn') continue;
    if (turn.signal < 0 || !turn.phases.length) return null;
    let light: SignalColour = 'red';
    for (const phase of turn.phases) {
      const colour = sim.signal(turn.signal, phase);
      if (priority[colour] > priority[light]) light = colour;
    }
    if (common && common !== light) return null;
    common = light;
  }
  return common;
}
