import { hyp } from './rng';
import earcut from 'earcut';
import { K, LAYER, MATS, ON, type LayerName, type MatDef, type MatName, type OnClass, type RGB } from './mats';

/**
 * Growable mesh in the one vertex format every static thing in the city uses. Pure TypeScript: runs in workers.
 *
 * position f32x3 | normal i8x4n | uv f32x2 (metres, or 0-1 for atlases) | color u8x4n (sqrt tint / 1.5, a = baked occlusion)
 * aMat u8x4 [layer or K, roughness x128, metal x255, dirt x255] | aExt u8x4 [flood light, flags, spare, spare] | aSlot u16x2 [building slot, spare]
 *
 * Local axes: x right, y up, z towards the viewer. `push` stacks transforms.
 */
export interface MeshOut { position: Float32Array; normal: Int8Array; uv: Float32Array; color: Uint8Array; aMat: Uint8Array; aExt: Uint8Array; aSlot: Uint16Array; /** Only where something wears a photograph: the number of its wall (0 for none) and its part in it, see `PART`. */ aSkin?: Uint16Array; index: Uint32Array }
/** What a surface does where its wall wears a photograph. */
export const PART = { /** Takes its colour from the photograph if it faces the street. */ wall: 0, /** A pane in front of a drawn shop: the photograph by day, gone when the lamps are on. */ pane: 1, /** Never. */ none: 2 } as const;

export const byte = (v: number): number => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + .5) | 0);
/** Linear colour (0 to 1.5) to the stored byte. */
export const tintByte = (v: number): number => byte(Math.sqrt(Math.max(0, v) / 1.5));

type V3 = readonly [number, number, number];
type V2 = readonly [number, number];
/** Faces for `box`. */
export const F = { px: 1, nx: 2, py: 4, ny: 8, pz: 16, nz: 32, all: 63, front: 16 | 4 | 8 | 1 | 2 } as const;

export class Geo {
  nv = 0; ni = 0;
  private cv: number; private ci: number;
  pos: Float32Array; nrm: Int8Array; uvs: Float32Array; col: Uint8Array; mt: Uint8Array; ext: Uint8Array; slt: Uint16Array; idx: Uint32Array;
  private skn: Uint16Array | null = null; private wall0 = 0; private part0 = 0;
  /** From here on everything belongs to wall `id`, which may wear a photograph. 0 ends it. */ wear(id: number, part: number = PART.wall): this { if (id && !this.skn) this.skn = new Uint16Array(this.cv * 2); this.wall0 = id; this.part0 = part; return this; }
  part(p: number): this { this.part0 = p; return this; }
  /** Does what is drawn now belong to a wall with a photograph? */ get worn(): boolean { return this.wall0 > 0; }
  /** Current transform: columns X, Y, Z, origin. */
  m = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
  private stack: Float64Array<ArrayBuffer>[] = []; private depth = 0;
  private s = { r: 255, g: 255, b: 255, l: 0, ro: 128, me: 0, di: 0, e0: 0, e1: 0, e2: 0, e3: 0, slot: 0, slot2: 0 };
  /** Baked occlusion for the next vertices, 1 is open. */ ao = 1; /** The same for everything inside something, on top of `ao`: the back of a loggia. */ dim = 1;
  /** Added to metre uvs, so neighbours do not share the same bricks. */ uo = 0; vo = 0;

  constructor(verts = 2048) {
    this.cv = verts; this.ci = verts * 2;
    this.pos = new Float32Array(verts * 3); this.nrm = new Int8Array(verts * 4); this.uvs = new Float32Array(verts * 2); this.col = new Uint8Array(verts * 4);
    this.mt = new Uint8Array(verts * 4); this.ext = new Uint8Array(verts * 4); this.slt = new Uint16Array(verts * 2); this.idx = new Uint32Array(this.ci);
  }

  private growV(): void {
    this.cv *= 2;
    const g = <T extends Float32Array | Int8Array | Uint8Array | Uint16Array>(a: T, n: number): T => { const b = new (a.constructor as new (n: number) => T)(this.cv * n); b.set(a as never); return b; };
    this.pos = g(this.pos, 3); this.nrm = g(this.nrm, 4); this.uvs = g(this.uvs, 2); this.col = g(this.col, 4); this.mt = g(this.mt, 4); this.ext = g(this.ext, 4); this.slt = g(this.slt, 2); if (this.skn) this.skn = g(this.skn, 2);
  }

