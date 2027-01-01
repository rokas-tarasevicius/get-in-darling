import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { MapManifest } from '../../src/contracts';
import sizes from 'virtual:file-sizes';
import { FIRST_PICTURES } from '../../src/app/downloads';
import { firstPlain, firstTiles } from '../../src/app/tiles';
import { FRONT } from '../../src/game';
import { GRID, FRONT_PIECES, pieceName, pieceNamed } from '../../src/map';
import { landmarkFiles } from '../../src/view/city/landmarks';

/**
 * What the page itself asks for before the program has run, for whoever comes for the first time: the squares of the map round the bridge, its streets, landmarks and small pictures (`tools/build/early.mjs`).
 * The list is written down because the build cannot run the game. Out of date? BLESS=1 npx vitest run tests/app/opening-files.test.ts
 */
it('names the files of the bridge early, and none that nobody will want', () => {
  const file = 'src/app/opening-files.json', manifest = JSON.parse(readFileSync('public/map/manifest.json', 'utf8')) as MapManifest, tiles = firstTiles(manifest, FRONT.x, FRONT.z, 226, FRONT.heading + Math.PI);
  const towers = landmarkFiles(new Set(tiles.filter((t) => t.near).map((t) => t.path.slice(10, -4)))).map((f) => f.replace('.glb', '-far.glb')), pictures = Object.keys(sizes).filter((p) => FIRST_PICTURES.test(p)).sort();
  const squares = FRONT_PIECES.map((p) => `map/${pieceName(pieceNamed(p), GRID)}`), plain = firstPlain(manifest, FRONT.x, FRONT.z, FRONT.heading + Math.PI, true).map((t) => t.path);
  const list = [...pictures.filter((p) => p.endsWith('.json')), ...squares, ...tiles.map((t) => t.path), ...towers, ...plain, ...pictures.filter((p) => !p.endsWith('.json'))];
  if (process.env.BLESS) writeFileSync(file, `${JSON.stringify(list, null, 2)}\n`); expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(list); expect(new Set(list).size).toBe(list.length); for (const p of squares) expect(Object.keys(sizes)).toContain(p); expect(list).not.toContain('map/sim.blt');
  // The same streets on every level but the lowest, which has fewer of them in the first moment and asks for these next.
  for (const radius of [190, 208]) expect(firstTiles(manifest, FRONT.x, FRONT.z, radius, FRONT.heading + Math.PI).map((t) => t.path)).toEqual(tiles.map((t) => t.path));
});

/** The little script in the head of the built page, run in a page made of cardboard: what it asks for, now and once the links of the front page are in. */
async function page(search: string, kept: Record<string, string> = {}): Promise<{ now: string[]; then: string[] }> {
  const { early } = await import('../../tools/build/early.mjs' as string) as { early(sites: object): { transformIndexHtml: { handler(html: string, c: { bundle: object }): string } } }, chunk = (name: string, src: string) => ({ type: 'chunk', fileName: `assets/${name}-x.js`, facadeModuleId: `/game/src/${src}`, isEntry: false, imports: [], viteMetadata: { importedCss: [] } });
  const all = [chunk('main', 'main.ts'), chunk('prepare', 'app/prepare.ts'), chunk('all', 'story/all.ts')], html = early({}).transformIndexHtml.handler('<head></head>', { bundle: { ...Object.fromEntries(all.map((c) => [c.fileName, c])), 'assets/worker-x.js': { type: 'asset' } } }), script = /<script>(.*)<\/script>/.exec(html)![1]!;
  const asked: string[] = [], link = (): Record<string, unknown> => ({ relList: { supports: () => true } }), ui = [...html.matchAll(/data-first[^>]*href="([^"]+)"/g)].map((m) => ({ href: m[1], onload: () => undefined as void })); expect(ui.map((l) => l.href)).toEqual(['./assets/main-x.js']);
  const document = { querySelector: () => null, querySelectorAll: () => ui, createElement: link, head: { append: (l: { href: string }) => void asked.push(l.href) } };
  new Function('document', 'location', 'localStorage', 'performance', 'addEventListener', 'fetch', script)(document, { search }, { getItem: (k: string) => kept[k.split('.').pop()!] ?? null }, { getEntriesByName: () => [] }, () => undefined, async (u: string) => { asked.push(u); return { blob: () => undefined }; });
  const now = asked.splice(0); for (const l of ui) l.onload(); return { now, then: asked };
}
it('asks for the map at once, and for the bridge when the front page can be drawn and the visitor begins there', async () => {
  const map = ['./map/sim/core.blt', './map/manifest.json'], first = await page('?utm=x'); expect(first.now).toEqual(map); expect(first.then).toContain('./map/sim/8_6.blt'); expect(first.then).toContain('./models/landmarks/elizabeth-tower.glb'); expect(first.then.at(-1)).toBe('./assets/worker-x.js'); expect(first.then.some((f) => /plain|-far/.test(f))).toBe(false); // an ordinary build, as here, has neither
  for (const f of first.then.filter((x) => !x.startsWith('./assets/'))) expect(() => readFileSync(`public/${f.slice(2)}`)).not.toThrow();
  expect(await page('?at=soho')).toEqual({ now: map, then: [] }); expect(await page('', { where: '[326,-3038,0]' })).toEqual({ now: map, then: [] }); expect((await page('?shot=soho-rain')).now).toEqual([]);
});
