/** Reads `.blt` files: gzip of `BLT1`, u32 header length, JSON header, packed whole numbers. Written by `tools/map/bake/blt.py`. */
export interface BltHead { v: number; /** [offset, count, bytes per value, stride of the differences, scale or 0]. */ arrays: Record<string, [number, number, number, number, number]> }

export class Blt<H extends BltHead = BltHead> {
  constructor(readonly head: H, private readonly body: Uint8Array) {}
  has(name: string): boolean { return (this.head.arrays[name]?.[1] ?? 0) > 0; }

  /** The stored whole numbers. A missing array is an empty one, so older files still load. */
  ints(name: string): Int32Array {
    const a = this.head.arrays[name];
    if (!a) return new Int32Array(0);
    // The bytes of a number lie apart, all the low ones first. One walk for each width: this is called for thirty megabytes before anybody can drive.
    const [at, n, width, stride] = a, out = new Int32Array(n), b = this.body, p = at + n, q = p + n, r = q + n;
    if (width === 1) for (let i = 0; i < n; i++) { const v = b[at + i]; out[i] = (v >>> 1) ^ -(v & 1); }
    else if (width === 2) for (let i = 0; i < n; i++) { const v = b[at + i] | (b[p + i] << 8); out[i] = (v >>> 1) ^ -(v & 1); }
    else if (width === 3) for (let i = 0; i < n; i++) { const v = b[at + i] | (b[p + i] << 8) | (b[q + i] << 16); out[i] = (v >>> 1) ^ -(v & 1); }
    else for (let i = 0; i < n; i++) { const v = b[at + i] | (b[p + i] << 8) | (b[q + i] << 16) | (b[r + i] << 24); out[i] = (v >>> 1) ^ -(v & 1); }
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
  if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); return readBlt(b);
}
/** What tells the contents of a packed file from any other: gzip ends with a sum of them. Null if a server has unpacked it on the way. */
export const markOf = (b: Uint8Array): number | null => (b[0] === 0x1f && b[1] === 0x8b ? new DataView(b.buffer, b.byteOffset + b.length - 8).getUint32(0, true) : null);
/** The same for bytes that are unpacked already. */
export function readBlt<H extends BltHead>(b: Uint8Array): Blt<H> {
  if (b[0] !== 0x42 || b[1] !== 0x4c || b[2] !== 0x54 || b[3] !== 0x31) throw new Error('Not a .blt file');
  const n = new DataView(b.buffer, b.byteOffset).getUint32(4, true);
  return new Blt(JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))) as H, b.subarray(8 + n));
}

/** What a reader of such a file needs of it. */
export type Numbers<H extends BltHead = BltHead> = Pick<Blt<H>, 'head' | 'has' | 'ints' | 'floats'>;
/** The numbers of a file unpacked by somebody else, a worker, and handed over. */
export class Unpacked<H extends BltHead> implements Numbers<H> {
  constructor(readonly head: H, readonly all: Record<string, Int32Array | Float32Array>) {}
  has(name: string): boolean { return (this.head.arrays[name]?.[1] ?? 0) > 0; }
  ints(name: string): Int32Array { const a = this.all[name] ?? new Int32Array(0); if (!(a instanceof Int32Array)) throw new Error(`${name} holds fractions`); return a; }
  floats(name: string): Float32Array { const a = this.all[name] ?? new Float32Array(0); return a instanceof Float32Array ? a : Float32Array.from(a); }
}

/** Where map files come from: a path such as `tiles/-2_3.blt` in, bytes out. */
export type MapSource = (path: string) => Promise<ArrayBuffer | Uint8Array>;
export const httpSource = (base = 'map/'): MapSource => async (path) => {
  const r = await fetch(base + path);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.arrayBuffer();
};
