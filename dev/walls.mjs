// Pictures of walls and bridges from any place, day and night: node dev/walls.mjs views.json outDir [--only name,name] [--size 1200x750] [--base http://…]
// views.json: [{ "name": "…", "x": 0, "z": 0, "look": 90, "eye": 1.6, "pitch": 0, "fov": 75, "time": "12:00", "weather": "cloudy", "month": 6 }]
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { devServer, options, withChrome } from '../scripts/chrome.mjs';

const [file, out] = process.argv.slice(2), { only, size = '1200x750', base, cost } = options(), [width, height] = size.split('x').map(Number), want = only?.split(',');
const views = JSON.parse(readFileSync(file, 'utf8')).filter((v) => !want || want.some((w) => v.name.includes(w))); mkdirSync(out, { recursive: true });
const server = base ? null : await devServer();
try {
  await withChrome({ width, height }, async (page) => {
    await page.goto(`${(base ?? server.url).replace(/\/$/, '')}/dev/walls.html`); await page.waitForFunction(() => window.__walls, null, { timeout: 180000 });
    for (const v of views) { const t = Date.now(), s = await page.evaluate((e) => window.__walls.eye(e), v); await page.locator('canvas').screenshot({ path: join(out, `${v.name}.jpg`), type: 'jpeg', quality: 90 }); console.log(v.name, `${((Date.now() - t) / 1000).toFixed(1)}s`, JSON.stringify(s).slice(0, 400)); if (cost) console.log('  cost', JSON.stringify(await page.evaluate(() => window.__walls.cost()))); }
  });
} finally { await server?.stop(); }
