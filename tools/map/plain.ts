/**
 * The skyline from small files. Far off, a tile is drawn as plain blocks on a coarse ground, for which whole tiles used to be fetched: 77 kB each, five sixths of
 * it a ground that nobody sees from there. This cuts out what the skyline needs, in the format of the tiles, and proves that the same picture comes out of it.
 *   node tools/run.mjs tools/map/plain.ts <folder for the files>          run by `npm run release`; the game asks for them when it is built with PLAIN=1
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { parseTile } from '../../src/map/tiles';
import { buildPlain, earthOf } from '../../src/view/city/build/building';
import { applyCards } from '../../src/view/city/build/card';
import { byBuilding } from '../../src/view/city/build/houses';
import type { CardFile } from '../../src/contracts/card';
import type { FrontFile } from '../../src/contracts/front';
import type { TileData } from '../../src/contracts/tile';
import { underArches } from '../../src/view/city/setpieces/arches';

const KEEP = ['br', 'bn', 'bp', 'be', 'bh', 'bs', 'bi', 'bf', 'bid', /* a house with shops is painted differently */ 'sb', 'se', 'sx'], from = 'public/map/tiles', to = process.argv[2]; if (!to) { console.error('Where to?'); process.exit(2); } mkdirSync(to, { recursive: true });
type Row = [at: number, count: number, width: number, stride: number, scale: number];

