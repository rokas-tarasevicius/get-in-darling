/** Flat geometry for things that follow lines: paths, oriented boxes, and "how far can I go before I hit that". */

export interface PathPoint { x: number; y: number; z: number; /** Heading of travel. */ h: number; /** Segment index, a good `hint` for the next call. */ i: number }
export const pathPoint = (): PathPoint => ({ x: 0, y: 0, z: 0, h: 0, i: 0 });

/** A line in the direction of travel with distance along it. Duplicate points are dropped, so every segment has a length. */
export class Path {
  readonly n: number;
  readonly x: Float64Array; readonly y: Float64Array; readonly z: Float64Array;
  /** Distance from the start to each point. */ readonly s: Float64Array;
  /** Unit direction of segment i, from point i to i + 1. */ readonly dx: Float64Array; readonly dz: Float64Array;
  readonly len: number;

  constructor(pts: ArrayLike<number>) {
    const m = Math.floor(pts.length / 3);
    const keep: number[] = [];
    for (let i = 0; i < m; i++) {
      if (keep.length) {
        const j = keep[keep.length - 1];
        if (Math.hypot(pts[i * 3] - pts[j * 3], pts[i * 3 + 2] - pts[j * 3 + 2]) < 0.02) continue;
      }
      keep.push(i);
    }
    // A path always has at least one real segment, however broken the input.
    const n = Math.max(2, keep.length);
    this.n = n;
    this.x = new Float64Array(n); this.y = new Float64Array(n); this.z = new Float64Array(n); this.s = new Float64Array(n);
    this.dx = new Float64Array(n); this.dz = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      const i = keep[Math.min(k, keep.length - 1)] ?? 0;
      this.x[k] = pts[i * 3] ?? 0; this.y[k] = pts[i * 3 + 1] ?? 0; this.z[k] = pts[i * 3 + 2] ?? 0;
    }
    if (keep.length < 2) this.z[1] = this.z[0] - 0.05;
    for (let k = 0; k < n - 1; k++) {
      const ex = this.x[k + 1] - this.x[k], ez = this.z[k + 1] - this.z[k], l = Math.hypot(ex, ez);
      this.dx[k] = ex / l; this.dz[k] = ez / l; this.s[k + 1] = this.s[k] + l;
    }
    this.dx[n - 1] = this.dx[n - 2]; this.dz[n - 1] = this.dz[n - 2];
    this.len = this.s[n - 1];
  }

  private bounds: readonly [number, number, number, number] | null = null;
  /** Smallest and largest x, then z. */
  get box(): readonly [number, number, number, number] {
    if (this.bounds) return this.bounds; let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (let i = 0; i < this.n; i++) { const x = this.x[i], z = this.z[i]; if (x < a) a = x; if (x > b) b = x; if (z < c) c = z; if (z > d) d = z; } return (this.bounds = [a, b, c, d]);
  }

  /** Segment holding distance `s`. Walks from `hint`, so keep it close. */
  seg(s: number, hint = 0): number {
    let i = hint < 0 ? 0 : hint > this.n - 2 ? this.n - 2 : hint;
    while (i < this.n - 2 && s > this.s[i + 1]) i++;
    while (i > 0 && s < this.s[i]) i--;
    return i;
  }

  /** Point at distance `s`; runs straight on past either end. */
  at(s: number, out: PathPoint, hint = 0): PathPoint {
    const i = this.seg(s, hint), u = s - this.s[i];
    out.x = this.x[i] + this.dx[i] * u; out.z = this.z[i] + this.dz[i] * u;
    const l = this.s[i + 1] - this.s[i], f = u < 0 ? 0 : u > l ? 1 : u / l;
    out.y = this.y[i] + (this.y[i + 1] - this.y[i]) * f;
    out.h = Math.atan2(this.dx[i], -this.dz[i]);
    out.i = i;
    return out;
  }

  /** Distance along the path nearest to a point, searching `back` metres behind and `ahead` metres past `s`. */
  project(px: number, pz: number, s: number, back: number, ahead: number, hint = 0): number {
    const i0 = this.seg(s - back, hint), i1 = this.seg(s + ahead, i0);
    let best = Infinity, bs = s;
    for (let i = i0; i <= i1; i++) {
      const l = this.s[i + 1] - this.s[i];
      let u = (px - this.x[i]) * this.dx[i] + (pz - this.z[i]) * this.dz[i];
      if (u < 0) u = 0; else if (u > l) u = l;
      const ex = px - this.x[i] - this.dx[i] * u, ez = pz - this.z[i] - this.dz[i] * u, d = ex * ex + ez * ez;
      if (d < best) { best = d; bs = this.s[i] + u; }
    }
    return bs;
  }

  /** Like `project`, but keeps counting past either end, so something beyond the end is not mistaken for something at it. */
  measure(px: number, pz: number, s: number, back: number, ahead: number): number {
    const at = this.project(px, pz, s, back, ahead), n = this.n - 1;
    if (at >= this.len - 1e-6) return at + Math.max(0, (px - this.x[n]) * this.dx[n] + (pz - this.z[n]) * this.dz[n]);
    return at <= 1e-6 ? at + Math.min(0, (px - this.x[0]) * this.dx[0] + (pz - this.z[0]) * this.dz[0]) : at;
  }

  /** Signed distance of a point from the path at `s`: right of travel is positive. */
  lateral(px: number, pz: number, s: number, hint = 0): number {
    const i = this.seg(s, hint);
    return (px - this.x[i]) * -this.dz[i] + (pz - this.z[i]) * this.dx[i];
  }
}

