// Which buildings of the baked map stand where a landmark goes: prints the row for src/view/city/sites/*.ts.
//   node tools/assets/landmarks/ids.mjs <id>             from the outlines in its json
//   node tools/assets/landmarks/ids.mjs <id> --write     and puts it there (city.ts, or the file that has it already)
//   node tools/assets/landmarks/ids.mjs at E N RADIUS    everything round a point, with size and height, to choose from
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { REPO, outDir } from './make.mjs';

const inside = (p, r) => { let q = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) q = !q; return q; };
const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const [id, ...a] = process.argv.slice(2), look = id === 'at', info = look ? null : JSON.parse(readFileSync(join(outDir(id), `${id}.json`), 'utf8'));
const [e, n, radius] = look ? a.map(Number) : [info.e, info.n, info.radius + 60];
const server = await createServer({ root: REPO, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
const { loadTile } = await server.ssrLoadModule('/src/map/index.ts'), { fileSource } = await server.ssrLoadModule('/src/map/node.ts'), files = fileSource(), row = {};
for (let i = Math.floor((e - 530000 - radius) / 256); i <= Math.floor((e - 530000 + radius) / 256); i++) for (let j = Math.floor((180000 - n - radius) / 256); j <= Math.floor((180000 - n + radius) / 256); j++) {
  const tile = await loadTile(files, i, j).catch(() => null); if (!tile) continue;
  for (const b of tile.buildings) {
    const out = b.outline ?? b.ring ?? b.rings?.[0]; if (!out) throw new Error(`no outline: ${Object.keys(b)}`);
    const flat = Array.from(typeof out[0] === 'number' ? Array.from({ length: out.length / 2 }, (_, k) => [out[k * 2], out[k * 2 + 1]]) : out).map((p) => [(p[0] ?? p.x) + 530000, 180000 - (p[1] ?? p.z)]);
    const c = flat.reduce((s, p) => [s[0] + p[0] / flat.length, s[1] + p[1] / flat.length], [0, 0]), about = `${b.id}  tile ${i}_${j}  ${area(flat).toFixed(0)} m2  ${JSON.stringify(Object.fromEntries(Object.entries(b).filter(([k, v]) => typeof v !== 'object' && k !== 'id'))).slice(0, 170)}`;
    if (look) { if (Math.hypot(c[0] - e, c[1] - n) < radius) console.log(`x ${(c[0] - e).toFixed(0)} y ${(c[1] - n).toFixed(0)}  ${about}`); continue; }
    // Share of its corners and edges inside the outlines: neighbours touch, so the corners alone do not tell.
    const probe = flat.flatMap((p, k) => { const q = flat[(k + 1) % flat.length]; return [.25, .5, .75].map((t) => [p[0] * (1 - t) + q[0] * t, p[1] * (1 - t) + q[1] * t].map((v, i) => v + (c[i] - v) * .06)); }).concat([c]);
    const share = probe.filter((p) => info.replaces.some((r) => inside(p, r))).length / probe.length;
    if (share > .5) (row[`${i}_${j}`] ??= []).push(b.id); if (share > .1) console.log(`${share.toFixed(2)}  ${about}`);
  }
}
if (!look) {
  const text = `  { id: '${id}', tiles: {\n${Object.entries(row).map(([k, v]) => `    '${k}': [${v.sort((x, y) => x - y).join(', ')}],`).join('\n')}\n  } },\n`; console.log(text);
  if (a.includes('--write')) {
    const dir = join(REPO, 'src/view/city/sites'), was = new RegExp(`  \\{ id: '${id}', tiles: \\{[^}]*\\}(, clear: .*?)? \\},\\n`), all = readdirSync(dir).map((f) => join(dir, f)), f = all.find((q) => was.test(readFileSync(q, 'utf8'))) ?? join(dir, 'city.ts'), old = readFileSync(f, 'utf8');
    writeFileSync(f, was.test(old) ? old.replace(was, text) : old.replace(/\n\];\nexport default/, `\n${text}];\nexport default`)); console.log('written to', f);
  }
}
await server.close();
