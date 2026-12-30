const HELP = `Watch the streets without sitting there: runs dev/traffic.html in real Chrome and makes one picture out of a minute of traffic.

  node dev/watch.mjs --at station --time 17:30 --seconds 60 --every 2 --cols 5 --zoom 7 --out /tmp/watch.png

  --seconds 60      how much to simulate            --every 2       seconds between pictures
  --cols 5          pictures in a row               --cell 400x260  size of each, in pixels
  --close "x,z,zoom"  a camera that stays put; without --at the cab parks near it, because that is where the traffic lives
                                                    --video f.webm  also film it, in real time (--speed 2 for twice that)
  --page f.png      a shot of the whole page at the end, panels and all (--size 1600x900)
  --eval "js"       run this in the page at the end and print what it gives
  --timeout 170     give up after this many seconds --json          print the numbers as one line of JSON

Anything else goes to the page: --map --at --heading --time --month --day --weekday --weather --seed --zoom --density --people
--cab parked|auto --trails 1 --labels 1 --names 0 --run <seconds before the first picture> --follow bus|v12|p40 --pin bus.
--people off or --density off unplugs a system altogether, for when it is broken. --driver simple keeps to the viewer's own autopilot.`;

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const a = {}, argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? '1' : argv[++i];
if (a.help || argv.includes('-h')) { console.log(HELP); process.exit(0); }
const { seconds: S = '60', every: E = '2', cols: C = '5', cell = '400x260', out = a.video || a.page ? '' : '/tmp/watch.png', close, video, page: shot, eval: js, size = '1600x900', timeout = '170', json, ...query } = a;
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), seconds = Number(S), every = Number(E), count = Math.max(1, Math.round(seconds / every)), cols = Math.min(count, Number(C)), [w, h] = cell.split('x').map(Number), [width, height] = size.split('x').map(Number);
if (close) { const [x, z, zoom] = close.split(',').map(Number); query.cam = `${x},${z}`; if (zoom) query.zoom = String(zoom); }
query.zoom ??= '7'; query.paused = video ? '0' : '1'; query.hud ??= video || shot ? '1' : '0';

const tmp = mkdtempSync(join(tmpdir(), 'bl-watch-')), began = Date.now(), errors = new Map(); let server, browser, closing;
/** Closes the browser, the server and the scratch folder, whatever happened. */
const finish = (code) => (closing ??= (async () => {
  clearTimeout(alarm); await Promise.race([browser?.close().catch(() => {}), new Promise((ok) => setTimeout(ok, 5000))]); await Promise.race([server?.close().catch(() => {}), new Promise((ok) => setTimeout(ok, 3000))]); process.exit(code);
})());
process.on('exit', () => rmSync(tmp, { recursive: true, force: true })); // last of all: the server still tidies its own cache while it closes
const alarm = setTimeout(() => { console.log(`gave up after ${timeout} seconds`); finish(1); }, Number(timeout) * 1000);
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { console.log('stopped.'); finish(130); });
for (const s of ['uncaughtException', 'unhandledRejection']) process.on(s, (e) => { console.log('failed:', String(e?.stack ?? e).slice(0, 900)); finish(1); });

/** Playwright films with its own copy of ffmpeg. Where that was never installed, lend it the one on this machine. */
const lendFfmpeg = () => {
  const list = JSON.parse(readFileSync(join(root, 'node_modules/playwright-core/browsers.json'), 'utf8')).browsers, rev = list.find((b) => b.name === 'ffmpeg').revision, name = process.platform === 'darwin' ? 'ffmpeg-mac' : 'ffmpeg-linux', home = process.env.HOME ?? '';
  const usual = process.env.PLAYWRIGHT_BROWSERS_PATH || (process.platform === 'darwin' ? join(home, 'Library/Caches/ms-playwright') : join(home, '.cache/ms-playwright')); if (existsSync(join(usual, `ffmpeg-${rev}`, name))) return true;
  const own = [...(process.env.PATH ?? '').split(delimiter), '/opt/homebrew/bin', '/usr/local/bin'].map((d) => join(d, 'ffmpeg')).find(existsSync); if (!own) return false;
  mkdirSync(join(tmp, 'pw', `ffmpeg-${rev}`), { recursive: true }); symlinkSync(own, join(tmp, 'pw', `ffmpeg-${rev}`, name)); process.env.PLAYWRIGHT_BROWSERS_PATH = join(tmp, 'pw'); return true;
};

