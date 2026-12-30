/** Seeded random numbers. Sim code never uses Math.random, so the same seed always gives the same drive. */
export interface Rng {
  /** 0 up to but not including 1. */ (): number;
  range(lo: number, hi: number): number;
  /** Whole number from lo to hi, both included. */ int(lo: number, hi: number): number;
  pick<T>(list: readonly T[]): T;
  chance(p: number): boolean;
  /** Bell curve around 0 with standard deviation 1. */ normal(): number;
  /** A separate stream, so adding a call in one system does not change another. */ fork(name: string): Rng;
}
export const hashString = (s: string, seed = 0): number => { let h = 2166136261 ^ seed; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export function createRng(seed: number): Rng {
  let a = (seed ^ 0x9e3779b9) >>> 0;
  const next = (() => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }) as Rng;
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (lo, hi) => lo + Math.floor((hi - lo + 1) * next());
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.chance = (p) => next() < p;
  next.normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  next.fork = (name) => createRng(hashString(name, seed));
  return next;
}

const lattice = (i: number, k: number): number => { let h = Math.imul(i, 374761393) ^ Math.imul(k, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth random field fixed to the ground, 0 to 1, features about one unit across. */
export const groundNoise = (x: number, z: number): number => {
  const i = Math.floor(x), k = Math.floor(z); let u = x - i, v = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = lattice(i, k), b = lattice(i + 1, k), c = lattice(i, k + 1), d = lattice(i + 1, k + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