/** Metres along a line of x,y,z triples to the point nearest to a place, without building a `Path` for it. */
export const along = (p: ArrayLike<number>, x: number, z: number): number => {
  let best = Infinity, at = 0, s = 0; for (let i = 3; i < p.length; i += 3) { const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz) || 1e-9, u = Math.max(0, Math.min(l, ((x - p[i - 3]) * dx + (z - p[i - 1]) * dz) / l)), d = Math.hypot(x - p[i - 3] - (dx / l) * u, z - p[i - 1] - (dz / l) * u); if (d < best) { best = d; at = s + u; } s += l; } return at;
};

/**
 * Gap between two boxes along their best separating direction. Positive means clear by that much (a lower bound on the
 * true distance), negative is how deep they overlap. Boxes are centre, heading, half length and half width.
 */
export const boxGap = (
  ax: number, az: number, ah: number, al: number, aw: number,
  bx: number, bz: number, bh: number, bl: number, bw: number,
): number => {
  const afx = Math.sin(ah), afz = -Math.cos(ah), bfx = Math.sin(bh), bfz = -Math.cos(bh);
  const dx = bx - ax, dz = bz - az;
  const c = Math.abs(afx * bfx + afz * bfz), s = Math.abs(afx * bfz - afz * bfx);
  // Axis along a, across a, along b, across b.
  let g = Math.abs(dx * afx + dz * afz) - al - bl * c - bw * s;
  let t = Math.abs(-dx * afz + dz * afx) - aw - bl * s - bw * c; if (t > g) g = t;
  t = Math.abs(dx * bfx + dz * bfz) - bl - al * c - aw * s; if (t > g) g = t;
  t = Math.abs(-dx * bfz + dz * bfx) - bw - al * s - aw * c; if (t > g) g = t;
  return g;
};

/** Distance from a point to a box, 0 inside. */
export const pointBox = (px: number, pz: number, bx: number, bz: number, bh: number, bl: number, bw: number): number => {
  const fx = Math.sin(bh), fz = -Math.cos(bh), dx = px - bx, dz = pz - bz;
  const u = Math.abs(dx * fx + dz * fz) - bl, v = Math.abs(-dx * fz + dz * fx) - bw;
  return u <= 0 ? Math.max(0, v) : v <= 0 ? u : Math.hypot(u, v);
};

// Scratch polygon for clipping. A box cut by three half-planes has at most seven corners.
const cu = new Float64Array(16), cv = new Float64Array(16), du = new Float64Array(16), dv = new Float64Array(16);
const clip = (n: number, a: number, b: number, c: number, su: Float64Array, sv: Float64Array, tu: Float64Array, tv: Float64Array): number => {
  // Keep the side where a*u + b*v <= c.
  let m = 0;
  for (let i = 0; i < n; i++) {
    const j = i + 1 === n ? 0 : i + 1;
    const p = a * su[i] + b * sv[i] - c, q = a * su[j] + b * sv[j] - c;
    if (p <= 0) { tu[m] = su[i]; tv[m++] = sv[i]; }
    if ((p < 0 && q > 0) || (p > 0 && q < 0)) { const f = p / (p - q); tu[m] = su[i] + (su[j] - su[i]) * f; tv[m++] = sv[i] + (sv[j] - sv[i]) * f; }
  }
  return m;
};

/**
 * The strip of road a vehicle is about to drive over: a line of points and a half width. `reach` answers the only
 * question that matters: how far along it can I go before I touch that box?
 */
export class Corridor {
  n = 0; readonly max: number;
  readonly x: Float64Array; readonly y: Float64Array; readonly z: Float64Array; readonly s: Float64Array;
  private readonly ux: Float64Array; private readonly uz: Float64Array;
  constructor(max = 64) { this.max = max; this.x = new Float64Array(max); this.y = new Float64Array(max); this.z = new Float64Array(max); this.s = new Float64Array(max); this.ux = new Float64Array(max); this.uz = new Float64Array(max); }

  clear(): void { this.n = 0; }
  /** Adds a point; `s` along the corridor is worked out here. Points closer than 5 cm are ignored. */
  add(x: number, y: number, z: number): boolean {
    const n = this.n;
    if (n >= this.max) return false;
    if (n) {
      const ex = x - this.x[n - 1], ez = z - this.z[n - 1], l = Math.hypot(ex, ez);
      if (l < 0.05) return true;
      this.ux[n - 1] = ex / l; this.uz[n - 1] = ez / l; this.s[n] = this.s[n - 1] + l;
    } else this.s[0] = 0;
    this.x[n] = x; this.y[n] = y; this.z[n] = z; this.n = n + 1;
    return true;
  }
  get length(): number { return this.n ? this.s[this.n - 1] : 0; }

