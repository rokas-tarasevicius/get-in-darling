// Test-only data overlay for a driver's-eye comparison while the map is baked somewhere else.
// Never rewrites a .blt. Collisions are checked separately against the assembled street snapshot.
import { createServer } from 'vite';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { withChrome, ready } from '../../../scripts/chrome.mjs';

const dir = join(process.env.BL_STREETS ?? 'data/work/streets', 'ground');
const baked = process.env.BL_GROUND_PREVIEW;
const dest = join(dir, 'check', 'screens');
mkdirSync(dest, {recursive: true});
if (!baked && !existsSync(join(dir, 'check', '-2_-4.json'))) throw Error('Run check_map.py before taking proof screenshots');
const requests = new Set();
const server = await createServer({
  server: { host: '127.0.0.1', port: 20000 + process.pid % 20000 }, logLevel: 'error',
  plugins: [{
    name: 'street-proof',
    enforce: 'pre',
    configureServer(vite) {
      vite.middlewares.use((req, res, next) => {
        if (baked) {
          const name = req.url.match(/^\/map\/(tiles\/-?\d+_-?\d+\.blt|sim\.blt|manifest\.json)(?:\?.*)?$/)?.[1];
          if (!name || !existsSync(join(baked, name))) return next();
          requests.add(name);
          res.setHeader('content-type', name.endsWith('.json') ? 'application/json' : 'application/octet-stream');
          return res.end(readFileSync(join(baked, name)));
        }
        const match = req.url.match(/^\/ground-check\/(-?\d+_-?\d+)$/);
        if (!match) return next();
        const file = join(dir, 'check', match[1]+'.json');
        res.setHeader('content-type', 'application/json');
        if ((!process.argv[2] && match[1] !== '-2_-4') || !existsSync(file)) return res.end('null');
        requests.add(match[1]);
        res.end(readFileSync(file));
      });
    },
    transform(code, id) {
      if (baked || !id.endsWith('/src/map/tiles.ts')) return;
      const needle = 'return { i, j, ground:';
      if (!code.includes(needle)) throw Error('Check the tile loader before overriding');
      return code.replace(needle, `
        const measured = await (await fetch('/ground-check/' + i + '_' + j)).json();
        if (measured) {
          props.splice(0,props.length,...measured.props);
          trees.splice(0,trees.length,...measured.trees);
          lamps.splice(0,lamps.length,...measured.lamps);
          marks.splice(0,marks.length,...measured.marks.map((m) => ({...m,pts:Float32Array.from(m.pts)})));
        }
        return { i, j, ground:`);
    },
  }],
});
try {
  await server.listen();
  await withChrome({width: 1152, height: 704, args: ['--renderer-process-limit=2']}, async (page, {problems}) => {
    await page.goto(server.resolvedUrls.local[0] + '?at=soho&time=13:00&weather=cloudy&month=6&hud=0&q=low', {timeout: 120000});
    await ready(page, 180);
    const list = process.argv[2] ? JSON.parse(readFileSync(process.argv[2],'utf8')) :
      [{x:-339, z:-945, heading:1, name:'old-compton-west'}, {x:-274,z:-987,heading:1,name:'old-compton-east'}];
    for (const [index, place] of list.entries()) {
      await page.evaluate(async ({x,z,heading,month,time}) => {
        if (month != null) window.__bl.setMonth(month);
        if (time != null) window.__bl.setTime(time);
        await window.__bl.teleport(x,z,heading);
        window.__bl.setCamera('driver');
      }, place);
      await page.waitForFunction(() => window.__bl.state().settled && window.__bl.state().camera === 'driver', null, {timeout: 120000});
      await page.waitForTimeout(1800);
      await page.screenshot({path: join(dest, place.name.replace(/[^a-z0-9-]/gi,'_')+'.png'), timeout: 60000});
      console.log(place.name, await page.evaluate(() => {
        const {street,clock} = window.__bl.state();
        return [street,clock.month,clock.day,clock.weekday,clock.text];
      }));
      if (index === 0 && baked) {
        const cab = () => page.evaluate(() => window.__bl.state().cab);
        const start = await cab();
        await page.keyboard.down('w');
        try {
          await page.waitForFunction(({x, z}) => {
            const p = window.__bl.state().cab;
            return Math.hypot(p.x - x, p.z - z) > 4;
          }, start, {timeout: 30000});
        } finally { await page.keyboard.up('w'); }
        const end = await cab();
        console.log('Cab drove', Math.hypot(end.x - start.x, end.z - start.z).toFixed(1), 'm');
      }
    }
    const tiles = [...requests].filter(file => !baked || file.startsWith('tiles/'));
    if (problems.length || !tiles.length) throw Error('Driver proof failed to load the corrected tiles');
    console.log(tiles.length, 'corrected tiles loaded', requests.has('sim/core.blt') ? 'with corrected sim' : 'with published sim');
  });
} finally { await server.close(); }
