import { EdgeKind, GroundMat, type Mark, type MeshData, type TileData } from '../../../contracts/tile';
import { Geo } from '../kit/geo';
import { K, LAYER, STONE, type LayerName, type RGB } from '../kit/mats';
import { pr } from '../kit/print';
import { palaceCourt } from '../walls/landmark';
import { kerbLines } from '../walls/lines';
import { hyp, hash, Rng } from '../kit/rng';
import { lookOf, tintOf } from '../walls/surface';
import { Laid, type FloorRound, type LaidOut } from './laid';

const LOOK: Record<number, { layer: LayerName; tint: RGB }> = {
  [GroundMat.Asphalt]: { layer: 'asphalt', tint: [1, 1, 1] }, [GroundMat.BusLane]: { layer: 'asphalt', tint: [1.35, .72, .62] }, [GroundMat.CycleLane]: { layer: 'asphalt', tint: [.8, .98, 1.15] },
  [GroundMat.Paving]: { layer: 'paving', tint: [1, 1, 1] }, [GroundMat.Setts]: { layer: 'setts', tint: [1, 1, 1] }, [GroundMat.Plaza]: { layer: 'granite-plaza', tint: [1, 1, 1] }, [GroundMat.Grass]: { layer: 'grass', tint: [1, 1, 1] },
  [GroundMat.Gravel]: { layer: 'gravel', tint: [1, 1, 1] }, [GroundMat.Water]: { layer: 'plain', tint: [.02, .03, .03] }, [GroundMat.Concrete]: { layer: 'paving', tint: [.86, .87, .88] }, [GroundMat.Yard]: { layer: 'asphalt-old', tint: [.9, .9, .9] },
};
const isRoad = (m: number): boolean => m === GroundMat.Asphalt || m === GroundMat.BusLane || m === GroundMat.CycleLane || m === GroundMat.Setts;

/** Height and material of the ground anywhere on a tile. */
export class GroundIndex {
  private readonly i0: number; private readonly j0: number; private readonly nx: number; private readonly nz: number; /** Where the triangles of each square start in `list`. */ private readonly from: Uint32Array; private readonly list: Uint32Array;
  constructor(private m: MeshData, private s = 4) {
    const p = m.position, q = m.index; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < p.length; k += 3) { const x = p[k], z = p[k + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    this.i0 = Math.floor(x0 / s); this.j0 = Math.floor(z0 / s); this.nx = p.length ? Math.floor(x1 / s) - this.i0 + 1 : 0; this.nz = p.length ? Math.floor(z1 / s) - this.j0 + 1 : 0; const from = (this.from = new Uint32Array(this.nx * this.nz + 1));
    const each = (f: (cell: number, t: number) => void): void => { for (let t = 0; t < q.length; t += 3) { const a = q[t] * 3, b = q[t + 1] * 3, c = q[t + 2] * 3, ax = p[a], bx = p[b], cx = p[c], az = p[a + 2], bz = p[b + 2], cz = p[c + 2], i0 = Math.floor(Math.min(ax, bx, cx) / s) - this.i0, i1 = Math.floor(Math.max(ax, bx, cx) / s) - this.i0, j0 = Math.floor(Math.min(az, bz, cz) / s) - this.j0, j1 = Math.floor(Math.max(az, bz, cz) / s) - this.j0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * this.nx + i, t); } };
    each((c) => { from[c + 1]++; }); for (let c = 0; c < this.nx * this.nz; c++) from[c + 1] += from[c]; const at = from.slice(), list = (this.list = new Uint32Array(from[this.nx * this.nz])); each((c, t) => { list[at[c]++] = t; });
  }
  /** The top surface, or the one closest to the height `by`: under a bridge that is the street. */
  at(x: number, z: number, by?: number): { y: number; mat: number } | null {
    const i = Math.floor(x / this.s) - this.i0, j = Math.floor(z / this.s) - this.j0; if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return null; const p = this.m.position, q = this.m.index, l = this.list, cell = j * this.nx + i; let y = -Infinity, hit = -1, off = Infinity;
    for (let k = this.from[cell], e = this.from[cell + 1]; k < e; k++) { const t = l[k], a = q[t] * 3, b = q[t + 1] * 3, c = q[t + 2] * 3, cx = p[c], cz = p[c + 2], bzc = p[b + 2] - cz, cxb = cx - p[b], d = bzc * (p[a] - cx) + cxb * (p[a + 2] - cz); if (d < 1e-9 && d > -1e-9) continue; const u = (bzc * (x - cx) + cxb * (z - cz)) / d; if (u < -.001) continue; const v = ((cz - p[a + 2]) * (x - cx) + (p[a] - cx) * (z - cz)) / d; if (v < -.001 || u + v > 1.001) continue; const h = u * p[a + 1] + v * p[b + 1] + (1 - u - v) * p[c + 1]; const w = by === undefined ? -h : Math.abs(h - by); if (w < off) { off = w; y = h; hit = t; } }
    if (hit < 0 || by !== undefined && Math.abs(y - by) > 2.5) return null; /* the street above a tunnel is not its kerb */ return { y, mat: this.m.mat ? this.m.mat[q[hit]] : 0 };
  }
}

/** Directions of the kerbs, to lay paving along the street. */
class KerbDirs {
  private m = new Map<number, number[]>(); private seg: number[] = [];
  constructor(k: readonly Float32Array[]) { for (const l of k) for (let i = 0; i + 5 < l.length; i += 3) { const n = this.seg.length, x0 = l[i], z0 = l[i + 2], x1 = l[i + 3], z1 = l[i + 5]; this.seg.push(x0, z0, x1, z1); const c = Math.max(1, Math.ceil(hyp(x1 - x0, z1 - z0) / 8)); for (let s = 0; s <= c; s++) { const key = this.key(x0 + ((x1 - x0) * s) / c, z0 + ((z1 - z0) * s) / c), a = this.m.get(key); if (a) { if (a[a.length - 1] !== n) a.push(n); } else this.m.set(key, [n]); } } }
  private key(x: number, z: number): number { return (Math.floor(x / 12) + 3000) * 6007 + Math.floor(z / 12) + 3000; }
  /** Angle of the nearest kerb, in steps of 7.5 degrees, 0 to 180: courses of paving run across the footway, so which way is along matters. */
  at(x: number, z: number): number { let best = 1e9, a = 0; const c = this.key(x, z); for (const di of [0, -1, 1]) for (const dj of [0, -1, 1]) for (const n of this.m.get(c + di * 6007 + dj) ?? []) { const s = this.seg, dx = s[n + 2] - s[n], dz = s[n + 3] - s[n + 1], l = dx * dx + dz * dz; if (l < .04) continue; const t = Math.min(1, Math.max(0, ((x - s[n]) * dx + (z - s[n + 1]) * dz) / l)), d = hyp(x - s[n] - dx * t, z - s[n + 1] - dz * t) - Math.min(2, Math.sqrt(l) * .12) + (l < 7 ? 3 : 0); /* the short bits of a corner take the lie of the street they join */ if (d < best) { best = d; a = Math.atan2(dz, dx); } } const q = Math.PI / 24; a = Math.round(a / q) * q; while (a < -1e-6) a += Math.PI; while (a >= Math.PI - 1e-6) a -= Math.PI; return a; }
}

