/**
 * The path through a junction from the end of one lane to the start of another. Not stored in the map: worked out on loading, by the same
 * sums the bake uses to make sure there is tarmac under every turn (`bezier` and `arc` in `tools/map/bake/lanes.py`: change both together).
 * Points are x,z pairs.
 */
const wrap = (a: number): number => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
const heading = (x: number, z: number): number => Math.atan2(x, -z);

/** The sharpest bend between two steps of a line, and all its bends added up. */
function bends(p: number[]): { most: number; sum: number } {
  let most = 0, sum = 0;
  for (let i = 4; i < p.length; i += 2) { const a = Math.abs(wrap(Math.atan2(p[i + 1] - p[i - 1], p[i] - p[i - 2]) - Math.atan2(p[i - 1] - p[i - 3], p[i - 2] - p[i - 4]))); sum += a; if (a > most) most = a; }
  return { most, sum };
}

export function turnPath(px: number, pz: number, ax: number, az: number, qx: number, qz: number, bx: number, bz: number, turn: 'straight' | 'left' | 'right' | 'uturn'): number[] {
  const dx = qx - px, dz = qz - pz, L = Math.hypot(dx, dz); if (L < 0.05) return [px, pz, qx, qz];
  const den = ax * bz - az * bx, th = wrap(heading(bx, bz) - heading(ax, az)), bend = Math.abs(th); let h1 = 0.38 * L, h2 = h1;
  const u = Math.abs(den) > 0.12 ? (dx * bz - dz * bx) / den : 0, v = Math.abs(den) > 0.12 ? (ax * dz - az * dx) / den : 0; // distances to where the two directions meet
  if (turn === 'uturn') h1 = h2 = Math.max(5, 1.35 * L);
  else if (u > 0.5 && u < 3 * L && v > 0.5 && v < 3 * L) { h1 = 0.56 * u; h2 = 0.56 * v; }
  if ((turn === 'left' || turn === 'right') && bend > 0.25 && bend < 2.7 && u > 0.25 && v > 0.25) { // straight on, one steady curve, straight on
    const t = Math.min(u, v), x0 = px + ax * (u - t), z0 = pz + az * (u - t), R = (t / Math.tan(bend / 2)) * (th > 0 ? 1 : -1), cx = x0 - az * R, cz = z0 + ax * R, n = Math.max(3, Math.ceil(bend / 0.13)), out = u - t > 0.05 ? [px, pz] : [];
    for (let k = 0; k <= n; k++) { const c = Math.cos((th * k) / n), s = Math.sin((th * k) / n), rx = x0 - cx, rz = z0 - cz; out.push(cx + rx * c - rz * s, cz + rx * s + rz * c); }
    if (v - t > 0.05) out.push(qx, qz); return out;
  }
  if (turn === 'straight' && bend < 0.03 && Math.abs(-dx * az + dz * ax) < 0.06) return [px, pz, px + dx / 2, pz + dz / 2, qx, qz];
  const curve = (k: number, n: number): number[] => { const out: number[] = [], x1 = px + ax * h1 * k, z1 = pz + az * h1 * k, x2 = qx - bx * h2 * k, z2 = qz - bz * h2 * k; for (let i = 0; i <= n; i++) { const t = i / n, w = 1 - t, a = w * w * w, b = 3 * w * w * t, c = 3 * w * t * t, d = t * t * t; out.push(a * px + b * x1 + c * x2 + d * qx, a * pz + b * z1 + c * z2 + d * qz); } return out; };
  let n = Math.max(4, Math.min(14, Math.floor(L / 1.6)), Math.ceil((turn === 'uturn' ? Math.PI : bend) / 0.17)), k = 1;
  if (turn !== 'uturn') while (k > 0.3 && bends(curve(k, 24)).sum > bend + 1) k *= 0.7; // long handles on a short hop make loops
  let c = curve(k, n); while (n < 44 && bends(c).most > 0.33) { n = Math.floor(n * 1.5) + 1; c = curve(k, n); }
  return turn === 'uturn' || bends(c).most < 0.8 ? c : [px, pz, qx, qz]; // a hop shorter than a cab is wide: step straight across
}
