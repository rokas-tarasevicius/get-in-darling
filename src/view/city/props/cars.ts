import { Geo } from '../kit/geo';
import type { RGB } from '../kit/mats';
import { pr } from '../kit/print';
import type { PropLib } from '../kit/prop';

/**
 * Parked cars and vans. Every body is two smooth surfaces over the same columns: `low` (sill to waist, all the way round) and `up` (waist over the glass and roof
 * to the centre line). A `Spec` gives the lines a designer would draw: underside, waist, centre line, section, nose and tail. Positions along the car are metres
 * from the front bumper; the model itself faces +z. Glass, arches and trim are cut along the columns, so all levels of detail share one silhouette.
 */
type P = readonly [x: number, y: number, corner?: 1];
type V3 = [number, number, number];
type Fn = (x: number) => number;
type Surf = (u: number, v: number) => V3;
type Lod = 0 | 1 | 2;
const HP = Math.PI / 2;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const range = (a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));

/** Smooth curve through points in ascending x that never overshoots. A third value of 1 makes a corner. */
function curve(p: readonly P[]): Fn {
  const n = p.length, h: number[] = [], d: number[] = [], l: number[] = [], r: number[] = [];
  for (let i = 0; i + 1 < n; i++) { h.push(p[i + 1][0] - p[i][0]); d.push((p[i + 1][1] - p[i][1]) / h[i]); }
  for (let i = 0; i < n; i++) {
    const a = d[Math.max(0, i - 1)], b = d[Math.min(n - 2, i)];
    if (p[i][2]) { l.push(a); r.push(b); continue; }
    let m = i === 0 ? b : a;
    if (i > 0 && i < n - 1) { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m = a * b > 0 ? (w1 + w2) / (w1 / a + w2 / b) : 0; }
    l.push(m); r.push(m);
  }
  return (x) => {
    if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (x > p[i + 1][0]) i++;
    const t = (x - p[i][0]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h[i] * r[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h[i] * l[i + 1];
  };
}

/** A lamp or opening on the nose or tail: from half-width fraction `x0` out to `s1` metres along the side, lower and upper edge by [0-1 along it, 0-1 up the body]. */
interface Patch { x0: number; s1: number; lo: P[]; hi: P[] }
type Wheel = 'five' | 'twin' | 'multi' | 'steel' | 'aero' | 'turbine';
interface Spec {
  /** Length, width without mirrors, wheelbase, front overhang, tyre radius and width, arch radius and flare. */
  L: number; W: number; wb: number; fo: number; R: number; tw: number; arch: number; flare?: number;
  /** Lines along the car, [metres from the front, height]: underside, waist, centre line over the top. */ lo: P[]; belt: P[]; top: P[];
  /** Windscreen foot and header, rear screen header and foot. */ cowl: number; head: number; rh: number; rb: number;
  /** Lower body section [0-1 up, 0-1 half width]; setback of nose and tail in metres. */ sec?: P[]; nose?: P[]; tail?: P[];
  /** Lean of the side glass (tangent) and the corners in plan: exponent and depth, front and rear. */ tum: number; nf?: number; df?: number; nr?: number; dr?: number; bowF?: number; bowR?: number; rad?: number;
  /** Side glass ends here at the waist, and moves forward this much per metre of height; pillars [from, to]. */ gl: readonly [number, number]; pil: (readonly [number, number])[];
  /** Shut lines: front edge, B line, rear edge of the back door. */ doors: number[];
  headlamp: Patch; tail2: Patch; grille?: { x: number; lo: number; hi: number; slats: number; chrome?: boolean }; intake?: { x: number; lo: number; hi: number };
  plate: readonly [front: number, rear: number]; wheel: Wheel; clad: number; /** Top of the side windows, where the roof goes higher. */ gt?: number; box?: boolean; black?: boolean; bumper?: boolean; rails?: boolean; van?: boolean; cut?: number; ev?: boolean; round?: boolean;
}

const SEC: P[] = [[0, .885], [.05, .925], [.13, .952], [.28, .96], [.5, .972], [.7, .997], [.745, 1], [.8, .986], [.93, .952], [1, .905]];
const SEC_BOX: P[] = [[0, .9], [.07, .945], [.25, .98], [.5, 1], [.72, .997], [.9, .975], [1, .94]];
const SEC_VAN: P[] = [[0, .925], [.06, .96], [.2, .985], [.5, 1], [.8, .998], [1, .985]];
const NOSE: P[] = [[0, .1], [.08, .035], [.2, .002], [.34, 0], [.5, .008], [.7, .026], [.86, .055], [.95, .09], [1, .135]];
const TAIL: P[] = [[0, .08], [.12, .015], [.28, 0], [.42, .004], [.5, .03], [.7, .05], [.9, .08], [1, .115]];

class Body {
  readonly hw: number; readonly ax: readonly [number, number]; readonly df: number; readonly dr: number;
  readonly lo: Fn; readonly belt: Fn; private top: Fn; private sec: Fn; private nose: Fn; private tail: Fn; private bow: Fn; private crown: Fn; private pow: Fn; private rad: Fn; private nf: number; private nr: number;
  constructor(readonly c: Spec) {
    const { L, cowl, head, rh, rb } = c, bf = c.bowF ?? .11, br = c.bowR ?? .05, r = c.rad ?? .065;
    this.hw = c.W / 2; this.ax = [c.fo, c.fo + c.wb]; this.df = c.df ?? .68; this.dr = c.dr ?? .3; this.nf = c.nf ?? 3.5; this.nr = c.nr ?? 3.4;
    this.lo = curve(c.lo); this.belt = curve(c.belt); this.top = curve(c.top); this.sec = curve(c.sec ?? SEC); this.nose = curve(c.nose ?? NOSE); this.tail = curve(c.tail ?? TAIL);
    this.bow = curve([[0, 0], [cowl * .5, 0], [cowl + bf, bf], [head + bf, bf * .8], [head + bf + .6, 0], [Math.max(head + bf + .7, rh - .5), 0], [rh, -br], [L, 0]]);
    this.crown = curve([[0, .3], [cowl, .3], [cowl + .3, .05], [head, .045], [rh, .045], [rb - .02, .03], [L, .3]]);
    this.pow = curve([[0, 4], [cowl, 4], [cowl + .25, 2.3], [L, 2.3]]);
    this.rad = curve([[0, .01], [cowl, .02], [lerp(cowl, head, .7), .032], [head + .12, r], [rh - .1, r], [rh + .05, r * .7], [L, r * .6]]);
  }
  /** Column at a distance from the front, or at a half-width fraction on the nose or the tail. */
  uS(s: number): number {
    const { c, df, dr } = this;
    if (s < df) return Math.acos(clamp((df - s) / df, 0, 1) ** (this.nf / 2)) / HP; if (s > c.L - dr) return 3 - Math.acos(clamp((s - c.L + dr) / dr, 0, 1) ** (this.nr / 2)) / HP;
    return 1 + (s - df) / (c.L - dr - df);
  }
  uX(f: number): number { return Math.asin(f ** (this.nf / 2)) / HP; }
  uR(f: number): number { return 3 - Math.asin(f ** (this.nr / 2)) / HP; }
  /** Column whose centre line point is `s` metres from the front (screens bow). */
  uC(s: number): number { let a = 0, b = this.c.L; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (m - this.bow(m) < s) a = m; else b = m; } return this.uTop(a); }
  /** Column whose waist point is `s` metres from the front. */
  uTop(s: number): number { let a = 0, b = 3; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (this.c.L / 2 - this.low(m, 1)[2] < s) a = m; else b = m; } return a; }
  low: Surf = (u, v) => {
    const { c, df, dr, hw } = this; let s: number, sr: number, k = 1;
    if (u < 1) { const a = u * HP, q = Math.max(0, Math.cos(a)) ** (2 / this.nf); k = Math.sin(a) ** (2 / this.nf); sr = df - df * q; s = sr + this.nose(v) * q ** 2.6; }
    else if (u > 2) { const a = (3 - u) * HP, q = Math.max(0, Math.cos(a)) ** (2 / this.nr); k = Math.max(0, Math.sin(a)) ** (2 / this.nr); sr = c.L - dr + dr * q; s = sr - this.tail(v) * q ** 2; }
    else sr = s = lerp(df, c.L - dr, u - 1);
    const y0 = this.lo(sr), y = y0 + (this.belt(sr) - y0) * v, m = (s - c.L * .5) / (c.L * .5);
    const hn = v > .78 && !c.van ? smooth(c.gl[0] - .25, c.gl[0] + .3, s) * smooth(.78, 1, v) * .045 : 0; let x = hw * (this.sec(v) + hn) * k * (1 - .03 * m * m);
    if (c.flare) for (const a of this.ax) { const r = Math.hypot(s - a, Math.max(0, y - c.R)) - c.arch; if (r < .15) x += c.flare * (1 - smooth(0, .15, Math.max(0, r))) * k * (1 - smooth(.75, 1, v)); }
    return [x, y, c.L / 2 - s];
  };
  /** Section above the waist at a column: foot, height of the side, rounding, crown. */
  section(u: number): { xb: number; yb: number; sb: number; bow: number; yc: number; cr: number; pw: number; tum: number; h: number; xs: number; r: number; ar: number } {
    const { c } = this, b = this.low(u, 1), xb = Math.max(1e-5, b[0]), yb = b[1], sb = c.L / 2 - b[2], bow = this.bow(sb), yc = Math.max(this.top(sb - bow), yb + 4e-4), cr = Math.min(this.crown(sb), yc - yb), pw = this.pow(sb), tum = c.tum * Math.min(1, xb / (this.hw * .85));
    let h = yc - cr - yb, xs = xb; for (let i = 0; i < 5; i++) { xs = Math.max(xb * .2, xb - h * tum); h = Math.max(0, yc - cr * (xs / xb) ** pw - yb); }
    const r = Math.min(this.rad(sb), h * .9); return { xb, yb, sb, bow, yc, cr, pw, tum, h, xs, r, ar: Math.min(r * 1.35, xs * .5) };
  }
  /** 0 to 1 up the side glass, 1 to 2 round the pillar or roof edge, 2 to 3 across to the centre line. */
  up: Surf = (u, q) => {
    const { xb, yb, sb, bow, yc, cr, pw, tum, h, xs, r, ar } = this.section(u), top = (x: number): number => yc - cr * (x / xb) ** pw; let x: number, y: number;
    if (q <= 1) { const k = (h - r) * q; x = xb - k * tum + .02 * Math.sin(Math.PI * clamp(k / (h || 1), 0, 1)) * Math.min(1, h / .35); y = yb + k; }
    else if (q < 2) { const t = q - 1, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), e = t * t, x2 = xs - ar, bul = .02 * Math.sin(Math.PI * clamp((h - r) / (h || 1), 0, 1)) * Math.min(1, h / .35) * (1 - t); x = a * (xb - (h - r) * tum) + b * xs + e * x2 + bul; y = a * (yb + h - r) + b * (yb + h) + e * top(x2); }
    else { x = (xs - ar) * (3 - q); y = top(x); }
    return [x, y, this.c.L / 2 - sb + bow * (1 - (x / xb) ** 2)];
  };
  /** Where a point given in the side view sits on the lower body, or on the glass. */
  side(s: number, y: number): [number, number] { const u = this.uS(s), a = this.lo(s), b = this.belt(s); return [u, clamp((y - a) / (b - a), 0, 1)]; }
  glassQ(u: number, y: number): number { const t = this.section(u); return t.h - t.r > .01 ? clamp((y - t.yb) / (t.h - t.r), 0, 1) : 0; }
  /** 0-1 height where the body starts at a column: the sill, or the edge of a wheel arch. */
  foot(u: number, grow = 0): number {
    const { c } = this; let v = .5;
    for (let i = 0; i < 6; i++) { const p = this.low(u, v), s = c.L / 2 - p[2], a = this.low(u, 0)[1], b = this.low(u, 1)[1]; let t = 0; for (const x of this.ax) { const d = Math.abs(s - x), r = c.arch + grow; if (d < r) t = clamp((c.R + Math.sqrt(r * r - d * d) - a) / (b - a), 0, 1); } if (t === 0) return 0; v = t; }
    return v;
  }
}

