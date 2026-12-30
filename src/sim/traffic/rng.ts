import type { Rng } from '../rng';

/** Index drawn in proportion to its weight, or -1 when every weight is 0. */
export const weighted = (rng: Rng, w: ArrayLike<number>, n = w.length): number => {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += w[i];
  if (!(sum > 0)) return -1;
  let r = rng() * sum;
  for (let i = 0; i < n; i++) { r -= w[i]; if (r < 0) return i; }
  for (let i = n - 1; i >= 0; i--) if (w[i] > 0) return i;
  return -1;
};

/** Bell curve cut off at 2.5 standard deviations, so nobody is a freak. */
export const around = (rng: Rng, mean: number, sd: number): number => mean + sd * Math.max(-2.5, Math.min(2.5, rng.normal()));

/** A fixed number from 0 to 1 for a thing with an id: the same every time it is asked. */
export const hash01 = (n: number, salt = 0): number => {
  let h = Math.imul((n | 0) ^ 0x5f356495, 0x9e3779b1) ^ Math.imul((salt | 0) + 0x3c6ef372, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
