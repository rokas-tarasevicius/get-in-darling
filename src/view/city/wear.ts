import { DataTexture, ExternalTexture, FloatType, NearestFilter, RGBAFormat, RGBA_ASTC_4x4_Format, RGBA_BPTC_Format, RGBA_ETC2_EAC_Format, RGBA_S3TC_DXT1_Format, RGBA_S3TC_DXT5_Format, RGB_ETC1_Format, RGB_ETC2_Format, RGB_S3TC_DXT1_Format, type CompressedTexture, type WebGLRenderer } from 'three';
import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { SKIN_PAGE } from '../../contracts/skins';
import { subImage } from '../core/gpu';
import { dismiss, hire, Shelf, unpackWith } from '../core/packed';
import { U } from '../core/shared';
import { PATCHES, PER_TILE, SHADE_AT, type Panel, type Worn } from './build/worn';

/**
 * Puts the photographs on the walls (docs/SKINS.md, "Wearing"). All pages lie in one stack on the graphics chip: a sharp one fills a layer, four halves share
 * one. The pages nearest the camera are sharp, those further off are halves, the rest are not there. Nothing ever waits for a page: the drawn wall stands
 * first and the photograph fades in over it. A small table tells the shader where each wall stands and where its pictures are.
 *
 * The file of a sharp page holds its sharpest level alone; the softer ones are those of its half, which is always here before it. So no pixel is sent twice, and
 * a slow line has something on every wall before it has anything sharp.
 */
export interface WearSettings { /** Layers in the stack, 22 MB each at most. 0: no photographs. */ layers: number; /** Metres to which pages are sharp, and to which there are any. */ sharp: number; far: number }

/** Texels of the table that one wall takes, and walls in a row of it. */
const ROW = 32, ACROSS = 16, LEVELS = 6, HALF = SKIN_PAGE / 2;
/** Metres a second at which walls are worth their sharpest level half as far away as from a cab that stands. */ const RUSH = 4;
/** The compressed formats a page can arrive in, as sRGB pictures for WebGL2, and the extension that brings each. */
export const FORMATS: Record<number, [gl: number, ext: string]> = {
  [RGBA_ASTC_4x4_Format]: [0x93d0, 'WEBGL_compressed_texture_astc'], [RGBA_BPTC_Format]: [0x8e8d, 'EXT_texture_compression_bptc'], [RGB_ETC2_Format]: [0x9275, 'WEBGL_compressed_texture_etc'], [RGBA_ETC2_EAC_Format]: [0x9279, 'WEBGL_compressed_texture_etc'], [RGB_ETC1_Format]: [0x9275, 'WEBGL_compressed_texture_etc'],
  [RGB_S3TC_DXT1_Format]: [0x8c4c, 'WEBGL_compressed_texture_s3tc_srgb'], [RGBA_S3TC_DXT1_Format]: [0x8c4d, 'WEBGL_compressed_texture_s3tc_srgb'], [RGBA_S3TC_DXT5_Format]: [0x8c4f, 'WEBGL_compressed_texture_s3tc_srgb'],
};

interface Page { file: string; half: string; panels: Panel[]; tile: string; d: number; /** The same, but further while its walls turn their backs to us or lie behind a moving cab. It decides whether a page is worth sending for; one that is here goes by `d`, so that nothing comes and goes at a corner. */ e: number; /** Pixels to the metre, as most of it has them. */ dense: number; /** What is on the chip. */ has: 0 | 1 | 2; /** What is on its way. */ asked: 0 | 1 | 2; layer: number; /** Which quarter of the layer a half lies in. */ q: number; failed: boolean }
interface Wall { p: Panel; pages: Page[]; fade: number }

