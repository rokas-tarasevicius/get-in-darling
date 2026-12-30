/**
 * Writes `src/audio/around.json`: what the streets hold that makes a noise, read from the baked tiles once so that the sound does not
 * have to load them. Run it again when the map is baked again:  node tools/run.mjs tools/audio/around.ts
 *
 * Pubs, bars, clubs, theatres and cinemas where their fronts really are, Tube entrances, fountains, how leafy and how full of places to eat
 * each bit of London is, where trains run on arches, and every stretch of road with something over it: railway bridges, buildings on legs,
 * flyovers.
 */
import { writeFileSync } from 'node:fs';
import { GroundMat, type Building } from '../../src/contracts';
import { loadManifest, loadSimMap, loadTile } from '../../src/map';
import { fileSource } from '../../src/map/node';

const source = fileSource('public/map/'), map = await loadSimMap(source), { tiles } = await loadManifest(source);
/** Metres in a square of the leaf and supper maps, and of the map of roofs over roads. */
const BIG = 48, SMALL = 4, W = 256, KINDS = ['pub', 'bar', 'club', 'theatre', 'cinema'] as const, QUIET = /casino|comedy|jazz|ronnie|cabaret|crockford|aspinall|sportsman|lucky voice|club 49|la capannina|playboy/i;
type Front = { x: number; z: number; size: number; name: string };
const fronts: Record<string, Front[]> = Object.fromEntries(KINDS.map((k) => [k, []])), entrances: number[] = [], fountains: number[] = [], scaffolds: number[] = [], leaves = new Map<string, number>(), tables = new Map<string, number>(), rails = new Map<string, number>(), high = new Map<number, number>();
const add = (m: Map<string, number>, x: number, z: number, n: number): void => { const k = `${Math.floor(x / BIG)},${Math.floor(z / BIG)}`; m.set(k, (m.get(k) ?? 0) + n); }, cell = (x: number, z: number): number => (Math.floor(z / SMALL) + 5000) * 10000 + Math.floor(x / SMALL) + 5000;

/** The middle of a frontage, a step out on to the pavement. */
function front(b: Building, s: Building['shops'][number]): { x: number; z: number; size: number } {
  const r = b.rings[0], n = r.length / 2, ax = r[2 * s.edge], az = r[2 * s.edge + 1], k = (s.edge + 1) % n, dx = r[2 * k] - ax, dz = r[2 * k + 1] - az, l = Math.hypot(dx, dz) || 1, m = (s.from + s.to) / 2;
  // Rings run counter-clockwise seen from above, with z pointing south: outside is on the right of the way they run.
  return { x: ax + (dx / l) * m - (dz / l) * 1.6, z: az + (dz / l) * m + (dx / l) * 1.6, size: s.to - s.from };
}
for (const t of tiles) {
  const d = await loadTile(source, t.i, t.j);
  for (const b of d.buildings) for (const s of b.shops) { const f = front(b, s); if (s.kind in fronts) { if (!(s.kind === 'club' && QUIET.test(s.name))) fronts[s.kind].push({ ...f, name: s.name }); } if (['restaurant', 'cafe', 'pub', 'takeaway'].includes(s.kind)) add(tables, f.x, f.z, 1); }
  for (const p of d.props) if (p.kind === 'tube-entrance') entrances.push(Math.round(p.x), Math.round(p.z)); else if (p.kind === 'fountain') fountains.push(Math.round(p.x), Math.round(p.z)); else if (p.kind === 'scaffold') scaffolds.push(Math.round(p.x), Math.round(p.z));
  for (const q of d.trees) add(leaves, q.x, q.z, (q.radius * q.radius) / 16);
  // Slabs in the air: anything flat three metres above the street.
  const g = d.ground, P = g.position; for (let k = 0; k < g.index.length; k += 3) {
    const [a, b, c] = [g.index[k] * 3, g.index[k + 1] * 3, g.index[k + 2] * 3], y = Math.min(P[a + 1], P[b + 1], P[c + 1]); if (y < map.terrain(P[a], P[a + 2]) + 2.8) continue;
    const ux = P[b] - P[a], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vz = P[c + 2] - P[a + 2]; const area = Math.abs(ux * vz - uz * vx) / 2; if (area < 0.2) continue;
    // Ballast that high up is a railway on its arches.
    if (g.mat![g.index[k]] === GroundMat.Gravel) add(rails, (P[a] + P[b] + P[c]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3, area); const steps = Math.min(60, Math.ceil(Math.max(Math.hypot(ux, uz), Math.hypot(vx, vz), Math.hypot(ux - vx, uz - vz)) / 1.4));
    for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps - i; j++) { const s = i / steps, r = j / steps, key = cell(P[a] + ux * s + vx * r, P[a + 2] + uz * s + vz * r); if ((high.get(key) ?? 1e9) > y) high.set(key, y); }
  }
}
/** A corner pub has two or three fronts and one crowd. */
const once = (all: Front[]): Front[] => { const out: Front[] = []; for (const f of all.sort((a, b) => b.size - a.size)) { const same = out.find((o) => Math.hypot(o.x - f.x, o.z - f.z) < 9 || (o.name && o.name === f.name && Math.hypot(o.x - f.x, o.z - f.z) < 60)); if (same) same.size += f.size * 0.5; else out.push({ ...f }); } return out; };

