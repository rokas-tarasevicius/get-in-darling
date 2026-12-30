import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import type { ParkedCar } from '../../src/contracts';
import { boxGap } from '../../src/sim/traffic/geom';
import { loadManifest, loadSimMap } from '../../src/map';
import { parseTile } from '../../src/map/tiles';
import { project } from '../../src/map/line';
import { fileSource } from '../../src/map/node';

it('draws every parked solid and leaves junctions, zebras and double lines clear across tile boundaries', { timeout: 900_000 }, async () => {
  const src = fileSource(), man = await loadManifest(src), cars = (await loadSimMap(src)).parked!;
  const key = (x: number, z: number, van: boolean, variant: number) => [Math.round(x * 100), Math.round(z * 100), van, variant].join(',');
  const missing = new Map(cars.map((p) => [key(p.x, p.z, p.van, p.variant), p]));
  expect(missing.size).toBe(cars.length);
  expect(cars.length).toBeGreaterThan(100);
  // A long marking can live in another tile. Index the cars once and check the entire line.
  const bins = new Map<number, ParkedCar[]>(), cell = (x: number) => Math.floor(x / 32);
  for (const p of cars) {
    const id = cell(p.x) * 65536 + cell(p.z);
    if (!bins.has(id)) bins.set(id, []);
    bins.get(id)!.push(p);
  }
  for (const { i, j } of man.tiles) {
    const tile = await parseTile(gunzipSync(new Uint8Array(await src(`tiles/${i}_${j}.blt`))));
    for (const p of tile.props) if (p.kind === 'parked-car' || p.kind === 'parked-van') {
      const id = key(p.x, p.z, p.kind === 'parked-van', p.variant), car = missing.get(id);
      if (!car || Math.abs(car.heading - p.heading) > 0.002) throw new Error(`Unmatched parked vehicle at ${id}`);
      missing.delete(id);
    }
    for (const { kind, pts } of tile.marks) {
      const radius = kind === 'giveway' || kind === 'stop' ? 24 : kind === 'zebra' || kind === 'zigzag' ? 7 : kind === 'double-yellow' || kind === 'double-red' ? 2.3 : 0;
      if (!radius) continue;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let k = 0; k < pts.length; k += 3) {
        x0 = Math.min(x0, pts[k]); x1 = Math.max(x1, pts[k]);
        z0 = Math.min(z0, pts[k + 2]); z1 = Math.max(z1, pts[k + 2]);
      }
      for (let a = cell(x0 - radius); a <= cell(x1 + radius); a++) for (let b = cell(z0 - radius); b <= cell(z1 + radius); b++) {
        for (const p of bins.get(a * 65536 + b) ?? []) {
          if (project(pts, p.x, p.z).dist < (radius === 24 && !p.van ? 13 : radius)) throw new Error(`Parked on ${kind} at ${p.x}, ${p.z}`);
        }
      }
    }
  }
  expect([...missing.keys()].slice(0, 5)).toEqual([]);
});

it('keeps parked vehicles apart on bends and across tile boundaries', { timeout: 900_000 }, async () => {
  const cars = (await loadSimMap(fileSource())).parked!, bins = new Map<number, ParkedCar[]>();
  const box = (p: ParkedCar) => [p.x, p.z, p.heading, p.length / 2, p.van ? 0.98 : 0.9] as const;
  for (const p of cars) {
    const key = Math.floor(p.x / 12) * 65536 + Math.floor(p.z / 12);
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
      for (const q of bins.get(key + i * 65536 + j) ?? []) {
        if (boxGap(...box(p), ...box(q)) < 0.02) throw new Error(`Parked vehicles overlap at ${p.x}, ${p.z}`);
      }
    }
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key)!.push(p);
  }
  // Soho Square, at the corner by the garden. There were two in one spot.
  expect(cars.filter((p) => Math.hypot(p.x + 346.5, p.z + 1269) < 3).length).toBe(1);
});
