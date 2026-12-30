import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { BufferGeometry } from 'three';
import { unpack } from '../../src/view/river/shape';

const names = (dir: string, end: string): string[] => readdirSync(dir).filter((f) => f.endsWith(end) && f !== 'bed.bin').map((f) => f.slice(0, -end.length)).sort();

test('every boat of the river is packed for the game, in three levels', async () => {
  const all = names('public/models/river', '.bin'); expect(all).toEqual(names('tools/assets/river/glb', '.glb')); expect(all.length).toBeGreaterThan(30);
  for (const name of all) {
    const b = readFileSync(`public/models/river/${name}.bin`), levels: BufferGeometry[] = []; for await (const g of unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)) levels.push(g);
    expect(levels.length, name).toBe(3); let was = Infinity;
    for (const g of levels) {
      const n = g.attributes.position.count, { center, radius } = g.boundingSphere!, p = g.attributes.position.array, i = g.index!.array; expect(n, name).toBeLessThanOrEqual(was); was = n; expect(Object.keys(g.attributes).sort()).toEqual(['fin', 'normal', 'position', 'shade']); expect(i.length % 3).toBe(0);
      let high = 0, out = 0; for (const k of i) high = Math.max(high, k); for (let k = 0; k < p.length; k += 3) out = Math.max(out, Math.hypot(p[k] - center.x, p[k + 1] - center.y, p[k + 2] - center.z)); expect(high, name).toBeLessThan(n); expect(out, name).toBeLessThan(radius + 0.02);
      const dull = g.attributes.normal, o = Array.from({ length: Math.min(n, 200) }, (_, k) => Math.hypot(dull.getX(k), dull.getY(k), dull.getZ(k))); expect(Math.min(...o), name).toBeGreaterThan(0.95);
    }
  }
});