const time = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`, list = (o) => Object.entries(o).filter(([, n]) => n).sort((p, q) => q[1] - p[1]).map(([k, n]) => `${k} ${n}`).join(', ') || 'none', at = (p) => `at ${p.x.toFixed(1)},${p.z.toFixed(1)}`;
let failed = 0;
try {
  if (video && !lendFfmpeg()) throw new Error('--video needs ffmpeg: brew install ffmpeg');
  const { gpuArgs } = await import('../scripts/chrome.mjs');
  const { chromium } = await import('playwright-core');
  // The server lives inside this process, so nothing is left behind. It does not watch files: someone else's edit must not reload the page half way through.
  server = await createServer({ root, configFile: join(root, 'vite.config.ts'), logLevel: 'error', clearScreen: false, cacheDir: join(tmp, 'vite'), optimizeDeps: { entries: ['dev/traffic.html'] }, server: { host: '127.0.0.1', port: 20000 + (process.pid % 20000), strictPort: false, hmr: false, open: false, watch: { ignored: ['**'] } } });
  await server.listen(); const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: [...gpuArgs, '--enable-unsafe-webgpu', '--autoplay-policy=no-user-gesture-required'] });
  const viewport = video || shot ? { width, height } : { width: 640, height: 400 }, context = await browser.newContext({ viewport, deviceScaleFactor: 1, ...(video ? { recordVideo: { dir: tmp, size: viewport } } : {}) }), page = await context.newPage();
  const oops = (t) => errors.set(t, (errors.get(t) ?? 0) + 1);
  page.on('console', (m) => { if (m.type() === 'error') oops(`console: ${m.text().slice(0, 500)}`); }); page.on('pageerror', (e) => { failed = 1; oops(`page: ${String(e.stack ?? e).slice(0, 700)}`); });
  await page.goto(`${base}dev/traffic.html?${new URLSearchParams(query)}`);
  await page.waitForFunction(() => window.__bl?.ready || window.__bl?.error, null, { timeout: Number(timeout) * 1000 });
  if (!(await page.evaluate(() => window.__bl.ready))) throw new Error(await page.evaluate(() => window.__bl.error));

  for (const n of await page.evaluate(() => window.__bl.notes())) console.log(`note: ${n}`);
  const title = Object.entries({ ...(query.at || query.cam ? {} : { at: 'station' }), ...query }).filter(([k]) => !['hud', 'paused'].includes(k)).map(([k, v]) => `${k} ${v}`).join('   ');
  if (out) await page.evaluate((o) => window.__bl.sheet.start(o), { cols, count, w, h, title });
  const from = await page.evaluate(() => window.__bl.world.time), broken = () => page.evaluate(() => window.__bl.error);
  for (let i = 1; i <= count && !(await broken()); i++) {
    if (video) await page.waitForFunction((t) => window.__bl.world.time >= t || window.__bl.error, from + i * every, { polling: 50, timeout: 0 }); else await page.evaluate((s) => window.__bl.advance(s), every);
    if (out) await page.evaluate(() => window.__bl.sheet.add());
  }
  if (await broken()) { failed = 1; oops(`the world stopped: ${(await broken()).slice(0, 900)}`); }

  const r = await page.evaluate(() => ({ stats: window.__bl.stats(), timing: window.__bl.timing(), waiting: window.__bl.waiting(20).slice(0, 6), problems: window.__bl.problems().map(({ kind, time, text, x, z }) => ({ kind, time, text, x, z })), map: window.__bl.map })), s = r.stats;
  const line = `${s.vehicles} vehicles, ${s.people} people   ${r.timing.average.toFixed(2)} ms a tick, worst ${r.timing.worst.toFixed(1)}   stopped over 20 s: ${s.stopped20}   seen going wrong: ${list(s.problems)}`;
  if (out) { await page.evaluate((t) => window.__bl.sheet.foot(t), line); mkdirSync(dirname(resolve(out)), { recursive: true }); writeFileSync(out, Buffer.from(await page.evaluate(() => window.__bl.sheet.png()), 'base64')); }
  if (js) console.log('eval:', JSON.stringify(await page.evaluate(js)));
  if (shot) { await page.waitForTimeout(400); mkdirSync(dirname(resolve(shot)), { recursive: true }); await page.screenshot({ path: shot }); }
  if (video) { const film = page.video(); await context.close(); mkdirSync(dirname(resolve(video)), { recursive: true }); await film.saveAs(video); }

  for (const [what, f] of [['sheet', out], ['page', shot], ['video', video]]) if (f) console.log(`${what}: ${f}`);
  console.log(`${r.map} map, ${time(s.time - from)} watched, ${((Date.now() - began) / 1000).toFixed(1)} s to make. It is ${s.clock}.`);
  console.log(`vehicles: ${s.vehicles} (${list(s.byKind)}). people: ${s.people}.`);
  console.log(`a tick: ${r.timing.average.toFixed(2)} ms on average, 95 in 100 under ${r.timing.p95.toFixed(1)}, worst ${r.timing.worst.toFixed(1)}, over ${r.timing.ticks} ticks.`);
  console.log(`stopped over 20 s: ${s.stopped20}${r.waiting.length ? `: ${r.waiting.map((v) => `${v.kind} ${v.id} ${v.seconds.toFixed(0)} s${v.why ? ` (${v.why})` : ''} ${at(v)}`).join('; ')}` : ''}`);
  if (list(s.why) !== 'none') console.log(`standing still because: ${list(s.why)}.`);
  console.log(`right now: ${s.overlaps} overlapping, ${s.underVehicle} people under a vehicle, ${s.offRoad} off the road.`);
  console.log(`since the start: ${list(s.problems)}. events: ${list(s.events)}.`);
  const kinds = new Map(); for (const p of r.problems) { const k = kinds.get(p.kind) ?? []; k.push(p); kinds.set(p.kind, k); }
  for (const [, v] of kinds) for (const p of v.slice(0, 4)) console.log(`  ${time(p.time)}  ${p.text}  ${at(p)}`);
  if (json) console.log('json:', JSON.stringify(r));
} catch (e) { failed = 1; if (!closing) console.log('failed:', String(e?.stack ?? e).slice(0, 1200)); }
if (closing) await closing;
for (const [t, n] of errors) console.log(`${n > 1 ? `${n}x ` : ''}${t}`); if (!errors.size) console.log('no console errors.');
await finish(failed);
