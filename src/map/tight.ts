/**
 * The roads in fewer bytes. Much of what `sim.blt` says about them can be worked out from something said before: a road begins where a junction is, a lane runs beside its road, a crossing goes
 * straight over it. Here is only what is left to say. `tighten` (used by `tools/map/cut.ts`) and `loosen` (used by the game) are each other's mirror image: change both together.
 * All of it is whole numbers, and where a root is needed it is rounded at once, so every browser gets the same.
 */
type Ints = Record<string, ArrayLike<number>>;
interface Bus { ref: string; to: string; night: boolean; steps: number[]; stops: number[] }

/** a / n, rounded to the nearest whole number, halves upwards. */
const part = (a: number, n: number): number => Math.floor((2 * a + n) / (2 * n));
const starts = (count: ArrayLike<number>): Int32Array => { const at = new Int32Array(count.length + 1); for (let i = 0; i < count.length; i++) at[i + 1] = at[i] + count[i]; return at; };
/** Lists of several numbers each, one column at a time: names end in the number of the column. */
const COLUMNS: Readonly<Record<string, number>> = { edgei: 8, linki: 4, crossi: 5 };

/** For each junction the lanes that begin at it, in order: `list` from `from[n]` on. */
function leaving(nodes: number, edge: ArrayLike<number>, lane: ArrayLike<number>): { from: Int32Array; list: Int32Array; end(l: number): number } {
  const n = lane.length / 2, at = (l: number, last: boolean): number => edge[2 * lane[2 * l] + (((lane[2 * l + 1] & 2) !== 0) !== last ? 1 : 0)], count = new Int32Array(nodes); for (let l = 0; l < n; l++) count[at(l, false)]++; const from = starts(count), next = from.slice(), list = new Int32Array(n); for (let l = 0; l < n; l++) list[next[at(l, false)]++] = l; return { from, list, end: (l) => at(l, true) };
}
/** Where a crossing goes over the middle of its road and which way that runs there, in centimetres: twice the point, and a unit to the right. */
function over(edgep: ArrayLike<number>, from: number, to: number, t: number): { x: number; z: number; nx: number; nz: number } {
  let k = from; for (;; k++) { const dx = edgep[3 * k + 3] - edgep[3 * k], dz = edgep[3 * k + 5] - edgep[3 * k + 2], l = Math.sqrt(dx * dx + dz * dz) || 1; if (t <= l || k + 2 >= to) return { x: Math.round(2 * (edgep[3 * k] + (dx * t) / l)), z: Math.round(2 * (edgep[3 * k + 2] + (dz * t) / l)), nx: dz / l, nz: -dx / l }; t -= l; }
}

/** Lines of x, y, z: how far each end is from where it was expected, the points between from the straight way to the end, and heights only where there are any. */
function packLines(p: ArrayLike<number>, count: ArrayLike<number>, high: (i: number) => boolean, ends: (i: number) => readonly [number, number, number, number]): { ends: number[]; inner: number[]; y: number[] } {
  const out = { ends: [] as number[], inner: [] as number[], y: [] as number[] };
  for (let i = 0, a = 0; i < count.length; a += count[i++]) {
    const n = count[i], z = a + n - 1, e = ends(i), X = p[3 * z], Z = p[3 * z + 2]; if (n < 2) throw new Error(`Line ${i} has no length`); out.ends.push(p[3 * a] - e[0], p[3 * a + 2] - e[1], X - e[2], Z - e[3]);
    for (let k = a + 1; k < z; k++) { const x = p[3 * k - 3], y = p[3 * k - 1], left = z - k + 1; out.inner.push(p[3 * k] - x - part(X - x, left), p[3 * k + 2] - y - part(Z - y, left)); }
    for (let k = a; k <= z; k++) if (high(i)) out.y.push(p[3 * k + 1]); else if (p[3 * k + 1]) throw new Error(`Line ${i} lies on the street and has a height`);
  }
  return out;
}
function drawLines(count: ArrayLike<number>, from: { ends: ArrayLike<number>; inner: ArrayLike<number>; y: ArrayLike<number> }, high: (i: number) => boolean, ends: (i: number, out: Int32Array) => void): Int32Array {
  let total = 0; for (let i = 0; i < count.length; i++) total += count[i]; const p = new Int32Array(3 * total), e = new Int32Array(4);
  for (let i = 0, a = 0, q = 0, h = 0; i < count.length; a += count[i++]) {
    const z = a + count[i] - 1; ends(i, e); let x = (p[3 * a] = e[0] + from.ends[4 * i]), y = (p[3 * a + 2] = e[1] + from.ends[4 * i + 1]); const X = (p[3 * z] = e[2] + from.ends[4 * i + 2]), Z = (p[3 * z + 2] = e[3] + from.ends[4 * i + 3]);
    for (let k = a + 1; k < z; k++) { const left = z - k + 1; p[3 * k] = x += part(X - x, left) + from.inner[q++]; p[3 * k + 2] = y += part(Z - y, left) + from.inner[q++]; }
    if (high(i)) for (let k = a; k <= z; k++) p[3 * k + 1] = from.y[h++];
  }
  return p;
}

