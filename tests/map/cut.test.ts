/** The map the game loads, a core and squares, says the same as the one file it was cut from (`tools/map/cut.ts`). */
import { gunzipSync, gzipSync } from 'node:zlib';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadSimMap, measureMap, measureNow, measurePiece, Pieces, pieceName, type MapMade, type PieceMade } from '../../src/map';
import { openBlt, type Blt } from '../../src/map/blt';
import { crossed } from '../../src/map/ground';
import type { SimHead } from '../../src/map/head';
import { gunzipNow } from '../../src/map/inflate';
import { fileSource } from '../../src/map/node';
import { felled, mendPosts } from '../../src/map/mends';
import { cut } from '../../tools/map/cut';
import type { SimMap } from '../../src/contracts';

const read = (path: string): Uint8Array => readFileSync(`public/map/${path}`);
let f: Blt<SimHead>, core: MapMade, map: SimMap, squares: PieceMade[]; const again = 'The map has changed, or what is left out of it. Run: node tools/run.mjs tools/map/cut.ts';
beforeAll(async () => { f = await openBlt<SimHead>(read('sim.blt')); core = await measureMap(read('sim/core.blt')); map = await loadSimMap(fileSource()); const p = map.arrived as Pieces; squares = Array.from({ length: p.count }, (_, k) => p.get(k)); }, 120_000);
/** The first place where two lists differ, or -1: `toEqual` takes minutes for millions of numbers. */
const differ = (a: ArrayLike<number>, b: ArrayLike<number>): number => { if (a.length !== b.length) return Math.min(a.length, b.length); for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return i; return -1; };

