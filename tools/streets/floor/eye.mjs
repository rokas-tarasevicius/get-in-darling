// The browser's half of eye.py: one picture for each view of a job file, with the pages of a folder in place of the ones in the repository.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { devServer, ready, withChrome } from '../../../scripts/chrome.mjs';

const job = JSON.parse(readFileSync(process.argv[2], 'utf8')), server = await devServer();
try {
  await withChrome({ width: job.width, height: job.height }, async (page) => {
    await page.route('**/textures/floor/**', (r) => { const f = join(job.pages, new URL(r.request().url()).pathname.split('/textures/floor/')[1]); return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: f.endsWith('.json') ? 'application/json' : f.endsWith('.webp') ? 'image/webp' : 'image/ktx2' }) : r.fulfill({ status: 404 }); });
    const [first] = job.views, common = { shot: 'soho-rain', eye: 1.55, pitch: -4, fov: 56, month: 6, day: 16, time: job.time, weather: job.weather, life: 0, parked: 0, dpr: 1 };
    await page.goto(`${server.url.replace(/\/$/, '')}/?${new URLSearchParams({ ...common, x: first.x, z: first.z, look: first.look })}`); await ready(page, 240); console.log(await page.evaluate(() => window.__bl.gpu));
    for (const [i, v] of job.views.entries()) {
      await page.evaluate(async (v) => { await window.__bl.teleport(v.x, v.z, v.look); await window.__bl.view.sharp; }, v); await page.waitForTimeout(1500);
      await page.screenshot({ path: join(job.out, `${i}-real.png`) });
      if (job.both) { await page.evaluate(() => { const u = window.__bl.U.uLaid; window.__bl.laid = u.value; Object.defineProperty(u, 'value', { configurable: true, get: () => 0, set: () => undefined }); }); await page.waitForTimeout(300); await page.screenshot({ path: join(job.out, `${i}-drawn.png`) }); await page.evaluate(() => { const u = window.__bl.U.uLaid; delete u.value; u.value = window.__bl.laid; }); }
    }
  });
} finally { await server.stop(); }
process.exit(0);
