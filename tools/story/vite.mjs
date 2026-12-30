// Lets the page import `content/**/*.ink`: each file arrives compiled. The Ink compiler stays here and never reaches the browser.
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../..'), KIND = { rides: 'ride', hails: 'hail', hut: 'scene' };
let ready;
/** Bundles the compiler the first time a ride is wanted, so the config itself stays plain JavaScript. */
const compiler = () => (ready ??= (async () => {
  const { rolldown } = await import('rolldown'), dir = join(root, 'node_modules/.cache/game'), file = join(dir, `ink-${process.pid}-${Math.random().toString(36).slice(2, 8)}.mjs`);
  mkdirSync(dir, { recursive: true });
  const b = await rolldown({ input: join(here, 'cache.ts'), platform: 'node', external: [/^node:/, /^inkjs/], logLevel: 'silent' });
  await b.write({ file, format: 'esm', codeSplitting: false }); await b.close();
  try { return await import(pathToFileURL(file).href); } finally { rmSync(file, { force: true }); }
})());

/** @returns {import('vite').Plugin} */
export function inkRides() {
  const drive = join(root, 'content/drive.ink');
  return {
    name: 'ink-rides', enforce: 'pre',
    async load(id) {
      const file = id.split('?')[0], kind = file.endsWith('.ink') && KIND[basename(dirname(file))];
      if (!kind) return null;
      this.addWatchFile(drive);
      const { compileCached } = await compiler(), c = compileCached(basename(file, '.ink'), readFileSync(file, 'utf8'), readFileSync(drive, 'utf8'), kind);
      // One writer's slip should not stop everybody's game: that ride stays out, loudly.
      if (!c.script) this.warn(`${file} is left out: ${c.problems.filter((p) => p.level === 'error').map((p) => `row ${p.line}, ${p.text}`).join('; ')}`);
      return { code: `export default ${c.script ? `JSON.parse(${JSON.stringify(JSON.stringify(c.script))})` : 'null'};`, map: null, moduleType: 'js' };
    },
  };
}
