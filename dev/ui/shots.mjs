// Pictures of the interface in real Chrome, many at a time.
//   node dev/ui/shots.mjs --s talk-four,ride-start --size 1512x982,844x390 --bg night,day [--text m] [--out /tmp/bl-ui/shots] [--sheet /tmp/sheet.jpg --cols 3 --w 760] [--base http://...]
// Phones are 844x390 and 390x844: touch, three pixels to one, and the notch where an iPhone has it.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { workshop } from './chrome.mjs';
const a = {}; const argv = process.argv.slice(2); for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? '1' : argv[++i];
const list = (v, d) => (v ?? d).split(','), out = a.out ?? '/tmp/bl-ui/shots', wait = Number(a.wait ?? 700); mkdirSync(out, { recursive: true });
const { base, browser, stop } = await workshop(a.base); const files = []; let bad = 0;
try {
  for (const size of list(a.size, '1512x982')) {
    const [width, height] = size.split('x').map(Number), phone = Math.min(width, height) < 500 || a.touch === '1';
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: Number(a.dpr ?? (phone ? 3 : 1)), hasTouch: phone, isMobile: phone }), page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') { bad = 1; console.log('console:', m.text().slice(0, 300)); } }); page.on('pageerror', (e) => { bad = 1; console.log('page error:', String(e).slice(0, 500)); });
    if (phone) { const cdp = await context.newCDPSession(page); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: width > height ? { top: 0, left: 59, right: 59, bottom: 21 } : { top: 59, left: 0, right: 0, bottom: 34 } }).catch(() => console.log('no safe areas in this Chrome')); }
    for (const s of list(a.s, 'ride-start')) for (const bg of list(a.bg, 'night')) for (const text of list(a.text, 'm')) {
      const file = `${out}/${s}-${size}-${bg}${text === 'm' ? '' : '-' + text}.png`;
      if (page.url() !== 'about:blank' && !a.eval) await page.evaluate(([s, bg, text]) => window.show(s, bg, text), [s, bg, text]);
      else await page.goto(`${base}/dev/ui.html?${new URLSearchParams({ s, bg, text, bare: '1', ...(phone ? { touch: '1' } : {}), ...(a.q ? Object.fromEntries(new URLSearchParams(a.q)) : {}) })}`);
      await page.waitForFunction(() => window.__bl?.ready); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(wait);
      // The atlas prints the street names after the ground, in short slices.
      if (s === 'map' || s.startsWith('map-') || s === 'last-map') await page.waitForFunction(() => !!document.querySelector('.map-screen') && !window.atlas.busy, null, { timeout: 45000 });
      if (a.eval) await page.evaluate(a.eval).then(() => page.waitForTimeout(400)); await page.screenshot({ path: file }); files.push(file);
    }
    await context.close();
  }
} catch (e) { bad = 1; console.log('failed:', String(e).slice(0, 600)); } finally { await stop(); }
if (a.sheet && files.length) execFileSync('magick', ['montage', ...files, '-resize', `${a.w ?? 760}x`, '-background', '#1a1a1a', '-geometry', '+6+6', '-tile', `${a.cols ?? 2}x`, '-quality', '88', a.sheet], { stdio: ['ignore', 'ignore', 'ignore'] });
console.log(files.join('\n')); process.exit(bad);
