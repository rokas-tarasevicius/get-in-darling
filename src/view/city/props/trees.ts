import type { Geo } from '../kit/geo';
import { Geo as Mesh } from '../kit/geo';
import type { LabItem } from '../kit/lab';
import { K, LAYER, type RGB } from '../kit/mats';
import type { PropLib } from '../kit/prop';
import { Rng } from '../kit/rng';
import { CARD, cellId, cellRect, type LeafCell } from './leaves';

/**
 * Street and square trees, 10 m tall. One skeleton per species and variant, meshed at three levels, so a tree keeps its shape as you drive up to it.
 * Open-grown trees grow by space colonisation from a few hand-set limbs; street planes are pollards: limbs, knuckles, long straight regrowth.
 * Leaves and fine twigs are cards from `leaves.webp` (`leaves.ts` says where), drawn by `core/glsl-tree.ts`, which also decides what is out in which month.
 * The leaves of all three levels are one list: the farther ones take its first cards and make them bigger, so a crown keeps its clouds and its gaps.
 */
type V3 = readonly [number, number, number];
/** Order of `Tree['species']`; the shader gets it in aExt.x. */
export const SPECIES = ['plane', 'lime', 'cherry', 'birch', 'oak', 'conifer', 'generic'] as const;

const nrm = (x: number, y: number, z: number): [number, number, number] => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const mix3 = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// ---- growth -------------------------------------------------------------
interface Habit {
  sp: number; /** Trunk radius at breast height. */ R: number; /** Height of the first limb. */ h0: number; /** Leader reaches this height, 0 for none. */ top: number;
  limbs: number; /** Limb elevation at the trunk, radians. */ el: readonly [number, number]; /** Limb length laid by hand. */ reach: readonly [number, number];
  /** Centre height, horizontal and vertical radius. */ crown: readonly [number, number, number]; /** Foliage clouds and their radius. */ blobs: number; blobR: readonly [number, number];
  /** Growth points. */ n: number; kill: number; /** Pull upwards. */ up: number; /** Random turning: twisty planes and oaks. */ crook: number; /** How far twigs and leaves hang. */ droop: number;
  /** Colour over what the shader paints for the species: foot, limbs, thin wood. */ bark: readonly [RGB, RGB, RGB]; /** Colour of thin twigs. */ wood: RGB;
  /** Cells of a leaf card at the three levels. */ leaf: readonly [LeafCell, LeafCell, LeafCell]; leafSize: number; leaves: number; /** Needles: the season leaves them alone. */ evergreen?: boolean; tint: RGB; twig: 'short' | 'fine'; twigSize: number; twigs: number; lean?: number; pollard?: readonly [heads: number, shoots: number, length: number]; balls?: number;
}
/** Skeleton: nodes in growth order (a parent always comes before its children). */
class Wood {
  x: number[] = []; y: number[] = []; z: number[] = []; dx: number[] = []; dy: number[] = []; dz: number[] = []; par: number[] = []; kids: number[][] = []; r: number[] = []; sw: number[] = []; knuckles: number[] = [];
  add(x: number, y: number, z: number, p: number): number {
    const i = this.x.length; this.x.push(x); this.y.push(y); this.z.push(z); this.par.push(p); this.kids.push([]); this.r.push(0); this.sw.push(1);
    const d = p < 0 ? [0, 1, 0] : nrm(x - this.x[p], y - this.y[p], z - this.z[p]); this.dx.push(d[0]); this.dy.push(d[1]); this.dz.push(d[2]); if (p >= 0) this.kids[p].push(i); return i;
  }
  /** Grow a shoot from node `p`; returns its nodes. `turn` bends it each step, `crook` shakes it. */
  shoot(p: number, d: V3, len: number, step: number, crook: number, up: number, rng: Rng): number[] {
    const n = Math.max(1, Math.round(len / step)), o: number[] = []; let [a, b, c] = d, wx = 0, wy = 0, wz = 0;
    for (let i = 0; i < n; i++) {
      wx = wx * .55 + rng.r(-1, 1) * crook; wy = wy * .55 + rng.r(-1, 1) * crook * .7; wz = wz * .55 + rng.r(-1, 1) * crook; [a, b, c] = nrm(a + wx, b + wy + up, c + wz);
      p = this.add(this.x[p] + a * len / n, this.y[p] + b * len / n, this.z[p] + c * len / n, p); o.push(p);
    }
    return o;
  }
  /** Pipe model: a limb carries the area of what grows from it. Then bent so the trunk gets radius `R`. */
  thicken(R: number, r0: number, ex: number): void {
    const n = this.x.length, a = new Float64Array(n), t = r0 ** ex; for (let i = n - 1; i >= 0; i--) { a[i] += this.kids[i].length ? t * .2 : t; if (this.par[i] >= 0) a[this.par[i]] += a[i]; }
    let bh = 0; while (this.y[bh] < 1.3 && this.kids[bh].length) bh = this.kids[bh][0]; const k = Math.log(R / r0) / Math.log(a[bh] ** (1 / ex) / r0); for (let i = 0; i < n; i++) this.r[i] = r0 * (a[i] ** (1 / ex) / r0) ** k;
  }
}
interface Strand { id: number[]; r: number }
/** A spray of twigs one card wide: the leaves hang on it, so in summer they hide it and in winter it is what you see. */
interface Fan { p: V3; u: V3; n: V3; k: number; sd: number }
/** A cloud of leaves with its own light and dark side. */
interface Lobe { c: V3; r: number }
/** Where a card of leaves sits. */
interface Spot { m: V3; u: V3; n: V3; o: V3; depth: number; k: number; rank: number; sd: number; v: number; flip: boolean }
interface Skel { w: Wood; lobes: Lobe[]; spots?: Spot[]; strands: Strand[]; /** Any first few of them are spread over the whole crown. */ fans: Fan[]; /** Points on thin wood. */ inner: V3[]; c: V3; rad: readonly [number, number] }

function trunk(w: Wood, h: Habit, to: number, rng: Rng): number[] {
  const id = [w.add(0, 0, 0, -1)], a = rng.r(0, 6.28), l = h.lean ?? .03, f = rng.r(.5, .9), p2 = rng.r(0, 6), n = Math.max(4, Math.round(to / .32));
  for (let i = 1; i <= n; i++) { const y = to * i / n, k = y * l + Math.sin(y * f + p2) * .05 * y / to; id.push(w.add(Math.cos(a) * k, y, Math.sin(a) * k + Math.sin(y * 1.1 + p2) * .035 * Math.min(1, y), id[i - 1])); }
  return id;
}