export interface GroundOut { ground: Geo; decal: Geo; index: GroundIndex; /** The photographed road, where there is one. */ laid: LaidOut | null }
/** `gone`: triangles that somebody else draws (`city/walls`). `seen`: the photograph of the road. Whatever drawn thing it shows for real carries a 1 in `aSkin` and goes when the picture comes. */
export function buildGround(t: TileData, ox: number, oz: number, gone?: Uint8Array, seen: FloorRound | null = null): GroundOut {
  const m = t.ground, g = new Geo(Math.max(4096, m.position.length / 2)), d = new Geo(4096), index = new GroundIndex(m), dirs = new KerbDirs(t.kerbs), p = m.position, q = m.index, map = new Map<number, number>(), n = p.length / 3;
  const nor = m.normal ?? new Float32Array(n * 3); if (!m.normal) { for (let i = 0; i < q.length; i += 3) { const a = q[i] * 3, b = q[i + 1] * 3, c = q[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (y < 0) { x = -x; y = -y; z = -z; } for (const e of [a, b, c]) { nor[e] += x; nor[e + 1] += y; nor[e + 2] += z; } } }
  const edge = new Map<number, number>(), cuts: number[] = []; let last = -1; const york = (x: number, z: number): boolean => hash(Math.floor(x / 90), Math.floor(z / 90), 5) > .45;
  for (let i = 0; i < q.length; i += 3) {
    if (gone?.[i / 3]) continue; const a = q[i], b = q[i + 1], c = q[i + 2], surface = m.mat ? m.mat[a] : 0, cx = (p[a * 3] + p[b * 3] + p[c * 3]) / 3, cz = (p[a * 3 + 2] + p[b * 3 + 2] + p[c * 3 + 2]) / 3;
    // The apron up to the palace gates carries the red asphalt of The Mall.
    // Retain the baked heights, kerbs and plaza classification in the index.
    const red = surface === GroundMat.Plaza && t.i === -4 && (t.j === 0 || t.j === 1) && palaceCourt(cx, cz);
    const mt = red ? GroundMat.BusLane : surface, slab = mt === GroundMat.Paving || mt === GroundMat.Plaza || mt === GroundMat.Setts || mt === GroundMat.Concrete, ang = slab ? dirs.at(cx, cz) : 0, ai = Math.round((ang / (Math.PI / 24))), yk = mt === GroundMat.Paving ? (york(cx, cz) ? 1 : 0) : red ? 0 : lookOf(mt, cx, p[a * 3 + 1], cz), st = mt * 64 + ai * 2 + yk;
    if (st !== last) { const L = LOOK[mt] ?? LOOK[0]; g.layer(yk && mt === GroundMat.Paving ? 'yorkstone' : yk && mt === GroundMat.Gravel ? 'stucco' : L.layer, { tint: tintOf(mt, yk) ?? L.tint, dirt: .3 }); if (mt === GroundMat.Water) g.flood(1); /* tells the shader that it moves */ last = st; }
    const id = [a, b, c].map((v) => { const key = v * 4096 + st; let e = map.get(key); if (e === undefined) { const x = p[v * 3], z = p[v * 3 + 2], co = Math.cos(ang), si = Math.sin(ang), ny = nor[v * 3 + 1] || 1; e = g.v(x - ox, p[v * 3 + 1], z - oz, nor[v * 3], ny, nor[v * 3 + 2], x * co + z * si, -(-x * si + z * co)); map.set(key, e); } return e; });
    // keep the visible side up whatever the winding
    const up = (p[b * 3 + 2] - p[a * 3 + 2]) * (p[c * 3] - p[a * 3]) - (p[b * 3] - p[a * 3]) * (p[c * 3 + 2] - p[a * 3 + 2]); if (up >= 0) g.tri(id[0], id[1], id[2]); else g.tri(id[0], id[2], id[1]);
    if (slab) for (const [u, v] of [[a, b], [b, c], [c, a]]) { const k = Math.min(u, v) * 1048576 + Math.max(u, v), was = edge.get(k); if (was === undefined) edge.set(k, st); else if (was !== st) cuts.push(u, v); }
  }
  kerbs(g, t, index, ox, oz); const l: Lay = { g: d, idx: index, ox, oz, laid: seen && new Laid(seen, ox, oz) }; // painter's order: later things cover earlier ones
  l.gives = false; d.layer('plain', { tint: [.055, .05, .042], dirt: .2 }); for (let k = 0; k < cuts.length; k += 2) { const a = cuts[k] * 3, b = cuts[k + 1] * 3; strip(l, [p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2]], 0, .009); } l.gives = undefined;
  roadworks(l, t); crossings(l, t); for (const g of signsOf(kerbLines(t.marks))) if (g.length > 1) strokes(l, g); else if (!l.laid?.gone(g[0])) mark(l, g[0]); ironwork(l, t); frontage(l, t); return { ground: g, decal: d, index, laid: l.laid?.out((x, z) => index.at(x, z)?.y ?? null) ?? null };
}

