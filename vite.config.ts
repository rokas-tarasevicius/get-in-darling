import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';
import { tableOf, type Sites } from './src/contracts/sites.ts';
// @ts-expect-error plain JavaScript, so Vite can read it without building anything
import { inkRides } from './tools/story/vite.mjs';
// @ts-expect-error the same
import { halves } from './tools/assets/landmarks/halves.mjs';
// @ts-expect-error the same
import { widths } from './tools/build/widths.mjs';
// @ts-expect-error the same
import { named } from './tools/build/name.mjs';
// @ts-expect-error the same
import { early } from './tools/build/early.mjs';

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/** `virtual:file-sizes`: bytes of every published model, texture and map file by path, so the loading meter counts real bytes. Map tiles, shop signs and the photographs of walls and road load on demand. */
function fileSizes(): Plugin {
  const id = 'virtual:file-sizes', own = `\0${id}`, folders = ['map', 'models', 'textures', 'audio/sfx'], leftOut = ['map/tiles', 'textures/signs', 'textures/floor', 'textures/skins'];
  const list = (path: string): [string, number][] => !existsSync(here(`./public/${path}`)) ? [] : readdirSync(here(`./public/${path}`), { withFileTypes: true }).flatMap((e): [string, number][] => {
    const inside = `${path}/${e.name}`;
    if (e.isDirectory()) return leftOut.includes(inside) ? [] : list(inside);
    if (process.env.PLAIN && path === 'models/landmarks' && inside.endsWith('.glb')) { const two = halves(readFileSync(here(`./public/${inside}`))) as { far: Buffer; near: Buffer }; return [[inside.replace('.glb', '-far.glb'), two.far.length], [inside.replace('.glb', '-near.glb'), two.near.length]]; }
    return [[inside, statSync(here(`./public/${inside}`)).size]];
  });
  return {
    name: 'file-sizes',
    resolveId: (source) => (source === id ? own : null),
    load: (file) => (file === own ? `export default ${JSON.stringify(Object.fromEntries(folders.flatMap(list)))};` : null),
  };
}

/** Heavy folders that stand in a site of their own beside this one (`src/contracts/sites.ts`): `SITES=sites.json npm run build`. Without it everything comes from one folder. */
const sites = process.env.SITES ? tableOf(JSON.parse(readFileSync(here(process.env.SITES), 'utf8')) as Sites) : {};

export default defineConfig({
  // Relative, so the same build runs from any folder of any host.
  base: './',
  plugins: [named(), inkRides(), fileSizes(), widths(), early(sites)],
  define: { __SITES__: JSON.stringify(sites), __PLAIN__: JSON.stringify(!!process.env.PLAIN) },
  resolve: { alias: { '@': here('./src') } },
  build: { target: 'es2023', chunkSizeWarningLimit: 2500 },
  worker: { format: 'es' },
  server: {
    port: Number(process.env.PORT ?? 5180), strictPort: false, // Checkouts can themselves live under a `.claude` folder, so only our own big folders are left out.
    watch: { ignored: ['data', 'public', 'dist', '.claude'].map((d) => here(`./${d}/**`)) },
  },
  test: { include: ['tests/**/*.test.ts', 'src/**/*.test.ts'], environment: 'node', /* Only there to end a test that hangs. A busy machine is ten times slower, and that is no fault of the game. */ testTimeout: 900_000, hookTimeout: 900_000 },
});
