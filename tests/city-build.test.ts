import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { loadTile } from '../src/map';
import { fileSource } from '../src/map/node';
import { buildPlain } from '../src/view/city/build/building';
import { buildMid, buildNear, buildTile, respill, roomLib } from '../src/view/city/build/tile';
import { fixtureTile } from '../src/view/city/fixture';
import { Geo, type MeshOut } from '../src/view/city/kit/geo';
import { Rng } from '../src/view/city/kit/rng';
import { setPrint } from '../src/view/city/kit/print';
import { PROPS } from '../src/view/city/props';

const lib = roomLib(JSON.parse(readFileSync('public/textures/city/rooms.json', 'utf8')).rooms); setPrint(JSON.parse(readFileSync('public/textures/city/print.json', 'utf8')));
const sound = (m: MeshOut, name: string): number => { const n = m.position.length / 3; let bad = 0; for (const v of m.position) if (!Number.isFinite(v)) bad++; for (const v of m.uv) if (!Number.isFinite(v)) bad++; for (const i of m.index) if (i >= n) bad++; expect(bad, name).toBe(0); return m.index.length / 3; };

test('boxes face outwards', () => {
  const g = new Geo(); g.box(-1, 0, -1, 1, 2, 1); g.bevel(3, 0, -1, 5, 2, 1, .05, true); const p = g.pos, sum = [0, 0];
  for (let k = 0; k < g.ni; k += 3) { const [a, b, c] = [g.idx[k] * 3, g.idx[k + 1] * 3, g.idx[k + 2] * 3], box = p[a] > 2 ? 1 : 0, cx = box ? 4 : 0, u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; expect(n[0] * (p[a] - cx) + n[1] * (p[a + 1] - 1) + n[2] * p[a + 2]).toBeGreaterThan(-1e-6); sum[box]++; }
  expect(sum[0]).toBe(12); expect(sum[1]).toBeGreaterThan(40);
});
test('the same seed gives the same street', () => { const a = new Rng(7), b = new Rng(7); for (let i = 0; i < 50; i++) expect(a.f()).toBe(b.f()); });
test('a real Soho tile builds clean, twice the same, within budget', async () => {
  const s = fileSource(), t = await loadTile(s, -2, -5), a = buildTile(t, [t], lib, 23.6, () => 0), b = buildTile(t, [t], lib, 23.6, () => 0); const mids = [0, 1, 2, 3].map((q) => buildMid(a.state, q, lib)), mid = mids.flatMap((m) => m.cells).reduce((n, m, i) => n + sound(m, `mid ${i}`), 0), far = sound(a.out.far, 'far'), ground = sound(a.out.ground, 'ground'); sound(a.out.decal, 'decal');
  expect(mid / t.buildings.length).toBeLessThan(2400); expect(far / t.buildings.length).toBeLessThan(600); expect(ground).toBeLessThan(30000); expect(b.out.far.index.length).toEqual(a.out.far.index.length); expect(a.out.signs.length, 'shops have names from far away').toBeGreaterThan(20); expect(mids.some((m) => m.signs.length > 0), 'closer up there are more').toBe(true); const plain = buildPlain(t); expect(sound(plain, 'plain') / t.buildings.length).toBeLessThan(90); expect(plain.ground).toBeLessThanOrEqual(32 * 32 * 6);
  expect(a.out.lamps.length).toBeGreaterThanOrEqual(t.lamps.length);
  for (const n of [0, 20, 60, 120]) expect(sound(buildNear(a.state, n, lib).mesh, `near ${n}`)).toBeGreaterThan(200); const day = respill(a.state, 13), night = respill(a.state, 4); expect(day.length).toBe(512 * 512 * 4); let d = 0; for (let i = 0; i < day.length; i += 4) d += day[i] - night[i]; expect(d, 'more shops are lit by day than at four in the morning').toBeGreaterThan(0);
}, 900_000);
test('the made-up street has every style and builds', () => { const t = fixtureTile(-2, -5); expect(t).toBeTruthy(); sound(buildTile(t!, [t!], lib, 20, () => 0).out.far, 'fixture'); });
test('every prop builds at every level, and far levels are light', () => { for (const [k, d] of Object.entries(PROPS)) for (let v = 0; v < Math.min(d.variants, 3); v++) { const n = ([0, 1, 2] as const).map((l) => { const g = new Geo(); d.build(g, l, v); return sound(g.out(), `${k} ${v} ${l}`); }); expect(n[0], k).toBeGreaterThan(0); expect(n[2], `${k} ${v} far`).toBeLessThan(k.startsWith("eros") || k.startsWith("piccadilly") ? 2500 : 700); } }, 900_000);
