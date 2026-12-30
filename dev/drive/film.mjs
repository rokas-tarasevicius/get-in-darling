// Films manoeuvres in real Chrome and lays the frames out on one sheet, the same every time.
//   node dev/drive/film.mjs <take>[:place[:to]][@camera[@weather]][,...] [--cam chase] [--game "time=23:40&month=11&q=high"] [--size 960x540] [--cols 4] [--every 0.25] [--out /tmp/bl-film] [--weather rain] [--q "power=2&grip=1.4"]
// --game films the real game, at real places, instead of the drive page. `go:ritz` holds W from the Ritz, `tour:ritz:big-ben` has the bot drive there.
// Takes are below: where to start, which keys go down and up and when, and how long to watch.
import { mkdirSync, writeFileSync } from 'node:fs';
import { gpuArgs } from '../../scripts/chrome.mjs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const W = 'KeyW', A = 'KeyA', S = 'KeyS', D = 'KeyD', SPACE = 'Space', SAVOY = 'ShiftLeft';
const tap = (code, from, to) => [[from, code, true], [to, code, false]];
export const TAKES = {
  launch: { at: '-225,-52,90', seconds: 5, keys: tap(W, 0.2, 9) },
  brake: { at: '-225,-52,90', seconds: 6.5, from: 3, keys: [...tap(W, 0.2, 4), ...tap(S, 4, 9)] },
  corner: { at: '-120,-46,270', seconds: 7.5, from: 2, keys: [...tap(W, 0.2, 2.2), ...tap(S, 2.2, 2.75), ...tap(A, 2.7, 3.9), ...tap(W, 3.5, 9)] },
  savoy: { at: '60,-54,270', seconds: 5, keys: [...tap(W, 0.1, 1.3), ...tap(SAVOY, 1.3, 3.8), ...tap(W, 3.7, 9)] },
  savoynarrow: { at: '-110,-140,90', seconds: 5.5, keys: [...tap(W, 0.1, 1.1), ...tap(SAVOY, 1.1, 4.2), ...tap(W, 4.2, 9)] },
  handbrake: { at: '-225,-52,90', seconds: 6.5, from: 2.6, keys: [...tap(W, 0.2, 2.9), ...tap(D, 2.8, 3.75), ...tap(SPACE, 2.95, 3.6), ...tap(W, 3.6, 9)] },
  slalom: { at: '-225,-52,90', seconds: 9, from: 2, keys: [...tap(W, 0.2, 9), ...tap(D, 2.2, 2.5), ...tap(A, 2.8, 3.3), ...tap(D, 3.7, 4.2), ...tap(A, 4.6, 5.1), ...tap(D, 5.5, 6)] },
  kerb: { at: '-30,-52,90', seconds: 4.5, from: 1, keys: [...tap(W, 0.2, 9), ...tap(A, 1.4, 1.75), ...tap(D, 2, 2.4)] },
  bridge: { at: '52.8,-30,180', seconds: 12, from: 1.5, keys: tap(W, 0.2, 12) },
  under: { at: '-20,38,90', seconds: 9, from: 1, keys: tap(W, 0.2, 9) },
  alley: { at: '-107,-110,180', seconds: 6, keys: tap(W, 0.2, 9) },
  mews: { at: '-188,120,0', seconds: 9, keys: [...tap(W, 0.2, 1.5), ...tap(SAVOY, 2, 5.5), ...tap(W, 5.6, 9)] },
  wall: { at: '-100,-46,270', seconds: 6, from: 1, keys: [...tap(W, 0.2, 4), ...tap(D, 1.6, 2.6), ...tap(S, 4, 6)] },
  straight: { at: '-225,-52,90', seconds: 9, from: 1, keys: [...tap(W, 0.2, 2.35), ...tap(W, 2.9, 3.05), ...tap(W, 3.6, 3.75), ...tap(W, 4.3, 4.45), ...tap(W, 5, 5.15), ...tap(W, 5.7, 5.85), ...tap(W, 6.4, 6.55), ...tap(W, 7.1, 7.25), ...tap(W, 7.8, 7.95)] },
  // Real streets: add --q map=real.
  brewer: { at: 'brewer-street', seconds: 9, keys: tap(W, 0.2, 9) },
  brewersavoy: { at: 'brewer-street', seconds: 6, keys: [...tap(W, 0.2, 1.4), ...tap(SAVOY, 1.4, 4.6), ...tap(W, 4.7, 9)] },
  compton: { at: 'old-compton-street', seconds: 11, keys: [...tap(W, 0.2, 2), ...tap(SAVOY, 2, 9), ...tap(W, 9.1, 12)] },
  circus: { at: 'cambridge-circus', seconds: 8, keys: [...tap(W, 0.2, 2.8), ...tap(D, 2.7, 3.6), ...tap(SPACE, 2.85, 3.4), ...tap(W, 3.5, 9)] },
  piccadilly: { at: 'piccadilly-circus', seconds: 9, keys: tap(W, 0.2, 9) },
  thesavoy: { at: 'savoy', seconds: 7, keys: [...tap(W, 0.2, 1.2), ...tap(SAVOY, 1.2, 5), ...tap(W, 5, 9)] },
  go: { at: 'soho-square', seconds: 9, keys: tap(W, 0.2, 9) },
  tour: { at: 'soho-square', to: 'big-ben', seconds: 24, keys: [] },
};
/** Runs in the page: gives the real game the same handles as the drive page. */
function gameDriver() {
  const bl = window.__bl, s = bl.session, canvas = document.getElementById('view'), shots = [], log = [], w = () => s.world;
  for (const k of ['collision', 'savoyTurn', 'bump', 'rescued', 'redLight', 'airborne', 'nearMiss']) w().on(k, (e) => log.push({ t: +w().time.toFixed(2), what: `${k} ${Math.round((e.impulse ?? e.seconds ?? e.g ?? e.distance ?? 0) * 100) / 100}` }));
  const key = (code, down) => { const t = document.body; t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true })); };
  window.__drive = {
    log, get rig() { return s.stage.rig; },
    async go(at, cam, weather, to, hurry) {
      window.dispatchEvent(new Event('blur')); s.bot.on = false; const n = String(at).split(',').map(Number); await (n.length > 1 ? bl.teleport(n[0], n[1], (n[2] ?? 0) * Math.PI / 180) : bl.teleport(at)); bl.setWeather(weather, 0); bl.setCamera(cam === 'driver' ? 'seat' : cam); for (let i = 0; i < 40; i++) bl.step(1 / 60); log.length = 0;
      if (to) { const { createDriver } = await import('/src/sim/driver.ts'), d = createDriver(w(), { hurry }), end = w().map.places.find((p) => p.id === to); if (!end || !d.goTo(end)) throw new Error(`no way to ${to}`); s.bot.on = true; s.bot.drive = () => d.drive(); s.bot.think = () => {}; }
    },
    play(seconds, o) { const n = Math.round(seconds * 60), keys = [...(o.keys ?? [])]; for (let i = 0; i < n; i++) { while (keys.length && keys[0][0] <= i / 60 + 1e-6) { const [, c, d] = keys.shift(); key(c, d); } bl.step(1 / 60); o.each?.(); } },
    state() { const c = w().cab; return { mph: +(c.speed * 2.23694).toFixed(1), heading: +(c.heading * 57.29578).toFixed(1), slip: +c.slip.toFixed(2), gLat: +c.gLat.toFixed(2), gLong: +c.gLong.toFixed(2), comfort: +c.comfort.toFixed(2) }; },
    shot(caption, width = 480) { const h = Math.round((width * canvas.height) / canvas.width), c = document.createElement('canvas'); c.width = width; c.height = h; bl.step(1e-4); const g = c.getContext('2d'); g.drawImage(canvas, 0, 0, width, h); g.font = `600 ${Math.round(width / 30)}px system-ui`; g.fillStyle = '#fff'; g.shadowColor = '#000'; g.shadowBlur = 4; g.fillText(caption, 8, h - 9); shots.push(c); },
    sheet(cols = 4) { const a = shots[0].width, h = shots[0].height, c = document.createElement('canvas'); c.width = cols * (a + 4) + 4; c.height = Math.ceil(shots.length / cols) * (h + 4) + 4; const g = c.getContext('2d'); g.fillStyle = '#16181b'; g.fillRect(0, 0, c.width, c.height); shots.splice(0).forEach((q, i) => g.drawImage(q, 4 + (i % cols) * (a + 4), 4 + Math.floor(i / cols) * (h + 4))); return c.toDataURL('image/jpeg', 0.88); },
  };
}
const args = {}, names = []; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) args[a.slice(2)] = process.argv[++i]; else names.push(...a.split(',')); }
const [width, height] = (args.size ?? '960x540').split('x').map(Number), out = args.out ?? '/tmp/bl-film', cols = Number(args.cols ?? 4), every = Number(args.every ?? 0.4); mkdirSync(out, { recursive: true });
// Our own server with nothing watched: a file saved by someone else must not reload the page half way through a take.
let server, base = args.base; if (!base) { server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 20000 + (process.pid % 20000), hmr: false, watch: null } }); await server.listen(); base = `http://127.0.0.1:${server.config.server.port}`; }
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [...gpuArgs] }); let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 300)); }); page.on('pageerror', (e) => { bad = 1; console.log('page error:', String(e).slice(0, 600)); });
  let opened = false, stale = false; page.on('response', (r) => { if (r.status() === 504) stale = true; });
  /** Opens a page and waits for it. After new packages the server first rebuilds its cache, and a page that came too early has to be loaded again. */
  const open = async (url, ready) => { for (let go = 0; ; go++) { stale = false; await page.goto(url); try { await page.waitForFunction((r) => !!Function(`return ${r}`)(), ready, { timeout: go ? 70000 : 25000 }); return; } catch (e) { if (go || !stale) { if (go) throw e; await page.waitForFunction((r) => !!Function(`return ${r}`)(), ready, { timeout: 50000 }); return; } } } };
  for (const wanted of names) {
    const [spec, cam = args.cam ?? 'chase', weather = args.weather ?? 'cloudy'] = wanted.split('@'), [name, place, to] = spec.split(':'), t = TAKES[name] && { ...TAKES[name], ...(place && { at: place }), ...(to && { to }), ...(args.seconds && { seconds: Number(args.seconds) }), ...(args.from && { from: Number(args.from) }) }; if (!t) { console.log('no such take:', name, 'try', Object.keys(TAKES).join(' ')); continue; }
    if (args.game !== undefined && !opened) { await open(`${base}/?at=${encodeURIComponent(t.at)}&clock=manual&clean&hud=0&crowd=0.6&${args.game}`, 'window.__bl?.ready'); await page.evaluate(gameDriver); opened = true; }
    if (!opened) { await open(`${base}/dev/drive.html?film=1${args.q ? '&' + args.q : ''}`, 'window.__drive?.ready'); opened = true; }
    await page.evaluate((a) => window.__drive.go(...a), [t.at, cam, weather, t.to, Number(args.hurry ?? 0.5)]);
    t.keys.sort((a, b) => a[0] - b[0]);
    const { rows, image } = await page.evaluate(([t, every, cols, w]) => {
      const d = window.__drive, rows = []; let at = 0;
      // Whole ticks throughout, or a key press that falls between two of them is lost.
      for (let next = Math.round((t.from ?? 0) * 60); next <= t.seconds * 60; next += Math.round(every * 60)) {
        const to = next || 1, from = at; let turn = 0, h = d.rig.pose.heading, jerk = 0, was = 0;
        d.play((to - from) / 60, { keys: t.keys.map((k) => [Math.round(k[0] * 60), k[1], k[2]]).filter((k) => k[0] >= from && k[0] < to).map((k) => [(k[0] - from) / 60, k[1], k[2]]), each: () => { const p = d.rig.pose; let a = p.heading - h; a = Math.atan2(Math.sin(a), Math.cos(a)) * 60; h = p.heading; turn = Math.max(turn, Math.abs(a)); jerk = Math.max(jerk, Math.abs(a - was) * 60); was = a; } });
        at = to; const s = d.state(); d.shot(`${(to / 60).toFixed(1)}s  ${Math.round(s.mph)} mph  ${s.gLat ? `${Math.abs(s.gLat).toFixed(2)}g across ` : ''}${s.slip > 0.15 ? 'sliding' : ''}`, w); rows.push({ at: to / 60, ...s, turn, log: d.log.splice(0).map((l) => `${l.t} ${l.what}`) });
      }
      return { rows, image: d.sheet(cols) };
    }, [t, every, cols, Number(args.w ?? 480)]);
    for (const s of rows) console.log(name.padEnd(11), `${s.at.toFixed(2)}s`, `${String(s.mph).padStart(5)} mph`, `heading ${String(s.heading).padStart(6)}`, `slip ${s.slip.toFixed(2)}`, `along ${s.gLong} across ${s.gLat}`, `camera ${s.turn.toFixed(2)} rad/s`, `comfort ${s.comfort}`, s.log.join('; '));
    const sheet = `${out}/${wanted.replaceAll(/[@:,]/g, '-')}.jpg`; writeFileSync(sheet, Buffer.from(image.split(',')[1], 'base64')); console.log(sheet);
  }
} catch (e) { bad = 1; console.log('failed:', String(e).slice(0, 700)); } finally { await browser.close(); await server?.close(); }
process.exit(bad);
