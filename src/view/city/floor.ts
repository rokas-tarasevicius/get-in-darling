import { DataTexture, ExternalTexture, LinearFilter, NoColorSpace, RedFormat, RepeatWrapping, RGBA_BPTC_Format, RGBA_S3TC_DXT1_Format, RGB_ETC2_Format, UnsignedByteType, type CompressedTexture, type WebGLRenderer } from 'three';
import { FLOOR_BLOCK, FLOOR_PAGE, FLOOR_TRUST } from '../../contracts/floor';
import { subImage } from '../core/gpu';
import { GRID, U } from '../core/shared';
import type { LaidOut } from './build/laid';
import { FORMATS } from './wear';

/**
 * The road wears its photograph (docs/FLOOR.md, "Wearing"). All pages lie in one stack on the graphics chip. Some layers hold sharp pages, for the blocks round
 * the cab; the others hold four halves each, for everything as far as a photograph shows. A page keeps its half while it is sharp, so there is always something
 * to fall back on. The drawn road is there first and the photograph fades in over it; nothing ever waits for a page (while the game starts its downloads hold back whatever the first street can do without, so waiting for one would never end), and a page goes to the chip in slices.
 */
export interface FloorSettings { /** Megabytes for the stack. 0: the drawn road alone. */ mb: number; /** Metres to which blocks are sharp, and to which there are any. */ sharp: number; far: number }

const LEVELS = 6, HALF = FLOOR_PAGE / 2, /** Texels of the map along each side; the table of blocks lies in 32 more rows below it. */ MAP = FLOOR_TRUST * 4, ROWS = GRID.span / FLOOR_BLOCK;
/** Bytes that go to the chip in one frame. */ const SLICE = 280_000;
/** Heights in the table: a byte in steps of 25 cm from this one up. */ const LOW = -8;

interface Block { x: number; z: number; at: number; y: number }
interface Page { tile: string; file: string; half: string; blocks: Block[]; d: number; /** Layer of the sharp one, and quarter (layer x 4 + q) of the half; -1 for none. */ full: number; small: number; /** Way in: 0 to .5 fades in, .5 to 1 sharpens. */ f: number; shown: 0 | 1 | 2; asked: 0 | 1 | 2; failed: boolean; gone: boolean }
interface Slice { level: number; x: number; y: number; w: number; h: number; data: Uint8Array }
interface Load { p: Page; n: 1 | 2; slot: number; slices: Slice[] }

export class Floor {
  private map: DataTexture | null = null; private pages: Page[] = []; private stack: WebGLTexture | null = null; private blank: WebGLTexture; private format: [gl: number, bytes: number] = [0, 8];
  private fulls: (Page | null)[] = []; private smalls: (Page | null)[] = []; private loads: Load[] = []; private moving = new Set<Page>(); private out = 0; private since = 1e9; private gone = false; private off = false; private at = { x: 0, z: 0, vx: 0, vz: 0, t: 0 }; private reach = 0;
  constructor(private r: WebGLRenderer, public set: FloorSettings, private folder: string, private file: (url: string) => Promise<CompressedTexture>) {
    const gl = this.gl, t = (this.blank = gl.createTexture()!); this.hold(t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, 1, 1, 1); this.hold(null); U.tFloor.value = new ExternalTexture(t as never); U.uLaid.value = 0;
    const one = new DataTexture(new Uint8Array(1), 1, 1, RedFormat, UnsignedByteType); one.needsUpdate = true; r.initTexture(one); U.tLaid.value = one; if (set.mb > 0) this.open();
  }
  private get gl(): WebGL2RenderingContext { return this.r.getContext() as WebGL2RenderingContext; }
  /** Take a texture in hand without confusing three.js about what is bound where. */ private hold(t: WebGLTexture | null): void { const gl = this.gl, s = this.r.state as unknown as { activeTexture(u: number): void; bindTexture(target: number, t: WebGLTexture | null): void }; s.activeTexture(gl.TEXTURE0 + 15); s.bindTexture(gl.TEXTURE_2D_ARRAY, t); }
  /** The map of trust wraps round like all world maps: 4 x 4 tiles, and a tile always writes to the same place. */
  private open(): void { const m = (this.map = new DataTexture(new Uint8Array(MAP * (MAP + ROWS)), MAP, MAP + ROWS, RedFormat, UnsignedByteType)); m.wrapS = RepeatWrapping; m.minFilter = m.magFilter = LinearFilter; m.generateMipmaps = false; m.unpackAlignment = 1; m.colorSpace = NoColorSpace; m.needsUpdate = true; this.r.initTexture(m); (m.image as { data: unknown }).data = null; m.source.dataReady = false; U.tLaid.value?.dispose(); U.tLaid.value = m; const f = ([RGB_ETC2_Format, RGBA_BPTC_Format, RGBA_S3TC_DXT1_Format] as const).find((k) => this.gl.getExtension(FORMATS[k][1])); if (f !== undefined) this.raise(FORMATS[f], f === RGBA_BPTC_Format ? 16 : 8); }