/** Granite kerbs in long strips: a face, an arris and a top, dropped where the pavement comes down to the road. A strip goes on for as long as its heights follow a straight line; the shader cuts it into stones, each a little different, with a dark joint between them. */
function kerbs(g: Geo, t: TileData, idx: GroundIndex, ox: number, oz: number): void {
  g.layer('kerb', { dirt: .4 }); const ch = .022;
  for (const l of t.kerbs) {
    const n = l.length / 3; if (n < 2) continue; const wide = hash(Math.round(l[0]), Math.round(l[2])) > .5 ? .3 : .15; let run = Math.floor(hash(Math.round(l[0] * 3), Math.round(l[2] * 5), 9) * 900) * STONE;
    for (let i = 0; i + 1 < n; i++) {
      const x0 = l[i * 3], y0 = l[i * 3 + 1], z0 = l[i * 3 + 2], x1 = l[i * 3 + 3], y1 = l[i * 3 + 4], z1 = l[i * 3 + 5], L = hyp(x1 - x0, z1 - z0); if (L < .02) continue; const rx = -(z1 - z0) / L, rz = (x1 - x0) / L, m = Math.max(1, Math.ceil(L / 1.1));
      const X = (u: number, o: number): number => x0 + (x1 - x0) * u + rx * o - ox, Z = (u: number, o: number): number => z0 + (z1 - z0) * u + rz * o - oz, H = (u: number, o: number): number | null => idx.at(X(u, o) + ox, Z(u, o) + oz, y0 + (y1 - y0) * u)?.y ?? null;
      const road: number[] = [], top: number[] = []; for (let k = 0; k <= m; k++) { const u = Math.min(.9999, Math.max(.0001, k / m)), y = y0 + (y1 - y0) * u, r = H(u, -.12) ?? y, p = Math.max(H(u, .03) ?? -1e3, H(u, wide / 2) ?? -1e3, H(u, wide + .06) ?? y + .11); /* pavement that rises towards the road would cover the stone */ road.push(r); top.push(Math.max(p, r + .006) + .003); }
      const high = (k: number): boolean => Math.max(top[k] - road[k], top[k + 1] - road[k + 1]) > .03, straight = (a: number, b: number): boolean => { for (let k = a + 1; k < b; k++) { const u = (k - a) / (b - a); if (Math.abs(road[a] + (road[b] - road[a]) * u - road[k]) > .012 || Math.abs(top[a] + (top[b] - top[a]) * u - top[k]) > .008) return false; } return true; };
      for (let a = 0; a < m; ) {
        let b = a + 1; while (b < m && high(b) === high(a) && straight(a, b + 1)) b++; const ua = a / m, ub = b / m, s0 = run + ua * L, s1 = run + ub * L;
        const face = (o0: number, ha: number, hb: number, o1: number, ka: number, kb: number, nx: number, ny: number, v0: number, v1: number, ao0: number, ao1: number): void => { const A = g.v(X(ua, o0), ha, Z(ua, o0), -rx * nx, ny, -rz * nx, s0, v0, ao0), E = g.v(X(ub, o0), hb, Z(ub, o0), -rx * nx, ny, -rz * nx, s1, v0, ao0), C = g.v(X(ub, o1), kb, Z(ub, o1), -rx * nx, ny, -rz * nx, s1, v1, ao1), D = g.v(X(ua, o1), ka, Z(ua, o1), -rx * nx, ny, -rz * nx, s0, v1, ao1); g.tri(A, C, E); g.tri(A, D, C); };
        const ra = road[a], rb = road[b], ta = top[a], tb = top[b]; if (high(a)) { face(0, ra - .06, rb - .06, .008, ta - ch, tb - ch, 1, 0, 0, .12, .55, .95); face(.008, ta - ch, tb - ch, .008 + ch, ta, tb, .7, .7, .12, .15, .95, 1); face(.008 + ch, ta, tb, wide, ta, tb, 0, 1, .15, .15 + wide, 1, 1); } else face(-.02, ta, tb, wide, ta, tb, 0, 1, 0, wide, 1, 1);
        a = b;
      }
      run += L;
    }
  }
}

