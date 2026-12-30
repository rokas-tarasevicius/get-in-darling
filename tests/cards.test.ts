import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, test } from 'vitest';
import type { Card, CardFile } from '../src/contracts/card';
import type { TileData } from '../src/contracts/tile';
import { parseTile } from '../src/map/tiles';
import { buildBuilding } from '../src/view/city/build/building';
import type { Front } from '../src/contracts/front';
import { upTo } from '../src/view/city/build/seen';
import { applyCards, cardLines, cardOf, measuredWalls, wornWalls } from '../src/view/city/build/card';
import { TextPage } from '../src/view/city/build/shop';
import { fixtureTile } from '../src/view/city/fixture';
import { Geo } from '../src/view/city/kit/geo';
import { cardFaults, fileFaults } from '../tools/buildings/faults';

/** Every building card, before it reaches a street. One file only: CARDS=7_4 npx vitest run tests/cards.test.ts */
const DIR = 'public/map/cards/', files = existsSync(DIR) ? readdirSync(DIR).filter((f) => /^-?\d+_-?\d+\.json$/.test(f)) : [], some = process.env.CARDS ? files.filter((f) => process.env.CARDS!.split(',').includes(f.slice(0, -5))) : files.filter((_, i) => i % Math.max(1, Math.ceil(files.length / 24)) === 0); // the collector has built every card before it lands; here a sample will do
describe('building cards', () => {
  it('are all in the index, and nothing else is', () => { expect([...(JSON.parse(readFileSync(`${DIR}index.json`, 'utf8')) as { tiles: string[] }).tiles].sort()).toEqual(files.map((f) => f.slice(0, -5)).sort()); });
  it.each(some.length ? some : ['none'])('%s', async (name) => { if (name === 'none') return; const f = JSON.parse(readFileSync(DIR + name, 'utf8')) as CardFile; expect(f.v).toBe(1); expect(`${f.tile}.json`).toBe(name); const raw = readFileSync(`public/map/tiles/${f.tile}.blt`), t = await parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), wrong = fileFaults(f, t); expect(wrong, wrong.join('\n')).toEqual([]); }, 120_000);
});