export class Wear {
  private table = new Float32Array(ROW * ACROSS * ((16 * PER_TILE) / ACROSS) * 4); private map = new DataTexture(this.table, ROW * ACROSS, (16 * PER_TILE) / ACROSS, RGBAFormat, FloatType);
  private pages = new Map<string, Page[]>(); private walls = new Map<number, Wall>(); private tiles = new Map<string, number[]>(); private rising = new Set<Wall>();
  private stack: WebGLTexture | null = null; private format = 0; private layers: { full: Page | null; halves: (Page | null)[] }[] = []; private loader: KTX2Loader | null = null; private out = 0; private since = 1e9; private gone = false; private off = false;
  constructor(private r: WebGLRenderer, public set: WearSettings, private folder: string, private transcoder: string) {
    this.map.minFilter = this.map.magFilter = NearestFilter; this.map.generateMipmaps = false; this.map.needsUpdate = true; r.initTexture(this.map); U.tWorn.value = this.map; const gl = r.getContext() as WebGL2RenderingContext, t = gl.createTexture()!; this.hold(t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, 1, 1, 1); this.hold(null); this.blank = t; U.tSkin.value = new ExternalTexture(t as never);
  }
  private blank: WebGLTexture;
  /** Take a texture in hand without confusing three.js about what is bound where. */ private hold(t: WebGLTexture | null): void { const gl = this.r.getContext() as WebGL2RenderingContext, s = this.r.state as unknown as { activeTexture(u: number): void; bindTexture(target: number, t: WebGLTexture | null): void }; s.activeTexture(gl.TEXTURE0 + 15); s.bindTexture(gl.TEXTURE_2D_ARRAY, t); }
  private shelf = new Shelf();
  /** Fetches and unpacks a page, for walls and road. What has been here before comes out of memory. */ async open(url: string): Promise<CompressedTexture> { const b = await this.shelf.get(url); return unpackWith((this.loader ??= hire(this.r, this.transcoder)), b); }
  /** Pictures still on their way for walls that want them. */ get busy(): number { return this.out; }

  add(tile: string, w: Worn | null): void {
    if (!w || !this.set.layers || this.off) return; const pages = w.pages.map((p): Page => ({ ...p, panels: [], tile, d: 1e9, e: 1e9, dense: 0, has: 0, asked: 0, layer: -1, q: 0, failed: false })), ids: number[] = [];
    for (const p of w.panels) { const own = p.patches.map((q) => pages[q.page]!).filter(Boolean); for (const q of new Set(own)) q.panels.push(p); this.walls.set(p.id, { p, pages: own, fade: 0 }); ids.push(p.id); this.write(this.walls.get(p.id)!); }
    for (const g of pages) { let sum = 0, all = 0; for (const p of g.panels) for (const q of p.patches) if (pages[q.page] === g) { const area = (q.x1 - q.x0) * (q.y1 - q.y0); sum += area * (q.h / Math.max(.01, q.y1 - q.y0)); all += area; } g.dense = all ? sum / all : 1; }
    this.pages.set(tile, pages); this.tiles.set(tile, ids); this.since = 1e9;
  }
  drop(tile: string): void {
    for (const p of this.pages.get(tile) ?? []) { this.free(p); p.failed = true; } this.pages.delete(tile);
    for (const id of this.tiles.get(tile) ?? []) { const w = this.walls.get(id); if (w) { this.rising.delete(w); this.walls.delete(id); } this.table.fill(0, this.at(id), this.at(id) + ROW * 4); this.send(id); } this.tiles.delete(tile);
  }

