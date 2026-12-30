// Plays a whole shift with the real game rules into a file, with nobody at the wheel, and writes down what could be heard thirty times a second.
//   node tools/audio/shift.mjs --month 1 --half night --seconds 900 --out data/work/mix/jan-night
//   --cruise 480 (minutes past midnight, instead of the story)  --weather storm  --hails 3  --seed 7  --station flat94  --radio 0 (none) or seconds on each station
//   --camera driver  --pauses 60,200  --quiet 1  --start hut (or arch)  --at tower-bridge  --ride code-five
// Then: python3 tools/audio/listen.py data/work/mix/jan-night
import { mkdirSync, openSync, writeSync, closeSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { devServer, options, withChrome } from '../../scripts/chrome.mjs';

const o = options(), out = resolve(o.out ?? `data/work/mix/${o.month ?? 1}-${o.half ?? 'night'}`), server = o.base ? null : await devServer(); mkdirSync(dirname(out), { recursive: true });
const want = { month: Number(o.month ?? 1), half: o.half ?? 'night', seconds: Number(o.seconds ?? 600), hails: Number(o.hails ?? 3), seed: Number(o.seed ?? 7), weather: o.weather, station: o.station, camera: o.camera, quiet: !!o.quiet, start: o.start, at: o.at, ride: o.ride, ...(o.cruise ? { cruise: Number(o.cruise) } : {}), ...(o.radio ? { radio: Number(o.radio) } : {}), pauses: (o.pauses ?? '').split(',').filter(Boolean).map(Number) };
try {
  await withChrome({ args: ['--mute-audio'], width: 640, height: 400 }, async (page) => {
    page.on('console', (m) => { if (m.type() === 'info') console.log(' ', m.text()); });
    // Somebody may save a file meanwhile, and the page must not start again because of it.
    await page.route('**/@vite/client', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const createHotContext = () => ({ accept() {}, dispose() {}, prune() {}, on() {}, data: {} }), updateStyle = () => {}, removeStyle = () => {}, injectQuery = (u) => u;' }));
    // Any page of ours will do to stand on: one that starts nothing by itself.
    await page.goto(new URL('dev/audio.html?render=1', o.base ?? server.url).href); const began = Date.now();
    const r = await page.evaluate(async (q) => { window.mix = await import('/tools/audio/shift.ts'); return window.mix.shift(q); }, want);
    const f = openSync(`${out}.wav`, 'w'), n = Math.round(r.seconds * r.rate) * 4, h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + n, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(r.rate, 24); h.writeUInt32LE(r.rate * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(n, 40); writeSync(f, h);
    for (let t = 0; t < r.seconds; t += 20) writeSync(f, Buffer.from(await page.evaluate(([a, b]) => window.mix.take(a, b), [t, t + 20]), 'base64')); closeSync(f);
    writeFileSync(`${out}.json`, JSON.stringify({ want, ...r })); console.log(`${out}.wav: ${Math.round(r.seconds)} s in ${Math.round((Date.now() - began) / 1000)} s`, JSON.stringify({ ...r.notes, columns: undefined }));
  });
} finally { await server?.stop(); }
