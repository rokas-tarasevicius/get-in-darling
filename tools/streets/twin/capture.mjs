import { mkdirSync, readFileSync, existsSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { devServer, withChrome } from '../../../scripts/chrome.mjs';

const [dir, ...keys] = process.argv.slice(2);
const places = JSON.parse(readFileSync(new URL('./places.json', import.meta.url)));
const views = JSON.parse(readFileSync(new URL('./views.json', import.meta.url)));
const todo = keys.map(key => places.find(p => p?.key === key)).filter(p =>
  views.some(([k]) => !existsSync(join(dir, p.key, k+'.jpg'))));
if (!todo.length) process.exit(0);
const server = await devServer();
try {
  await withChrome({ width: 960, height: 540 }, async (page, { problems }) => {
    await page.goto(server.url+'tools/streets/twin/');
    await page.waitForFunction(() => window.__twin, null, { timeout: 120000 });
    console.log('WebGL2', await page.evaluate(() => window.__twin.gpu));
    for (const p of todo) {
      const folder = join(dir, p.key);
      mkdirSync(folder, { recursive: true });
      const [, month, day] = p.date.split('-').map(Number);
      for (const [view, turn, pitch] of views) {
        const path = join(folder, view+'.jpg');
        if (existsSync(path)) continue;
        const frame = await page.evaluate(eye => window.__twin.eye(eye),
          { x: p.x, z: p.z, height: p.height, yaw: p.yaw + turn, pitch, month, day });
        if (problems.length) throw new Error(problems[0]);
        writeFileSync(path+'.tmp', Buffer.from(frame.split(',')[1], 'base64'));
        renameSync(path+'.tmp', path);
      }
      console.log(p.key, p.street);
    }
  });
} finally { await server.stop(); }
