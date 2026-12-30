// Speed and memory of the city's pictures at the four streets the look is weighed at:
//   node dev/textures.mjs out/ [--q high] [--views old-compton,mall] [--when day,rain] [--frames 90] [--base http://...] [--close 1]
// Writes a picture of each view and prints one line of numbers: chip time (`clean`, see __bl.frames), memory on the chip by kind, download and seconds to the first picture.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { devServer, options, ready, withChrome } from '../scripts/chrome.mjs';

const VIEWS = {
  'old-compton': { x: -227, z: -1016.6, look: 56.5, eye: 1.5, pitch: 2.5, fov: 56 },
  mall: { x: -792.9, z: 231.4, look: 230.7, eye: 1.5, pitch: 3, fov: 56 },
  westminster: { x: 352.5, z: 329.2, look: 272.5, eye: 1.5, pitch: 3, fov: 56 },
  bishopsgate: { x: 3134, z: -1321, look: 30, eye: 1.5, pitch: 4, fov: 56 },
  // A metre or two from the wall and the ground: how sharp the materials are where the cab stops.
  'close-brick': { x: -227, z: -1016.6, look: 140, eye: 1.6, pitch: -4, fov: 30 },
  'close-road': { x: -227, z: -1016.6, look: 56.5, eye: 1.2, pitch: -28, fov: 50 },
};
const WHEN = { day: { month: 5, day: 16, time: '13:00', weather: 'cloudy' }, sun: { month: 5, day: 16, time: '15:00', weather: 'clear' }, rain: { month: 11, day: 14, time: '23:40', weather: 'rain' } };
// Any other place: --spot name:x,z,look,eye,pitch,fov (several with a space between).
const spots = (a) => { for (const t of (a ?? '').split(' ').filter(Boolean)) { const [name, v] = t.split(':'), [x, z, look, eye, pitch, fov] = v.split(',').map(Number); VIEWS[name] = { x, z, look, eye, pitch, fov }; } };
const [out = '/tmp/bl-textures', ...rest] = process.argv.slice(2), o = options(rest), q = o.q ?? 'high', views = (o.views ?? 'old-compton,mall,westminster,bishopsgate').split(','), when = (o.when ?? 'day,rain').split(',');
spots(o.spot); mkdirSync(out, { recursive: true });

