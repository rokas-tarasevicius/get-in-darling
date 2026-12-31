import { expect, it } from 'vitest';
import { streetLook } from '../../src/contracts';
import { lookFor } from '../../src/view/people/cast';
import { wardrobes } from '../../src/view/people/wardrobe';
import { gridMap } from '../fixtures/gridMap';
import { stage } from './audit';

// The crowd keeps look-alikes apart, so it has to know what a seed will look like.
it('tells the same bodies and dyes apart as the view draws', () => {
  const month = { cold: 1, mild: 5, warm: 6 }; for (const season of ['cold', 'mild', 'warm'] as const) {
    const bodies = wardrobes[season], when = { month: month[season], minutes: 720 }, seen = new Map<number, Set<number>>(); expect(bodies.length).toBe(12);
    for (let i = 0; i < 2000; i++) { const seed = Math.imul(i, 0x9e3779b1) >>> 1, a = streetLook(seed), b = lookFor('', seed, when); expect(bodies[a.body]).toBe(b.body); const all = seen.get(a.dye) ?? new Set<number>(); all.add(b.wear!.top); seen.set(a.dye, all); }
    expect(seen.size).toBe(12); const all = [...seen.values()].map((s) => [...s].sort().join()); expect(new Set(all).size).toBe(12);
  }
});
it('hardly ever puts twins side by side', () => {
  const s = stage({ map: gridMap(), clock: { minutes: 1110 } }); let pairs = 0, twins = 0; s.step();
  for (const p of s.crowd.people) for (const q of s.crowd.people) if (p.id < q.id && Math.hypot(p.x - q.x, p.z - q.z) < 4) { pairs++; const a = streetLook(p.look), b = streetLook(q.look); if (a.body === b.body && a.dye === b.dye) twins++; }
  expect(pairs).toBeGreaterThan(100); expect(twins / pairs).toBeLessThan(0.002);
});