/** Whole numbers the way `tools/map/bake/blt.py` packs them: differences, folded, low bytes first. */
function pack(v: readonly number[], stride: number): { bytes: Buffer; width: number } {
  const z = v.map((x, i) => { const d = i < stride || !stride ? x : x - v[i - stride]; return d < 0 ? -2 * d - 1 : 2 * d; }), most = Math.max(0, ...z), width = most < 256 ? 1 : most < 65536 ? 2 : most < 1 << 24 ? 3 : 4, bytes = Buffer.alloc(v.length * width);
  z.forEach((x, i) => { for (let k = 0; k < width; k++) bytes[k * v.length + i] = Math.floor(x / 256 ** k) & 255; }); return { bytes, width };
}
/** A list that remembers what is read of it. `cut` gives back only that. */
function watched<T extends object>(o: T): { seen: T; cut(): unknown } {
  const read = new Map<object, Set<string>>(), as = new Map<object, object>();
  const wrap = (v: unknown): unknown => { if (!v || typeof v !== 'object') return v; let p = as.get(v); if (!p) { read.set(v, new Set()); as.set(v, (p = new Proxy(v, { get: (t, k) => { const x = Reflect.get(t, k) as unknown; if (typeof k === 'symbol' || typeof x === 'function') return x; read.get(t)!.add(k); return wrap(x); } }))); } return p; };
  const cut = (v: unknown): unknown => { if (!v || typeof v !== 'object') return v; const keys = read.get(v); if (!keys) return 0; return Array.isArray(v) ? v.map(cut) : Object.fromEntries(Object.entries(v).filter(([k]) => keys.has(k)).map(([k, x]) => [k, cut(x)])); }; return { seen: wrap(o) as T, cut: () => cut(o) };
}
const bytesOf = (x: unknown): Uint8Array => { const a = x as Uint8Array; return new Uint8Array(a.buffer, a.byteOffset, a.byteLength); };
let was = 0, now = 0, worst = 0, count = 0, long = 0, short = 0, lists = 0;
for (const name of readdirSync(from).filter((f) => f.endsWith('.blt'))) {
  const file = readFileSync(`${from}/${name}`), b = gunzipSync(file), n = b.readUInt32LE(4), head = JSON.parse(b.toString('utf8', 8, 8 + n)) as { v: number; i: number; j: number; names: string[]; arrays: Record<string, Row> }, body = b.subarray(8 + n), full = await parseTile(b), parts: Buffer[] = [], arrays: Record<string, Row> = {}; let at = 0;
  const put = (key: string, bytes: Buffer, row: Row): void => { arrays[key] = [at, row[1], row[2], row[3], row[4]]; parts.push(bytes); at += bytes.length; };
  for (const key of KEEP) { const row = head.arrays[key]; if (row) put(key, body.subarray(row[0], row[0] + row[1] * row[2]), row); }
  const e = earthOf(full), cells = pack([...e.cells], 1), heights = pack([...e.heights].map((h) => Math.round(h * 100)), 1); put('ec', cells.bytes, [0, e.cells.length, cells.width, 1, 0]); put('eh', heights.bytes, [0, e.heights.length, heights.width, 1, .01]);
  const heroes = new Set(full.buildings.map((x) => x.hero)), json = Buffer.from(JSON.stringify({ v: head.v, i: head.i, j: head.j, names: head.names.map((x) => (heroes.has(x) ? x : '')), arrays })), size = Buffer.alloc(4); size.writeUInt32LE(json.length);
  const out = gzipSync(Buffer.concat([Buffer.from('BLT1'), size, json, ...parts]), { level: 9 });

  // The same picture? Everything but the height of the ground has to be equal to the last bit, and that to half a centimetre.
  const cards = `public/map/cards/${name.replace('.blt', '.json')}`, card = existsSync(cards) ? (JSON.parse(readFileSync(cards, 'utf8')) as CardFile) : null, stands = (t: TileData): TileData => applyCards(underArches(t)!, card), a = buildPlain(stands(full)), c = buildPlain(stands(await parseTile(out))); const same = (x: ArrayLike<number>, y: ArrayLike<number>): boolean => x.length === y.length && Array.prototype.every.call(x, (v: number, i: number) => v === y[i]);
  for (const key of Object.keys(a) as (keyof typeof a)[]) { const x = a[key] as unknown, y = c[key] as unknown; if (typeof x === 'number' ? x === y : key === 'position' ? (x as Float32Array).length === (y as Float32Array).length : same(x as Uint8Array, y as Uint8Array)) continue; throw new Error(`${name}: ${key} comes out differently`); }
  for (let k = 0; k < a.position.length; k++) { const d = Math.abs(a.position[k] - c.position[k]); if (d > worst) worst = d; } if (worst > .0051) throw new Error(`${name}: ${worst} m off`);
  writeFileSync(`${to}/${name}`, out); was += file.length; now += out.length; count++;

  // The same for the measured fronts: only what the skyline reads of them (which walls, how high, what colour), found by watching it read. Then it is built from that, and nothing may differ.
  const list = `public/map/fronts/${name.replace('.blt', '.json')}`; if (!existsSync(list)) continue; const text = readFileSync(list), all = JSON.parse(text.toString('utf8')) as FrontFile, tile = stands(await parseTile(out)), { seen, cut } = watched(all), d = buildPlain(tile, byBuilding(seen)), little = Buffer.from(JSON.stringify(cut()));
  const e2 = buildPlain(tile, byBuilding(JSON.parse(little.toString('utf8')) as FrontFile)), f = buildPlain(tile, byBuilding(all)); for (const key of Object.keys(d) as (keyof typeof d)[]) for (const other of [e2, f]) { const x = d[key] as unknown, y = other[key] as unknown; if (typeof x === 'number' ? x !== y : !same(bytesOf(x), bytesOf(y))) throw new Error(`${name}: ${key} comes out differently from the short list of fronts`); }
  writeFileSync(`${to}/${name.replace('.blt', '.json')}`, little); long += gzipSync(text).length; short += gzipSync(little).length; lists++;
}
console.log(`${count} tiles for the skyline: ${(now / 1e6).toFixed(1)} MB instead of ${(was / 1e6).toFixed(1)} MB, at most ${(worst * 1000).toFixed(1)} mm off; ${lists} lists of fronts for it, ${(short / 1e6).toFixed(1)} MB instead of ${(long / 1e6).toFixed(1)} MB as they are sent`);
