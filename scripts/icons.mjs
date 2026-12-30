// The icons, out of one drawing: public/cab.svg for browsers, and from it the sizes that phones and older browsers want.
//   npm run icons
// The drawing is our cab from the front, with the light on its roof that says TAXI: the name of the game is too long to be read at 32 pixels. Whoever changes it runs this.
import { readFileSync } from 'node:fs';
import { withChrome } from './chrome.mjs';

const at = (f) => new URL(`../public/${f}`, import.meta.url).pathname, svg = readFileSync(at('cab.svg'), 'utf8'), /** Phones cut the corners themselves. */ square = svg.replace('height="64" rx="14"/></clipPath>', 'height="64"/></clipPath>');
/** Android may cut a circle out of it: the whole cab stays inside, on the same amber. */ const safe = square.replace('<g id="cab">', '<g id="cab" transform="translate(10.2 9.9) scale(.68)">');
if (square === svg || safe === square) throw new Error('The drawing has changed: look at what this script replaces in it');
await withChrome({ width: 512, height: 512 }, async (page) => {
  for (const [file, size, picture] of [['cab-32.png', 32, svg], ['cab-180.png', 180, square], ['cab-192.png', 192, svg], ['cab-512.png', 512, svg], ['cab-512-safe.png', 512, safe]]) {
    await page.setViewportSize({ width: size, height: size }); await page.setContent(`<style>body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${picture}`); await page.screenshot({ path: at(file), omitBackground: true }); console.log(file);
  }
});
