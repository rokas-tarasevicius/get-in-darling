/** Small sums on lines stored as x,y,z triples. Distances are measured in plan, as everywhere in the graph. */
export const planLength = (p: ArrayLike<number>): number => { let l = 0; for (let i = 3; i < p.length; i += 3) l += Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]); return l; };

export interface OnLine { x: number; y: number; z: number; /** Unit direction of the line. */ dx: number; dz: number }
/** The point `t` metres along a line, held to its ends. */
export function along(p: ArrayLike<number>, t: number, out: OnLine = { x: 0, y: 0, z: 0, dx: 0, dz: -1 }): OnLine {
  let left = t > 0 ? t : 0; const n = p.length;
  for (let i = 3; i < n; i += 3) {
    const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz);
    if (left <= l || i + 3 >= n) { const f = l > 1e-9 ? Math.min(1, left / l) : 0; out.x = p[i - 3] + dx * f; out.y = p[i - 2] + (p[i + 1] - p[i - 2]) * f; out.z = p[i - 1] + dz * f; if (l > 1e-9) { out.dx = dx / l; out.dz = dz / l; } return out; }
    left -= l;
  }
  return out;
}
/** Distance along a line of the point on it nearest to x,z. */
export function project(p: ArrayLike<number>, x: number, z: number): { t: number; dist: number } {
  let run = 0, t = 0, best = Infinity;
  for (let i = 3; i < p.length; i += 3) {
    const ax = p[i - 3], az = p[i - 1], dx = p[i] - ax, dz = p[i + 2] - az, l2 = dx * dx + dz * dz, l = Math.sqrt(l2), f = l2 > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0, d = Math.hypot(ax + dx * f - x, az + dz * f - z);
    if (d < best) { best = d; t = run + f * l; }
    run += l;
  }
  return { t, dist: best };
}