/** Limbs laid by hand, then twigs grow towards clouds of points where the leaves want to be. */
function openGrown(h: Habit, rng: Rng): Wood {
  const w = new Wood(), id = trunk(w, h, h.top || h.h0, rng), [cy, rx, ry] = h.crown, step = .27, at = (y: number): number => id[clamp(Math.round(y / (h.top || h.h0) * (id.length - 1)), 1, id.length - 1)], az0 = rng.r(0, 6.28);
  for (let i = 0; i < h.limbs; i++) {
    const t = i / Math.max(1, h.limbs - 1), y = h.top ? mix(h.h0, h.top * .82, t) : h.h0 - (1 - t) * h.h0 * .2, az = az0 + i * 2.4 + rng.r(-.25, .25), e = mix(h.el[0], h.el[1], t) + rng.r(-.12, .12), L = rng.r(h.reach[0], h.reach[1]) * (h.top ? 1 - .62 * t : 1);
    w.shoot(at(y), [Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e)], L, step, h.crook, h.up * .5, rng);
  }
  // clouds spread over the crown by golden angle
  const ax: number[] = [], ay: number[] = [], az: number[] = [], low = cy - ry;
  for (let b = 0; b < h.blobs; b++) {
    const v = 1 - 2 * (b + .5) / h.blobs, s = Math.sqrt(1 - v * v), t = b * 2.39996 + az0, k = rng.r(.5, .78), bx = Math.cos(t) * s * rx * k, by = cy + v * ry * k, bz = Math.sin(t) * s * rx * k, br = rng.r(h.blobR[0], h.blobR[1]);
    for (let i = 0; i < h.n / h.blobs; i++) { const u = 1 - 2 * rng.f(), q = rng.r(0, 6.28), g = br * Math.cbrt(rng.r(.12, 1)), m = Math.sqrt(1 - u * u) * g, x = bx + Math.cos(q) * m, y = by + u * g, z = bz + Math.sin(q) * m; if (y > low && y < 9.75 && Math.hypot(x / rx, (y - cy) / ry, z / rx) < 1.06) { ax.push(x); ay.push(y); az.push(z); } }
  }
  const n = ax.length, near = new Int32Array(n), nd = new Float64Array(n).fill(1e9), first = at(h.top ? h.h0 : h.h0 * .8);
  const see = (j: number): void => { for (let i = 0; i < n; i++) if (nd[i] > 0) { const d = (ax[i] - w.x[j]) ** 2 + (ay[i] - w.y[j]) ** 2 + (az[i] - w.z[j]) ** 2; if (d < nd[i]) { nd[i] = d < h.kill * h.kill ? 0 : d; near[i] = j; } } };
  for (let j = first; j < w.x.length; j++) see(j);
  for (let it = 0; it < 48; it++) {
    const sx = new Map<number, [number, number, number]>(); let live = 0;
    for (let i = 0; i < n; i++) if (nd[i] > 0) { const j = near[i], l = Math.sqrt(nd[i]), s = sx.get(j) ?? [0, 0, 0]; s[0] += (ax[i] - w.x[j]) / l; s[1] += (ay[i] - w.y[j]) / l; s[2] += (az[i] - w.z[j]) / l; sx.set(j, s); live++; }
    if (!live || w.x.length > 2200) break; const from = w.x.length;
    for (const [j, s] of sx) {
      if (w.kids[j].length > 3) { for (let i = 0; i < n; i++) if (near[i] === j) nd[i] = 0; continue; }
      const v = nrm(s[0], s[1], s[2]), d = nrm(v[0] + w.dx[j] * .75 + rng.r(-1, 1) * h.crook, v[1] + w.dy[j] * .75 + h.up + rng.r(-1, 1) * h.crook, v[2] + w.dz[j] * .75 + rng.r(-1, 1) * h.crook);
      const x = w.x[j] + d[0] * step, y = w.y[j] + d[1] * step, z = w.z[j] + d[2] * step; if (w.kids[j].some((k) => Math.hypot(w.x[k] - x, w.y[k] - y, w.z[k] - z) < step * .45)) { let far = -1, fd = 0; for (let i = 0; i < n; i++) if (near[i] === j && nd[i] > fd) { fd = nd[i]; far = i; } if (far >= 0) nd[far] = 0; continue; }
      w.add(x, y, z, j);
    }
    for (let j = from; j < w.x.length; j++) see(j);
  }
  w.thicken(h.R, .0085, 2.1); return w;
}

/** Street plane: cut back to the same heads every few years. Fat limbs end in fists, and long straight shoots stand on them. */
function pollarded(h: Habit, rng: Rng): Wood {
  const w = new Wood(), id = trunk(w, h, h.h0, rng), [heads, shoots, len] = h.pollard!, az0 = rng.r(0, 6.28), ends: number[] = [];
  for (let i = 0; i < h.limbs; i++) {
    const az = az0 + (i / h.limbs) * 6.28 + rng.r(-.22, .22), lead = i === h.limbs - 1, e = lead ? 1.35 : rng.r(h.el[0], h.el[1]), L = rng.r(h.reach[0], h.reach[1]) * (lead ? .8 : 1), s = id[id.length - 1 - (lead ? 0 : rng.i(0, 2))];
    const a = w.shoot(s, [Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e)], L, .26, h.crook, h.up, rng), k = a[a.length - 1]; w.sw[k] = 1.45; w.knuckles.push(k); if (rng.chance(.5)) { const m = a[a.length >> 1]; w.sw[m] = 1.3; ends.push(m); }
    const f = Math.max(2, Math.round(heads / h.limbs + rng.r(-.4, .4))); for (let q = 0; q < f; q++) { const t = az + (q - (f - 1) / 2) * 1.15 + rng.r(-.25, .25), e2 = rng.r(.45, 1.15), b = w.shoot(k, nrm(w.dx[k] * .55 + Math.cos(t) * Math.cos(e2), w.dy[k] * .4 + Math.sin(e2), w.dz[k] * .55 + Math.sin(t) * Math.cos(e2)), rng.r(.75, 1.5) * h.reach[1] / 2.2, .25, h.crook * 1.15, h.up * 1.4, rng), l = b[b.length - 1]; w.sw[l] = 2.1; w.sw[b[b.length - 2] ?? l] = 1.3; w.knuckles.push(l); ends.push(l, l); }
  }
  for (const k of ends) for (let i = 0; i < shoots / 2; i++) {
    const t = rng.r(0, 6.28), s = rng.r(.15, 1), y = Math.sqrt(Math.max(.05, 1 - s * s)), o = Math.hypot(w.x[k], w.z[k]) || 1, room = clamp((9.9 - w.y[k]) / 3, .45, 1);
    const b = w.shoot(k, nrm(Math.cos(t) * s + w.x[k] / o * .28, y + .12, Math.sin(t) * s + w.z[k] / o * .28), len * rng.r(.55, 1.1) * room, .36, .07, .05, rng); if (b.length > 3 && rng.chance(.5)) w.shoot(b[rng.i(1, b.length - 2)], nrm(Math.cos(t + 1.2) * .7, .8, Math.sin(t + 1.2) * .7), len * rng.r(.25, .45), .36, .05, .02, rng);
  }
  w.thicken(h.R, .0085, 2.0); return w;
}

