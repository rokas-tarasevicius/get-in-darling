import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { FrontFile } from '../src/contracts/front';
import { skinKey, type SkinFile, type SkinIndex } from '../src/contracts/skins';
import { parseTile } from '../src/map/tiles';
import { buildBuilding } from '../src/view/city/build/building';
import { byBuilding } from '../src/view/city/build/houses';
import { TextPage } from '../src/view/city/build/shop';
import { PER_TILE, Wardrobe } from '../src/view/city/build/worn';
import { Geo } from '../src/view/city/kit/geo';

const K = '-1_-5', fronts = JSON.parse(readFileSync(`public/map/fronts/${K}.json`, 'utf8')) as FrontFile, lib = { byKind: {}, avg: [[.3, .2, .1]] } as never;
/** A skin file for the first fronts of a tile, as the baker would write it: a sharp ground floor and the floors above. */
const file = (n: number, spoil = ''): SkinFile => ({ v: 1, tile: K, by: ['nobody'], pages: [{ file: 'a', half: 'b' }], fronts: fronts.fronts.slice(0, n).map((f) => { const top = Math.max(...f.houses.map((h) => h.top)); return { building: f.building, edge: f.edges[0]!, of: spoil || skinKey(f), real: 1, seen: ['2026-06'], patches: [{ x0: 0, x1: f.length, y0: 0, y1: 4.4, page: 0, u: 8, v: 8, w: 400, h: 352, real: 1 }, { x0: 0, x1: f.length, y0: 3.6, y1: top, page: 0, u: 8, v: 400, w: 200, h: 360, real: 1 }] }; }) });
const build = async (w: Wardrobe, lod: 0 | 1 | 2, only: Set<number>): Promise<Geo[]> => { const raw = readFileSync(`public/map/tiles/${K}.blt`), t = await parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), m = byBuilding(fronts), page = new TextPage(0); return t.buildings.filter((b) => only.has(b.id)).map((b) => { const g = new Geo(4096); buildBuilding(g, lod, b, { ox: t.i * 256, oz: t.j * 256, page, glows: [], lib, slot: 1, fronts: m, skins: w }); return g; }); };

describe('walls that wear their photograph', () => {
  const some = new Set(fronts.fronts.slice(0, 12).map((f) => f.building));
  it('have the same numbers at every level of detail, inside the range of their tile', async () => {
    const w = new Wardrobe(file(12), 3), ids = async (lod: 0 | 1 | 2): Promise<string> => [...new Set((await build(w, lod, some)).flatMap((g) => { const a = g.out().aSkin; return a ? Array.from({ length: a.length / 2 }, (_, i) => a[i * 2]!) : []; }))].filter(Boolean).sort((a, b) => a - b).join(); const far = await ids(2); expect(far.length).toBeGreaterThan(10); expect(await ids(1)).toBe(far); expect(await ids(0)).toBe(far);
    for (const p of w.worn!.panels) { expect(p.id).toBeGreaterThan(3 * PER_TILE); expect(p.id).toBeLessThan(4 * PER_TILE); expect(p.patches.length).toBe(2); expect(Math.hypot(p.tx, p.tz)).toBeCloseTo(1, 5); }
  });
  it('find every point of a front at its measured metres', async () => { const w = new Wardrobe(file(12), 0); await build(w, 2, some); for (const p of w.worn!.panels) { const end = p.at + p.k * (p.long / p.k); expect(end).toBeCloseTo(p.at + p.long, 4); expect(p.k).toBeGreaterThan(.5); expect(p.k).toBeLessThan(1.8); } });
  it('stay drawn when the front has been measured again since', async () => { const w = new Wardrobe(file(12, '00000000'), 0), g = await build(w, 1, some); expect(w.worn).toBeNull(); expect(g.every((x) => !x.out().aSkin)).toBe(true); });
  it('leave a badly hidden ground floor drawn', async () => { const f = file(12); for (const q of f.fronts) q.patches[0]!.real = .3; const w = new Wardrobe(f, 0); await build(w, 2, some); expect(w.worn!.panels.every((p) => p.patches.length === 1 && p.patches[0]!.y0 > 1)).toBe(true); });
  // Many builders' checkouts leave the folder of photographs out, because it is big.
  it.skipIf(!existsSync('public/textures/skins/index.json'))('are named in the index, and the index names nothing else', async () => { const { readdirSync } = await import('node:fs'), dir = 'public/textures/skins', i = JSON.parse(readFileSync(`${dir}/index.json`, 'utf8')) as SkinIndex; expect([...i.tiles].sort()).toEqual(readdirSync(dir).filter((f) => /^-?\d+_-?\d+\.json$/.test(f)).map((f) => f.slice(0, -5)).sort()); });
});
