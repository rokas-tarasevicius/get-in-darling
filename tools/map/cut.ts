/**
 * Cuts `public/map/sim.blt`, which the bake writes, into what the game loads: `public/map/sim/core.blt` with everything that is known of the whole city at once, and a file for each square of
 * it with the ground and the things one can hit. The front page needs the core and the squares round the cab; the rest follows while somebody reads it.
 *
 *   node tools/run.mjs tools/map/cut.ts              after every bake, and whenever `src/map/mends.json`, `src/map/clear.ts` or `content/stations.json` have changed: tests/map/cut.test.ts says so
 *
 * What stands in a street and does not belong there is left out here, so nobody has to look for it while the game starts.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Surface, type GroundHit, type SimMap } from '../../src/contracts';
import { markOf, openBlt, type Blt, type BltHead } from '../../src/map/blt';
import { overRoad, strayDeck } from '../../src/map/clear';
import { linkCell } from '../../src/map/graph';
import { cellsOf, crossed, deckBins, evens, Ground, measureGround, postsOf } from '../../src/map/ground';
import type { CoreHead, SimHead } from '../../src/map/head';
import { felled } from '../../src/map/mends';
import { CORE, GRID, Pieces, pieceName, type PieceGrid, type PieceMade } from '../../src/map/pieces';
import { measureMap, measurePiece, openMap } from '../../src/map/simMap';
import { Net } from '../../src/sim/traffic/net';
import { KINDS, outline, type SolidCounts, type SolidsMade } from '../../src/map/solids';
import { STATIONS, strayRail } from '../../src/map/stations';
import type { Entrance } from '../../src/contracts/stations';
import { SCALES, tighten } from '../../src/map/tight';
import { writeBlt } from './pack';

type Arrays = [name: string, values: ArrayLike<number>, stride?: number, scale?: number][];

/** What the bake makes of a bridge's parapet (`bridge()` in `tools/map/bake/structures.py`): half as wide in centimetres, metres from its foot to the deck and from the deck to its top. */
const PARAPET = { kind: 'wall', half: 15, foot: .6, high: 1.22 };
/** Quickly whether any stair is anywhere near, for tens of thousands of railings: squares of 32 m round each. A railing asks up to 4 m to each side of its middle, 1.4 m further than the stair goes. */
function vicinity(wells: readonly Entrance[]): (x: number, z: number) => boolean {
  const near = new Set<number>(), cell = (v: number): number => Math.floor(v / 32), key = (i: number, k: number): number => i * 65536 + k;
  for (const e of wells) { const r = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]) + Math.max(.5, e.deep) + 4 * Math.abs(e.skew ?? 0) + 8; for (let i = cell(e.a[0] - r); i <= cell(e.a[0] + r); i++) for (let k = cell(e.a[1] - r); k <= cell(e.a[1] + r); k++) near.add(key(i, k)); }
  return (x, z) => near.has(key(cell(x), cell(z)));
}
/** Walls, railings and trees that are in the bake and not in the street, by their place among the walls and among the posts. */
function gone(f: Blt<SimHead>, ground: Ground): { walls: Set<number>; posts: Set<number> } {
  const wa = f.floats('wall'), wi = f.ints('walli'), wy = f.floats('wally'), po = f.floats('post'), pi = f.ints('posti'), walls = new Set<number>(), posts = new Set<number>(), hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.None, edge: -1 };
  /** Is there something to walk or drive on here, at about this height? */
  const floor = (x: number, z: number, y: number): boolean => { ground.at(x, z, y, hit); return hit.surface !== Surface.None && hit.surface !== Surface.Water && Math.abs(hit.y - y) < 1.35; };
  // The map has railings round many stairs, some of them across the way in. The stairs bring their own.
  const wells = STATIONS.entrances.filter((e) => e.kind !== 'none' && e.kind !== 'front'), nearWell = vicinity(wells);
  for (let i = 0; i < wa.length / 2; i++) {
    const kind = KINDS[wi[4 * i]], h = wi[4 * i + 3] / 500, x = wa[2 * i], z = wa[2 * i + 1]; if (overRoad(x, wy[2 * i], z) || (kind === 'railing' && nearWell(x, z) && strayRail(wells, x, z, h - Math.PI / 2, wi[4 * i + 1] / 100))) { walls.add(i); continue; }
    // At its ends the bake runs the parapet of a bridge round traffic islands and across the pavement that goes on beyond it. A parapet stands over a drop: with the
    // street at the same height on both sides nobody built one. The view leaves these out too (`overDrop` in `src/view/city/walls/bridges.ts`).
    if (kind !== PARAPET.kind || Math.abs(wi[4 * i + 2] - PARAPET.half) > .5) continue; const y = wy[2 * i] + PARAPET.foot, over = wy[2 * i + 1] - y - PARAPET.high; if (over < -.02 || over > .8) continue;
    const nx = Math.cos(h), nz = Math.sin(h); if ([-2.6, -1.3, 1.3, 2.6].every((d) => floor(x + nx * d, z + nz * d, y))) walls.add(i);
  }
  for (let i = 0; i < po.length / 2; i++) if (KINDS[pi[3 * i]] === 'tree' && felled(po[2 * i], po[2 * i + 1])) posts.add(i); return { walls, posts };
}

