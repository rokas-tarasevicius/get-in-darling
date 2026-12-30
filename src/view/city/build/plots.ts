import earcut from 'earcut';
import { EdgeKind, GroundMat, type Building, type TileData } from '../../../contracts/tile';
import type { Geo } from '../kit/geo';
import type { GroundIndex } from './ground';

/** How far below the pavement: it never shines through where both are. */
const DROP = .04;
/** Where a triangle is looked at: its middle, and near its corners and sides. */
const SPOTS = [[1 / 3, 1 / 3], [.8, .1], [.1, .8], [.1, .1], [.45, .45], [.45, .1], [.1, .45]] as const;
/** Height of the ground outside a corner of a house, or of its foot there. */
function outside(b: Building, r: ArrayLike<number>, k: number, turn: number, at: GroundIndex, mats: number[]): number {
  const n = r.length / 2, p = ((k + n - 1) % n) * 2, q = ((k + 1) % n) * 2, x = r[2 * k]!, z = r[2 * k + 1]!, foot = b.edges.every((e) => e === EdgeKind.Upper) ? undefined : (b.foot?.[k] ?? b.base), unit = (dx: number, dz: number): [number, number] => { const l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  const [ax, az] = unit(x - r[p]!, z - r[p + 1]!), [bx, bz] = unit(r[q]! - x, r[q + 1]! - z), [nx, nz] = unit((az + bz) * turn, -(ax + bx) * turn); for (const d of [.4, 1.2]) { const h = at.at(x + nx * d, z + nz * d, foot); if (h) { mats.push(h.mat); return h.y; } } return foot ?? NaN;
}
/**
 * The bake leaves the ground out under every house. Where a building card takes a house away, makes it smaller or lifts it off the street, and where a roof stands on
 * columns, one would look through the ground into the fog. So each plot gets a floor on the level of the pavement round it: under a house nobody sees it.
 */
export function plots(g: Geo, t: TileData, at: GroundIndex, ox: number, oz: number): number {
  let made = 0;
  for (const b of t.plots ?? t.buildings) {
    const ring = b.rings[0]; if (!ring || ring.length < 6) continue; let turn = 0; for (let k = 0; k < ring.length; k += 2) { const q = (k + 2) % ring.length; turn += ring[k]! * ring[q + 1]! - ring[q]! * ring[k + 1]!; }
    const flat: number[] = [], holes: number[] = [], h: number[] = [], mats: number[] = []; b.rings.forEach((r, i) => { if (i) holes.push(flat.length / 2); for (let k = 0; k < r.length; k += 2) { flat.push(r[k]! - ox, r[k + 1]! - oz); h.push(i ? NaN : outside(b, r, k / 2, Math.sign(turn), at, mats)); } });
    const known = h.filter(Number.isFinite); if (!known.length) continue; const mean = known.reduce((a, y) => a + y, 0) / known.length, y = h.map((v) => (Number.isFinite(v) ? v : mean) - DROP), share = (f: (m: number) => boolean): boolean => mats.filter(f).length * 2 > mats.length;
    const grass = share((m) => m === GroundMat.Grass), paved = share((m) => m === GroundMat.Paving || m === GroundMat.Plaza || m === GroundMat.Concrete), T = earcut(flat, holes); let last = false; const id: number[] = [];
    for (let i = 0; i < T.length; i += 3) {
      const [a, c, d] = [T[i]!, T[i + 1]!, T[i + 2]!]; let bare = false, over = false; // a bare spot anywhere, and nowhere a street that runs below
      for (const [u, v] of SPOTS) { const w = 1 - u - v, q = at.at(u * flat[2 * a]! + v * flat[2 * c]! + w * flat[2 * d]! + ox, u * flat[2 * a + 1]! + v * flat[2 * c + 1]! + w * flat[2 * d + 1]! + oz); if (!q) bare = true; else if (q.y < u * y[a]! + v * y[c]! + w * y[d]! - .5) over = true; } if (!bare || over) continue;
      if (!last) { last = true; if (grass) g.layer('grass', { dirt: .3 }); else if (paved) g.layer('paving', { dirt: .4 }); else g.layer('asphalt-old', { tint: [.9, .9, .9], dirt: .4 }); }
      const e = [a, c, d].map((v) => (id[v] ??= g.v(flat[2 * v]!, y[v]!, flat[2 * v + 1]!, 0, 1, 0, flat[2 * v]! + ox, -flat[2 * v + 1]! - oz))) as [number, number, number], up = (flat[2 * c + 1]! - flat[2 * a + 1]!) * (flat[2 * d]! - flat[2 * a]!) - (flat[2 * c]! - flat[2 * a]!) * (flat[2 * d + 1]! - flat[2 * a + 1]!); if (up >= 0) g.tri(...e); else g.tri(e[0], e[2], e[1]); made++;
    }
  }
  return made;
}
