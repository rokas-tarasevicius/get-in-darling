import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT, type SimMap } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { project } from '../../src/map/line';
import { fileSource } from '../../src/map/node';
import { audit, town, who } from './audit';

let map: SimMap; beforeAll(async () => { map = await loadSimMap(fileSource()); });
const names = (l: { name: number }[]): Set<string> => new Set(l.map((e) => map.graph.names[e.name]!));

/** St Paul's: 22 round steps on the south side, which only the model has. The Cenotaph: a plinth in the middle of Whitehall. */
describe('the steps and plinths of landmarks', () => {
  it.each([['the south steps of St Paul\'s', 2052.9, -1090.5, 1.63], ['the Cenotaph', 152, 150, 0]])('nobody walks through %s', (_name, x, z, heading) => {
    const p = map.plinths!, shut = new Set<string>(); for (let q = 0; q < p.length; q += 3) for (let i = p[q + 1]!; i <= p[q + 2]!; i++) shut.add(`${i},${p[q]}`); const near = [...shut].filter((k) => { const [i, j] = k.split(',').map(Number); return Math.hypot(i! / 2 - x, j! / 2 - z) < 160; }); expect(near.length).toBeGreaterThan(40);
    const s = town({ map, clock: { month: 10, day: 8, minutes: 510 }, cab: { x, z, heading } }), sunk = new Set<number>(); let seen = 0;
    for (let t = 0; t < 20 * 60; t++) { s.world.step(NO_INPUT); if (t % 20) continue; for (const q of s.crowd.people) if (q.live) { seen++; if (shut.has(`${Math.floor(q.x * 2)},${Math.floor(q.z * 2)}`)) sunk.add(q.id); } }
    expect(seen).toBeGreaterThan(1000); expect([...sunk]).toEqual([]);
  });
});

describe('streets for walking only', () => {
  it('are on the map, numbered after the roads, and no traffic lane runs along them', () => {
    const w = map.walks!, n = map.graph.edges.length, all = names(w); expect(w.length).toBeGreaterThan(400); w.forEach((e, k) => { expect(e.id).toBe(n + k); expect(e.length).toBeGreaterThan(5); });
    for (const s of ['Oxford Street', 'Leicester Square', 'Covent Garden', 'Trafalgar Square', 'South Molton Street', "The Queen's Walk"]) expect(all.has(s), s).toBe(true);
    const lanes = map.graph.lanes.filter((l) => map.graph.edges[l.edge]!.layer === 0), box = lanes.map((l) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < l.pts.length; i += 3) { a = Math.min(a, l.pts[i]!); c = Math.max(c, l.pts[i]!); b = Math.min(b, l.pts[i + 2]!); d = Math.max(d, l.pts[i + 2]!); } return [a, b, c, d] as const; });
    const bad: string[] = []; for (const e of w) { const i = 3 * Math.floor(e.pts.length / 6), x = e.pts[i]!, z = e.pts[i + 2]!; lanes.forEach((l, k) => { const [a, b, c, d] = box[k]!; if (x > a - 1 && x < c + 1 && z > b - 1 && z < d + 1 && project(l.pts, x, z).dist < 0.9) bad.push(`${map.graph.names[e.name]} ${x.toFixed(0)},${z.toFixed(0)}`); }); } expect(bad.length, bad.slice(0, 8).join('; ')).toBeLessThan(w.length * 0.01);
  });
  it('are full of people where the player can see them', () => {
    const s = town({ map, clock: { month: 10, day: 14, minutes: 1080 }, cab: { x: -1172, z: -1190, heading: 3.3 } }), r = audit(s, 15), n = map.graph.edges.length, on = s.crowd.people.filter((p) => p.live && p.way && p.way.edge.id >= n);
    console.log(`Oxford Street from Vere Street: ${on.length} of ${r.people.toFixed(0)} people stroll there`); expect(on.length).toBeGreaterThan(120); expect(r.inSolid, who(r.inSolid)).toEqual([]); expect(r.jumps, who(r.jumps)).toEqual([]); expect(r.spins).toBe(0);
  });
});
