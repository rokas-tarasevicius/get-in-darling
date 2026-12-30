import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { FrontFile } from '../src/contracts/front';
import { parseTile } from '../src/map/tiles';
import { buildBuilding, buildPlain } from '../src/view/city/build/building';
import { byBuilding, houses, leafy, unleafed } from '../src/view/city/build/houses';
import { TextPage } from '../src/view/city/build/shop';
import { Geo } from '../src/view/city/kit/geo';
import { faults } from '../tools/streets/hand/faults';

/**
 * Every measured front, before it reaches a street: does it belong to the building it names, do its parts lie where they can lie, and can it be built? It lists
 * all that is wrong with a file at once, so whoever wrote it can put it right in one go. One file only: FRONTS=-2_-4 npx vitest run tests/fronts.test.ts
 */
const DIR = 'public/map/fronts/', files = readdirSync(DIR).filter((f) => /^-?\d+_-?\d+\.json$/.test(f) && (!process.env.FRONTS || process.env.FRONTS.split(',').includes(f.slice(0, -5))));

describe('measured fronts', () => {
  it('do not take the colour of the tree in front of them', () => {
    // Royal Garden Hotel, as the machine read it through the planes; British racing green on a pub; sooty stone.
    expect(['#1c2611', '#111c09', '#2b3a2a'].map(leafy)).toEqual([true, true, true]); expect(['#7b9c4e', '#3a3a38', '#8b4938', '#26282a'].map(leafy)).toEqual([false, false, false, false]);
    const front = (sure: number) => ({ building: 1, edges: [0], length: 5, seen: '2025-06', sure, houses: [{ x0: 0, x1: 5, top: 10, wall: { material: 'glass', colour: '#1c2611' }, ground: { top: 3, shops: [] }, storeys: [{ y0: 3, y1: 6, windows: [{ x: 2, w: 1, y0: 4, y1: 5, kind: 'fixed', frame: '#394b18' }] }] }] }) as unknown as FrontFile['fronts'][number];
    const poor = unleafed(front(.25)); expect(leafy(poor.houses[0].wall.colour)).toBe(false); expect(poor.houses[0].storeys[0].windows[0].frame).toBeUndefined(); const good = front(.9); expect(unleafed(good)).toBe(good); // whoever stood before it and says it is green is right
  });
  it('are all in the index, and nothing else is', () => { if (process.env.FRONTS) return; expect((JSON.parse(readFileSync(`${DIR}index.json`, 'utf8')) as { tiles: string[] }).tiles, 'run node tools/streets/index.mjs').toEqual(files.map((f) => f.slice(0, -5)).sort()); });
  it.each(files)('%s', async (name) => {
    const f = JSON.parse(readFileSync(DIR + name, 'utf8')) as FrontFile, tile = `public/map/tiles/${name.replace('.json', '.blt')}`; expect(existsSync(tile), `there is no tile for ${name}`).toBe(true); expect(f.v).toBe(1); expect(`${f.tile}.json`).toBe(name);
    const raw = readFileSync(tile), t = await parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), wrong = f.fronts.flatMap((q) => faults(q, t)); expect(wrong, wrong.join('\n')).toEqual([]);
    const m = byBuilding(f), lib = { byKind: {}, avg: [[.3, .2, .1]] } as never, heavy: string[] = [], page = new TextPage(0);
    for (const [id, q] of m) { const b = t.buildings.find((x) => x.id === id)!; expect(houses(b, q).length, `building ${id} cannot be cut into its houses`).toBeGreaterThan(0); for (const lod of [0, 1, 2] as const) { const g = new Geo(8192); buildBuilding(g, lod, b, { ox: t.i * 256, oz: t.j * 256, page, glows: [], lib, slot: 1, fronts: m }); const long = Math.max(6, q.reduce((s, x) => s + x.length, 0)), most = [2600, 520, 170][lod]! * long; if (g.ni / 3 > most) { const bare = new Geo(8192); buildBuilding(bare, lod, b, { ox: t.i * 256, oz: t.j * 256, page, glows: [], lib, slot: 1 }); /* the rest of a big building is not the survey's fault */ if (g.ni / 3 > most + bare.ni / 3) heavy.push(`building ${id} has ${Math.round((g.ni - bare.ni) / 3 / long)} triangles more a metre measured at level ${lod} than drawn`); } for (let k = 0; k < g.nv * 3; k++) if (!Number.isFinite(g.pos[k])) throw new Error(`building ${id} has a corner nowhere`); } }
    expect(heavy).toEqual([]); expect(buildPlain(t, m).index.length).toBeGreaterThan(0);
  });
});