describe('the map in pieces', () => {
  it('is what the cutter makes of the map today, file by file', async () => {
    const files = await cut(read('sim.blt')); expect(readdirSync('public/map/sim').map((n) => `sim/${n}`).sort(), again).toEqual([...files.keys()].sort());
    for (const [path, b] of files) expect(gunzipSync(b).equals(gunzipSync(read(path))), `${path}: ${again}`).toBe(true);
  }, 120_000);

  it('has every road, lane, link, crossing, stop and bus of the whole', () => {
    // A lane beside a ramp is moved when the map is opened (`besideRamp`), and heights along a street are the ground's: those are compared as the map gives them.
    for (const name of ['node', 'nodes', 'edgepn', 'edge', 'edgei', 'edgew', 'edgef', 'humpe', 'humpk', 'lane', 'lanepn', 'link', 'linki', 'linkyn', 'linky', 'ban', 'walkn', 'walkp', 'walki', 'cross', 'crossi', 'stop', 'stopi']) expect(differ(core.all[name], f.head.arrays[name][4] ? f.floats(name) : f.ints(name)), name).toBe(-1);
    const { arrays: _, sample: __, ...head } = f.head; expect(core.head).toMatchObject(head);
    const e = f.floats('edgep'), l = f.floats('lanep'), n = f.ints('edgepn'), m = f.ints('lanepn'); let moved = 0;
    map.graph.edges.forEach((q, i, all) => { const o = i ? starts(n)[i] : 0, p = q.pts; for (let k = 0; k < p.length; k += 3) if (p[k] !== e[o + k] || p[k + 2] !== e[o + k + 2] || p[k + 1] !== (q.layer ? e[o + k + 1] : Math.fround(map.terrain(p[k], p[k + 2])))) throw new Error(`road ${i} of ${all.length}`); });
    map.graph.lanes.forEach((q, i) => { const o = starts(m)[i], p = q.pts, { layer } = map.graph.edges[q.edge]; for (let k = 0; k < p.length; k += 3) { if (p[k] !== l[o + k] || p[k + 2] !== l[o + k + 2]) { if (Math.hypot(p[k] - l[o + k], p[k + 2] - l[o + k + 2]) > 1.4) throw new Error(`lane ${i}`); moved++; } if (p[k + 1] !== (layer ? l[o + k + 1] : Math.fround(map.terrain(p[k], p[k + 2])))) throw new Error(`height of lane ${i}`); } }); expect(moved).toBeLessThan(200);
  });

  it('has the same height at every post', () => {
    // The sum as the bake does it backwards (`heights` in tools/map/bake/simfile.py), over the whole city at once.
    const [, , nx, nz, , unit] = f.head.terrain, d = f.ints('terrain'), e = f.ints('fine'), h = new Float32Array(nx * nz), cx = (nx + 1) >> 1, cz = (nz + 1) >> 1, mid = (a: number, b: number, c: number, g: number): number => (9 * (b + c) - a - g) / 16; let q = 0;
    for (let j = 0, i = 0; j < cz; j++) for (let k = 0, v = 0; k < cx; k++, i++) h[2 * j * nx + 2 * k] = (v += d[i]) * unit;
    for (let j = 0; j < nz; j += 2) { const r = j * nx; for (let i = 1; i < nx; i += 2) { const b = h[r + i - 1], c = i + 1 < nx ? h[r + i + 1] : b; h[r + i] = mid(i > 2 ? h[r + i - 3] : b, b, c, i + 3 < nx ? h[r + i + 3] : c) + e[q++] / 100; } }
    for (let j = 1; j < nz; j += 2) { const r = j * nx; for (let i = 0; i < nx; i++) { const b = h[r - nx + i], c = j + 1 < nz ? h[r + nx + i] : b; h[r + i] = mid(j > 2 ? h[r - 3 * nx + i] : b, b, c, j + 3 < nz ? h[r + 3 * nx + i] : c) + e[q++] / 100; } }
    const seen = new Uint8Array(nx * nz); let wrong = 0; for (const { ground: g } of squares) for (let i = 0; i < g.h.length; i++) { const at = (g.hj + Math.floor(i / g.wide)) * nx + g.hi + (i % g.wide); seen[at] = 1; if (g.h[i] !== h[at]) wrong++; } expect(wrong).toBe(0); expect(seen.indexOf(0)).toBe(-1);
  });

  it('has the same outlines on the ground in every square of eight metres, in the same order', () => {
    const [cx, cz, cn, cm, cell] = f.head.cells, n = f.ints('surfn'), pts = f.floats('surf'), kind = f.ints('surfk'), label = f.ints('cells'), at = new Uint32Array(cn * cm + 1), P: number[] = [], S: number[] = [];
    for (let i = 0, a = 0; i < n.length; a += n[i++]) for (let k = 0; k < n[i] - 1; k++) { const q = 2 * (a + k); P.push(Math.fround(pts[q] * 0.01), Math.fround(pts[q + 1] * 0.01), Math.fround(pts[q + 2] * 0.01), Math.fround(pts[q + 3] * 0.01)); S.push(kind[i]); }
    const each = (s: number, fn: (c: number) => void): void => crossed(cx, cz, cell, cn, cm, P[4 * s], P[4 * s + 1], P[4 * s + 2], P[4 * s + 3], (i, k) => fn(k * cn + i)); for (let s = 0; s < S.length; s++) each(s, (c) => { at[c + 1]++; }); for (let c = 0; c < cn * cm; c++) at[c + 1] += at[c]; const next = at.slice(), list = new Uint32Array(at[cn * cm]); for (let s = 0; s < S.length; s++) each(s, (c) => { list[next[c]++] = s; });
    let cells = 0; for (const { ground: g } of squares) for (let k = 0; k < g.cm; k++) for (let i = 0; i < g.cn; i++) {
      const c = k * g.cn + i, C = (g.ck + k) * cn + g.ci + i, a = g.start[c], b = g.start[c + 1]; cells++; if (g.label[c] !== label[C] || b - a !== at[C + 1] - at[C]) throw new Error(`square ${C}`);
      for (let q = 0; q < b - a; q++) { const s = g.list[a + q], t = list[at[C] + q]; if (g.side[s] !== S[t] || [0, 1, 2, 3].some((v) => g.p[4 * s + v] !== P[4 * t + v])) throw new Error(`outline ${q} of square ${C}`); }
    } expect(cells).toBe(cn * cm);
  });

  it('has everything one can hit, under its old number, except what does not belong there', () => {
    const N = f.ints('solidn'), at = starts(N, 2), all = { solid: f.floats('solid'), solidy: f.floats('solidy'), solidk: f.ints('solidk'), wall: f.floats('wall'), walli: f.ints('walli'), wally: f.floats('wally'), post: f.floats('post'), posti: f.ints('posti'), posty: f.floats('posty'), park: f.floats('park'), parki: f.ints('parki') }, [n, nr, np, nk] = core.head.counts, seen = new Uint8Array(n + nr + np + nk);
    const row = (a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number, w: number, what: string): void => { for (let k = 0; k < w; k++) if (a[w * i + k] !== b[w * j + k]) throw new Error(`${what} ${j}`); };
    for (const { solids: m } of squares) m.ids.forEach((id, q) => {
      seen[id] = 1; const [a, b, c] = m.from; if (q < a) { if (m.at[q + 1] - m.at[q] !== at[id + 1] - at[id]) throw new Error(`house ${id}`); for (let k = m.at[q], o = at[id]; k < m.at[q + 1]; k++, o++) if (m.solid[k] !== all.solid[o]) throw new Error(`house ${id}`); row(m.solidy, q, all.solidy, id, 2, 'house'); row(m.solidk, q, all.solidk, id, 1, 'house'); }
      else if (q < b) { row(m.wall, q - a, all.wall, id - n, 2, 'wall'); row(m.walli, q - a, all.walli, id - n, 4, 'wall'); row(m.wally, q - a, all.wally, id - n, 2, 'wall'); } else if (q < c) { row(m.post, q - b, all.post, id - n - nr, 2, 'post'); row(m.posti, q - b, all.posti, id - n - nr, 3, 'post'); row(m.posty, q - b, all.posty, id - n - nr, 1, 'post'); } else { row(m.park, q - c, all.park, id - n - nr - np, 2, 'parked car'); row(m.parki, q - c, all.parki, id - n - nr - np, 4, 'parked car'); }
    });
    const lost = Array.from(seen.entries()).filter(([, v]) => !v).map(([id]) => id), walls = lost.filter((id) => id >= n && id < n + nr), posts = lost.filter((id) => id >= n + nr && id < n + nr + np); expect(lost.length).toBe(walls.length + posts.length); expect(walls.length).toBeLessThan(nr / 20); for (const id of posts) { const i = id - n - nr; expect(felled(all.post[2 * i], all.post[2 * i + 1])).toBe(true); }
    expect(map.parked).toHaveLength(nk); expect(map.solidsNear(mendPosts[0].x, mendPosts[0].z, 1).some((s) => s.id >= n + nr + np + nk)).toBe(true);
  });

  it('gives whoever has to wait on the spot the same square', async () => { for (const k of [0, 20, 62, 77]) { const path = pieceName(k, core.head.pieces); expect(measureNow(read(path), k, core.head)).toEqual(await measurePiece(read(path), k, core.head)); } });
});

