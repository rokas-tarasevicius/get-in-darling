/**
 * `Math.hypot` with nothing left lying about. Chrome's own puts its arguments into a list and its answer into a box each time, and the streets ask it some thousand times for every
 * picture: it was the largest single source of rubbish to be cleared away, and takes six times as long as this. The sums are the browser's own, so every answer is the same to
 * the last bit (`hypot.test.ts`; a plain root of the squares is not, in one case out of three, and a drive has to come out the same for the same seed). Import it first, on every thread.
 */
const own = Math.hypot;
export function hypot(a: number, b: number, c?: number): number {
  if (arguments.length !== 2) return arguments.length === 3 ? three(a, b, c!) : (own as (...v: unknown[]) => number)(...arguments);
  const x = Math.abs(a), y = Math.abs(b);
  if (x > y) { if (x < Infinity) { const q = y / x; return Math.sqrt(1 + q * q) * x; } } else if (y > 0 && y < Infinity) { const p = x / y; return Math.sqrt(p * p + 1) * y; }
  return own(a, b);
}
function three(a: number, b: number, c: number): number {
  const x = Math.abs(a), y = Math.abs(b), z = Math.abs(c); let m = x > y ? x : y; if (z > m) m = z; if (!(m > 0 && m < Infinity)) return own(a, b, c);
  // What the first sum lost to rounding goes into the second.
  const p = x / m, q = y / m, r = z / m, s = p * p, t = q * q, u = s + t; return Math.sqrt(u + (r * r - (u - s - t))) * m;
}
Math.hypot = hypot as typeof Math.hypot;
