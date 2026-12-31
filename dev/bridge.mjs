// The soft picture that stands behind the front page until London has arrived: src/ui/title/bridge.webp and, for a phone held upright, bridge-tall.webp. The page lays them
// exactly over the real thing by the lamp on the roof, so take them again whenever `signPlace` or `Frontage` in src/app/title.ts looks from somewhere else.
//   node dev/bridge.mjs [--q high] [--sharp 1  leaves them in focus, next to the others in /tmp]
import { writeFileSync } from 'node:fs';
import { devServer, options, ready, withChrome } from '../scripts/chrome.mjs';

const o = options(), server = await devServer(), taken = [], SIZES = { bridge: [1536, 640, 8], 'bridge-tall': [420, 924, 6] };
try {
  await withChrome({ width: 1536, height: 640 }, async (page) => {
    // Nobody about: whoever drives past would still be standing there when the real street comes into focus.
    await page.goto(`${server.url}?clean=1&crowd=0&q=${o.q ?? 'high'}`); await ready(page, 80); await page.addStyleTag({ content: '#ui{visibility:hidden}' });
    for (const [name, [width, height, soft]] of Object.entries(SIZES)) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(3500); const data = (await page.screenshot({ type: 'png' })).toString('base64');
      const url = await page.evaluate(async ([d, w, h, r]) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(i, 0, 0); if (r) { g.filter = `blur(${r}px)`; for (let n = 0; n < 6; n++) g.drawImage(i, 0, 0); /* again and again, or the sharp one shows through at the edges */ } return c.toDataURL('image/webp', 0.6); }, [data, width, height, o.sharp ? 0 : soft]);
      const out = o.sharp ? `/tmp/${name}.webp` : new URL(`../src/ui/title/${name}.webp`, import.meta.url).pathname, bytes = Buffer.from(url.split(',')[1], 'base64'); taken.push([out, bytes]);
    }
  });
} finally { await server.stop(); }
for (const [out, bytes] of taken) { writeFileSync(out, bytes); console.log(out, bytes.length); } // not before: the server would load the page again