// ---- mesh helpers -----------------------------------------------------------
/** Point and outward normal; differences stay inside the given bounds, so sheets meet in clean creases. */
function at(S: Surf, u: number, v: number, u0 = 0, u1 = 3, v0 = 0, v1 = 3, deep = 0): { p: V3; n: V3 } {
  const e = 1e-3, p = S(u, v), a = S(Math.max(u0, u - e), v), b = S(Math.min(u1, u + e), v), c = S(u, Math.max(v0, v - e)), d = S(u, Math.min(v1, v + e));
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], i = d[0] - c[0], j = d[1] - c[1], k = d[2] - c[2], n: V3 = [y * k - z * j, z * i - x * k, x * j - y * i], l = Math.hypot(...n);
  if (l < 1e-10 && deep < 4) return { p, n: at(S, lerp(u, (u0 + u1) / 2, .04), lerp(v, (v0 + v1) / 2, .04), u0, u1, v0, v1, deep + 1).n };
  if (p[0] < 1e-3) n[0] = 0; const m = Math.hypot(...n) || 1; return { p, n: [n[0] / m, n[1] / m, n[2] / m] };
}
/** Triangle wound to agree with its vertex normals; slivers are dropped. */
function tri(g: Geo, a: number, b: number, c: number): void {
  const p = g.pos, n = g.nrm, ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], wx = p[c * 3] - p[a * 3], wy = p[c * 3 + 1] - p[a * 3 + 1], wz = p[c * 3 + 2] - p[a * 3 + 2];
  const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; if (x * x + y * y + z * z < 1e-13) return;
  const d = x * (n[a * 4] + n[b * 4] + n[c * 4]) + y * (n[a * 4 + 1] + n[b * 4 + 1] + n[c * 4 + 1]) + z * (n[a * 4 + 2] + n[b * 4 + 2] + n[c * 4 + 2]); if (d >= 0) g.tri(a, b, c); else g.tri(a, c, b);
}
const quad = (g: Geo, a: number, b: number, c: number, d: number): void => { tri(g, a, b, c); tri(g, a, c, d); };
const shade = (y: number): number => lerp(.4, 1, smooth(.12, .7, y));
interface SheetOpt { off?: number; ao?: (p: V3) => number; tone?: (p: V3, u: number, v: number) => void; tilt?: (n: V3, u: number, v: number) => V3 }
function sheet(g: Geo, S: Surf, us: readonly number[], vs: (u: number) => readonly number[], o: SheetOpt = {}): void {
  let last: number[] = []; const u0 = us[0], u1 = us[us.length - 1], off = o.off ?? 0;
  us.forEach((u, i) => {
    const r = vs(u), ids = r.map((v) => { const { p, n: m } = at(S, u, v, u0, u1, r[0], Math.max(r[0] + 1e-3, r[r.length - 1])); o.tone?.(p, u, v); const n = o.tilt ? o.tilt(m, u, v) : m; return g.v(p[0] + m[0] * off, p[1] + m[1] * off, p[2] + m[2] * off, n[0], n[1], n[2], p[2], p[1], o.ao ? o.ao(p) : shade(p[1])); });
    if (i) for (let j = 0; j + 1 < ids.length; j++) quad(g, last[j], ids[j], ids[j + 1], last[j + 1]);
    last = ids;
  });
}
/** Thin ribbon on a surface: shut lines, trims, light guides. */
function line(g: Geo, S: Surf, path: readonly (readonly [number, number])[], w = .007, off = .0015): void {
  const pts = path.map(([u, v]) => at(S, u, v)); let a = -1, b = -1;
  pts.forEach(({ p, n }, i) => {
    const q = pts[Math.min(pts.length - 1, i + 1)].p, o = pts[Math.max(0, i - 1)].p, t = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], s = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], l = w / 2 / (Math.hypot(s[0], s[1], s[2]) || 1);
    const c = g.v(p[0] + s[0] * l + n[0] * off, p[1] + s[1] * l + n[1] * off, p[2] + s[2] * l + n[2] * off, n[0], n[1], n[2], 0, 0, 1), d = g.v(p[0] - s[0] * l + n[0] * off, p[1] - s[1] * l + n[1] * off, p[2] - s[2] * l + n[2] * off, n[0], n[1], n[2], 0, 0, 1);
    if (i) quad(g, a, c, d, b); a = c; b = d;
  });
}
/** Surface coordinates of a point `a` along and `b` up from (u, v), measured in metres on the tangent plane. */
function walk(S: Surf, u: number, v: number, a: number, b: number): [number, number] {
  const c = at(S, u, v), e = 1e-3, q = S(u + e, v), l = Math.hypot(q[0] - c.p[0], q[1] - c.p[1], q[2] - c.p[2]) || 1, T = [(q[0] - c.p[0]) / l, (q[1] - c.p[1]) / l, (q[2] - c.p[2]) / l], N = c.n, B = [N[1] * T[2] - N[2] * T[1], N[2] * T[0] - N[0] * T[2], N[0] * T[1] - N[1] * T[0]];
  const f = (p: V3): [number, number] => { const x = p[0] - c.p[0], y = p[1] - c.p[1], z = p[2] - c.p[2]; return [x * T[0] + y * T[1] + z * T[2], x * B[0] + y * B[1] + z * B[2]]; }; let x = u, y = v;
  for (let i = 0; i < 5; i++) { const o = f(S(x, y)), g = f(S(x + e, y)), h = f(S(x, y + e)), m = (g[0] - o[0]) / e, n = (h[0] - o[0]) / e, j = (g[1] - o[1]) / e, k = (h[1] - o[1]) / e, d = m * k - n * j; if (Math.abs(d) < 1e-9) break; const p = a - o[0], r = b - o[1]; x = clamp(x + clamp((p * k - n * r) / d, -.12, .12), .001, 2.999); y = clamp(y + clamp((m * r - j * p) / d, -.2, .2), 0, 3); }
  return [x, y];
}
/** Disc on a surface whose normals lean in (`bowl` > 0, a reflector) or out (< 0, a lens). */
function disc(g: Geo, S: Surf, u: number, v: number, r0: number, r1: number, bowl: number, off: number, n = 12, sy = 1): void {
  const c = S(u, v); let i0 = -1, o0 = -1;
  const pt = (r: number, t: number, k: number): number => { const q = at(S, ...walk(S, u, v, Math.cos(t) * r, Math.sin(t) * r * sy)), d = [c[0] - q.p[0], c[1] - q.p[1], c[2] - q.p[2]], l = k / (Math.hypot(d[0], d[1], d[2]) || 1); return g.v(q.p[0] + q.n[0] * off, q.p[1] + q.n[1] * off, q.p[2] + q.n[2] * off, q.n[0] + d[0] * l, q.n[1] + d[1] * l, q.n[2] + d[2] * l, 0, 0, 1); };
  for (let k = 0; k <= n; k++) { const t = k / n * Math.PI * 2, i = pt(r0, t, bowl * r0 / r1), o = pt(r1, t, bowl); if (k) quad(g, i0, o0, o, i); i0 = i; o0 = o; }
}
/** Build the +x half, then copy it mirrored. */
function both(g: Geo, f: () => void): void {
  const v0 = g.nv, i0 = g.ni; f(); const v1 = g.nv, i1 = g.ni;
  for (let i = v0; i < v1; i++) { const p = i * 3, q = i * 4, j = g.v(-g.pos[p], g.pos[p + 1], g.pos[p + 2], -g.nrm[q], g.nrm[q + 1], g.nrm[q + 2], g.uvs[i * 2], g.uvs[i * 2 + 1]); for (let k = 0; k < 4; k++) { g.col[j * 4 + k] = g.col[q + k]; g.mt[j * 4 + k] = g.mt[q + k]; g.ext[j * 4 + k] = g.ext[q + k]; } }
  for (let i = i0; i < i1; i += 3) g.tri(g.idx[i] + v1 - v0, g.idx[i + 2] + v1 - v0, g.idx[i + 1] + v1 - v0);
}
/** Same material, same place, less than about 40 degrees apart: one normal. */
function weld(g: Geo): void {
  const m = new Map<string, number[]>();
  for (let i = 0; i < g.nv; i++) { const k = `${Math.round(g.pos[i * 3] * 1500)},${Math.round(g.pos[i * 3 + 1] * 1500)},${Math.round(g.pos[i * 3 + 2] * 1500)},${g.mt[i * 4 + 1]},${g.col[i * 4]},${g.ext[i * 4 + 1]}`, a = m.get(k); if (a) a.push(i); else m.set(k, [i]); }
  const src = g.nrm.slice(0, g.nv * 4);
  for (const a of m.values()) if (a.length > 1) for (const i of a) { let x = 0, y = 0, z = 0; for (const j of a) { const q = j * 4, p = i * 4; if (src[p] * src[q] + src[p + 1] * src[q + 1] + src[p + 2] * src[q + 2] > 127 * 127 * .76) { x += src[q]; y += src[q + 1]; z += src[q + 2]; } } const l = 127 / (Math.hypot(x, y, z) || 1); g.nrm[i * 4] = Math.round(x * l); g.nrm[i * 4 + 1] = Math.round(y * l); g.nrm[i * 4 + 2] = Math.round(z * l); }
}

// ---- materials --------------------------------------------------------------
/** Lab only: paint baked in, to judge real colours. */
let baked: RGB | null = null;
const paint = (g: Geo): Geo => (baked ? g.paint(false).layer('plain', { tint: baked, rough: .25, dirt: .18 }) : g.layer('plain', { rough: .25, dirt: .18 }).paint(true));
const trim = (g: Geo, rough = .55): Geo => g.paint(false).layer('plain', { tint: [.02, .02, .021], rough, dirt: .3 });
const gloss = (g: Geo): Geo => g.paint(false).layer('plain', { tint: [.01, .01, .011], rough: .12, dirt: .12 });
const dark = (g: Geo): Geo => g.paint(false).layer('plain', { tint: [.006, .006, .006], rough: 1, dirt: 0 });
const chrome = (g: Geo, rough = .14): Geo => g.paint(false).layer('plain', { tint: [.72, .73, .75], rough, metal: 1, dirt: .08 });
const alloy = (g: Geo): Geo => g.paint(false).layer('plain', { tint: [.42, .43, .44], rough: .32, metal: .75, dirt: .35 });
const lens = (g: Geo, tint: RGB, rough = .09): Geo => g.paint(false).layer('plain', { tint, rough, dirt: .12 });
const glass = (g: Geo, k = 1): Geo => g.paint(false).glass([.018 * k, .021 * k, .023 * k]);

