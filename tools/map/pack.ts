import { gzipSync } from 'node:zlib';
import type { BltHead } from '../../src/map/blt';

export type Row = [at: number, count: number, width: number, stride: number, scale: number];
/** Whole numbers the way `tools/map/bake/blt.py` packs them: differences, folded, low bytes first. */
export function pack(v: ArrayLike<number>, stride: number): { bytes: Buffer; width: number } {
  const n = v.length, z = new Float64Array(n); let most = 0; for (let i = 0; i < n; i++) { const d = i < stride || !stride ? v[i] : v[i] - v[i - stride], f = d < 0 ? -2 * d - 1 : 2 * d; z[i] = f; if (f > most) most = f; }
  const width = most < 256 ? 1 : most < 65536 ? 2 : most < 1 << 24 ? 3 : 4, bytes = Buffer.alloc(n * width); for (let i = 0; i < n; i++) for (let k = 0; k < width; k++) bytes[k * n + i] = Math.floor(z[i] / 256 ** k) & 255; return { bytes, width };
}
/** A whole `.blt` file. Always the same bytes for the same numbers. */
export function writeBlt(meta: object, arrays: Iterable<readonly [name: string, values: ArrayLike<number>, stride?: number, scale?: number]>): Buffer {
  const rows: BltHead['arrays'] = {}, body: Buffer[] = []; let at = 0; for (const [name, v, stride = 0, scale = 0] of arrays) { const { bytes, width } = pack(v, stride); rows[name] = [at, v.length, width, stride, scale]; body.push(bytes); at += bytes.length; }
  const head = Buffer.from(JSON.stringify({ ...meta, arrays: rows })), size = Buffer.alloc(4); size.writeUInt32LE(head.length); return gzipSync(Buffer.concat([Buffer.from('BLT1'), size, head, ...body]), { level: 9 });
}
