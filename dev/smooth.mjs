// Plays the published game from the first click on and writes down every picture that came late, with what the browser says held it up, and what the page weighs each minute.
//   npm run build && node dev/smooth.mjs --minutes 5        what lies in dist/        --release <folder>     a release, cut up and shared out as it is published
//   --minutes 60 --every 5     an hour, a line every five minutes: does the memory settle?        --q low       holds the picture at one level
//   --late 100    milliseconds from which a picture counts as late                                 --mbit 20     a slower line
//   --slow 3      the page's own thread is so many times slower, as on a cheap laptop
//   --size 1280x720 --scale 1  the window                                                          --shots dir   a picture now and then        --json out.json
//   --url '&time=13:00'        more for the address: then it starts there and not with the first night
// Other programs on the same machine make pictures late too: the last line says how busy it was.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { join } from 'node:path';
import { options, ready, withChrome } from '../scripts/chrome.mjs';
import { published, sitesOf } from '../scripts/serve.mjs';

const o = options(), minutes = Number(o.minutes ?? 5), every = Number(o.every ?? 1), late = Number(o.late ?? 100), [width, height] = (o.size ?? '1280x720').split('x').map(Number), wait = (ms) => new Promise((go) => setTimeout(go, ms)), notes = new Map(); let bytes = 0, from = Date.now();
const server = await published({ port: 24000 + (process.pid % 9000), ...(o.release ? { sites: sitesOf(o.release) } : {}), mbit: Number(o.mbit ?? 0), sent: (_, __, n) => { bytes += n; } }), rows = []; if (o.shots) mkdirSync(o.shots, { recursive: true });

/** Megabytes that a process holds. */
const holds = (pid) => { try { return Math.round(Number(execFileSync('ps', ['-o', 'rss=', '-p', String(pid)], { encoding: 'utf8' })) / 1024); } catch { return 0; } };

