/** One building, edge by edge: length, the compass direction it faces, whether it is a front, and who has measured it.   node tools/run.mjs tools/streets/hand/ring.ts 0_-6/157757548 … */
import { existsSync, readFileSync } from 'node:fs';
import { EdgeKind } from '../../../src/contracts/tile';
import { parseTile } from '../../../src/map';
for (const k of process.argv.slice(2)) {
  const [tile, id] = k.split('/'), raw = readFileSync(`public/map/tiles/${tile}.blt`), t = await parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), b = t.buildings.find((q) => q.id === Number(id.split('_')[0])); if (!b) { console.log('no', k); continue; }
  const p = `public/map/fronts/${tile}.json`, F = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')).fronts.filter((f: { building: number }) => f.building === b.id) : [], r = b.rings[0], n = r.length / 2; console.log(`${tile}/${b.id}  ${b.levels} floors, eaves ${(b.eaves - b.base).toFixed(1)} m`);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = r[2 * j] - r[2 * i], dz = r[2 * j + 1] - r[2 * i + 1], L = Math.hypot(dx, dz), h = (Math.atan2(-dz, -dx) * 180 / Math.PI + 360) % 360, f = F.find((q: { edges: number[] }) => q.edges.includes(i)); console.log(`  ${i}: ${L.toFixed(1)} m  from ${r[2 * i].toFixed(1)},${r[2 * i + 1].toFixed(1)}  looks to ${h.toFixed(0)}  ${EdgeKind[b.edges[i]]}  ${b.shops.filter((s) => s.edge === i).map((s) => s.name).join(', ')}${f ? `  measured [${f.edges}] ${f.houses.map((q: { x0: number; x1: number; top: number }) => `${q.x0}-${q.x1} top ${q.top}`).join(' | ')}` : ''}`); }
}