  /** Distance along the corridor to the first touch, or Infinity. `half` is my half width plus the margin I want. Boxes on another level are ignored. */
  reach(half: number, bx: number, by: number, bz: number, bh: number, bl: number, bw: number, limit = Infinity): number {
    const fx = Math.sin(bh), fz = -Math.cos(bh), r = Math.hypot(bl, bw) + half;
    for (let i = 0; i < this.n - 1; i++) {
      const s0 = this.s[i]; if (s0 > limit) return Infinity;
      const l = this.s[i + 1] - s0, ux = this.ux[i], uz = this.uz[i], ex = bx - this.x[i], ez = bz - this.z[i];
      const u = ex * ux + ez * uz, v = -ex * uz + ez * ux;
      if (v > r || v < -r || u < -r || u > l + r || Math.abs(by - this.y[i]) > 2.8) continue;
      // Box corners in the frame of this piece of road.
      const c = fx * ux + fz * uz, d = -fx * uz + fz * ux, au = c * bl, av = d * bl, pu = -d * bw, pv = c * bw;
      cu[0] = u + au + pu; cv[0] = v + av + pv; cu[1] = u + au - pu; cv[1] = v + av - pv;
      cu[2] = u - au - pu; cv[2] = v - av - pv; cu[3] = u - au + pu; cv[3] = v - av + pv;
      let m = clip(4, 0, 1, half, cu, cv, du, dv); if (!m) continue;
      m = clip(m, 0, -1, half, du, dv, cu, cv); if (!m) continue;
      m = clip(m, 1, 0, l, cu, cv, du, dv); if (!m) continue;
      let lo = Infinity, hi = -Infinity;
      for (let k = 0; k < m; k++) { if (du[k] < lo) lo = du[k]; if (du[k] > hi) hi = du[k]; }
      if (hi < 0) continue;
      return s0 + Math.max(0, lo);
    }
    return Infinity;
  }

  /** The same for a round thing, such as a person. */
  reachCircle(half: number, px: number, py: number, pz: number, r: number, limit = Infinity): number {
    const w = half + r;
    for (let i = 0; i < this.n - 1; i++) {
      const s0 = this.s[i]; if (s0 > limit) return Infinity;
      const l = this.s[i + 1] - s0, ex = px - this.x[i], ez = pz - this.z[i], ux = this.ux[i], uz = this.uz[i];
      const v = -ex * uz + ez * ux; if (v > w || v < -w) continue;
      const u = ex * ux + ez * uz; if (u < -r || u > l + r || Math.abs(py - this.y[i]) > 2.8) continue;
      return s0 + Math.max(0, u - r);
    }
    return Infinity;
  }

  /** Direction of travel `s` metres in, as a unit vector. */
  dirAt(s: number, out: { x: number; z: number }): void {
    let i = 0;
    while (i < this.n - 2 && this.s[i + 1] < s) i++;
    out.x = this.ux[i] ?? 0; out.z = this.uz[i] ?? -1;
  }
}

/** True when the point is inside the ring of x,z pairs. */
export const inRing = (ring: ArrayLike<number>, x: number, z: number): boolean => {
  let inside = false;
  const n = ring.length >> 1;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = ring[i * 2], zi = ring[i * 2 + 1], xj = ring[j * 2], zj = ring[j * 2 + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};

/** Does something with this outline stand in a box, or the box in it? */
export const inBox = (ring: ArrayLike<number>, x: number, z: number, h: number, hl: number, hw: number): boolean => {
  const s = Math.sin(h), c = -Math.cos(h), n = ring.length; let a0 = (ring[n - 2] - x) * s + (ring[n - 1] - z) * c, b0 = (ring[n - 1] - z) * s - (ring[n - 2] - x) * c;
  for (let i = 0; i < n; i += 2) {
    const a1 = (ring[i] - x) * s + (ring[i + 1] - z) * c, b1 = (ring[i + 1] - z) * s - (ring[i] - x) * c; let lo = 0, hi = 1;
    for (let k = 0; k < 2; k++) { const p = k ? b0 : a0, d = (k ? b1 : a1) - p, m = k ? hw : hl; if (Math.abs(d) < 1e-9) { if (Math.abs(p) > m) hi = -1; continue; } const t0 = (-m - p) / d, t1 = (m - p) / d; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1)); }
    if (lo < hi) return true; a0 = a1; b0 = b1;
  }
  return inRing(ring, x, z);
};

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 0 below `lo`, 1 above `hi`, smooth between. */
export const smooth = (lo: number, hi: number, v: number): number => { const t = clamp((v - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t); };
