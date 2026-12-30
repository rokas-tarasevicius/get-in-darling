// What the interface costs a frame while driving with everything on the glass: script, style, layout and paint, in real Chrome.
//   node dev/ui/perf.mjs [--s ride-everything] [--size 1512x982] [--seconds 8]
import { workshop } from './chrome.mjs';
const a = {}; const argv = process.argv.slice(2); for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? '1' : argv[++i];
const [width, height] = (a.size ?? '1512x982').split('x').map(Number), seconds = Number(a.seconds ?? 8), phone = Math.min(width, height) < 500;
const { base, browser, stop } = await workshop(a.base);
try {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 3 : 1.5, hasTouch: phone, isMobile: phone }), page = await context.newPage(), cdp = await context.newCDPSession(page); await cdp.send('Performance.enable', { timeDomain: 'threadTicks' });
  const read = async () => { const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])); return { script: m.ScriptDuration, style: m.RecalcStyleDuration, layout: m.LayoutDuration, task: m.TaskDuration, styles: m.RecalcStyleCount, layouts: m.LayoutCount, frames: await page.evaluate(() => window.drive.ms.length) }; };
  for (const s of (a.s ?? 'looking-hails,ride-quiet,talk-four,ride-everything').split(',')) {
    await page.goto(`${base}/dev/ui.html?s=${s}&bare=1&go=1${phone ? '&touch=1' : ''}`); await page.waitForFunction(() => window.__bl?.ready); await page.waitForTimeout(6000); await page.evaluate(() => { window.drive.ms.length = 0; });
    const from = await read(); await page.waitForTimeout(seconds * 1000); const to = await read(), n = to.frames - from.frames, ms = (k) => ((to[k] - from[k]) * 1000) / n, all = await page.evaluate(() => [...window.drive.ms].sort((p, q) => p - q));
    console.log(`${s.padEnd(18)} ${String(n).padStart(4)} frames  ui.frame mean ${(all.reduce((sum, t) => sum + t, 0) / all.length).toFixed(3)}  p50 ${all[all.length >> 1].toFixed(3)}  p95 ${all[Math.floor(all.length * 0.95)].toFixed(3)}  max ${all.at(-1).toFixed(2)} ms | a frame: script ${ms('script').toFixed(3)}  style ${ms('style').toFixed(3)}  layout ${ms('layout').toFixed(3)}  whole main thread ${ms('task').toFixed(3)} ms | styles ${((to.styles - from.styles) / n).toFixed(2)}  layouts ${((to.layouts - from.layouts) / n).toFixed(2)}`);
  }
} finally { await stop(); }