  private at(id: number): number { return ((id >> 4) * ROW * ACROSS + (id & (ACROSS - 1)) * ROW) * 4; }
  private send(id: number): void { const gl = this.r.getContext() as WebGL2RenderingContext, o = this.at(id); subImage(this.r, this.map, { x: (id & (ACROSS - 1)) * ROW, y: id >> 4, w: ROW, h: 1, format: gl.RGBA, type: gl.FLOAT, data: this.table.subarray(o, o + ROW * 4) }); }
  /** One wall in the table: its frame, how far its photograph has faded in, and every patch with its place in the stack. */
  private write(w: Wall): void {
    const { p } = w, o = this.at(p.id), t = this.table; t.set([p.x, p.z, p.y, p.k, p.tx, p.tz, p.at, p.patches.length, w.fade], o); let top = 0, foot = 0;
    p.patches.forEach((q, i) => {
      const g = w.pages[i], on = g && g.has > 0, half = on && g.has === 1, s = q.h / Math.max(.01, q.y1 - q.y0) / SKIN_PAGE, k = half ? .5 : 1, over = (y: number, d: number): boolean => p.patches.some((r, j) => j !== i && w.pages[j]?.has && r.y0 < y + d * .1 && r.y1 > y + d * .3 - .01 && r.y0 < y + .02 && r.x0 < q.x1 - .1 && r.x1 > q.x0 + .1);
      if (over(q.y1, 1)) top |= 1 << i; if (q.y0 > .05 && !p.patches.some((r, j) => j !== i && w.pages[j]?.has && r.y0 < q.y0 - .1 && r.y1 > q.y0)) foot |= 1 << i;
      /* The section of a long front beside it stays drawn: a hand's breadth or two from one into the other, on both sides. */
      const next = (x: number): boolean => p.patches.some((r, j) => j !== i && w.pages[j]?.has && r.x0 < x + .06 && r.x1 > x - .06 && r.y0 < q.y1 - .1 && r.y1 > q.y0 + .1);
      if (q.x0 > .06 && !next(q.x0)) top |= 1 << (i + PATCHES); if (q.x1 < (p.wide ?? 0) - .06 && !next(q.x1)) foot |= 1 << (i + PATCHES);
      t.set([q.x0, q.y0, q.x1, q.y1, on ? g.layer : -1, (q.u / SKIN_PAGE) * k + (half ? (g.q & 1) * .5 : 0), (q.v / SKIN_PAGE) * k + (half ? (g.q >> 1) * .5 : 0), s * k], o + (3 + i * 2) * 4);
    }); t[o + 9] = top; t[o + 10] = foot; t[o + 11] = p.shades.length; p.shades.forEach((q, i) => t.set([q.x0, q.x1, q.y, q.drop, q.out, q.edge, 0, 0], o + (SHADE_AT + i * 2) * 4)); this.send(p.id);
  }

  /** Room for a page: a layer of its own, or a quarter of one. */
  private place(p: Page, full: boolean): boolean {
    if (full) { const n = this.layers.findIndex((l) => !l.full && l.halves.every((h) => !h)); if (n < 0) return false; this.layers[n].full = p; p.layer = n; p.q = 0; return true; }
    let n = this.layers.findIndex((l) => !l.full && l.halves.some((h) => h) && l.halves.some((h) => !h)); if (n < 0) n = this.layers.findIndex((l) => !l.full && l.halves.every((h) => !h)); if (n < 0) return false; const q = this.layers[n].halves.findIndex((h) => !h); this.layers[n].halves[q] = p; p.layer = n; p.q = q; return true;
  }
  private free(p: Page): void { for (const l of this.layers) { if (l.full === p) l.full = null; l.halves.forEach((h, i) => { if (h === p) l.halves[i] = null; }); } p.has = 0; p.layer = -1; }

