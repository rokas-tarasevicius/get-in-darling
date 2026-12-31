import type { Mark, Prop, SolidKind, Tree } from '../contracts';
import said from './mends.json';

/**
 * What reviewers found who held the game against photographs of the same street from the same spot, and what neither the laser nor the map can know: trees that were
 * felled or are still thin, trees that have grown, telephone boxes, the thick green behind the railings of the squares. It is laid over every tile as it is unpacked,
 * so it outlives each new bake. Written by `mends.ts` of the street reviewers, who are not in the public source; world metres.
 */
interface Said {
  /** Trees that are not there: x, z. */ gone: number[][];
  /** Trees of another size: x, z, height, radius. */ size: number[][];
  /** Trees nobody had: x, y, z, height, radius. */ more: number[][];
  /** Telephone boxes the map calls red and that are black: x, z. */ black: number[][];
  /** Red boxes without a telephone in them, which the map leaves out: x, y, z, heading, variant. */ boxes: number[][];
  /** Shrubs along the inside of a garden's railings, a stretch each: x, y, z of every corner. */ shrubs: number[][];
}
const M = said as Said, TILE = 256, close = (l: number[][], x: number, z: number, r = 1): number[] | undefined => l.find((q) => Math.abs(q[0]! - x) < r && Math.abs(q[1]! - z) < r);
const inside = (i: number, j: number, x: number, z: number): boolean => Math.floor(x / TILE) === i && Math.floor(z / TILE) === j;
export const felled = (x: number, z: number): boolean => !!close(M.gone, x, z);

export function mendTrees(i: number, j: number, trees: Tree[]): Tree[] {
  const out = trees.filter((t) => !felled(t.x, t.z)); for (const t of out) { const s = close(M.size, t.x, t.z); if (s) { t.height = s[2]!; t.radius = s[3]!; } }
  for (const [x, y, z, height, radius] of M.more as [number, number, number, number, number][]) if (inside(i, j, x, z)) out.push({ x, y, z, height, radius, species: 'generic' }); return out;
}
/** Metres from one shrub to the next. */
const STEP = 1.7;
export function mendProps(i: number, j: number, props: Prop[]): Prop[] {
  for (const p of props) if (p.kind === 'phonebox' && p.variant === 0 && close(M.black, p.x, p.z)) p.variant = 2;
  for (const [x, y, z, heading, variant] of M.boxes as [number, number, number, number, number][]) if (inside(i, j, x, z)) props.push({ kind: 'phonebox', x, y, z, heading, variant });
  M.shrubs.forEach((l, row) => { let on = 0, n = 0; for (let k = 3; k < l.length; k += 3) { const x0 = l[k - 3]!, y0 = l[k - 2]!, z0 = l[k - 1]!, dx = l[k]! - x0, dy = l[k + 1]! - y0, dz = l[k + 2]! - z0, L = Math.hypot(dx, dz) || 1; for (; on < L; on += STEP, n++) { const f = on / L, x = x0 + dx * f, z = z0 + dz * f; if (inside(i, j, x, z)) props.push({ kind: 'shrub', x, y: y0 + dy * f, z, heading: Math.atan2(dx, -dz) + Math.PI / 2 + ((n * 37) % 11 - 5) * .04, variant: (n * 7 + row * 3) % 5 }); } on -= L; } });
  return props;
}
/** What one can drive into that the bake does not know of: posts. */
export const mendPosts: { x: number; y: number; z: number; r: number; high: number; kind: SolidKind }[] = [...M.more.map(([x, y, z, h]) => ({ x: x!, y: y!, z: z!, r: h! > 12 ? .35 : .15, high: 3, kind: 'tree' as SolidKind })), ...M.boxes.map(([x, y, z]) => ({ x: x!, y: y!, z: z!, r: .45, high: 2.4, kind: 'post' as SolidKind }))];

/** Lines that belong to a kerb. */
const KERBED: ReadonlySet<Mark['kind']> = new Set(['double-yellow', 'single-yellow', 'double-red', 'single-red']);
/** Metres a line stands off its kerb when it is right, when it is certainly wrong, and how far its kerb may be. */
const OFF = .3, LOOSE = 1.2, REACH = 7.5;
/**
 * A forecourt or a lay-by was counted as road after the lines were planned, and a pair of yellow lines runs loose down the middle of it. Such a stretch goes to the
 * kerb it was drawn for: the nearest one that runs the same way with the line on its road side. Lines and kerbs both have the road on their left.
 */
