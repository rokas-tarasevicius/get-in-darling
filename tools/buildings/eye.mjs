// The eye of the card line: one Chrome that stays open and draws buildings from their cards. `card submit` and the preparer ask it over a socket.
//   node tools/buildings/eye.mjs <socket>        one JSON line in: { x, z, radius, cards, eyes: [{ x, y, z, look, pitch, fov }], out: ['/…/a.jpg'] }, one line back: { ok, ms } or { error }
//   { renew: true } takes in new code, { forget: true } newly landed cards.
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { createServer as vite } from 'vite';
import { withChrome } from '../../scripts/chrome.mjs';

const at = process.argv[2]; if (!at) { console.error('Which socket?'); process.exit(2); } if (existsSync(at)) rmSync(at);
// A server of its own that does not watch the files: a landing must not pull the page away under a picture.
const serve = async () => { const s = await vite({ server: { host: '127.0.0.1', port: 20000 + (process.pid * 7 + Math.floor(performance.now())) % 20000, hmr: false, watch: null }, logLevel: 'error' }); await s.listen(); return { url: s.resolvedUrls.local[0], stop: () => s.close() }; };
let dev = await serve(), turn = Promise.resolve(), n = 0; const stop = new Promise((f) => { process.on('SIGTERM', f); process.on('SIGINT', f); }), now = () => new Date().toTimeString().slice(0, 8);
await withChrome({ width: 820, height: 820, log: (t) => { if (!/shot:|preload is stuck/.test(t)) console.log(t.slice(0, 300)); } }, async (page) => {
  page.on('console', (m) => { if (m.text().startsWith('shot:')) console.log(now(), m.text()); });
  await page.route('**/map/cards/**', (r) => (r.request().url().endsWith('?page') ? r.continue() : r.abort())); // the workers must not lay the landed cards on top
  const open = async () => { await page.goto(`${dev.url}dev/cards.html`); await page.waitForFunction(() => window.__cards, null, { timeout: 240000 }); console.log(now(), 'open', await page.evaluate(() => window.__cards.gpu)); }; await open();
  const shoot = (q, wait) => Promise.race([page.evaluate((a) => window.__cards.shoot(a), q), new Promise((_, no) => setTimeout(() => no(new Error(`the picture took more than ${wait / 1000} s`)), wait))]);
  const draw = async (q) => {
    const t = Date.now(); if (q.renew) { const old = dev; dev = await serve(); await open(); await old.stop(); return { ok: 0, ms: Date.now() - t }; } if (q.forget) { await page.evaluate(() => window.__cards.forget()); return { ok: 0, ms: 0 }; } if (++n % 300 === 0) await open();
    let l; try { l = await shoot(q, 50000); } catch (e) { console.log(now(), 'again after:', String(e.message).slice(0, 160)); await open(); l = await shoot(q, 50000); }
    l.forEach((d, i) => q.out?.[i] && writeFileSync(q.out[i], Buffer.from(d.slice(d.indexOf(',') + 1), 'base64'))); if (!l.length) throw new Error('no map there'); return { ok: l.length, ms: Date.now() - t };
  };
  const server = createServer({ allowHalfOpen: true }, (s) => { let text = ''; s.on('error', () => {}); s.on('data', (d) => (text += d)); s.on('end', () => { turn = turn.then(async () => { if (s.destroyed) return; let a; try { a = await draw(JSON.parse(text)); } catch (e) { a = { error: String(e.message ?? e).slice(0, 300) }; console.log(now(), 'error', a.error); if (/closed|crash/i.test(a.error)) process.exit(3); } s.end(`${JSON.stringify(a)}\n`); }); }); });
  server.listen(at, () => console.log(now(), 'listening', at)); await stop; server.close();
});
await dev.stop(); rmSync(at, { force: true }); process.exit(0);