  /** Where the camera was a quarter of a second ago, and how fast it goes, metres a second. */ private was = { x: 1e9, z: 1e9, t: 0, vx: 0, vz: 0 };
  /** Pixels that a metre fills at a distance of one metre (`City.fine`). */ fine = Infinity;
  /** Metres to which a page is worth its sharpest level: beyond, its half already has a pixel for every pixel of the screen. At speed nobody reads a wall that goes by: that is half as far at `RUSH`, and a cab that stops has it a moment later. */
  private keen(p: Page, speed = 0): number { return Math.min(this.set.sharp, (2 * this.fine) / p.dense) / (1 + speed / RUSH); }
  /** Every frame. Decides now and then which pages should be here, and lets new photographs fade in. */
  update(x: number, z: number, dt: number): void {
    if (this.rising.size) for (const w of [...this.rising]) { w.fade = Math.min(1, w.fade + dt * 2.2); this.table[this.at(w.p.id) + 8] = w.fade; this.send(w.p.id); if (w.fade >= 1) this.rising.delete(w); }
    const a = this.was; if ((a.t += dt) > .25) { const k = Math.hypot(x - a.x, z - a.z) < 40 ? 1 / a.t : 0; a.vx = (x - a.x) * k; a.vz = (z - a.z) * k; a.x = x; a.z = z; a.t = 0; }
    if ((this.since += dt) < .3 || !this.pages.size || this.off) return; const speed = Math.hypot(a.vx, a.vz), moving = speed > 2, hx = moving ? a.vx / speed : 0, hz = moving ? a.vz / speed : 0; this.since = 0; const all = [...this.pages.values()].flat().filter((p) => p.panels.length && !p.failed);
    for (const p of all) { p.d = p.e = 1e9; for (const q of p.panels) { const L = q.long / q.k, u = Math.max(0, Math.min(L, (x - q.x) * q.tx + (z - q.z) * q.tz)), ox = x - q.x - q.tx * u, oz = z - q.z - q.tz * u, d = Math.hypot(ox, oz), back = oz * q.tx - ox * q.tz < -.5, past = ox * hx + oz * hz > 15; p.d = Math.min(p.d, d); p.e = Math.min(p.e, back || past ? d * 1.6 + 25 : d); } } const by = (p: Page): number => (p.has ? p.d : p.e); all.sort((a, b) => by(a) - by(b));
    // the nearest are sharp as long as there is room for halves of all the others
    let left = (this.layers.length || this.set.layers) * 4; const want = new Map<Page, 0 | 1 | 2>(), near = all.filter((p) => by(p) < this.set.far), rest = near.length; near.forEach((p, i) => { const sharp = (p.has === 2 ? p.d < this.keen(p) * 1.35 : p.e < this.keen(p, speed)) && left - 4 >= Math.min(rest - i - 1, 8); const n = sharp ? 4 : 1; if (left >= n) { want.set(p, sharp ? 2 : 1); left -= n; } });
    for (const p of all) if (p.has && !want.has(p) && p.d > this.set.far * 1.2) this.leave(p);
    // first something on every wall that is close, then the sharp ones, then what is far off
    for (const [some, to] of [[1, 60], [2, Infinity], [1, Infinity]] as const) for (const [p, n] of want) { if (this.out >= 3) return; if (p.asked || by(p) > to || (some === 1) !== (p.has === 0)) continue; const next = p.has === 0 ? 1 : n; if (p.has >= next && !(p.has === 2 && n === 1 && this.tight(all, want))) { if (p.has < n && this.fits(p, true)) void this.fetch(p, 2); continue; } if (p.has !== next && this.clear(p, next === 2, all, want)) void this.fetch(p, next as 1 | 2); }
  }
  /** Takes a page off the walls again. */
  private leave(p: Page): void { this.free(p); for (const q of p.panels) { const w = this.walls.get(q.id); if (w) { if (!w.pages.some((g) => g.has)) { w.fade = 0; this.rising.delete(w); } this.write(w); } } }
  /** Whether a page would find room now, counting what it takes up itself. Asked before it is fetched: a page that came and found none was thrown away and sent for again, ten times a second. */
  private fits(p: Page, full: boolean): boolean { return !this.layers.length || this.layers.some((l) => (!l.full || l.full === p) && (full ? l.halves.every((h) => !h || h === p) : l.full === p || l.halves.some((h) => !h || h === p))); }
  /** Makes room by letting go of pages that nobody wants any more, the furthest first. */
  private clear(p: Page, full: boolean, all: Page[], want: Map<Page, 0 | 1 | 2>): boolean { for (let i = all.length - 1; i >= 0 && !this.fits(p, full); i--) { const o = all[i]; if (o !== p && o.has && !o.asked && !want.has(o)) this.leave(o); } return this.fits(p, full); }
  /** Somebody else waits for room. */
  private tight(all: Page[], want: Map<Page, 0 | 1 | 2>): boolean { return all.some((p) => !p.has && !p.asked && (want.get(p) ?? 0) > 0) && !this.layers.some((l) => !l.full && l.halves.some((h) => !h)); }

