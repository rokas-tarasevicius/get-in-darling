import { groupOf, type Marks } from '../../contracts/kept';

/**
 * What stays in the browser between visits. GitHub Pages lets a browser keep a file for ten minutes, and gives every file a new name tag with every version of the game: whoever
 * came back the next day asked for all of it again. So the game keeps the heavy files itself, in the browser's Cache Storage.
 *
 * Nobody can get stuck on an old version. The page always comes fresh, and brings a list with it: for every folder a mark made from what is in it (`scripts/release.mjs`). A file
 * is put away, and looked for, under its address and the mark of its folder, so one from another version is never found. And because the page and the files are published one after
 * the other, nothing is put away before the site with the files has said that it holds the same list (`kept.json`), and nothing that it sent before it did.
 *
 * Without a list (while working, or in a plain build) nothing is kept. A full disk, a private window, a browser that says no: then everything is fetched, as before. Used by
 * `Downloads` for the page and by the workers that fetch for themselves.
 */
/** Bytes this game may take up in all before it clears what was only fetched on the road, and what has to be free besides. */
const MOST = 400e6, SPARE = 200e6;
/** Files of one version arrive at their site within seconds of each other. */ const SPREAD = 180_000;
interface Held { url: string; key: string; made: number; body: Blob }
type Box = Pick<Cache, 'match' | 'put' | 'delete' | 'keys'>;
type Boxes = Pick<CacheStorage, 'has' | 'delete'> & { open(name: string): Promise<Box> };
export interface PantryOptions { /** Begins the names of the boxes. */ name: string; marks: Marks | null; boxes?: () => Boxes | undefined; fetch?: typeof fetch; estimate?: () => Promise<{ usage?: number; quota?: number }>; /** Everything of the start is here now, and need not be asked for next time. */ done?(id: string): void }

