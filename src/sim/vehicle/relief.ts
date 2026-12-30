import type { RoadEdge, SimMap } from '../../contracts';
import { groundNoise } from '../rng';

interface Hump { x: number; z: number; dx: number; dz: number; kind: 'hump' | 'table' | 'cushion'; lane: number }
const placed = new WeakMap<RoadEdge, Hump[]>();
const lay = (e: RoadEdge): Hump[] => {
  const out: Hump[] = [];
  for (const h of e.humps ?? []) {
    let left = h.t, i = 3; const p = e.pts;
    for (; i + 3 < p.length; i += 3) { const l = Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]); if (left <= l) break; left -= l; }
    const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz) || 1;
    out.push({ x: p[i - 3] + (dx / l) * left, z: p[i - 1] + (dz / l) * left, dx: dx / l, dz: dz / l, kind: h.kind, lane: e.oneway ? 0 : e.width / 4 });
  }
  return out;
};
const ramp = (v: number): number => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));

/** Height of any speed hump, raised table or cushion at a point on an edge. Views that draw them should use this too. */
export function humpHeight(map: SimMap, edge: number, x: number, z: number): number {
  const e = edge >= 0 ? map.graph.edges[edge] : undefined; if (!e?.humps?.length) return 0;
  let list = placed.get(e); if (!list) placed.set(e, (list = lay(e)));
  let y = 0;
  for (const h of list) {
    const along = Math.abs((x - h.x) * h.dx + (z - h.z) * h.dz); if (along > 5) continue;
    if (h.kind === 'hump') { if (along < 1.85) y = Math.max(y, 0.09 * Math.cos((along / 1.85) * (Math.PI / 2)) ** 2); }
    else if (h.kind === 'table') y = Math.max(y, 0.09 * ramp((4.2 - along) / 1.2));
    else { const across = Math.abs(Math.abs((z - h.z) * h.dx - (x - h.x) * h.dz) - h.lane); y = Math.max(y, 0.07 * ramp((1.5 - along) / 0.5) * ramp((0.95 - across) / 0.25)); }
  }
  return y;
}
/** The small stuff: joints, patches and cobbles, as a height that is fixed to the ground. `size` is `Grip.rough`. */
export const rumble = (x: number, z: number, size: number): number => size * 2 * (groundNoise(x / 0.34, z / 0.34) - 0.5);
