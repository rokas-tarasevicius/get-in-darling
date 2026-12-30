// Every screen on the sizes a computer has, with the words and everything else as small and as big as the form allows: nothing off the screen, nothing on top of the answers.
//   node dev/ui/desks.mjs [output folder] [comma-separated scenes]
import { mkdirSync } from 'node:fs';
import { workshop } from './chrome.mjs';
const dir = process.argv[2] ?? '/tmp/taxi-desks'; mkdirSync(dir, { recursive: true });
const sizes = [[1024, 640], [1280, 720], [1512, 860], [1920, 1080]], looks = [[0.88, 's'], [1, 'xl'], [1.3, 'm'], [1.3, 'xl']];
const screens = (process.argv[3] ?? 'talk-longest,talk-four,ride-everything,ride-kit,looking-fresh,title,title-loading,saves,settings,settings-controls,pause,hut,hut-talk,arch,year,cruise,tonight,receipt,map').split(',');
const { browser, base, stop } = await workshop(); let bad = 0;
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await context.newPage(); page.on('pageerror', (e) => { bad++; console.log('page error', String(e).slice(0, 200)); });
  await page.goto(`${base}/dev/ui.html?s=looking&bare=1`); await page.waitForFunction(() => window.__bl?.ready); await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of sizes) for (const [scale, text] of looks) {
    await page.setViewportSize({ width, height });
    for (const screen of screens) {
      await page.evaluate(([s, text, scale]) => { const { settings } = window.ui.state; settings.value = { ...settings.peek(), scale }; return window.show(s, 'night', text).then(() => { settings.value = { ...settings.peek(), scale }; }); }, [screen, text, scale]); await page.waitForTimeout(screen === 'receipt' ? 1900 : screen === 'title' || screen === 'map' ? 900 : 450);
      const wrong = await page.evaluate(() => {
        const out = [], box = (e) => e.getBoundingClientRect(), seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('[inert],.sr,style') && box(e).width > 0;
        const rolls = (e) => { for (let p = e.parentElement; p && !p.matches('.bl'); p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY + getComputedStyle(p).overflowX)) return true; return false; };
        for (const e of document.querySelectorAll('.bl button:enabled, .bl .sub, .bl .answers, .bl .goals, .bl .clock, .bl .speed')) { if (!seen(e) || rolls(e)) continue; const r = box(e); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`off the screen: ${e.getAttribute('aria-label') ?? (e.className || e.textContent).toString().slice(0, 30)} (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`); }
        const sub = document.querySelector('.sub'), asked = document.querySelector('.asking'); if (sub && asked && seen(sub) && box(sub).bottom > box(asked).top + 1) out.push(`the words reach ${Math.round(box(sub).bottom - box(asked).top)} px into the answers`);
        const mini = document.querySelector('.mini'); if (asked && mini && seen(mini) && box(mini).right > box(asked).left + 1 && box(mini).bottom > box(asked).top + 1 && box(mini).top < box(asked).bottom) out.push('the answers lie on the small map');
        return out;
      });
      if (wrong.length) { bad++; console.log(`${width}x${height} scale ${scale} words ${text} ${screen}: ${[...new Set(wrong)].slice(0, 4).join('; ')}`); if (bad < 7) await page.screenshot({ path: `${dir}/${width}-${text}-${screen}.jpg`, type: 'jpeg', quality: 60 }); }
      else if (width === 1280 && text === 'xl' && ['talk-longest', 'settings', 'settings-controls', 'hut-talk'].includes(screen)) await page.screenshot({ path: `${dir}/${width}-${text}-${screen}.jpg`, type: 'jpeg', quality: 60 });
    }
  }
} finally { await stop(); }
console.log(bad ? `${bad} wrong` : 'all right'); process.exit(bad ? 1 : 0);