  // ---- material state -------------------------------------------------
  /** Any material by layer. */
  layer(name: LayerName, o: Omit<MatDef, 'layer'> = {}): this {
    const s = this.s, t = o.tint ?? [1, 1, 1];
    s.l = LAYER[name]; s.r = tintByte(t[0]); s.g = tintByte(t[1]); s.b = tintByte(t[2]);
    s.ro = Math.max(1, Math.min(255, Math.round((o.rough ?? 1) * 128))); s.me = byte(o.metal ?? 0); s.di = byte(o.dirt ?? .3); if (this.far) { s.slot = 0; this.far = false; } s.e0 = s.e1 = s.e2 = s.e3 = 0; s.slot2 = 0;
    return this;
  }
  /** A named material from `MATS`, optionally repainted. */
  mat(name: MatName, o: Omit<MatDef, 'layer'> = {}): this { const d: MatDef = MATS[name]; return this.layer(d.layer, { ...d, ...o }); }
  /** Architectural floodlight on the next vertices, 0 to 1 (Regent Street and friends at night). */
  flood(v: number): this { this.s.e0 = byte(v); return this; }
  /** Deep joints cut into the next wall, `course` metres apart; `blocks` cuts the upright ones as well. Keep the wall material set before this. */ joints(course: number, blocks = false): this { const s = this.s, v = Math.max(1, Math.min(65535, Math.round(course * 8192))); s.e1 = blocks ? 2 : 0; s.e2 = v >> 8; s.e3 = v & 255; return this; }
  /** Light source. `power` 1 is about as bright as a lit shop window, 10 a bare lamp seen directly, 40 a lamp head. */
  emit(color: RGB, power: number, on: OnClass = 'always', hours = 0): this {
    const s = this.s; s.l = K.EMIT; s.r = tintByte(color[0]); s.g = tintByte(color[1]); s.b = tintByte(color[2]);
    s.ro = byte(Math.sqrt(Math.min(1, power / 64))); s.me = ON[on]; s.di = 0; s.e0 = s.e1 = s.e2 = s.e3 = 0; s.slot2 = hours; return this;
  }
  /** Dark glass that only reflects. */
  glass(tint: RGB = [.02, .024, .026], rough = .05): this { const s = this.s; s.l = K.GLASS; s.r = tintByte(tint[0]); s.g = tintByte(tint[1]); s.b = tintByte(tint[2]); s.ro = byte(rough); s.me = 0; s.di = 40; s.e0 = s.e1 = s.e2 = s.e3 = 0; return this; }
  /** Raw state for special surfaces. */
  raw(l: number, y: number, z: number, w: number, color: readonly [number, number, number], e0 = 0, e1 = 0, e2 = 0, e3 = 0, slot2 = 0): this {
    const s = this.s; s.l = l; s.ro = y; s.me = z; s.di = w; s.r = tintByte(color[0]); s.g = tintByte(color[1]); s.b = tintByte(color[2]); s.e0 = e0; s.e1 = e1; s.e2 = e2; s.e3 = e3; s.slot2 = slot2; return this;
  }
  /** Far walls: the shader draws a grid of windows, sizes in 1/32 m, share of the bay in 1/200. Keep the wall material set before this. */ setFacade(bay: number, storey: number, share: number, seed: number): this { const s = this.s; s.e0 = 0; s.e1 = 128; s.e2 = bay; s.e3 = storey; s.slot = share; s.slot2 = seed; this.far = true; return this; } /** The slot holds a share of glass, not a slot. */ private far = false;
  /** Vertices that take the instance's paint colour (car bodies, doors). */ paint(on: boolean): this { this.pnt = on ? 1 : 0; return this; }
  private pnt = 0;
  slot(id: number): this { this.s.slot = id; return this; }
  dirt(v: number): this { this.s.di = byte(v); return this; }