type Row = [name: string, values: ArrayLike<number>, stride?: number, scale?: number];
/** Takes the lists of `sim.blt` as whole numbers; gives those of `core.blt`. Everything not named here goes as it is. */
export function tighten(raw: Ints, routes: readonly Bus[]): { rows: Row[]; gone: ReadonlySet<string>; buses: { ref: string; to: string; night: boolean }[] } {
  const { node, edge, edgep, edgepn, edgei, lane, lanep, lanepn, link, cross, crossi, edgew } = raw, high = (e: number): boolean => edgei[8 * e + 5] !== 0, rows: Row[] = [], seen = new Set<number>(), places: number[] = [], nodes = node.length / 3;
  let px = 0, pz = 0; for (let i = 0; i < edge.length; i++) { const n = edge[i]; if (!(i & 1)) { const was = seen.has(n); if (!was) { places.push(node[3 * n] - px, node[3 * n + 2] - pz); seen.add(n); } px = node[3 * n]; pz = node[3 * n + 2]; } else if (!seen.has(n)) { places.push(node[3 * n] - px, node[3 * n + 2] - pz); seen.add(n); } } if (seen.size !== nodes) throw new Error('A junction without a road');
  const heights: number[] = []; for (let i = 0; i < nodes; i++) heights.push(node[3 * i + 1]); rows.push(['nodexz', places], ['nodey', heights, 1]);
  const e = packLines(edgep, edgepn, high, (i) => [node[3 * edge[2 * i]], node[3 * edge[2 * i] + 2], node[3 * edge[2 * i + 1]], node[3 * edge[2 * i + 1] + 2]]); rows.push(['edgeends', e.ends], ['edgeinner', e.inner], ['edgey', e.y, 1]);
  const ea = starts(edgepn), side = (l: number, last: boolean): number => { const i = lane[2 * l]; return ((lane[2 * l + 1] & 2) !== 0) !== last ? ea[i + 1] - 1 : ea[i]; }, a = packLines(lanep, lanepn, (l) => high(lane[2 * l]), (l) => { const s = side(l, false), t = side(l, true); return [edgep[3 * s], edgep[3 * s + 2], edgep[3 * t], edgep[3 * t + 2]]; }); rows.push(['laneends', a.ends], ['laneinner', a.inner], ['laney', a.y, 1]);
  // Links go by the lane they come from. Which one they lead to is a choice of a few.
  const L = leaving(nodes, edge, lane), many = new Array<number>(lane.length / 2).fill(0), choice: number[] = [], odd: number[] = []; for (let i = 0; i < link.length; i += 2) { if (i && link[i] < link[i - 2]) throw new Error('Links are out of order'); many[link[i]]++; const n = L.end(link[i]); let k = L.from[n]; while (k < L.from[n + 1] && L.list[k] !== link[i + 1]) k++; if (k < L.from[n + 1]) choice.push(k - L.from[n] + 1); else { choice.push(0); odd.push(link[i + 1]); } } rows.push(['linkmany', many], ['linkto', choice], ['linkodd', odd]);
  const c: number[] = []; for (let i = 0; i * 4 < cross.length; i++) { const r = crossi[5 * i], o = over(edgep, ea[r], ea[r + 1], crossi[5 * i + 1]), ax = cross[4 * i], az = cross[4 * i + 1], bx = cross[4 * i + 2], bz = cross[4 * i + 3], w = Math.round(-(bx - ax) * o.nx - (bz - az) * o.nz); c.push(ax + bx - o.x, az + bz - o.z, w - 5 * edgew[r], bx - ax - Math.round(-w * o.nx), bz - az - Math.round(-w * o.nz)); } for (let k = 0; k < 5; k++) rows.push([`cross${k}`, c.filter((_, i) => i % 5 === k)]);
  for (const [name, n] of Object.entries(COLUMNS)) for (let k = 0; k < n; k++) rows.push([`${name}${k}`, Array.from({ length: raw[name].length / n }, (_, i) => raw[name][n * i + k])]);
  rows.push(['busn', routes.flatMap((r) => [r.steps.length, r.stops.length]), 2], ['bussteps', routes.flatMap((r) => r.steps.map((v, i) => v - (r.steps[i - 1] ?? 0)))], ['busstops', routes.flatMap((r) => r.stops.map((v, i) => v - (r.stops[i - 1] ?? 0)))]);
  return { rows, gone: new Set(['node', 'edgep', 'lanep', 'link', 'cross', ...Object.keys(COLUMNS)]), buses: routes.map(({ ref, to, night }) => ({ ref, to, night })) };
}
/** Puts back what `tighten` left out: the lists of whole numbers as `sim.blt` has them, and the steps and stops of the buses. */
export function loosen(all: Record<string, Int32Array>, buses: readonly { ref: string; to: string; night: boolean }[]): Bus[] {
  for (const [name, n] of Object.entries(COLUMNS)) { const m = all[`${name}0`].length, out = new Int32Array(n * m); for (let k = 0; k < n; k++) { const v = all[`${name}${k}`]; for (let i = 0; i < m; i++) out[n * i + k] = v[i]; delete all[`${name}${k}`]; } all[name] = out; }
  const { edge, edgei, lane, edgepn, lanepn, edgew, crossi } = all, nodes = all.nodey.length, node = new Int32Array(3 * nodes), seen = new Uint8Array(nodes), high = (e: number): boolean => edgei[8 * e + 5] !== 0; let px = 0, pz = 0, q = 0;
  for (let i = 0; i < edge.length; i++) { const n = edge[i]; if (!seen[n]) { seen[n] = 1; node[3 * n] = px + all.nodexz[q++]; node[3 * n + 1] = all.nodey[n]; node[3 * n + 2] = pz + all.nodexz[q++]; } if (!(i & 1)) { px = node[3 * n]; pz = node[3 * n + 2]; } }
  const edgep = drawLines(edgepn, { ends: all.edgeends, inner: all.edgeinner, y: all.edgey }, high, (i, e) => { for (let k = 0; k < 2; k++) { const n = 3 * edge[2 * i + k]; e[2 * k] = node[n]; e[2 * k + 1] = node[n + 2]; } }), ea = starts(edgepn);
  const lanep = drawLines(lanepn, { ends: all.laneends, inner: all.laneinner, y: all.laney }, (l) => high(lane[2 * l]), (l, e) => { const i = lane[2 * l], back = (lane[2 * l + 1] & 2) !== 0, a = 3 * ea[i], z = 3 * (ea[i + 1] - 1), s = back ? z : a, t = back ? a : z; e[0] = edgep[s]; e[1] = edgep[s + 2]; e[2] = edgep[t]; e[3] = edgep[t + 2]; });
  const L = leaving(nodes, edge, lane), link = new Int32Array(2 * all.linkto.length); for (let l = 0, i = 0, o = 0; l < all.linkmany.length; l++) for (let k = all.linkmany[l], from = L.from[L.end(l)]; k--; i++) { const c = all.linkto[i]; link[2 * i] = l; link[2 * i + 1] = c ? L.list[from + c - 1] : all.linkodd[o++]; }
  const n = all.cross0.length, cross = new Int32Array(4 * n); for (let i = 0; i < n; i++) { const r = crossi[5 * i], o = over(edgep, ea[r], ea[r + 1], crossi[5 * i + 1]), w = all.cross2[i] + 5 * edgew[r], sx = o.x + all.cross0[i], sz = o.z + all.cross1[i], dx = Math.round(-w * o.nx) + all.cross3[i], dz = Math.round(-w * o.nz) + all.cross4[i]; cross[4 * i] = (sx - dx) / 2; cross[4 * i + 1] = (sz - dz) / 2; cross[4 * i + 2] = (sx + dx) / 2; cross[4 * i + 3] = (sz + dz) / 2; }
  let s = 0, t = 0; const routes = buses.map((b, i): Bus => { const sum = (v: Int32Array, at: number, n: number): number[] => { const out: number[] = []; for (let k = 0, x = 0; k < n; k++) out.push((x += v[at + k])); return out; }, a = all.busn[2 * i], z = all.busn[2 * i + 1], out = { ...b, steps: sum(all.bussteps, s, a), stops: sum(all.busstops, t, z) }; s += a; t += z; return out; });
  for (const k of ['nodexz', 'nodey', 'edgeends', 'edgeinner', 'edgey', 'laneends', 'laneinner', 'laney', 'linkmany', 'linkto', 'linkodd', 'cross0', 'cross1', 'cross2', 'cross3', 'cross4', 'busn', 'bussteps', 'busstops']) delete all[k]; Object.assign(all, { node, edgep, lanep, link, cross }); return routes;
}
/** What a whole step is worth in the lists that hold fractions, as `tools/map/bake/simfile.py` writes them. */
export const SCALES: Readonly<Record<string, number>> = { node: 0.01, edgep: 0.01, edgew: 0.05, lanep: 0.01, walkp: 0.05, cross: 0.01, stop: 0.01 };
