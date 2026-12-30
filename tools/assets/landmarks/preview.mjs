// Contact sheet of the published model, drawn by three.js in Chrome through dev/landmarks.html.
//   node tools/assets/landmarks/preview.mjs <id>                       twelve views on one sheet
//   ... --views 1,7                                                    only some of them, larger
//   ... --shot "12,-30,1.6 0,0,8 40 night"                             your own: eye, what it looks at, lens in degrees, then any of
//                                                                      night, alone (no neighbours), lod1, lod2, metres, soot, clay, wire, silhouette.
//                                                                      x east, y north, z up.
//                                                                      Repeat --shot for more on one sheet: it costs no more time
//   ... --photo /tmp/real.jpg                                          put a photograph beside them, to compare. May be repeated
//   ... --out /tmp/x.png --size 2000x1500 --time 16:35
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gpuArgs } from '../../../scripts/chrome.mjs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { CACHE, HERE, REPO, outDir, python, turn } from './make.mjs';

const [id, ...argv] = process.argv.slice(2), a = { shot: [], photo: [] }, OUT = outDir(id);
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) { const [k, given] = argv[i].slice(2).split('='), v = given ?? (argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? '1' : argv[++i]); if (Array.isArray(a[k])) a[k].push(v); else a[k] = v; }
if (!id || !existsSync(join(OUT, `${id}.glb`))) { console.error(`No model for ${id}: build it first`); process.exit(1); }
if (a.eye) a.shot.push([a.eye, a.look ?? '0,0,10', a.fov ?? 45, a.night && 'night', a.lod && `lod${a.lod}`, a.mode].filter(Boolean).join(' '));    // the long way to write one shot
const lost = a.photo.filter((f) => !existsSync(f)), n = a.shot.length + a.photo.length; if (lost.length) { console.error(`No such photograph: ${lost.join(', ')}`); process.exit(1); }
const { out = join(CACHE, 'sheets', `${id}.png`), size = ['2000x1500', '1400x1400', '2000x1000', '2100x1000'][n] ?? '2000x1500', time, views, outline } = a, [width, height] = size.split('x').map(Number), info = JSON.parse(readFileSync(join(OUT, `${id}.json`), 'utf8'));
const query = new URLSearchParams([['id', id], ['sheet', '1'], ...Object.entries({ time, views, outline }).filter(([, v]) => v), ...a.shot.map((s) => ['shot', s]), ...a.photo.map((_, i) => ['photo', `/__photo${i}`])]);
mkdirSync(join(CACHE, 'sheets'), { recursive: true });
let ref = null;
try { ref = execFileSync(python(), [join(HERE, 'reference.py'), 'patch', info.e, info.n, String(Math.ceil(info.radius + 230))], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { console.log('no laser data here: flat ground, no neighbours'); }
const t = Date.now(); let bad = 0;
await turn('chrome', async () => {
  const server = await createServer({ root: REPO, logLevel: 'error', server: { port: 21000 + (process.pid % 20000), host: '127.0.0.1', hmr: false } }); await server.listen(); if (process.env.BL_TIMES) console.log('server', Date.now() - t);
  const chrome = await chromium.launchServer({ channel: 'chrome', headless: true, args: [...gpuArgs] }), browser = await chromium.connect(chrome.wsEndpoint());
  if (process.env.BL_TIMES) console.log('browser', Date.now() - t);
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.type() === 'error' || (process.env.BL_TIMES && m.type() === 'info')) console.log('page:', m.text().slice(0, 300)); }); page.on('pageerror', (e) => { bad = 1; console.log('page error:', String(e).slice(0, 500)); });
    for (const ext of ['glb', 'json']) await page.route(`**/models/landmarks/${id}.${ext}`, (r) => r.fulfill({ path: join(OUT, `${id}.${ext}`), contentType: ext === 'json' ? 'application/json' : 'model/gltf-binary' }));
    await page.route('**/__ref.json', (r) => (ref ? r.fulfill({ path: `${ref}.json`, contentType: 'application/json' }) : r.fulfill({ status: 404 }))); await page.route('**/__ref.f32', (r) => r.fulfill({ path: `${ref}.f32`, contentType: 'application/octet-stream' }));
    for (const [i, f] of a.photo.entries()) await page.route(`**/__photo${i}`, (r) => r.fulfill({ path: f }));
    await page.goto(`http://127.0.0.1:${server.config.server.port}/dev/landmarks.html?${query}`);
    await page.waitForFunction(() => window.__bl?.ready, null, { timeout: 60000 }); await page.screenshot({ path: out });
  } catch (e) { bad = 1; console.log('preview failed:', String(e).slice(0, 400)); } finally { await chrome.kill(); await server.close(); }    // a polite close takes seconds on a busy machine
});
if (!bad) console.log(`preview in ${((Date.now() - t) / 1000).toFixed(1)} s: ${out}`);
process.exit(bad);
