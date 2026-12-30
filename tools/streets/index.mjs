// Lists which tiles have measured fronts, so that nobody asks for a file that is not there. Run it after adding or removing one: node tools/streets/index.mjs
import { readdirSync, writeFileSync } from 'node:fs';
const dir = new URL('../../public/map/fronts/', import.meta.url), tiles = readdirSync(dir).map((f) => /^(-?\d+_-?\d+)\.json$/.exec(f)?.[1]).filter(Boolean).sort();
writeFileSync(new URL('index.json', dir), `${JSON.stringify({ tiles })}\n`); console.log(tiles.length, 'tiles with measured fronts');
