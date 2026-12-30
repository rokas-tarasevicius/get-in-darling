// Real GPU screenshots: npm run shot -- --at soho --time 23:40 --weather rain --out /tmp/x.png [--size 1600x900] [--wait 2] [--base http://...] [--eval "js"] [--timeout 60]
import { devServer, options, ready, withChrome } from './chrome.mjs';

const { out = '/tmp/shot.png', size = '1600x900', wait = '1.5', base, eval: js, timeout = '60', ...query } = options();
const [width, height] = size.split('x').map(Number);
const server = base ? null : await devServer();
try {
  await withChrome({ width, height, args: ['--enable-unsafe-webgpu'] }, async (page) => {
    page.on('pageerror', () => { process.exitCode = 1; });
    await page.goto(`${(base ?? server.url).replace(/\/$/, '')}/?${new URLSearchParams(query)}`);
    await ready(page, Number(timeout));
    if (js) console.log('eval:', JSON.stringify(await page.evaluate(js)));
    await page.waitForTimeout(Number(wait) * 1000);
    await page.screenshot({ path: out });
    console.log(out, JSON.stringify(await page.evaluate(() => ({ gpu: window.__bl.gpu, perf: window.__bl.perf?.() }))));
  });
} finally { await server?.stop(); }
