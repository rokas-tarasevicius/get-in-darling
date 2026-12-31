import { ExternalTexture, RGBAFormat, RGBA_ASTC_4x4_Format, RGBA_BPTC_Format, RGBA_ETC2_EAC_Format, RGBA_S3TC_DXT1_Format, RGBA_S3TC_DXT5_Format, RGB_ETC1_Format, RGB_ETC2_Format, RGB_S3TC_DXT1_Format, type CompressedTexture, type WebGLRenderer } from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { rightful } from '../../contracts/sites';

/** The packed formats a picture can arrive in: as plain numbers, as an sRGB picture, and the extensions that bring both. The last one is for a chip that has none of them. */
export const FORMATS: Record<number, { plain: number; srgb: number; ext: string[]; loose?: true }> = {
  [RGBA_ASTC_4x4_Format]: { plain: 0x93b0, srgb: 0x93d0, ext: ['WEBGL_compressed_texture_astc'] }, [RGBA_BPTC_Format]: { plain: 0x8e8c, srgb: 0x8e8d, ext: ['EXT_texture_compression_bptc'] },
  [RGB_ETC2_Format]: { plain: 0x9274, srgb: 0x9275, ext: ['WEBGL_compressed_texture_etc'] }, [RGB_ETC1_Format]: { plain: 0x9274, srgb: 0x9275, ext: ['WEBGL_compressed_texture_etc'] }, [RGBA_ETC2_EAC_Format]: { plain: 0x9278, srgb: 0x9279, ext: ['WEBGL_compressed_texture_etc'] },
  [RGB_S3TC_DXT1_Format]: { plain: 0x83f0, srgb: 0x8c4c, ext: ['WEBGL_compressed_texture_s3tc', 'WEBGL_compressed_texture_s3tc_srgb'] }, [RGBA_S3TC_DXT1_Format]: { plain: 0x83f1, srgb: 0x8c4d, ext: ['WEBGL_compressed_texture_s3tc', 'WEBGL_compressed_texture_s3tc_srgb'] }, [RGBA_S3TC_DXT5_Format]: { plain: 0x83f3, srgb: 0x8c4f, ext: ['WEBGL_compressed_texture_s3tc', 'WEBGL_compressed_texture_s3tc_srgb'] },
  [RGBAFormat]: { plain: 0x8058, srgb: 0x8c43, ext: [], loose: true },
};
export interface Level { data: Uint8Array; width: number; height: number }

/**
 * Packed files that have come in this session, the latest `room` bytes of them. Whoever comes back to a street, or needs the small half of a page a second time, asks
 * nobody. They are kept as they came: unpacked they take ten times as much.
 */
export class Shelf {
  private readonly kept = new Map<string, ArrayBuffer>(); private readonly coming = new Map<string, Promise<ArrayBuffer>>(); /** Bytes on it. */ bytes = 0;
  constructor(private readonly room = 40e6, private readonly ask: (url: string) => Promise<ArrayBuffer> = async (url) => { const r = await fetch(rightful(url)); if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }) {}
  /** A copy of the file, for whoever gives it away to a worker. */
  async get(url: string): Promise<ArrayBuffer> {
    let b = this.kept.get(url); if (b) { this.kept.delete(url); this.kept.set(url, b); return b.slice(0); }
    let p = this.coming.get(url); if (!p) { p = this.ask(url).finally(() => this.coming.delete(url)); this.coming.set(url, p); } b = await p;
    if (!this.kept.has(url)) { this.kept.set(url, b); this.bytes += b.byteLength; for (const [k, v] of this.kept) { if (this.bytes <= this.room || k === url) break; this.kept.delete(k); this.bytes -= v.byteLength; } } return b.slice(0);
  }
}

const hired = new WeakMap<WebGLRenderer, { loader: KTX2Loader; users: number }>();
/** The one thing that unpacks KTX2 files for a renderer, whoever asks: every one of its workers holds a copy of the code and its memory. Give it back with `dismiss`. */
export function hire(r: WebGLRenderer, transcoder: string): KTX2Loader { let h = hired.get(r); if (!h) hired.set(r, (h = { loader: new KTX2Loader().setTranscoderPath(transcoder).setWorkerLimit(3).detectSupport(r), users: 0 })); if (!h.users++) h.loader.init(); /* the code is sent for now, and not when the first picture has come */ return h.loader; }
export function dismiss(r: WebGLRenderer): void { const h = hired.get(r); if (h && --h.users <= 0) { hired.delete(r); h.loader.dispose(); } }

/** Unpacks a KTX2 file, in a worker, to what this chip reads. The bytes are gone afterwards. */
export const unpackWith = (loader: KTX2Loader, bytes: ArrayBuffer): Promise<CompressedTexture> => new Promise((go, no) => { if (new Uint8Array(bytes, 0, 4)[1] !== 0x4b) no(new Error('no KTX2')); else loader.parse(bytes, go as never, no); }); // a server that answers with its front page

