import { ClampToEdgeWrapping, DataArrayTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RedFormat, RepeatWrapping, RGBAFormat, SRGBColorSpace, Texture, UnsignedByteType, type WebGLRenderer } from 'three';
import { LAYERS } from '../city/kit/mats';
import type { PrintIndex } from '../city/kit/print';
import { PRINT, REACH, ROOM, ROOMS } from '../city/build/stuff';
import { Decoder } from './decode';
import { packedSheet, PackedStack, STRIP, Unpacker } from './packed';
import { U } from './shared';

export interface RoomInfo { id: string; kind: string; avg: [number, number, number]; w: number; h: number; d: number }
interface MatInfo { metres: number; heightMm: number; rough: [number, number]; mean: [number, number, number] }
/** Sizes the walls and the ground come in. Every visit begins with all of them at the first size, in one small file; the others come one material at a time, when it is close enough to show the difference. */
export const SIZES = [128, 512, 1024, 2048] as const;
/** Seconds after the first street stands before the sharpest size is sent for: whoever only looks in does not pay for it. */
const STAY = 20;
/** Looks (four a second) in a row that a size has to be called for before it is sent for. A bollard that sweeps past the lens for a moment orders nothing; whoever stops beside it gets it. */
const CALLS: Record<number, number> = { 1024: 2, 2048: 6 }, /** The same for the large printed sheet. */ SHEET_CALLS = 3;
/** Metres a second at which half as many pixels do: at speed nobody sees two millimetres of tarmac. */ const RUSH = 9;
/** Metres that the picture of a room covers. */ const WIDE = 5; /** Nobody waits for a room behind a window that is no wider than this on the screen, before the first picture of a visit is up. */ const FAR_ROOM = 320;
/** Pixels to the metre of road signs and ironwork on the smaller printed sheet. */ const PRINTED = 250;
/** The tarmac's relief is looked at closer than its size asks for, by this much (`ground` in `glsl-ground.ts`). */ const TAR = new Set(['asphalt', 'asphalt-old', 'footway-asphalt']), CLOSER = 1 / .55;