  // ---- transforms -----------------------------------------------------
  push(): this { (this.stack[this.depth++] ??= new Float64Array(12)).set(this.m); return this; }
  pop(): this { if (this.depth) this.m.set(this.stack[--this.depth]); return this; }
  /** Set the whole frame: a wall whose x axis runs along (tx, tz), y up, z outwards. */
  wall(ox: number, oy: number, oz: number, tx: number, tz: number): this { const m = this.m; m[0] = tx; m[1] = 0; m[2] = tz; m[3] = 0; m[4] = 1; m[5] = 0; m[6] = -tz; m[7] = 0; m[8] = tx; m[9] = ox; m[10] = oy; m[11] = oz; return this; }
  move(x: number, y: number, z: number): this { const m = this.m; for (let k = 0; k < 3; k++) m[9 + k] += m[k] * x + m[3 + k] * y + m[6 + k] * z; return this; }
  private rot(a: number, b: number, t: number): this { const m = this.m, c = Math.cos(t), s = Math.sin(t); for (let k = 0; k < 3; k++) { const p = m[a + k], q = m[b + k]; m[a + k] = p * c + q * s; m[b + k] = q * c - p * s; } return this; }
  /** Radians. Positive turns +z towards +x. */ rotY(t: number): this { return this.rot(6, 0, t); }
  rotX(t: number): this { return this.rot(3, 6, t); }
  rotZ(t: number): this { return this.rot(0, 3, t); }
  scale(x: number, y = x, z = x): this { const m = this.m; for (let k = 0; k < 3; k++) { m[k] *= x; m[3 + k] *= y; m[6 + k] *= z; } return this; }

