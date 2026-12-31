// The front page in every size it has to work in, as a new visitor meets it and at other hours: node dev/title.mjs --out /tmp/title [--sizes 1440x900,844x390] [--when first,day,night] [--q high] [--touch] [--scale 2] [--eval "js"]
import { mkdirSync } from 'node:fs';
import { devServer, options, ready, withChrome } from '../scripts/chrome.mjs';

const o = options(), out = o.out ?? '/tmp/title', sizes = (o.sizes ?? '1440x900,1920x1080,844x390,390x844').split(','), when = (o.when ?? 'first,night').split(','), server = o.base ? null : await devServer(); mkdirSync(out, { recursive: true });
/** The first morning as it is, and other hours for whoever carries on. */
const TIMES = { first: null, night: { month: 11, time: '21:20', weather: 'rain' }, day: { month: 5, time: '10:20', weather: 'cloudy' }, dusk: { month: 6, time: '21:20', weather: 'clear' } };
try {
  const [w, h] = sizes[0].split('x').map(Number);
  await withChrome({ width: w, height: h, touch: !!o.touch, scale: Number(o.scale ?? 1) }, async (page) => {
    await page.goto(`${o.base ?? server.url}?${new URLSearchParams({ clean: '1', ...(o.q ? { q: o.q } : {}) })}`); await ready(page, 240); console.log(JSON.stringify(await page.evaluate(() => [window.__bl.gpu, window.__bl.session.stage.quality, window.__bl.state().street]))); await page.waitForTimeout(6000);
    for (const t of when) {
      const at = TIMES[t]; if (at) { await page.evaluate((x) => { window.__bl.setMonth(x.month); window.__bl.setTime(x.time); window.__bl.setWeather(x.weather); }, at); await page.waitForTimeout(3500); }
      for (const s of sizes) { const [width, height] = s.split('x').map(Number); await page.setViewportSize({ width, height }); if (o.eval) console.log('eval:', JSON.stringify(await page.evaluate(o.eval))); await page.waitForTimeout(1600); await page.screenshot({ path: `${out}/${t}-${s}.png` }); console.log(`${out}/${t}-${s}.png`); }
    }
  });
} finally { await server?.stop(); }
