/**
 * What our map knows about one street: its line, and every front that stands along it, left end first as somebody in the street sees it.
 *   node tools/run.mjs tools/streets/hand/street.ts out.json "Greek Street"            the whole street
 *   node tools/run.mjs tools/streets/hand/street.ts out.json "Greek Street" x,z x,z    only between two points
 *   node tools/run.mjs tools/streets/hand/street.ts out.json "Berwick Market" x,z x,z  a straight line, where our map has no street of that name
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { EdgeKind, type Building } from '../../../src/contracts/tile';
import { loadManifest, loadSimMap, parseTile } from '../../../src/map';
import { fileSource } from '../../../src/map/node';

type P = [number, number];
const [out, name, ...ends] = process.argv.slice(2); if (!out || !name) throw new Error('Usage: street.ts out.json <street or -> [x,z x,z]');
// A headless survey names one connected component, including separate streets with the same name.
const edge = ends[0]?.startsWith('--edge=') ? Number(ends.shift()!.slice(7)) : undefined;
const point = (s: string): P => { const p = s.split(',').map(Number); if (p.length !== 2 || p.some((v) => !Number.isFinite(v))) throw new Error(`${s} is not a point like -281.9,-982.6`); return p as P; }, [from, to] = ends.map(point);
const files = fileSource(`${process.cwd()}/public/map/`), gap = (a: P, b: P): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

let straight = name === '-';
/** The longest way through the pieces of road that carry this name. */
async function line(): Promise<P[]> {
  if (name === '-') { if (!from || !to) throw new Error('Two points, please'); return [from, to]; }
  const { graph: g } = await loadSimMap(files), plain = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, ''), id = g.names.findIndex((n) => plain(n) === plain(name)), mine = g.edges.filter((e) => edge === undefined ? id > 0 && e.name === id : (e.cab || e.cabBack) && !e.tunnel && e.layer >= 0 && plain(g.names[e.name]) === plain(name)); if (!mine.length && from && to) { console.log(`${name} is not a street on our map: taking the straight line between the two points`); straight = true; return [from, to]; } if (!mine.length) { const near = g.names.filter((n) => n && plain(n).includes(plain(name).slice(0, 6))).slice(0, 8); throw new Error(`No street called ${name} on our map.${near.length ? ` Perhaps ${near.join(', ')}?` : ''}`); }
  const at = new Map<number, typeof mine>(); for (const e of mine) for (const n of [e.a, e.b]) (at.get(n) ?? at.set(n, []).get(n)!).push(e);
  // On a circus the longest shortest path cuts the loop in half. Walk the
  // whole circuit when every junction has two neighbours on this street.
  if (at.size >= 3 && [...at.values()].every((edges) => edges.length === 2)) {
    const start = mine[0].a, ring: P[] = [];
    let node = start, edge = mine[0];
    for (let k = 0; k < mine.length; k++) {
      const pts: P[] = [];
      for (let i = 0; i < edge.pts.length; i += 3) pts.push([edge.pts[i], edge.pts[i + 2]]);
      if (edge.b === node) pts.reverse();
      ring.push(...(ring.length ? pts.slice(1) : pts));
      node = edge.a === node ? edge.b : edge.a;
      if (node === start) {
        if (k + 1 === mine.length) return ring;
        break; // separate loops with the same name
      }
      const next: typeof edge | undefined = at.get(node)!.find((e) => e !== edge);
      if (!next) break;
      edge = next;
    }
  }
  /** Shortest ways from a node, along this street only. */
  const reach = (start: number): Map<number, { d: number; by: (typeof mine)[number] | null; prev: number }> => { const seen = new Map([[start, { d: 0, by: null as (typeof mine)[number] | null, prev: -1 }]]), todo = [start]; while (todo.length) { todo.sort((a, b) => seen.get(b)!.d - seen.get(a)!.d); const n = todo.pop()!; for (const e of at.get(n) ?? []) { const m = e.a === n ? e.b : e.a, d = seen.get(n)!.d + e.length; if (d < (seen.get(m)?.d ?? Infinity) - 1e-6) { seen.set(m, { d, by: e, prev: n }); todo.push(m); } } } return seen; };
  if (edge !== undefined && !mine.some(e => e.id === edge)) throw Error('Rebuild the street list for this map');
  const component = edge === undefined ? null : reach(g.edges[edge].a);
  const nodes = [...at.keys()].filter(n => !component || component.has(n));
  let best: P[] = [], long = 0; for (const n of nodes) { const seen = reach(n), [far, r] = [...seen].reduce((p, q) => (q[1].d > p[1].d ? q : p)); if (r.d <= long) continue; long = r.d; const way: P[] = []; for (let k = far; ; ) { const q = seen.get(k)!; if (!q.by) break; const pts: P[] = []; for (let i = 0; i < q.by.pts.length; i += 3) pts.push([q.by.pts[i], q.by.pts[i + 2]]); if (q.by.a !== k) pts.reverse(); way.push(...(way.length ? pts.slice(1) : pts)); k = q.prev; } best = way; }
  // west to east, or north to south, so that everybody's numbers run the same way
  const a = best[0], z = best[best.length - 1]; return Math.abs(z[0] - a[0]) > Math.abs(z[1] - a[1]) ? (z[0] < a[0] ? best.reverse() : best) : z[1] < a[1] ? best.reverse() : best;
}
/** Metres along the line, and to the side of it: above zero on the right of somebody walking along it. */
function on(l: readonly P[], p: P): { s: number; o: number; t: P } { const closed = gap(l[0], l[l.length - 1]) < .01; let s = 0, best = { s: 0, o: 0, t: [1, 0] as P }, d = Infinity; for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], L = gap(a, b); if (L < .01) continue; const t: P = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], raw = (p[0] - a[0]) * t[0] + (p[1] - a[1]) * t[1], u = Math.max(!closed && i === 1 ? -Infinity : 0, Math.min(!closed && i === l.length - 1 ? Infinity : L, raw)), e = Math.hypot(p[0] - a[0] - t[0] * u, p[1] - a[1] - t[1] * u); if (e < d) { d = e; best = { s: s + u, o: (p[1] - a[1]) * t[0] - (p[0] - a[0]) * t[1], t }; } s += L; } return best; }
/** The part between two points. */
function cut(l: P[]): P[] { if (!from || !to || straight) return l; const a = on(l, from).s, z = on(l, to).s, lo = Math.min(a, z), hi = Math.max(a, z), o: P[] = []; let s = 0; for (let i = 1; i < l.length; i++) { const L = gap(l[i - 1], l[i]), at = (q: number): P => [l[i - 1][0] + ((l[i][0] - l[i - 1][0]) * (q - s)) / L, l[i - 1][1] + ((l[i][1] - l[i - 1][1]) * (q - s)) / L]; if (s + L > lo && s < hi) { if (!o.length) o.push(at(Math.max(s, lo))); o.push(at(Math.min(s + L, hi))); } s += L; } return o; }

