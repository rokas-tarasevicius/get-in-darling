import { expect, test } from 'vitest';
const own = Math.hypot; const { hypot } = await import('./hypot');

test('gives what the browser gives, to the last bit', () => {
  let seed = 1; const next = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647, some = (): number => (next() - 0.5) * 10 ** (next() * 12 - 6); let wrong = 0;
  for (let i = 0; i < 400_000; i++) { const a = some(), b = i % 7 ? some() : i % 2 ? a : -a, c = i % 5 ? some() : 0; if (hypot(a, b) !== own(a, b) || hypot(a, b, c) !== own(a, b, c) || hypot(0, b) !== own(0, b)) wrong++; }
  expect(wrong).toBe(0);
});
test('and for what is not quite a number', () => {
  const odd = [0, -0, 1, -3, NaN, Infinity, -Infinity, 1e-320, 1e300, 5e-324];
  for (const a of odd) for (const b of odd) { expect(hypot(a, b), `${a} ${b}`).toBe(own(a, b)); for (const c of odd) expect(hypot(a, b, c), `${a} ${b} ${c}`).toBe(own(a, b, c)); }
  const any = hypot as (...v: number[]) => number; expect(any()).toBe(0); expect(any(-3)).toBe(3); expect(any(1, 2, 3, 4)).toBe(own(1, 2, 3, 4)); expect(Math.hypot).toBe(hypot);
});
