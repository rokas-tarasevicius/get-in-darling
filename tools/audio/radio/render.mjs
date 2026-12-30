/**
 * Records what a player would hear, in a real browser, faster than life.
 *
 *   node tools/audio/radio/render.mjs out.wav --station flat94 --seconds 120 --month 4 --weather rain [--base http://…/] [--voices http://…/] [--browser chrome|firefox|webkit] [--script "if (t > 20) m.speaking = true"]
 *
 * Writes out.wav and out.json (the running order and captions, with times).
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createWriteStream, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import * as pw from 'playwright-core';

const [out, ...rest] = process.argv.slice(2), a = {}; for (let i = 0; i < rest.length; i += 2) a[rest[i].replace(/^--/, '')] = rest[i + 1];
const { browser: kind = 'chrome', files, ...opts } = a, page0 = {}; for (const k of ['base', 'voices']) if (opts[k]) { page0[k] = opts[k]; delete opts[k]; }
for (const k of ['seconds', 'step', 'rate', 'seed', 'month', 'hour', 'speed', 'volume']) if (opts[k]) opts[k] = Number(opts[k]); for (const k of ['at', 'heard']) if (opts[k]) opts[k] = JSON.parse(opts[k]); for (const k of ['lite', 'readAlong', 'wait', 'live']) if (opts[k]) opts[k] = opts[k] === 'true';
// Takes the finished sound, and hands out a folder of test files (`--files /tmp/x` is served at /files/).
const inbox = createServer((q, r) => {
  r.setHeader('Access-Control-Allow-Origin', '*'); r.setHeader('Access-Control-Allow-Private-Network', 'true'); if (q.method === 'OPTIONS') return r.end();
  if (q.method === 'POST') return q.pipe(createWriteStream(out)).on('finish', () => r.end('ok'));
  try { const f = join(files ?? '/nonexistent', normalize(decodeURIComponent(q.url.replace(/^\/files\//, '')))); statSync(f); r.end(readFileSync(f)); } catch { r.statusCode = 404; r.end(); }
});
await new Promise((ok) => inbox.listen(0, '127.0.0.1', ok)); const box = `http://127.0.0.1:${inbox.address().port}`;
if (files) { page0.base ??= `${box}/files/records/`; page0.voices ??= `${box}/files/voices/`; }
const vite = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(21000 + (process.pid % 20000))], { stdio: ['ignore', 'pipe', 'inherit'] });
const url = await new Promise((ok, no) => { vite.stdout.on('data', (d) => { const m = String(d).replace(/\x1b\[[0-9;]*m/g, '').match(/http:\/\/127\.0\.0\.1:\d+/); if (m) ok(m[0]); }); setTimeout(() => no(new Error('dev server did not start')), 30000); });
const browser = await (kind === 'chrome' ? pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] }) : pw[kind].launch({ headless: true, ...(kind === 'firefox' ? { firefoxUserPrefs: { 'media.autoplay.default': 0, 'media.autoplay.blocking_policy': 0 } } : {}) })); let code = 0;
try {
  const page = await browser.newPage(); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`console ${m.type()}:`, m.text().slice(0, 300)); }); page.on('pageerror', (e) => { code = 1; console.log('page error:', String(e).slice(0, 500)); });
  await page.goto(`${url}/dev/radio.html?${new URLSearchParams(page0)}`); await page.waitForFunction(() => window.__bl?.ready, null, { timeout: 30000 }); const t0 = Date.now();
  const res = await page.evaluate(async ({ opts, box }) => { const { wav, ...r } = await window.renderRadio(opts); await fetch(box, { method: 'POST', body: wav }); return r; }, { opts, box });
  writeFileSync(out.replace(/\.wav$/, '.json'), JSON.stringify(res)); console.log(`${out}: ${res.seconds}s of radio in ${((Date.now() - t0) / 1000).toFixed(1)}s, ${res.over} samples over full scale, ${res.order.length} segments, ${res.captions.length} captions (${kind})`);
} catch (e) { code = 1; console.log('failed:', String(e).slice(0, 800)); } finally { await browser.close(); vite.kill(); inbox.close(); }
process.exit(code);