const blobOf = async (url: string): Promise<Blob | null> => { try { const r = await fetch(url); return r.ok && r.headers.get('content-type')?.startsWith('image') ? await r.blob() : null; } catch { return null; } };
const picture = async (by: Decoder, url: string, width?: number, height = width): Promise<ImageBitmap | null> => {
  const b = await blobOf(url); return b && by.open(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(width ? { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' as const } : {}) });
};
const json = async <T>(url: string, d: T): Promise<T> => { try { const r = await fetch(url); return r.ok ? ((await r.json()) as T) : d; } catch { return d; } };

/** The large sheets have come once in this visit, and are in the browser's own store. */ let had = false;
const nextPicture = (): Promise<void> => new Promise((go) => { let done = false; const end = (): void => { if (!done) { done = true; go(); } }; requestAnimationFrame(end); setTimeout(end, 120); });

function tex(img: ImageBitmap | null, o: { srgb?: boolean; repeat?: boolean; aniso?: number }): Texture {
  const t = img ? new Texture(img) : new DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, RGBAFormat);
  t.colorSpace = o.srgb ? SRGBColorSpace : NoColorSpace; t.wrapS = t.wrapT = o.repeat ? RepeatWrapping : ClampToEdgeWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = o.aniso ?? 4; t.flipY = false; t.needsUpdate = true; if (img) t.onUpdate = () => { t.onUpdate = null; img.close(); }; /* it is on the graphics chip now, and 16 MB of it would stay here */ return t;
}
/** An empty texture array, allocated once and filled layer by layer. */
export function emptyArray(w: number, h: number, n: number, o: { srgb?: boolean; red?: boolean; repeat?: boolean; aniso?: number }): DataArrayTexture {
  const t = new DataArrayTexture(null, w, h, n); t.format = o.red ? RedFormat : RGBAFormat; t.type = UnsignedByteType; t.colorSpace = o.srgb ? SRGBColorSpace : NoColorSpace;
  t.wrapS = t.wrapT = o.repeat ? RepeatWrapping : ClampToEdgeWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = o.aniso ?? 1; t.source.dataReady = false; t.needsUpdate = true; return t;
}

/**
 * A row of pictures that get sharper one by one, in one stack or in two side by side (colour and relief). Each has a size that is here and a size that the eye
 * could make use of. Where a size has not come, the stack holds the picture's plain average, and the shader is told not to look there (`least`).
 */
export class Row {
  has: number[] = []; private want: number[] = []; private ask: number[] = []; /** By picture and size: looks in a row that have called for it. */ private calls: number[][] = []; private shown: number[] = []; private coming = new Set<number>(); private lost = new Map<number, number>(); /** Sizes up to this one can be looked at. */ private open = 0; private opening: Promise<void> = Promise.resolve(); private due = 0;
  constructor(readonly name: string, readonly stacks: readonly { dir: string; to: PackedStack }[], private readonly sizes: readonly number[], private readonly least: (i: number, share: number) => void, private readonly now: () => number = () => performance.now()) {}
  get most(): number { return Math.max(...this.stacks.map((s) => s.to.top)); }
  /** All of them have come at the first size. */
  begin(n: number): void { const s = this.sizes[0]!; this.has = Array(n).fill(s); this.want = Array(n).fill(s); this.ask = Array(n).fill(0); this.calls = Array.from({ length: n }, () => this.sizes.map(() => 0)); this.shown = Array(n).fill(s); for (let i = 0; i < n; i++) this.least(i, 1 / s); this.open = s; for (const { to } of this.stacks) to.floor(s); }
  /** Picture `i` is this many pixels wide on the screen where it is closest. `cap`: no sharper than this for now. `calls`: looks in a row, by size, that it takes. */
  look(i: number, pixels: number, cap = Infinity, calls: Record<number, number> = {}): void {
    if (i >= this.has.length) return; this.ask[i] = pixels; const top = Math.min(cap, this.most); let w = this.sizes[0]!; for (const s of this.sizes) if (s <= top && w < pixels * .95) w = s;
    const n = this.calls[i]!; let sure = this.sizes[0]!; this.sizes.forEach((s, k) => { n[k] = w >= s ? n[k]! + 1 : 0; if (n[k]! >= (calls[s] ?? 1)) sure = s; }); this.want[i] = sure;
  }
  /** Softer than it should be, counting only sizes up to `to`. */
  private lacks(i: number, to = Infinity): boolean { return Math.min(this.want[i]!, to) > this.has[i]! && !((this.lost.get(i) ?? 0) > this.now()); }
  waiting(to = Infinity): boolean { return this.has.some((_, i) => this.lacks(i, to)); }
  /** Something is on its way, or here and not in sight yet. */ get moving(): boolean { return this.coming.size > 0 || this.due > this.open || this.has.some((h, i) => Math.min(h, this.open) > this.shown[i]! * 1.001); }
  /** The one that looks worst, and the size it needs next. */
  next(to = Infinity): { i: number; size: number; need: number } | null {
    let best: { i: number; size: number; need: number } | null = null; for (let i = 0; i < this.has.length; i++) { if (this.coming.has(i) || !this.lacks(i, to)) continue; const need = this.ask[i]! / this.has[i]!; if (!best || need > best.need) best = { i, size: this.sizes.find((s) => s > this.has[i]!)!, need }; } return best;
  }
  take(i: number): void { this.coming.add(i); }
  /** Colour has come and lies in its stack; its relief may still be on the way. Without this note the average went over it, and concrete stayed flat for the whole visit. */
  laid(to: PackedStack, i: number, size: number): void { let l = this.there.get(to); if (!l) this.there.set(to, (l = [])); l[i] = size; }
  private readonly there = new Map<PackedStack, number[]>(); private lies(to: PackedStack, i: number): number { return Math.max(this.has[i]!, this.there.get(to)?.[i] ?? 0); }
  /** It is in its place, or it did not come: then it is asked for again in a minute. */
  got(i: number, size: number, here: boolean, pause: () => Promise<void>): void { this.coming.delete(i); if (!here) { this.lost.set(i, this.now() + 60000); return; } this.has[i] = size; if (size > this.due) { this.due = size; this.opening = this.opening.then(() => this.reveal(size, pause)); } }
  /** Lets the chip look at a new size, after filling it with the average of every picture that has not come in it. */
  private async reveal(size: number, pause: () => Promise<void>): Promise<void> { for (const { to } of this.stacks) if (to.top >= size) { for (let i = 0; i < this.has.length; i++) if (this.lies(to, i) < size) { if (size > 512) await pause(); if (this.lies(to, i) < size) for (let s = size > 512 ? size : this.sizes[0]! * 2; s <= size; s *= 2) { const parts = s > STRIP ? (s / STRIP) * 2 : 1; for (let part = 0; part < parts; part++) { if (part) await pause(); if (this.lies(to, i) < size) to.blank(i, s, part, parts); } } } to.floor(size); } this.open = size; }
  /** Every frame: what has come gets sharp in about a second. `all`: at once. */
  fade(dt: number, all = false): void { for (let i = 0; i < this.has.length; i++) { const to = Math.min(this.has[i]!, this.open), at = this.shown[i]!; if (at >= to) continue; const s = (this.shown[i] = all ? to : Math.min(to, at * 2 ** (dt * 1.6))); this.least(i, 1 / s); } }
}
/**
 * Every picture the city shares: walls and ground, rooms, print, signs. The textures exist from the start, so a scene can be put together straight
 * away; what is in them arrives behind the front page. A missing file leaves neutral grey, never an error.
 */
export class Library {
  rooms: RoomInfo[] = []; print: PrintIndex = { size: 2048, regions: {} }; /** Resolves when `rooms` and `print` are known, long before the pictures are there. */ readonly index: Promise<void>; /** Resolves when every picture is in its place, small. */ readonly ready: Promise<void>;
  private readonly alb: PackedStack; private readonly nrm: PackedStack; private readonly inside: PackedStack; private readonly text: DataArrayTexture; private readonly own: Texture[] = []; private gone = false; private readonly walls: Row; private readonly within: Row; private readonly metres: number[] = []; private readonly by: Unpacker;
  private full: Promise<void> | null = null;
  private flying = 0; private sheetCalls = 0; private hurry = false; private began = 0; /** Nothing moves: then more of them may come at a time. */ private still = false; private looks = 0; private sheet: 'small' | 'wanted' | 'coming' | 'large' = 'small'; private readonly spare: boolean; private filled = false; /** Nobody can drive yet: what is asked for now is waited for. */ private first = true;
  constructor(private readonly r: WebGLRenderer, private readonly base: string, /** Pixels across a wall or a stretch of road, at the most. */ private readonly size: number, private readonly aniso: number, /** Height of a page of lettering. */ readonly page = 2048, /** Rooms no larger than 512, print and screens at half size: for phones. */ private readonly half = false, /** Pixels across a material's relief, at the most. */ relief = size) {
    const n = LAYERS.length; this.alb = new PackedStack(r, size, n, { srgb: true, aniso }); this.nrm = new PackedStack(r, Math.min(size, relief), n, { aniso }); this.inside = new PackedStack(r, half ? 512 : 1024, ROOMS, { srgb: true, aniso: 4, once: true }); this.text = emptyArray(2048, page, 16, { red: true, aniso: 4 });
    r.initTexture(this.text); U.tAlb.value = this.alb.texture; U.tNrh.value = this.nrm.texture; U.tRooms.value = this.inside.texture; U.tText.value = this.text; this.spare = !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    this.walls = new Row('walls', [{ dir: 'alb', to: this.alb }, { dir: 'nrm', to: this.nrm }], SIZES, (i, v) => { U.uLayer.value[i]!.y = v; }); this.within = new Row('rooms', [{ dir: 'rooms', to: this.inside }], SIZES.slice(0, 3), (i, v) => { U.uRoomLeast.value[i] = v; });
    const dir = this.dir; this.index = Promise.all([json<{ rooms: RoomInfo[] }>(`${dir}rooms.json`, { rooms: [] }), json<PrintIndex>(`${dir}print.json`, { size: 2048, regions: {} })]).then(([rooms, print]) => { this.rooms = rooms.rooms.slice(0, ROOMS); this.print = print; }); this.by = new Unpacker(r, `${base}basis/`); this.ready = this.fill().then(() => { this.filled = true; this.pump(); });
  }
  private get dir(): string { return `${this.base}textures/city/`; }
  private keep(t: Texture): Texture { this.own.push(t); return t; }
  private async fill(): Promise<void> {
    const { dir } = this;
    const [materials] = await Promise.all([json<Record<string, MatInfo>>(`${dir}materials.json`, {}), this.index]);
    LAYERS.forEach((name, i) => { const m = materials[name] ?? { metres: 2, heightMm: 2, rough: [.8, .8] }; this.metres[i] = m.metres; U.uLayer.value[i]!.set(1 / m.metres, 1, m.rough[0], m.rough[1]); });
    await Promise.all([
      this.all(this.walls, LAYERS.length).then(() => { U.uAvg.value = Math.log2(this.alb.top) - 5; }), this.all(this.within, this.rooms.length),
      had ? this.rest() : this.sheets(`${this.base}textures/first/`),
    ]);
  }
  /** The four large sheets every street shares, or their small copies. `pause`: somebody looks on, so one after the other, and each is on the chip before anything is drawn with it. */
  private async sheets(from: string, pause?: () => Promise<void>): Promise<void> {
    const by = new Decoder(), one = async (name: string, u: { value: Texture | null }, o: Parameters<typeof tex>[1], ...at: [number, number] | []): Promise<void> => {
      const b = await picture(by, `${from}${name}.webp`, ...(this.half && pause ? at : [])), late = u === U.tPrint && this.sheet === 'large'; if (this.gone || late || (!b && u.value)) { b?.close(); return; } const t = tex(b, o); if (pause) { await pause(); if (this.gone) { t.dispose(); b?.close(); return; } this.r.initTexture(t); }
      const was = u.value; u.value = this.keep(t); if (was && this.own.includes(was)) { this.own.splice(this.own.indexOf(was), 1); was.dispose(); }
    };
    const jobs = [() => one('macro', U.tMacro, { repeat: true, aniso: 4 }), () => one('leaves', U.tLeaf, { srgb: true, aniso: 4 }), () => one('print', U.tPrint, { srgb: true, aniso: this.aniso }, 1024, 1024), () => one('screens', U.tScreen, { srgb: true, aniso: 4 }, 1024, 512)];
    if (pause) for (const j of jobs) await j(); else await Promise.all(jobs.map((j) => j())); by.dispose();
  }
  /** The front page is up: the large sheets take the place of the small ones. After that every library of this visit begins with them. */
  rest(): Promise<void> { return (this.full ??= (async () => { if (this.filled) await this.ready; if (!this.gone) { await this.sheets(this.dir, nextPicture); had = true; } })()); }
  /** Every picture of a row at the smallest size: they are the layers of one file. */
  private async all(row: Row, n: number): Promise<void> {
    await Promise.all(row.stacks.map(async ({ dir, to }) => { const p = await this.by.open(`${this.dir}${dir}/${SIZES[0]}.ktx2`); if (this.gone) return; if (!p) { console.warn(`no pictures in ${dir}`); return; } for (let i = 0; i < n; i++) to.put(i, p.format, p.levels.map((l) => { const one = l.data.byteLength / n; return { ...l, data: l.data.subarray(i * one, (i + 1) * one) }; })); })); if (!this.gone) row.begin(n);
  }

  /**
   * Told a few times a second: metres to the nearest of everything there is a picture of (`city/build/stuff.ts`), and how many pixels a metre fills at a distance of
   * one metre. Decides what is worth fetching. `cap`: nothing sharper than this for now. `speed`: metres a second.
   */
  look(near: Float32Array, pixels: number, cap = Infinity, speed = 0): void {
    if (!this.filled || this.gone) return; this.looks++; this.still = speed < 1; if (cap === Infinity) { this.began ||= performance.now(); if (this.first) { this.first = false; for (const i of this.owed.splice(0)) if (this.within.has[i] === SIZES[0]) this.send(this.within, i, SIZES[1]); } } const top = this.spare ? Math.min(512, cap) : cap, calls = this.hurry || cap < Infinity ? {} : CALLS, slow = 1 / (1 + speed / RUSH), wide = (d: number, m: number): number => (d >= REACH ? 0 : (m * pixels) / Math.max(.6, d)), /** At speed 512 still comes in time, and only what is finer waits. */ calm = (w: number): number => (w * slow > 512 ? w * slow : Math.min(w, 512));
    LAYERS.forEach((name, i) => this.walls.look(i, calm(wide(near[i]!, this.metres[i]!) * (TAR.has(name) ? CLOSER : 1)), top, calls)); this.rooms.forEach((_, i) => { const w = wide(near[ROOM + i]! + 1, WIDE); if (this.first && cap < Infinity && w > SIZES[0] && w < FAR_ROOM) { if (!this.owed.includes(i)) this.owed.push(i); this.within.look(i, 0, top, calls); } else this.within.look(i, calm(w), top, calls); }); 
    if (this.sheet === 'small' && this.size > 1024 && cap > 1024 && !this.spare) { this.sheetCalls = wide(near[PRINT]!, 1) * slow > PRINTED * .95 ? this.sheetCalls + 1 : 0; if (this.sheetCalls >= (this.hurry ? 1 : SHEET_CALLS)) this.sheet = 'wanted'; } this.pump();
  }
  /** Every frame. */ fade(dt: number): void { if (!this.filled) return; this.walls.fade(dt, this.hurry); this.within.fade(dt, this.hurry); }
  /** Somebody drives, and no longer only looks at the front page. */ stay(): void { this.began = -Infinity; }
  /** The sharpest size is worth its bytes only for somebody who stays. */ private get limit(): number { return this.hurry || performance.now() - this.began > STAY * 1000 ? Infinity : 1024; }
  /** Sends for what looks worst, a few at a time and never two in one picture while somebody is driving. */
  private pump(): void {
    if (this.gone || !this.filled) return; const { limit, first, hurry } = this; for (;;) {
      const a = this.walls.next(limit), b = this.within.next(limit), row = b && (!a || b.need > a.need) ? this.within : this.walls, j = row === this.within ? b : a;
      if (!j) { if (this.sheet === 'wanted' && limit > 1024 && this.flying < 2) { this.sheet = 'coming'; this.flying++; void this.fine().finally(() => { this.flying--; this.pump(); }); } return; }
      if (this.flying >= (first || hurry ? 8 : j.size <= 512 ? 5 : this.still ? 4 : 2)) return; this.send(row, j.i, j.size);
    }
  }
  private send(row: Row, i: number, size: number): void { this.flying++; row.take(i); void this.bring(row, i, size).then((here) => { if (!this.gone) row.got(i, size, here, nextPicture); }).finally(() => { this.flying--; this.pump(); }); }
  /** Rooms across the river that the front page does not wait for: they come right behind it. */ private readonly owed: number[] = [];
  private async bring(row: Row, i: number, size: number): Promise<boolean> {
    const name = row === this.walls ? LAYERS[i]! : this.rooms[i]!.id, late = !this.first; const all = await Promise.all(row.stacks.filter((s) => s.to.top >= size).map(async ({ dir, to }) => {
      const p = await this.by.open(`${this.dir}${dir}/${size}/${name}.ktx2`, late ? 'low' : 'high'); if (this.gone) return false; if (late) await nextPicture(); if (this.gone || !p) { if (!p) console.warn(`no picture ${dir}/${size}/${name}`); return false; } if (!to.takes(p.format)) return false; row.laid(to, i, size); /* from now on nobody paints its average here */ if (late) await to.pour(i, p.format, p.levels, nextPicture); else to.put(i, p.format, p.levels); return true;
    })); return all.every(Boolean);
  }
  /** Resolves when nothing that was looked at is softer than it has to be, up to this size. */
  async sharpTo(size: number): Promise<void> { await this.ready; while (!this.gone && (this.walls.waiting(size) || this.within.waiting(size))) await new Promise((go) => setTimeout(go, 15)); }
  /** Bring the sharpest sizes without waiting: for pictures that the look is judged by. */ rush(): void { this.hurry = true; this.pump(); }
  /** Something that would be seen is still on its way. */ get busy(): boolean { return !this.filled || !this.looks || this.flying > 0 || this.sheet === 'wanted' || this.sheet === 'coming' || [this.walls, this.within].some((r) => r.waiting() || r.moving); }
  /** Resolves when everything that could be seen from where we last looked is as sharp as this level shows it. */
  async sharp(): Promise<void> { this.rush(); await this.ready; await this.rest(); for (let still = 0; still < 3 && !this.gone; still = this.busy ? 0 : still + 1) { this.fade(0); await new Promise((go) => setTimeout(go, 30)); } }
  /** For the checks: how many pictures there are of each size, and what is still wanted. */
  stats(): Record<string, unknown> { const n = (r: Row): Record<string, number> => Object.fromEntries(SIZES.map((s) => [s, r.has.filter((h) => h === s).length])); return { walls: n(this.walls), rooms: n(this.within), sheet: this.sheet, flying: this.flying, list: LAYERS.flatMap((l, i) => (this.walls.has[i]! > 128 ? [`${l} ${this.walls.has[i]}`] : [])).join(', ') }; }
  /** Road signs, ironwork, posters and pub signs at twice the size, every one where it is on the small sheet. */
  private async fine(): Promise<void> {
    const p = await this.by.open(`${this.dir}print-4096.ktx2`, 'low'), t = p && !this.gone && p.levels[0]!.width <= this.r.capabilities.maxTextureSize ? await packedSheet(this.r, p, { srgb: true, aniso: this.aniso }, nextPicture) : null; this.sheet = 'large'; if (!t) return;
    if (this.gone) { t.dispose(); return; } const was = U.tPrint.value; U.tPrint.value = this.keep(t); was?.dispose();
  }
  dispose(): void { this.gone = true; this.by.dispose(); for (const t of [this.alb, this.nrm, this.inside, this.text, ...this.own]) t.dispose(); /* their pictures are gone from memory too, so nobody may ask for them again: as before the first of them came */ for (const u of [U.tMacro, U.tPrint, U.tScreen, U.tLeaf]) if (u.value && this.own.includes(u.value)) u.value = null; }
}
