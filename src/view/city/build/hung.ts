import { EdgeKind, type Building, type FacadeStyle } from '../../../contracts/tile';
import { F, type Geo } from '../kit/geo';
import { hyp } from '../kit/rng';
import type { Lod } from './parts';
import { area2, cap, skirt } from './building';
import { cardOf } from './card';

type P = [number, number];
/** Buildings over a street or a passage: every side ends in the air. They have an underside and no foundations, and it is dark and dry below them. */
export const hung = (b: Building): boolean => b.levels > 0 && b.edges.length > 0 && b.edges.every((e) => e === EdgeKind.Upper);
/** The same building without a foot in the ground, and with no more storeys than fit between its underside and its roof. */
export const lift = (b: Building): Building => (hung(b) ? { ...b, down: -2.5, levels: Math.min(b.levels, Math.max(1, Math.round((b.eaves - b.base) / 3.1))) } : b);

const OLD = new Set<FacadeStyle>(['georgian-brick', 'georgian-stucco', 'victorian-brick', 'victorian-stucco', 'mansion-block', 'portland-commercial', 'edwardian-baroque', 'warehouse', 'interwar-stone', 'mews', 'pub', 'church']);
const rings = (b: Building, ox: number, oz: number): P[][] => b.rings.map((r, k) => { const p: P[] = []; for (let i = 0; i < r.length; i += 2) p.push([r[i]! - ox, r[i + 1]! - oz]); return area2(p) < 0 === (k === 0) ? p.reverse() : p; });

/** Cuts across the longest side every `step` metres: [metres along, from, to], with where that side starts and which way it runs. */
function cuts(ring: readonly P[], step: number): { a: P; tx: number; tz: number; at: [number, number, number][] } {
  let k = 0, L = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]!, l = hyp(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; k = i; } });
  const a = ring[k]!, c = ring[(k + 1) % ring.length]!, tx = (c[0] - a[0]) / L, tz = (c[1] - a[1]) / L, along = ring.map((p) => (p[0] - a[0]) * tx + (p[1] - a[1]) * tz), deep = ring.map((p) => (p[1] - a[1]) * tx - (p[0] - a[0]) * tz), lo = Math.min(...along), hi = Math.max(...along), n = Math.max(1, Math.round((hi - lo) / step)), at: [number, number, number][] = [];
  for (let i = 0; i < n; i++) { const s = lo + ((i + .5) * (hi - lo)) / n, x: number[] = []; ring.forEach((_, j) => { const q = (j + 1) % ring.length, u = along[j]! - s, v = along[q]! - s; if (u >= 0 !== v >= 0) x.push(deep[j]! + ((deep[q]! - deep[j]!) * u) / (u - v)); }); x.sort((p, q) => p - q); for (let j = 0; j + 1 < x.length; j += 2) if (x[j + 1]! - x[j]! > 3) at.push([s, x[j]!, x[j + 1]!]); }
  return { a, tx, tz, at };
}
/** Is it a whole street that is covered, with lights that burn day and night? */
const street = (b: Building, A: number): boolean => A > 700 && b.rings.length === 1;
/** Rows of strip lights along a covered street: a middle and the direction of each, in the world. */
export function strips(b: Building): { x: number; z: number; tx: number; tz: number }[] {
  const [ring] = rings(b, 0, 0); if (!ring || !hung(b) || !street(b, Math.abs(area2(ring)))) return []; const { a, tx, tz, at } = cuts(ring, 6.4);
  return at.flatMap(([s, u, v]) => { const n = Math.min(4, Math.max(1, Math.round((v - u) / 8))); return Array.from({ length: n }, (_, i) => { const d = u + ((i + .5) * (v - u)) / n; return { x: a[0] + tx * s - tz * d, z: a[1] + tz * s + tx * d, tx, tz }; }); });
}

/** What one sees looking up from the street. */
export function underside(g: Geo, lod: Lod, b: Building, ox: number, oz: number): void {
  const [ring, ...holes] = rings(b, ox, oz), y = b.base; if (!ring || ring.length < 3) return; const A = Math.abs(area2(ring)), old = OLD.has(b.style); g.uo = g.vo = 0;
  g.ao = .62; if (old) g.layer('stucco', { tint: [.72, .69, .62], dirt: .7 }); else g.layer('concrete', { tint: [.86, .85, .82], dirt: .6 }); cap(g, ring, y, holes, false);
  if (lod === 2 || old || A < 90 || holes.length) { g.ao = 1; return; }
  const { a, tx, tz, at } = cuts(ring, 6.4); g.ao = .5; g.layer('concrete', { tint: [.74, .73, .7], dirt: .7 }); g.push(); g.wall(a[0], y, a[1], tx, tz);
  for (const [s, u, v] of at) g.box(s - 3.35, -.34, u + .03, s - 3, .01, v - .03, F.all & ~F.py); g.pop(); g.ao = 1;
  for (const l of strips(b)) { g.push(); g.wall(l.x - ox - l.tx * 1.4, y, l.z - oz - l.tz * 1.4, l.tx, l.tz); g.layer('metal-paint', { tint: [.5, .5, .5], dirt: .4 }); g.box(0, -.12, -.11, 2.8, .01, .11, F.all & ~F.py & ~F.ny); g.emit([1, .97, .88], 5, 'always'); g.box(.04, -.13, -.09, 2.76, -.1, .09, F.ny); g.pop(); }
}
/** A deck with streets of its own on top, not a house: less than a storey thick. An attic that a card puts on a building is as low, and keeps its windows and its roof. */
export function deck(g: Geo, b: Building, ox: number, oz: number): boolean {
  const H = b.eaves - b.base; if (H > 2.4 || cardOf(b)?.look) return false; const [ring, ...holes] = rings(b, ox, oz); if (!ring || ring.length < 3) return true;
  g.ao = 1; g.layer('concrete', { tint: [.95, .93, .88], dirt: .6 }); skirt(g, ring, b.base, ring, b.eaves); for (const h of holes) skirt(g, h, b.base, h, b.eaves); g.layer('paving', { dirt: .5 }); cap(g, ring, b.eaves, holes); return true;
}
