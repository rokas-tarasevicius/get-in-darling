/** Reads `.blt` files: gzip of `BLT1`, u32 header length, JSON header, packed whole numbers. Written by `tools/map/bake/blt.py`. */
export interface BltHead { v: number; /** [offset, count, bytes per value, stride of the differences, scale or 0]. */ arrays: Record<string, [number, number, number, number, number]> }

export class Blt<H extends BltHead = BltHead> {
  constructor(readonly head: H, private readonly body: Uint8Array) {}
  has(name: string): boolean { return (this.head.arrays[name]?.[1] ?? 0) > 0; }

  /** The stored whole numbers. A missing array is an empty one, so older files still load. */
  ints(name: string): Int32Array {
    const a = this.head.arrays[name];
    if (!a) return new Int32Array(0);
    const [at, n, width, stride] = a, out = new Int32Array(n), b = this.body;
    for (let k = 0; k < width; k++) for (let i = 0, p = at + k * n, s = 8 * k; i < n; i++) out[i] |= b[p + i] << s;
    for (let i = 0; i < n; i++) out[i] = (out[i] >>> 1) ^ -(out[i] & 1);
    if (stride) for (let i = stride; i < n; i++) out[i] += out[i - stride];
    return out;
  }

  /** The same numbers times their scale. */
  floats(name: string): Float32Array {
    const v = this.ints(name), scale = this.head.arrays[name]?.[4] || 1, out = new Float32Array(v.length);
    for (let i = 0; i < v.length; i++) out[i] = v[i] * scale;
    return out;
  }
}

export async function openBlt<H extends BltHead>(file: ArrayBuffer | Uint8Array): Promise<Blt<H>> {
  let b: Uint8Array = file instanceof Uint8Array ? file : new Uint8Array(file);
  // Some servers unpack gzip on the way out; then the magic is already in front of us.
  if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  if (b[0] !== 0x42 || b[1] !== 0x4c || b[2] !== 0x54 || b[3] !== 0x31) throw new Error('Not a .blt file');
  const n = new DataView(b.buffer, b.byteOffset).getUint32(4, true);
  return new Blt(JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))) as H, b.subarray(8 + n));
}

/** Where map files come from: a path such as `tiles/-2_3.blt` in, bytes out. */
export type MapSource = (path: string) => Promise<ArrayBuffer | Uint8Array>;
export const httpSource = (base = 'map/'): MapSource => async (path) => {
  const r = await fetch(base + path);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.arrayBuffer();
};
