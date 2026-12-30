// Runs a TypeScript tool in Node: node tools/run.mjs tools/story/cli.ts check
// It bundles first (well under a second), so tools can share the game's code and use workers.
import { mkdirSync, rmSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [entry, ...args] = process.argv.slice(2);
if (!entry) { console.error('Usage: node tools/run.mjs <tool.ts> [arguments]'); process.exit(2); }
const dir = join(root, 'node_modules/.cache/game'), file = join(dir, `${basename(entry, '.ts')}-${process.pid}.mjs`);
mkdirSync(dir, { recursive: true });
const bundle = await rolldown({ input: resolve(root, entry), platform: 'node', external: [/^node:/, /^inkjs/, 'rolldown', 'vite'], resolve: { alias: { '@': join(root, 'src') } }, logLevel: 'silent' });
await bundle.write({ file, format: 'esm', sourcemap: 'inline', codeSplitting: false });
await bundle.close();
process.on('exit', () => rmSync(file, { force: true }));
process.on('SIGINT', () => process.exit(130));
process.argv = [process.argv[0], file, ...args];
process.setSourceMapsEnabled(true);
process.chdir(root);
await import(pathToFileURL(file).href);
