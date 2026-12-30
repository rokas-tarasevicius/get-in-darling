/** Small seeded random source. Same seed, same city, on every machine. */
export class Rng {
  private s: number;
  constructor(seed: number) { this.s = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ (seed >>> 13)) >>> 0 || 1; for (let i = 0; i < 3; i++) this.f(); }
  /** 0 to 1. */ f(): number { let t = (this.s = (this.s + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  r(a: number, b: number): number { return a + (b - a) * this.f(); }
  /** Integer from a to b inclusive. */ i(a: number, b: number): number { return a + Math.floor(this.f() * (b - a + 1)); }
  chance(p: number): boolean { return this.f() < p; }
  pick<T>(a: readonly T[]): T { return a[Math.min(a.length - 1, Math.floor(this.f() * a.length))]; }
  /** Weighted pick: [item, weight] pairs. */ w<T>(a: readonly (readonly [T, number])[]): T { let t = 0; for (const e of a) t += e[1]; let k = this.f() * t; for (const e of a) { k -= e[1]; if (k <= 0) return e[0]; } return a[a.length - 1][0]; }
  fork(n: number): Rng { return new Rng((Math.imul(this.s, 31) + n * 7919) >>> 0); }
}
export const hash = (a: number, b = 0, c = 0): number => { let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
/** Length of a vector. Many times faster than `Math.hypot`, which guards against numbers we never have. */
export const hyp = (x: number, y: number, z = 0): number => Math.sqrt(x * x + y * y + z * z);
