import { Group, Mesh, type ShaderMaterial, type Vector3 } from 'three';
import course from '../../sim/river/course.json';
import { Geo } from '../city/kit/geo';
import { toGeometry } from '../city/tiles';
import { AXES } from '../city/walls/bridges';
import { cityMaterial } from '../core/materials';
import { Turn } from './pause';

const CELL = 24, X0 = -4200, Z0 = -1100, NX = 400, NZ = 220;
/** Middle of the river, every 40 m. */
const line = (course.up as number[][]).filter((_, i) => i % 4 === 0);

/** What the tide uncovers: foot of the walls, mud and shingle, and the legs of the bridges. Made once from the map by a script that is not in the public source. */
export class Bed {
  private static mask: Uint8Array | null = null;
  /** Metres to the middle of the river, roughly. */
  static away(x: number, z: number): number { let d = 1e9; for (const [a, b] of line) d = Math.min(d, (a - x) ** 2 + (b - z) ** 2); return Math.sqrt(d); }
  /** Is there water within `r` metres? */
  static wet(x: number, z: number, r: number): boolean { const { mask } = Bed; if (!mask) return false; const n = Math.ceil(r / CELL), i = Math.floor((x - X0) / CELL), j = Math.floor((z - Z0) / CELL); for (let a = Math.max(0, i - n); a <= Math.min(NX - 1, i + n); a++) for (let b = Math.max(0, j - n); b <= Math.min(NZ - 1, j + n); b++) if (mask[b * NX + a] && Math.hypot((a + 0.5) * CELL + X0 - x, (b + 0.5) * CELL + Z0 - z) < r + CELL * 0.6) return true; return false; }

