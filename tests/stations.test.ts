import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { Entrance } from '../src/contracts/stations';
import { entrancesIn, mouth, stationOf, STATIONS } from '../src/map/stations';
import { Geo } from '../src/view/city/kit/geo';
import { setPrint } from '../src/view/city/kit/print';
import { TextPage } from '../src/view/city/build/shop';
import { roomLib } from '../src/view/city/build/tile';
import { parseTile } from '../src/map';
import { applyCards } from '../src/view/city/build/card';
import { doorsNear, parted, quiet, stations, withStations } from '../src/view/city/stations';
import { carve, wellOf } from '../src/view/city/stations/wells';
import type { Site } from '../src/view/city/walls/kit';
import type { Run } from '../src/view/city/walls/runs';

const lib = roomLib(JSON.parse(readFileSync('public/textures/city/rooms.json', 'utf8')).rooms); setPrint(JSON.parse(readFileSync('public/textures/city/print.json', 'utf8')));
const all = STATIONS.entrances, real = all.filter((e) => e.kind !== 'none'), about = (e: Entrance): string => `${e.id} (${e.kind})`;

it('knows every way in by one name, at a station that exists', () => {
  expect(all.length).toBeGreaterThan(200); expect(new Set(all.map((e) => e.id)).size).toBe(all.length); expect(all.filter((e) => !stationOf(e)).map(about)).toEqual([]);
  expect(STATIONS.stations.filter((s) => !s.marks.length || !all.some((e) => e.station === s.id)).map((s) => s.name)).toEqual([]);
});
it('has mouths, wells and signs of a size that people can use', () => {
  const wrong = real.flatMap((e) => {
    const m = mouth(e), o: string[] = [], say = (bad: boolean, t: string): void => { if (bad) o.push(`${about(e)}: ${t}`); };
    say(![...e.a, ...e.b, e.deep].every(Number.isFinite), 'a number is missing'); say(m.wide < .7 || m.wide > 60, `${m.wide.toFixed(1)} m wide`); say(e.kind === 'stair' && (e.deep < 1.5 || e.deep > 30), `a well ${e.deep} m long`); say(!!e.open && (e.open.bays < 1 || e.open.bays > 40 || e.open.top < 1.8 || e.open.top > 12), 'openings');
    say(!!e.roof && (e.roof.top < 2 || e.roof.top > 40), 'a roof'); for (const b of e.boards ?? []) say(!(b.y1 > b.y0) || b.y1 > 30 || !/^#[0-9a-f]{6}$/i.test(b.colour + '') || !/^#[0-9a-f]{6}$/i.test(b.ink), `board ${b.text}`); for (const s of e.signs ?? []) say(s.size < .2 || s.size > 6 || s.top < .8 || s.top > 30, `sign ${s.kind}`); return o;
  });
  expect(wrong).toEqual([]);
});
it('draws each of them at every distance without a hole in the numbers, and not too much of it', () => {
  let most = [0, 0, 0]; for (const e of real) {
    const m = mouth(e), i = Math.floor(m.x / 256), j = Math.floor(m.z / 256); expect(entrancesIn(i, j)).toContain(e);
    const site = { i, j, ox: i * 256, oz: j * 256, lib, page: new TextPage(0), glows: [], pieces: [], props: [], lamps: [], firms: [], beside: () => 'home', at: () => ({ y: 10, mat: 3 }) } as unknown as Site; stations(site, [e]); expect(site.pieces.length, about(e)).toBe(1);
    for (const lod of [0, 1, 2] as const) { const g = new Geo(1024); site.pieces[0]!.draw(g, lod); const p = g.out(); expect(p.index.length, about(e)).toBeGreaterThan(30); expect(p.position.every(Number.isFinite), about(e)).toBe(true); most[lod] = Math.max(most[lod]!, p.index.length / 3); }
  }
  expect(most[0]).toBeLessThan(30000); expect(most[1]).toBeLessThan(9000); expect(most[2]).toBeLessThan(2500);
});
it('cuts a well out of the pavement and leaves the rest of it whole', () => {
  const g = new Geo(64), n = 8, id: number[] = []; for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) id.push(g.v(a * 3, 5, b * 3, 0, 1, 0, a, b)); for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const q = a * (n + 1) + b; g.tri(id[q]!, id[q + 1]!, id[q + n + 2]!); g.tri(id[q]!, id[q + n + 2]!, id[q + n + 1]!); }
  const area = (): number => { let s = 0; for (let k = 0; k < g.ni; k += 3) { const [a, b, c] = [g.idx[k]! * 3, g.idx[k + 1]! * 3, g.idx[k + 2]! * 3]; s += Math.abs((g.pos[b]! - g.pos[a]!) * (g.pos[c + 2]! - g.pos[a + 2]!) - (g.pos[c]! - g.pos[a]!) * (g.pos[b + 2]! - g.pos[a + 2]!)) / 2; } return s; }, was = area();
  const e = { id: 'x', station: 'x', kind: 'stair', a: [110, 113], b: [112, 114.5], deep: 6, sure: 1 } as Entrance; carve(g, [wellOf(e, 5)], 100, 100); expect(area()).toBeCloseTo(was - 2.5 * 6, 3); carve(g, [wellOf(e, 12)], 100, 100); expect(area()).toBeCloseTo(was - 2.5 * 6, 3);
  carve(g, [wellOf({ ...e, a: [104, 104], b: [106, 105.5], deep: 3, skew: 2 }, 5)], 100, 100); expect(area()).toBeCloseTo(was - 2.5 * 6 - 2.5 * 3, 3); // one that leans takes just as much
});
it('ends a garden wall of the map where a stair brings the walls of its own well', () => {
  const run = (x: number[]): Run => ({ kind: 'wall', x, z: x.map(() => 0), lo: x.map(() => 5), hi: x.map(() => 7.3), in: x.map(() => 5), thick: .32, s: x.map((v) => v - x[0]!), ring: false }), e = { id: 'x', station: 'x', kind: 'stair', a: [22, -1], b: [22, 1], deep: 4, sure: 1 } as Entrance, ends = (l: Run[]): number[][] => l.map((r) => [r.x[0]!, r.x.at(-1)!].map((v) => Math.round(v)));
  expect(ends(parted([run([0, 10, 60])], [e]))).toEqual([[0, 21], [28, 60]]); expect(ends(parted([run([0, 60])], [{ ...e, a: [22, 40], b: [22, 42] }]))).toEqual([[0, 60]]); expect(parted([run([17, 26])], [e])).toEqual([]); expect(ends(parted([run([0, 60])], [{ ...e, kind: 'front' }]))).toEqual([[0, 60]]);
});

it('says the name of a station once: over a door of ours the front behind it is silent, also where the building has a card', async () => {
  const at = (e: Entrance): string => { const m = mouth(e); return `${Math.floor(m.x / 256)}_${Math.floor(m.z / 256)}`; }, read = (p: string): any => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null), twice: string[] = []; let silent = 0;
  for (const id of ['bank-13', 'holborn-1', 'goodge-street-1', 'euston-square-1']) {
    const door = real.find((e) => e.id === id)!, k = at(door), f = read(`public/map/fronts/${k}.json`); if (!f) continue; const b = readFileSync(`public/map/tiles/${k}.blt`), raw = await parseTile(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), t = withStations(applyCards(raw, read(`public/map/cards/${k}.json`)));
    const names = (q: any): string[] => (q?.fronts ?? []).flatMap((o: any) => o.houses.flatMap((h: any) => h.ground.shops.flatMap((s: any) => (s.kind === 'station' ? s.fascia?.signs ?? [] : []).map((g: any) => `${id}: ${o.building}/${o.edges[0]} ${g.text}`)))), now = names(quiet(f, doorsNear(t), t)); silent += names(f).length - now.length; twice.push(...now);
  }
  expect(twice).toEqual([]); expect(silent).toBeGreaterThan(2);
});
