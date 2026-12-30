// The pictures of the hut: the room, everybody in their place on the benches, and a face for each. All of it from our own model of the mess and our own figures.
//   node tools/assets/people/hut.mjs <folder for the PNGs> [--only terry,reet] [--base http://127.0.0.1:5173]      then: python3 tools/assets/people/hut-pack.py <folder>
import { mkdirSync, writeFileSync } from 'node:fs';
import { devServer, withChrome } from '../../../scripts/chrome.mjs';

/** Who sits where. Regulars have their places; guests take what is usually free. */
export const PLACES = { reet: 'counter', terry: 'seat-2', yusuf: 'seat-4', dave: 'seat-3', shelley: 'seat-5', laurie: 'seat-5', imogen: 'seat-5', prewitt: 'seat-3', kofi: 'seat-5', kez: 'seat-5', 'mrs-miah': 'seat-2', jackie: 'seat-3', joy: 'seat-3', verity: 'seat-5', sol: 'seat-3', rumana: 'seat-5', rosalie: 'seat-5', crystal: 'seat-5', maurice: 'seat-3' };
const args = process.argv.slice(2), flag = (n) => { const i = args.indexOf(n); return i < 0 ? undefined : args.splice(i, 2)[1]; }, only = flag('--only')?.split(','), base = flag('--base'), [out = '/tmp/hut'] = args, server = base ? null : await devServer();
mkdirSync(out, { recursive: true }); writeFileSync(`${out}/seats.json`, JSON.stringify(PLACES)); const save = (name, url) => writeFileSync(`${out}/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
try {
  await withChrome({ width: 1000, height: 760 }, async (page) => {
    await page.goto(`${(base ?? server.url).replace(/\/$/, '')}/dev/hut-room.html`); await page.waitForFunction(() => window.hut, null, { timeout: 90000 });
    save('room', await page.evaluate(() => window.hut.room(2220, 1620)));
    for (const [id, seat] of Object.entries(PLACES)) { if (only && !only.includes(id)) continue; save(`${id}-seat`, await page.evaluate(([i, s]) => window.hut.figure(i, s, 2220, 1620), [id, seat])); save(`${id}-face`, await page.evaluate(([i, s]) => window.hut.face(i, s, 512), [id, seat])); console.log(id, seat); }
  });
} finally { await server?.stop(); }
