import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { openBlt } from '../src/map/blt';
import type { DistanceHead } from '../src/view/city/distance';

it('the skyline in the distance has its landmarks at their true heights, and every corner it names', async () => {
  const f = await openBlt<DistanceHead>(readFileSync('public/map/distance.blt')), p = f.floats('p'), t = f.ints('t'), top = (id: string): number => { const q = f.head.items.find((x) => x.id === id)!; let y = 0; for (let i = q.first; i < q.first + q.count; i++) y = Math.max(y, p[t[i]! * 3 + 1]!); return y; };
  expect(top('the-shard')).toBeGreaterThan(300); expect(top('st-pauls')).toBeGreaterThan(110); expect(top('elizabeth-tower')).toBeGreaterThan(90); expect(top('elizabeth-tower')).toBeLessThan(110);
  const last = f.head.items.at(-1)!; expect(last.first + last.count).toBe(t.length); expect(t.length).toBeLessThan(180000); let most = 0; for (const i of t) most = Math.max(most, i); expect(most).toBe(p.length / 3 - 1);
  for (const k of ['n', 'c', 'm', 'e']) expect(f.ints(k).length / 4).toBe(p.length / 3);
});
