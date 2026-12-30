/**
 * Takes the line down the middle off the tiles in streets where nobody paints one (`QUIET` in `tools/map/bake/street.py`, which leaves it out of new tiles).
 *   node tools/run.mjs tools/map/quiet.ts [write]
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { TILE } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { openBlt, type BltHead } from '../../src/map/blt';
import { pack, type Row } from './pack';

const QUIET = new Set(['residential', 'unclassified', 'living_street', 'service']), /** Bigger ones that have none either, seen by reviewers. */ ALSO = new Set(['Bedford Place', 'Regent Square']);
const map = await loadSimMap(async (p) => readFileSync(`public/map/${p}`)), g = map.graph, write = process.argv[2] === 'write'; let gone = 0, left = 0, files = 0;
for (const name of readdirSync('public/map/tiles').filter((f) => f.endsWith('.blt'))) {
  const path = `public/map/tiles/${name}`, raw = gunzipSync(readFileSync(path)), f = await openBlt<BltHead & { i: number; j: number }>(raw), n = f.ints('markn'), k = f.ints('markk'), w = f.ints('markw'), t = f.ints('markt'), p = f.ints('mark'), keep: number[] = []; let at = 0; const from: number[] = [];
  n.forEach((c, m) => { from.push(at); let quiet = 0, all = 0; if (k[m] === 0) for (let q = 0; q < c; q++) for (const u of q ? [0, .25, .5, .75] : [0]) { const a = at + 3 * q, b = Math.max(at, a - 3), v = (o: number): number => (p[a + o]! + (p[b + o]! - p[a + o]!) * u) / 100, e = g.nearestEdge(f.head.i * TILE + v(0), f.head.j * TILE + v(2), { maxDist: 5, hintY: v(1) }); if (!e) continue; const d = g.edges[e.edge]!; all++; if (QUIET.has(d.cls) || ALSO.has(g.names[d.name]!)) quiet++; } at += 3 * c; if (all && quiet > .6 * all) gone++; else { keep.push(m); if (k[m] === 0) left++; } });
  if (keep.length === n.length) continue; files++; if (!write) continue;
  const mine: Record<string, number[]> = { markn: keep.map((m) => n[m]!), markk: keep.map((m) => k[m]!), markw: keep.map((m) => w[m]!), markt: keep.map((m) => t[m]!), mark: keep.flatMap((m) => [...p.subarray(from[m]!, from[m]! + 3 * n[m]!)]) };
  const size = raw.readUInt32LE(4), body = raw.subarray(8 + size), arrays: Record<string, Row> = {}, parts: Buffer[] = []; let pos = 0;
  for (const [key, [o, c, width, stride, scale]] of Object.entries(f.head.arrays)) { const own = mine[key], packed = own ? pack(own, stride) : { bytes: body.subarray(o, o + c * width), width }; arrays[key] = [pos, own ? own.length : c, packed.width, stride, scale]; parts.push(packed.bytes); pos += packed.bytes.length; }
  const head = Buffer.from(JSON.stringify({ ...f.head, arrays })), len = Buffer.alloc(4); len.writeUInt32LE(head.length); writeFileSync(path, gzipSync(Buffer.concat([Buffer.from('BLT1'), len, head, ...parts]), { level: 9 }));
}
console.log(`${gone} lines down the middle go from ${files} tiles, ${left} stay`);
