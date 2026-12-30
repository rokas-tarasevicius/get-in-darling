import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Streets } from '../../src/game/streets';
import { loadSimMap, loadTile } from '../../src/map';
import { oneName, spelled } from '../../src/map/names';

const source = async (p: string): Promise<Uint8Array> => readFileSync(`public/map/${p}`);
it('a street has one spelling from end to end, on the sat-nav and on the wall', async () => {
  const map = await loadSimMap(source), g = map.graph, count = (n: string): number => g.edges.filter((e) => g.names[e.name] === n).length;
  for (const [no, yes] of [['Grays Inn Road', "Gray's Inn Road"], ['Shorts Gardens', "Short's Gardens"], ['Bishops Bridge Road', "Bishop's Bridge Road"], ['Hyde Park Place Bayswater Road', 'Bayswater Road']] as const) { expect(count(no), no).toBe(0); expect(count(yes), yes).toBeGreaterThan(2); expect(new Set(g.edges.filter((e) => g.names[e.name] === yes).map((e) => e.name)).size, `${yes} has one number`).toBe(1); }
  for (const [i, j] of [[3, -11], [-1, -5], [0, -5]] as const) for (const p of (await loadTile(source, i, j)).plates) expect(spelled(p.name)).toBe(p.name);
});
it('a street learned under its old spelling is still learned, and once', async () => {
  const map = await loadSimMap(source), s = new Streets(map, { map: 'another', edges: '', names: ['Grays Inn Road', "Gray's Inn Road", 'Strand'] }); expect(s.count).toBe(2); expect(s.knows("Gray's Inn Road")).toBe(true);
  const e = map.graph.edges.find((q) => map.graph.names[q.name] === "Gray's Inn Road" && (q.cab || q.cabBack))!; expect(s.learn(e.id)).toBeNull();
});
it('renames in place where the right name is not on the map', () => { expect(oneName(['', 'Coopers Row', 'Strand'])).toEqual({ names: ['', "Cooper's Row", 'Strand'], of: [0, 1, 2] }); expect(oneName(['Masons Yard', "Mason's Yard"]).of).toEqual([1, 1]); });