// ---- wheels -----------------------------------------------------------------
/** Wheel with its outer face at x, axis along x. */
function wheel(g: Geo, c: Spec, x: number, z: number, lod: Lod): void {
  const R = c.R, t = c.tw, rr = R - (c.van ? .115 : c.wheel === 'steel' ? .115 : .098), n = lod ? 10 : 18;
  g.push().move(x, R - .006, z).rotZ(-HP); g.ao = .75; g.paint(false).mat('black-rubber', { tint: [.016, .016, .017], rough: .78 });
    if (lod === 1) { g.lathe([[R, -t * .7], [R, 0], [rr, 0]], n); if (c.wheel === 'steel') { g.paint(false).layer('plain', { tint: [.3, .305, .31], rough: .45, metal: .3, dirt: .4 }); g.lathe([[rr, 0], [0, -.004]], n); } else { g.paint(false).layer('plain', { tint: [.05, .05, .052], rough: .5 }); g.lathe([[rr, 0], [0, -.02]], n); alloy(g); for (let i = 0; i < 5; i++) spoke(g, i / 5 * Math.PI * 2, .0, rr, .08, .06, .002, .003, 0, false); } g.pop(); g.ao = 1; return; }
  g.lathe([[R, -t], [R, -.02], [R - .022, -.001], [rr + .014, .002], [rr + .004, -.008]], n);
  alloy(g); g.lathe([[rr + .006, -.006], [rr - .004, -.001], [rr - .014, -.016], [rr - .022, -.075]], n);
  dark(g); g.lathe([[rr - .02, -.075], [0, -.075]], n); g.paint(false).layer('plain', { tint: [.2, .19, .18], rough: .4, metal: .8, dirt: .4 }).lathe([[R * .48, -.064], [R * .2, -.064]], n);
  const style = c.wheel, T = Math.PI * 2;
  if (style === 'steel') { // wheel cover: dished disc with slots
    g.paint(false).layer('plain', { tint: [.34, .345, .35], rough: .42, metal: .3, dirt: .4 }); g.lathe([[rr - .006, -.006], [rr - .03, -.004], [rr * .62, -.016], [rr * .45, -.004], [.03, .002], [0, .002]], n);
    dark(g); for (let i = 0; i < 9; i++) { const a = i / 9 * T, q = (r: number, d: number): number => g.v(Math.sin(a + d) * r, lerp(-.0035, -.0135, (rr - .03 - r) / (rr * .38)) + .002, Math.cos(a + d) * r, 0, 1, 0, 0, 0, .6); quad(g, q(rr * .68, -.12), q(rr * .84, -.14), q(rr * .84, .14), q(rr * .68, .12)); }
  } else if (style === 'aero') {
    gloss(g); g.lathe([[rr - .008, -.008], [rr * .5, -.004], [0, -.002]], n); alloy(g); for (let i = 0; i < 5; i++) { const a = i / 5 * T; for (const d of [-.16, .16]) spoke(g, a + d, .04, rr - .008, .03, .075, .002, -.002, d * .8, true); }
  } else {
    const k = style === 'five' ? 5 : style === 'twin' ? 10 : style === 'turbine' ? 9 : 12;
    alloy(g); for (let i = 0; i < k; i++) { const pair = style === 'twin' ? (i % 2 ? .13 : -.13) : 0, a = (style === 'twin' ? Math.floor(i / 2) / 5 : i / k) * T + pair; spoke(g, a, .03, rr - .01, k === 5 ? .062 : .03, k === 5 ? .046 : style === 'multi' ? .017 : .026, -.016, -.006, style === 'turbine' ? .28 : pair * .5, true); }
  }
  if (style !== 'steel') { alloy(g); g.lathe([[.052, -.03], [.05, -.014], [.034, -.008]], 10); gloss(g); g.lathe([[.034, -.008], [0, -.004]], 10); }
  g.pop(); g.ao = 1;
}
/** One spoke from radius r0 to r1, in the wheel's frame (y outwards). `lean` turns the outer end. */
function spoke(g: Geo, a: number, r0: number, r1: number, w0: number, w1: number, y0: number, y1: number, lean: number, deep: boolean): void {
  const m = deep && w0 > .04 ? 2 : 1, rows: number[][] = [];
  for (let i = 0; i <= m; i++) {
    const t = i / m, r = lerp(r0, r1, t), b = a + lean * t, s = Math.sin(b), c = Math.cos(b), w = lerp(w0, w1, t) / 2, y = lerp(y0, y1, t) - Math.sin(t * Math.PI) * .004, P = (d: number, h: number, nd: number, ny: number): number => g.v(s * r + c * d, h, c * r - s * d, c * nd, ny, -s * nd, 0, 0, h < y - .01 ? .35 : .9);
    rows.push(deep ? [P(-w - .004, y - .035, -1, .1), P(-w, y - .004, -1, .5), P(-w * .7, y, -.25, 1), P(w * .7, y, .25, 1), P(w, y - .004, 1, .5), P(w + .004, y - .035, 1, .1)] : [P(-w, y, 0, 1), P(w, y, 0, 1)]);
  }
  for (let i = 0; i < m; i++) for (let j = 0; j + 1 < rows[0].length; j++) quad(g, rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]);
}

// ---- the car ----------------------------------------------------------------
function buildCar(out: Geo, c: Spec, lod: Lod, plate: number): void {
  const g = new Geo(8192), b = new Body(c), { L } = c, hi = lod === 0; if (lod === 2) { far(g, b); out.add(g); return; } const cut = c.cut ?? L, whole = cut >= L;
  const uc = b.uC(c.cowl), uh = b.uC(c.head), ur = b.uC(c.rh), ub = b.uC(c.rb), A = c.arch, scut = b.uC(c.cowl + .07);
  const cuts = openings(b, lod);
  // columns: hard ones carry an edge, soft ones only follow the curve
  const nx = hi ? [0, .24, .46, .64, .78, .89, .955] : [0, .5, .85], rx = hi ? [0, .3, .56, .75, .88, .955] : [0, .6, .9];
  const arc = (a: number): number[] => [...range(0, Math.PI, hi ? 11 : 4).map((t) => a - Math.cos(t) * A * .9998), a - A * 1.0002, a + A * 1.0002];
  const hard = [0, ...(whole ? [3] : [b.uS(cut)]), uc, uh, ur, ub, ...cuts.flatMap((k) => [k.u0, k.u1]), ...[...arc(b.ax[0]), ...arc(b.ax[1]), ...c.pil.slice(0, hi ? 9 : 1).flatMap((p) => [...p]), c.gl[0], c.gl[0] + .003, ...((c.flare ?? 0) > .015 && hi ? b.ax.flatMap((a) => [a - A - .07, a + A + .07]) : [])].map((s) => b.uS(s)), ...(hi ? [scut] : [])];
  const soft = [...nx.map((f) => b.uX(f)), ...rx.map((f) => b.uR(f)), ...range(uc, uh, hi ? 5 : 2), ...range(uh, ur, hi ? 4 : 2), ...range(ur, ub, hi ? 4 : 1), ...(hi ? range(uc * .5, uc, 3) : []), ...(hi ? [c.gl[0] - c.gl[1] * .2, c.gl[0] - c.gl[1] * .4, ...range(c.fo + A, c.fo + c.wb - A, 4)] : [c.gl[0] - c.gl[1] * .3]).map((s) => b.uS(s))];
  const us = hard.sort((p, q) => p - q).filter((u, i, a) => !i || u - a[i - 1] > 1e-6), end = whole ? 3 : b.uS(cut);
  for (const u of soft) if (us.every((w) => Math.abs(w - u) > (u > 1 && u < 2 ? (hi ? .014 : .03) : hi ? .03 : .06))) us.push(u);
  us.sort((p, q) => p - q); while (us[us.length - 1] > end + 1e-7) us.pop();
  const all = [...us, ...cuts.flatMap((k) => k.edge)]; for (const k of cuts) for (const u of k.us) if (u < end && all.every((w) => Math.abs(w - u) > .035)) all.push(u); all.sort((p, q) => p - q); for (let i = all.length - 1; i > 0; i--) if (all[i] - all[i - 1] < 1e-6) all.splice(i, 1); for (const k of cuts) k.us = all.filter((u) => u >= k.u0 - 1e-7 && u <= k.u1 + 1e-7);
  const within = (p: number, q: number): number[] => us.filter((u) => u >= p - 1e-7 && u <= q + 1e-7);
  const V = hi ? [0, .1, .27, .5, .67, .74, .79, .9, .96, 1] : [0, .3, .74, .93, 1];
  both(g, () => {
    const feet = new Map(us.map((u) => [u, b.foot(u)])), foot = (u: number): number => feet.get(u) ?? b.foot(u), clad = (u: number): number => { const p = b.low(u, 0)[1]; return Math.min(1, c.clad / (b.low(u, 1)[1] - p)); };
    const base = (u: number): number => Math.max(clad(u), foot(u)), rows = (u: number, lo: number, up: number): number[] => { const a = b.foot(u); return [...V, ...(hi && c.flare ? [a && a + .04, a && a + .11] : [])].map((v) => clamp(v, lo, Math.max(lo, up))).sort((p, q) => p - q); };
    if (c.clad) { trim(g); sheet(g, b.low, us, (u) => { const f = foot(u), k = Math.max(f, clad(u)); return hi ? [f, lerp(f, k, .5), k] : [f, k]; }); }
    paint(g); skin(all, cuts, (cols, under, over) => sheet(g, b.low, cols, (u) => rows(u, under ? under.hi(u) : base(u), over ? over.lo(u) : 1)));
    // above the waist
    const Q = hi ? [2, 2.2, 2.55, 3] : [2, 2.4, 3], C = hi ? [1, 1.5, 2] : [1, 2], glazed = Math.min(whole ? ub : end, end), over = within(uh, glazed);
    sheet(g, b.up, within(0, uc), () => Q); if (whole) sheet(g, b.up, within(ub, end), () => [1, ...Q]); sheet(g, b.up, within(uh, Math.min(ur, end)), () => Q);
    if (c.black) gloss(g); sheet(g, b.up, within(uc, uh), () => C); paint(g); if (over.length > 1) sheet(g, b.up, over, () => C);
    // side glass, cut by pillars
    const cab = within(uc, glazed), span = (u: number): [number, number] => {
      const t = b.section(u), k = t.h - t.r; if (k < .04) return [0, 0]; if (t.sb > c.gl[0] + 1e-3) return [0, 0]; const e = Math.min(k - (c.van ? .05 : .014), (c.gt ?? 9) - t.yb, c.gl[1] < .05 ? 9 : (c.gl[0] - t.sb) / c.gl[1]); const lo = hi ? .012 / k : 0; return e > .02 ? [lo, e / k] : [lo, lo];
    };
    const mull = (u: number): boolean => { const s = b.section(u).sb; return c.pil.some((p) => s > p[0] - 1e-3 && s < p[1] + 1e-3); };
    {
      if (hi) { trim(g, .4); sheet(g, b.up, cab, (u) => [0, span(u)[0]]); } (c.black ? gloss : paint)(g); const uq = cab.find((u) => u >= b.uS(c.gl[0] - c.gl[1] * .45) - 1e-6) ?? glazed; sheet(g, b.up, cab.filter((u) => u <= uq), (u) => [span(u)[1], 1]); const wide = cab.filter((u) => u >= uq); if (wide.length > 1) sheet(g, b.up, wide, (u) => range(span(u)[1], 1, hi ? 3 : 1));
      for (let i = 0; i + 1 < cab.length; i++) { const pair = [cab[i], cab[i + 1]], m = mull((pair[0] + pair[1]) / 2); if (m) gloss(g); sheet(g, b.up, pair, (u) => { const s = span(u); return hi ? range(s[0], s[1], 3) : s; }, m ? {} : { tone: (_p, u, v) => { const s = span(u); glass(g, lerp(.6, 2.2, smooth(.15, .8, (v - s[0]) / (s[1] - s[0] || 1)))); } }); }
    }
    // screens
    if (hi) { trim(g); sheet(g, b.up, [uc, scut], () => Q, { off: -.004 }); }
    sheet(g, b.up, within(hi ? scut : uc, uh), () => Q, { tone: (_p, u) => { glass(g, lerp(.7, 1.8, smooth(scut, uh, u))); } });
    if (whole) {
      const rear = within(ur, ub); if (c.van) { paint(g); sheet(g, b.up, rear, () => Q); }
      else { const m = 2.1, e = b.uC(lerp(c.rh, c.rb, .06)); paint(g); sheet(g, b.up, rear, () => [2, m]); if (hi) { sheet(g, b.up, [ur, e], () => [m, ...Q.slice(2)]); } glass(g); sheet(g, b.up, hi ? [e, ...rear.filter((u) => u > e + .004)] : rear, () => [m, ...Q.filter((q) => q > m + .1)]); }
    }
    // arches, wheels
    b.ax.forEach((a) => {
      let x = .86 * b.hw;
      if (a + A < cut) {
        const uo = [-.72, 0, .72].map((t) => b.uS(a + t * A)); x = Math.min(...uo.map((u) => b.low(u, b.foot(u))[0])) - .01;
        const pts: V3[] = us.filter((u) => foot(u) > 0 && Math.abs(L / 2 - b.low(u, foot(u))[2] - a) < A + .05).map((u) => b.low(u, foot(u)));
        if (pts.length > 2) {
          const f = pts[0], e = pts[pts.length - 1], ya = b.lo(a - A), yb = b.lo(a + A), ring: V3[] = [[f[0] - .01, ya, f[2]], ...pts, [e[0] - .01, yb, e[2]]];
          const lip = (d0: number, d1: number, ao0: number, ao1: number): void => { let p0 = -1, p1 = -1; ring.forEach((p, i) => { const y = Math.min(0, c.R - p[1]), nz = L / 2 - a - p[2], i0 = g.v(p[0] - d0, p[1], p[2], 0, y, nz, 0, 0, ao0), i1 = g.v(p[0] - d1, p[1], p[2], 0, y, nz, 0, 0, ao1); if (i) quad(g, p0, i0, i1, p1); p0 = i0; p1 = i1; }); };
          if (hi) { const all = ring.splice(0); ring.push(...pts); if (c.clad > .1 || c.bumper) trim(g); else paint(g); lip(0, .016, .7, .4); ring.splice(0, 99, ...all); } dark(g); lip(hi ? .016 : 0, .32, .45, .1);
          const wx = f[0] - .32, back = ring.map((p) => g.v(wx, p[1], p[2], 1, 0, 0, 0, 0, .15)), o = g.v(wx, c.R, L / 2 - a, 1, 0, 0, 0, 0, .15); for (let i = 0; i + 1 < back.length; i++) tri(g, o, back[i], back[i + 1]);
        }
        if (hi && c.clad > .1) { const w = c.van ? .032 : .055; trim(g, .6); sheet(g, (t, r) => b.low(...b.side(a - Math.cos(t) * r, c.R + Math.sin(t) * r)), range(0, Math.PI, 12), () => [A - .002, A + w / 2, A + w], { off: .005, ao: () => 1 }); }
      }
      wheel(g, c, x, L / 2 - a, lod);
    });
    // underneath
    { dark(g); let p0 = -1, p1 = -1; us.filter((u, i) => i % 2 === 0 || i === us.length - 1 || foot(u) > 0).forEach((u, i) => { const p = b.low(u, 0), s = L / 2 - p[2], w = b.ax.some((a) => Math.abs(s - a) < A) ? Math.max(0, p[0] - .33) : p[0], i0 = g.v(w, p[1] + .004, p[2], 0, -1, 0, 0, 0, .3), i1 = g.v(0, p[1] - .02, p[2], 0, -1, 0, 0, 0, .1); if (i) quad(g, p0, i0, i1, p1); p0 = i0; p1 = i1; }); }
    if (!whole) { dark(g); const u = end, w = [0, .3, .6, 1].map((v) => b.low(u, v)), t = [.5, 1, 1.5, 2, 2.5].map((q) => b.up(u, q)), o = g.v(0, 1.2, w[0][2], 0, 0, -1, 0, 0, .3); let l = g.v(0, w[0][1], w[0][2], 0, 0, -1, 0, 0, .3); for (const p of [...w, ...t, b.up(u, 3)]) { const i = g.v(...p, 0, 0, -1, 0, 0, .4); tri(g, o, l, i); l = i; } }
    fittings(g, b, cuts, lod); if (hi) details(g, b, V); else mirrorBox(g, b);
  });
  plates(g, b, plate, lod); if (hi) extras(g, b, ur, ub); if (c.box) luton(g, b, lod);
  weld(g); out.add(g);
}