try {
  await withChrome({ width, height, scale: Number(o.scale ?? 1), args: ['--enable-logging=stderr', '--log-level=1'], log: (t) => { const k = t.trim().slice(0, 200); if (!notes.has(k)) console.log(`     at ${((Date.now() - from) / 60000).toFixed(1)} min the page says: ${k}`); notes.set(k, (notes.get(k) ?? 0) + 1); } }, async (page, { browser }) => {
    const cdp = await browser.browser()?.newBrowserCDPSession().catch(() => null) ?? await page.context().newCDPSession(page);
    const own = await page.context().newCDPSession(page); page.on('crash', () => console.log(`THE PAGE HAS CRASHED at ${((Date.now() - from) / 60000).toFixed(1)} min`));
    /** Everything the program holds: its objects, the browser's own for it, and its buffers, which `performance.memory` leaves out. */ const holdings = async (clean) => { try { if (clean) await own.send('HeapProfiler.collectGarbage'); const u = await own.send('Runtime.getHeapUsage'), m = (n) => Math.round((n ?? 0) / 1e6); return { objects: m(u.usedSize), browser: m(u.embedderHeapUsedSize), buffers: m(u.backingStorageSize) }; } catch { return { objects: 0, browser: 0, buffers: 0 }; } };
    const parts = async () => { try { const { processInfo } = await cdp.send('SystemInfo.getProcessInfo'); const of = (t) => Math.max(0, ...processInfo.filter((p) => p.type === t).map((p) => holds(p.id))); return { page: of('renderer'), chip: of('GPU') }; } catch { return { page: 0, chip: 0 }; } };
    await page.addInitScript(() => { window.__late = []; window.__slow = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 60) window.__slow.push({ at: e.startTime, ms: Math.round(e.duration), draw: Math.round(e.startTime + e.duration - (e.renderStart || e.startTime + e.duration)), scripts: e.scripts.filter((s) => s.duration > 8).map((s) => `${s.invoker.replace(/https?:\/\/\S*\//, '')} ${(s.sourceURL.split('/').pop() ?? '').replace(/-[\w-]{8}\.js.*/, '')}:${s.sourceFunctionName || s.sourceCharPosition} ${Math.round(s.duration)}`) }); }).observe({ type: 'long-animation-frame', buffered: true }); } catch { /* Not in this browser. */ } });
    if (o.slow) await own.send('Emulation.setCPUThrottlingRate', { rate: Number(o.slow) });
    await page.goto(`${server.url}?${o.q ? `q=${o.q}` : ''}${o.url ?? ''}`); await ready(page, 240); const start = await page.evaluate(() => Math.round(performance.now()) / 1000);
    await page.evaluate((limit) => {
      const s = window.__bl.session, frame = s.frame.bind(s), took = {}; let was = 0, cost = 0, last = {};
      /** How long each part of a picture takes, without the parts inside it that are timed as well. */ const open = []; const time = (name, of, key) => { const f = of?.[key]; if (typeof f !== 'function') return; of[key] = function (...a) { const t = performance.now(); open.push(0); try { return f.apply(this, a); } finally { const d = performance.now() - t, inside = open.pop(); took[name] = (took[name] ?? 0) + d - inside; if (open.length) open[open.length - 1] += d; } }; };
      const g = s.stage, c = g.city; for (const [n, of, k] of [['sim', s.stepper, 'advance'], ['pilot', s.bot, 'think'], ['camera', g, 'aim'], ['interface', s.o.ui, 'frame'], ['draw', g, 'draw'], ['sound', s.o.sound, 'frame'], ['people', g.people, 'update'], ['cab', g.cab, 'update'], ['traffic', g.traffic, 'update'], ['river', g.river, 'update'], ['furniture', g.furniture, 'update'], ['city', c, 'update'], ['tiles', c.tiles, 'update'], ['browse', c, 'browse'], ['render', c, 'render'], ['mirror', g.back, 'render'], ['save', s.game, 'save'], ['levels', s, 'ease']]) time(n, of, k);
      s.frame = (now, by) => { const t = performance.now(), curtain = document.body.classList.contains('arriving'); if (was && t - was > limit) window.__late.push({ at: t, gap: Math.round(t - was), own: Math.round(cost), parts: last, curtain, level: s.stage.quality, fresh: s.stage.city.renderer.info.programs?.length ?? 0 }); was = t; for (const k in took) took[k] = 0; frame(now, by); cost = performance.now() - t; last = Object.fromEntries(Object.entries(took).filter(([, v]) => v > 4).map(([k, v]) => [k, Math.round(v)])); };
      // Whose picture was empty when it was sent to the chip.
      const r = c.renderer, gl = r.getContext(), send = gl.texSubImage2D.bind(gl), rbd = r.renderBufferDirect.bind(r); let owner = null; window.__empty = [];
      r.renderBufferDirect = (cam, scene, geo, mat, obj, group) => { owner = [mat, obj, scene, geo]; rbd(cam, scene, geo, mat, obj, group); owner = null; };
      gl.texSubImage2D = (...a) => { const im = a[a.length - 1]; if (im && im.width === 0 && window.__empty.length < 40) { const l = []; let p = owner?.[1]; while (p && l.length < 7) { l.push(p.name || p.type); p = p.parent; } window.__empty.push(`${((performance.now() - window.__began) / 60000).toFixed(1)} min: ${im.constructor.name} ${owner?.[0].name || owner?.[0].type} of ${l.join('<')} into ${r.getRenderTarget()?.texture?.name || r.getRenderTarget()?.width} version ${owner?.[0].map?.version} ${owner?.[0].map?.constructor.name}`); } send(...a); };
      window.__began = performance.now(); window.__bl.autopilot(true);
    }, late);
    console.log(`front page after ${start} s. From the click on:`); from = Date.now(); let last = null, km = 0;
    for (let m = every; m <= minutes + 1e-6; m += every) {
      await wait(Math.max(0, from + m * 60000 - Date.now()));
      const p = await page.evaluate(() => { const b = window.__bl, f = b.perf(), t = b.state(), costs = b.session.costs.slice(-600), took = costs.reduce((a, c) => a + c.gap, 0); const empty = window.__empty.splice(0); const late = window.__late.splice(0), slow = window.__slow.splice(0); return { empty, late, slow, began: window.__began, now: performance.now(), perf: { fps: f.fps, p95: f.p95, cpu: f.cpuMs, gpu: f.gpuMs, level: f.level, scale: f.scale, every: f.every, crowd: f.crowd, heap: f.heapMB, geometries: f.geometries, textures: f.textures, programs: f.programs }, took, x: t.cab.x, z: t.cab.z, street: t.street, phase: t.phase, clock: t.clock.text }; }), mem = { ...(await parts()), ...(await holdings(minutes > 15)) };
      if (last) km += Math.hypot(p.x - last.x, p.z - last.z) / 1000; last = p; for (const e of p.empty) console.log(`     an empty picture: ${e}`); const row = { minute: m, ...p.perf, ...mem, mb: Math.round(bytes / 1e5) / 10, street: p.street, phase: p.phase, clock: p.clock, late: p.late.map((l) => ({ ...l, at: (l.at - p.began) / 1000, why: p.slow.filter((s) => s.at < l.at + 5 && s.at + s.ms > l.at - l.gap - 5) })) }; rows.push(row);
      const bad = row.late.filter((l) => !l.curtain); console.log(`${String(m).padStart(3)} min  ${p.perf.fps} fps (95 %: ${p.perf.p95} ms) cpu ${p.perf.cpu} gpu ${p.perf.gpu} · ${p.perf.level} x${p.perf.scale} /${p.perf.every} crowd ${p.perf.crowd} · objects ${mem.objects}, buffers ${mem.buffers}, browser ${mem.browser}, page ${mem.page}, chip ${mem.chip} MB · ${p.perf.geometries} shapes ${p.perf.textures} pictures ${p.perf.programs} shaders · ${row.mb} MB in · late ${bad.length}${bad.length ? `, worst ${Math.max(...bad.map((l) => l.gap))}` : ''}${row.late.length - bad.length ? ` (${row.late.length - bad.length} behind the curtain)` : ''} · ${p.phase} ${p.street} ${p.clock} · ${km.toFixed(2)} km`);
      if (o.shots) await page.screenshot({ path: join(o.shots, `minute-${m}.jpg`), type: 'jpeg', quality: 78 });
    }
    const all = rows.flatMap((r) => r.late).filter((l) => !l.curtain).sort((a, b) => b.gap - a.gap); console.log(`${all.length} pictures over ${late} ms in ${minutes} minutes; the worst:`);
    for (const l of all.slice(0, 14)) console.log(`  ${l.gap} ms at ${l.at.toFixed(1)} s (ours ${l.own}${Object.keys(l.parts).length ? `: ${Object.entries(l.parts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}` : ''}; ${l.level}, ${l.fresh} shaders): ${l.why.map((w) => `${w.ms} ms [${w.scripts.join('; ')}]`).join(' + ') || 'nothing of the page: the chip, or another program'}`);
    const gpu = await page.evaluate(() => window.__bl.gpu); console.log(`${gpu}; other work on this machine: ${loadavg()[0].toFixed(1)}`);
  });
} catch (e) { console.log(`FAILED ${String(e?.stack ?? e).slice(0, 500)}`); process.exitCode = 1; } finally { await server.stop(); if (o.json) writeFileSync(o.json, JSON.stringify(rows)); }
for (const [t, n] of [...notes].slice(0, 8)) console.log(`  ${n} x ${t}`);
