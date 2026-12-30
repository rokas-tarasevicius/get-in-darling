// The game next to a street photograph, from the same eye through the same lens, by day and by night.
//   node tools/assets/landmarks/beside.mjs near X Z [radius]                      which photographs there are (game metres)
//   node tools/assets/landmarks/beside.mjs OUT.jpg ID:X,Z,H[,FOV] [...] [--night 18:30] [--no-game] [--photos-only]
//     ID is a Mapillary sphere, X, Z, H the point to look at: game metres, and metres above the road.
//   node tools/assets/landmarks/beside.mjs OUT.jpg @X,Z,H>X,Z,H[,FOV] ...         an eye of your own, no photograph
// One row each: photograph, day, night.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createServer } from 'vite';
import { withChrome } from '../../../scripts/chrome.mjs';
import { CACHE, HERE, python } from './make.mjs';

const args = process.argv.slice(2), py = process.env.PYTHON && existsSync(process.env.PYTHON) ? process.env.PYTHON : python();
const run = (...a) => execFileSync(py, [join(HERE, 'beside.py'), ...a], { stdio: 'inherit' });
if (args[0] === 'near') { run('near', ...args.slice(1)); process.exit(0); }
const photosOnly = args.includes('--photos-only'), at = args.indexOf('--night'), hour = at < 0 ? '18:30' : args[at + 1], out = args[0];
const shots = args.slice(1).filter((a, i, l) => !a.startsWith('--') && l[i - 1] !== '--night'), real = shots.filter((s) => !s.startsWith('@'));
mkdirSync(dirname(out), { recursive: true }); mkdirSync(join(CACHE, 'beside'), { recursive: true });
const list = join(CACHE, 'beside', `${process.pid}.json`); let cut = [];
if (real.length) { run('cut', list, ...real); cut = JSON.parse(readFileSync(list, 'utf8')); }
const eyes = shots.map((s) => {
  if (!s.startsWith('@')) return cut.shift();
  const [a, b] = s.slice(1).split('>').map((p) => p.split(',').map(Number)), dx = b[0] - a[0], dz = b[1] - a[1], deg = 180 / Math.PI;
  return { x: a[0], z: a[1], height: a[2], yaw: Math.atan2(dx, -dz) * deg, pitch: Math.atan2(b[2] - a[2], Math.hypot(dx, dz)) * deg, fov: b[3] ?? 75, month: 6, day: 15 };
});
const [h, m] = hour.split(':').map(Number);
if (!photosOnly) {
  // A server that does not watch: files change here while pictures are being taken.
  const server = await createServer({ server: { host: '127.0.0.1', port: 20000 + (process.pid % 20000), hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
  try {
    await withChrome({ width: 960, height: 540 }, async (page) => {
      await page.goto(server.resolvedUrls.local[0] + 'tools/streets/twin/'); await page.waitForFunction(() => window.__twin, null, { timeout: 120000 });
      console.log(await page.evaluate(() => window.__twin.gpu));
      for (const [i, e] of eyes.entries()) for (const [name, more] of [['noon', {}], ['dark', { month: 12, day: 28, minutes: h * 60 + m }]]) {
        const { photo, id, date, who, how, ...eye } = e, data = await page.evaluate((q) => window.__twin.eye(q), { ...eye, ...more });
        e[name] = join(CACHE, 'beside', `${process.pid}.${i}.${name}.jpg`); writeFileSync(e[name], Buffer.from(data.split(',')[1], 'base64'));
      }
    });
  } finally { await server.close(); }
}
const rows = eyes.map((e) => [e.photo, e.noon, e.dark].filter(Boolean)), flat = rows.flat();
writeFileSync(list, JSON.stringify(photosOnly ? flat.flatMap((f, i) => (i % 2 ? [] : [flat.slice(i, i + 2)])) : rows));    // photographs alone: two abreast
execFileSync(py, ['-c', `
import json,sys
from PIL import Image
rows=[[Image.open(f) for f in r] for r in json.load(open(sys.argv[1]))]
w=max(sum(i.width for i in r) for r in rows); page=Image.new('RGB',(w,sum(r[0].height for r in rows)),(18,21,26)); y=0
for r in rows:
  x=0
  for i in r: page.paste(i,(x,y)); x+=i.width
  y+=r[0].height
page.save(sys.argv[2],quality=90); print(sys.argv[2],page.size)`, list, out], { stdio: 'inherit' });