  // ---- primitives -----------------------------------------------------
  /** One vertex in local space. Returns its index. */
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, ao = this.ao): number {
    if (this.nv >= this.cv) this.growV();
    const i = this.nv++, m = this.m, s = this.s, p = i * 3, q = i * 4;
    this.pos[p] = m[0] * x + m[3] * y + m[6] * z + m[9]; this.pos[p + 1] = m[1] * x + m[4] * y + m[7] * z + m[10]; this.pos[p + 2] = m[2] * x + m[5] * y + m[8] * z + m[11];
    let a = m[0] * nx + m[3] * ny + m[6] * nz, b = m[1] * nx + m[4] * ny + m[7] * nz, c = m[2] * nx + m[5] * ny + m[8] * nz;
    const l = 127 / (Math.sqrt(a * a + b * b + c * c) || 1); a *= l; b *= l; c *= l;
    this.nrm[q] = a < 0 ? a - .5 : a + .5; this.nrm[q + 1] = b < 0 ? b - .5 : b + .5; this.nrm[q + 2] = c < 0 ? c - .5 : c + .5; /* cut off by the array, so this rounds */
    this.uvs[i * 2] = u; this.uvs[i * 2 + 1] = v;
    this.col[q] = s.r; this.col[q + 1] = s.g; this.col[q + 2] = s.b; this.col[q + 3] = byte(ao * this.dim);
    this.mt[q] = s.l; this.mt[q + 1] = s.ro; this.mt[q + 2] = s.me; this.mt[q + 3] = s.di;
    this.ext[q] = s.e0; this.ext[q + 1] = s.e1 | this.pnt; this.ext[q + 2] = s.e2; this.ext[q + 3] = s.e3;
    this.slt[i * 2] = s.slot; this.slt[i * 2 + 1] = s.slot2; if (this.skn) { this.skn[i * 2] = this.wall0; this.skn[i * 2 + 1] = this.part0; }
    return i;
  }
  tri(a: number, b: number, c: number): void {
    if (this.ni + 3 > this.ci) { this.ci *= 2; const n = new Uint32Array(this.ci); n.set(this.idx); this.idx = n; }
    this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c;
  }
  private q(a: number, b: number, c: number, d: number): void { this.tri(a, b, c); this.tri(a, c, d); }

  /** Wall-facing rectangle (towards +z). `aoB`/`aoT` shade the bottom and top edge. */
  rect(x0: number, y0: number, x1: number, y1: number, z = 0, aoB = this.ao, aoT = aoB): void {
    if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4) return;
    const { uo, vo } = this;
    this.q(this.v(x0, y0, z, 0, 0, 1, x0 + uo, y0 + vo, aoB), this.v(x1, y0, z, 0, 0, 1, x1 + uo, y0 + vo, aoB), this.v(x1, y1, z, 0, 0, 1, x1 + uo, y1 + vo, aoT), this.v(x0, y1, z, 0, 0, 1, x0 + uo, y1 + vo, aoT));
  }
  /** Same, with explicit 0-1 atlas uvs (u0,v0 bottom left). */
  rectUV(x0: number, y0: number, x1: number, y1: number, z: number, u0: number, v0: number, u1: number, v1: number): void {
    this.q(this.v(x0, y0, z, 0, 0, 1, u0, v0), this.v(x1, y0, z, 0, 0, 1, u1, v0), this.v(x1, y1, z, 0, 0, 1, u1, v1), this.v(x0, y1, z, 0, 0, 1, u0, v1));
  }
  /** Horizontal rectangle facing up (or down). */
  flat(x0: number, z0: number, x1: number, z1: number, y: number, up = true, ao0 = this.ao, ao1 = ao0): void {
    const n = up ? 1 : -1, { uo, vo } = this;
    const a = this.v(x0, y, z0, 0, n, 0, x0 + uo, -z0 + vo, ao0), b = this.v(x1, y, z0, 0, n, 0, x1 + uo, -z0 + vo, ao0), c = this.v(x1, y, z1, 0, n, 0, x1 + uo, -z1 + vo, ao1), d = this.v(x0, y, z1, 0, n, 0, x0 + uo, -z1 + vo, ao1);
    if (up === z1 > z0) this.q(d, c, b, a); else this.q(a, b, c, d);
  }
  /** Rectangle in the y-z plane facing +x (or -x). */
  side(z0: number, y0: number, z1: number, y1: number, x: number, right = true, ao0 = this.ao, ao1 = ao0): void {
    const n = right ? 1 : -1, { uo, vo } = this;
    const a = this.v(x, y0, z0, n, 0, 0, z0 + uo, y0 + vo, ao0), b = this.v(x, y0, z1, n, 0, 0, z1 + uo, y0 + vo, ao1), c = this.v(x, y1, z1, n, 0, 0, z1 + uo, y1 + vo, ao1), d = this.v(x, y1, z0, n, 0, 0, z0 + uo, y1 + vo, ao0);
    if (right === z1 > z0) this.q(d, c, b, a); else this.q(a, b, c, d);
  }
  /** Box from (x0,y0,z0) to (x1,y1,z1). `faces` is a mask of `F`. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, faces: number = F.all): void {
    if (faces & F.pz) this.rect(x0, y0, x1, y1, z1);
    if (faces & F.nz) { this.push().move(x1, 0, z0).rotY(Math.PI); const u = this.uo; this.uo = u + x0; this.rect(0, y0, x1 - x0, y1, 0); this.uo = u; this.pop(); }
    if (faces & F.py) this.flat(x0, z0, x1, z1, y1, true);
    if (faces & F.ny) this.flat(x0, z0, x1, z1, y0, false);
    if (faces & F.px) this.side(z0, y0, z1, y1, x1, true);
    if (faces & F.nx) this.side(z0, y0, z1, y1, x0, false);
  }
  /** Box with chamfered edges: catches a highlight like a real object. `b` is the chamfer in metres. */
  bevel(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, b = .01, bottom = false): void {
    const xs = [x0, x1], ys = [y0, y1], zs = [z0, z1], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    const P = (i: number, j: number, k: number, ax: number): V3 => [ax === 0 ? xs[i] : xs[i] + (i ? -b : b), ax === 1 ? ys[j] : ys[j] + (j ? -b : b), ax === 2 ? zs[k] : zs[k] + (k ? -b : b)];
    const poly = (p: V3[]): void => { // faces outwards from the centre
      const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], w = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const out = n[0] * (p[0][0] - cx) + n[1] * (p[0][1] - cy) + n[2] * (p[0][2] - cz);
      this.poly(out < 0 ? p.slice().reverse() : p);
    };
    for (let ax = 0; ax < 3; ax++) for (let s = 0; s < 2; s++) {
      if (ax === 1 && s === 0 && !bottom) continue;
      const c = (a: number, d: number): V3 => (ax === 0 ? P(s, a, d, 0) : ax === 1 ? P(a, s, d, 1) : P(a, d, s, 2)); poly([c(0, 0), c(1, 0), c(1, 1), c(0, 1)]);
    }
    for (let ax = 0; ax < 3; ax++) for (let a = 0; a < 2; a++) for (let d = 0; d < 2; d++) { // 12 edges along axis `ax`
      const A = (ax + 1) % 3, B = (ax + 2) % 3, id = (e: number): [number, number, number] => { const r: [number, number, number] = [0, 0, 0]; r[ax] = e; r[A] = a; r[B] = d; return r; };
      const i0 = id(0), i1 = id(1);
      poly([P(...i0, A), P(...i1, A), P(...i1, B), P(...i0, B)]);
    }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) poly([P(i, j, k, 0), P(i, j, k, 1), P(i, j, k, 2)]);
  }
  /** Flat convex polygon, counter-clockwise seen from its front. Metre uvs on the dominant plane. */
  poly(p: readonly V3[], uv?: readonly V2[]): void {
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
    const l = hyp(nx, ny, nz); if (l < 1e-10) return; nx /= l; ny /= l; nz /= l;
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), { uo, vo } = this;
    const id = p.map((q, i) => { const t: V2 = uv ? uv[i] : az >= ax && az >= ay ? [q[0] + uo, q[1] + vo] : ax >= ay ? [q[2] + uo, q[1] + vo] : [q[0] + uo, -q[2] + vo]; return this.v(q[0], q[1], q[2], nx, ny, nz, t[0], t[1]); });
    for (let i = 1; i + 1 < id.length; i++) this.tri(id[0], id[i], id[i + 1]);
  }
  /** Sweep a profile of [z, y] points (bottom to top, bulging towards +z) along x. For cornices, sills, skirtings. `caps` closes the ends against z = 0. */
  profile(pts: readonly V2[], x0: number, x1: number, caps = true, smooth = false, aoB = this.ao, aoT = aoB): void {
    const n = pts.length, L: number[] = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const nor = pts.slice(1).map((p, i) => { const dz = p[0] - pts[i][0], dy = p[1] - pts[i][1], l = hyp(dz, dy) || 1; return [dy / l, -dz / l] as const; });
    const { uo, vo } = this, y0 = pts[0][1];
    for (let i = 0; i + 1 < n; i++) {
      const a = pts[i], b = pts[i + 1], m = nor[i], k0 = smooth && i > 0 ? nor[i - 1] : m, k1 = smooth && i + 2 < n ? nor[i + 1] : m;
      const na = [m[0] + k0[0], m[1] + k0[1]], nb = [m[0] + k1[0], m[1] + k1[1]], sa = aoB + (aoT - aoB) * L[i] / L[n - 1], sb = aoB + (aoT - aoB) * L[i + 1] / L[n - 1];
      this.q(this.v(x0, a[1], a[0], 0, na[1], na[0], x0 + uo, y0 + L[i] + vo, sa), this.v(x1, a[1], a[0], 0, na[1], na[0], x1 + uo, y0 + L[i] + vo, sa), this.v(x1, b[1], b[0], 0, nb[1], nb[0], x1 + uo, y0 + L[i + 1] + vo, sb), this.v(x0, b[1], b[0], 0, nb[1], nb[0], x0 + uo, y0 + L[i + 1] + vo, sb));
    }
    if (caps) {
      const ring: V2[] = [...pts]; if (ring[n - 1][0] > 1e-4) ring.push([0, ring[n - 1][1]]); if (ring[0][0] > 1e-4) ring.push([0, ring[0][1]]);
      const t = earcut(ring.flatMap((p) => [p[0], p[1]]));
      for (const [x, s] of [[x0, -1], [x1, 1]] as const) { const id = ring.map((p) => this.v(x, p[1], p[0], s, 0, 0, p[0] + uo, p[1] + vo)); for (let i = 0; i < t.length; i += 3) this.face(id[t[i]], id[t[i + 1]], id[t[i + 2]], s, 0, 0); }
    }
  }
  /** Triangle wound to face a local direction. */
  private face(a: number, b: number, c: number, nx: number, ny: number, nz: number): void {
    const p = this.pos, m = this.m, ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], wx = p[c * 3] - p[a * 3], wy = p[c * 3 + 1] - p[a * 3 + 1], wz = p[c * 3 + 2] - p[a * 3 + 2];
    const X = m[0] * nx + m[3] * ny + m[6] * nz, Y = m[1] * nx + m[4] * ny + m[7] * nz, Z = m[2] * nx + m[5] * ny + m[8] * nz;
    if ((uy * wz - uz * wy) * X + (uz * wx - ux * wz) * Y + (ux * wy - uy * wx) * Z >= 0) this.tri(a, b, c); else this.tri(a, c, b);
  }
  /** Flat outline of [x, y] points (any winding, may be concave) extruded from z0 to z1. Front face at z1, back only if asked. */
  prism(outline: readonly V2[], z0: number, z1: number, back = false, sides = true): void {
    let area = 0; const n = outline.length; for (let i = 0; i < n; i++) { const a = outline[i], b = outline[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const o = area < 0 ? outline.slice().reverse() : outline, t = earcut(o.flatMap((p) => [p[0], p[1]])), { uo, vo } = this;
    const f = o.map((p) => this.v(p[0], p[1], z1, 0, 0, 1, p[0] + uo, p[1] + vo)); for (let i = 0; i < t.length; i += 3) this.face(f[t[i]], f[t[i + 1]], f[t[i + 2]], 0, 0, 1);
    if (back) { const b = o.map((p) => this.v(p[0], p[1], z0, 0, 0, -1, p[0] + uo, p[1] + vo)); for (let i = 0; i < t.length; i += 3) this.face(b[t[i]], b[t[i + 1]], b[t[i + 2]], 0, 0, -1); }
    if (sides) for (let i = 0; i < n; i++) { const a = o[i], b = o[(i + 1) % n]; this.poly([[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]]); }
  }
  /** Turned shape: [radius, y] points from bottom to top round the local y axis at (cx, cz). */
  lathe(pts: readonly V2[], n = 12, cx = 0, cz = 0, smooth = true): void {
    const { uo, vo } = this; let L = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [r0, y0] = pts[i], [r1, y1] = pts[i + 1], len = hyp(r1 - r0, y1 - y0); if (len < 1e-6) continue;
      const nr = (y1 - y0) / len, ny = -(r1 - r0) / len, id: number[] = [], R = Math.max(r0, r1);
      const sm = (j: number): V2 => { if (!smooth || j < 0 || j + 1 >= pts.length) return [nr, ny]; const a = pts[j], b = pts[j + 1], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, m: V2 = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; return m[0] * nr + m[1] * ny > .55 ? [m[0] + nr, m[1] + ny] : [nr, ny]; };
      const a = sm(i - 1), b = sm(i + 1);
      for (let k = 0; k <= n; k++) { const t = (k / n) * Math.PI * 2, s = Math.sin(t), c = Math.cos(t), u = (k / n) * Math.PI * 2 * R + uo; id.push(this.v(cx + s * r0, y0, cz + c * r0, s * a[0], a[1], c * a[0], u, L + vo), this.v(cx + s * r1, y1, cz + c * r1, s * b[0], b[1], c * b[0], u, L + len + vo)); }
      for (let k = 0; k < n; k++) { const p = k * 2; if (r0 > 1e-5) this.tri(id[p], id[p + 2], id[p + 3]); if (r1 > 1e-5) this.tri(id[p], id[p + 3], id[p + 1]); }
      L += len;
    }
  }
  /** Upright cylinder or cone with optional caps. */
  cyl(cx: number, cz: number, y0: number, y1: number, r0: number, r1 = r0, n = 10, top = true, bottom = false): void {
    const p: V2[] = [[r0, y0], [r1, y1]]; if (bottom) p.unshift([0, y0]); if (top) p.push([0, y1]); this.lathe(p, n, cx, cz);
  }
  sphere(x: number, y: number, z: number, r: number, n = 10, squash = 1): void { const p: V2[] = [], h = Math.max(4, n >> 1); for (let i = 0; i <= h; i++) { const t = (i / h) * Math.PI; p.push([i === 0 || i === h ? 0 : Math.sin(t) * r, y - Math.cos(t) * r * squash]); } this.lathe(p, n, x, z); }
  /** Round bar along a path. */
  tube(path: readonly V3[], r: number, n = 6, closed = false): void {
    const c = path.length, rings: number[][] = []; let px = 0, py = 0, pz = 0, L = 0;
    for (let i = 0; i < c; i++) {
      const a = path[closed ? (i + c - 1) % c : Math.max(0, i - 1)], b = path[closed ? (i + 1) % c : Math.min(c - 1, i + 1)], p = path[i];
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = hyp(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      if (i === 0) { if (Math.abs(ty) < .9) { px = -tz; py = 0; pz = tx; } else { px = 1; py = 0; pz = 0; } }
      const d = px * tx + py * ty + pz * tz; px -= d * tx; py -= d * ty; pz -= d * tz; const l = hyp(px, py, pz) || 1; px /= l; py /= l; pz /= l;
      const qx = ty * pz - tz * py, qy = tz * px - tx * pz, qz = tx * py - ty * px; if (i) { const o = path[i - 1]; L += hyp(p[0] - o[0], p[1] - o[1], p[2] - o[2]); }
      const ring: number[] = []; for (let k = 0; k <= n; k++) { const t = (k / n) * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t), nx = px * cs + qx * sn, ny = py * cs + qy * sn, nz = pz * cs + qz * sn; ring.push(this.v(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz, (k / n) * Math.PI * 2 * r, L)); }
      rings.push(ring);
    }
    for (let i = 0; i + 1 < rings.length + (closed ? 1 : 0); i++) { const a = rings[i], b = rings[(i + 1) % c]; for (let k = 0; k < n; k++) this.q(a[k], a[k + 1], b[k + 1], b[k]); }
  }
  /** Straight round bar. */ bar(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, n = 6): void { this.tube([[x0, y0, z0], [x1, y1, z1]], r, n); }
  /** Region of the print atlas on a rectangle facing +z. `glow` lights it from behind (0 none, 1 a bus-shelter advert). */
  print(uv: readonly [number, number, number, number], x0: number, y0: number, x1: number, y1: number, z: number, glow = 0, on: OnClass = 'always', tint: RGB = [1, 1, 1]): void {
    this.raw(K.PRINT, 90, byte(Math.sqrt(Math.min(1, glow / 16))), ON[on], tint); this.rectUV(x0, y0, x1, y1, z, uv[0], uv[1], uv[2], uv[3]);
  }
  /** Append another mesh through the current transform (baked in its own space). */
  add(o: Geo): void {
    const base = this.nv;
    for (let i = 0; i < o.nv; i++) {
      const j = this.v(o.pos[i * 3], o.pos[i * 3 + 1], o.pos[i * 3 + 2], o.nrm[i * 4], o.nrm[i * 4 + 1], o.nrm[i * 4 + 2], o.uvs[i * 2], o.uvs[i * 2 + 1]);
      for (let k = 0; k < 4; k++) { this.col[j * 4 + k] = o.col[i * 4 + k]; this.mt[j * 4 + k] = o.mt[i * 4 + k]; this.ext[j * 4 + k] = o.ext[i * 4 + k]; }
      this.slt[j * 2 + 1] = o.slt[i * 2 + 1];
    }
    for (let i = 0; i < o.ni; i += 3) this.tri(base + o.idx[i], base + o.idx[i + 1], base + o.idx[i + 2]);
  }
  /** Tight copies of the buffers. */
  out(): MeshOut {
    const n = this.nv;
    return { position: this.pos.slice(0, n * 3), normal: this.nrm.slice(0, n * 4), uv: this.uvs.slice(0, n * 2), color: this.col.slice(0, n * 4), aMat: this.mt.slice(0, n * 4), aExt: this.ext.slice(0, n * 4), aSlot: this.slt.slice(0, n * 2), ...(this.skn ? { aSkin: this.skn.slice(0, n * 2) } : {}), index: this.idx.slice(0, this.ni) };
  }
}
export const transferables = (m: MeshOut): ArrayBuffer[] => [m.position, m.normal, m.uv, m.color, m.aMat, m.aExt, m.aSlot, m.index, ...(m.aSkin ? [m.aSkin] : [])].map((a) => a.buffer as ArrayBuffer);