/** An opening cut into the body: columns, lower and upper edge. The corners at the ends are rounded. */
interface Shape { u0: number; u1: number; us: number[]; edge: number[]; lo: Fn; hi: Fn; kind: 'head' | 'tail' | 'grille' | 'vent' }
function openings(b: Body, lod: Lod): Shape[] {
  const { c } = b, out: Shape[] = [], add = (kind: Shape['kind'], a: number, z: number, l: Fn, h: Fn, n: number, back = false, r = .06): void => {
    const one = (t: number): number => .5 + .5 * Math.sqrt(1 - (1 - clamp(t / r, 0, 1)) ** 2), env = (t: number): number => Math.min(a < 1e-6 ? 1 : one(t), one(1 - t)), T = (u: number): number => { const t = clamp((u - a) / (z - a), 0, 1); return back ? 1 - t : t; };
    const edge = [...(a < 1e-6 ? [] : lod ? [r] : [r * .3, r]), ...(lod ? [1 - r] : [1 - r, 1 - r * .3])], e = env, ts = lod ? [] : range(r, 1 - r, n);
    out.push({ kind, u0: a, u1: z, us: ts.map((t) => lerp(a, z, t)), edge: edge.map((t) => lerp(a, z, t)), lo: (u) => { const t = T(u); return lerp((l(t) + h(t)) / 2, l(t), e(t)); }, hi: (u) => { const t = T(u); return lerp((l(t) + h(t)) / 2, h(t), e(t)); } });
  };
  const H = c.headlamp, K = c.tail2, n = 7; add('head', b.uX(H.x0), b.uS(H.s1), curve(H.lo), curve(H.hi), n, false, .05);
  if (c.cut === undefined) add('tail', b.uS(K.s1), b.uR(K.x0), curve(K.lo), curve(K.hi), 5, true, .035);
  const flat = (o: { x: number; lo: number; hi: number }, kind: Shape['kind']): void => add(kind, 0, b.uX(o.x), () => o.lo, () => o.hi, 4, false, .04);
  if (c.grille?.slats) flat({ ...c.grille, x: Math.min(c.grille.x, H.x0 - .015) }, 'grille'); if (c.intake) flat(c.intake, 'vent'); return out;
}
/** Calls back for every band of bodywork left between the openings, run by run along the columns. */
function skin(us: readonly number[], cuts: readonly Shape[], f: (cols: number[], under: Shape | null, over: Shape | null) => void): void {
  const on = (i: number): Shape[] => { const m = (us[i] + us[i + 1]) / 2; return cuts.filter((k) => k.u0 < m && k.u1 > m).sort((p, q) => p.lo(m) - q.lo(m)); }; let i = 0;
  while (i < us.length - 1) {
    const k = on(i); let j = i + 1; while (j < us.length - 1 && on(j).join === k.join && on(j).length === k.length && on(j).every((x, n) => x === k[n])) j++;
    const cols = us.slice(i, j + 1);
    for (let n = 0; n <= k.length; n++) f(cols, k[n - 1] ?? null, k[n] ?? null); i = j;
  }
}
/** What sits in the openings: lamps flush with the body, grille and vents set back. */
function fittings(g: Geo, b: Body, cuts: readonly Shape[], lod: Lod): void {
  const { c } = b, one = { ao: (): number => 1 };
  const cell = (s: Shape, us: readonly number[], k0: number, k1: number, m = 1): void => sheet(g, b.low, us, (u) => range(lerp(s.lo(u), s.hi(u), k0), lerp(s.lo(u), s.hi(u), k1), m), one);
  const mid = (s: Shape, t: number, k: number): [number, number] => { const u = lerp(s.u0, s.u1, t); return [u, lerp(s.lo(u), s.hi(u), k)]; }, size = (s: Shape, t: number): number => { const u = lerp(s.u0, s.u1, t), p = b.low(u, s.lo(u)), q = b.low(u, s.hi(u)); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 2; };
  for (const s of cuts) {
    if (s.kind === 'head') {
      if (lod) { lens(g, [.13, .137, .145], .08); cell(s, s.us, 0, 1); continue; }
      lens(g, [.035, .037, .04], .06); cell(s, s.us, 0, 1, 2);
      for (const [t, k] of c.round ? [[.5, .86]] : [[.27, .78], [.58, .82]]) { const [u, v] = mid(s, t, .54), r = size(s, t) * k; chrome(g, .16); disc(g, b.low, u, v, r * .45, r, .9, .004, 14); lens(g, [.09, .1, .11], .04); disc(g, b.low, u, v, .001, r * .5, -.7, .006, 10); }
      lens(g, [.62, .62, .6], .2); line(g, b.low, range(.1, .94, 9).map((t) => mid(s, t, .1)), .011, .005); if (!c.round) line(g, b.low, range(.72, .95, 3).map((t) => mid(s, t, .5)), .05, .003);
    } else if (s.kind === 'tail') {
      if (lod) { lens(g, [.3, .006, .006]); cell(s, s.us, 0, 1); continue; }
      const cols = (a: number, z: number): number[] => [...new Set([a, ...s.us.map((u) => (u - s.u0) / (s.u1 - s.u0)).filter((t) => t > a + .01 && t < z - .01), z])].map((t) => lerp(s.u0, s.u1, t)), red = (): Geo => lens(g, [.2, .003, .004], .08), hot = (): Geo => lens(g, [.5, .009, .008], .1), clear = (): Geo => lens(g, [.5, .5, .48], .12), amber = (): Geo => lens(g, [.46, .12, .01], .12);
      const low = c.van ? [[0, .05, red], [.05, .3, clear], [.3, .36, red], [.36, .6, amber], [.6, .66, red], [.66, .95, hot], [.95, 1, red]] as const : null;
      if (low) for (const [k0, k1, m] of low) { m(); cell(s, s.us, k0, k1); }
      else { red(); cell(s, s.us, 0, .1); cell(s, s.us, .3, .44); cell(s, s.us, .94, 1); cell(s, cols(0, .06), .1, .3); cell(s, cols(.94, 1), .1, .3); cell(s, cols(0, .06), .44, .94); cell(s, cols(.94, 1), .44, .94); cell(s, cols(.56, .6), .1, .3); amber(); cell(s, cols(.06, .56), .1, .3); clear(); cell(s, cols(.6, .94), .1, .3); hot(); cell(s, cols(.06, .94), .44, .62); lens(g, [.62, .03, .022], .06); cell(s, cols(.06, .94), .62, .76); hot(); cell(s, cols(.06, .94), .76, .94); }
    } else {
      const d = s.kind === 'grille' ? .035 : .05; if (s.kind === 'grille') gloss(g); else trim(g, .7); if (lod) { cell(s, s.us, 0, 1); continue; }
      for (const top of [false, true]) { let p = -1, q = -1; s.us.forEach((u, i) => { const a = at(b.low, u, top ? s.hi(u) : s.lo(u)), y = top ? -1 : 1, i0 = g.v(...a.p, 0, y, .2, 0, 0, .8), i1 = g.v(a.p[0] - a.n[0] * d, a.p[1] - a.n[1] * d, a.p[2] - a.n[2] * d, 0, y, .2, 0, 0, .3); if (i) quad(g, p, i0, i1, q); p = i0; q = i1; }); }
      { const a = at(b.low, s.u1, s.lo(s.u1)), e = at(b.low, s.u1, s.hi(s.u1)), W = (o: typeof a, k: number): number => g.v(o.p[0] - o.n[0] * k, o.p[1] - o.n[1] * k, o.p[2] - o.n[2] * k, -1, 0, .3, 0, 0, k ? .3 : .7); quad(g, W(a, 0), W(e, 0), W(e, d), W(a, d)); }
      dark(g); sheet(g, b.low, s.us, (u) => [s.lo(u), s.hi(u)], { off: -d, ao: () => .5 });
      const n = s.kind === 'grille' ? c.grille!.slats : 2; g.paint(false).layer('plain', { tint: s.kind === 'grille' ? [.05, .051, .055] : [.022, .022, .023], rough: s.kind === 'grille' ? .25 : .6 });
      for (let i = 1; i <= n; i++) { const k = i / (n + 1); sheet(g, b.low, s.us, (u) => { const h = s.hi(u) - s.lo(u); return [s.lo(u) + h * (k - .22 / (n + 1)), s.lo(u) + h * k, s.lo(u) + h * (k + .22 / (n + 1))]; }, { off: -.008, ao: () => 1, tilt: (m, u, v) => { const e = (v - s.lo(u)) / (s.hi(u) - s.lo(u)) - k; return [m[0], m[1] + (e > .001 ? .9 : e < -.001 ? -.7 : .1), m[2]]; } }); }
      if (c.grille?.chrome && s.kind === 'grille') { chrome(g, .18); line(g, b.low, s.us.map((u) => [u, s.hi(u)] as const), .014, .004); line(g, b.low, s.us.map((u) => [u, s.lo(u)] as const), .01, .004); }
    }
  }
}
/** Half-car details: grille, bumpers, shut lines, handles, mirrors. */
function details(g: Geo, b: Body, V: readonly number[]): void {
  const { c } = b, L = c.L, end = c.cut ?? L;
  const band = (x: number, lo: number, hi: number, k: number, rear = false, n = 6): void => { const us = range(0, 1, n).map((t) => { const f = x * (1 - (1 - t) ** 1.5); return rear ? b.uR(f) : b.uX(f); }), e = (i: number): number => (i === n ? .62 : i === n - 1 ? .96 : 1); if (rear) us.reverse(); sheet(g, b.low, us, (u) => { const i = us.indexOf(u), m = (lo + hi) / 2, h = (hi - lo) / 2 * e(rear ? n - i : i); return range(m - h, m + h, 2); }, { off: k, ao: () => .8 }); };
  if (c.grille && !c.grille.slats) { gloss(g); band(c.grille.x - .02, c.grille.lo, c.grille.hi, .004, false, 8); }
  if (c.bumper) { // black plastic bumpers and a rubbing strip
    trim(g, .6); const fr = [...[0, .25, .5, .7, .85, .95].map((f) => b.uX(f)), b.uS(b.ax[0] - c.arch - .02)], rr = [b.uS(b.ax[1] + c.arch + .02), ...[.95, .85, .7, .5, .25, 0].map((f) => b.uR(f))]; for (const us of [fr, rr]) sheet(g, b.low, us, () => [.1, .2, .4, .5], { off: .008 }); line(g, b.low, range(b.ax[0] + c.arch + .04, b.ax[1] - c.arch - .04, 5).map((s) => b.side(s, .52)), .035, .008);
  }
  // shut lines
  dark(g); const S = (p: readonly (readonly [number, number])[], w = .0065): void => line(g, b.low, p.map(([s, y]) => b.side(s, y)), w), sill = (s: number): number => b.lo(s) + Math.max(.07, c.clad + .02), bt = (s: number): number => b.belt(s);
  const [d0, d1, d2] = c.doors, r = c.arch + .06, x = b.ax[1] - r, up = (s: number): void => { const u = b.uS(s), f = b.side(s, sill(s))[1]; line(g, b.low, [f, ...V.filter((v) => v > f + .02)].map((v) => [u, v] as const), .0065, .002); }; up(d1);
  const f0 = b.ax[0] + r; if (d0 < f0) { const a1 = Math.acos(clamp((d0 - b.ax[0]) / r, -1, 1)); S([[f0, sill(f0)], [f0, c.R], ...range(0, 1, 4).map((t): [number, number] => [b.ax[0] + Math.cos(a1 * t) * r, c.R + Math.sin(a1 * t) * r]), [d0, bt(d0)]]); } else up(d0);
  S(range(Math.max(f0, d0), Math.min(d2 ?? d1, x), 6).map((s) => [s, sill(s)] as const));
  if (d2) { if (d2 > x) S([[x, sill(x)], [x, c.R], ...range(0, 1, 5).map((t): [number, number] => { const a = t * Math.acos(clamp((b.ax[1] - d2) / r, -1, 1)); return [b.ax[1] - Math.cos(a) * r, c.R + Math.sin(a) * r]; }), [d2, bt(d2)]]); else up(d2); }
  line(g, b.low, range(b.uX(.02), b.uC(c.cowl), 14).map((u) => [u, .985] as const), .008, .002); // bonnet
  const fa = b.uS(c.fo - c.arch * 1.02); line(g, b.low, range(0, 1, 4).map((t) => [fa, lerp(b.foot(fa) + .02, c.headlamp.lo[0][1] + .02, t)] as const), .006);
  if (end === L) { // tail: tailgate or boot, valance, reflector, exhaust
    const tx = c.van ? .88 : c.tail2.x0 + .02, v1 = c.van ? .34 : .5; line(g, b.low, V.filter((v) => v > v1).concat(v1).sort((p, q) => q - p).map((v) => [b.uR(tx), v] as const), .007, .0025); line(g, b.low, range(tx, 0, 6).map((f) => [b.uR(f), v1] as const), .007, .0025); if (c.van) { line(g, b.low, [v1, ...V.filter((v) => v > v1)].map((v) => [3, v] as const), .009, .003); line(g, b.up, [3, ...range(b.uC(c.rb), b.uC(c.rh), 5)].map((u) => [u, 3] as const), .009, .004); }
    if (!c.van) { trim(g, .6); band(.72, .02, .17, .003, true); if (c.clad === 0) { chrome(g, .3); const p = b.low(b.uR(.62), .02), y = p[1] + .025; g.bar(p[0], y, p[2] + .1, p[0], y, p[2] - .015, .034, 12); dark(g); g.bar(p[0], y, p[2], p[0], y, p[2] - .016, .028, 10); }
      lens(g, [.5, .01, .01], .15); line(g, b.up, [[b.uC(lerp(c.rh, c.rb, .03)), 3], [b.uC(lerp(c.rh, c.rb, .03)), 2.8]], .016, .004); }
    lens(g, [.35, .006, .006], .15); band2(g, b, .62, .82, .215, .245);
  }
  if (c.van) vanSide(g, b); seats(g, b);
  // handles
  for (const e of d2 ? [d1, d2] : [d1]) { const w = .21, s = e - .06 - w / 2, y = bt(s) - (c.van ? .14 : .11), { p } = at(b.low, ...b.side(s, y)), z = L / 2 - s; dark(g); S([[s - .085, y - .021], [s, y - .024], [s + .085, y - .021]], .016); if (c.bumper || c.van) trim(g); else paint(g); g.bevel(p[0] - .006, y - .016, z - w / 2, p[0] + .036, y + .013, z + w / 2, .009, true); }
  if (c.rails) { trim(g, .35); const p = range(c.head + .22, c.rh - .12, 6).map((s): V3 => { const q = b.up(b.uS(s), 2.02); return [q[0], q[1] + .035, q[2]]; }), a = p[0], z = p[p.length - 1]; g.tube([[a[0], a[1] - .05, a[2] + .07], ...p, [z[0], z[1] - .05, z[2] - .07]], .015, 5); }
  mirrorPod(g, b);
}
/** Short band on the tail between two half-width fractions. */
function band2(g: Geo, b: Body, x0: number, x1: number, lo: number, hi: number): void { sheet(g, b.low, [x1, (x0 + x1) / 2, x0].map((f) => b.uR(f)), () => [lo, hi], { off: .004, ao: () => 1 }); }
/** Sliding door, its rail and the pressed panels of a van. */
function vanSide(g: Geo, b: Body): void {
  const { c } = b; if (c.box) return; const [, d1] = c.doors, s1 = Math.min(d1 + 1.25, c.L - 1.1), top = (s: number): [number, number] => { const u = b.uS(s); return [u, .93]; };
  dark(g); const Y = [0, 1 / 3, 2 / 3, .93]; line(g, b.up, Y.map((q) => [b.uS(d1), q] as const), .008, .003); line(g, b.up, range(d1, s1, 4).map(top), .007, .003); line(g, b.up, Y.map((q) => [b.uS(s1), q] as const), .008, .003);
  const y0 = b.lo(d1) + c.clad + .03, yb = b.belt(s1); line(g, b.low, range(0, 1, 5).map((t) => { const s = s1; const [u, v] = b.side(s, lerp(Math.max(y0, 0), yb, t)); return [u, Math.max(v, b.foot(u) + .02)] as const; }), .007);
  line(g, b.up, range(s1 + .02, c.L - .32, 4).map((s) => [b.uS(s), .02] as const), .02, .002);
}
/** Door mirror: a rounded pod on a short foot, glass facing back. */
function mirrorPod(g: Geo, b: Body): void {
  const { c } = b, s = c.cowl + (c.van ? .42 : .47), q = b.up(b.uS(s), .1), big = c.van ? 1.5 : 1, cx = q[0] + .125, cy = q[1] + (c.van ? .17 : .075), cz = c.L / 2 - s, w = .102, h = .066 * big, d = .08, N = 12, sq = (x: number): number => Math.sign(x) * Math.abs(x) ** .7; let last: number[] = [];
  if (c.black || c.van) trim(g, .35); else paint(g);
  const ring = (k: number, z: number, f: (a: number) => V3): number[] => range(0, N, N).map((i) => { const a = i / N * Math.PI * 2, n = f(a); return g.v(cx + sq(Math.cos(a)) * w * k, cy + sq(Math.sin(a)) * h * k, z, n[0], n[1], n[2], 0, 0, 1); });
  [[0, 1], [.6, .94], [.88, .7], [1, .28], [1, 0]].forEach(([k, z], i) => { const e = [0, .35, .9, 2.2, 3][i], row = ring(k, cz + z * d - (z > .1 ? (1 - k) * .02 : 0), (a) => [Math.cos(a) * e, Math.sin(a) * e, 1]); if (i) for (let j = 0; j < N; j++) quad(g, last[j], row[j], row[j + 1], last[j + 1]); last = row; });
  const fan = (r: number[]): void => { for (let i = 1; i + 1 < r.length; i++) tri(g, r[0], r[i], r[i + 1]); }; trim(g); fan(ring(1, cz, () => [0, 0, -1])); chrome(g, .05); fan(ring(.86, cz - .003, () => [0, 0, -1]));
  trim(g); g.bar(q[0] - .02, cy - h * .7, cz + .03, cx - .03, cy - h * .6, cz + .03, .02, 5);
}
function plates(g: Geo, b: Body, n: number, lod: Lod): void {
  const { c } = b, w = .26, h = .0555, uv = pr(`numberplate-${n}`);
  for (const rear of c.cut === undefined ? [false, true] : [false]) {
    const v = c.plate[rear ? 1 : 0], a = at(b.low, rear ? b.uR(.29) : b.uX(.28), v), p = at(b.low, rear ? 3 : 0, v), z = Math.max(Math.abs(a.p[2]) + .004, Math.abs(p.p[2])) + .003, tilt = Math.atan2(p.n[1], Math.abs(p.n[2]));
    g.push(); if (rear) g.rotY(Math.PI); g.move(0, p.p[1], z).rotX(-tilt * .8); if (lod === 0) { trim(g); g.box(-w - .008, -h - .008, -.04, w + .008, h + .008, .001, 31); }
    g.paint(false).layer('plain', { tint: rear ? [.68, .46, .03] : [.68, .68, .66], rough: .35, dirt: .25 }).rect(-w, -h, w, h, .003); if (lod < 2 && uv[2] > uv[0]) g.print(uv, -w, -h, w, h, lod ? .009 : .0045, 0, 'always', rear ? [1, .72, .06] : [1, 1, 1]);
    if (c.ev && lod === 0) g.layer('plain', { tint: [.01, .3, .08], rough: .35 }).rect(-w, -h, -w + .045, h, .006); g.pop();
  }
}
/** Things that are not mirrored: wipers, and what shows through the glass: seats, headrests, the wheel on the right, the rear-view mirror. */
function extras(g: Geo, b: Body, ur: number, ub: number): void {
  const { c } = b, u0 = b.uC(c.cowl + .06), u1 = b.uC(c.head), on = (a: number, z: number): Surf => (x, t) => { const u = lerp(a, z, t), k = b.section(u), p = b.up(u, clamp(3 - Math.abs(x) / Math.max(.05, k.xs - k.ar), 2, 3)); return [Math.sign(x || 1) * p[0], p[1], p[2]]; };
  const scr = on(u0, u1), back = on(ub, ur), W = (x: number, t: number, off: number): V3 => { const p = scr(x, t); return [p[0], p[1] + off * .8, p[2] + off * .6]; }, shape2 = (S: Surf, x: number, t: number, w: number, k: number): void => { const n = 14, id: number[] = []; const o = put(S, x, t); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, q = (v: number): number => Math.sign(v) * Math.abs(v) ** .6; id.push(put(S, x + q(Math.cos(a)) * w, clamp(t + q(Math.sin(a)) * k, .02, .98))); } for (let i = 0; i < n; i++) tri(g, o, id[i], id[(i + 1) % n]); };
  const put = (S: Surf, x: number, t: number): number => { const e = 2e-3, p = S(x, t), a = S(x + e, t), d = S(x - e, t), h = S(x, Math.min(1, t + e)), l = S(x, Math.max(0, t - e)), A = [a[0] - d[0], a[1] - d[1], a[2] - d[2]], B = [h[0] - l[0], h[1] - l[1], h[2] - l[2]]; let n: V3 = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const m = (n[1] < 0 ? -1 : 1) / (Math.hypot(...n) || 1); n = [n[0] * m, n[1] * m, n[2] * m]; return g.v(p[0] + n[0] * .003, p[1] + n[1] * .003, p[2] + n[2] * .003, n[0], n[1], n[2], 0, 0, 1); };
  trim(g); for (const [x0, x1] of [[.02, -.56], [.6, .08]]) { g.tube([W(x0, 0, .012), W(lerp(x0, x1, .5), .05, .02)], .007, 4); g.tube(range(0, 1, 4).map((t) => W(lerp(x0 - .04, x1, t), lerp(.02, .1, t), .009)), .006, 4); }
  const sx = c.W * .2; glass(g, .62); for (const x of [-sx, sx]) { shape2(scr, x, .4, .21, .2); shape2(scr, x, .72, .115, .1); } shape2(scr, 0, .9, .1, .045); // seats and mirror
  g.paint(false).glass([.055, .055, .058]); { let p = -1, q = -1; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI, c1 = put(scr, -sx + Math.cos(a) * .185, .05 + Math.sin(a) * .26), c2 = put(scr, -sx + Math.cos(a) * .155, .05 + Math.sin(a) * .215); if (i) quad(g, p, c1, c2, q); p = c1; q = c2; } }
  if (!c.van && !c.box) { glass(g, .5); for (const x of [-sx * 1.05, 0, sx * 1.05]) shape2(back, x, .3, .13, .17); shape2(back, 0, .02, c.W * .33, .1); if (c.rb > c.L - .5) { trim(g); g.tube(range(0, 1, 3).map((t): V3 => { const p = back(lerp(.03, .42, t), lerp(.02, .12, t)); return [p[0], p[1] + .008, p[2] - .01]; }), .007, 4); } }
}
/** Seats seen through the side glass of the +x half. */
function seats(g: Geo, b: Body): void {
  const { c } = b, rows = c.van ? [c.doors[1] - .38] : [c.doors[1] - .3, ...(c.doors.length > 2 ? [c.doors[1] + .62] : [])]; glass(g, .55);
  for (const s of rows) { const u = b.uS(s), k = b.section(u), H = k.h - k.r, q = (y: number): number => clamp(y / H, .04, .94); for (const [ds, lo, hi, w] of [[-.05, .02, .19, .16], [.03, .17, .33, .1]] as const) { const m = b.uS(s + ds), ids: number[] = []; const o = at(b.up, m, q((lo + hi) / 2)), I = g.v(o.p[0] + o.n[0] * .002, o.p[1] + o.n[1] * .002, o.p[2], ...o.n, 0, 0, 1); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, f = (v: number): number => Math.sign(v) * Math.abs(v) ** .6, e = at(b.up, b.uS(s + ds + f(Math.cos(a)) * w * .75 + (f(Math.sin(a)) + 1) * .02), q(lerp(lo, hi, f(Math.sin(a)) * .5 + .5))); ids.push(g.v(e.p[0] + e.n[0] * .002, e.p[1] + e.n[1] * .002, e.p[2], ...e.n, 0, 0, 1)); } for (let i = 0; i < 14; i++) tri(g, I, ids[i], ids[(i + 1) % 14]); } }
}
/** Door mirror for the middle distance. */
function mirrorBox(g: Geo, b: Body): void { const { c } = b, q = b.up(b.uS(c.cowl + .45), .1), h = c.van ? .1 : .06, y = q[1] + (c.van ? .17 : .075), z = q[2]; if (c.black || c.van) trim(g, .35); else paint(g); g.box(q[0] + .02, y - h, z - .04, q[0] + .22, y + h, z + .05, 1 | 4 | 16 | 32); }
/** Far away: the same lines through a handful of columns. */
function far(g: Geo, b: Body): void {
  const { c } = b, L = c.L, whole = c.cut === undefined, uc = b.uC(c.cowl), uh = b.uC(c.head), ur = b.uC(c.rh), ub = b.uC(c.rb), f = b.uX(.87), r = b.uR(.88), end = whole ? 3 : b.uS(c.cut!), deck = whole && r - ub > .04, gl = b.uS(c.gl[0]);
  const us = [0, f, uc, uh, ...(c.van ? [gl] : []), ...(whole ? [ur, ...(deck ? [ub] : []), r, 3] : [end])].sort((p, q) => p - q), tail = deck ? ub : 3, top = b.uC((c.head + Math.min(c.rh, c.van ? c.gl[0] : 9)) / 2 - (c.van ? 0 : .1));
  const flank = (s: number): number => { const P = us.map((u) => [b.low(u, 0), b.low(u, .72)]); for (let i = 1; i < P.length; i++) if (L / 2 - P[i][1][2] >= s) { const t = clamp((s - L / 2 + P[i - 1][1][2]) / (P[i - 1][1][2] - P[i][1][2]), 0, 1); return Math.max(lerp(P[i - 1][1][0], P[i][1][0], t) - .02, lerp(P[i - 1][0][0], P[i][0][0], t)); } return .9 * b.hw; };
  both(g, () => {
    paint(g); sheet(g, b.low, us, () => [0, .72, 1]); sheet(g, b.up, [0, f, uc], () => [2, 3]);
    glass(g, 1.5); sheet(g, b.up, [uc, uh], () => [0, 1, 3]); sheet(g, b.up, c.van ? [uh, gl] : [uh, top, ur], () => [0, .96]);
    paint(g); sheet(g, b.up, c.van ? [uh, gl] : [uh, top, ur], () => [.96, 2, 3]); if (c.van) sheet(g, b.up, [gl, whole ? ur : end], () => [0, 1, 3]);
    if (whole) { const rear = [ur, ...(deck ? [ub] : [r, 3])]; sheet(g, b.up, rear, () => [0, 1]); if (!c.van) glass(g, 1.5); sheet(g, b.up, rear, () => [1, 3]); paint(g); if (deck) sheet(g, b.up, [tail, r, 3], () => [1, 3]); }
    // lamps lie on the flat faces of the coarse body
    const on = (u0: number, u1: number, t0: number, t1: number, k0: number, k1: number): void => { const A = b.low(u0, .72), B = b.low(u1, .72), C = b.low(u1, 1), D = b.low(u0, 1), n = at(b.low, (u0 + u1) / 2, .86).n, P = (t: number, k: number): number => { const p = [0, 1, 2].map((i) => lerp(lerp(A[i], B[i], t), lerp(D[i], C[i], t), k) + n[i] * .02); return g.v(p[0], p[1], p[2], ...n, 0, 0, 1); }; quad(g, P(t0, k0), P(t1, k0), P(t1, k1), P(t0, k1)); };
    lens(g, [.26, .27, .28], .1); on(0, f, .58, 1, 0, .75); if (whole) { lens(g, [.32, .007, .007]); on(r, 3, 0, c.van ? .14 : .42, 0, .75); }
    for (const a of b.ax) { const x = flank(a) + .012, z = L / 2 - a, o = (R: number, y: number, n: number, d: number): void => { const id = range(0, n, n).slice(0, n).map((i) => g.v(x + d, y + Math.sin((i + .5) / n * Math.PI * 2) * R, z + Math.cos((i + .5) / n * Math.PI * 2) * R, 1, 0, 0, 0, 0, .8)); for (let i = 1; i + 1 < n; i++) tri(g, id[0], id[i], id[i + 1]); }; dark(g); o(c.R * 1.08, c.R * 1.0, 8, 0); g.paint(false).layer('plain', { tint: [.22, .225, .23], rough: .4, metal: .5, dirt: .4 }); o(c.R * .62, c.R, 5, .01); }
  });
  if (c.box) luton(g, b, 2);
}
/** Box body with a peak over the cab, roller door and tail lift. */
function luton(g: Geo, b: Body, lod: Lod): void {
  const { c } = b, L = c.L, w = 1.075, Z = (s: number): number => L / 2 - s, arc = (s: number, y: number, r: number, a0: number, a1: number): [number, number][] => range(a0, a1, lod ? 2 : 5).map((t) => [s - Math.cos(t * HP) * r, y + Math.sin(t * HP) * r]), side: [number, number][] = [[2.34, .92], [2.34, 2.24], ...arc(1.05, 2.49, .25, -1, -.1), ...arc(1.24, 2.7, .42, .12, 1), [L - .1, 3.12], [L - .1, .92]];
  g.paint(false).layer('plain', { tint: [.7, .7, .68], rough: .38, dirt: .45 }); g.push().rotY(HP); g.prism(side.map(([s, y]) => [-Z(s), y] as const), -w, w, true); g.pop();
  if (lod === 2) return;
  const al = (): Geo => g.paint(false).layer('plain', { tint: [.5, .51, .52], rough: .42, metal: .8, dirt: .35 }), zr = Z(L - .1);
  al(); for (const x of [-w, w]) { const k = Math.sign(x); for (const s of [2.36, L - .13]) g.box(x - .012 * (k < 0 ? 1 : 0), .92, Z(s) - .03, x + .012 * (k > 0 ? 1 : 0), 3.12, Z(s) + .03); g.box(x - .012 * (k < 0 ? 1 : 0), .9, zr, x + .012 * (k > 0 ? 1 : 0), .99, Z(2.34)); g.box(x - .012 * (k < 0 ? 1 : 0), 3.07, zr, x + .012 * (k > 0 ? 1 : 0), 3.125, Z(1.34)); if (lod === 0) for (const y of [.52, .72]) g.box(x - .03 * (k > 0 ? 1 : 0), y, Z(4.35), x + .03 * (k < 0 ? 1 : 0), y + .07, Z(2.5)); }
  g.box(-w, 2.98, zr - .02, w, 3.12, zr); for (const x of [-w, w - .09]) g.box(x, .92, zr - .02, x + .09, 3, zr);
  g.push().move(0, 0, zr).rotY(Math.PI); g.paint(false).layer('metal-shutter', { tint: [.8, .8, .8], rough: .8, dirt: .4 }).rect(-w + .09, .95, w - .09, 2.98, .005); if (lod === 0) { g.layer('plain', { tint: [.1, .1, .1], rough: .8 }); for (let y = 1.2; y < 2.9; y += .25) g.rect(-w + .09, y, w - .09, y + .008, .008); }
  g.paint(false).layer('plain', { tint: [.3, .31, .32], rough: .6, metal: .6, dirt: .6 }).box(-.95, .5, .06, .95, 1.45, .1); g.layer('plain', { tint: [.6, .4, .02], rough: .5 }).rect(-.95, 1.39, .95, 1.45, .102); trim(g); g.box(-w + .02, .42, -.12, w - .02, .56, .04);
  for (const x of [-.95, .95]) { lens(g, [.35, .006, .006]); g.rect(x - .09, .44, x + .02, .54, .043); lens(g, [.5, .15, .01]); g.rect(x + .02, .44, x + .09, .54, .043); } g.paint(false).layer('plain', { tint: [.68, .46, .03], rough: .35 }).rect(-.26, .435, .26, .545, .043); { const uv = pr('numberplate-4'); if (uv[2] > uv[0]) g.print(uv, -.26, .435, .26, .545, .046, 0, 'always', [1, .72, .06]); } g.pop();
  dark(g); for (const x of [-.42, .42]) g.box(x - .04, .62, Z(L - .2), x + .04, .86, Z(2.2)); g.box(-w + .1, .8, zr + .02, w - .1, .92, Z(2.34)); g.box(-.75, .4, Z(3.6), .75, .75, Z(2.7));
  for (const x of [-.78, .78]) g.box(x - .16, .74, Z(c.fo + c.wb + .4), x + .16, .77, Z(c.fo + c.wb - .4));
}