/** Runs in the page before anything else: adds up every texture and render buffer the page asks the chip for. */
function count() {
  const P = WebGL2RenderingContext.prototype, held = new Map(), bound = new Map(), buffers = new Map(), kind = {}; let unit = 0, rb = null;
  const BPP = { 0x8058: 4, 0x8c43: 4, 0x8229: 1, 0x822b: 2, 0x881a: 8, 0x822f: 4, 0x822d: 2, 0x8c3a: 4, 0x8814: 16, 0x8230: 8, 0x822e: 4, 0x81a6: 4, 0x88f0: 4, 0x8cac: 4, 0x81a5: 2, 0x1908: 4, 0x1907: 3, 0x1903: 1, 0x8227: 2, 0x8d62: 2, 0x8059: 4, 0x8d7c: 4, 0x8d70: 16, 0x8236: 4 };
  const COMP = { 0x93d0: 1, 0x93b0: 1, 0x8e8d: 1, 0x8e8c: 1, 0x9275: .5, 0x9274: .5, 0x9279: 1, 0x9278: 1, 0x8c4c: .5, 0x83f0: .5, 0x8c4d: .5, 0x83f1: .5, 0x8c4f: 1, 0x83f3: 1, 0x9270: .5, 0x9272: 1, 0x8dbb: .5, 0x8dbd: 1 };
  const size = (f, w, h, d, l) => { let s = 0; for (let i = 0; i < l; i++) s += Math.max(1, w >> i) * Math.max(1, h >> i) * d * (COMP[f] ?? BPP[f] ?? 4); return s; };
  const now = (t) => bound.get(`${unit}:${t}`), put = (tex, bytes, what, whole = false) => { if (tex) held.set(tex, { bytes, what, whole }); };
  const wrap = (n, before) => { const f = P[n]; if (f) P[n] = function (...a) { before.apply(this, a); return f.apply(this, a); }; };
  wrap('activeTexture', (u) => { unit = u; }); wrap('bindTexture', (t, x) => { bound.set(`${unit}:${t === 0x8513 ? t : t}`, x); });
  wrap('texStorage2D', (t, l, f, w, h) => put(now(t), size(f, w, h, t === 0x8513 ? 6 : 1, l), `${w}x${h}`, true)); wrap('texStorage3D', (t, l, f, w, h, d) => put(now(t), size(f, w, h, d, l), `${w}x${h}x${d}${COMP[f] ? ' packed' : ''}`, true));
  wrap('texImage2D', function (t, l, f, w, h) { if (l) return; const src = typeof w === 'number' && arguments.length > 6 ? null : arguments[arguments.length - 1], W = src ? src.width : w, H = src ? src.height : h; put(now(t), size(f, W, H, 1, 1), `${W}x${H}`); });
  wrap('texImage3D', (t, l, f, w, h, d) => { if (!l) put(now(t), size(f, w, h, d, 1), `${w}x${h}x${d}`); });
  wrap('compressedTexImage2D', (t, l, f, w, h) => { const x = now(t), was = l ? held.get(x)?.bytes ?? 0 : 0; put(x, was + size(f, w, h, 1, 1), `${w}x${h} packed`); });
  wrap('generateMipmap', (t) => { const x = held.get(now(t)); if (x && !x.mips) { x.mips = true; if (!x.whole) x.bytes *= 4 / 3; } });
  wrap('deleteTexture', (x) => held.delete(x)); wrap('bindRenderbuffer', (t, x) => { rb = x; }); wrap('renderbufferStorage', (t, f, w, h) => put(rb, size(f, w, h, 1, 1), 'buffer')); wrap('renderbufferStorageMultisample', (t, s, f, w, h) => put(rb, s * size(f, w, h, 1, 1), 'buffer')); wrap('deleteRenderbuffer', (x) => held.delete(x));
  let vb = null; wrap('bindBuffer', (t, b) => { vb = b; }); wrap('bufferData', (t, d) => { if (vb) buffers.set(vb, typeof d === 'number' ? d : d?.byteLength ?? 0); }); wrap('deleteBuffer', (b) => buffers.delete(b));
  window.__chip = () => { const by = {}; let sum = 0; for (const { bytes, what } of held.values()) { sum += bytes; by[what] = (by[what] ?? 0) + bytes; } const mb = (n) => Math.round(n / 104857.6) / 10; return { textures: mb(sum), buffers: mb([...buffers.values()].reduce((a, b) => a + b, 0)), top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k}: ${mb(v)}`) }; };
  const gaps = []; let last = 0; const beat = (t) => { if (last) gaps.push([Math.round(t), Math.round(t - last)]); last = t; requestAnimationFrame(beat); }; requestAnimationFrame(beat); window.__gaps = gaps;
}

const server = o.base ? null : await devServer(), base = (o.base ?? server.url).replace(/\/$/, ''), lines = [];
try {
  await withChrome({ width: 1512, height: 982, scale: 1 }, async (page) => {
    await page.addInitScript(count);
    for (const v of views) for (const w of when) {
      let bytes = 0, pictures = 0; const seen = (r) => { const n = Number(r.headers()['content-length'] ?? 0); bytes += n; if (/textures\//.test(r.url())) pictures += n; }; page.on('response', seen);
      const t0 = Date.now(), query = { shot: 'soho-rain', dpr: '1.5', q, soft: '1', ...VIEWS[v], ...WHEN[w], ...(o.life ? { life: o.life } : { life: '0' }) };
      await page.goto(`${base}/?${new URLSearchParams(query)}`); await ready(page, 240); const first = (Date.now() - t0) / 1000, at = { bytes, pictures };
      await page.evaluate(() => { window.__bl.view.lib.rush?.(); }); await page.waitForFunction(() => !window.__bl.view.lib.busy, null, { timeout: 120000 }).catch(() => undefined); const sharp = (Date.now() - t0) / 1000; await page.waitForTimeout(2500); page.off('response', seen);
      const f = o.frames === '0' ? {} : (await page.evaluate((n) => window.__bl.frames(n), Number(o.frames ?? 90)))[0], chip = await page.evaluate(() => window.__chip()), gaps = await page.evaluate((since) => window.__gaps.filter(([t]) => t > since).map(([, g]) => g).sort((a, b) => b - a).slice(0, 5), first * 1000), gpu = await page.evaluate(() => [window.__bl.gpu, window.__bl.perf()]);
      await page.screenshot({ path: join(out, `${v}-${w}-${q}.png`) }); const row = { view: v, when: w, q, clean: f.clean, best: f.best, yard: f.yardMid, texturesMB: chip.textures, buffersMB: chip.buffers, firstS: first, sharpS: sharp, firstMB: Math.round(at.bytes / 1e5) / 10, firstTexMB: Math.round(at.pictures / 1e5) / 10, allMB: Math.round(bytes / 1e5) / 10, gaps, draws: gpu[1].draws, scale: gpu[1].scale };
      lines.push(row); console.log(JSON.stringify(row)); if (v === views[0] && w === when[0]) console.log(gpu[0], chip.top.join(' | '));
    }
  });
} finally { await server?.stop(); }
writeFileSync(join(out, `numbers-${q}.json`), JSON.stringify(lines, null, 1));