const axis = cut(await line()), box = axis.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]), REACH = 27, long = axis.slice(1).reduce((s, p, i) => s + gap(axis[i], p), 0);
const houses: { b: Building; tile: string }[] = []; for (const { i, j } of (await loadManifest(files)).tiles) if ((i + 1) * 256 > box[0] - 60 && i * 256 < box[2] + 60 && (j + 1) * 256 > box[1] - 60 && j * 256 < box[3] + 60) { const raw = readFileSync(`public/map/tiles/${i}_${j}.blt`), t = await parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer); for (const b of t.buildings) houses.push({ b, tile: `${i}_${j}` }); }
/** Is there another wall between the street and this point? */
const hidden = (a: P, p: P): boolean => houses.some(({ b }) => { const r = b.rings[0], n = r.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, cx = r[2 * i], cz = r[2 * i + 1], ex = r[2 * j] - cx, ez = r[2 * j + 1] - cz, dx = p[0] - a[0], dz = p[1] - a[1], k = dx * ez - dz * ex; if (Math.abs(k) < 1e-9) continue; const u = ((cx - a[0]) * ez - (cz - a[1]) * ex) / k, v = ((cx - a[0]) * dz - (cz - a[1]) * dx) / k; if (u > .02 && u < .985 && v > .001 && v < .999) return true; } return false; });
const foot = (s: number): P => { let q = s; for (let i = 1; i < axis.length; i++) { const L = gap(axis[i - 1], axis[i]); if (q <= L || i === axis.length - 1) return [axis[i - 1][0] + ((axis[i][0] - axis[i - 1][0]) * q) / L, axis[i - 1][1] + ((axis[i][1] - axis[i - 1][1]) * q) / L]; q -= L; } return axis[0]; };
const compass = (x: number, z: number): string => (Math.abs(x) > Math.abs(z) ? (x > 0 ? 'east' : 'west') : z > 0 ? 'south' : 'north'), fronts: object[] = [];
for (const { b, tile } of houses) {
  // Use the same breaks as photos/fronts.ts. A long curve can turn very little at
  // each joint, yet its chord runs through the building and fails the visibility test.
  const r = b.rings[0], n = r.length / 2;
  const P_ = (i: number): P => [+r[2 * (i % n)].toFixed(2), +r[2 * (i % n) + 1].toFixed(2)];
  const dir = (i: number): number => Math.atan2(P_(i + 1)[1] - P_(i)[1], P_(i + 1)[0] - P_(i)[0]);
  const front = (i: number): boolean => b.edges[i % n] === EdgeKind.Front;
  const close = (i: number, j: number): boolean => Math.cos(dir(i) - dir(j)) > Math.cos(7 * Math.PI / 180);
  let start = 0;
  while (start < n && front(start) && front(start + n - 1) && close(start, start + n - 1)) start++;
  for (let i = start; i < start + n;) {
    if (!front(i)) { i++; continue; }
    const first = i, edges = [i++ % n], a = P_(first);
    while (i < start + n && front(i) && close(first, i) && close(i - 1, i)) {
      const [x, z] = P_(i + 1), dx = x - a[0], dz = z - a[1];
      if (edges.some((e) => {
        const [u, v] = P_(e + 1);
        return Math.abs((u - a[0]) * dz - (v - a[1]) * dx) > .25 * Math.hypot(dx, dz);
      })) break;
      edges.push(i++ % n);
    }
    const z = P_(i), L = gap(a, z);
    if (L < 2.4) continue;
    // Test visibility at the surface, even if the middle of the chord is inside.
    let mid: P = [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2];
    for (const e of edges) {
      const u = P_(e), v = P_(e + 1), dx = v[0] - u[0], dz = v[1] - u[1];
      const t = ((mid[0] - u[0]) * dx + (mid[1] - u[1]) * dz) / (dx * dx + dz * dz);
      if (t >= 0 && t <= 1) { mid = [u[0] + t * dx, u[1] + t * dz]; break; }
    }
    const q = on(axis, mid), along = Math.abs(((z[0] - a[0]) * q.t[0] + (z[1] - a[1]) * q.t[1]) / L), out_: P = [-(z[1] - a[1]) / L, (z[0] - a[0]) / L], me = foot(Math.max(0, Math.min(long, q.s))); if (Math.abs(q.o) > REACH || along < .8 || q.s < -6 || q.s > long + 6 || (me[0] - mid[0]) * out_[0] + (me[1] - mid[1]) * out_[1] < .5 || hidden(me, [mid[0] + out_[0] * .05, mid[1] + out_[1] * .05])) continue;
    fronts.push({ key: `${b.id}/${edges[0]}`, building: b.id, edges, tile, a, b: z, length: Math.round(L * 100) / 100, s: Math.round(q.s * 10) / 10, offset: Math.round(q.o * 10) / 10, side: compass(-out_[0], -out_[1]), levels: b.levels, height: Math.round((b.eaves - b.base) * 10) / 10, style: b.style, hero: b.hero, shops: b.shops.filter((x) => edges.includes(x.edge)).map((x) => x.name).filter(Boolean) });
  }
}
(fronts as { s: number }[]).sort((p, q) => p.s - q.s); writeFileSync(out, JSON.stringify({ name, axis: axis.map((p) => p.map((v) => Math.round(v * 100) / 100)), length: Math.round(long), fronts })); console.log(`${name}: ${Math.round(long)} m, ${fronts.length} fronts`);