/** Lists for every square, filled side by side while somebody walks once over the whole map. */
const lists = <T>(n: number, make: () => T): T[] => Array.from({ length: n }, make);

/** The ground of every square. */
function grounds(f: Blt<SimHead>, grid: PieceGrid): Arrays[] {
  const { terrain, cells } = f.head, [px, pz, ni, nk, size] = grid, [, , nx, nz] = terrain, [cx, cz, CN, CM, cell] = cells, half = (nx + 1) >> 1, odd = nx >> 1, below = ((nz + 1) >> 1) * odd, posts = f.ints('terrain'), fine = f.ints('fine'), labels = f.ints('cells');
  const surf = f.floats('surf'), n = f.ints('surfn'), kind = f.ints('surfk'), runs = lists(ni * nk, () => ({ n: [] as number[], pts: [] as number[], kind: [] as number[], last: -2 }));
  const pieceOf = (x: number, z: number): number => { const i = Math.floor((x - px) / size), k = Math.floor((z - pz) / size); if (i < 0 || k < 0 || i >= ni || k >= nk) throw new Error(`The squares do not reach as far as ${x}, ${z}`); return k * ni + i; };
  // Of each outline the runs of points that cross a square, in the order of the file: at a corner the first one counts.
  for (let l = 0, at = 0, s = 0; l < n.length; at += n[l++], s++) for (let q0 = 0; q0 < n[l] - 1; q0++, s++) {
    const q = 2 * (at + q0), m = (v: number): number => Math.fround(v * 0.01), own = new Set<number>(); crossed(cx, cz, cell, CN, CM, m(surf[q]), m(surf[q + 1]), m(surf[q + 2]), m(surf[q + 3]), (i, k) => own.add(pieceOf(cx + i * cell, cz + k * cell)));
    for (const k of own) { const r = runs[k]; if (r.last !== s - 1) { r.n.push(1); r.kind.push(kind[l]); r.pts.push(surf[q], surf[q + 1]); } r.n[r.n.length - 1]++; r.pts.push(surf[q + 2], surf[q + 3]); r.last = s; }
  }
  const dv = f.floats('deckv'), whole = f.ints('deckv'), di = f.ints('decki'), ds = f.ints('decks'), decks = lists(ni * nk, () => ({ at: new Map<number, number>(), v: [] as number[], i: [] as number[], s: [] as number[] }));
  for (let t = 0; t < ds.length; t++) {
    const a = 3 * di[3 * t], b = 3 * di[3 * t + 1], c = 3 * di[3 * t + 2]; if (strayDeck((dv[a] + dv[b] + dv[c]) / 3, (dv[a + 1] + dv[b + 1] + dv[c + 1]) / 3, (dv[a + 2] + dv[b + 2] + dv[c + 2]) / 3, (ds[t] & 15) === Surface.Pavement)) continue;
    const own = new Set<number>(); deckBins(dv, di, t, (i, k) => own.add(pieceOf(i * 8, k * 8))); for (const k of own) { const d = decks[k]; for (const v of [a, b, c]) { let at = d.at.get(v); if (at === undefined) { d.at.set(v, (at = d.at.size)); d.v.push(whole[v], whole[v + 1], whole[v + 2]); } d.i.push(at); } d.s.push(ds[t]); }
  }
  return runs.map((r, k) => {
    const w = postsOf(k, grid, terrain), C = evens(w.i0, w.i1, nx), R = evens(w.j0, w.j1, nz), c = cellsOf(k, grid, cells), even: number[] = [], mends: number[] = [], label: number[] = [], d = decks[k];
    // Each row begins with a height and goes on in differences, as in the file.
    for (let r0 = 0; r0 < R.n; r0++) { const row = ((R.e0 >> 1) + r0) * half, from = C.e0 >> 1; let v = 0; for (let i = 0; i <= from; i++) v += posts[row + i]; even.push(v); for (let i = 1; i < C.n; i++) even.push(posts[row + from + i]); }
    for (let r0 = 0; r0 < R.n; r0++) for (let i = w.i0 | 1; i <= w.i1; i += 2) mends.push(fine[((R.e0 >> 1) + r0) * odd + (i >> 1)]); for (let j = w.j0 | 1; j <= w.j1; j += 2) for (let i = w.i0; i <= w.i1; i++) mends.push(fine[below + (j >> 1) * nx + i]);
    for (let b = 0; b < c.cm; b++) for (let i = 0; i < c.cn; i++) label.push(labels[(c.ck + b) * CN + c.ci + i]);
    return [['terrain', even, C.n], ['fine', mends], ['cells', label, 1], ['surfn', r.n], ['surf', r.pts, 2], ['surfk', r.kind], ['deckv', d.v, 3, 0.01], ['decki', d.i, 3], ['decks', d.s, 1]];
  });
}

