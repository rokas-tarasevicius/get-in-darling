import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { Surface, type SimMap } from '../../src/contracts';

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const chunk = (type: string, data: Buffer): Buffer => { const b = Buffer.concat([Buffer.from(type), data]); let c = 0xffffffff; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); const out = Buffer.alloc(b.length + 8); out.writeUInt32BE(data.length, 0); b.copy(out, 4); out.writeUInt32BE((c ^ 0xffffffff) >>> 0, b.length + 4); return out; };

/** A plan of a bit of the map to draw on, north up. Colours are 0xrrggbb. */
export class Picture {
  readonly px: Uint8Array; readonly w: number; readonly h: number;
  constructor(readonly x0: number, readonly z0: number, readonly metresX: number, readonly metresZ: number, readonly scale = 10) { this.w = Math.round(metresX * scale); this.h = Math.round(metresZ * scale); this.px = new Uint8Array(this.w * this.h * 3).fill(24); }
  dot(i: number, j: number, c: number, a = 1): void { if (i < 0 || j < 0 || i >= this.w || j >= this.h) return; const k = (j * this.w + i) * 3; for (let n = 0; n < 3; n++) this.px[k + n] = this.px[k + n] * (1 - a) + ((c >> (16 - n * 8)) & 255) * a; }
  line(x0: number, z0: number, x1: number, z1: number, c: number, a = 1, thick = 1): void {
    const s = this.scale, n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) * s)); let li = NaN, lj = NaN;
    for (let k = 0; k <= n; k++) { const i = Math.floor((x0 + ((x1 - x0) * k) / n - this.x0) * s), j = Math.floor((z0 + ((z1 - z0) * k) / n - this.z0) * s); if (i === li && j === lj) continue; li = i; lj = j; for (let p = 0; p < thick; p++) for (let q = 0; q < thick; q++) this.dot(i + p - (thick >> 1), j + q - (thick >> 1), c, a); }
  }
  disc(x: number, z: number, r: number, c: number, a = 1): void { const s = this.scale, R = r * s, ci = (x - this.x0) * s, cj = (z - this.z0) * s; for (let j = Math.floor(cj - R); j <= cj + R; j++) for (let i = Math.floor(ci - R); i <= ci + R; i++) if ((i + 0.5 - ci) ** 2 + (j + 0.5 - cj) ** 2 <= R * R) this.dot(i, j, c, a); }
  poly(p: ArrayLike<number>, c: number, a = 1): void {
    const s = this.scale, n = p.length >> 1; let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { lo = Math.min(lo, p[i * 2 + 1]); hi = Math.max(hi, p[i * 2 + 1]); }
    for (let j = Math.max(0, Math.floor((lo - this.z0) * s)); j < Math.min(this.h, (hi - this.z0) * s); j++) {
      const z = this.z0 + (j + 0.5) / s, xs: number[] = []; for (let i = 0, k = n - 1; i < n; k = i++) { const zi = p[i * 2 + 1], zk = p[k * 2 + 1]; if (zi > z !== zk > z) xs.push(p[i * 2] + ((p[k * 2] - p[i * 2]) * (z - zi)) / (zk - zi)); }
      xs.sort((u, v) => u - v); for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.round((xs[k] - this.x0) * s)); i < Math.min(this.w, (xs[k + 1] - this.x0) * s); i++) this.dot(i, j, c, a);
    }
  }
  box(x: number, z: number, h: number, hl: number, hw: number, c: number, a = 1): void { const fx = Math.sin(h), fz = -Math.cos(h); this.poly([x + fx * hl - fz * hw, z + fz * hl + fx * hw, x + fx * hl + fz * hw, z + fz * hl - fx * hw, x - fx * hl + fz * hw, z - fz * hl - fx * hw, x - fx * hl - fz * hw, z - fz * hl + fx * hw], c, a); }
  ground(map: SimMap): this {
    const tint: Record<number, number> = { [Surface.None]: 0x101010, [Surface.Road]: 0x3a3d42, [Surface.BusLane]: 0x5a3432, [Surface.CycleLane]: 0x2f4a66, [Surface.Crossing]: 0x8a8d92, [Surface.Pavement]: 0x9a958c, [Surface.Plaza]: 0xada492, [Surface.Grass]: 0x4d6b3f, [Surface.Water]: 0x24405c, [Surface.Gravel]: 0x9c8f70, [Surface.Setts]: 0x5b5650 };
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) this.dot(i, j, tint[map.surface(this.x0 + (i + 0.5) / this.scale, this.z0 + (j + 0.5) / this.scale)] ?? 0xff00ff);
    for (const s of map.solidsNear(this.x0 + this.metresX / 2, this.z0 + this.metresZ / 2, Math.hypot(this.metresX, this.metresZ) / 2)) this.poly(s.ring, s.kind === 'building' ? 0x6b4a3a : s.kind === 'tree' ? 0x1e5a1e : s.kind === 'parked' ? 0x5a6a80 : 0x111111), s.maxX - s.minX < 1 && s.maxZ - s.minZ < 1 && this.disc((s.minX + s.maxX) / 2, (s.minZ + s.maxZ) / 2, 0.2, 0x000000);
    return this;
  }
  save(file: string): void {
    const raw = Buffer.alloc((this.w * 3 + 1) * this.h); for (let j = 0; j < this.h; j++) Buffer.from(this.px.buffer, j * this.w * 3, this.w * 3).copy(raw, j * (this.w * 3 + 1) + 1);
    const head = Buffer.alloc(13); head.writeUInt32BE(this.w, 0); head.writeUInt32BE(this.h, 4); head[8] = 8; head[9] = 2;
    writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
  }
}