const nearest = (l: readonly Lobe[], t: V3): number => { let b = 0, bd = 1e9; for (let i = 0; i < l.length; i++) { const d = (l[i].c[0] - t[0]) ** 2 + (l[i].c[1] - t[1]) ** 2 + (l[i].c[2] - t[2]) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
const memo = new Map<string, Skel>();
function skeleton(key: string, h: Habit, seed: number): Skel {
  const hit = memo.get(key); if (hit) return hit;
  const rng = new Rng(seed), w = h.pollard ? pollarded(h, rng) : openGrown(h, rng), strands: Strand[] = [], stack: [number, number][] = [[0, -1]];
  while (stack.length) {
    const [s, p] = stack.pop()!, id = p >= 0 ? [p, s] : [s]; let c = s;
    while (w.kids[c].length) { const k = w.kids[c]; let m = k[0]; for (const q of k) if (w.r[q] * (1 + .25 * (w.dx[q] * w.dx[c] + w.dy[q] * w.dy[c] + w.dz[q] * w.dz[c])) > w.r[m] * (1 + .25 * (w.dx[m] * w.dx[c] + w.dy[m] * w.dy[c] + w.dz[m] * w.dz[c]))) m = q; for (const q of k) if (q !== m) stack.push([q, c]); id.push(m); c = m; }
    strands.push({ id, r: w.r[s] });
  }
  for (let pass = 0; pass < (h.pollard ? 1 : 2); pass++) for (const s of strands) for (let i = 1; i + 1 < s.id.length; i++) { const a = s.id[i - 1], b = s.id[i], c = s.id[i + 1]; if (w.y[b] < .4) continue; w.x[b] = w.x[b] * .5 + (w.x[a] + w.x[c]) * .25; w.y[b] = w.y[b] * .5 + (w.y[a] + w.y[c]) * .25; w.z[b] = w.z[b] * .5 + (w.z[a] + w.z[c]) * .25; }
  for (let i = 1; i < w.x.length; i++) { const p = w.par[i], d = nrm(w.x[i] - w.x[p], w.y[i] - w.y[p], w.z[i] - w.z[p]); w.dx[i] = d[0]; w.dy[i] = d[1]; w.dz[i] = d[2]; }
  // stretch to exactly 10 m with the twigs on top
  let hi = 0; for (const y of w.y) hi = Math.max(hi, y); const f = 9.72 / hi; for (let i = 0; i < w.y.length; i++) w.y[i] *= f;
  strands.sort((a, b) => b.r - a.r);
  const thin: number[] = [], tips: number[] = []; let x = 0, y = 0, z = 0; for (let i = 1; i < w.x.length; i++) if (w.r[i] < .024 && w.y[i] > h.h0 * .8) { thin.push(i); x += w.x[i]; y += w.y[i]; z += w.z[i]; if (!w.kids[i].length) tips.push(i); }
  const m = thin.length || 1; x /= m; y /= m; z /= m; let rx = 0, ry = 0; for (const i of thin) { rx += Math.hypot(w.x[i] - x, w.z[i] - z); ry += Math.abs(w.y[i] - y); }
  const c: V3 = [x, y - .4, z], rad = [rx / m * 1.6, ry / m * 2.1] as const, fans: Fan[] = [], r2 = new Rng(seed * 17 + 3);
  for (let i = 0; i < h.twigs; i++) { // one on every tip, the rest leaving the thin wood sideways
    const end = i < tips.length, n = end ? tips[i] : thin[Math.floor((i + r2.f()) * 7.13 % 1 * thin.length)], p = w.par[n], f = end ? .9 : r2.f(), px = mix(w.x[p], w.x[n], f), py = mix(w.y[p], w.y[n], f), pz = mix(w.z[p], w.z[n], f), o = nrm((px - x) / rad[0], (py - y) / rad[1], (pz - z) / rad[0]);
    let u: V3 = [w.dx[n], w.dy[n], w.dz[n]]; if (!end) { const a = r2.r(0, 6.28), q = nrm(u[1] * Math.sin(a) - u[2] * Math.cos(a), u[2] * .3 - u[0] * Math.sin(a), u[0] * Math.cos(a) - u[1] * .3), t = r2.r(.55, 1.05); u = [u[0] * Math.cos(t) + q[0] * Math.sin(t), u[1] * Math.cos(t) + q[1] * Math.sin(t), u[2] * Math.cos(t) + q[2] * Math.sin(t)]; }
    u = nrm(u[0] + o[0] * .4 + r2.r(-.15, .15), u[1] + o[1] * .3 + .12 - h.droop * r2.r(.3, 1.1), u[2] + o[2] * .4 + r2.r(-.15, .15));
    let q: V3 = [r2.r(-1, 1), r2.r(-1, 1), r2.r(-1, 1)]; const d = q[0] * u[0] + q[1] * u[1] + q[2] * u[2]; q = nrm(q[0] - d * u[0], q[1] - d * u[1], q[2] - d * u[2]); if (q[0] * o[0] + q[1] * o[1] + q[2] * o[2] < 0) q = [-q[0], -q[1], -q[2]];
    const k = r2.r(.78, 1.2), L = h.twigSize * k * .6, out = Math.hypot((px + u[0] * L - x) / rad[0], (py + u[1] * L - y) / rad[1], (pz + u[2] * L - z) / rad[0]) > 1.08;
    fans.push({ p: [px, py, pz], u, n: q, k, sd: out ? r2.i(157, 170) : r2.i(84, 170) }); // out by itself: leaves there must be seen to hang on something, also in summer
  }
  for (let i = 0; i < Math.min(48, fans.length - 1); i++) { // farthest first, for the lower levels
    let b = i, bd = -1; for (let j = i; j < fans.length; j++) { let d = 1e9; for (let k = 0; k < i; k++) d = Math.min(d, (fans[j].p[0] + fans[j].u[0] - fans[k].p[0] - fans[k].u[0]) ** 2 + (fans[j].p[1] + fans[j].u[1] - fans[k].p[1] - fans[k].u[1]) ** 2 + (fans[j].p[2] + fans[j].u[2] - fans[k].p[2] - fans[k].u[2]) ** 2); if (i === 0) d = -(((fans[j].p[1] - y) ** 2)); if (d > bd || (i === 0 && j === i)) { bd = d; b = j; } }
    const t = fans[i]; fans[i] = fans[b]; fans[b] = t;
  }
  for (let i = 48; i < fans.length; i++) { const j = r2.i(i, fans.length - 1), t = fans[i]; fans[i] = fans[j]; fans[j] = t; }
  // clouds: far apart to begin with, then each in the middle of the twigs around it
  const tip = fans.map((f): V3 => [f.p[0] + f.u[0] * h.twigSize * .5, f.p[1] + f.u[1] * h.twigSize * .5, f.p[2] + f.u[2] * h.twigSize * .5]), seeds: V3[] = tip.length ? [tip[0]] : [];
  while (seeds.length && seeds.length < Math.min(15, tip.length)) { let b = 0, bd = -1; tip.forEach((t, i) => { let d = 1e9; for (const q of seeds) d = Math.min(d, (t[0] - q[0]) ** 2 + (t[1] - q[1]) ** 2 + (t[2] - q[2]) ** 2); if (d > bd) { bd = d; b = i; } }); seeds.push(tip[b]); }
  let lobes: Lobe[] = seeds.map((q) => ({ c: q, r: 1 }));
  for (let it = 0; it < 4; it++) { const g = lobes.map(() => [0, 0, 0, 0, 0]); for (const t of tip) { const q = g[nearest(lobes, t)]; q[0] += t[0]; q[1] += t[1]; q[2] += t[2]; q[3]++; } const next = lobes.map((l, i): Lobe => (g[i][3] ? { c: [g[i][0] / g[i][3], g[i][1] / g[i][3], g[i][2] / g[i][3]], r: 1 } : l)); for (const t of tip) { const i = nearest(lobes, t), l = next[i].c; g[i][4] += (t[0] - l[0]) ** 2 + (t[1] - l[1]) ** 2 + (t[2] - l[2]) ** 2; } next.forEach((l, i) => { l.r = Math.max(.7, Math.sqrt(g[i][4] / Math.max(1, g[i][3])) * 1.45); }); lobes = next; }
  const o: Skel = { w, lobes, strands, fans, inner: thin.map((i): V3 => [w.x[i], w.y[i], w.z[i]]), c, rad }; memo.set(key, o); return o;
}

// ---- meshing ------------------------------------------------------------
/** Bark tube through the nodes of a strand. u goes once round, 0 to 1, and v is metres along; the shader gets the girth in aMat.z (2 cm steps) and hides the seam. */
function limb(g: Geo, k: Skel, h: Habit, s: Strand, lod: number, sides: number, stride: number, end: number, seed: number): void {
  const { w } = k, id: number[] = []; for (let i = 0; i < s.id.length; i++) if (i === 0 || i === s.id.length - 1 || i % stride === 0 || (w.sw[s.id[i]] > 1.2 && lod < 2)) id.push(s.id[i]);
  let px = 1, py = 0, pz = 0, L = 0, prev: number[] | undefined; const base = s.id[0] === 0, tint = h.bark, girth = clamp(Math.round(2 * Math.PI * Math.max(.03, w.r[id[Math.min(id.length - 1, 2)]]) * (base ? .8 : 1) / .02), 1, 255);
  for (let i = 0; i < id.length; i++) {
    const n = id[i], a = id[Math.max(0, i - 1)], b = id[Math.min(id.length - 1, i + 1)], t = nrm(w.x[b] - w.x[a], w.y[b] - w.y[a], w.z[b] - w.z[a]);
    if (i === 0 && Math.abs(t[0]) > .9) { px = 0; pz = 1; } const d = px * t[0] + py * t[1] + pz * t[2]; [px, py, pz] = nrm(px - d * t[0], py - d * t[1], pz - d * t[2]);
    const qx = t[1] * pz - t[2] * py, qy = t[2] * px - t[0] * pz, qz = t[0] * py - t[1] * px; if (i) L += Math.hypot(w.x[n] - w.x[a], w.y[n] - w.y[a], w.z[n] - w.z[a]);
    let r = (i === 0 && !base ? Math.min(w.r[id[1]] * 1.35, w.r[n] * .9) : w.r[n]) * w.sw[n]; if (i === id.length - 1 && r > .012) r *= .7; const y = w.y[n], fl = base ? .55 * Math.exp(-y / .22) + .12 * Math.exp(-y / .9) : 0, ao = base ? mix(.45, 1, clamp(y / .5, 0, 1)) : (.9 - .25 * clamp((y - k.c[1] + 1) / 6, 0, 1)) * mix(.55, 1, clamp(r / .09, 0, 1)); /* limbs stand in the shade of their own twigs: against the sky they are darker than the trunk */
    const m = clamp((y - .5) / (h.h0 * 1.6), 0, 1), c = r < .02 ? tint[2] : r < .05 ? mix3(tint[2], tint[1], (r - .02) / .03) : mix3(tint[0], tint[1], m); g.raw(LAYER.bark, 128, girth, 25, c, h.sp);
    const ring: number[] = [];
    for (let q = 0; q <= sides; q++) {
      const th = (q / sides) * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th), nx = px * cs + qx * sn, ny = py * cs + qy * sn, nz = pz * cs + qz * sn;
      const bump = lod === 0 && r > .05 ? Math.sin(th * 3 + y * 2.1 + seed) * .035 + Math.sin(th * 2 - y * 3.7 + seed * 2) * .03 : 0, rr = r * (1 + bump + fl * (1 + .38 * Math.cos(th * 5 + seed)));
      ring.push(g.v(w.x[n] + nx * rr, y + ny * rr - (base && !i ? .12 : 0), w.z[n] + nz * rr, nx, ny + (fl > .1 ? fl * .5 : 0), nz, q / sides, L + seed * .61, ao));
    }
    if (prev) for (let q = 0; q < sides; q++) { g.tri(prev[q], prev[q + 1], ring[q + 1]); g.tri(prev[q], ring[q + 1], ring[q]); } prev = ring; if (w.r[n] < end) break;
  }
}

/** One textured card standing on `p` along `u`, its face towards `n`, shaded with normal `s`. */
function card(g: Geo, uv: readonly [number, number, number, number], p: V3, u: V3, n: V3, wd: number, ht: number, s: V3, ao: number, flip: boolean, state: (sway: number) => void, sway: number, base = .25): void {
  const rx = u[1] * n[2] - u[2] * n[1], ry = u[2] * n[0] - u[0] * n[2], rz = u[0] * n[1] - u[1] * n[0], a = wd / 2, u0 = flip ? uv[2] : uv[0], u1 = flip ? uv[0] : uv[2], tx = p[0] + u[0] * ht, ty = p[1] + u[1] * ht, tz = p[2] + u[2] * ht;
  state(Math.round(sway * base)); const i = g.v(p[0] - rx * a, p[1] - ry * a, p[2] - rz * a, s[0], s[1], s[2], u0, uv[1], ao), j = g.v(p[0] + rx * a, p[1] + ry * a, p[2] + rz * a, s[0], s[1], s[2], u1, uv[1], ao);
  state(Math.round(sway)); const q = g.v(tx + rx * a, ty + ry * a, tz + rz * a, s[0], s[1], s[2], u1, uv[3], ao), t = g.v(tx - rx * a, ty - ry * a, tz - rz * a, s[0], s[1], s[2], u0, uv[3], ao); g.tri(i, j, q); g.tri(i, q, t);
}

/** Direction of the light side at a point of the crown, and how open it lies there: out of the whole crown and out of its own cloud. */
function shade(k: Skel, p: V3): { o: V3; n: V3; depth: number; ao: number } {
  const { c, rad, lobes } = k, a = (p[0] - c[0]) / rad[0], b = (p[1] - c[1]) / rad[1], d = (p[2] - c[2]) / rad[0], depth = Math.hypot(a, b, d), o = nrm(a, b, d); if (!lobes.length) return { o, n: o, depth, ao: clamp(.3 + .7 * depth, 0, 1) };
  const l = lobes[nearest(lobes, p)], x = (p[0] - l.c[0]) / l.r, y = (p[1] - l.c[1]) / l.r, z = (p[2] - l.c[2]) / l.r, q = Math.hypot(x, y, z), n = nrm(o[0] * .5 + x * .8, o[1] * .5 + y * .8 + .08, o[2] * .5 + z * .8);
  return { o, n, depth, ao: clamp(.16 + .84 * clamp(depth, 0, 1.05) ** 1.7, 0, 1) * clamp(.5 + .4 * q + .22 * y, .35, 1) * mix(.78, 1, clamp(b * .5 + .5, 0, 1)) };
}

/** Every card of leaves of the near level, farthest from each other first. */
function spots(k: Skel, h: Habit, seed: number): Spot[] {
  if (k.spots) return k.spots; const { fans } = k, rng = new Rng(seed * 131), T = h.twigSize, tw = fans.length, N = h.leaves, inside = k.inner.length ? Math.round(N * (h.pollard ? .26 : .12)) : 0, per = Math.max(1, (N - inside) / Math.max(1, tw)), all: Spot[] = [];
  for (let i = 0; i < N; i++) {
    const j = i - inside, f = fans[j < 0 ? i % tw : j % tw], L = T * f.k, turn = Math.floor(j / tw), t = Math.min((turn + rng.f()) / per, rng.r(.55, 1)) * .8 + .16, /* never past the tip, or a tuft hangs in the air */ side = (turn + f.sd & 1 ? 1 : -1) * rng.r(.02, .42) * (1.15 - .5 * t) * L, r: V3 = [f.u[1] * f.n[2] - f.u[2] * f.n[1], f.u[2] * f.n[0] - f.u[0] * f.n[2], f.u[0] * f.n[1] - f.u[1] * f.n[0]], q = rng.r(-.12, .12) * L;
    const m: V3 = j < 0 ? ((e) => [e[0] + rng.r(-.3, .3), e[1] + rng.r(-.2, .3), e[2] + rng.r(-.3, .3)] as V3)(rng.pick(k.inner)) : [f.p[0] + f.u[0] * L * t + r[0] * side + f.n[0] * q, f.p[1] + f.u[1] * L * t + r[1] * side + f.n[1] * q, f.p[2] + f.u[2] * L * t + r[2] * side + f.n[2] * q], { o, depth } = shade(k, m), sp = .55;
    const u = nrm(f.u[0] * .7 + r[0] * side / L * 1.2 + o[0] * .3 + rng.r(-1, 1) * sp, f.u[1] * .7 + r[1] * side / L * 1.2 + o[1] * .2 - h.droop * .8 + rng.r(-1, 1) * sp, f.u[2] * .7 + r[2] * side / L * 1.2 + o[2] * .3 + rng.r(-1, 1) * sp);
    let n: V3 = [rng.r(-1, 1) + o[0] * .45, rng.r(-1, 1) + .35, rng.r(-1, 1) + o[2] * .45]; const d = n[0] * u[0] + n[1] * u[1] + n[2] * u[2]; n = nrm(n[0] - d * u[0], n[1] - d * u[1], n[2] - d * u[2]); if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = [-n[0], -n[1], -n[2]];
    all.push({ m, u, n, o, depth, k: rng.r(.8, 1.18), rank: rng.i(4, 255), sd: rng.i(30, 225), v: rng.r(.93, 1.07), flip: rng.chance(.5) });
  }
  const far = new Float64Array(N).fill(1e9), M = Math.min(N, h.evergreen ? 1100 : 520); // how far each one is from those already picked
  for (let i = 0; i < M; i++) { let b = i, bd = -1; for (let j = i; j < N; j++) { const d = i ? far[j] : all[j].depth; if (d > bd) { bd = d; b = j; } } const t = all[i], e = far[i]; all[i] = all[b]; all[b] = t; far[b] = e; const c = all[i].m; for (let j = i + 1; j < N; j++) { const q = all[j].m, d = (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 + (q[2] - c[2]) ** 2; if (d < far[j]) far[j] = d; } }
  return (k.spots = all);
}

function foliage(g: Geo, k: Skel, h: Habit, lod: 0 | 1 | 2, seed: number): void {
  const { fans, c, rad, w } = k, rng = new Rng(seed * 131 + lod * 17), far = lod === 2, T = h.twigSize, wood = h.wood;
  // leaves. The outermost first: they hide the inner ones, which then cost nothing
  const N = h.evergreen ? [h.leaves, h.leaves >> 1, 260][lod] : [h.leaves, Math.round(h.leaves * .4), 90][lod], grow = (h.evergreen ? [1, 1.3, 2.3] : [1, 1.42, 2.4])[lod], cell = h.leaf[lod], uv = cellRect(cell), id = cellId(cell), kind = h.evergreen ? CARD.evergreen : CARD.leaf, list = spots(k, h, seed).slice(0, N).sort((a, b) => b.depth - a.depth);
  for (const s of list) {
    const sz = h.leafSize * grow * s.k, back = h.leafSize * (grow - 1) * .34 * clamp(s.depth, 0, 1), m: V3 = [s.m[0] - s.o[0] * back, Math.min(s.m[1] - s.o[1] * back, 10.15 - sz * .4), s.m[2] - s.o[2] * back], { n: l, ao } = shade(k, lod ? [m[0] + s.o[0] * back * .7, m[1] + s.o[1] * back * .7, m[2] + s.o[2] * back * .7] : m);
    let u = s.u, n = s.n; if (far) { u = nrm(s.u[0] * .5, 1, s.u[2] * .5); const q: V3 = [s.n[0] + s.o[0] * .8, s.n[1] * .3, s.n[2] + s.o[2] * .8], d = q[0] * u[0] + q[1] * u[1] + q[2] * u[2]; n = nrm(q[0] - d * u[0], q[1] - d * u[1], q[2] - d * u[2]); }
    const tint: RGB = [h.tint[0] * s.v * rng.r(.96, 1.04), h.tint[1] * s.v, h.tint[2] * s.v * rng.r(.94, 1.06)];
    card(g, uv, [m[0] - u[0] * sz * .5, m[1] - u[1] * sz * .5, m[2] - u[2] * sz * .5], u, n, sz, sz, nrm(l[0] * .8 + n[0] * .2, l[1] * .8 + n[1] * .2, l[2] * .8 + n[2] * .2), ao, s.flip, (e2) => { g.raw(K.LEAF, s.sd, s.rank, id, tint, h.sp, kind, Math.min(255, e2), 0); }, 90 + 15 * m[1]);
  }
  const wid = (n: LeafCell): number => cellId(n);
  if (far) for (let i = 0; i < 5; i++) { const a = i * .628 + seed, y0 = c[1] - rad[1] * 1.02, ht = (10.1 - y0) * [1, .9, .97, .86, .94][i], p: V3 = [w.x[w.kids[0][0]] + c[0] * .5, y0, c[2] * .5], n: V3 = [Math.cos(a), 0, Math.sin(a)]; card(g, cellRect('crown'), p, [0, 1, 0], n, rad[0] * 2.25, ht, n, .8, i % 2 > 0, (e2) => { g.raw(K.LEAF, 110 + i * 12, 0, wid('crown'), wood, h.sp, CARD.wood, Math.min(255, e2), 0); }, 120, .1); }
  else for (let i = 0; i < fans.length; i++) { // bare wood: a long shoot, and short ones leaving it all round, not only in its plane. The middle level has one short one, bigger, for the three of the first
    const f = fans[i], s = T * f.k, { o } = shade(k, f.p), n = nrm(o[0], .12, o[2]), sw = 40 + 14 * f.p[1], r2 = new Rng(f.sd * 977 + i), put = (cl: LeafCell, p: V3, u: V3, m: V3, wd: number, ht: number): void => card(g, cellRect(cl), p, u, m, wd, ht, n, .85, r2.chance(.5), (e2) => { g.raw(K.LEAF, f.sd, 0, wid(cl), wood, h.sp, CARD.wood, Math.min(255, e2), 0); }, sw, .5);
    put(f.sd & 1 ? 'longA' : 'longB', f.p, f.u, f.n, s * .5, s);
    for (let q = 0, c2 = lod ? 1 : 3; q < c2; q++) {
      const t = lod ? r2.r(.25, .6) : .16 + (q + r2.f()) * .24, a = r2.r(0, 6.28), e = r2.r(.65, 1.15), v: V3 = [f.u[1] * f.n[2] - f.u[2] * f.n[1], f.u[2] * f.n[0] - f.u[0] * f.n[2], f.u[0] * f.n[1] - f.u[1] * f.n[0]], w1 = (x: 0 | 1 | 2): number => f.n[x] * Math.cos(a) + v[x] * Math.sin(a), w2 = (x: 0 | 1 | 2): number => v[x] * Math.cos(a) - f.n[x] * Math.sin(a);
      const u = nrm(f.u[0] * Math.cos(e) + w1(0) * Math.sin(e), f.u[1] * Math.cos(e) + w1(1) * Math.sin(e) + .15, f.u[2] * Math.cos(e) + w1(2) * Math.sin(e)), m0: V3 = [w2(0), w2(1), w2(2)], d = m0[0] * u[0] + m0[1] * u[1] + m0[2] * u[2], sz = s * r2.r(.42, .62) * (lod ? 1.5 : 1), cl: LeafCell = h.twig === 'fine' && r2.chance(.6) ? 'fine' : r2.chance(.5) ? 'shortA' : 'shortB';
      put(cl, [f.p[0] + f.u[0] * s * t, f.p[1] + f.u[1] * s * t, f.p[2] + f.u[2] * s * t], u, nrm(m0[0] - d * u[0], m0[1] - d * u[1], m0[2] - d * u[2]), sz, sz);
    }
  }
  if (h.pollard && !far) w.knuckles.forEach((i, j) => { // brooms of straight regrowth on the heads: alone beyond the first level, where the shoots are not modelled
    const n = 2, len = h.pollard![2] * (lod ? 1.05 : .62); for (let q = 0; q < n; q++) { const a = (q / n) * Math.PI + j, tilt = rng.r(-.25, .25), p: V3 = [w.x[i], w.y[i] - .05, w.z[i]], { o } = shade(k, p), u = nrm(o[0] * .45 + Math.cos(a) * tilt, .9, o[2] * .45 + Math.sin(a) * tilt), d = Math.cos(a) * u[0] + Math.sin(a) * u[2], sd = rng.i(84, 170); card(g, cellRect('whips'), p, u, nrm(Math.cos(a) - d * u[0], -d * u[1], Math.sin(a) - d * u[2]), len * .95, len, nrm(o[0], .12, o[2]), .85, q % 2 > 0, (e2) => { g.raw(K.LEAF, sd, 0, wid('whips'), wood, h.sp, CARD.wood, Math.min(255, e2), 0); }, 40 + 14 * p[1], .05); }
  });
  if (!h.evergreen && !far) for (let i = 0; i < 72; i++) { // what has come down, as far as the crown reaches and thickest near the foot; the shader lays it on the slope of the street
    const a = i * 2.39996 + seed, q = 3.7 * Math.sqrt((i + .3) / 72), t = rng.r(0, 6.28), sz = rng.r(.68, .9), u: V3 = [Math.cos(t), 0, Math.sin(t)], x = Math.cos(a) * q, z = Math.sin(a) * q; card(g, cellRect('carpet'), [x - u[0] * sz * .5, 0, z - u[2] * sz * .5], u, [0, 1, 0], sz, sz, [0, 1, 0], 1, i % 2 > 0, () => { g.raw(K.LEAF, i * 3, Math.round(255 * (1 - .8 * q / 3.7) * rng.r(.7, 1)), wid('carpet'), [1, 1, 1], h.sp, CARD.litter, 0, 0); }, 0);
  }
  if (lod === 0) for (let i = 0; i < 26; i++) { // drips from the outer leaves
    const q = list[i * 7 % list.length].m, y = Math.min(7.5, q[1]), a = rng.r(0, 6.28); card(g, cellRect('crown'), [q[0], y, q[2]], [0, 1, 0], [Math.cos(a), 0, Math.sin(a)], .009, .075, [0, 1, 0], 1, false, () => { g.raw(K.LEAF, rng.i(0, 255), Math.round(y / .03), wid('crown'), [1, 1, 1], h.sp, CARD.drip, 0, 0); }, 0);
  }
  if (h.balls && lod === 0) for (let i = 0; i < h.balls; i++) { // seed balls hang straight down all winter
    const f = fans[(i * 3) % fans.length], t = T * f.k * rng.r(.02, .22), m: V3 = [f.p[0] + f.u[0] * t, f.p[1] + f.u[1] * t, f.p[2] + f.u[2] * t], b = cellRect('balls'), u0 = b[0] + rng.i(0, 3) / 32, a = rng.r(0, 6.28), sd = rng.i(0, 255), s = rng.r(.12, .17);
    card(g, [u0, b[3], u0 + 1 / 32, b[1]], m, [0, -1, 0], [Math.cos(a), 0, Math.sin(a)], s / 4, s, shade(k, m).n, .9, false, (e2) => { g.raw(K.LEAF, sd, 0, wid('balls'), [1, 1, 1], h.sp, CARD.ball, Math.min(255, e2), 0); }, 200, .5);
  }
}

function tree(g: Geo, key: string, h: Habit, lod: 0 | 1 | 2, seed: number): void {
  const k = skeleton(key, h, seed), { w } = k;
  k.strands.forEach((s, i) => {
    const r = s.r, main = i === 0;
    if (lod === 0) { if (r < .0075 && s.id.length < 4) return; limb(g, k, h, s, 0, main ? 13 : r > .06 ? 8 : r > .03 ? 5 : r > .016 && !h.pollard ? 4 : 3, r > .06 ? 1 : r > .02 ? 2 : 3, 0, i * 1.7 + seed); }
    else if (lod === 1) { if (r < .013) return; limb(g, k, h, s, 1, main ? 8 : r > .07 ? 5 : 3, r > .07 ? 3 : 5, .008, i * 1.7 + seed); }
    else if (i < 4 && r > .05) limb(g, k, h, s, 2, main ? 4 : 3, main ? 6 : 9, .045, i + seed);
  });
  if (lod === 0) for (const n of w.knuckles) { // fists: a few lumps of old wood
    const rng = new Rng(n * 7 + seed), r = w.r[n] * w.sw[n]; g.raw(LAYER.bark, 128, 50, 25, mix3(h.bark[0], h.bark[1], .3), h.sp); g.ao = .75;
    for (let i = 0; i < 2; i++) { const a = rng.r(0, 6.28), q = r * rng.r(.6, .85); g.sphere(w.x[n] + Math.cos(a) * r * .5, w.y[n] + rng.r(-.2, .5) * r, w.z[n] + Math.sin(a) * r * .5, q, 6, rng.r(.8, 1.1)); } g.ao = 1;
  }
  foliage(g, k, h, lod, seed);
}

// ---- species ------------------------------------------------------------
const PLANE: Habit = {
  sp: 0, R: .2, h0: 3.1, top: 0, limbs: 5, el: [.45, 1.1], reach: [1.6, 2.6], crown: [6.3, 3.9, 3.6], blobs: 13, blobR: [1.1, 1.7], n: 620, kill: .46, up: .1, crook: .3, droop: .32,
  bark: [[1, 1, 1], [1.15, 1.14, 1.1], [.72, .68, .62]], wood: [.5, .46, .43], leaf: ['planeA', 'planeB', 'clump'], leafSize: .82, leaves: 1080, tint: [1, 1, 1], twig: 'short', twigSize: 1.15, twigs: 420, balls: 170,
};
const STREET: Habit = { ...PLANE, h0: 3.5, limbs: 5, el: [.5, .95], reach: [1.3, 2.1], up: .045, crook: .24, pollard: [13, 10, 2.3], twigs: 300, twigSize: 1.0 };
const HABITS: Record<string, readonly Habit[]> = {
  plane: [STREET, PLANE, { ...STREET, h0: 3.2, limbs: 4, el: [.35, .8], pollard: [11, 13, 1.9], lean: .05 }, { ...PLANE, h0: 3.8, R: .23, limbs: 6, crown: [6.6, 3.6, 3.3], lean: .045, crook: .34 }],
  lime: [0, 1].map((i): Habit => ({ sp: 1, R: .17, h0: 2.1 + i * .5, top: 8.8, limbs: 11, el: [.55, 1.0], reach: [1.4, 2.0], crown: [5.9 + i * .2, 2.9 - i * .3, 4.1 - i * .2], blobs: 15, blobR: [1.0, 1.5], n: 640, kill: .44, up: .12, crook: .1, droop: .3, bark: [[.85, .83, .8], [.95, .92, .88], [.8, .66, .6]], wood: [.8, .66, .6], leaf: ['limeA', 'limeB', 'clumpB'], leafSize: .78, leaves: 1100, tint: [1.02, 1.03, .96], twig: 'fine', twigSize: 1.15, twigs: 330 })),
  cherry: [0, 1].map((i): Habit => ({ sp: 2, R: .19, h0: 2.3, top: 0, limbs: 7, el: [.55, 1.05], reach: [2.0, 3.0], crown: [6.2, 4.3 - i * .8, 3.5], blobs: 13, blobR: [1.1, 1.6], n: 560, kill: .5, up: .06 + i * .06, crook: .11, droop: .1, bark: [[1, 1, 1], [1.05, 1.02, 1], [.9, .8, .75]], wood: [.5, .36, .33], leaf: ['cherry', 'cherry', 'cherry'], leafSize: .8, leaves: 900, tint: [1.02, .99, .97], twig: 'short', twigSize: 1.0, twigs: 380 })),
  birch: [0, 1].map((i): Habit => ({ sp: 3, R: .105, h0: 2.4 + i * .5, top: 9.3, limbs: 12, el: [.75, 1.1], reach: [1.2, 1.7], crown: [6.2, 2.2 - i * .2, 3.7], blobs: 14, blobR: [.8, 1.15], n: 520, kill: .42, up: -.02, crook: .1, droop: .85, bark: [[1, 1, 1], [1, 1, 1], [.28, .2, .18]], wood: [.42, .3, .28], leaf: ['birch', 'limeA', 'clumpB'], leafSize: .72, leaves: 950, tint: [1.03, 1.02, .95], twig: 'fine', twigSize: 1.2, twigs: 330, lean: .02 })),
  oak: [0, 1].map((i): Habit => ({ sp: 4, R: .25, h0: 2.5 + i * .3, top: 0, limbs: 6, el: [.2, 1.1], reach: [1.9, 2.9], crown: [5.9, 4.5 - i * .4, 3.8], blobs: 15, blobR: [1.15, 1.7], n: 640, kill: .47, up: .05, crook: .27, droop: .05, bark: [[.85, .78, .7], [.9, .84, .78], [.8, .68, .6]], wood: [.5, .4, .36], leaf: ['oak', 'planeB', 'clump'], leafSize: .78, leaves: 1100, tint: [.98, .98, .96], twig: 'short', twigSize: 1.1, twigs: 420 })),
  generic: [
    { ...PLANE, sp: 6, R: .16, h0: 2.4, limbs: 6, crown: [6.1, 3.3, 3.8], crook: .13, droop: .15, bark: [[.9, .86, .8], [1.02, .96, .92], [.8, .68, .62]], wood: [.8, .68, .6], leaf: ['limeS', 'limeA', 'clumpB'], leafSize: .72, tint: [.98, 1, .97], twig: 'fine', balls: 0 },
    { ...PLANE, sp: 6, R: .14, h0: 2.1, top: 8.4, limbs: 10, el: [.6, 1.1], reach: [1.2, 1.7], crown: [5.9, 2.5, 4], blobR: [.9, 1.3], crook: .1, up: .14, droop: .05, bark: [[.85, .79, .74], [.95, .87, .8], [.78, .66, .6]], wood: [.76, .64, .56], leaf: ['limeS', 'limeA', 'clumpB'], leafSize: .78, tint: [.97, 1, .95], twig: 'fine', balls: 0 },
    { ...PLANE, sp: 6, R: .17, h0: 2.8, limbs: 5, el: [.6, 1.15], crown: [6.4, 3.6, 3.4], crook: .15, droop: .22, bark: [[.95, .92, .88], [1.08, 1.03, .98], [.85, .75, .68]], wood: [.6, .5, .45], leaf: ['limeS', 'limeA', 'clumpB'], leafSize: .76, tint: [1, 1, .97], twig: 'short', balls: 0 },
  ],
};

/** Evergreens of squares and gardens: a pine with bottle brushes on crooked limbs, and the close dark cone of a yew or cypress. */
const PINE: Habit = { ...PLANE, sp: 5, R: .15, h0: 4, top: 0, limbs: 7, el: [.1, .95], reach: [1.3, 2.3], crown: [7, 2.9, 2.5], blobs: 11, blobR: [.75, 1.15], n: 420, up: .02, crook: .22, droop: -.15, bark: [[1.02, .74, .6], [1.5, .84, .5], [.9, .62, .48]], wood: [.45, .33, .27], leaf: ['pine', 'pine', 'pine'], leafSize: .56, leaves: 1500, evergreen: true, tint: [1, 1, 1], twig: 'fine', twigs: 170, balls: 0, lean: .06 };
HABITS.conifer = [PINE, { ...PINE, R: .16, h0: .9, top: 9.4, limbs: 17, el: [.45, 1.1], reach: [1, 1.7], crown: [4.9, 2.2, 4.5], blobs: 20, blobR: [.65, 1.05], n: 560, up: .06, crook: .1, droop: .35, bark: [[.95, .7, .58], [1, .72, .58], [.8, .58, .46]], leaf: ['needles', 'needles', 'needles'], leafSize: .5, leaves: 2200, lean: .015 }];

/** Soil under a cast-iron grille of two halves, with this week's leaves on it. The paving stays level, so all of it is a skin a few centimetres high. */
function pit(g: Geo, lod: 0 | 1 | 2): void {
  const H = .6, top = .022, rng = new Rng(77); g.mat('soil'); g.ao = .28; g.flat(-H, -H, H, H, .004); g.ao = .95; g.lathe([[.27, .007], [0, .009]], lod ? 10 : 20); g.ao = 1; if (lod === 2) { g.mat('iron-black'); g.ao = .8; for (let i = 0; i < 4; i++) { g.push().rotY(i * Math.PI / 2); g.flat(-H, .3, H, H, top); g.pop(); } g.ao = 1; return; }
  const hole = .27, slats = lod ? 7 : 15;
  for (let q = 0; q < 4; q++) { // four mitred quarters of slats running outwards
    g.push().rotY(q * Math.PI / 2); g.mat('iron-black', { dirt: .55 }); g.box(-H, 0, H - .035, H, top + .004, H, 16 | 4 | 32); const w = (2 * (H - .035)) / slats;
    for (let i = 0; i < slats; i++) { const x = -(H - .035) + (i + .5) * w, b = w * (lod ? .4 : .31), z0 = Math.max(Math.abs(x) + .012, Math.sqrt(Math.max(0, hole * hole - x * x))), z1 = H - .035; if (z1 - z0 > .02) g.box(x - b, .004, z0, x + b, top, z1, lod ? 4 : 1 | 2 | 4 | 32); }
    g.mat('iron-black', { dirt: .55 }); g.push().rotY(Math.PI / 4); g.box(-.014, .004, hole, .014, top + .001, .81, 1 | 2 | 4); g.pop(); g.pop();
  }
  g.lathe([[hole + .03, .004], [hole + .028, top], [hole, top + .002], [hole - .004, .006]], lod ? 12 : 28, 0, 0, false);
  for (let i = 0; i < (lod ? 5 : 13); i++) { // this week's wet leaves: real little shapes, because only the tree material knows leaf cards
    const a = rng.r(0, 6.28), r = .2 + .62 * Math.sqrt(rng.f()), x = Math.cos(a) * r, z = Math.sin(a) * r, on = Math.max(Math.abs(x), Math.abs(z)) < H;
    fallen(g, x, (on ? top + .005 : .008) + i * .0005, z, rng.r(.1, .17), rng.pick(DEAD), lod, rng);
  }
}
/** Half outline of a plane leaf, stalk to tip. */
const PLANE_LEAF: readonly (readonly [number, number])[] = [[.03, 0], [.17, -.07], [.45, -.02], [.42, .07], [.55, .13], [.665, .32], [.6, .385], [.7, .6], [.47, .605], [.285, .515], [.385, .665], [.275, .815], [0, 1.02]];
const DEAD: readonly RGB[] = [[.2, .095, .03], [.27, .15, .035], [.36, .22, .05], [.13, .06, .025], [.09, .045, .02]];
function fallen(g: Geo, x: number, y: number, z: number, s: number, c: RGB, lod: number, rng: Rng): void {
  const half = lod ? PLANE_LEAF.filter((_, i) => i % 3 === 1 || i === 7 || i === 12) : PLANE_LEAF, out = [...half, ...half.slice(0, -1).reverse().map(([a, b]) => [-a, b] as const)], up = rng.r(.05, .28), fold = rng.r(-.1, .25), n: number[] = [];
  g.push().move(x, y, z).rotY(rng.r(0, 6.28)).rotX(rng.r(-.1, .1)); g.layer('plain', { tint: [c[0] * 1.5, c[1] * 1.5, c[2] * 1.4], rough: .45, dirt: .1 }); const m = g.v(0, 0, 0, 0, 1, 0, 0, 0); g.layer('plain', { tint: c, rough: .4, dirt: .25 });
  for (const [a, b] of out) { const d = b - .42, h = up * (a * a + d * d) + fold * Math.abs(a) * .5 + rng.r(-.01, .02); n.push(g.v(a * s, Math.max(0, h) * s, -d * s, -a * up * 1.6, 1, d * up * 1.6, a, b)); }
  for (let i = 0; i < n.length; i++) g.tri(m, n[i], n[(i + 1) % n.length]); g.pop();
}

const FAR = [25, 84, 700] as const;
const kind = (sp: string, seed: number): PropLib[string] => ({ variants: HABITS[sp].length, far: FAR, build: (g, lod, v) => { tree(g, `${sp}${v}`, HABITS[sp][v], lod, seed + v * 13); } });
export const PROPS: PropLib = {
  'tree-plane': kind('plane', 101), 'tree-lime': kind('lime', 211), 'tree-cherry': kind('cherry', 307), 'tree-birch': kind('birch', 401), 'tree-oak': kind('oak', 503),
  'tree-conifer': kind('conifer', 601), 'tree-generic': kind('generic', 701),
  'tree-pit': { variants: 1, far: [10, 30, 90], build: pit, noShadow: true },
};

/** Lab only: `<kind>@<leaf amount in percent>`, e.g. `tree-plane@0`. The lab has no seasons: it shows the shade of the leaves without their colour. */
const partly = (key: string, amount: number): LabItem => (g, lod, v) => {
  const d = PROPS[key], m = new Mesh(); d.build(m, lod, v % d.variants); const keep: number[] = [];
  for (let i = 0; i < m.ni; i += 3) { const a = m.idx[i] * 4; if (m.mt[a] !== K.LEAF || m.ext[a + 1] !== CARD.leaf || m.mt[a + 2] <= amount * 2.55) keep.push(m.idx[i], m.idx[i + 1], m.idx[i + 2]); }
  m.idx.set(keep); m.ni = keep.length; g.add(m);
};
export const LAB: Record<string, LabItem> = Object.fromEntries(Object.keys(PROPS).filter((k) => k !== 'tree-pit').flatMap((k) => [0, 45, 100].map((a) => [`${k}@${a}`, partly(k, a)] as const)));