// ---- the fleet --------------------------------------------------------------
const lampF = (x0: number, s1: number, lo: P[], hi: P[]): Patch => ({ x0, s1, lo, hi });
const CARS: Spec[] = [
  { // small retro hatch
    L: 3.83, W: 1.73, wb: 2.5, fo: .77, R: .308, tw: .195, arch: .365, flare: .014, clad: .11, black: true, round: true, wheel: 'multi',
    lo: [[0, .2], [.6, .18], [1.3, .16], [2.8, .165], [3.4, .2], [3.83, .24]], belt: [[0, .78], [.3, .87], [.9, .915], [1.2, .93], [2.5, .945], [3.3, .955], [3.83, .96]],
    top: [[.12, .78], [.22, .835], [.4, .885], [.7, .93], [.96, .96, 1], [1.46, 1.33], [1.72, 1.392], [2.3, 1.415], [3, 1.402], [3.46, 1.36], [3.56, 1.325], [3.73, .96]], cowl: .96, head: 1.46, rh: 3.51, rb: 3.71, tum: .3, nf: 3, df: .62, nr: 3.4, dr: .36, rad: .045,
    nose: [[0, .08], [.1, .02], [.25, 0], [.55, .004], [.8, .025], [.93, .06], [1, .12]], gl: [3.5, .2], pil: [[2.1, 2.2]], doors: [1.16, 2.26],
    headlamp: lampF(.62, .33, [[0, .6], [.5, .56], [1, .6]], [[0, .92], [.5, .96], [1, .93]]), tail2: lampF(.76, 3.66, [[0, .5], [1, .5]], [[0, .86], [1, .86]]), grille: { x: .54, lo: .56, hi: .86, slats: 3, chrome: true }, intake: { x: .72, lo: .08, hi: .26 }, plate: [.41, .64],
  },
  { // supermini
    L: 3.96, W: 1.72, wb: 2.49, fo: .8, R: .298, tw: .195, arch: .355, flare: .012, clad: .05, wheel: 'turbine',
    lo: [[0, .2], [.6, .18], [1.3, .165], [2.8, .17], [3.5, .21], [3.96, .26]], belt: [[0, .7], [.35, .82], [1, .915], [1.3, .945], [2.5, .985], [3.4, 1.035], [3.96, 1.06]],
    top: [[.17, .7], [.4, .83], [.7, .915], [.98, .97, 1], [1.74, 1.395], [2.1, 1.455], [2.5, 1.478], [3.1, 1.452], [3.55, 1.385], [3.64, 1.35], [3.84, 1.06]], cowl: .98, head: 1.74, rh: 3.6, rb: 3.81, tum: .42,
    gl: [3.3, .5], pil: [[2.28, 2.37], [3.0, 3.03]], doors: [1.3, 2.36, 3.12], headlamp: lampF(.48, .66, [[0, .64], [.4, .64], [1, .84]], [[0, .82], [.5, .95], [1, .965]]), tail2: lampF(.76, 3.6, [[0, .52], [1, .66]], [[0, .97], [1, .98]]), grille: { x: .45, lo: .76, hi: .87, slats: 1 }, intake: { x: .62, lo: .08, hi: .5 }, plate: [.62, .62],
  },
  { // family hatch
    L: 4.26, W: 1.79, wb: 2.63, fo: .87, R: .316, tw: .205, arch: .372, flare: .012, clad: .04, wheel: 'five',
    lo: [[0, .19], [.6, .18], [1.4, .165], [3, .17], [3.8, .21], [4.26, .26]], belt: [[0, .71], [.35, .81], [1, .89], [1.4, .925], [2.6, .945], [3.5, .97], [4.26, 1]],
    top: [[.135, .71], [.22, .765], [.42, .83], [.8, .9], [1.18, .95, 1], [1.98, 1.38], [2.35, 1.437], [2.75, 1.455], [3.3, 1.435], [3.72, 1.38], [3.83, 1.35], [4.13, 1]], cowl: 1.18, head: 1.98, rh: 3.79, rb: 4.1, tum: .44,
    gl: [3.62, .62], pil: [[2.42, 2.52], [3.16, 3.19]], doors: [1.46, 2.5, 3.24], headlamp: lampF(.44, .6, [[0, .68], [.45, .66], [1, .78]], [[0, .87], [.5, .94], [1, .955]]), tail2: lampF(.56, 3.98, [[0, .6], [1, .6]], [[0, .86], [1, .88]]), grille: { x: .425, lo: .69, hi: .87, slats: 3 }, intake: { x: .74, lo: .08, hi: .36 }, plate: [.5, .3],
  },
  { // saloon
    L: 4.63, W: 1.81, wb: 2.81, fo: .78, R: .328, tw: .225, arch: .385, flare: .014, clad: 0, wheel: 'twin',
    lo: [[0, .17], [.6, .165], [1.4, .16], [3.2, .165], [4.1, .2], [4.63, .26]], belt: [[0, .68], [.35, .78], [1, .865], [1.6, .915], [2.8, .935], [3.6, .955], [4.2, .985], [4.63, .985]],
    top: [[.17, .68], [.4, .785], [.9, .875], [1.4, .94, 1], [2.18, 1.345], [2.5, 1.402], [2.85, 1.425], [3.2, 1.402], [3.45, 1.345], [4.03, 1.04, 1], [4.3, 1.045], [4.47, 1.02], [4.52, .985]], cowl: 1.4, head: 2.18, rh: 3.42, rb: 4.03, tum: .47, bowR: .08,
    gl: [3.82, .62], pil: [[2.6, 2.7], [3.42, 3.45]], doors: [1.66, 2.68, 3.52], headlamp: lampF(.4, .54, [[0, .66], [.5, .64], [1, .77]], [[0, .86], [.5, .92], [1, .94]]), tail2: lampF(.5, 4.3, [[0, .66], [1, .6]], [[0, .84], [1, .9]]), grille: { x: .36, lo: .6, hi: .9, slats: 6, chrome: true }, intake: { x: .78, lo: .08, hi: .34 }, plate: [.46, .74],
  },
  { // estate
    L: 4.73, W: 1.83, wb: 2.8, fo: .87, R: .326, tw: .225, arch: .382, flare: .012, clad: .04, wheel: 'five', rails: true,
    lo: [[0, .18], [.6, .17], [1.4, .16], [3.2, .165], [4.2, .2], [4.73, .26]], belt: [[0, .69], [.35, .79], [1, .88], [1.5, .925], [2.8, .945], [3.8, .97], [4.73, .99]],
    top: [[.17, .69], [.4, .795], [.9, .885], [1.36, .945, 1], [2.14, 1.365], [2.5, 1.432], [2.95, 1.458], [3.6, 1.448], [4.2, 1.402], [4.34, 1.37], [4.61, .99]], cowl: 1.36, head: 2.14, rh: 4.28, rb: 4.58, tum: .43,
    gl: [4.32, .75], pil: [[2.6, 2.7], [3.5, 3.55]], doors: [1.62, 2.68, 3.56], headlamp: lampF(.46, .62, [[0, .68], [.5, .66], [1, .78]], [[0, .88], [.5, .93], [1, .95]]), tail2: lampF(.56, 4.36, [[0, .6], [1, .62]], [[0, .84], [1, .92]]), grille: { x: .42, lo: .42, hi: .88, slats: 7 }, intake: { x: .8, lo: .08, hi: .3 }, plate: [.52, .7],
  },
  { // compact SUV
    L: 4.38, W: 1.84, wb: 2.65, fo: .89, R: .348, tw: .215, arch: .405, flare: .02, clad: .16, wheel: 'five', rails: true,
    lo: [[0, .24], [.6, .22], [1.4, .205], [3, .21], [3.8, .25], [4.38, .31]], belt: [[0, .83], [.35, .94], [1, 1.02], [1.4, 1.055], [2.6, 1.08], [3.5, 1.125], [4.38, 1.16]],
    top: [[.16, .83], [.4, .955], [.8, 1.035], [1.14, 1.085, 1], [1.9, 1.515], [2.25, 1.578], [2.7, 1.602], [3.3, 1.585], [3.88, 1.52], [3.98, 1.48], [4.26, 1.16]], cowl: 1.14, head: 1.9, rh: 3.93, rb: 4.23, tum: .4,
    gl: [3.72, .6], pil: [[2.44, 2.54], [3.24, 3.27]], doors: [1.44, 2.52, 3.34], headlamp: lampF(.46, .62, [[0, .72], [.5, .71], [1, .82]], [[0, .88], [.5, .93], [1, .95]]), tail2: lampF(.56, 3.94, [[0, .62], [1, .66]], [[0, .82], [1, .92]]), grille: { x: .44, lo: .58, hi: .88, slats: 4 }, intake: { x: .72, lo: .14, hi: .4 }, plate: [.49, .6],
  },
  { // large SUV
    L: 4.99, W: 1.98, wb: 2.92, fo: .91, R: .388, tw: .255, arch: .445, flare: .008, clad: .1, black: true, wheel: 'five',
    lo: [[0, .27], [.6, .25], [1.5, .235], [3.4, .24], [4.4, .28], [4.99, .34]], belt: [[0, .96], [.35, 1.06], [1, 1.105], [1.5, 1.125], [3, 1.14], [4.5, 1.155], [4.99, 1.16]],
    top: [[.14, .96], [.4, 1.085], [.9, 1.13], [1.36, 1.155, 1], [2.04, 1.69], [2.4, 1.785], [2.9, 1.825], [3.7, 1.812], [4.4, 1.758], [4.52, 1.72], [4.86, 1.16]], cowl: 1.36, head: 2.04, rh: 4.47, rb: 4.82, tum: .3, nf: 4.4, df: .6, nr: 4, dr: .28, sec: [[0, .9], [.05, .94], [.13, .968], [.35, .98], [.6, .995], [.75, 1], [.86, .985], [.95, .955], [1, .92]],
    nose: [[0, .12], [.1, .04], [.25, 0], [.6, .005], [.85, .03], [.94, .07], [1, .14]], gl: [4.6, .5], pil: [[2.6, 2.7], [3.62, 3.7]], doors: [1.6, 2.68, 3.72], headlamp: lampF(.6, .4, [[0, .7], [.5, .7], [1, .72]], [[0, .92], [.5, .93], [1, .93]]), tail2: lampF(.8, 4.72, [[0, .5], [1, .5]], [[0, .92], [1, .92]]), grille: { x: .58, lo: .7, hi: .92, slats: 4 }, intake: { x: .74, lo: .12, hi: .36 }, plate: [.52, .6],
  },
  { // small electric car
    L: 3.9, W: 1.75, wb: 2.53, fo: .76, R: .32, tw: .195, arch: .375, flare: .01, clad: .09, black: true, round: true, ev: true, wheel: 'aero',
    lo: [[0, .2], [.6, .18], [1.3, .165], [2.8, .17], [3.4, .2], [3.9, .25]], belt: [[0, .79], [.3, .89], [.9, .95], [1.2, .97], [2.5, .985], [3.9, 1]],
    top: [[.12, .79], [.3, .9], [.55, .955], [.86, 1.0, 1], [1.52, 1.405], [1.86, 1.478], [2.3, 1.508], [2.9, 1.495], [3.42, 1.43], [3.52, 1.39], [3.79, 1]], cowl: .86, head: 1.52, rh: 3.47, rb: 3.76, tum: .37, nf: 3.4, df: .6, nr: 3.4, dr: .32, sec: [[0, .89], [.06, .935], [.2, .965], [.5, .99], [.72, 1], [.88, .975], [1, .92]],
    nose: [[0, .08], [.1, .02], [.25, 0], [.55, .005], [.8, .03], [.93, .07], [1, .12]], gl: [3.4, .35], pil: [[2.14, 2.23], [2.98, 3.01]], doors: [1.16, 2.22, 3.02], headlamp: lampF(.64, .3, [[0, .64], [1, .64]], [[0, .9], [1, .9]]), tail2: lampF(.6, 3.76, [[0, .62], [1, .62]], [[0, .84], [1, .84]]), grille: { x: .63, lo: .63, hi: .91, slats: 0 }, intake: { x: .6, lo: .08, hi: .24 }, plate: [.4, .5],
  },
  { // 1990s hatch
    L: 3.72, W: 1.6, wb: 2.42, fo: .71, R: .282, tw: .165, arch: .33, flare: .006, clad: .05, bumper: true, wheel: 'steel',
    lo: [[0, .24], [.5, .22], [1.2, .19], [2.8, .195], [3.3, .23], [3.72, .28]], belt: [[0, .72], [.3, .795], [.9, .84], [1.2, .86], [2.5, .875], [3.72, .89]],
    top: [[.1, .72], [.3, .81], [.8, .86], [1.08, .885, 1], [1.62, 1.29], [1.86, 1.348], [2.3, 1.372], [2.9, 1.355], [3.22, 1.3], [3.3, 1.26], [3.62, .89]], cowl: 1.08, head: 1.62, rh: 3.26, rb: 3.58, tum: .32, nf: 4.6, df: .42, nr: 4.6, dr: .24, rad: .04, bowF: .07, sec: SEC_BOX,
    nose: [[0, .07], [.12, .02], [.3, 0], [.5, .01], [.55, .04], [.9, .06], [1, .1]], tail: [[0, .06], [.12, .02], [.3, 0], [.48, .01], [.53, .05], [.9, .075], [1, .1]], gl: [3.24, .32], pil: [[2.1, 2.17], [2.78, 2.8]], doors: [1.2, 2.16, 2.9], headlamp: lampF(.58, .22, [[0, .6], [1, .6]], [[0, .92], [1, .92]]), tail2: lampF(.72, 3.6, [[0, .56], [1, .56]], [[0, .92], [1, .92]]), grille: { x: .56, lo: .62, hi: .9, slats: 5 }, plate: [.34, .72],
  },
  { // coupe
    L: 4.32, W: 1.82, wb: 2.5, fo: .88, R: .336, tw: .245, arch: .39, flare: .028, clad: 0, wheel: 'twin',
    lo: [[0, .15], [.6, .145], [1.4, .14], [3, .145], [3.8, .18], [4.32, .24]], belt: [[0, .6], [.35, .74], [.9, .835], [1.5, .86], [2.5, .875], [3.3, .905], [4.0, .9], [4.32, .88]],
    top: [[.2, .6], [.5, .755], [.95, .845], [1.42, .895, 1], [2.14, 1.225], [2.45, 1.278], [2.72, 1.292], [3.05, 1.262], [3.3, 1.2], [3.95, .955], [4.15, .915], [4.2, .88]], cowl: 1.42, head: 2.14, rh: 3.22, rb: 3.9, tum: .52, nf: 2.8, df: .8, nr: 2.9, dr: .42, bowR: .08,
    gl: [3.42, .75], pil: [[2.62, 2.67]], doors: [1.6, 2.78], headlamp: lampF(.54, .6, [[0, .64], [.5, .66], [1, .82]], [[0, .82], [.5, .93], [1, .95]]), tail2: lampF(.5, 4.06, [[0, .62], [1, .64]], [[0, .82], [1, .88]]), intake: { x: .6, lo: .12, hi: .52 }, plate: [.4, .4],
  },
];
const vanLo: P[] = [[0, .24], [.6, .23], [1.4, .22], [4, .24], [6.5, .3]];
const VANS: Spec[] = [
  { // mid-size panel van
    L: 4.97, W: 1.985, wb: 2.93, fo: .97, R: .342, tw: .215, arch: .4, clad: .12, van: true, wheel: 'steel', lo: vanLo, belt: [[0, .9], [.3, 1.02], [.8, 1.1], [1.1, 1.125], [2, 1.14], [4.97, 1.14]],
    top: [[.13, .9], [.35, 1.07], [.6, 1.16, 1], [1.38, 1.82], [1.75, 1.935], [2.2, 1.965], [3.5, 1.975], [4.78, 1.955], [4.86, 1.92, 1], [4.93, 1.14]], cowl: .6, head: 1.38, rh: 4.83, rb: 4.92, tum: .15, nf: 3, df: .85, nr: 6, dr: .2, rad: .09, bowR: 0, sec: SEC_VAN,
    tail: [[0, .04], [.1, .01], [.2, 0], [.3, .005], [.36, .03], [1, .04]], gl: [2.02, .02], pil: [], doors: [.98, 2.06], headlamp: lampF(.62, .66, [[0, .6], [.5, .62], [1, .76]], [[0, .78], [.5, .9], [1, .95]]), tail2: lampF(.9, 4.86, [[0, .42], [1, .42]], [[0, .98], [1, .98]]), grille: { x: .56, lo: .52, hi: .74, slats: 3 }, intake: { x: .6, lo: .1, hi: .32 }, plate: [.42, .46],
  },
  { // long, high roof
    L: 5.98, W: 2.06, wb: 3.75, fo: 1.02, R: .35, tw: .235, arch: .415, clad: .14, van: true, wheel: 'steel', lo: vanLo, belt: [[0, 1], [.3, 1.13], [.8, 1.21], [1.1, 1.24], [2, 1.25], [5.98, 1.25]],
    top: [[.13, 1], [.35, 1.18], [.62, 1.27, 1], [1.4, 2.02], [1.75, 2.4], [2.15, 2.61], [2.7, 2.67], [5.75, 2.665], [5.86, 2.62, 1], [5.94, 1.25]], cowl: .62, head: 1.4, rh: 5.82, rb: 5.93, tum: .1, nf: 3.2, df: .85, nr: 6, dr: .2, rad: .1, bowR: 0, sec: SEC_VAN,
    tail: [[0, .04], [.1, .01], [.2, 0], [.3, .005], [.36, .03], [1, .04]], gl: [2.02, .02], gt: 1.98, pil: [], doors: [1.02, 2.08], headlamp: lampF(.64, .62, [[0, .6], [.5, .62], [1, .74]], [[0, .8], [.5, .92], [1, .96]]), tail2: lampF(.9, 5.87, [[0, .42], [1, .42]], [[0, .98], [1, .98]]), grille: { x: .58, lo: .52, hi: .76, slats: 3 }, intake: { x: .6, lo: .1, hi: .32 }, plate: [.42, .46],
  },
  { // small van
    L: 4.5, W: 1.8, wb: 2.75, fo: .88, R: .32, tw: .205, arch: .375, clad: .11, van: true, wheel: 'steel', lo: [[0, .21], [.6, .2], [1.4, .19], [3.4, .2], [4.5, .27]], belt: [[0, .77], [.3, .88], [.9, .975], [1.25, 1], [2, 1.01], [4.5, 1.02]],
    top: [[.15, .77], [.35, .895], [.75, .985], [1, 1.03, 1], [1.76, 1.63], [2.1, 1.76], [2.5, 1.802], [3.4, 1.812], [4.3, 1.785], [4.38, 1.75, 1], [4.46, 1.02]], cowl: 1, head: 1.76, rh: 4.34, rb: 4.45, tum: .2, nf: 2.9, df: .8, nr: 5.5, dr: .22, rad: .075, bowR: 0, sec: SEC_VAN,
    tail: [[0, .04], [.1, .01], [.2, 0], [.3, .005], [.36, .03], [1, .04]], gl: [2.36, .02], pil: [], doors: [1.32, 2.4], headlamp: lampF(.5, .66, [[0, .64], [.5, .66], [1, .78]], [[0, .8], [.5, .9], [1, .94]]), tail2: lampF(.88, 4.4, [[0, .44], [1, .44]], [[0, .98], [1, .98]]), grille: { x: .46, lo: .64, hi: .8, slats: 2 }, intake: { x: .66, lo: .1, hi: .34 }, plate: [.46, .48],
  },
  { // box van, cab only; the box is added below
    L: 6.6, W: 2.0, wb: 3.95, fo: 1.0, R: .35, tw: .235, arch: .415, clad: .14, van: true, box: true, cut: 2.25, wheel: 'steel', lo: vanLo, belt: [[0, 1], [.3, 1.13], [.8, 1.21], [1.1, 1.24], [2, 1.25], [6.6, 1.25]],
    top: [[.13, 1], [.35, 1.18], [.62, 1.27, 1], [1.4, 2.0], [1.7, 2.13], [2.2, 2.17], [6.4, 2.17], [6.6, 1.25]], cowl: .62, head: 1.4, rh: 2.25, rb: 2.3, tum: .1, nf: 3.2, df: .85, nr: 6, dr: .2, rad: .09, bowR: 0, sec: SEC_VAN,
    gl: [1.98, .02], pil: [], doors: [1.02, 2.06], headlamp: lampF(.64, .62, [[0, .6], [.5, .62], [1, .74]], [[0, .8], [.5, .92], [1, .96]]), tail2: lampF(.9, 6.4, [[0, .42], [1, .42]], [[0, .98], [1, .98]]), grille: { x: .58, lo: .52, hi: .76, slats: 3 }, intake: { x: .6, lo: .1, hi: .32 }, plate: [.42, .46],
  },
];