/** What one can hit, by square. */
function things(f: Blt<SimHead>, grid: PieceGrid, counts: SolidCounts, out: ReturnType<typeof gone>): Arrays[] {
  const [px, pz, ni, nk, size] = grid, [n, nr, np, nc] = counts, id = (m: number, not?: Set<number>): number[] => Array.from({ length: m }, (_, i) => i).filter((i) => !not?.has(i)), c = f.ints('solidn'), at = new Uint32Array(n + 1); for (let i = 0; i < n; i++) at[i + 1] = at[i] + 2 * c[i];
  // All of them as one square, to have every outline from the code that the game has it from.
  const m: Omit<SolidsMade, 'box' | 'start' | 'list'> = { ids: Int32Array.from(id(n + nr + np + nc)), from: [n, n + nr, n + nr + np], at, solid: f.floats('solid'), solidk: f.ints('solidk'), solidy: f.floats('solidy'), wall: f.floats('wall'), walli: f.ints('walli'), wally: f.floats('wally'), post: f.floats('post'), posti: f.ints('posti'), posty: f.floats('posty'), park: f.floats('park'), parki: f.ints('parki') };
  const mine = lists(ni * nk, () => [[], [], [], []] as number[][]); [id(n), id(nr, out.walls), id(np, out.posts), id(nc)].forEach((ids, g) => { for (const i of ids) {
    const r = outline(m, (g ? m.from[g - 1] : 0) + i); let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (let q = 0; q < r.length; q += 2) { x0 = Math.min(x0, r[q]); x1 = Math.max(x1, r[q]); z0 = Math.min(z0, r[q + 1]); z1 = Math.max(z1, r[q + 1]); }
    const a0 = Math.floor((x0 - px) / size), a1 = Math.floor((x1 - px) / size), b0 = Math.floor((z0 - pz) / size), b1 = Math.floor((z1 - pz) / size); if (a0 < 0 || b0 < 0 || a1 >= ni || b1 >= nk) throw new Error(`The squares do not reach as far as ${x0}, ${z0}`); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) mine[b * ni + a][g].push(i);
  } });
  const raw = Object.fromEntries(Object.keys(f.head.arrays).filter((k) => /^(solid|wall|post|park)/.test(k)).map((k) => [k, f.ints(k)])), of = (name: string, ids: number[], each: number): [string, number[], number, number] => { const [, , , stride, scale] = f.head.arrays[name], out: number[] = [], v = raw[name]; for (const i of ids) for (let q = 0; q < each; q++) out.push(v[each * i + q]); return [name, out, stride, scale]; };
  return mine.map(([h, w, p, k]) => { const pts: number[] = []; for (const i of h) for (let q = at[i]; q < at[i + 1]; q++) pts.push(raw.solid[q]); return [['solidi', h, 1], of('solidn', h, 1), ['solid', pts, 2, 0.01], of('solidk', h, 1), of('solidy', h, 2), ['wallid', w, 1], of('wall', w, 2), of('walli', w, 4), of('wally', w, 2), ['postid', p, 1], of('post', p, 2), of('posti', p, 3), of('posty', p, 1), ['parkid', k, 1], of('park', k, 2), of('parki', k, 4)]; });
}

