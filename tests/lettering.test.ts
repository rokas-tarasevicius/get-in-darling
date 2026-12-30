import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import type { FrontFile } from '../src/contracts/front';
import type { SignFile } from '../src/contracts/signs';
import { loadTile } from '../src/map';
import { fileSource } from '../src/map/node';
import { lines, setPage } from '../src/view/city/build/shop';
import { buildMid, buildNear, buildTile, roomLib } from '../src/view/city/build/tile';
import { setPrint } from '../src/view/city/kit/print';
import { setBook } from '../src/view/city/signs/book';

const FRONTS = 'public/map/fronts/', SIGNS = 'public/map/signs/', read = <T>(f: string): T => JSON.parse(readFileSync(f, 'utf8')) as T;
const lib = roomLib(read<{ rooms: never }>('public/textures/city/rooms.json').rooms); setPrint(read('public/textures/city/print.json')); setBook(read('content/brands.json'));
/** The tiles with the most measured lettering, whichever they are by now. */
const fullest = readdirSync(FRONTS).filter((f) => /^-?\d+_-?\d+\.json$/.test(f)).map((f) => ({ key: f.slice(0, -5), n: lines(read<FrontFile>(FRONTS + f).fronts) })).sort((a, b) => b.n - a.n).slice(0, 2);
afterAll(() => setPage(2048));

// On phones and old laptops the page of lettering is half as high. Before this was looked after, two shops in three of the busiest tile had no name there.
for (const { key, n } of fullest) for (const high of [1024, 2048]) it(`every shop in ${key} keeps its name, with ${n} measured lines and a page ${high} high`, async () => {
  setPage(high); const [i, j] = key.split('_').map(Number), t = await loadTile(fileSource(), i, j); if (!t) throw new Error(`no tile ${key}`);
  const { state } = buildTile(t, [t], lib, 13, () => 0, read<FrontFile>(`${FRONTS}${key}.json`), existsSync(`${SIGNS}${key}.json`) ? read<SignFile>(`${SIGNS}${key}.json`) : null);
  for (let q = 0; q < 4; q++) buildMid(state, q, lib); for (let b = 0; b < t.buildings.length; b++) buildNear(state, b, lib); expect(state.page.missed).toBe(0); expect(state.page.jobs.length).toBeGreaterThan(n * .7);
});
