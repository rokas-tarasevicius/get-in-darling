/**
 * Puts fronts written by hand where the game finds them, and says in words what is wrong with them. Called by `survey write`.
 *   node tools/run.mjs tools/streets/hand/pack.ts fronts.json [shared read/hand folder]
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import type { Front, FrontFile } from '../../../src/contracts/front';
import { EdgeKind, type TileData } from '../../../src/contracts/tile';
import { loadManifest, parseTile } from '../../../src/map';
import { fileSource } from '../../../src/map/node';
import { faults } from './faults';

type Written = Front & { /** Where its left end stands: finds the edge again after the map was baked anew. */ at?: [number, number] };
const [list, shared] = process.argv.slice(2), OUT = 'public/map/fronts/', fronts = JSON.parse(readFileSync(list, 'utf8')) as Written[], todo = new Map<number, Written[]>(); for (const f of fronts) (todo.get(f.building) ?? todo.set(f.building, []).get(f.building)!).push(f);
const read = (f: string): FrontFile | null => (existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as FrontFile) : null);
/** One front a line, so that two people's work on one tile merges by itself. */
const text = (tile: string, l: readonly Front[]): string => `{"v":1,"tile":"${tile}","fronts":[\n${[...l].sort((a, b) => a.building - b.building || a.edges[0] - b.edges[0]).map((f) => JSON.stringify(f)).join(',\n')}\n]}\n`;
const merge = (file: string, tile: string, l: readonly Front[]): void => { const old = (read(file)?.fronts ?? []).filter((f) => !l.some((g) => g.building === f.building && g.edges.some((e) => f.edges.includes(e)))); writeFileSync(`${file}.${process.pid}`, text(tile, [...old, ...l])); renameSync(`${file}.${process.pid}`, file); };

// the tiles these buildings are likely to be in come first
const seen = new Set(readdirSync(OUT).filter((f) => /^-?\d+_-?\d+\.json$/.test(f) && read(OUT + f)!.fronts.some((q) => todo.has(q.building))).map((f) => f.slice(0, -5))), tiles = (await loadManifest(fileSource(`${process.cwd()}/public/map/`))).tiles.map((t) => `${t.i}_${t.j}`).sort((a, b) => +seen.has(b) - +seen.has(a)), at = fronts.find((f) => f.at)?.at; if (at) { const far = (k: string): number => { const [i, j] = k.split('_').map(Number); return Math.hypot(i * 256 + 128 - at[0], j * 256 + 128 - at[1]); }; tiles.sort((a, b) => far(a) - far(b)); }
const by = new Map<string, Front[]>(), wrong: string[] = []; for (const k of tiles) {
  if (!todo.size) break; const raw = readFileSync(`public/map/tiles/${k}.blt`), t: TileData = await parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
  for (const b of t.buildings) { const l = todo.get(b.id); if (!l) continue; todo.delete(b.id); const r = b.rings[0], n = r.length / 2; for (const { at: p, ...f } of l) {
    if (p) { const d = (e: number): number => Math.hypot(r[2 * e] - p[0], r[2 * e + 1] - p[1]); if (!(f.edges[0] < n && d(f.edges[0]) < .8)) { const e = Array.from({ length: n }, (_, i) => i).filter((i) => (b.edges[i] ?? 0) === EdgeKind.Front).sort((x, y) => d(x) - d(y))[0]; if (e !== undefined && d(e) < 2) { console.log(`building ${b.id}: edge ${f.edges[0]} is edge ${e} on the new map`); f.edges = f.edges.map((_, i) => (e + i) % n); } } }
    wrong.push(...faults(f, t)); (by.get(k) ?? by.set(k, []).get(k)!).push(f); } }
}
for (const [id] of todo) wrong.push(`building ${id}: not on our map any more`);
for (const [k, l] of by) {
  merge(`${OUT}${k}.json`, k, l); if (shared) { mkdirSync(shared, { recursive: true }); const lock = `${shared}/.${k}.lock`; for (let i = 0; ; i++) { try { mkdirSync(lock); break; } catch (e) { if (i > 300) throw e; try { if (Date.now() - statSync(lock).mtimeMs > 20000) rmdirSync(lock); /* whoever held it is gone */ } catch { /* it was freed just now */ } await new Promise((f) => setTimeout(f, 100)); } } try { merge(`${shared}/${k}.json`, k, l); } finally { rmdirSync(lock); } }
  console.log(`${k}: ${l.length} fronts written${shared ? ', here and in the streets folder' : ''}`);
}
const all = readdirSync(OUT).map((f) => /^(-?\d+_-?\d+)\.json$/.exec(f)?.[1]).filter(Boolean).sort(); writeFileSync(`${OUT}index.json`, `${JSON.stringify({ tiles: all })}\n`);
if (wrong.length) { console.log(`\n${wrong.length} things are wrong:\n  ${wrong.join('\n  ')}`); process.exitCode = 1; } else console.log('Nothing wrong with them.');
