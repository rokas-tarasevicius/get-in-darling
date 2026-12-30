import { describe, expect, it } from 'vitest';
import { KERB, Surface, forwardX, forwardZ, type GroundHit, type Lane } from '../../src/contracts';
import { gridMap } from '../fixtures/gridMap';

const map = gridMap(), { graph } = map;
const dist = (a: ArrayLike<number>, i: number, b: ArrayLike<number>, k: number): number => Math.hypot(a[i] - b[k], a[i + 1] - b[k + 1], a[i + 2] - b[k + 2]);

describe('gridMap', () => {
  it('is a consistent graph', () => {
    graph.edges.forEach((e, i) => { expect(e.id).toBe(i); expect(graph.nodes[e.a].edges).toContain(i); expect(graph.nodes[e.b].edges).toContain(i); expect(e.lanes.length).toBe(e.lanesFwd + e.lanesBack); });
    graph.lanes.forEach((l, i) => { expect(l.id).toBe(i); expect(l.length).toBeGreaterThan(8); expect(l.links.length).toBeGreaterThan(0); if (l.right >= 0) expect(graph.lanes[l.right].left).toBe(i); });
    graph.links.forEach((k, i) => {
      expect(k.id).toBe(i); const f = graph.lanes[k.from], t = graph.lanes[k.to];
      expect(dist(k.pts, 0, f.pts, f.pts.length - 3)).toBeLessThan(1e-3); expect(dist(k.pts, k.pts.length - 3, t.pts, 0)).toBeLessThan(1e-3);
      expect(k.signal < 0 ? k.phases.length : graph.signals[k.signal].phases[k.phases[0]] ? 0 : 1).toBe(0);
      for (const y of k.yieldTo) expect(graph.links[y].yieldTo).not.toContain(i);
    });
    expect(graph.signals.length).toBe(2);
  });
  it('drives on the left', () => {
    const wrong = graph.lanes.filter((l: Lane) => { const e = graph.edges[l.edge]; if (e.oneway) return false; const m = Math.floor(l.pts.length / 6) * 3, n = graph.nearestEdge(l.pts[m], l.pts[m + 2], { hintY: l.pts[m + 1] })!; return n.edge !== l.edge || (n.side === 'left') !== (l.dir === 1); });
    expect(wrong.map((l) => l.id)).toEqual([]);
  });
  it('reaches every street from every street, for cabs and for cars', () => {
    let taxi = 0;
    for (const p of ['cab', 'car'] as const) for (const a of graph.edges) for (const b of graph.edges) {
      if (p === 'car' && (!b.car || !a.car)) continue;
      const r = graph.route({ edge: a.id, t: a.length / 2 }, { edge: b.id, t: b.length / 3 }, p); expect(r, `${p} ${a.id} to ${b.id}`).not.toBeNull();
      for (let i = 3; i < r!.pts.length; i += 3) expect(dist(r!.pts, i, r!.pts, i - 3)).toBeLessThan(9);
      const gate = r!.steps.some((s) => !graph.edges[s.edge].car); if (p === 'car') expect(gate).toBe(false); else if (gate) taxi++;
      expect(r!.steps.every((s) => s.dir === 1 || !graph.edges[s.edge].oneway)).toBe(true);
    }
    expect(taxi).toBeGreaterThan(20);
  });
  it('keeps two decks apart where Viaduct Street crosses Cutpurse Street', () => {
    const z = 40, under = map.ground(55, z, map.terrain(55, z)), over = map.ground(55, z, map.terrain(55, z) + 5.6);
    expect(over.y - under.y).toBeGreaterThan(5); expect(graph.names[graph.edges[under.edge].name]).toBe('Cutpurse Street'); expect(graph.names[graph.edges[over.edge].name]).toBe('Viaduct Street');
  });
  it('has kerbs, a crossing, cobbles, a bus lane, a square, a park and a river', () => {
    const g: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 }, seen = new Set<Surface>();
    for (let x = -240; x < 240; x += 1.7) for (let z = -240; z < 250; z += 1.7) { map.ground(x, z, map.terrain(x, z), g); seen.add(g.surface); expect(Number.isFinite(g.y) && Math.abs(Math.hypot(g.nx, g.ny, g.nz) - 1) < 1e-6).toBe(true); if (g.surface === Surface.Pavement && !(Math.abs(x - 55) < 8)) expect(g.y - map.terrain(x, z)).toBeCloseTo(KERB, 5); }
    for (const s of [Surface.Road, Surface.BusLane, Surface.Crossing, Surface.Pavement, Surface.Plaza, Surface.Grass, Surface.Water, Surface.Setts]) expect(seen, Surface[s]).toContain(s);
  });
  it('paints the bus lane under the bus lane and nowhere else', () => { for (const l of graph.lanes) { const e = graph.edges[l.edge]; if (graph.names[e.name] !== 'Great Tanner Street') continue; for (let i = 3; i < l.pts.length - 3; i += 3) { const s = map.surface(l.pts[i], l.pts[i + 2]); if (s !== Surface.Crossing) expect(s, `lane ${l.id} at ${l.pts[i]}`).toBe(l.kind === 'bus' ? Surface.BusLane : Surface.Road); } } });
  it('keeps every lane, link and place clear of solids', () => {
    const inside = (ring: Float32Array, x: number, z: number): boolean => { let c = false; for (let i = 0, k = ring.length - 2; i < ring.length; k = i, i += 2) if (ring[i + 1] > z !== ring[k + 1] > z && x < ((ring[k] - ring[i]) * (z - ring[i + 1])) / (ring[k + 1] - ring[i + 1]) + ring[i]) c = !c; return c; };
    const bad: string[] = [], look = (what: string, p: ArrayLike<number>): void => { for (let i = 0; i < p.length; i += 3) for (const s of map.solidsNear(p[i], p[i + 2], 0.5)) if (s.minY < p[i + 1] + 1 && s.maxY > p[i + 1] + 0.3 && inside(s.ring, p[i], p[i + 2])) bad.push(`${what} in ${s.kind} ${s.id}`); };
    graph.lanes.forEach((l) => look(`lane ${l.id}`, l.pts)); graph.links.forEach((l) => look(`link ${l.id}`, l.pts)); map.places.forEach((p) => look(p.id, [p.stop.x, p.stop.y, p.stop.z]));
    expect(bad).toEqual([]);
    for (const s of map.places) { const e = graph.nearestEdge(s.stop.x + forwardX(s.stop.heading), s.stop.z + forwardZ(s.stop.heading), { hintY: s.stop.y })!; expect(e.edge, s.id).toBe(s.stop.edge); }
  });
});