/** Greys, black, white, blue, silver, red: about the UK car park. Linear. */
const PAINTS: RGB[] = [
  [.055, .058, .062], [.095, .1, .105], [.04, .042, .046], [.16, .165, .17], [.008, .008, .009], [.007, .007, .009], [.01, .01, .011], [.7, .7, .68], [.68, .69, .69], [.62, .63, .62],
  [.4, .41, .42], [.34, .35, .36], [.012, .022, .055], [.016, .035, .09], [.03, .07, .15], [.26, .012, .012], [.12, .008, .012], [.012, .03, .022], [.2, .18, .14],
];
const VAN_PAINTS: RGB[] = [[.72, .72, .7], [.7, .7, .69], [.71, .71, .69], [.68, .68, .66], [.73, .73, .71], [.38, .39, .4], [.06, .063, .067], [.014, .03, .075], [.22, .012, .012]];

export const PROPS: PropLib = {
  'parked-car': { variants: CARS.length, far: [15, 50, 260], paints: PAINTS, build: (g, lod, v) => buildCar(g, CARS[v % CARS.length], lod, 1 + v % 4) },
  'parked-van': { variants: VANS.length, far: [18, 60, 320], paints: VAN_PAINTS, build: (g, lod, v) => buildCar(g, VANS[v % VANS.length], lod, 1 + v % 4) },
};
/** Lab only: all bodies side on, and one body from five sides at once. */
export const LAB: Record<string, (g: Geo, lod: Lod, variant: number) => void> = {
  sides: (g, lod, v) => [...CARS, ...VANS].forEach((c, i) => { if (Math.floor(i / 8) !== v) return; const k = i % 8; g.push().move((k % 2) * 6.4, Math.floor(k / 2) * (v ? 3 : 2.1), 0).rotY(-HP); buildCar(g, c, lod, 1); g.pop(); }),
  street: (g, lod, v) => { let z = 0; [2, 0, 3, 10, 6, 1, 5, 9, 8, 4, 7].slice(v * 4, v * 4 + 4).forEach((k, i) => { const c = [...CARS, ...VANS][k]; baked = k > 9 ? VAN_PAINTS[0] : PAINTS[[1, 7, 4, 0, 13, 10, 5, 15, 2, 8, 3][(i + v * 4) % 11]]; g.push().move(0, 0, z - c.L / 2); buildCar(g, c, lod, 1 + k % 4); g.pop(); z -= c.L + .9; baked = null; }); },
  turn: (g, lod, v) => ([[0, 0, 35], [5.4, 0, 215], [-.6, 1, -90], [4, 1, 0], [6.6, 1, 180]] as const).forEach(([x, y, a]) => { const c = [...CARS, ...VANS][v]; g.push().move(x, y * (c.van ? 3 : 2.1), y ? -1 : 0).rotY(a * Math.PI / 180); buildCar(g, c, lod, 1); g.pop(); }),
};
