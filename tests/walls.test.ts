import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parseTile } from '../src/map/tiles';
import { GroundIndex } from '../src/view/city/build/ground';
import { TextPage } from '../src/view/city/build/shop';
import { Geo } from '../src/view/city/kit/geo';
import { setBook } from '../src/view/city/signs/book';
import { findRuns, planWalls } from '../src/view/city/walls';
import { BRIDGES } from '../src/view/city/walls/bridges';

const plan = async (name: string) => { const t = await parseTile(readFileSync(new URL(`../public/map/tiles/${name}.blt`, import.meta.url))), index = new GroundIndex(t.ground), found = findRuns(t.ground); return { t, found, make: () => planWalls(t, found, (x, z) => index.at(x, z), { byKind: { bar: [0] }, avg: [[1, 1, 1]] }, new TextPage(0), []) }; };

it('takes every upright face out of the ground mesh and knows what it is', async () => {
  const { t, found } = await plan('1_1'), { normal, index } = t.ground; let left = 0; for (let k = 0; k < found.gone.length; k++) if (!found.gone[k] && Math.abs(normal![index[k * 3] * 3 + 1]) < .3) left++;
  expect(left).toBeLessThan(12); const kinds = new Set(found.runs.map((r) => r.kind)); expect(kinds).toContain('parapet'); expect(kinds).toContain('wall'); /* the lip where a deck runs on level into the pavement is no wall */ const lip = (r: { hi: number[]; lo: number[] }): boolean => r.hi.every((y, i) => y - r.lo[i]! < 1.5); expect(found.runs.filter((r) => r.kind === 'odd' && !lip(r)).length).toBeLessThan(found.runs.length / 3);
});
it('builds bridges, arches and tunnels in three sound levels of detail', async () => {
  for (const name of ['1_1', '3_1', '15_1', '2_-4', '-7_0']) {
    const p = (await plan(name)).make(), n: number[] = []; expect(p.chunks.length).toBeGreaterThan(0); expect(p.chunks.length).toBeLessThanOrEqual(16);
    for (const lod of [0, 1, 2] as const) { const g = new Geo(4096); for (const c of p.chunks) c.draw(g, lod); const o = g.out(); expect(o.position.every(Number.isFinite), `${name} level ${lod}`).toBe(true); n.push(o.index.length / 3); }
    expect(n[2]).toBeLessThan(26000); expect(n[1]).toBeLessThan(n[0]);
  }
});
it('leaves a bridge to its model when the list says so', async () => {
  const b = BRIDGES.find((q) => q.name === 'Westminster')!, count = async (): Promise<number> => { const g = new Geo(4096); for (const c of (await plan('1_1')).make().chunks) c.draw(g, 0); return g.ni; }, all = await count(); b.model = true; const less = await count(); delete b.model; expect(less).toBeLessThan(all * .8);
});
it('hides the King’s garden behind brick all the way down Grosvenor Place, and leaves the underpass at Hyde Park Corner its low stone', async () => {
  const { palace } = await import('../src/view/city/walls/gardens'); let garden = 0;
  for (const name of ['-7_1', '-6_1', '-6_2']) for (const r of (await plan(name)).found.runs) if (r.kind === 'wall' && r.hi[0] - r.lo[0] > 2) for (let i = 0; i < r.x.length; i++) if (r.x[i] > -1577 && r.z[i] < 662 && r.z[i] > 256) { garden++; expect(palace(r.x[i], r.z[i]), `${r.x[i]},${r.z[i]}`).toBe(true); }
  expect(garden).toBeGreaterThan(20); for (const [x, z] of [[-1582, 244], [-1600, 140], [-1543, 125], [-1670, 252], [-1436, 685], [-1590, 589]]) expect(palace(x, z), `${x},${z}`).toBe(false);
});
it('puts tenants on railway arches, but none that asked to be left out', async () => {
  const { t, found } = await plan('15_2'), index = new GroundIndex(t.ground), names = (): string[] => { const page = new TextPage(0), g = new Geo(4096); for (const c of planWalls(t, found, (x, z) => index.at(x, z), { byKind: { bar: [0] }, avg: [[1, 1, 1]] }, page, []).chunks) c.draw(g, 0); return page.jobs.filter((j) => j.kind === 'fascia').map((j) => j.text); };
  const all = names(); expect(all.length).toBeGreaterThan(1); setBook({ v: 1, tiles: [], hide: [all[0]], brands: {} }); const rest = names(); setBook(null); expect(rest).not.toContain(all[0]); expect(rest.length).toBeGreaterThan(0);
});
it('paints the kerb lines of the river roads red, and leaves none on London Bridge', async () => {
  const { kerbLines } = await import('../src/view/city/walls/lines'), line = (...pts: number[]) => ({ kind: 'double-yellow' as const, pts: new Float32Array(pts), width: 0 });
  expect(kerbLines([line(400, 5, -300, 402, 5, -310)]).map((k) => k.kind)).toEqual(['double-red']); expect(kerbLines([line(2800, 14, -480, 2806, 14, -520)])).toEqual([]);
  const soho = line(-383, 20, 353, -300, 20, 340); expect(kerbLines([soho])[0]).toBe(soho); // a line that leaves the bridge keeps the part beyond it
  const over = kerbLines([line(2806, 14, -500, 2868, 14, -820)]); expect(over.length).toBe(1); expect(over[0].pts[2]).toBeLessThan(-640);
});
it('knows a roof over the road from a narrow street', async () => {
  const { buildVis } = await import('../src/view/city/build/light'), { underCover } = await import('../src/view/city/walls'), { t, found } = await plan('2_-4'), v = underCover(buildVis(2, -4, [t]), t, found);
  const ratio = (x: number, z: number, level: number): number => { const o = (level * 4096 + Math.floor((z + 1024) / 4) * 64 + Math.floor((x - 512) / 4)) * 4; return ((v[o + 1] / 255) * 2 - 1) / (v[o + 3] / 255); };
  expect(ratio(633, -900, 3)).toBeLessThan(.62); expect(ratio(633, -900, 6)).toBeGreaterThan(.86); // in the Strand underpass, and in Kingsway above it
});
it('keeps railways clear of the roads below them', async () => {
  // Leman Street, Lockington Road twice and Back Church Lane, where the laser had read the street beside the viaduct.
  for (const [x, z, street] of [[4130, -872, 12], [-1161, 3186, 3.6], [-1094, 3278, 3.2], [4249, -899, 11.8]]) {
    const t = await parseTile(readFileSync(new URL(`../public/map/tiles/${Math.floor(x / 256)}_${Math.floor(z / 256)}.blt`, import.meta.url))); expect(new GroundIndex(t.ground).at(x, z)!.y - street).toBeGreaterThan(6);
  }
});
it('shows road and no paving where a cab drives onto a bridge', async () => {
  for (const [x, z] of [[595, 341], [590, 337], [334, 331], [2865, -810], [650, -748], [4298, -330]]) { // both ends of Westminster Bridge, London Bridge, Waterloo Bridge, Vaughan Way
    const t = await parseTile(readFileSync(new URL(`../public/map/tiles/${Math.floor(x / 256)}_${Math.floor(z / 256)}.blt`, import.meta.url))); expect(new GroundIndex(t.ground).at(x, z)!.mat, `${x},${z}`).toBeLessThan(3);
  }
});
