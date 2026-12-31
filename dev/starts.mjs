// Times first visits in very different streets, each in a browser that has never been here, from a server that behaves like GitHub Pages. Fails when one takes too long.
//   npm run release -- --out /tmp/release && node dev/starts.mjs --release /tmp/release        or, for dist/ after `npm run build`: node dev/starts.mjs
//   --limit 15    seconds to the first metre; a machine that is busy with other things needs more        --only front,leigh        --q high    holds the picture at one level
//   --again 1     and a second visit, a quarter of a minute later, when everything the sites have allowed to be kept is out of date        --h1 1    over HTTP/1.1, six files at a time
//   --cold 1      as on a computer that has never made our shaders: macOS keeps them for all programs, so on this one every start after the first is seconds too quick
//   --why 1       what was the last to arrive before the front page, and how long the line stood still        --mbit 40    a slower line
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { loadavg, tmpdir } from 'node:os';
import { join } from 'node:path';
import { options, ready, withChrome } from '../scripts/chrome.mjs';
import { fronted } from '../scripts/front.mjs';
import { padlock } from '../scripts/padlock.mjs';
import { published, sitesOf } from '../scripts/serve.mjs';

/** The front page as everybody meets it, somewhere different each time (`seed` holds it still), and streets that have been slow or have something heavy beside them. */
const PLACES = { front: 'seed=7', leigh: 'at=148,-2502', elephant: 'at=elephant', tower: 'at=tower-bridge', oxford: 'at=-1150,-1160,85', hut: 'at=hut' };
const o = options(), sites = o.release ? sitesOf(o.release) : undefined, /** Made for an address on Vercel: the page comes from there. */ front = o.release && o.front !== '0' && !!JSON.parse(readFileSync(join(o.release, 'manifest.json'), 'utf8')).front, limit = Number(o.limit ?? 15), mbit = Number(o.mbit ?? 0), { tls, args } = o.h1 ? { tls: null, args: [] } : padlock(), wait = (ms) => new Promise((go) => setTimeout(go, ms)), only = o.only?.split(',') ?? Object.keys(PLACES), s = (ms) => (ms / 1000).toFixed(1).padStart(5), mb = (n) => (n / 1e6).toFixed(1).padStart(5);

/** Runs in the page: every shader gets a number of its own at its end, too small to see, and is a new one to the system. */
const unseen = (salt) => {
  const P = WebGL2RenderingContext.prototype, { shaderSource, createShader } = P, kinds = new WeakMap(); P.createShader = function (k) { const x = createShader.call(this, k); if (x) kinds.set(x, k); return x; };
  P.shaderSource = function (x, t) { const out = kinds.get(x) === this.VERTEX_SHADER ? 'gl_Position' : /\bout\s+(?:(?:high|medium|low)p\s+)?vec4\s+(\w+)/.exec(t)?.[1], at = t.lastIndexOf('}'); return shaderSource.call(this, x, out && at > 0 ? `${t.slice(0, at)}${out}.x*=1.0+${salt};}${t.slice(at + 1)}` : t); };
};