export function mendLines(marks: Mark[], kerbs: readonly Float32Array[]): Mark[] {
  const CELL = 8, cells = new Map<number, number[]>(), key = (a: number, b: number): number => a * 65536 + b, of = (v: number): number => Math.floor(v / CELL);
  kerbs.forEach((k, n) => { for (let i = 3; i < k.length; i += 3) for (let a = of(Math.min(k[i - 3]!, k[i]!)); a <= of(Math.max(k[i - 3]!, k[i]!)); a++) for (let b = of(Math.min(k[i - 1]!, k[i + 2]!)); b <= of(Math.max(k[i - 1]!, k[i + 2]!)); b++) { const c = cells.get(key(a, b)); if (c) c.push(n, i); else cells.set(key(a, b), [n, i]); } });
  /** Metres to the kerb a line belongs to, and the place beside it where the line should be. Close to any kerb at all it is where it should be. */
  const beside = (x: number, z: number, dx: number, dz: number): { d: number; x: number; z: number; kerb: number; at: number } | null => {
    let best: { d: number; x: number; z: number; kerb: number; at: number } | null = null; const A = of(x), B = of(z);
    for (let a = A - 1; a <= A + 1; a++) for (let b = B - 1; b <= B + 1; b++) { const c = cells.get(key(a, b)); if (c) for (let q = 0; q < c.length; q += 2) {
      const k = kerbs[c[q]!]!, i = c[q + 1]!, ax = k[i - 3]!, az = k[i - 1]!, ex = k[i]! - ax, ez = k[i + 2]! - az, L = Math.hypot(ex, ez); if (L < .05) continue; const u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (L * L))), px = ax + ex * u, pz = az + ez * u, d = Math.hypot(x - px, z - pz);
      if (d < LOOSE) return { d: 0, x, z, kerb: -1, at: 0 }; const nx = ez / L, nz = -ex / L; if (d > REACH || best && d >= best.d || (ex * dx + ez * dz) / L < .9 || (x - px) * nx + (z - pz) * nz < d * .9) continue; best = { d, x: px + nx * OFF, z: pz + nz * OFF, kerb: c[q]!, at: i / 3 - 1 + u };
    } } return best;
  };
  return marks.flatMap((m): Mark[] => {
    const p = m.pts, n = p.length / 3; if (!KERBED.has(m.kind) || n < 2) return [m]; let moved = 0;
    const to = Array.from({ length: n }, (_, i) => { const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, dx = p[b]! - p[a]!, dz = p[b + 2]! - p[a + 2]!, l = Math.hypot(dx, dz) || 1, q = beside(p[i * 3]!, p[i * 3 + 2]!, dx / l, dz / l); if (q?.d) moved++; return q; }); if (!moved) return [m];
    // The way across from where the line was right to where it is right now is no line: it ends there and begins again at the kerb.
    const out: number[][] = [[]]; for (let i = 0; i < n; i++) {
      const q = to[i], y = p[i * 3 + 1]!, last = to[i - 1], l = out[out.length - 1]!; if (!q?.d) { if (last?.d) out.push([p[i * 3]!, y, p[i * 3 + 2]!]); else l.push(p[i * 3]!, y, p[i * 3 + 2]!); continue; }
      if (last && last.d && last.kerb === q.kerb && q.at > last.at) for (let k = Math.ceil(last.at); k < q.at; k++) { const c = kerbs[q.kerb]!, j = k * 3; if (j < 3 || j + 3 >= c.length) continue; const ex = c[j + 3]! - c[j - 3]!, ez = c[j + 5]! - c[j - 1]!, L = Math.hypot(ex, ez) || 1; l.push(c[j]! + (ez / L) * OFF, y, c[j + 2]! - (ex / L) * OFF); }
      else if (i) out.push([]); out[out.length - 1]!.push(q.x, y, q.z);
    }
    return out.filter((l) => l.length >= 6).map((l) => ({ ...m, pts: Float32Array.from(l) }));
  });
}