// Roads with something over them. A footbridge is not a roof: it takes at least six metres.
const inside = (r: Float32Array, x: number, z: number): boolean => { let c = false; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1] > z !== r[k + 1] > z && x < ((r[k] - r[i]) * (z - r[i + 1])) / (r[k + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const roofs = new Set<number>(), names = new Map<string, number>(); for (const e of map.graph.edges) {
  if (!e.cab || e.length < 3 || e.tunnel || e.layer < 0) continue; const run: [number, number, number, number][] = [], close = (): void => { if (run.length >= 4) { const n = map.graph.names[e.name]; names.set(n, (names.get(n) ?? 0) + run.length * 1.5); for (const [x, z, nx, nz] of run) for (let w = -e.width / 2; w <= e.width / 2; w += 2) roofs.add(cell(x + nx * w, z + nz * w)); } run.length = 0; };
  for (let k = 0; k + 5 < e.pts.length; k += 3) { const [x0, y0, z0, x1, y1, z1] = e.pts.subarray(k, k + 6), l = Math.hypot(x1 - x0, z1 - z0); for (let s = 0; s < l; s += 1.5) { const u = s / l, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, z = z0 + (z1 - z0) * u; const slab = high.get(cell(x, z)) ?? -1e9, over = (slab > y + 2.8 && slab < y + 16) || map.solidsNear(x, z, 0.5).some((q) => q.kind === 'building' && q.minY > y + 2.6 && q.minY < y + 12 && inside(q.ring, x, z)); if (over) run.push([x, z, -(z1 - z0) / l, (x1 - x0) / l]); else close(); } } close();
}
/** Whole numbers as the steps between them, in base 36: small to send, quick to read. */
const steps = (l: number[]): string => { let last = 0; return l.map((v) => { const d = v - last; last = v; return d.toString(36); }).join(','); };
/** A map of digits, 0 to 9, west to east and north to south, with runs of nothing folded up as `~n~`. */
const digits = (m: Map<string, number>, full: number): string => { let out = '', empty = 0; const x0 = Math.floor(map.bounds.minX / BIG), z0 = Math.floor(map.bounds.minZ / BIG), z1 = Math.ceil(map.bounds.maxZ / BIG); for (let j = z0; j < z1; j++) for (let i = 0; i < W; i++) { const v = Math.min(9, Math.round(9 * Math.sqrt((m.get(`${x0 + i},${j}`) ?? 0) / full))); if (!v) { empty++; continue; } if (empty) out += empty < 4 ? '0'.repeat(empty) : `~${empty}~`; empty = 0; out += v; } return out; };
const flat = (l: Front[]): number[] => l.sort((a, b) => a.x - b.x).flatMap((f) => [Math.round(f.x), Math.round(f.z), Math.min(60, Math.round(f.size))]);
const out = { ...Object.fromEntries(KINDS.map((k) => [k, flat(once(fronts[k]))])), entrances, fountains, scaffolds, big: BIG, small: SMALL, wide: W, x: Math.floor(map.bounds.minX / BIG), z: Math.floor(map.bounds.minZ / BIG), leaves: digits(leaves, 9), tables: digits(tables, 14), rails: digits(rails, 700), roofs: steps([...roofs].sort((a, b) => a - b)) };
writeFileSync('src/audio/around.json', JSON.stringify(out)); const kb = (s: string | number[]): string => `${(JSON.stringify(s).length / 1000).toFixed(1)} KB`;
console.log(KINDS.map((k) => `${k} ${(out as unknown as Record<string, number[]>)[k].length / 3}`).join(', '), `entrances ${entrances.length / 2}, fountains ${fountains.length / 2}, roofs ${roofs.size} (${kb(out.roofs)}), leaves ${kb(out.leaves)}, tables ${kb(out.tables)}, rails ${rails.size} squares, all ${kb(JSON.stringify(out))}`);
console.log([...names].sort((a, b) => b[1] - a[1]).slice(0, 70).map(([n, l]) => `${n || '(unnamed)'} ${l | 0} m`).join(', '));