/** Fetches KTX2 files and unpacks them, in workers, to what this chip reads. */
export class Unpacker {
  private readonly loader: KTX2Loader; private done = false;
  constructor(private readonly r: WebGLRenderer, transcoder: string) { this.loader = hire(r, transcoder); }
  /** The levels in a file, or null if it is not there or cannot be read. `low`: whatever else is on its way goes first. `high`: nobody can drive before it is here. */
  async open(url: string, priority?: 'low' | 'high'): Promise<{ format: number; levels: Level[] } | null> {
    try {
      const r = await fetch(url, priority && ({ priority } as RequestInit)); if (!r.ok) return null; const t = await unpackWith(this.loader, await r.arrayBuffer()); return { format: t.format as number, levels: t.mipmaps as unknown as Level[] };
    } catch { return null; }
  }
  dispose(): void { if (!this.done) { this.done = true; dismiss(this.r); } }
}

/** Pixels across up to which a picture goes to the chip in one piece: a megabyte. */ export const STRIP = 1024;
/**
 * A stack of pictures that stay packed on the graphics chip. There is room for the sharpest size from the start; the sizes arrive one after the other, smallest
 * first, and the chip is told how fine a level it may look at (`floor`). So a sharper size can come in behind a drive and fade in, and no byte is sent twice. Which
 * picture has which size is up to `Row` in `textures.ts`.
 */
