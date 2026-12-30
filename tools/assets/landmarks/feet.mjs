// Where a landmark stands on the pavement: its steps, plinths and railings, which neither the laser nor the map gave the bake. People keep off them.
//   node tools/assets/landmarks/feet.mjs [id ...]      looks at them all and writes src/map/plinths.json; with ids it only tells about those
// Half-metre cells of ground for feet that a model passes through between a shin and a head, that nothing on the map stops anyone from and that somebody walks on.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { read, soup } from './glb.mjs';
import { REPO, outDir } from './make.mjs';

const CELL = .5, LOW = .3, HIGH = 1.7, only = process.argv.slice(2);
const server = await createServer({ root: REPO, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
const { loadSimMap } = await server.ssrLoadModule('/src/map/index.ts'), { fileSource } = await server.ssrLoadModule('/src/map/node.ts'), { sites } = await server.ssrLoadModule('/src/view/city/landmarks.ts'), { Feet } = await server.ssrLoadModule('/src/sim/people/feet.ts'), { Pave } = await server.ssrLoadModule('/src/sim/people/pave.ts'), { Net } = await server.ssrLoadModule('/src/sim/traffic/net.ts'), { spot } = await server.ssrLoadModule('/src/sim/people/way.ts');
const map = await loadSimMap(fileSource()); const all = new Set(), a = spot();
const dir = outDir();
for (const { id } of sites) {
  if (only.length && !only.includes(id)) continue; const file = join(dir, `${id}.glb`);
  const d = JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8')), X = d.e - 530000, Z = 180000 - d.n, cells = new Set(), model = await read(file);
  for (const t of triangles(model)) {
    const [a, b, c] = t; if (Math.min(a[1], b[1], c[1]) > 12) continue; const n = Math.ceil(Math.max(dist(a, b), dist(b, c), dist(c, a)) / .2) || 1;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      const u = i / n, v = j / n, w = 1 - u - v, y = d.y + a[1] * w + b[1] * u + c[1] * v; if (y > d.y + 12) continue; const x = X + a[0] * w + b[0] * u + c[0] * v, z = Z + a[2] * w + b[2] * u + c[2] * v, g = map.terrain(x, z);
      if (y > g + LOW && y < g + HIGH) cells.add(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`);
    }
  }
  // Whoever is kept off one step may be sent over the next: again until nobody walks through anything.
  const mine = new Set(); let first = 0, left = 0, metres = [];
  for (let turn = 0; turn < 12; turn++) {
    map.plinths = rows(mine); const pave = new Pave(map, new Net(map), new Feet(map)), r = d.radius + 30; pave.fill(X, Z, r); left = 0; let long = 0;
    for (const w of pave.ways) if (w.kind !== 'over' && !w.level) { long += w.s1 - w.s0; for (let s = w.s0; s <= w.s1; s += .25) for (let v = 0, room = w.at(s, 0, a).w; v <= room; v += .25) { const q = w.at(s, v, a), k = `${Math.floor(q.x / CELL)},${Math.floor(q.z / CELL)}`; if (cells.has(k) && !mine.has(k)) { mine.add(k); left++; } } }
    metres.push(Math.round(long)); first ||= left; if (!left) break;
  }
  for (const k of mine) all.add(k);
  if (first) console.log(id, `${first * CELL * CELL} m2 of what people walk on is in it, ${mine.size * CELL * CELL} m2 closed, ${left} cells left; metres of pavement ${metres.join(' > ')}`);
}
function rows(cells) {
  const by = new Map(); for (const k of cells) { const [i, j] = k.split(',').map(Number); if (!by.has(j)) by.set(j, []); by.get(j).push(i); }
  const out = []; for (const [j, l] of [...by].sort((p, q) => p[0] - q[0])) { l.sort((p, q) => p - q); for (let q = 0; q < l.length;) { let e = q; while (l[e + 1] === l[e] + 1) e++; out.push(j, l[q], l[e]); q = e + 1; } }
  return out;
}
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
function* triangles(model) { const { count, P, moving } = soup(model, 'lod1'), v = (o) => [P[o], P[o + 1], P[o + 2]]; for (let t = 0; t < count; t++) if (!moving[t]) yield [v(9 * t), v(9 * t + 3), v(9 * t + 6)]; }
if (!only.length) { const out = rows(all); writeFileSync(join(REPO, 'src/map/plinths.json'), JSON.stringify(out)); console.log(out.length / 3, 'rows'); }
await server.close();
