import { expect, it } from 'vitest';
import { GroundMat } from '../../src/contracts/tile';
import { loadSimMap, loadTile } from '../../src/map';
import { barrierParts } from '../../src/map/barriers';
import { along, planLength, project } from '../../src/map/line';
import { fileSource } from '../../src/map/node';
import { insideRing } from '../../src/sim/vehicle/collide';
import { GroundIndex } from '../../src/view/city/build/ground';

it('Harrow Road is dry where it runs below the level of the canal, and the canal is still there beside it', async () => {
  const { position: p, index: I, mat, normal } = (await loadTile(fileSource(), -15, -7)).ground, wet = (x: number, z: number): boolean => { for (let k = 0; k < I.length; k += 3) { if (mat![I[k]!] !== GroundMat.Water) continue; const [a, b, c] = [I[k]! * 3, I[k + 1]! * 3, I[k + 2]! * 3] as [number, number, number], s = (q: number, r: number): number => (p[r]! - p[q]!) * (z - p[q + 2]!) - (p[r + 2]! - p[q + 2]!) * (x - p[q]!), u = s(a, b), v = s(b, c), w = s(c, a); if ((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0)) return true; } return false; };
  expect(p.length).toBe(normal!.length); expect(mat!.length).toBe(p.length / 3);
  for (let x = -3645; x < -3612; x += 1.5) for (const z of [-1702, -1699, -1696]) expect(wet(x, z), `${x},${z}`).toBe(false);
  expect(wet(-3636, -1712)).toBe(true); expect(wet(-3610, -1688)).toBe(true);
});
it('nothing in the middle of a bridge stands in a lane or in the swing of a turn', async () => {
  const map = await loadSimMap(fileSource()), g = map.graph, ways = [...g.lanes, ...g.links.filter((l) => l.cab)].map((l) => l.pts), lamps = barrierParts().filter((b) => b.maxY - b.minY > 5); expect(lamps.length).toBeGreaterThan(20);
  for (const { x, z, minY } of lamps) for (const q of ways) { if (Math.hypot(q[0]! - x, q[2]! - z) > 400 || Math.abs(q[1]! - minY) > 4) continue; expect(project(q, x, z).dist, `${x},${z}`).toBeGreaterThan(1.3); }
});
it('no kerb of the slip road lies across Queen Victoria Street, neither for the eye nor for the wheel', async () => {
  const map = await loadSimMap(fileSource()), t = await loadTile(fileSource(), 7, -4), from = map.graph.nearestEdge(1996, -938.4)!, l = map.graph.lanes.filter((q) => project(q.pts, 1986, -940).dist < 2 && Math.abs(q.pts[1]! - 10.3) < 1); expect(from).not.toBeNull(); expect(l.length).toBeGreaterThan(0);
  let was = NaN; for (let x = 1994; x > 1976; x -= .25) { const h = map.ground(x, -939.6, 12); expect([1, 2, 3, 4], `${x}`).toContain(h.surface); if (!Number.isNaN(was)) expect(Math.abs(h.y - was), `${x}`).toBeLessThan(.05); was = h.y; }
  const { position: p, index: I, mat } = t.ground; for (let k = 0; k < I.length; k += 3) { if (mat![I[k]!] !== GroundMat.Paving) continue; const [a, b, c] = [I[k]! * 3, I[k + 1]! * 3, I[k + 2]! * 3] as [number, number, number], x = (p[a]! + p[b]! + p[c]!) / 3, z = (p[a + 2]! + p[b + 2]! + p[c + 2]!) / 3; expect(x > 1984 && x < 1992 && z > -940.3 && z < -938, `${x},${z}`).toBe(false); }
});
it('sends no cab under Ebury Bridge, where the map has a bank instead of a road', async () => {
  const g = (await loadSimMap(fileSource())).graph; expect(g.edges.filter((e) => project(e.pts, -1375.4, 1595).dist < 1.5 && (e.cab || e.cabBack || e.car || e.carBack))).toEqual([]);
});
it('leaves a cab headroom on the road beside both ramps of Marylebone Flyover, and nothing stands in between', async () => {
  const map = await loadSimMap(fileSource()), g = map.graph, runs = [...g.lanes, ...g.links.filter((l) => l.cab)].filter((l) => [[-3050, -1711, 31.4], [-2833, -1738.5, 31.1]].some(([x, z, y]) => { const q = project(l.pts, x!, z!); return q.dist < 6 && Math.abs(along(l.pts, q.t).y - y!) < .8; })); expect(runs.length).toBeGreaterThan(3);
  for (const l of runs) for (let s = 0; s < planLength(l.pts); s += 1) {
    const q = along(l.pts, s); if (!((q.x > -3080 && q.x < -2995) || (q.x > -2866 && q.x < -2808))) continue;
    for (const o of [-.93, 0, .93]) { const x = q.x - q.dz * o, z = q.z + q.dx * o, top = map.ground(x, z, q.y + 6).y - q.y; expect(top < .4 || top > 2.6, `${x.toFixed(1)},${z.toFixed(1)} ${top.toFixed(1)}`).toBe(true); }
    for (const w of map.solidsNear(q.x, q.z, .93)) if (w.minY < q.y + 2 && w.maxY > q.y + .3) expect(insideRing(w.ring, q.x, q.z), `${w.kind} ${q.x},${q.z}`).toBe(false);
  }
});
it('Shaftesbury Avenue is tarmac all the way past Frith Street, for the eye and for the wheel', async () => {
  const map = await loadSimMap(fileSource()), g = map.graph;
  const t = await loadTile(fileSource(), -1, -4), at = new GroundIndex(t.ground); for (let u = 0; u <= 1; u += .05) { const x = -202 + 24 * u, z = -932 - 13.5 * u, q = at.at(x, z)!; expect(q.mat, `${x},${z}`).toBe(GroundMat.Asphalt); expect(Math.abs(q.y - map.ground(x, z, q.y).y)).toBeLessThan(.03); }
  for (const l of g.links.filter((q) => q.cab && project(q.pts, -191, -940).dist < 4)) for (let s = 0; s < l.length; s += .5) { const q = along(l.pts, s); expect(map.ground(q.x, q.z, q.y + .2).surface, `${q.x},${q.z}`).not.toBe(5); }
});
it('no strip of pavement is drawn over the road where the two arms of Harrow Road meet, and the Westway above keeps its own', async () => {
  const { position: p, index: I, mat } = (await loadTile(fileSource(), -15, -7)).ground; let above = 0;
  for (let k = 0; k < I.length; k += 3) { if (mat![I[k]!] !== GroundMat.Paving) continue; const c = [I[k]! * 3, I[k + 1]! * 3, I[k + 2]! * 3], x = c.reduce((n, a) => n + p[a]!, 0) / 3, y = c.reduce((n, a) => n + p[a + 1]!, 0) / 3, z = c.reduce((n, a) => n + p[a + 2]!, 0) / 3; if (x < -3616 || x > -3600 || z < -1703 || z > -1697) continue; if (y > 40) above++; else expect.fail(`${x},${y},${z}`); }
  expect(above).toBeGreaterThan(0);
});
it('keeps the lane beside the way down into the Strand Underpass off its edge, and draws no railing across a lane', async () => {
  const map = await loadSimMap(fileSource()), l = map.graph.lanes.filter((q) => { const p = project(q.pts, 695, -1128); return p.dist < 2.6 && Math.abs(along(q.pts, p.t).y - 19.1) < .8; }); expect(l.length).toBeGreaterThan(0);
  for (const { pts } of l) for (let s = 0; s < 34; s += 1) { const q = along(pts, s); for (const o of [-.95, .95]) expect(Math.abs(map.ground(q.x - q.dz * o, q.z + q.dx * o, q.y + .2).y - q.y), `${q.x.toFixed(1)},${q.z.toFixed(1)}`).toBeLessThan(.2); }
  for (const [x, z] of [[537.6, -1739.4], [486.5, -1714.9], [1636.1, -282.6]] as const) expect((await loadTile(fileSource(), Math.floor(x / 256), Math.floor(z / 256))).props.some((p) => p.kind === 'railing' && Math.hypot(p.x - x, p.z - z) < .5)).toBe(false);
});