  /** Pictures that are still on their way and wanted. */ get busy(): number { return this.out + this.loads.length; }

  add(tile: string, i: number, j: number, l: LaidOut | null): void {
    if (!this.map || this.off) return; this.trust(i, j, l?.map ?? null); if (!l) return;
    const pages = l.pages.map((p): Page => ({ ...p, tile, blocks: [], d: 1e9, full: -1, small: -1, f: 0, shown: 0, asked: 0, failed: false, gone: false })); for (const b of l.blocks) pages[b.page]?.blocks.push(b); for (const p of pages) if (p.blocks.length) this.pages.push(p); this.since = 1e9;
  }
  drop(tile: string, i: number, j: number): void {
    if (!this.map) return; for (const p of this.pages) if (p.tile === tile) { p.gone = true; this.free(p, 2); this.free(p, 1); p.shown = 0; p.f = 0; this.write(p); this.moving.delete(p); } this.loads = this.loads.filter((l) => !l.p.gone); this.pages = this.pages.filter((p) => !p.gone); this.trust(i, j, null);
  }
  private trust(i: number, j: number, data: Uint8Array | null): void { const gl = this.gl; subImage(this.r, this.map!, { x: (i & 3) * FLOOR_TRUST, y: (j & 3) * FLOOR_TRUST, w: FLOOR_TRUST, h: FLOOR_TRUST, format: gl.RED, type: gl.UNSIGNED_BYTE, data: data ?? (this.zero ??= new Uint8Array(FLOOR_TRUST * FLOOR_TRUST)) }); }
  private zero: Uint8Array | null = null; private cell = new Uint8Array(4);
  /** The blocks of a page in the table: which layer, where in it, how far it has come in, and how high the road is there. */
  private write(p: Page): void {
    const gl = this.gl, sharp = p.shown === 2, layer = p.shown ? this.layer(p.shown, sharp ? p.full : p.small) + 1 : 0; for (const b of p.blocks) { this.cell.set([layer, sharp ? b.at : 4 + (p.small & 3) * 4 + b.at, Math.round(p.f * 255), Math.max(0, Math.min(255, Math.round((b.y - LOW) * 4)))]); subImage(this.r, this.map!, { x: ((b.x / FLOOR_BLOCK) & (ROWS - 1)) * 4, y: MAP + ((b.z / FLOOR_BLOCK) & (ROWS - 1)), w: 4, h: 1, format: gl.RED, type: gl.UNSIGNED_BYTE, data: this.cell }); }
  }
  /** The sharp pages have the first layers, the halves those behind them. */ private layer(n: 1 | 2, slot: number): number { return n === 2 ? slot : this.fulls.length + (slot >> 2); }
  private free(p: Page, n: 1 | 2): void { if (n === 2) { if (p.full >= 0) this.fulls[p.full] = null; p.full = -1; } else { if (p.small >= 0) this.smalls[p.small] = null; p.small = -1; } }