export class PackedStack {
  readonly texture: ExternalTexture; private t: WebGLTexture | null = null; private none: WebGLTexture; private f: (typeof FORMATS)[number] | null = null; private lod = 0; private readonly gl: WebGL2RenderingContext; private w: number; /** One block of the plain average of every picture. */ private readonly plain: Uint8Array[] = [];
  constructor(private readonly r: WebGLRenderer, readonly size: number, readonly layers: number, private readonly o: { srgb?: boolean; aniso: number; /** Ends at its edges instead of going round and round. */ once?: boolean }) {
    const gl = (this.gl = r.getContext() as WebGL2RenderingContext), t = (this.none = gl.createTexture()!); this.w = size; this.hold(t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, o.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, 1, 1, 1); r.state.pixelStorei?.(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, o.srgb ? new Uint8Array([188, 188, 188, 255]) : new Uint8Array([128, 128, 128, 255])); this.hold(null); this.texture = new ExternalTexture(t as never);
  }
  /** Take it in hand without confusing three.js about what is bound where. */
  private hold(t: WebGLTexture | null): void { const { gl } = this, s = this.r.state as unknown as { activeTexture(u: number): void; bindTexture(target: number, t: WebGLTexture | null): void }; s.activeTexture(gl.TEXTURE0 + 15); s.bindTexture(gl.TEXTURE_2D_ARRAY, t); }
  /** Bytes it takes on the chip. */ get bytes(): number { if (!this.f) return 4; let n = 0; const b = this.f.loose ? 4 : /9274|83f0|83f1/.test(this.f.plain.toString(16)) ? .5 : 1; for (let s = this.w; s; s >>= 1) n += s * s * b * this.layers; return n; }
  /** The largest size it can hold: a chip without packed formats gets 512 at the most. */ get top(): number { return this.w; }
  /** The stack is made when the first picture has shown in which format they come. */
  private raise(format: number): boolean {
    const f = FORMATS[format], { gl } = this, T = gl.TEXTURE_2D_ARRAY; if (!f) { console.warn(`pictures came in a format (${format}) that this renderer does not know`); return false; } this.f = f; for (const e of f.ext) gl.getExtension(e); if (f.loose) this.w = Math.min(this.w, 512);
    this.t = gl.createTexture()!; this.hold(this.t); gl.texStorage3D(T, Math.log2(this.w) + 1, this.o.srgb ? f.srgb : f.plain, this.w, this.w, this.layers); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(T, w, this.o.once ? gl.CLAMP_TO_EDGE : gl.REPEAT);
    const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(T, a.TEXTURE_MAX_ANISOTROPY_EXT, this.o.aniso); this.lod = Math.log2(this.w); gl.texParameterf(T, gl.TEXTURE_MIN_LOD, this.lod); this.hold(null); return true;
  }
  /** Whether pictures of this format can lie here. */ takes(format: number): boolean { return (!!this.t || this.raise(format)) && FORMATS[format] === this.f; }
  /** The same as `put`, but the sharpest level (four megabytes) goes in strips, one after each `pause`: in one piece it has held up a picture for 300 milliseconds. */
  async pour(layer: number, format: number, levels: readonly Level[], pause: () => Promise<void>): Promise<void> {
    const { gl } = this, T = gl.TEXTURE_2D_ARRAY; this.put(layer, format, levels.filter((m) => m.width <= STRIP)); const f = this.f; if (!f || f.loose) return;
    for (const m of levels) if (m.width > STRIP) { const l = Math.log2(this.w / m.width), n = m.width / STRIP * 2, h = m.height / n, part = m.data.byteLength / n; if (l < 0 || l % 1) continue; for (let k = 0; k < n; k++) { await pause(); if (this.over) return; this.hold(this.t); gl.compressedTexSubImage3D(T, l, 0, k * h, layer, m.width, h, 1, this.o.srgb ? f.srgb : f.plain, m.data.subarray(k * part, (k + 1) * part)); this.hold(null); } }
  }
  private over = false;
  /** Puts the levels of one picture in their places. */
  put(layer: number, format: number, levels: readonly Level[]): boolean {
    if (!this.takes(format)) return false; const { gl, f } = this, T = gl.TEXTURE_2D_ARRAY; this.hold(this.t);
    for (const m of levels) { if (m.width === (f!.loose ? 1 : 4)) this.plain[layer] = m.data.slice(); const l = Math.log2(this.w / m.width); if (l < 0 || l % 1) continue; if (f!.loose) { this.r.state.pixelStorei?.(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(T, l, 0, 0, layer, m.width, m.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, m.data); } else gl.compressedTexSubImage3D(T, l, 0, 0, layer, m.width, m.height, 1, this.o.srgb ? f!.srgb : f!.plain, m.data); }
    this.hold(null); return true;
  }
  /** Fills one size of a picture that has not come in it with its plain average, so that a chip which looks a little finer than the shader asked finds nothing odd there. `part` of `parts`: only that strip of it. */
  blank(layer: number, size: number, part = 0, parts = 1): void {
    const { gl, f } = this, one = this.plain[layer], T = gl.TEXTURE_2D_ARRAY, l = Math.log2(this.w / size); if (!this.t || !f || !one || l < 0) return; const h = size / parts, n = (one.length * (f.loose ? size * size : (size / 4) ** 2)) / parts, all = new Uint8Array(n); all.set(one); for (let k = one.length; k < n; k *= 2) all.copyWithin(k, 0, Math.min(k, n - k)); this.hold(this.t);
    if (f.loose) gl.texSubImage3D(T, l, 0, part * h, layer, size, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, all); else gl.compressedTexSubImage3D(T, l, 0, part * h, layer, size, h, 1, this.o.srgb ? f.srgb : f.plain, all); this.hold(null);
  }
  /** Shows the stack once every layer has its first size, and lets the chip look at finer levels: `size` pixels, or anything between two sizes. */
  floor(size: number): void {
    if (!this.t) return; const { gl } = this, lod = Math.max(0, Math.log2(this.w / size)); if (Math.abs(lod - this.lod) < 1e-3) return; this.lod = lod; this.hold(this.t); gl.texParameterf(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_LOD, lod); this.hold(null); (this.texture as unknown as { sourceTexture: unknown }).sourceTexture = this.t;
  }
  dispose(): void { this.over = true; for (const t of [this.t, this.none]) if (t) this.gl.deleteTexture(t); this.t = null; }
}

/** One large packed picture with all its levels, handed to the chip in strips of two megabytes at the most, one after each `pause`, so that nobody who drives notices. Null if this chip cannot keep it packed. */
export async function packedSheet(r: WebGLRenderer, p: { format: number; levels: readonly Level[] }, o: { srgb?: boolean; aniso: number }, pause: () => Promise<void>): Promise<ExternalTexture | null> {
  const f = FORMATS[p.format], gl = r.getContext() as WebGL2RenderingContext, T = gl.TEXTURE_2D, { width: w, height: h } = p.levels[0]; if (!f || f.loose) return null; for (const e of f.ext) gl.getExtension(e);
  const s = r.state as unknown as { activeTexture(u: number): void; bindTexture(target: number, t: WebGLTexture | null): void }, t = gl.createTexture()!, inner = o.srgb ? f.srgb : f.plain, hold = (x: WebGLTexture | null): void => { s.activeTexture(gl.TEXTURE0 + 15); s.bindTexture(T, x); };
  hold(t); gl.texStorage2D(T, p.levels.length, inner, w, h); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(T, a.TEXTURE_MAX_ANISOTROPY_EXT, o.aniso); hold(null);
  for (const [l, m] of p.levels.entries()) {
    const rows = Math.ceil(m.height / 4), row = m.data.byteLength / rows, step = Math.max(1, Math.min(rows, Math.floor(2 ** 21 / row)));
    for (let y = 0; y < rows; y += step) { if (row * rows > 2 ** 18) await pause(); const n = Math.min(step, rows - y); hold(t); gl.compressedTexSubImage2D(T, l, 0, y * 4, m.width, Math.min(n * 4, m.height - y * 4), inner, m.data.subarray(y * row, (y + n) * row)); hold(null); }
  }
  const x = new ExternalTexture(t as never); x.addEventListener('dispose', () => gl.deleteTexture(t)); return x;
}
