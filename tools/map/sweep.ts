/**
 * Walks along every lane and every turn a cab may take, twice a metre, and names what spoils a drive: steps, holes, something lying over the road (water, a bank),
 * and what stands in the way, solid or only drawn.   node tools/run.mjs tools/map/sweep.ts [out.json]      BL_MAP for another folder, N for more lines
 */
import { readdirSync, writeFileSync } from 'node:fs';
import { GroundMat, Surface, TILE, type TileData } from '../../src/contracts';
import { loadSimMap, loadTile } from '../../src/map';
import { along } from '../../src/map/line';
import { fileSource } from '../../src/map/node';
import { insideRing } from '../../src/sim/vehicle/collide';
import { underArches } from '../../src/view/city/setpieces/arches';

const src = fileSource(process.env.BL_MAP ?? 'public/map'), map = await loadSimMap(src), g = map.graph, fence = map.playable.flatMap(({ x, z }) => [x, z]), CELL = 4, W = TILE / CELL;
const DRIVE = new Set([Surface.Road, Surface.BusLane, Surface.CycleLane, Surface.Setts, Surface.Crossing]), FLAT = /mark|manhole|grate|drain|stud/;
interface Look { t: TileData; cells: Map<number, number[]> }
const tiles = new Map<string, Look | null>(), have = new Set(readdirSync(`${process.env.BL_MAP ?? 'public/map'}/tiles`));
async function look(i: number, j: number): Promise<Look | null> {
  const key = `${i}_${j}`; if (tiles.has(key)) return tiles.get(key)!; if (!have.has(`${key}.blt`)) { tiles.set(key, null); return null; }
  const t = underArches(await loadTile(src, i, j))!, cells = new Map<number, number[]>(), { position: p, index: I, normal } = t.ground;
  for (let k = 0; k < I.length; k += 3) {
    const a = I[k]! * 3, b = I[k + 1]! * 3, c = I[k + 2]! * 3; if (normal && normal[a + 1]! < .3) continue;
    const x0 = Math.min(p[a]!, p[b]!, p[c]!), x1 = Math.max(p[a]!, p[b]!, p[c]!), z0 = Math.min(p[a + 2]!, p[b + 2]!, p[c + 2]!), z1 = Math.max(p[a + 2]!, p[b + 2]!, p[c + 2]!);
    for (let u = Math.max(0, Math.floor((x0 - i * TILE) / CELL)); u <= Math.min(W - 1, Math.floor((x1 - i * TILE) / CELL)); u++) for (let v = Math.max(0, Math.floor((z0 - j * TILE) / CELL)); v <= Math.min(W - 1, Math.floor((z1 - j * TILE) / CELL)); v++) { const m = v * W + u, l = cells.get(m); if (l) l.push(k); else cells.set(m, [k]); }
  }
  const l = { t, cells }; tiles.set(key, l); return l;
}
/** Everything one sees from above at a point, as height and material. */
function layers(l: Look, x: number, z: number): [number, GroundMat][] {
  const { t, cells } = l, { position: p, index: I, mat } = t.ground, out: [number, GroundMat][] = [];
  for (const k of cells.get(Math.floor((z - t.j * TILE) / CELL) * W + Math.floor((x - t.i * TILE) / CELL)) ?? []) {
    const a = I[k]! * 3, b = I[k + 1]! * 3, c = I[k + 2]! * 3, ax = p[a]!, az = p[a + 2]!, bx = p[b]!, bz = p[b + 2]!, cx = p[c]!, cz = p[c + 2]!, d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-6) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v; if (u < -1e-3 || v < -1e-3 || w < -1e-3) continue; out.push([u * p[a + 1]! + v * p[b + 1]! + w * p[c + 1]!, mat![I[k]!]!]);
  }
  return out;
}
const gap = (r: Float32Array, x: number, z: number): number => { if (insideRing(r, x, z)) return 0; let m = 9; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const dx = r[i]! - r[j]!, dz = r[i + 1]! - r[j + 1]!, t = Math.max(0, Math.min(1, ((x - r[j]!) * dx + (z - r[j + 1]!) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(r[j]! + dx * t - x, r[j + 1]! + dz * t - z)); } return m; };

interface Spot { what: string; x: number; z: number; much: number; street: string; where: string; m: number; /** Seen from nine metres before it. */ from?: [x: number, z: number, yaw: number] }
const spots: Spot[] = []; let metres = 0, eye: Spot['from'];
const add = (what: string, x: number, z: number, much: number, street: string, where: string): void => { const o = spots.find((s) => s.what === what && Math.hypot(s.x - x, s.z - z) < 12); if (o) { o.m += .5; if (much > o.much) { o.much = much; o.x = x; o.z = z; o.street = street; o.where = where; o.from = eye; } } else spots.push({ what, x, z, much, street, where, m: .5, from: eye }); };
const paths = [...g.lanes.filter((l) => (l.dir === 1 ? g.edges[l.edge]!.cab : g.edges[l.edge]!.cabBack)).map((l) => ({ pts: l.pts, n: l.length, street: g.names[g.edges[l.edge]!.name] || g.edges[l.edge]!.cls, where: `L${l.id}` })), ...g.links.filter((l) => l.cab).map((l) => ({ pts: l.pts, n: l.length, street: g.names[g.edges[g.lanes[l.to]!.edge]!.name] || 'turn', where: `K${l.id}` }))].filter((q) => insideRing(fence, q.pts[0]!, q.pts[2]!));
paths.sort((a, b) => Math.floor(a.pts[0]! / TILE) - Math.floor(b.pts[0]! / TILE) || a.pts[2]! - b.pts[2]!);
for (const { pts, n, street, where } of paths) {
  metres += n; let y0 = NaN;
  for (let s = 0; s <= n; s += .5) {
    const q = along(pts, s), i = Math.floor(q.x / TILE), j = Math.floor(q.z / TILE), l = await look(i, j), h = map.ground(q.x, q.z, q.y + .2);
    { const b = along(pts, Math.max(0, s - 9)), f = Math.min(s, 9); eye = [q.x - q.dx * (9 - f) - (q.x - b.x), q.z - q.dz * (9 - f) - (q.z - b.z), (Math.atan2(q.x - b.x || q.dx, -(q.z - b.z || q.dz)) * 180) / Math.PI]; }
    if (Math.abs(h.y - y0) > .11) add('step', q.x, q.z, Math.abs(h.y - y0), street, where); y0 = h.y;
    for (const o of [0, -.75, .75]) {
      const x = q.x - q.dz * o, z = q.z + q.dx * o, f = map.ground(x, z, q.y + .2); if (!DRIVE.has(f.surface)) add(`wheel on ${Surface[f.surface]}`, x, z, Math.abs(f.y - q.y), street, where); else if (Math.abs(f.y - q.y) > .25) add('road at another height', x, z, Math.abs(f.y - q.y), street, where);
      const T = l && Math.floor(x / TILE) === i && Math.floor(z / TILE) === j ? layers(l, x, z) : null; if (!T) continue;
      if (!T.some(([y]) => Math.abs(y - f.y) < .3)) add('hole in what is drawn', x, z, T.length ? Math.min(...T.map(([y]) => Math.abs(y - f.y))) : 9, street, where);
      for (const [y, m] of T) if (y > f.y + .2 && y < f.y + 3) add(`${GroundMat[m]} over the road`, x, z, y - f.y, street, where);
    }
    for (const o of map.solidsNear(q.x, q.z, .95)) if (o.minY < q.y + 1.9 && o.maxY > q.y + .3) { const d = gap(o.ring, q.x, q.z); if (d < .95) add(`${o.kind} in the way`, q.x, q.z, .95 - d, street, where); }
    if (!l) { add('no tile', q.x, q.z, 1, street, where); continue; }
    for (const p of l.t.props) if (Math.abs(p.x - q.x) < 1 && Math.abs(p.z - q.z) < 1 && Math.abs(p.y - q.y) < 1.5 && !FLAT.test(p.kind)) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < .9) add(`${p.kind} drawn in the lane`, p.x, p.z, .9 - d, street, where); }
    for (const p of l.t.trees) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < 1.1 && Math.abs(p.y - q.y) < 2) add('tree drawn in the lane', p.x, p.z, 1.1 - d, street, where); }
    for (const p of l.t.lamps) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < .9 && p.height > 2.5 && Math.abs(p.y - q.y) < 1.5) add('lamp drawn in the lane', p.x, p.z, .9 - d, street, where); }
    if (s % 2 === 0) for (const b of l.t.buildings) if (b.base < q.y + 3.3 && b.eaves > q.y + .5 && insideRing(b.rings[0]!, q.x, q.z) && !b.rings.slice(1).some((r) => insideRing(r, q.x, q.z))) add('building over the lane', q.x, q.z, q.y + 3.3 - b.base, street, `${where} ${b.id}`);
  }
}
/** Streets one can drive into and not out of again, and the other way round. */
const next = g.lanes.map((l) => [...l.links.filter((k) => k.cab).map((k) => k.to), ...[l.left, l.right].filter((k) => k >= 0)]), from = g.lanes.map((): number[] => []); next.forEach((l, i) => l.forEach((k) => from[k]!.push(i)));
const reach = (N: number[][], start: number): Set<number> => { const seen = new Set([start]), q = [start]; while (q.length) for (const k of N[q.pop()!]!) if (!seen.has(k)) { seen.add(k); q.push(k); } return seen; };
const soho = g.nearestEdge(-352, -940, { profile: 'cab' })!, home = g.edges[soho.edge]!.lanes.find((l) => next[l]!.length)!, out = reach(next, home), back = reach(from, home);
for (const l of g.lanes) { const e = g.edges[l.edge]!; if (!(l.dir === 1 ? e.cab : e.cabBack) || !insideRing(fence, l.pts[0]!, l.pts[2]!)) continue; const o = out.has(l.id), b = back.has(l.id); if (!o || !b) add(o ? 'no way out by the lanes' : b ? 'no way in by the lanes' : 'cut off', l.pts[0]!, l.pts[2]!, l.length, g.names[e.name] || e.cls, `L${l.id}`); }

const kinds = new Map<string, Spot[]>(); for (const s of spots) kinds.set(s.what, [...(kinds.get(s.what) ?? []), s]);
console.log(`${Math.round(metres / 1000)} km of lanes and turns`);
for (const [what, l] of [...kinds].sort((a, b) => a[0].localeCompare(b[0]))) { l.sort((a, b) => b.much - a.much); console.log(`\n${what}: ${l.length} places, ${l.reduce((n, s) => n + s.m, 0)} m`); for (const s of l.slice(0, +(process.env.N ?? 12))) console.log(`  ${s.much.toFixed(2).padStart(6)}  ${s.x.toFixed(1)},${s.z.toFixed(1)}  ${s.street}  ${s.m} m  ${s.where}`); }
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(spots));