export class Pantry {
  private readonly first: string; private readonly road: string; private readonly boxes: Boxes | undefined; private readonly native: typeof fetch; private readonly there: Promise<Box[]>;
  /** Waits for a quiet moment. */ private held: Held[] = []; private open = false; private writing: Promise<void> | null = null; private full = false; private readonly said = new Map<string, Promise<number | null>>();
  constructor(private readonly o: PantryOptions) {
    this.first = `${o.name}.start`; this.road = `${o.name}.road`; this.native = o.fetch ?? globalThis.fetch.bind(globalThis); let b: Boxes | undefined; try { b = o.marks ? (o.boxes ?? ((): Boxes | undefined => (globalThis as { caches?: Boxes }).caches))() : undefined; } catch { /* Not allowed to look. */ } this.boxes = b;
    // Boxes that are not there yet hold nothing: a first visit does not ask for each file whether it is in one.
    this.there = (async () => { const l: Box[] = []; for (const n of [`${o.name}.start`, `${o.name}.road`]) if (await b?.has(n)) l.push(await b!.open(n)); return l; })().catch(() => []);
  }
  /** Address of the site a file of ours comes from, and the name it is kept under. */
  private about(url: string): { site: string; key: string } | null {
    const plain = url.split(/[?#]/)[0]!, m = /^(.*?\/)((?:map|models|textures|audio)\/.*)$/.exec(plain), group = m && groupOf(m[2]!), mark = group && this.o.marks?.of[group]; return mark ? { site: m![1]!, key: `${plain}?kept=${mark}` } : null;
  }
  /** The file, whole, or null when it has to be fetched. */
  async get(url: string): Promise<Response | null> {
    const at = this.about(url); if (!at) return null;
    try {
      for (const box of await this.there) { const r = await box.match(at.key); if (!r) continue; const b = await r.arrayBuffer(); if (b.byteLength === Number(r.headers.get('x-bytes'))) return new Response(b, { status: 200, headers: { 'content-type': r.headers.get('content-type') ?? '' } }); void box.delete(at.key).catch(() => undefined); }
    } catch { /* Then it is fetched. */ } return null;
  }
  /** For whoever fetches for themselves. */
  async fetch(url: string, init?: RequestInit): Promise<Response> { const had = await this.get(url); if (had) return had; const r = await this.native(url, init); if (r.ok && this.boxes && this.about(url)) void r.clone().blob().then((b) => this.put(url, r.headers.get('last-modified'), b), () => undefined); return r; }
  /** Something has been fetched. `made`: what its site said about when it was put there. */
  put(url: string, made: string | null, body: Blob): void { const at = this.boxes && !this.full && body.size ? this.about(url) : null, when = Date.parse(made ?? ''); if (at && when) { this.held.push({ url, key: at.key, made: when, body }); if (this.open) this.write(); } }
  /** The wheels are turning: now there is time to put things away. What comes from now on goes in the other box. Resolves when all of it is in. `tidy`: and throw away what is of no use any more. */
  release(tidy = true): Promise<void> { const first = this.held; this.held = []; this.open = true; this.writing = (async () => { if (await this.store(first, this.first)) this.o.done?.(this.o.marks!.id); if (tidy) await this.tidy(); })().catch(() => undefined); const w = this.writing; void w.then(() => { this.writing = null; this.write(); }); return w; }
  private write(): void { if (this.writing || !this.held.length) return; const l = this.held; this.held = []; this.writing = this.store(l, this.road).then(() => undefined, () => undefined); void this.writing.then(() => { this.writing = null; this.write(); }); }
  /** When the files of this version arrived at a site, or null when it holds another version, or does not say. */
  private since(site: string): Promise<number | null> {
    let p = this.said.get(site); if (!p) this.said.set(site, (p = this.native(`${site}kept.json`).then(async (r) => (r.ok && ((await r.json()) as Marks).id === this.o.marks!.id ? Date.parse(r.headers.get('last-modified') ?? '') || null : null)).catch(() => null))); return p;
  }
  /** Whether all of it is in. */
  private async store(files: Held[], name: string): Promise<boolean> {
    if (!this.boxes || this.full) return false; if (!files.length) return true; const { usage = 0, quota = Infinity } = await (this.o.estimate ?? (() => navigator.storage.estimate()))().catch(() => ({ usage: undefined, quota: undefined })); let size = 0; for (const f of files) size += f.body.size; if (quota - usage - size < SPARE) { this.full = true; return false; }
    let box: Box | null = null, all = true; for (const { url, key, made, body } of files) {
      const since = await this.since(this.about(url)!.site); if (since === null || made < since - SPREAD) { all = false; continue; }
      try { box ??= await this.boxes.open(name); await box.put(key, new Response(body, { headers: { 'content-type': body.type, 'x-bytes': `${body.size}` } })); } catch { this.full = true; return false; }
    } return all;
  }
  /** Throws away what belongs to another version, and what was fetched on the road once it has become too much. */
  private async tidy(): Promise<void> {
    const { boxes } = this; if (!boxes) return; 
    for (const n of [this.first, this.road]) { if (!(await boxes.has(n))) continue; const box = await boxes.open(n); for (const r of await box.keys()) if (this.about(r.url)?.key !== r.url) await box.delete(r); }
    for (const n of [this.road, this.first]) { const { usage = 0 } = await (this.o.estimate ?? (() => navigator.storage.estimate()))().catch(() => ({ usage: 0 })); if (usage < MOST) return; await boxes.delete(n); }
  }
}

/** The list this page came with, or null where it brought none. For the page itself: workers are told. */
export function marksHere(): Marks | null { try { const t = typeof document === 'undefined' ? null : document.querySelector<HTMLMetaElement>('meta[name="kept"]')?.content; return t ? (JSON.parse(t) as Marks) : null; } catch { return null; } }
/** Milliseconds after which a worker puts away what it has fetched: by then somebody drives. */ const LATER = 20000;
/** For a worker, which gets the list from the page. */
export function workerPantry(name: string, marks: Marks | null | undefined): Pantry | null { if (!marks) return null; const p = new Pantry({ name, marks }); setTimeout(() => void p.release(false), LATER); return p; }
