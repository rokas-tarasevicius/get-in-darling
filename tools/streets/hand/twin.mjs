// The game's half of a survey's pairs: one page, a list of eyes. node tools/streets/hand/twin.mjs jobs.json, written by `survey twin`.
import { readFileSync } from 'node:fs';
import { devServer, ready, withChrome } from '../../../scripts/chrome.mjs';
const jobs = JSON.parse(readFileSync(process.argv[2], 'utf8')), server = await devServer();
try {
  await withChrome({ width: 1100, height: 1100 }, async (page) => {
    let last;
    for (const { q: asked, out } of jobs) {
      // 300 m of city are enough for a survey, look the same and take half the computing. Ask for more with `reach` and `radius`.
      const q = { reach: 300, radius: 300, ...asked };
      // Only position and bearing can change without loading a new shot.
      const { x, z, look, ...fixed } = q, setup = JSON.stringify(fixed);
      if (setup !== last) {
        await page.goto(`${server.url}?${new URLSearchParams(q)}`); await ready(page, 150);
        if (!last) console.log(await page.evaluate(() => window.__bl.gpu));
        last = setup;
      } else {
        await page.evaluate(([x, z, look]) => window.__bl.teleport(x, z, look), [x, z, look]);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      }
      await page.waitForTimeout(700); await page.screenshot({ path: out });
    }
  });
} finally { await server.stop(); }
process.exit(0);