  private async fetch(p: Page, n: 1 | 2): Promise<void> {
    p.asked = n; this.out++; try {
      const t = await this.open(this.folder + (n === 2 ? p.file : p.half)), m = t.mipmaps as unknown as { data: Uint8Array; width: number; height: number }[]; if (n === 2 && m.length === 1) m.push(...((await this.open(this.folder + p.half)).mipmaps as unknown as typeof m)); if (this.gone || p.failed) return;
      const f = FORMATS[t.format as number], size = n === 2 ? SKIN_PAGE : HALF; if (!f || !m[0] || m[0].width !== size || m[0].height !== size) { this.off = !f; p.failed = true; console.warn(f ? `skin page ${p.file} is ${m[0]?.width} pixels wide` : 'this graphics chip has no compressed textures that skins could use'); return; }
      if (!this.stack) this.raise(f); else if (this.format !== f[0]) { p.failed = true; console.warn(`skin page ${p.file} came in another format`); return; }
      const was = { layer: p.layer, q: p.q, has: p.has }; if (was.has) this.free(p); if (!this.place(p, n === 2)) { if (was.has) { this.place(p, was.has === 2); p.has = was.has; } return; }
      this.put(p, n, m); p.has = n; for (const q of p.panels) { const w = this.walls.get(q.id); if (!w) continue; if (w.fade < 1) this.rising.add(w); this.write(w); }
    } catch (e) { p.failed = true; if (!this.gone) console.warn('skin', p.file, String(e)); } finally { p.asked = 0; this.out--; this.since = 1e9; }
  }
  /** The stack is made when the first page has shown in which format they come. */
  private raise(f: [number, string]): void {
    const gl = this.r.getContext() as WebGL2RenderingContext, t = gl.createTexture()!, T = gl.TEXTURE_2D_ARRAY; gl.getExtension(f[1]); this.hold(t); gl.texStorage3D(T, LEVELS, f[0], SKIN_PAGE, SKIN_PAGE, this.set.layers);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(T, a.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, this.r.capabilities.getMaxAnisotropy())); this.hold(null);
    this.stack = t; this.format = f[0]; this.layers = Array.from({ length: this.set.layers }, () => ({ full: null, halves: [null, null, null, null] })); (U.tSkin.value as ExternalTexture).sourceTexture = t as never;
  }
  private put(p: Page, n: 1 | 2, m: { data: Uint8Array; width: number; height: number }[]): void {
    const gl = this.r.getContext() as WebGL2RenderingContext, T = gl.TEXTURE_2D_ARRAY, x = n === 2 ? 0 : (p.q & 1) * HALF, y = n === 2 ? 0 : (p.q >> 1) * HALF; this.hold(this.stack); for (let l = 0; l < Math.min(LEVELS, m.length); l++) gl.compressedTexSubImage3D(T, l, x >> l, y >> l, p.layer, m[l].width, m[l].height, 1, this.format, m[l].data); this.hold(null);
  }
  /** For the checks. */
  stats(): { walls: number; pages: number; sharp: number; halves: number; waiting: number } { const all = [...this.pages.values()].flat(); return { walls: this.walls.size, pages: all.length, sharp: all.filter((p) => p.has === 2).length, halves: all.filter((p) => p.has === 1).length, waiting: this.out }; }
  dispose(): void { this.gone = true; if (this.loader) dismiss(this.r); this.loader = null; const gl = this.r.getContext() as WebGL2RenderingContext; for (const t of [this.stack, this.blank]) if (t) gl.deleteTexture(t); this.map.dispose(); U.tSkin.value = null; U.tWorn.value = null; }
}