/** Every file by its path under `map/`. */
export async function cut(file: Uint8Array, grid: PieceGrid = GRID): Promise<Map<string, Buffer>> {
  const f = await openBlt<SimHead>(file), { arrays, sample: _, ...head } = f.head, [x0, z0, nx, nz, step] = head.terrain, [px, pz, ni, nk, size] = grid; if (px > x0 || pz > z0 || px + ni * size < x0 + nx * step || pz + nk * size < z0 + nz * step) throw new Error('The squares do not cover the map (GRID in src/map/pieces.ts)');
  const counts: SolidCounts = [arrays.solidn[1], arrays.wall[1] / 2, arrays.post[1] / 2, arrays.park[1] / 2], core: Omit<CoreHead, 'arrays'> = { ...head, pieces: grid, counts }, all = grid[2] * grid[3], out = new Map<string, Buffer>(), under = grounds(f, grid), bare = new Pieces(grid), pieces = new Pieces(grid);
  for (let k = 0; k < all; k++) bare.put(k, { ground: measureGround(await openBlt<BltHead>(writeBlt({ v: 1 }, under[k])), k, grid, head) } as PieceMade);
  const over = things(f, grid, counts, gone(f, new Ground(head, bare)));
  for (let k = 0; k < all; k++) out.set(pieceName(k, grid), writeBlt({ v: 1 }, [...under[k], ...over[k]]));
  // The roads, and for each way through a junction the square its middle is in: whoever sorts all of them by place need not draw them.
  const roads = Object.keys(arrays).filter((k) => !/^(terrain|fine|cells|surf|deck|solid|wall|post|park)/.test(k)), { rows, gone: told, buses } = tighten(Object.fromEntries(roads.map((k) => [k, f.ints(k)])), head.routes), middle: number[] = [];
  for (const k of roads) { const scale = arrays[k][4]; if (scale && SCALES[k] !== scale) throw new Error(`${k} has steps of ${scale}`); if (!told.has(k)) rows.push([k, f.ints(k), arrays[k][3]]); }
  core.marks = Array.from({ length: all }, (_, k) => markOf(out.get(pieceName(k, grid))!)!);
  const write = (...more: typeof rows): Buffer => writeBlt({ ...core, routes: buses }, [...rows, ...more]), open = async (...more: typeof rows): Promise<SimMap> => openMap(await measureMap(write(...more)), pieces);
  for (let k = 0; k < all; k++) pieces.put(k, await measurePiece(out.get(pieceName(k, grid))!, k, core as CoreHead)); const { graph } = await open(['linkc', new Int32Array(arrays.linkyn[1] * 2)]);
  for (const l of graph.links) { const p = l.line!, m = Math.floor(p.length / 6) * 3, a = graph.lanes[l.from].line!, own = linkCell(a, 0, 0), is = (Math.floor(p[m] / 32) + 32768) * 65536 + Math.floor(p[m + 2] / 32) + 32768, dk = ((((is - own) % 65536) + 98304) % 65536) - 32768; middle.push((is - own - dk) / 65536, dk); }
  // Lanes that lie on one another are looked for here too: that takes the heights of all of them.
  const whole = await open(['linkc', middle]), net = new Net({ ...whole, graph: { ...whole.graph, pinched: undefined } }); out.set(CORE, write(['linkc', middle], ['pinch', [...net.pinched].sort((a, b) => a - b), 1])); return out;
}

/** Writes them, and takes away what is left of an earlier cut. */
export async function run(dir = 'public/map'): Promise<number> { const files = await cut(readFileSync(join(dir, 'sim.blt'))); rmSync(join(dir, 'sim'), { recursive: true, force: true }); mkdirSync(join(dir, 'sim'), { recursive: true }); let all = 0; for (const [path, b] of files) { writeFileSync(join(dir, path), b); all += b.length; } return all; }
if (process.argv[1]?.includes('/cut')) { const dir = process.argv[2] && process.argv[2] !== 'write' ? process.argv[2] : 'public/map', all = await run(dir), own = readdirSync(join(dir, 'sim')); console.log(`${own.length} files, ${(all / 1e6).toFixed(2)} MB`); }