  /** Lit windows and signs along both banks, for the river to mirror: x, y, z and a colour. */ readonly shine: { x: number; y: number; z: number; r: number; g: number; b: number }[] = [];
  readonly group = new Group();
  /** Beach and masonry. */
  static materials(): ShaderMaterial[] { const none = { value: null }; return [cityMaterial('ground', none), cityMaterial('prop', none)]; }
  private constructor(readonly water: Float32Array, readonly tris: Uint32Array, private readonly mats: readonly ShaderMaterial[]) { this.group.name = 'river-bed'; }
  /** In small steps: all at once it would hold the game up as the cab comes near the river. `near` is told when the banks round `at` are there. */
  private async grow(sections: Float32Array, at?: { x: number; z: number }, near?: () => void): Promise<void> {
    const close = (i: number): boolean => !!at && Math.hypot(sections[i] - at.x, sections[i + 1] - at.z) < 700; if (at) { await this.build(sections, new Turn(12), close); near?.(); }
    const { water, tris } = this, turn = new Turn(), mask = new Uint8Array(NX * NZ);
    for (let t = 0; t < tris.length; t += 3) { if (turn.over()) await turn.next(); const p = [0, 1, 2].map((k) => tris[t + k] * 3), x = p.map((k) => water[k]), z = p.map((k) => water[k + 2]); for (let a = Math.floor((Math.min(...x) - X0) / CELL); a <= (Math.max(...x) - X0) / CELL; a++) for (let b = Math.floor((Math.min(...z) - Z0) / CELL); b <= (Math.max(...z) - Z0) / CELL; b++) { if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const u = (a + 0.5) * CELL + X0, v = (b + 0.5) * CELL + Z0, s = (i: number, j: number): number => (x[j] - x[i]) * (v - z[i]) - (z[j] - z[i]) * (u - x[i]), q = [s(0, 1), s(1, 2), s(2, 0)]; if (q.every((w) => w >= 0) || q.every((w) => w <= 0)) mask[b * NX + a] = 1; } }
    Bed.mask = mask; await this.build(sections, turn, (i) => !close(i)); await turn.next(); this.legs(); let run = 0; const rnd = (n: number): number => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };
    for (let i = 7; i + 6 < sections.length; i += 7) { const [x, z, nx, nz] = sections.subarray(i, i + 4); run += Math.min(30, Math.hypot(x - sections[i - 7], z - sections[i - 6])); if (run < 17) continue; run = 0; const a = rnd(i), b = rnd(i + 1), c = rnd(i + 2), in_ = 14 + 26 * b, k = 0.35 + 2.2 * c ** 3, hue = a < 0.52 ? [1, 0.62, 0.3] : a < 0.8 ? [1, 0.86, 0.68] : a < 0.88 ? [0.75, 0.9, 1] : a < 0.94 ? [1, 0.16, 0.1] : [0.3, 0.45, 1]; this.shine.push({ x: x - nx * in_, y: 9 + 22 * rnd(i + 3), z: z - nz * in_, r: hue[0] * k, g: hue[1] * k, b: hue[2] * k }); }
  }
  /** With `at` it is there as soon as the banks round that point are, and the rest of the river follows. */
  static async load(url: string, mats = Bed.materials(), at?: { x: number; z: number }): Promise<Bed> {
    const r = await fetch(url, at ? { priority: 'high' } : {}); /* behind the streets that are fetched ahead it would wait for eight seconds */ if (!r.ok) throw new Error(String(r.status)); const b = await r.arrayBuffer(), [nv, nt, ns] = new Uint32Array(b, 0, 3), xz = new Float32Array(b, 12, nv * 2), tris = new Uint32Array(b, 12 + nv * 8, nt * 3), water = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { water[i * 3] = xz[i * 2]; water[i * 3 + 2] = xz[i * 2 + 1]; }
    const bed = new Bed(water, tris.slice(), mats); const rows = new Float32Array(b, 12 + nv * 8 + nt * 12, ns * 7); if (at) await new Promise<void>((near, failed) => { bed.grow(rows, at, near).catch(failed); }); else await bed.grow(rows); return bed;
  }
  /** Cross-sections along the banks: x, z, the way to the river, width of the beach, its height at the wall, and whether the next one belongs to it. */
  private async build(s: Float32Array, turn: Turn, which: (i: number) => boolean): Promise<void> {
    const cells = new Map<string, [Geo, Geo]>(), at = (x: number, z: number): [Geo, Geo] => { const k = `${Math.floor(x / 512)}_${Math.floor(z / 512)}`; let c = cells.get(k); if (!c) cells.set(k, (c = [new Geo(1024), new Geo(512)])); return c; };
    for (let i = 0; i + 13 < s.length; i += 7) {
      if (!s[i + 6] || !which(i)) continue; if (turn.over()) await turn.next(); const a = s.subarray(i, i + 7), b = s.subarray(i + 7, i + 14), [g, w] = at(a[0], a[1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue;
      const point = (q: Float32Array, k: number): [number, number, number] => { const W = q[4], bump = 0.12 * Math.sin(q[0] * 0.7 + k * 2.1) + 0.1 * Math.sin(q[1] * 0.43 + k), [d, y] = k === 0 ? [0, q[5]] : k === 1 ? [W * 0.3, q[5] + (-2.5 - q[5]) * 0.24 + bump] : k === 2 ? [W * 0.65, q[5] + (-2.5 - q[5]) * 0.62 + bump] : k === 3 ? [W, -2.5] : [W + 5, -5.5]; return [q[0] + q[2] * d, y, q[1] + q[3] * d]; };
      // the wall below the masonry that the map knows
      w.layer('stone-ashlar', { tint: [0.13, 0.15, 0.075], dirt: 1 }); { const nx = a[2], nz = a[3], v = [w.v(a[0], 1.25, a[1], nx, 0, nz, 0, 1.25, 0.8), w.v(b[0], 1.25, b[1], nx, 0, nz, L, 1.25, 0.8), w.v(b[0], b[5] - 0.6, b[1], nx, 0, nz, L, b[5] - 0.6, 0.5), w.v(a[0], a[5] - 0.6, a[1], nx, 0, nz, 0, a[5] - 0.6, 0.5)]; const out = (b[1] - a[1]) * nx - (b[0] - a[0]) * nz > 0; if (out) { w.tri(v[0], v[1], v[2]); w.tri(v[0], v[2], v[3]); } else { w.tri(v[0], v[2], v[1]); w.tri(v[0], v[3], v[2]); } }
      for (let k = a[4] < 1 && b[4] < 1 ? 3 : 0; k < 4; k++) {
        const wet = k >= 2; g.layer(wet ? 'gravel' : k ? 'gravel' : 'gravel', { tint: wet ? [0.2, 0.17, 0.11] : k ? [0.34, 0.28, 0.19] : [0.5, 0.43, 0.32], dirt: 0.6 }); const p = [point(a, k), point(b, k), point(b, k + 1), point(a, k + 1)], e1 = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], e2 = [p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]]; let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1, up = n[1] > 0; n = n.map((q) => (up ? q : -q) / l); const v = p.map(([x, y, z]) => g.v(x, y, z, n[0], n[1], n[2], x, z, 0.9)); if (up) { g.tri(v[0], v[1], v[2]); g.tri(v[0], v[2], v[3]); } else { g.tri(v[0], v[2], v[1]); g.tri(v[0], v[3], v[2]); }
      }
    }
    for (const pair of cells.values()) for (const [i, g] of pair.entries()) { if (turn.over()) await turn.next(); this.put(g, i); }
  }
  /** Bridge piers below the line where their drawing ends. */
  private legs(): void {
    const g = new Geo(2048); g.layer('stone-ashlar', { tint: [0.14, 0.15, 0.085], dirt: 1 });
    for (const { b, x, z, tx, tz, at } of AXES) for (const t of at) {
      const [l, h] = b.pier, cx = x + tx * t, cz = z + tz * t, y0 = 0.9, y1 = -6, ring = (o: [number, number][]): void => { o.forEach(([p, q], i) => { const [r, s] = o[(i + 1) % o.length], X = (u: number, v: number): number => cx + tx * u - tz * v, Z = (u: number, v: number): number => cz + tz * u + tx * v, a = [X(p, q), Z(p, q)], c = [X(r, s), Z(r, s)], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L, out = nx * ((a[0] + c[0]) / 2 - cx) + nz * ((a[1] + c[1]) / 2 - cz) > 0 ? 1 : -1, v = [g.v(a[0], y0, a[1], nx * out, 0, nz * out, 0, y0), g.v(c[0], y0, c[1], nx * out, 0, nz * out, L, y0), g.v(c[0], y1, c[1], nx * out, 0, nz * out, L, y1, 0.5), g.v(a[0], y1, a[1], nx * out, 0, nz * out, 0, y1, 0.5)]; if (out > 0) { g.tri(v[0], v[2], v[1]); g.tri(v[0], v[3], v[2]); } else { g.tri(v[0], v[1], v[2]); g.tri(v[0], v[2], v[3]); } }); };
      if (b.tubes) { const R = Math.min(2.1, l / b.tubes - 0.9); for (let i = 0; i < b.tubes; i++) { const c = -l + ((i + 0.5) * 2 * l) / b.tubes; ring(Array.from({ length: 10 }, (_, k): [number, number] => [R * Math.cos((k * Math.PI) / 5), c + R * Math.sin((k * Math.PI) / 5)])); } }
      else { const nose = Math.min(h * 1.5, 3); ring([[-h, -l], [0, -l - nose], [h, -l], [h, l], [0, l + nose], [-h, l]]); }
    }
    this.put(g, 1);
  }
  private put(g: Geo, i: number): void {
    const o = g.out(); if (!o.index.length) return; let [a, b, c, d, e, f] = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let k = 0; k < o.position.length; k += 3) { a = Math.min(a, o.position[k]); d = Math.max(d, o.position[k]); b = Math.min(b, o.position[k + 1]); e = Math.max(e, o.position[k + 1]); c = Math.min(c, o.position[k + 2]); f = Math.max(f, o.position[k + 2]); }
    const m = new Mesh(toGeometry({ ...o, ball: [(a + d) / 2, (b + e) / 2, (c + f) / 2, Math.hypot(d - a, e - b, f - c) / 2], box: [a, b, c, d, e, f] }), this.mats[i]); m.renderOrder = -3; m.name = 'river-bed'; this.group.add(m);
  }
  /** At high water there is nothing of it to see. */
  update(level: number, eye: Vector3): void { for (const m of this.group.children as Mesh[]) { const s = m.geometry.boundingSphere!; m.visible = level < 1.7 && Math.hypot(s.center.x - eye.x, s.center.z - eye.z) - s.radius < 1500; } }
  dispose(): void { for (const m of this.group.children as Mesh[]) m.geometry.dispose(); }
}
