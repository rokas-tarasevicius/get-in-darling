/**
 * The walls `open` leaves out: chamfers and returns shorter than 2.4 m, and walls that stand across the street. By their keys, as `next-street` prints them.
 *   node tools/run.mjs tools/streets/hand/lone.ts out.json 0_-6/183366011_1 …
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseTile } from '../../../src/map';

type P = [number, number];
const [out, ...keys] = process.argv.slice(2), by = new Map<string, string[]>(); for (const k of keys) { const [t, w] = k.split('/'); (by.get(t) ?? by.set(t, []).get(t)!).push(w); }
const compass = (x: number, z: number): string => (Math.abs(x) > Math.abs(z) ? (x > 0 ? 'east' : 'west') : z > 0 ? 'south' : 'north'), fronts: object[] = [];
for (const [tile, walls] of by) {
  const raw = readFileSync(`public/map/tiles/${tile}.blt`), t = await parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
  for (const w of walls) {   // 157757548_2-4: edges 2, 3 and 4 as one front, as the queue counts them
    const [id, edge, last] = w.split(/[_-]/).map(Number), b = t.buildings.find((q) => q.id === id); if (!b) { console.log(`no building ${w} in ${tile}`); continue; }
    const r = b.rings[0], n = r.length / 2, at = (i: number): P => [+r[2 * ((i + n) % n)].toFixed(2), +r[2 * ((i + n) % n) + 1].toFixed(2)], len = (i: number): number => +Math.hypot(at(i + 1)[0] - at(i)[0], at(i + 1)[1] - at(i)[1]).toFixed(1), a = at(edge), z = at((last ?? edge) + 1), L = Math.hypot(z[0] - a[0], z[1] - a[1]);
    fronts.push({ key: `${id}/${edge}`, building: id, edges: last === undefined ? [edge] : Array.from({ length: ((last - edge + n) % n) + 1 }, (_, k) => (edge + k) % n), tile, a, b: z, length: Math.round(L * 100) / 100, side: compass((z[1] - a[1]) / L, -(z[0] - a[0]) / L), levels: b.levels, height: Math.round((b.eaves - b.base) * 10) / 10, style: b.style, hero: b.hero, shops: b.shops.filter((x) => x.edge === edge).map((x) => x.name).filter(Boolean), left: `${(edge + n - 1) % n}: ${len(edge - 1)} m`, right: `${((last ?? edge) + 1) % n}: ${len((last ?? edge) + 1)} m` });
  }
}
writeFileSync(out, JSON.stringify(fronts));