it('unpacks gzip on the spot as everybody else does, and says so when a file is cut short', () => {
  let s = 5; const noise = Uint8Array.from({ length: 70000 }, () => (s = (s * 16807) % 2147483647) & 255), words = Buffer.from('mind the gap '.repeat(9000));
  for (const b of [noise, words, Buffer.concat([words, noise, words]), Buffer.from('x'), Buffer.alloc(0)]) for (const level of [0, 1, 9]) expect(Buffer.from(gunzipNow(gzipSync(b, { level }))).equals(Buffer.from(b))).toBe(true);
  expect(Buffer.from(gunzipNow(gzipSync(words, { strategy: 4 }))).equals(words)).toBe(true); expect(() => gunzipNow(gzipSync(noise).subarray(0, 30000))).toThrow(); expect(Buffer.from(gunzipNow(read('sim/core.blt'))).equals(gunzipSync(read('sim/core.blt')))).toBe(true);
});
const known = new WeakMap<object, Uint32Array>();
/** Where each line begins in a run of numbers. */
function starts(count: Int32Array, size = 3): Uint32Array { let a = known.get(count); if (!a) { a = new Uint32Array(count.length + 1); for (let i = 0; i < count.length; i++) a[i + 1] = a[i] + size * count[i]; known.set(count, a); } return a; }
