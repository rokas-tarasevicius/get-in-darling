// The picture that stands beside a link to the game: the front page itself, the name beside the cab, taken twice as large and brought down. public/share.jpg, 1200 x 630.
//   npm run poster [-- --out /tmp/x.jpg] [--wait 12] [--base http://…]
// Take it again whenever the name, the cab or the light has changed, and look at it before it lands: now and then somebody walks through.
import { writeFileSync } from 'node:fs';
import { devServer, options, ready, withChrome } from './chrome.mjs';

const o = options(), out = o.out ?? new URL('../public/share.jpg', import.meta.url).pathname, server = o.base ? null : await devServer();
try {
  await withChrome({ width: 1200, height: 630, scale: 2 }, async (page, { browser }) => {
    await page.goto(`${o.base ?? server.url}?clean=1&crowd=${o.crowd ?? 0.3}&q=${o.q ?? 'ultra'}`); await ready(page, 300);
    await page.addStyleTag({ content: '.title-go,.title-more,.fetching,.curtain{visibility:hidden!important}.bl .title .title-in{left:5rem!important;top:auto!important;bottom:5.2rem!important;transform:none!important}.bl .title .title-name{font-size:6.6rem!important;margin:0 0 1.3rem!important;max-width:4.6em!important}.bl .title .title-line{font-size:2.5rem!important;line-height:1.08!important;max-width:24rem!important;margin:0!important;text-shadow:0 2px 14px rgb(0 0 0/.75)!important}' });
    await page.waitForTimeout(Number(o.wait ?? 12) * 1000);
    // Fewer people about than usual, for the bridge is never empty. And not while a van goes past the lens: only when nothing on wheels is near that has not been standing there all along.
    await page.waitForFunction(() => { const { vehicles, cab } = window.__bl.session.world, near = vehicles.some((v) => Math.hypot(v.x - cab.x, v.z - cab.z) < 45 && Math.abs(v.speed) > 0.2); window.__calm = near ? 0 : (window.__calm ?? 0) + 1; return window.__calm > 6; }, null, { timeout: 45000, polling: 100 }).catch(() => console.log('The street never was quiet: look at it closely'));
    const big = (await page.screenshot({ type: 'png' })).toString('base64'); console.log(JSON.stringify(await page.evaluate(() => [window.__bl.gpu, window.__bl.session.stage.quality]))); const dark = await browser.newPage();
    const small = await dark.evaluate(async (data) => { const i = new Image(); i.src = `data:image/png;base64,${data}`; await i.decode(); const c = document.createElement('canvas'); c.width = 1200; c.height = 630; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 1200, 630); return c.toDataURL('image/jpeg', 0.87); }, big);
    writeFileSync(out, Buffer.from(small.split(',')[1], 'base64')); console.log(out);
  });
} finally { await server?.stop(); }