const street = (): TileData => structuredClone(fixtureTile(-2, -5)!), of = (t: TileData, over: Partial<Card> = {}): Card => { const b = t.buildings[0]; return { id: b.id, of: [b.id], axis: 0, parts: [{ piece: b.id, top: 40, floors: 12, look: 'a' }], looks: { a: { kind: 'frame', wall: { material: 'red-brick', colour: '#8d5641' }, bay: 3, glass: '#5c6e78' } }, sure: .9, ...over }; };
const put = (t: TileData, c: Card): TileData => applyCards(t, { v: 1, tile: '-2_-5', cards: [c] });
test('a card gives a building its height, floors and face, and leaves its neighbours alone', () => {
  const t = street(), n = t.buildings.length, was = t.buildings[0], u = put(t, of(t)), b = u.buildings.find((x) => x.id === was.id)!; expect(u.buildings.length).toBe(n); expect(b.eaves - b.base).toBeCloseTo(40); const lines = cardLines(b, 1.1)!; expect(lines.length).toBe(13); expect(lines[12]).toBeCloseTo(38.9); expect(cardFaults(of(t), t)).toEqual([]);
  for (const kind of ['windows', 'frame', 'bands', 'curtain', 'decks', 'blank', 'louvres'] as const) expect(cardFaults(of(t, { looks: { a: { kind, balcony: { kind: 'glass', every: 2 }, corners: { kind: 'bars', wide: 2 }, fins: { out: .3 }, accents: ['#c03030', '#3030c0'] } } }), t), kind).toEqual([]);
  for (const kind of ['flat', 'gable', 'hip', 'mansard', 'pyramid', 'dome', 'slope'] as const) expect(cardFaults(of(t, { parts: [{ piece: was.id, top: 20, look: 'a', roof: { kind, rise: 5, to: 'e', plant: 3, screen: 2, lit: '#ffeecc' } }] }), t), kind).toEqual([]);
});
test('a tower on a podium: the wall between them is not drawn, and an outline may run either way round', () => {
  const t = street(), r = t.buildings[0].rings[0], [x0, z0, x1, z1] = [Math.min(r[0], r[2], r[4]), Math.min(r[1], r[3], r[5]), Math.max(r[0], r[2], r[4]), Math.max(r[1], r[3], r[5])], m = (x0 + x1) / 2, c = of(t, { parts: [{ ring: [x0, z0, m, z0, m, z1, x0, z1], top: 30, look: 'a' }, { ring: [m, z1, x1, z1, x1, z0, m, z0], top: 12, look: 'a' }] }), u = put(t, c), [a, b] = u.buildings.filter((q) => cardOf(q)); expect(cardFaults(c, t)).toEqual([]);
  expect(a.id).not.toBe(b.id); const covered = [...cardOf(a)!.cover].filter((v) => Math.abs(v - (a.base + 12)) < .1); expect(covered.length, 'one wall of the tower stands behind the podium up to its roof').toBeGreaterThan(0);
});
test('a plot fenced off for building works has boards along its open sides, once', () => {
  const t = street(), b = t.buildings[0], bare = { ...t, props: t.props.filter((p) => p.kind !== 'hoarding') }, boards = (u: TileData): number => u.props.filter((p) => p.kind === 'hoarding').length, c = of(t, { parts: [], fenced: true }), once = put(bare, c), n = boards(once); expect(n).toBeGreaterThan(0);
  const r = b.rings[0]; let open = 0; for (let i = 0; i < b.edges.length; i++) if (b.edges[i] !== 1 && b.edges[i] !== 4) { const j = ((i + 1) % b.edges.length) * 2; open += Math.hypot(r[j] - r[i * 2], r[j + 1] - r[i * 2 + 1]); }
  expect(Math.abs(once.props.filter((p) => p.kind === 'hoarding').reduce((s, p) => s + p.length!, 0) - open)).toBeLessThan(1.3 * b.edges.length);
  expect(boards(put({ ...bare, props: once.props }, c)), 'the map has them already').toBe(n); expect(boards(put(bare, of(t, { parts: [] })))).toBe(0);
});
test('a building that is gone is gone, and a broken card says what is wrong', () => { const t = street(), id = t.buildings[0].id; expect(put(t, of(t, { parts: [] })).buildings.some((b) => b.id === id)).toBe(false); expect(cardFaults(of(t, { of: [1e9] }), t)[0]).toMatch(/none of its pieces/); expect(cardFaults(of(t, { parts: [{ piece: id, top: 40, look: 'x' }] }), t)[0]).toMatch(/no face/); });
test('a card with far more detail than the game can draw is refused, and long walls may have more than short ones', () => {
  const t = street(), r = t.buildings[0].rings[0], x = r[0], z = r[1], box = (a: number, w: number): number[] => [x + a, z, x + a + w, z, x + a + w, z + 14, x + a, z + 14], fine = { a: { kind: 'windows' as const, bay: .7, win: [.4, 1.2, .5] as [number, number, number], panes: [3, 3] as [number, number], balcony: { kind: 'bars' as const, every: 1 } } };
  expect(cardFaults(of(t, { parts: [{ ring: box(0, 180), top: 200, floors: 62, look: 'a' }], looks: fine }), t).join()).toMatch(/triangles at level 0/);
  expect(cardFaults(of(t, { parts: [{ ring: box(0, 90), top: 24, floors: 6, look: 'a' }], looks: { a: { kind: 'windows', bay: 3.4 } } }), t)).toEqual([]);
});
test('a wall measured from photographs is drawn on a card of any style, unless the card says that the front is wrong', () => {
  const t = street(), was = t.buildings[0], r = was.rings[0], L = Math.hypot(r[2] - r[0], r[3] - r[1]), wall = { material: 'stucco', colour: '#d8d4c8' } as const, front: Front = { building: was.id, edges: [0], length: L, seen: '2026-06', sure: .8, houses: [{ x0: 0, x1: L, top: 14, wall, ground: { top: 4, shops: [] }, storeys: [{ y0: 4, y1: 8, windows: [{ x: L / 2, w: 1.2, y0: 5, y1: 7, kind: 'sash' }] }] }] }, fronts = new Map([[was.id, [front]]]);
  const draw = (c: Card, f?: typeof fronts): number => { const g = new Geo(8192); for (const b of put(t, c).buildings.filter((q) => cardOf(q))) buildBuilding(g, 1, b, { ox: 0, oz: 0, page: new TextPage(0), glows: [], lib: { byKind: {}, avg: [[.3, .2, .1]] }, slot: 1, fronts: f }); return g.ni; };
  for (const looks of [{ a: { kind: 'frame', bay: 3 } }, { a: { style: 'portland-commercial' } }] as Card['looks'][]) {
    const c = of(t, { looks }), b = put(t, c).buildings.find((q) => cardOf(q))!; expect(measuredWalls(b, fronts)?.walls.size).toBe(1); expect(draw(c, fronts)).not.toBe(draw(c));
    const wrong = of(t, { looks, over: [`${was.id}/0`] }); expect(measuredWalls(put(t, wrong).buildings.find((q) => cardOf(q))!, fronts)).toBeNull(); expect(cardFaults(wrong, t)).toEqual([]);
  }
  expect(cardFaults(of(t, { over: ['7/0'] }), t).join()).toMatch(/no front of this building/);
});
test('a front measured up to the roof is drawn once, although its card has a foot and a body', () => {
  const t = street(), was = t.buildings[0], r = was.rings[0], L = Math.hypot(r[2] - r[0], r[3] - r[1]), wall = { material: 'stucco', colour: '#d8d4c8' } as const, front: Front = { building: was.id, edges: [0], length: L, seen: '2026-06', sure: .8, houses: [{ x0: 0, x1: L, top: 20, wall, ground: { top: 5, shops: [] }, storeys: [6, 10, 14].map((y) => ({ y0: y, y1: y + 4, windows: [{ x: L / 2, w: 1.2, y0: y + 1, y1: y + 3, kind: 'sash' as const }] })) }] }, fronts = new Map([[was.id, [front]]]);
  const parts = (top: number, ring?: number[]): Card['parts'] => [{ piece: was.id, top: 6, floors: 1, look: 'a' }, { ...(ring ? { ring } : { piece: was.id }), base: 6, top, floors: 5, look: 'a' }], two = (c: Card): [ReturnType<typeof cardOf>, TileData['buildings']] => { const b = put(t, c).buildings.filter((q) => cardOf(q)); return [cardOf(b[1]!), b]; };
  for (const [top, high] of [[20.5, 20.5], [28, 20]] as const) { const [, [foot, body]] = two(of(t, { parts: parts(top) })), up = [...measuredWalls(foot!, fronts)!.walls.values()][0]!.up!, w = wornWalls(body!, fronts)!; expect(up).toBeCloseTo(high); expect(w.card!.worn!.size).toBe(1); expect(w.card!.cover[[...w.card!.worn!.keys()][0]!]).toBeCloseTo(foot!.base + high); }
  // What stands ten metres back is another wall: the foot ends at its own roof.
  const mid = (i: number): number => (r[i] + r[i + 2]!) / 2, cx = r.filter((_, i) => i % 2 === 0).reduce((q, v) => q + v, 0) / (r.length / 2), cz = r.filter((_, i) => i % 2).reduce((q, v) => q + v, 0) / (r.length / 2), back = [...r].map((v, i) => (i % 2 ? cz + (v - cz) * .3 : cx + (v - cx) * .3)); expect(Math.hypot(mid(0) - cx, mid(1) - cz)).toBeGreaterThan(3);
  const [, [foot, body]] = two(of(t, { parts: parts(20.5, back) })); expect([...measuredWalls(foot!, fronts)!.walls.values()][0]!.up).toBeUndefined(); expect(wornWalls(body!, fronts)).toBeNull();
});
test('nothing of a measured front hangs in the air above its wall: an attic stands to its full height, a floor that stands back is left out', () => {
  const t = street(), was = t.buildings[0], r = was.rings[0], L = Math.hypot(r[2] - r[0], r[3] - r[1]), wall = { material: 'stucco', colour: '#d8d4c8' } as const, front: Front = { building: was.id, edges: [0], length: L, seen: '2026-06', sure: .8, houses: [{ x0: 0, x1: L, top: 19.4, wall, ground: { top: 5, shops: [] }, bands: [{ kind: 'parapet', y: 18.9, h: .45 }], storeys: [5, 9, 13, 16.6].map((y) => ({ y0: y, y1: y + 2.8, windows: [{ x: L / 2, w: 1.2, y0: y + .6, y1: y + 2, kind: 'sash' as const }] })) }] }, fronts = new Map([[was.id, [front]]]);
  const alone = (top: number): number | undefined => [...measuredWalls(put(t, of(t, { parts: [{ piece: was.id, top, floors: 3, look: 'a', roof: { kind: 'mansard', rise: 3.5 } }] })).buildings.find((q) => cardOf(q))!, fronts)!.walls.values()][0]!.alone;
  expect(alone(15), 'Buckingham Gate: the sun shone through between the attic windows').toBeCloseTo(19.4); expect(alone(19.4)).toBeUndefined(); expect(alone(8), 'eleven metres more are another part of the building').toBeUndefined();
  const h = front.houses[0]!, low = upTo(h, 8); expect(upTo(h, 19.4)).toBe(h); expect(low.storeys.flatMap((q) => q.windows).every((o) => o.y1 < 8)).toBe(true); expect(low.storeys.length).toBe(1); expect(low.bands).toEqual([]);
});
test('the ground floor of a side with a face of its own is made of what that face is made of', () => {
  const t = street(), dark = { material: 'dark-brick', colour: '#3a3532' } as const, pale = { material: 'stucco', colour: '#d8d4c8' } as const, face = (wall: typeof dark | typeof pale): Card['looks'][string] => ({ kind: 'windows', wall, bay: 3 }), tints = (sides?: Card['parts'][number]['sides']): Set<string> => { const g = new Geo(8192), c = of(t, { looks: { a: face(pale), b: face(dark) }, parts: [{ piece: t.buildings[0].id, top: 24, floors: 7, look: 'a', sides }] }), b = put(t, c).buildings.find((q) => cardOf(q))!; buildBuilding(g, 1, b, { ox: 0, oz: 0, page: new TextPage(0), glows: [], lib: { byKind: {}, avg: [[.3, .2, .1]] }, slot: 1 }); const out = new Set<string>(); for (let i = 0; i < g.nv; i++) { const y = g.pos[i * 3 + 1] - b.base; if (y > -.1 && y < .5 && Math.abs(g.nrm[i * 4 + 1]) < 40) out.add([g.col[i * 4], g.col[i * 4 + 1], g.col[i * 4 + 2]].map((v) => Math.round(v * 8)).join()); } return out; };
  const one = tints(), all = tints({ n: 'b', e: 'b', s: 'b', w: 'b' }); expect([...all].some((k) => !one.has(k)), 'dark brick on the ground floor too').toBe(true); expect([...one].filter((k) => !all.has(k)).length, 'and no stucco left there').toBeGreaterThan(0);
});
test('a windowless wall can have blind arches, and stays within its triangles', () => {
  const t = street(), size = (look: Card['looks'][string], lod: 0 | 1 | 2): number => { const g = new Geo(8192), c = of(t, { looks: { a: look } }); expect(cardFaults(c, t)).toEqual([]); buildBuilding(g, lod, put(t, c).buildings.find((q) => cardOf(q))!, { ox: 0, oz: 0, page: new TextPage(0), glows: [], lib: { byKind: {}, avg: [[.3, .2, .1]] }, slot: 1 }); return g.ni / 3; };
  const wall = { material: 'stucco', colour: '#d2cec0' } as const; for (const lod of [0, 1] as const) expect(size({ kind: 'blank', wall, blind: 'arches', bay: 4.5, order: true }, lod)).toBeGreaterThan(size({ kind: 'blank', wall }, lod) * 1.5);
});
test('walls face outwards', () => { const t = street(), u = put(t, of(t)), b = u.buildings.find((q) => cardOf(q))!, g = new Geo(8192); buildBuilding(g, 2, b, { ox: 0, oz: 0, page: new TextPage(0), glows: [], lib: { byKind: {}, avg: [[.3, .2, .1]] }, slot: 1 }); let cx = 0, cz = 0; const r = b.rings[0], n = r.length / 2; for (let i = 0; i < n; i++) { cx += r[i * 2] / n; cz += r[i * 2 + 1] / n; } let bad = 0, all = 0; for (let i = 0; i < g.nv; i++) { const y = g.pos[i * 3 + 1] - b.base; if (y < 2 || y > 38 || Math.abs(g.nrm[i * 4 + 1]) > 40) continue; all++; if ((g.pos[i * 3] - cx) * g.nrm[i * 4] + (g.pos[i * 3 + 2] - cz) * g.nrm[i * 4 + 2] < 0) bad++; } expect(all).toBeGreaterThan(100); expect(bad / all).toBeLessThan(.02); });
