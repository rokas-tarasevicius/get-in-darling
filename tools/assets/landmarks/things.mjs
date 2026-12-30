// What the baked map already has round a landmark: railings, walls, lamps, trees, statues, in the landmark's own plan frame.
//   node tools/assets/landmarks/things.mjs E N RADIUS [TURN]      TURN: degrees anticlockwise from east of the frame's x axis
import { createServer } from 'vite';
import { REPO } from './make.mjs';

const [e, n, radius, turn = 0] = process.argv.slice(2).map(Number), a = (turn * Math.PI) / 180, X = e - 530000, Z = 180000 - n;
const local = (x, z) => { const dx = x - X, dy = Z - z; return [dx * Math.cos(a) + dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a)].map((v) => +v.toFixed(1)); };
const server = await createServer({ root: REPO, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
const { loadTile } = await server.ssrLoadModule('/src/map/index.ts'), { fileSource } = await server.ssrLoadModule('/src/map/node.ts'), { findRuns } = await server.ssrLoadModule('/src/view/city/walls/runs.ts'), all = {};
const put = (k, x, z, more = '') => { if (Math.hypot(x - X, z - Z) < radius) (all[k] ??= []).push(`${local(x, z).join(',')}${more}`); };
for (let i = Math.floor((X - radius) / 256); i <= Math.floor((X + radius) / 256); i++) for (let j = Math.floor((Z - radius) / 256); j <= Math.floor((Z + radius) / 256); j++) {
  const t = await loadTile(fileSource(), i, j).catch(() => null); if (!t) continue;
  for (const p of t.props) put(p.kind, p.x, p.z, p.kind === 'railing' ? ` ${JSON.stringify(Object.fromEntries(Object.entries(p).filter(([k]) => !['x', 'z', 'y', 'kind'].includes(k)).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v])))}` : '');
  for (const p of t.trees) put('tree', p.x, p.z); for (const p of t.lamps) put('lamp', p.x, p.z);
  for (const r of findRuns(t.ground).runs) { const k = r.x.findIndex((x, q) => Math.hypot(x - X, r.z[q] - Z) < radius); if (k >= 0) (all[`wall:${r.kind}`] ??= []).push([...r.x].map((x, q) => local(x, r.z[q]).join(',')).join(' ')); }
}
for (const [k, v] of Object.entries(all)) console.log(`${k} (${v.length}): ${v.join(' | ').slice(0, 9000)}`);
await server.close();