  /** Every frame. Once in a while it decides which pages should be here; new ones fade in; a slice of what has arrived goes to the chip. `all`: do not hold back, somebody waits for a still picture. */
  update(x: number, z: number, dt: number, all = false): void {
    if (!this.map || this.off) return; const a = this.at; if ((a.t += dt) > .25) { const k = Math.hypot(x - a.x, z - a.z) < 30 ? 1 / a.t : 0; a.vx = (x - a.x) * k; a.vz = (z - a.z) * k; a.x = x; a.z = z; a.t = 0; }
    for (const p of this.moving) { p.f = Math.min(1, p.f + dt * (all ? 9 : p.f < .5 ? 1.1 : 1.4)); this.write(p); if (p.f >= 1) this.moving.delete(p); } this.pour(all ? Infinity : SLICE);
    const far = this.set.mb > 0 ? this.reach || this.set.far : 0; U.uLaid.value = this.stack && this.pages.length ? far : 0; if ((this.since += dt) < .2 || !this.pages.length || !far) return; this.since = 0; const ax = x + a.vx * .8, az = z + a.vz * .8; // look a little ahead of the cab
    for (const p of this.pages) { p.d = 1e9; for (const b of p.blocks) p.d = Math.min(p.d, Math.min(Math.hypot(Math.max(0, b.x - x, x - b.x - FLOOR_BLOCK), Math.max(0, b.z - z, z - b.z - FLOOR_BLOCK)), Math.hypot(Math.max(0, b.x - ax, ax - b.x - FLOOR_BLOCK), Math.max(0, b.z - az, az - b.z - FLOOR_BLOCK)))); } this.pages.sort((p, q) => p.d - q.d);
    for (const p of this.pages) { if (p.full >= 0 && p.d > this.set.sharp * 1.5 + 6) { if (p.shown === 2) { p.shown = p.small >= 0 ? 1 : 0; p.f = p.shown; this.moving.delete(p); this.write(p); } if (!this.loads.some((l) => l.p === p && l.n === 2)) this.free(p, 2); } if (p.small >= 0 && p.full < 0 && p.d > far * 1.25 + 10 && !this.loads.some((l) => l.p === p)) this.hide(p); }
    // something for the next streets, then what lies under the cab in full, then the rest
    for (const [n, to] of [[1, 50], [2, this.set.sharp], [1, far + 12]] as const) for (const p of this.pages) { if (this.out >= 3) return; if (p.d > to) break; if (p.failed || p.asked || (n === 1 ? p.small >= 0 : p.full >= 0 || p.small < 0)) continue; if (this.stack && !this.room(p, n)) continue; void this.fetch(p, n); }
  }
  private hide(p: Page): void { this.free(p, 1); if (p.shown === 1) { p.shown = 0; p.f = 0; this.moving.delete(p); this.write(p); } }
  /** Is there a place for this page, or one that somebody much further away can give up? */
  private room(p: Page, n: 1 | 2): boolean {
    const l = n === 2 ? this.fulls : this.smalls; if (l.includes(null)) return true; const w = l.filter((q): q is Page => !!q && !this.loads.some((o) => o.p === q)).sort((a, b) => b.d - a.d)[0]; if (!w || w.d < p.d * 1.2 + 8 || (n === 1 && w.full >= 0)) return false;
    if (n === 1) this.hide(w); else { if (w.shown === 2) { w.shown = w.small >= 0 ? 1 : 0; w.f = w.shown; this.moving.delete(w); this.write(w); } this.free(w, 2); } return true;
  }