/** The yellow is the pale primrose of real lines, measured on photographs of Soho and Holborn (June 2026): as much green as red, and a good part of blue. The red of the red routes likewise, against the white lines in 92 panoramas of ten streets. */
const WHITE: RGB = [.70, .70, .67], YELLOW: RGB = [.64, .51, .15], RED: RGB = [.36, .09, .083];
/** Where things on the ground go: the mesh, the heights under it, and the tile's corner. */
interface Lay { g: Geo; idx: GroundIndex; ox: number; oz: number; /** The photographed road. */ laid: Laid | null; /** Does the thing that is being drawn give way to it as a whole? Left open, every stretch of a line decides for itself. */ gives?: boolean; /** Lines that belong together ask at the same place: metres to the right of the polyline, and how wide they are as a pair. */ pair?: readonly [off: number, w: number] }
/** Everything drawn in `f` belongs together: it gives way to the photograph, or it stays. */
const whole = (l: Lay, gives: boolean | undefined, f: () => void): void => { l.gives = l.laid ? !!gives : undefined; f(); l.gives = undefined; l.g.wear(0); };
type Run = readonly [from: number, to: number];
const dashes = (from: number, to: number, on: number, gap: number): Run[] => { const o: Run[] = []; for (let s = from; s < to - .05; s += on + gap) o.push([s, Math.min(to, s + on)]); return o; };
const length = (p: ArrayLike<number>): number => { let L = 0; for (let i = 3; i + 2 < p.length; i += 3) L += hyp(p[i] - p[i - 3], p[i + 2] - p[i - 1]); return L; };
/** Set the paint for the next strips. `wear` 0 is fresh, 1 nearly gone; the width lets the shader wear the edges. */
const ink = (g: Geo, c: RGB, wear: number, w: number): void => { g.raw(K.PAINT, 128, 0, 0, c, Math.round(wear * 255), Math.min(255, Math.round(w * 200))); };
/** A flat strip along a polyline, `off` metres to its right, mitred at the bends and laid on the road. `runs` are the painted stretches; `only` keeps it to one kind of ground. */
function strip(l: Lay, p: ArrayLike<number>, off: number, w: number, runs?: readonly Run[], only = -1): void {
  const n = p.length / 3, { g, idx, ox, oz } = l; if (n < 2) return; const tx: number[] = [], tz: number[] = [], len: number[] = [], rx: number[] = [], rz: number[] = [];
  for (let i = 0; i + 1 < n; i++) { const dx = p[i * 3 + 3] - p[i * 3], dz = p[i * 3 + 5] - p[i * 3 + 2], L = hyp(dx, dz), q = Math.max(0, i - 1); len.push(L); if (L < 1e-4) { tx.push(tx[q] ?? 1); tz.push(tz[q] ?? 0); } else { tx.push(dx / L); tz.push(dz / L); } }
  const shut = n > 3 && hyp(p[0] - p[n * 3 - 3], p[2] - p[n * 3 - 1]) < .01; for (let i = 0; i < n; i++) { const a = i ? i - 1 : shut ? n - 2 : 0, b = i < n - 1 ? i : shut ? 0 : n - 2, k = 1 + tx[a] * tx[b] + tz[a] * tz[b]; if (k > .4) { rx.push(-(tz[a] + tz[b]) / k); rz.push((tx[a] + tx[b]) / k); } else { rx.push(-tz[b]); rz.push(tx[b]); } }
  const [ask, wide] = l.pair ?? [off, w]; let s = 0, k = 0; const all = runs ?? [[0, 1e9]]; for (let i = 0; i + 1 < n; i++) {
    const L = len[i]; if (L < 1e-4) continue; while (k < all.length && all[k][1] <= s + 1e-4) k++; let bad = false;
    const put = (d: number, o: number, v: number): number => { const u = d / L, x = p[i * 3] + (p[i * 3 + 3] - p[i * 3]) * u + (rx[i] + (rx[i + 1] - rx[i]) * u) * o, z = p[i * 3 + 2] + (p[i * 3 + 5] - p[i * 3 + 2]) * u + (rz[i] + (rz[i + 1] - rz[i]) * u) * o, q = idx.at(x, z, p[i * 3 + 1] + (p[i * 3 + 4] - p[i * 3 + 1]) * u); if (only >= 0 && q?.mat !== only) bad = true; return g.v(x - ox, (q && isRoad(q.mat) ? q.y : p[i * 3 + 1] + (p[i * 3 + 4] - p[i * 3 + 1]) * u) + .005, z - oz, 0, 1, 0, v, s + d); };
    for (let j = k; j < all.length && all[j][0] < s + L; j++) { const a = Math.max(0, all[j][0] - s), b = Math.min(L, all[j][1] - s); if (b - a < .004) continue; const h = (a + b) / 2, m = Math.max(1, Math.ceil((b - a) / (l.laid && l.gives === undefined && l.laid.mixed(p[i * 3] + tx[i] * h - tz[i] * ask, p[i * 3 + 2] + tz[i] * h + tx[i] * ask, tx[i], tz[i], b - a) ? .7 : 3))); bad = false; let from = a, gave = giving(l, p, i, a, a + (b - a) / m, L, ask, wide); g.wear(+gave); let A = put(a, off - w / 2, 0), D = put(a, off + w / 2, 1), was = bad; for (let c = 1; c <= m; c++) { bad = false; const d = a + ((b - a) * c) / m; if (c > 1) { const now = giving(l, p, i, from, d, L, ask, wide); if (now !== gave) { g.wear(+(gave = now)); A = put(from, off - w / 2, 0); D = put(from, off + w / 2, 1); } } const B = put(d, off - w / 2, 0), C = put(d, off + w / 2, 1); if (!bad && !was) { g.tri(A, C, B); g.tri(A, D, C); } was = bad; from = d; A = B; D = C; } }
    s += L;
  }
  g.wear(0);
}
/** Whether the stretch of a strip from `a` to `b`, metres along the piece of line that starts at point `i`, gives way to the photograph. Only the carriageway wears one, but the map runs some lines beside it over the kerb. */
function giving(l: Lay, p: ArrayLike<number>, i: number, a: number, b: number, L: number, off: number, w: number): boolean {
  if (l.gives !== undefined) return l.gives; if (!l.laid) return false; const dx = (p[i * 3 + 3] - p[i * 3]) / L, dz = (p[i * 3 + 5] - p[i * 3 + 2]) / L, m = (a + b) / 2, x = p[i * 3] + dx * m - dz * off, z = p[i * 3 + 2] + dz * m + dx * off, road = (o: number): boolean => { const q = l.idx.at(x - dz * o, z + dx * o); return !q || isRoad(q.mat); /* the index ends with the tile, its lines do not */ }; return (road(0) || road(.6) || road(-.6)) && l.laid.line(x, z, dx, dz, b - a, w);
}
/** A region of the print atlas on the ground. `h` is the heading the reader faces, `side` metres to the reader's right. */
function decal(l: Lay, name: string, x: number, y: number, z: number, h: number, w: number, len: number, iron: boolean, side = 0): void {
  const uv = pr(name), { g, ox, oz } = l; if (uv[2] === 0) return; g.raw(K.PRINT, 90, 0, 0, [1, 1, 1], iron ? 1 : 0); const fx = Math.sin(h), fz = -Math.cos(h), rx = -fz, rz = fx; if (l.laid) { const X = x + rx * side, Z = z + rz * side, q = l.idx.at(X, Z, y); g.wear(+((!q || isRoad(q.mat)) && (iron ? l.laid.invented(X, Z, fx, fz, len, w) : l.laid.sign(X, Z, fx, fz, len, w)))); }
  const P = (a: number, b: number, u: number, v: number): number => { const X = x + rx * (a + side) + fx * b, Z = z + rz * (a + side) + fz * b; return g.v(X - ox, (l.idx.at(X, Z, y)?.y ?? y) + .006, Z - oz, 0, 1, 0, u, v); }, A = P(-w / 2, -len / 2, uv[0], uv[1]), B = P(w / 2, -len / 2, uv[2], uv[1]), C = P(w / 2, len / 2, uv[2], uv[3]), D = P(-w / 2, len / 2, uv[0], uv[3]); g.tri(A, B, C); g.tri(A, C, D); g.wear(0);
}
/** Strokes of the tall road letters, one unit wide and high. */
const GLYPH: Record<string, readonly (readonly number[])[]> = {
  B: [[0, 0, 0, 1, .7, 1, 1, .84, 1, .68, .7, .53, 0, .53], [.7, .53, 1, .38, 1, .16, .7, 0, 0, 0]], U: [[0, 1, 0, .16, .28, 0, .72, 0, 1, .16, 1, 1]], S: [[1, .84, .72, 1, .28, 1, 0, .84, 0, .68, .25, .54, .75, .46, 1, .32, 1, .16, .72, 0, .28, 0, 0, .16]],
  L: [[0, 1, 0, 0, 1, 0]], A: [[0, 0, .5, 1, 1, 0], [.19, .36, .81, .36]], N: [[0, 0, 0, 1, 1, 0, 1, 1]], E: [[1, 1, 0, 1, 0, 0, 1, 0], [0, .52, .8, .52]],
};
/** One word painted across a lane: centre, heading of the reader, height along the road. */
function word(l: Lay, s: string, x: number, y: number, z: number, h: number, tall: number, wear: number): void {
  const fx = Math.sin(h), fz = -Math.cos(h), rx = -fz, rz = fx, W = .34, gap = .17, all = s.length * (W + gap) - gap; ink(l.g, WHITE, wear, .11);
  whole(l, l.laid?.sign(x, z, fx, fz, tall, all), () => [...s].forEach((c, i) => { for (const q of GLYPH[c] ?? []) { const o: number[] = []; for (let k = 0; k < q.length; k += 2) { const a = -all / 2 + i * (W + gap) + q[k] * W, b = (q[k + 1] - .5) * tall; o.push(x + rx * a + fx * b, y, z + rz * a + fz * b); } strip(l, o, 0, .11); } }));
}
/** 1 when the road lies to the right of a line that follows a kerb, -1 when it lies to the left. */
function roadSide(l: Lay, p: ArrayLike<number>): number {
  let v = 0; const n = p.length / 3, step = Math.max(1, Math.floor(n / 6)); for (let i = 0; i + 1 < n; i += step) { const dx = p[i * 3 + 3] - p[i * 3], dz = p[i * 3 + 5] - p[i * 3 + 2], L = hyp(dx, dz); if (L < .3) continue; const x = p[i * 3] + dx / 2, z = p[i * 3 + 2] + dz / 2; for (const o of [.5, -.5]) { const q = l.idx.at(x - (dz / L) * o, z + (dx / L) * o); if (q && isRoad(q.mat)) v += o * L; } } return v < 0 ? -1 : 1;
}
/** Middle and size of what some marks cover together. */
const around = (g: readonly Mark[]): { x: number; z: number; w: number; d: number } => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const { pts: p } of g) for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); } return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 }; };
/** The map writes bicycles and small lettering as single thin strokes, one after the other. Those that make up one sign come back together, everything else alone. */
export function signsOf(marks: readonly Mark[]): Mark[][] {
  const out: Mark[][] = []; let last: Mark[] | null = null; for (const k of marks) {
    if (k.kind !== 'edge' || k.width < .06 || k.width > .1) { out.push([k]); last = null; continue; } const a = around([k]); if (Math.hypot(a.w, a.d) > 1.6) { out.push([k]); last = null; continue; }
    if (last) { const b = around(last); if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 + .35 && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + .35) { last.push(k); continue; } } last = [k]; out.push(last);
  } return out;
}
/** A sign made of strokes stands or goes as a whole. Where the photograph shows the road round about it has the real one a little further on, and this one is left out, by the baker's own rule for words (`trust.py`, `twins`). */
function strokes(l: Lay, g: readonly Mark[]): void {
  const { x, z, w, d } = around(g), t = l.laid?.over(x, z, 1, 0, w, d) ?? 0; if (l.laid && t < .98 && (t > .1 || l.laid.over(x, z, 1, 0, 8, 8) > .4)) return; for (const k of g) { const n = length(k.pts); whole(l, t >= .98, () => { ink(l.g, WHITE, .18 + .5 * hash(Math.round(x), Math.round(z), 3) ** 1.6, k.width); strip(l, k.pts, 0, k.width, [[0, n]]); }); }
}
/** The short yellow ticks of a loading ban, painted over the kerbstone: up its face, round the edge and across the top. The pavement wears no photograph, so they stay. */
function tick(l: Lay, p: ArrayLike<number>, w: number, wear: number): void {
  const L = hyp(p[3] - p[0], p[5] - p[2]); if (L < .05) return; const { g, idx, ox, oz } = l, dx = (p[3] - p[0]) / L, dz = (p[5] - p[2]) / L, at = (d: number): { y: number; mat: number } | null => idx.at(p[0] + dx * d, p[2] + dz * d, p[1]);
  let k = 0; while (k < L && isRoad(at(k)?.mat ?? -1)) k += .02; const road = at(k - .06)?.y, top = at(Math.min(L, k + .2))?.y; if (road === undefined || top === undefined || k >= L) return; ink(g, YELLOW, wear, w); g.wear(0);
  const v = (o: number, y: number, side: number, ny: number, s: number): number => g.v(p[0] + dx * (k + o) - dz * side * w - ox, y, p[2] + dz * (k + o) + dx * side * w - oz, -dx * (1 - ny), ny, -dz * (1 - ny), side + .5, s), high = top - road > .03;
  const line: [o: number, y: number, ny: number][] = high ? [[-.006, road, 0], [.001, top - .02, .2], [.028, top + .009, .9], [Math.max(.16, L - k), top + .009, 1]] : [[-.12, road + .006, 1], [Math.max(.16, L - k), top + .009, 1]]; let s = 0;
  for (let i = 0; i + 1 < line.length; i++) { const [a, ya, na] = line[i], [b, yb, nb] = line[i + 1], e = s + hyp(b - a, yb - ya), A = v(a, ya, -.5, na, s), D = v(a, ya, .5, na, s), B = v(b, yb, -.5, nb, e), C = v(b, yb, .5, nb, e); g.tri(A, C, B); g.tri(A, D, C); s = e; }
}
/** Does a yellow box give way? It does when the photograph has half of what lies within its outline. */
function inside(laid: Laid, r: readonly [number, number][]): boolean {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, s = 0, n = 0; for (const [x, z] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (let x = x0; x <= x1; x += .7) for (let z = z0; z <= z1; z += .7) { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; if (!on) continue; const t = laid.at(x, z); if (t >= 0) { s += t; n++; } }
  const gives = n > 0 && s / n >= .5; if (!gives && s > 0) laid.clear((x0 + x1) / 2, (z0 + z1) / 2, 1, 0, x1 - x0, z1 - z0); return gives;
}
/** Sizes and gaps follow the Traffic Signs Manual, chapter 5. */
function mark(l: Lay, k: Mark): void {
  const p = k.pts, n = p.length / 3, wear = .18 + .5 * hash(Math.round(p[0]), Math.round(p[2]), 3) ** 1.6, w = k.width, g = l.g; if (!n) return; const T = length(p), S = (off: number, ww: number, c: RGB, runs?: readonly Run[], we = wear): void => { ink(g, c, we, ww); strip(l, p, off, ww, runs); };
  switch (k.kind) {
    case 'centre': S(0, w || .1, WHITE, T < 46 ? dashes(0, T, 4, 2) : [...dashes(0, 21, 4, 2), ...dashes(24, T - 22, 2, 4), ...dashes(T - 22, T, 4, 2)]); break; // the longer mark warns of the junction
    case 'lane': S(0, w || .1, WHITE, dashes(0, T, 2, 4)); break; case 'edge': S(0, w || .1, WHITE); break; case 'bus-edge': S(0, w || .25, WHITE); break;
    case 'double-yellow': case 'double-red': { // two 75 mm lines 75 mm apart, 250 mm clear of the kerb, closed off with a bar at each end. The map draws the pair 300 mm out.
      const c = k.kind === 'double-red' ? RED : YELLOW, r = roadSide(l, p), o = r * .0625; l.pair = [o, .225]; S(o - .075, .075, c); S(o + .075, .075, c); l.pair = undefined; if (T > 3 && hyp(p[0] - p[n * 3 - 3], p[2] - p[n * 3 - 1]) > .5) for (const [a, b] of [[0, 1], [n - 1, n - 2]]) { const x = p[a * 3], z = p[a * 3 + 2]; if (Math.abs(x / 256 - Math.round(x / 256)) < .001 || Math.abs(z / 256 - Math.round(z / 256)) < .001) continue; let dx = p[b * 3] - x, dz = p[b * 3 + 2] - z; const L = hyp(dx, dz) || 1, f = a ? -1 : 1; dx /= L; dz /= L; const X = (q: number): number => x - dz * f * q, Z = (q: number): number => z + dx * f * q; ink(g, c, wear, .075); whole(l, l.laid ? giving(l, [x, p[a * 3 + 1], z, x + dx, p[a * 3 + 1], z + dz], 0, 0, .7, 1, o * f, .225) : false, () => strip(l, [X(o - .1125), p[a * 3 + 1], Z(o - .1125), X(o + .1125), p[a * 3 + 1], Z(o + .1125)], 0, .075)); } break; }
    case 'single-yellow': if (n === 2 && T < .6) tick(l, p, .075, wear); else S(0, .075, YELLOW); break; case 'single-red': S(0, .1, RED); break;
    case 'stop': S(0, w || .3, WHITE); break; case 'giveway': S(-.25, .2, WHITE, dashes(.1, T, .6, .3)); S(.25, .2, WHITE, dashes(.1, T, .6, .3)); break; case 'parking': S(0, .075, WHITE, dashes(0, T, .6, .6)); break; case 'studs': S(0, .1, WHITE, dashes(.2, T, .1, .5), .12); break;
    case 'zebra': { const x0 = p[0], z0 = p[2], L = hyp(p[n * 3 - 3] - x0, p[n * 3 - 1] - z0); if (n < 2 || L < 2) break; const tx = (p[n * 3 - 3] - x0) / L, tz = (p[n * 3 - 1] - z0) / L, y0 = p[1], y1 = p[n * 3 - 2], c = Math.max(3, Math.round(L / .6)) | 1, W = Math.max(2.4, w); whole(l, l.laid?.sign((x0 + p[n * 3 - 3]) / 2, (z0 + p[n * 3 - 1]) / 2, tx, tz, L, W), () => { for (let i = 0; i < c; i += 2) { const s = ((i + .5) / c) * L, x = x0 + tx * s, z = z0 + tz * s, y = y0 + (y1 - y0) * (s / L); ink(g, WHITE, wear * .8, L / c); strip(l, [x + (tz * W) / 2, y, z - (tx * W) / 2, x - (tz * W) / 2, y, z + (tx * W) / 2], 0, L / c); } for (const o of [-1, 1]) S(o * (W / 2 + 1.1), .2, WHITE, dashes(.25, L, .5, .5)); }); break; }
    case 'zigzag': ink(g, WHITE, wear, w || .15); for (let i = 0; i + 1 < n; i++) { const L = hyp(p[i * 3 + 3] - p[i * 3], p[i * 3 + 5] - p[i * 3 + 2]); if (L > .4) strip(l, p.subarray(i * 3, i * 3 + 6), 0, w || .15, [[.075, L - .075]]); } break;
    case 'box': { // yellow box junction: outline and a diagonal lattice, cut to the outline
      const r: [number, number][] = []; let y = 0; for (let i = 0; i < n; i++) { r.push([p[i * 3], p[i * 3 + 2]]); y += p[i * 3 + 1] / n; } const c = new Float32Array(p.length + 3); c.set(p); c.set(p.subarray(0, 3), p.length); whole(l, l.laid ? inside(l.laid, r) : false, () => { ink(g, YELLOW, wear * .6, .15); strip(l, c, 0, .15); let a0 = 0, best = 0; for (let i = 0; i < n; i++) { const q = r[(i + 1) % n], L = hyp(q[0] - r[i][0], q[1] - r[i][1]); if (L > best) { best = L; a0 = Math.atan2(q[1] - r[i][1], q[0] - r[i][0]); } }
      for (const da of [Math.PI / 4, -Math.PI / 4]) { const a = a0 + da, dx = Math.cos(a), dz = Math.sin(a), nx = -dz, nz = dx; let lo = 1e9, hi = -1e9; for (const q of r) { const t = q[0] * nx + q[1] * nz; lo = Math.min(lo, t); hi = Math.max(hi, t); } for (let t = Math.ceil(lo / 1.6) * 1.6; t < hi; t += 1.6) { const cut: number[] = []; for (let i = 0; i < n; i++) { const A = r[i], B = r[(i + 1) % n], ta = A[0] * nx + A[1] * nz - t, tb = B[0] * nx + B[1] * nz - t; if (ta > 0 !== tb > 0) { const u = ta / (ta - tb); cut.push((A[0] + (B[0] - A[0]) * u) * dx + (A[1] + (B[1] - A[1]) * u) * dz); } } cut.sort((u, v) => u - v); ink(g, YELLOW, wear * .6, .1); for (let i = 0; i + 1 < cut.length; i += 2) strip(l, [nx * t + dx * cut[i], y, nz * t + dz * cut[i], nx * t + dx * cut[i + 1], y, nz * t + dz * cut[i + 1]], 0, .1); } } }); break;
    }
    case 'cycle': { // the map gives the edge of the lane; the bicycles sit between it and the kerb
      if (n < 2) break; S(0, w || .1, WHITE, dashes(0, T, 4, 2)); let s = 0, next = 6; for (let i = 0; i + 1 < n; i++) { const dx = p[i * 3 + 3] - p[i * 3], dz = p[i * 3 + 5] - p[i * 3 + 2], L = hyp(dx, dz); if (L < .01) continue; for (; next < s + L; next += 34) { const u = (next - s) / L, x = p[i * 3] + dx * u, z = p[i * 3 + 2] + dz * u; for (const o of [-.8, .8]) { const X = x - (dz / L) * o, Z = z + (dx / L) * o, q = l.idx.at(X, Z); if (q?.mat === GroundMat.CycleLane) { decal(l, 'cycle-symbol', X, q.y, Z, Math.atan2(dx, -dz) + (o > 0 ? Math.PI : 0), 1.05, 1.75, false); break; } } } s += L; } break; }
    case 'arrow': { if (n < 2) break; const h = Math.atan2(p[3] - p[0], -(p[5] - p[2])), x = (p[0] + p[3]) / 2, y = (p[1] + p[4]) / 2, z = (p[2] + p[5]) / 2, s = (k.text ?? 'S').toUpperCase(), two = s.length > 1; if (s.includes('S')) decal(l, 'arrow-ahead', x, y, z, h, 1, 4, false); if (s.includes('L')) decal(l, 'arrow-left', x, y, z, h, 1.5, two ? 3.4 : 4, false, two ? -.6 : -.3); if (s.includes('R')) decal(l, 'arrow-right', x, y, z, h, 1.5, two ? 3.4 : 4, false, two ? .6 : .3); break; }
    case 'text': { const h = n > 1 ? Math.atan2(p[3] - p[0], -(p[5] - p[2])) : 0, x = n > 1 ? (p[0] + p[3]) / 2 : p[0], y = p[1], z = n > 1 ? (p[2] + p[5]) / 2 : p[2], s = (k.text ?? '').toUpperCase(), ws = s.split(' '); if (s.startsWith('LOOK')) break; /* `crossings` writes those, the right way round for whoever steps off the kerb */ if (ws.every((q) => [...q].every((c) => GLYPH[c]))) { ws.forEach((q, i) => { const o = (i - (ws.length - 1) / 2) * 2.5; word(l, q, x + Math.sin(h) * o, y, z - Math.cos(h) * o, h, 1.6, wear * .8); }); break; } decal(l, s.includes('STOP') ? 'bus-stop-text' : s.includes('TAXI') ? 'taxi-text' : s.includes('SLOW') ? 'slow-text' : 'keep-clear', x, y, z, h, 2.4, 1.6, false); break; }
  }
}
/** A painted word: its middle, its height and which way it runs. */
interface Said { x: number; y: number; z: number; h: number }
/** Would two words of 2.2 by 0.52 m lie on each other? */
export function clash(a: Said, b: Said): boolean {
  if (Math.abs(a.y - b.y) > 2) return false; const dx = b.x - a.x, dz = b.z - a.z, c = Math.abs(Math.cos(a.h - b.h)), s = Math.abs(Math.sin(a.h - b.h)), L = 1.1, W = .26;
  return [a.h, b.h].every((h) => Math.abs(dx * Math.cos(h) + dz * Math.sin(h)) < L + L * c + W * s && Math.abs(dx * Math.sin(h) - dz * Math.cos(h)) < W + L * s + W * c);
}
/** Where people cross: blister paving behind the kerb, and the words that save the tourists, facing whichever way the traffic comes from. */
function crossings(l: Lay, t: TileData): void {
  const M = t.marks, ends: { x: number; z: number; ox: number; oz: number; w: number }[] = [], add = (x0: number, z0: number, x1: number, z1: number, w: number): void => { const L = hyp(x1 - x0, z1 - z0); if (L < 3) return; const dx = (x1 - x0) / L, dz = (z1 - z0) / L; ends.push({ x: x0, z: z0, ox: -dx, oz: -dz, w }, { x: x1, z: z1, ox: dx, oz: dz, w }); };
  for (let i = 0; i < M.length; i++) { const p = M[i].pts, n = p.length; if (n < 6) continue; if (M[i].kind === 'zebra') add(p[0], p[2], p[n - 3], p[n - 1], 2.8); else if (M[i].kind === 'studs' && M[i + 1]?.kind === 'studs') { const q = M[i + 1].pts, m = q.length, w = hyp(p[0] - q[0], p[2] - q[2]); if (m >= 6 && w > 1.8 && w < 4.5) { add((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, (p[n - 3] + q[m - 3]) / 2, (p[n - 1] + q[m - 1]) / 2, w); i++; } } }
  const { g, idx, ox, oz } = l, foot = (m: number): boolean => m === GroundMat.Paving || m === GroundMat.Plaza, said: Said[] = [];
  for (const e of ends) {
    let k = -1.2; const at = (d: number, a = 0): { y: number; mat: number } | null => idx.at(e.x + e.ox * d - e.oz * a, e.z + e.oz * d + e.ox * a); while (k < 1.6 && !foot(at(k)?.mat ?? -1)) k += .05; if (k >= 1.6 || k <= -1.15) continue; const kind = hash(Math.round(e.x / 40), Math.round(e.z / 40), 11);
    g.raw(LAYER.paving, 128, 0, 60, kind < .85 ? [.32 - .05 * kind, .122, .100] : [.30, .31, .33], 0, 7); const put = (d: number, a: number): number => { const q = at(d, a); return q && foot(q.mat) ? g.v(e.x + e.ox * d - e.oz * a - ox, q.y + .006, e.z + e.oz * d + e.ox * a - oz, 0, 1, 0, a, d - k) : -1; };
    const slab = (d0: number, d1: number, a0: number, a1: number): boolean => { const q = [put(d0, a0), put(d0, a1), put(d1, a1), put(d1, a0)]; if (q.some((v) => v < 0)) return false; g.tri(q[0], q[1], q[2]); g.tri(q[0], q[2], q[3]); return true; };
    const half = Math.round(e.w / .8) * .4; for (let a = -half; a < half - .01; a += .8) slab(k + .32, k + 1.12, a, Math.min(half, a + .8)); for (let d = 1.12; d < 3.5; d += .8) if (!(slab(k + d, k + d + .8, half - 1.2, half - .4) && slab(k + d, k + d + .8, half - .4, half))) break;
    let from = 0, near = 9; for (const m of M) { if (m.kind !== 'stop') continue; const q = m.pts; for (const i of [0, q.length - 3]) { const dx = q[i] - e.x, dz = q[i + 2] - e.z, along = dx * e.oz - dz * e.ox, across = -(dx * e.ox + dz * e.oz); if (Math.abs(across) < 1.9 && Math.abs(along) > 1 && Math.abs(along) < near) { near = Math.abs(along); from = Math.sign(along); } } } // the stop line is where the traffic comes from
    if (!from && M.some((m) => m.kind === 'centre' && [0, m.pts.length - 3].some((i) => hyp(m.pts[i] - e.x, m.pts[i + 2] - e.z) < 13))) from = 1; const q = at(k - .75); if (!from || !q || !isRoad(q.mat)) continue;
    const word = { x: e.x + e.ox * (k - .75), y: q.y, z: e.z + e.oz * (k - .75), h: Math.atan2(-e.ox, e.oz) }; if (said.some((o) => clash(o, word))) continue; said.push(word); // two crossings that meet at a corner: one word is enough
    decal(l, from > 0 ? 'look-right' : 'look-left', word.x, word.y, word.z, word.h, 2.2, .52, false);
  }
}
/** What the utilities leave behind: trenches and squares filled with other tarmac and sealed round the edge, and the joint the paver left along the street. */
function roadworks(l: Lay, t: TileData): void {
  const r = new Rng(t.i * 131 + t.j * 17 + 9), g = l.g, black = (x: number, z: number): number | null => { const q = l.idx.at(x, z); return q && q.mat === GroundMat.Asphalt ? q.y : null; };
  const patch = (x: number, z: number, tx: number, tz: number, len: number, w: number): void => {
    const c = [[0, -w / 2], [len, -w / 2], [len, w / 2], [0, w / 2]].map(([a, b]) => [x + tx * a - tz * b, z + tz * a + tx * b] as const); for (let s = 0; s <= 1; s += .25) for (const b of [-w / 2, w / 2]) if (black(x + tx * len * s - tz * b, z + tz * len * s + tx * b) === null) return;
    const k = r.chance(.62) ? r.r(.58, .82) : r.r(1.12, 1.34), P = (i: number): number[] => [c[i][0], black(c[i][0], c[i][1]) ?? 0, c[i][1]]; whole(l, l.laid?.invented(x + (tx * len) / 2, z + (tz * len) / 2, tx, tz, len, w), () => { g.layer(k < 1 ? 'asphalt' : 'asphalt-old', { tint: [k, k, k * .99], dirt: .2 }); strip(l, [x, black(x, z) ?? 0, z, x + tx * len, black(x + tx * len, z + tz * len) ?? 0, z + tz * len], 0, w);
    const over = r.chance(.7), bw = over ? r.r(.035, .06) : .014; g.layer('asphalt', { tint: [1, 1, 1], dirt: .2 }).flood(over ? .95 : .7); for (let i = 0; i < 4; i++) strip(l, [...P(i), ...P((i + 1) % 4)], 0, bw); });
  };
  for (const k of t.kerbs) {
    const n = k.length / 3, T = length(k); let left = r.r(5, 26), hole = r.r(8, 40);
    for (let i = 0; i + 1 < n; i++) {
      const x0 = k[i * 3], z0 = k[i * 3 + 2], L = hyp(k[i * 3 + 3] - x0, k[i * 3 + 5] - z0); if (L < .3) continue; const tx = (k[i * 3 + 3] - x0) / L, tz = (k[i * 3 + 5] - z0) / L; // the road is on the left
      while (left < L) { const len = Math.min(L - left, r.r(3, 15)), o = r.r(.75, 2.7), w = r.r(.4, .95); if (len > 1.5) patch(x0 + tx * left + tz * o, z0 + tz * left - tx * o, tx, tz, len, w); left += len + r.r(9, 42); } left -= L;
      while (hole < L) { const o = r.r(.5, 3.2); if (r.chance(.4)) patch(x0 + tx * hole + tz * .06, z0 + tz * hole - tx * .06, tz, -tx, r.r(2, 3.6), r.r(.35, .6)); else { const s = r.r(.5, 1.3); patch(x0 + tx * hole + tz * o, z0 + tz * hole - tx * o, tx, tz, s, s * r.r(.7, 1.1)); } hole += r.r(14, 60); } hole -= L;
    }
    if (T > 24 && r.chance(.6)) { g.layer('asphalt', { tint: [.6, .6, .6], dirt: .2 }).flood(.55); strip(l, k, -r.r(3, 3.5), .016, undefined, GroundMat.Asphalt); }
  }
}
/** Gullies along the kerb, manholes in the carriageway, stopcocks and covers in the pavement. */
function ironwork(l: Lay, t: TileData): void {
  const r = new Rng(t.i * 71 + t.j * 13 + 5), idx = l.idx;
  for (const k of t.kerbs) {
    let run = r.r(4, 20), hole = r.r(3, 14); const n = k.length / 3;
    for (let i = 0; i + 1 < n; i++) {
      const x0 = k[i * 3], z0 = k[i * 3 + 2], L = hyp(k[i * 3 + 3] - x0, k[i * 3 + 5] - z0); if (L < .3) continue; const tx = (k[i * 3 + 3] - x0) / L, tz = (k[i * 3 + 5] - z0) / L, rx = -tz, rz = tx, h = Math.atan2(tx, -tz);
      const at = (s: number, o: number): { x: number; z: number; y: number; mat: number } | null => { const x = x0 + tx * s + rx * o, z = z0 + tz * s + rz * o, q = idx.at(x, z, k[i * 3 + 1]); return q ? { x, z, ...q } : null; };
      while (run < L) { const q = at(run, -.245); if (q && isRoad(q.mat)) decal(l, 'gully', q.x, q.y, q.z, h, .43, .45, true); run += r.r(16, 30); } run -= L;
      while (hole < L) { const road = r.chance(.5), q = at(hole, road ? -r.r(1.2, 3.4) : r.r(.6, 1.8)); if (q) { if (road && isRoad(q.mat)) { const m = r.pick(['cover-round', 'cover-round', 'cover-square', 'cover-double']); decal(l, m, q.x, q.y, q.z, h, m === 'cover-double' ? .95 : .66, .66, true); } else if (!road && q.mat === GroundMat.Paving) { const m = r.pick(['cover-square', 'stopcock', 'hydrant', 'cover-double', 'stopcock']), s = m === 'stopcock' ? .16 : m === 'hydrant' ? .38 : m === 'cover-double' ? .9 : .6; decal(l, m, q.x, q.y, q.z, h, s, m === 'hydrant' ? .25 : m === 'cover-double' ? .6 : s, true); } } hole += r.r(6, 17); } hole -= L;
    }
  }
}
/** Along the building line: cellar flaps outside pubs and restaurants, and gratings over the light wells. */
function frontage(l: Lay, t: TileData): void {
  for (const b of t.buildings) {
    const q = b.rings[0], n = q.length / 2; for (let e = 0; e < n; e++) {
      if (b.edges[e] !== EdgeKind.Front) continue; const x0 = q[e * 2], z0 = q[e * 2 + 1], j = (e + 1) % n, L = hyp(q[j * 2] - x0, q[j * 2 + 1] - z0), h = hash(Math.round(x0 * 4), Math.round(z0 * 4), 7); if (L < 4) continue; const tx = (q[j * 2] - x0) / L, tz = (q[j * 2 + 1] - z0) / L, food = b.shops.some((s) => s.edge === e && /pub|bar|rest|cafe|hotel|take/.test(s.kind)); if (h > (food ? .62 : .34)) continue;
      const s = L * (.22 + .56 * hash(Math.round(x0), Math.round(z0), 8)); for (const o of [1, -1]) { const flap = food && h < .4, d = flap ? .82 : .42, x = x0 + tx * s - tz * o * d, z = z0 + tz * s + tx * o * d, y = l.idx.at(x, z), f = l.idx.at(x - tz * o * .8, z + tx * o * .8); if (y?.mat !== GroundMat.Paving || f?.mat !== GroundMat.Paving) continue; const a = Math.atan2(-tz * o, -tx * o); if (flap) decal(l, 'cover-double', x, y.y, z, a, 1.5, 1.05, true); else decal(l, 'gully', x, y.y, z, a + Math.PI / 2, .36, Math.min(1.5, L * .3), true); break; }
    }
  }
}
