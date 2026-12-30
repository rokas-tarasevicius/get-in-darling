import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadSimMap, loadTile } from '../../src/map';
import { mendLines } from '../../src/map/mends';
import mends from '../../src/map/mends.json';

const source = async (p: string): Promise<Uint8Array> => readFileSync(`public/map/${p}`);
it('what reviewers mended holds in the tiles and for the cab', async () => {
  const map = await loadSimMap(source), at = (x: number, z: number) => loadTile(source, Math.floor(x / 256), Math.floor(z / 256));
  const [x, z] = mends.gone[0]! as [number, number]; expect((await at(x, z)).trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1)).toBe(false); expect(map.solidsNear(x, z, 1.5).some((s) => s.kind === 'tree')).toBe(false);
  const [a, , c, high] = mends.more[0]! as [number, number, number, number]; expect((await at(a, c)).trees.find((t) => Math.hypot(t.x - a, t.z - c) < .1)?.height).toBe(high); expect(map.solidsNear(a, c, 1).some((s) => s.kind === 'tree')).toBe(true);
  // New trees and boxes stand where people walk, never on the road.
  for (const [px, , pz] of [...mends.more, ...mends.boxes] as number[][]) expect([1, 2, 3, 4], `${px},${pz}`).not.toContain(map.ground(px!, pz!, Infinity).surface);
});
it('nobody paints a line down the middle of a side street', async () => {
  const map = await loadSimMap(source), g = map.graph; let bad = 0, all = 0;
  for (const [i, j] of [[-1, -5], [0, -10], [-2, -4], [3, -9], [-8, 3], [2, -8]] as const) for (const m of (await loadTile(source, i, j)).marks) if (m.kind === 'centre') { const k = Math.floor(m.pts.length / 6) * 3, e = g.nearestEdge(m.pts[k]!, m.pts[k + 2]!, { maxDist: 4, hintY: m.pts[k + 1] }); if (!e) continue; all++; if (['residential', 'unclassified', 'living_street', 'service'].includes(g.edges[e.edge]!.cls)) bad++; }
  expect(all).toBeGreaterThan(5); expect(bad / all).toBeLessThan(.25);
});
it('takes a pair of yellow lines that runs loose in a forecourt back to its kerb, and touches no other', async () => {
  const flat = (l: [number, number][]): Float32Array => Float32Array.from(l.flatMap(([x, z]) => [x, 5, z])), line = (kind: 'double-yellow' | 'lane', l: [number, number][]) => ({ kind, pts: flat(l), width: .3 }), at = (m: { pts: Float32Array }): [number, number][] => Array.from({ length: m.pts.length / 3 }, (_, i) => [m.pts[i * 3]!, m.pts[i * 3 + 2]!]);
  // The road runs west to east with its kerb on the south side, so the road is on the left of it; from x = 20 to 40 the kerb steps back by four metres.
  const kerb = flat([[0, 0], [20, 0], [20.5, 4], [30, 4], [39.5, 4], [40, 0], [60, 0]]), [a, b, c, ...more] = mendLines([line('double-yellow', [[0, -.3], [10, -.3], [18, -.3], [24, -.3], [30, -.3], [36, -.3], [42, -.3], [60, -.3]]), line('lane', [[24, -.3], [36, -.3]])], [kerb]);
  expect(more.map((m) => m.kind)).toEqual(['lane']); expect(at(a!).map(([x]) => x)).toEqual([0, 10, 18]); for (const [, z] of at(b!)) expect(z).toBeCloseTo(3.7); expect(at(b!)[0]![0]).toBeCloseTo(24); expect(at(b!).at(-1)![0]).toBeCloseTo(36); expect(at(c!).map(([x]) => x)).toEqual([42, 60]);
  // The kerb of an island on the other side of the lane is not its kerb: that one runs the other way.
  const loose = line('double-yellow', [[0, -4], [30, -4], [60, -4]]); expect(mendLines([loose], [flat([[60, 0], [0, 0]])])).toEqual([loose]);
  // Great Ormond Street, outside the children's hospital.
  const t = await loadTile(source, 2, -8), near = (x: number, z: number): number => Math.min(...t.kerbs.flatMap((k) => Array.from({ length: k.length / 3 - 1 }, (_, i) => { const ax = k[i * 3]!, az = k[i * 3 + 2]!, dx = k[i * 3 + 3]! - ax, dz = k[i * 3 + 5]! - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * u, z - az - dz * u); })));
  const there = t.marks.filter((m) => m.kind === 'double-yellow').flatMap(at).filter(([x, z]) => x > 520 && x < 565 && z < -2010 && z > -2046); expect(there.length).toBeGreaterThan(3); for (const [x, z] of there) expect(near(x, z)).toBeLessThan(1.3);
});
