import { GroundMat, type MeshData } from '../../../contracts/tile';
import { hyp } from '../kit/rng';

/**
 * Finds everything upright in a tile's ground mesh that is not a building, and says what it is. The bake writes each wall as loose rectangles of four corners of
 * their own (`tools/map/bake/structures.py`), so they can be told apart again by their shape: a box is a garden or river wall, a tall outside with a 1.1 m inside
 * is a road bridge, one with a 1 m lip a railway, a face that starts under water a river bank, and so on.
 */
export type RunKind =
  | 'wall' /** Box with two sides. */ | 'hedge' | 'parapet' /** Road bridge: both sides and the edge of the deck. */ | 'viaduct' /** Railway standing on solid ground. */ | 'span' /** Railway over a street. */
  | 'foot' /** Footbridge. */ | 'abutment' /** Railway wall under a bridge, facing the street. */ | 'cut' /** Wall of an open underpass ramp, with a parapet on top. */ | 'tunnel' /** Wall of a road tunnel. */ | 'portal' /** Over a tunnel mouth. */ | 'bank' /** Edge of the water. */ | 'odd';
/** One stretch of wall, corner by corner. With x along the wall and y up, z comes out of it. */
export interface Run { kind: RunKind; /** World x, z of each corner. */ x: number[]; z: number[]; /** Foot and top of the outside at each corner. */ lo: number[]; hi: number[]; /** Foot of the inside: the deck, the track or the pavement behind. */ in: number[]; /** Metres from outside to inside. */ thick: number; /** Metres along at each corner. */ s: number[]; /** Its two ends meet. */ ring: boolean }
export interface Slab { /** Corner triples of a sheet that faces down: the underside of a bridge. */ tris: number[] }
export interface Found { runs: Run[]; /** 1 for every triangle that is drawn here and no longer belongs to the ground. */ gone: Uint8Array; under: Slab }

interface Face { ax: number; az: number; bx: number; bz: number; a0: number; a1: number; b0: number; b1: number; nx: number; nz: number; mat: number; t: number[]; kind: RunKind | null; in0: number; in1: number; thick: number }
interface Top { x: number[]; z: number[]; y: number[]; t: number[] }
const cm = (v: number): number => Math.round(v * 100), key = (x: number, z: number): number => (cm(x) + 4e6) * 8388608 + cm(z) + 4e6;
const near = (a: number, b: number, d = .03): boolean => Math.abs(a - b) < d;

