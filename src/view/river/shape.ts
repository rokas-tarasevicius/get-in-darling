import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** Where a block of a level lies in the file: first byte and length. */
type Span = readonly [from: number, bytes: number];
/** One level of a boat as `tools/river/pack.ts` writes it. Positions are 16-bit steps from `low`. */
export interface Level { vertices: number; indices: number; /** Bytes of an index. */ wide: 2 | 4; low: readonly number[]; step: readonly number[]; ball: readonly number[]; at: Span; normal: Span; shade: Span; fin: Span; index: Span }
export const MAGIC = 0x54414f42; // BOAT

/** The levels of a boat, ready to draw. Everything that takes time was done beforehand; what is left here is a few milliseconds for the largest. */
export async function* unpack(file: ArrayBuffer): AsyncGenerator<BufferGeometry> {
  await MeshoptDecoder.ready; const [magic, head] = new Uint32Array(file, 0, 2); if (magic !== MAGIC) throw new Error('not a boat');
  const levels = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 8, head))) as Level[], base = 8 + head, open = (n: number, size: number, [from, bytes]: Span, mode = 'ATTRIBUTES'): Uint8Array => { const to = new Uint8Array(n * size); MeshoptDecoder.decodeGltfBuffer(to, n, size, new Uint8Array(file, base + from, bytes), mode); return to; };
  for (const l of levels) {
    const n = l.vertices, q = new Uint16Array(open(n, 8, l.at).buffer), pos = new Float32Array(n * 3), [x, y, z] = l.low, [a, b, c] = l.step; for (let i = 0, k = 0; i < n * 4; i += 4) { pos[k++] = x + q[i] * a; pos[k++] = y + q[i + 1] * b; pos[k++] = z + q[i + 2] * c; }
    const idx = open(l.indices, l.wide, l.index, 'TRIANGLES').buffer, g = new BufferGeometry(); g.setIndex(new BufferAttribute(l.wide === 4 ? new Uint32Array(idx) : new Uint16Array(idx), 1)); g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(new Int8Array(open(n, 4, l.normal).buffer), 4, true)); g.setAttribute('shade', new BufferAttribute(open(n, 4, l.shade), 4, true)); g.setAttribute('fin', new BufferAttribute(open(n, 4, l.fin), 4)); g.boundingSphere = new Sphere(new Vector3(l.ball[0], l.ball[1], l.ball[2]), l.ball[3]); yield g;
  }
}
