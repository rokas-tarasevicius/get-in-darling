// Walls that wear their photograph, seen from the middle of the road, for comparing two states of the pages:
//   node dev/worn.mjs out/ --x -384 --z -1150 [--n 6] [--when day] [--base http://...] [--spots out-before/spots.json]
// Without --spots it chooses walls near (x, z) by itself and writes down where it stood, so that the next run can stand in the same places.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { devServer, options, ready, withChrome } from '../scripts/chrome.mjs';

const [out = '/tmp/bl-worn', ...rest] = process.argv.slice(2), o = options(rest), n = Number(o.n ?? 6), WHEN = { day: { month: 5, day: 16, time: '13:00', weather: 'cloudy' }, night: { month: 11, day: 14, time: '21:40', weather: 'rain' } }[o.when ?? 'day'];
mkdirSync(out, { recursive: true }); const server = o.base ? null : await devServer(), base = (o.base ?? server.url).replace(/\/$/, '');
const open = async (page, at) => { await page.goto(`${base}/?${new URLSearchParams({ shot: 'soho-rain', dpr: '1.5', q: o.q ?? 'high', life: '0', eye: '1.7', pitch: '6', fov: '56', ...WHEN, ...at })}`); await ready(page, 240); await page.waitForFunction(() => { const w = window.__bl.view.tiles.wear; return !w.busy && !window.__bl.view.lib.busy; }, null, { timeout: 60000 }).catch(() => undefined); await page.waitForTimeout(2500); };
try {
  await withChrome({ width: 1512, height: 982 }, async (page) => {
    let spots = o.spots ? JSON.parse(readFileSync(o.spots, 'utf8')) : null;
    if (!spots) {
      await open(page, { x: o.x ?? -384, z: o.z ?? -1150, look: 0 }); const all = await page.evaluate(() => [...window.__bl.view.tiles.wear.walls.values()].map(({ p }) => ({ x: p.x, z: p.z, tx: p.tx, tz: p.tz, long: p.long / p.k, floors: p.patches.length })));
      const good = all.filter((w) => w.long > 5 && w.floors > 1).map((w) => ({ ...w, d: Math.hypot(w.x - Number(o.x ?? -384), w.z - Number(o.z ?? -1150)) })).sort((a, b) => a.d - b.d); spots = [];
      for (const w of good) { const x = w.x + (w.tx * w.long) / 2 - w.tz * 9, z = w.z + (w.tz * w.long) / 2 + w.tx * 9; if (spots.length < n && spots.every((s) => Math.hypot(s.x - x, s.z - z) > 14)) spots.push({ x: +x.toFixed(2), z: +z.toFixed(2), look: Math.round((Math.atan2(w.tz, w.tx) * 180) / Math.PI + 720) % 360 }); } writeFileSync(join(out, 'spots.json'), JSON.stringify(spots)); console.log(all.length, 'walls', JSON.stringify(spots));
    }
    for (const [i, s] of spots.entries()) { await open(page, s); await page.screenshot({ path: join(out, `${i}.jpg`), type: 'jpeg', quality: 92 }); console.log(i, JSON.stringify(await page.evaluate(() => window.__bl.view.tiles.wear.stats()))); }
  });
} finally { await server?.stop(); }