export function findRuns(m: MeshData): Found {
  const p = m.position, q = m.index, n = m.normal, mat = m.mat, count = q.length / 3, gone = new Uint8Array(count), under: Slab = { tris: [] }; if (!n || !mat) return { runs: [], gone, under };
  // two triangles that share corners are one rectangle
  const owner = new Map<number, number>(), quads: { v: number[]; t: number[] }[] = [];
  for (let t = 0; t < count; t++) {
    const a = q[t * 3], g = mat[a], ny = n[a * 3 + 1]; if (g !== GroundMat.Concrete && g !== GroundMat.Grass) continue; if (ny < -.9 && g === GroundMat.Concrete) { under.tris.push(a, q[t * 3 + 1], q[t * 3 + 2]); gone[t] = 1; continue; } if (ny > .15 && ny < .9999) continue;
    const c = [a, q[t * 3 + 1], q[t * 3 + 2]]; let k = -1; for (const v of c) { const o = owner.get(v); if (o !== undefined) k = o; } if (k < 0) { k = quads.length; quads.push({ v: [], t: [] }); } const s = quads[k]; s.t.push(t); for (const v of c) { if (!s.v.includes(v)) s.v.push(v); owner.set(v, k); }
  }
  const faces: Face[] = [], tops: Top[] = [], at = new Map<string, Face[]>(), line = (x0: number, z0: number, x1: number, z1: number): string => { const a = key(x0, z0), b = key(x1, z1); return a < b ? `${a}|${b}` : `${b}|${a}`; };
  for (const { v, t } of quads) {
    if (v.length !== 4) continue; const e = v[0] * 3, ny = n[e + 1], g = mat[v[0]]; if (ny > .99) { tops.push({ x: v.map((i) => p[i * 3]), z: v.map((i) => p[i * 3 + 2]), y: v.map((i) => p[i * 3 + 1]), t }); continue; }
    const A = v[0] * 3, far = v.reduce((o, i) => (hyp(p[i * 3] - p[A], p[i * 3 + 2] - p[A + 2]) > hyp(p[o * 3] - p[A], p[o * 3 + 2] - p[A + 2]) ? i : o), v[0]) * 3, L = hyp(p[far] - p[A], p[far + 2] - p[A + 2]); if (L < .01) continue;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const i of v) { const y = p[i * 3 + 1], d = hyp(p[i * 3] - p[A], p[i * 3 + 2] - p[A + 2]); if (d < L / 2) { a0 = Math.min(a0, y); a1 = Math.max(a1, y); } else { b0 = Math.min(b0, y); b1 = Math.max(b1, y); } }
    const nx = n[e], nz = n[e + 2], dx = p[far] - p[A], dz = p[far + 2] - p[A + 2], same = dx * nz - dz * nx > 0, f: Face = { ax: p[A], az: p[A + 2], bx: p[far], bz: p[far + 2], a0, a1, b0, b1, nx, nz, mat: g, t, kind: null, in0: NaN, in1: NaN, thick: 0 };
    if (!same) Object.assign(f, { ax: f.bx, az: f.bz, bx: f.ax, bz: f.az, a0: b0, a1: b1, b0: a0, b1: a1 }); faces.push(f); const k = line(f.ax, f.az, f.bx, f.bz), l = at.get(k); if (l) l.push(f); else at.set(k, [f]);
  }
  const spent = new Set<Face>(), drop = (t: readonly number[]): void => { for (const k of t) gone[k] = 1; };
  // walls with a top of their own: boxes and road bridges
  for (const u of tops) {
    const c = [0, 1, 2, 3], o = c.slice(1).sort((a, b) => hyp(u.x[a] - u.x[0], u.z[a] - u.z[0]) - hyp(u.x[b] - u.x[0], u.z[b] - u.z[0])); // nearest neighbour of corner 0 is across, or along when the piece is very short
    for (const [i, j] of [[o[0], o[1]], [o[0], o[2]], [o[1], o[0]], [o[1], o[2]]]) {
      const k = c.find((w) => w && w !== i && w !== j)!, w = hyp(u.x[i] - u.x[0], u.z[i] - u.z[0]); if (w > .75) continue; const one = at.get(line(u.x[0], u.z[0], u.x[j], u.z[j])), two = at.get(line(u.x[i], u.z[i], u.x[k], u.z[k])); if (!one?.length || !two?.length) continue;
      const pick = (l: Face[], x: number, z: number): Face | undefined => l.find((f) => !spent.has(f) && ((f.ax + f.bx) / 2 - x) * f.nx + ((f.az + f.bz) / 2 - z) * f.nz > 0), mx = (u.x[0] + u.x[1] + u.x[2] + u.x[3]) / 4, mz = (u.z[0] + u.z[1] + u.z[2] + u.z[3]) / 4, A = pick(one, mx, mz), B = pick(two, mx, mz); if (!A || !B) continue;
      const ha = A.a1 - A.a0, hb = B.b1 - B.b0, box = near(A.a0, B.b0) && near(A.b0, B.a0), out = ha >= hb ? A : B, in_ = out === A ? B : A; if (!box && !near(in_.a1 - in_.a0, 1.1) && !near(in_.b1 - in_.b0, 1.1)) continue;
      out.kind = box ? (out.mat === GroundMat.Grass ? 'hedge' : 'wall') : 'parapet'; out.in0 = in_.b0; out.in1 = in_.a0; out.thick = w; spent.add(in_); spent.add(out); drop(out.t); drop(in_.t); drop(u.t); break;
    }
  }
  // the rest: a face alone, or two back to back
  for (const l of at.values()) for (const f of l) {
    if (f.kind || spent.has(f)) continue; const h = Math.max(f.a1 - f.a0, f.b1 - f.b0), b = l.find((o) => o !== f && !spent.has(o) && !o.kind && o.nx * f.nx + o.nz * f.nz < -.5), hb = b ? Math.max(b.a1 - b.a0, b.b1 - b.b0) : 0;
    if (b && hb > h) continue; // the other one comes first
    if (h < 1.3 && l.some((o) => o.kind === 'odd' && Math.abs(o.a1 - f.a1) < .7)) { spent.add(f); drop(f.t); continue; } // the rim of a pool within a pool comes twice, once from each
    if (b) {
      if (near(hb, 1) && near(b.b1, f.a1)) f.kind = near(h, 2.5, .05) && near(f.a1 - f.a0, f.b1 - f.b0, .02) ? 'span' : near(h, 1.6, .05) ? 'foot' : 'viaduct'; else if (near(hb, .95) || near(hb, 1.07, .12)) f.kind = near(b.b1, f.a1) ? 'cut' : 'odd'; else f.kind = 'odd';
      f.in0 = b.b0; f.in1 = b.a0; spent.add(b); drop(b.t);
    } else f.kind = near(h, 4.6, .05) ? 'tunnel' : 'odd';
    spent.add(f); drop(f.t);
  }
  // corner to corner
  const from = new Map<number, Face[]>(), used = new Set<Face>(), live = faces.filter((f) => f.kind); for (const f of live) { const k = key(f.ax, f.az), l = from.get(k); if (l) l.push(f); else from.set(k, [f]); }
  const into = new Map<number, Face[]>(); for (const f of live) { const k = key(f.bx, f.bz), l = into.get(k); if (l) l.push(f); else into.set(k, [f]); }
  const next = (f: Face): Face | undefined => pickOne(from.get(key(f.bx, f.bz)), f), prev = (f: Face): Face | undefined => pickOne(into.get(key(f.ax, f.az)), f);
  function pickOne(l: Face[] | undefined, f: Face): Face | undefined { if (!l) return undefined; let best: Face | undefined, d = -.2; for (const o of l) if (!used.has(o) && o !== f && o.kind === f.kind && near(o.thick, f.thick, .04)) { const c = o.nx * f.nx + o.nz * f.nz; if (c > d) { d = c; best = o; } } return best; }
  const runs: Run[] = []; for (const f0 of live) {
    if (used.has(f0)) continue; let a = f0; const seen = new Set([a]); for (let o = prev(a); o && !seen.has(o); o = prev(a)) { a = o; seen.add(a); }
    const chain: Face[] = []; for (let f: Face | undefined = a; f; f = next(f)) { used.add(f); chain.push(f); }
    const r: Run = { kind: a.kind!, x: [], z: [], lo: [], hi: [], in: [], thick: a.thick, s: [0], ring: chain.length > 2 && key(chain[chain.length - 1].bx, chain[chain.length - 1].bz) === key(a.ax, a.az) };
    chain.forEach((f, i) => { const y = Number.isNaN(f.in0) ? f.a1 : f.in0, w = Number.isNaN(f.in1) ? f.b1 : f.in1; if (!i) { r.x.push(f.ax); r.z.push(f.az); r.lo.push(f.a0); r.hi.push(f.a1); r.in.push(y); } r.x.push(f.bx); r.z.push(f.bz); r.lo.push(f.b0); r.hi.push(f.b1); r.in.push(w); r.s.push(r.s[i] + hyp(f.bx - f.ax, f.bz - f.az)); }); runs.push(r);
  }
  return { runs, gone, under };
}
export const lengthOf = (r: Run): number => r.s[r.s.length - 1];
