import { expect, it } from 'vitest';
import { streetLook } from '../../src/contracts';
import { lookFor, streetBodies } from '../../src/view/people/cast';
import { gridMap } from '../fixtures/gridMap';
import { stage } from './audit';

// The crowd keeps look-alikes apart, so it has to know what a seed will look like.
it('tells the same bodies and dyes apart as the view draws', () => {
  expect(streetBodies.length).toBe(12); const dyes = new Map<number, unknown>();
  for (let i = 0; i < 400; i++) { const seed = Math.imul(i, 0x9e3779b1) >>> 1, a = streetLook(seed), b = lookFor('', seed); expect(streetBodies[a.body]).toBe(b.body); if (dyes.has(a.dye)) expect(b.clothes).toBe(dyes.get(a.dye)); else dyes.set(a.dye, b.clothes); } expect(new Set(dyes.values()).size).toBe(12);
});
it('hardly ever puts twins side by side', () => {
  const s = stage({ map: gridMap(), clock: { minutes: 1110 } }); let pairs = 0, twins = 0; s.step();
  for (const p of s.crowd.people) for (const q of s.crowd.people) if (p.id < q.id && Math.hypot(p.x - q.x, p.z - q.z) < 4) { pairs++; const a = streetLook(p.look), b = streetLook(q.look); if (a.body === b.body && a.dye === b.dye) twins++; }
  expect(pairs).toBeGreaterThan(100); expect(twins / pairs).toBeLessThan(0.002);
});