  private async fetch(p: Page, n: 1 | 2): Promise<void> {
    p.asked = n; this.out++; try {
      const t = await this.file(this.folder + (n === 2 ? p.file : p.half)); if (this.gone || p.gone) return;
      const f = FORMATS[t.format as number], size = n === 2 ? FLOOR_PAGE : HALF, m = t.mipmaps as unknown as { data: Uint8Array; width: number; height: number }[]; if (!f) { this.off = true; U.uLaid.value = 0; console.warn('this graphics chip has no compressed textures that the road could use'); return; } if (!m[0] || m[0].width !== size || m[0].height !== size) { p.failed = true; console.warn(`road page ${p.file} is ${m[0]?.width} pixels wide`); return; }
      if (this.format[0] !== f[0] && !this.fulls.some((q) => q) && !this.smalls.some((q) => q)) this.raise(f, m[0].data.byteLength / ((size / 4) * (size / 4))); if (this.format[0] !== f[0]) { p.failed = true; console.warn(`road page ${p.file} came in another format`); return; }
      const l = n === 2 ? this.fulls : this.smalls; if (!this.room(p, n)) return; const slot = l.indexOf(null); l[slot] = p; if (n === 2) p.full = slot; else p.small = slot;
      const x = n === 2 ? 0 : (slot & 1) * HALF, y = n === 2 ? 0 : ((slot >> 1) & 1) * HALF, slices: Slice[] = [], b = this.format[1]; for (let k = 0; k < Math.min(LEVELS, m.length); k++) { const { width: w, height: h, data } = m[k], row = (w / 4) * b, most = Math.max(4, Math.floor(SLICE / row) * 4); for (let q = 0; q < h; q += most) { const c = Math.min(most, h - q); slices.push({ level: k, x: x >> k, y: (y >> k) + q, w, h: c, data: data.subarray((q / 4) * row, ((q + c) / 4) * row) }); } }
      this.loads.push({ p, n, slot, slices });
    } catch (e) { p.failed = true; if (!this.gone) console.warn('road', p.file, String(e)); } finally { p.asked = 0; this.out--; this.since = Math.max(this.since, .1); }
  }
  /** What has arrived goes to the chip a slice at a time, and is shown when the last one is there. */
  private pour(most: number): void {
    let n = 0; while (this.loads.length && n < most) {
      const l = this.loads[0], s = l.slices.shift(); if (s) { const gl = this.gl; this.hold(this.stack); gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, s.level, s.x, s.y, this.layer(l.n, l.slot), s.w, s.h, 1, this.format[0], s.data); this.hold(null); n += s.data.byteLength; }
      if (l.slices.length) continue; this.loads.shift(); const { p } = l; if (l.n === 1 && p.shown === 2) continue; p.f = l.n === 2 && p.shown === 1 && p.f >= .5 ? .5 : p.f; p.shown = l.n; this.moving.add(p); this.write(p);
    }
  }
  /** The stack is made while the game starts, in the format that pages will come in on this chip: 4 bits a pixel on most, 8 on some, and then half as many layers. The first bytes make the chip clear it all, which takes longer than a frame. Should the pages come in another format after all, it is made again. */
  private raise(f: [gl: number, ext: string], bytes: number): void {
    const gl = this.gl, t = gl.createTexture()!, T = gl.TEXTURE_2D_ARRAY; if (this.stack) gl.deleteTexture(this.stack); const n = Math.max(2, Math.floor((this.set.mb * 1e6) / ((FLOOR_PAGE / 4) ** 2 * bytes * 1.333))), sharp = Math.max(1, Math.round(n * .55)); gl.getExtension(f[1]); this.hold(t); gl.texStorage3D(T, LEVELS, f[0], FLOOR_PAGE, FLOOR_PAGE, n);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(T, a.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, this.r.capabilities.getMaxAnisotropy())); for (let l = 0; l < LEVELS; l++) gl.compressedTexSubImage3D(T, l, 0, 0, 0, 4, 4, 1, f[0], new Uint8Array(bytes)); this.hold(null);
    this.stack = t; this.format = [f[0], bytes]; this.fulls = Array.from({ length: sharp }, () => null); this.smalls = Array.from({ length: (n - sharp) * 4 }, () => null); this.reach = n < 10 ? this.set.far * .75 : this.set.far; (U.tFloor.value as ExternalTexture).sourceTexture = t as never;
  }
  /** For the checks. */
  stats(): { pages: number; sharp: number; halves: number; waiting: number; layers: number; mb: number } { const n = this.fulls.length + this.smalls.length / 4; return { pages: this.pages.length, sharp: this.pages.filter((p) => p.shown === 2).length, halves: this.pages.filter((p) => p.shown === 1).length, waiting: this.busy, layers: n, mb: Math.round((n * (FLOOR_PAGE / 4) ** 2 * this.format[1] * 1.333 + (this.map ? MAP * (MAP + ROWS) : 0)) / 1e5) / 10 }; }
  dispose(): void { this.gone = true; for (const t of [this.stack, this.blank]) if (t) this.gl.deleteTexture(t); this.map?.dispose(); U.tFloor.value = null; U.tLaid.value = null; }
}