async function start(name, { profile, again = false, port = 24000 + (process.pid % 9000) } = {}) {
  const asked = [], wire = [], notes = []; let began = 0; const now = () => Date.now() - began, out = { name, bytes: 0 };
  const how = { trip: (path) => { asked.push({ path, at: now() }); return false; }, sent: (site, path, bytes) => { out.bytes += bytes; wire.push({ path, bytes, at: now() }); } }, late = o.h1 && !mbit ? 0 : 40, server = await published({ port, ...(sites ? { sites } : {}), mbit, tls, late, ...(o.again ? { age: 12 } : {}), ...how }), door = front ? await fronted({ release: o.release, behind: server.url, port: port + 1, line: server.line, late, tls, ...how }) : null;
  try {
    await withChrome({ width: 1280, height: 720, args, profile, log: (t) => notes.push(t) }, async (page) => {
      if (o.cold) await page.addInitScript(unseen, (Math.random() * 1e-3 + 1e-6).toFixed(9)); began = Date.now(); await page.goto(`${(door ?? server).url}?${PLACES[name]}${o.q ? `&q=${o.q}` : ''}`); await ready(page, 90); out.ready = now(); out.first = out.bytes;
      await page.evaluate((title) => { const { x, z } = window.__bl.state().cab; window.__was = { x, z }; if (title) window.__bl.autopilot(true); }, name === 'front'); await page.keyboard.down('KeyW'); // the autopilot starts the evening; the foot goes down at once, whoever stands in front
      await page.waitForFunction(() => { const s = window.__bl.state(), c = s.cab, w = window.__was, d = Math.hypot(c.x - w.x, c.z - w.z); if (d > 40) window.__was = { x: c.x, z: c.z }; return s.phase !== 'title' && d > 1 && d <= 40; }, null, { timeout: 60000, polling: 50 }); out.metre = now(); if (o.again && !again) await wait(5000); /* time to put things away */
      Object.assign(out, await page.evaluate(() => ({ quality: window.__bl.session.stage.quality, gpu: window.__bl.gpu, street: window.__bl.state().street, marks: Object.fromEntries(performance.getEntriesByType('mark').filter((m) => m.name.startsWith('start-up ')).map((m) => [m.name.slice(9), Math.round(m.startTime)])) })));
    });
  } catch (e) { out.failed = String(e).slice(0, 300); } finally { await door?.stop(); await server.stop(); }
  out.stuck = notes.filter((n) => /stuck/.test(n)); out.slow = !!out.failed || out.metre > limit * 1000 || out.stuck.length > 0;
  console.log(`${out.slow ? 'SLOW' : 'ok  '} ${(again ? `${name} again` : name).padEnd(o.again ? 15 : 9)} front page ${s(out.ready ?? NaN)} s, ${mb(out.first ?? 0)} MB · first metre ${s(out.metre ?? NaN)} s, ${mb(out.bytes)} MB · ${out.quality ?? ''} ${out.street ?? ''} · ${Object.entries(out.marks ?? {}).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}`).join(', ')}${out.failed ? `\n     ${out.failed}` : ''}${out.stuck.map((t) => `\n     ${t.slice(0, 240)}`).join('')}`);
  if (o.why) {
    const before = wire.filter((w) => w.at < (out.ready ?? Infinity)).sort((a, b) => a.at - b.at), gaps = before.map((w, i) => ({ from: i ? before[i - 1].at : 0, to: w.at, path: w.path })).sort((a, b) => b.to - b.from - (a.to - a.from)).slice(0, 4), since = (path) => asked.find((a) => a.path === path)?.at ?? NaN;
    console.log(`     last to arrive: ${before.slice(-14).map((w) => `${w.path} (${(since(w.path) / 1000).toFixed(1)} to ${(w.at / 1000).toFixed(1)})`).join(', ')}`); console.log(`     quiet: ${gaps.map((g) => `${((g.to - g.from) / 1000).toFixed(1)} s before ${g.path} at ${(g.to / 1000).toFixed(1)}`).join(', ')}`);
    const by = {}; for (const w of before) { const k = w.path.startsWith('assets/') ? 'code' : w.path.split('/').slice(0, 2).join('/'); by[k] = (by[k] ?? 0) + w.bytes; } console.log(`     before the front page: ${Object.entries(by).sort((a, b) => b[1] - a[1]).filter(([, n]) => n > 5e4).map(([k, n]) => `${k} ${(n / 1e6).toFixed(1)}`).join(', ')}`); if (notes.length) console.log(`     the page said: ${[...new Set(notes)].slice(0, 5).join(' | ').slice(0, 700)}`);
  }
  return out;
}

const all = []; for (const name of only) { if (!PLACES[name]) throw new Error(`There is ${Object.keys(PLACES).join(', ')}`); if (!o.again) { all.push(await start(name)); continue; } const profile = mkdtempSync(join(tmpdir(), 'bl-starts-')); try { all.push(await start(name, { profile })); await wait(13000); all.push(await start(name, { profile, again: true })); } finally { rmSync(profile, { recursive: true, force: true }); } }
const gpu = all.find((r) => r.gpu)?.gpu; console.log(`${gpu ?? ''}; other work on this machine: ${loadavg()[0].toFixed(1)}`);
if (all.some((r) => r.slow)) { console.log(`Slower than ${limit} s, or stuck: ${all.filter((r) => r.slow).map((r) => r.name).join(', ')}`); process.exitCode = 1; }
