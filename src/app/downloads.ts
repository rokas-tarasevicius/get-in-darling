/**
 * Every model, texture, map and sound file the game fetches comes through here, whoever asks for it. It counts the bytes that have really
 * arrived, notices when a line has gone quiet, tries again, and decides who goes first: until the wheels turn, only what the first street needs;
 * after that, whatever matters soonest. Heavy folders may stand in a site of their own (`src/contracts/sites.ts`): whoever asks need not know.
 */
import type { Pantry } from '../view/core/pantry';
import { CORE } from '../map/pieces';
import { SITES, addressOf, pathAt, siteOf, type Sites } from '../contracts/sites';

export interface Wanted { path: string; bytes: number }
export interface Progress {
  /** Bytes in, and bytes in all, of what is needed before anybody can drive. */ done: number; total: number;
  /** What is on its way, in plain words. */ label: string;
  /** A file that is needed keeps failing. It is still being tried. */ trouble: 'offline' | 'quiet' | 'missing' | null;
}
export interface DownloadOptions {
  /** Address of the folder the game is published in. */ base: string; /** What stands in another site. */ sites?: Sites; fetch?: typeof fetch;
  /** Seconds without a single byte before a line counts as dead. */ quiet?: number;
  /** Seconds to wait before trying again. */ pause?: (attempt: number) => number; online?: () => boolean;
  /** What stayed here from the last visit. */ pantry?: Pantry; /** The sites speak HTTP/2, as every one with a padlock does. */ wide?: boolean; /** Milliseconds, for tests. */ now?: () => number;
}
interface Group { label: string; files: Set<string>; over: boolean }
interface Item { bytes: number; got: number; asked: boolean; state: 'waiting' | 'coming' | 'here' | 'spare'; failures: number }
interface Ask { path: string; needed: boolean; bytes: number; /** The site beside ours it comes from, if any. */ site: string | null; /** Went before the wheels turned, and nobody waits for it. */ extra?: boolean; go(): void }

/** Sizes of the city's pictures that are only sent for when something stands close enough to show them (`core/textures.ts`). */
export const SHARP_PICTURES = /^textures\/city\/((alb|nrm|rooms)\/(512|1024|2048)\/|print-4096)/;
/** What every street in town is made of. It is sent for at once instead of when the first street stands and turns out to need it. */
export const EVERYWHERE = /^textures\/city\/(alb|nrm)\/512\/(asphalt|kerb|stone-smooth|stone-ashlar|brick-stock|stucco|metal-paint|wood-paint|plain|concrete|granite)\.ktx2$/;
/** The same for the bridge where everybody begins, as far as it is so close to the lens that 128 pixels would show. */
export const ON_THE_BRIDGE = /^textures\/city\/(alb|nrm)\/512\/(asphalt|asphalt-old|kerb|stone-smooth|stone-ashlar|metal-paint|concrete)\.ktx2$/;
/** The pictures the first street stands on. */
export const FIRST_PICTURES = /^textures\/(first\/(?!surface)|city\/(\w+\.json$|(alb|nrm|rooms)\/128\.ktx2$))/;
/** The large sheets that small copies of `textures/first/` stand in for until the front page is up. */
export const LARGE_PICTURES = /^textures\/city\/(macro|leaves|print|screens)\.webp$/;
/** Our own folders. Code goes straight to the browser: it is not ours to retry. */
const OURS = /^(map|models|textures|audio|voices)\//;
/** Bytes of a file that turns out to be needed on the way, until it is here. */ const GUESS = 120_000;
/** Ground, landmarks, sounds and the small halves of the photographs on walls and road. What the first picture shows is on the list (`prepare.ts`), and the start waits for it. The rest is the city further off, and what is heard after the first click: it may have what the line has left over, or has to wait for the front page (`held`), but nobody waits for it. */
const EXTRA = /^(map|models\/landmarks|audio\/sfx)\/|^textures\/(skins|floor)\/.*-half\.ktx2$/;
/** The ground and what stands on it: without them there is a hole in the city. */
const STREETS = /^(map|models\/landmarks)\//;
/** How often a file nobody is waiting for is tried before giving up on it. */
const TRIES = 4;
/** Everything else waits for the map, so it gets most of the line. */
const MAP = `map/${CORE}`;
/** Downloads at once: while the map is coming, before driving, and on the road. Older servers give a page six lines in all, and code and lettering need one too. */
const LANES = { map: 2, first: 5, later: 5, /** Of the first five, for what nobody waits for. */ extra: 2 };
/** Over HTTP/2 all questions share one line. Then as many small files may be on their way before driving as make up a large one: hundreds of them, five at a time, took seconds of nothing but waiting for answers. */
const WIDE = { lanes: 24, bytes: 1_000_000, /** The same beside the map, which has the longest way to go once it is here: it still gets most of the line. */ map: 250_000 };
/** Milliseconds without a byte of anything needed before something else may have a go: somebody might be waiting for it before asking for a needed one. */
const PATIENCE = 6000;

export class Downloads {
  /** Bytes of ours that have come over the wire so far, needed or not. */ bytes = 0;
  /** What nobody waits for does not get the line before the wheels turn: on an ordinary one it costs those who wait a second and more. */ held = false;
  /** Which goes first, by path. Lower is sooner. */ rank: (path: string) => number = () => 0;
  private readonly native: typeof fetch; private readonly now: () => number; private readonly items = new Map<string, Item>(); private readonly groups: Group[] = []; private readonly listeners = new Set<() => void>(); private readonly wakers = new Set<() => void>();
  private readonly queue: Ask[] = []; private flying = 0; /** Bytes on their way as far as anybody knows, the map left out. */ private weight = 0; private extras = 0; /** Downloads under way from each other site, and the sites whose last answer came. One that has not answered yet, or no longer does, gets one line and cannot hold up the rest. */ private readonly away = new Map<string, number>(); private readonly sure = new Set<string>(); private readonly sites: Sites; private shut = true; private moved: number; private watch: ReturnType<typeof setInterval> | undefined;
  /** Fetched ahead of time, until somebody asks. */ private readonly kept = new Map<string, Blob>(); private readonly coming = new Map<string, Promise<Response>>();
  /** Files the page has asked for by itself and that are in (`seen`). */ private readonly early = new Set<string>(); /** Bytes of the program, and of whatever else is not ours to fetch. */ beside = 0;
  private best = 0; private failing: Progress['trouble'] = null; /** When the last file came in whole, and how often anything has failed since. */ private good = -Infinity; private fails = 0;

  constructor(private readonly o: DownloadOptions) { this.native = o.fetch ?? globalThis.fetch.bind(globalThis); this.now = o.now ?? (() => performance.now()); this.moved = this.now(); this.sites = o.sites ?? SITES; }

  /** Takes the place of the browser's own `fetch` for files of ours. Returns a way to put it back. */
  install(): () => void {
    const own = globalThis.fetch, wake = (): void => this.retryNow();
    globalThis.fetch = (input, init) => this.fetch(input, init); globalThis.addEventListener?.('online', wake);
    return () => { globalThis.fetch = own; globalThis.removeEventListener?.('online', wake); };
  }
  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => void this.listeners.delete(fn); }
  private changed(): void { for (const fn of [...this.listeners]) fn(); }

  // ---- What is needed before anybody can drive

  /** Says what will be needed. Call what it gives back when that part is done: whatever of it nobody asked for is struck off. */
  expect(label: string, files: Iterable<Wanted>): () => void {
    const group: Group = { label, files: new Set(), over: false };
    for (const f of files) { group.files.add(f.path); if (!this.items.has(f.path)) this.items.set(f.path, { bytes: f.bytes, got: this.early.has(f.path) ? f.bytes : 0, asked: false, state: 'waiting', failures: 0 }); }
    for (const q of this.queue) if (group.files.has(q.path)) q.needed = true;
    this.groups.push(group); this.pump(); this.changed(); return () => { group.over = true; this.strike(group.files); };
  }
  /** Everything has been asked for by now. What nobody wanted in the end is not waited for. */
  enough(): void { for (const g of this.groups) g.over = true; this.strike(this.items.keys()); }
  private strike(paths: Iterable<string>): void { for (const p of paths) { const i = this.items.get(p)!; if (!i.asked && i.state === 'waiting') i.state = 'spare'; } this.pump(); this.changed(); }
  /** Resolves when everything that is needed has arrived. */
  arrived(): Promise<void> { return new Promise((go) => { if (!this.waiting) return go(); const off = this.onChange(() => { if (!this.waiting) { off(); go(); } }); }); }
  /** The wheels are turning: everything else may come now. */
  open(): void { this.shut = false; this.kept.clear(); void this.o.pantry?.release(); clearInterval(this.watch); this.watch = undefined; this.pump(); }

  get progress(): Progress {
    let done = 0, total = 0; for (const i of this.items.values()) if (i.state !== 'spare') { total += i.bytes; done += i.state === 'here' ? i.bytes : Math.min(i.got, i.bytes); }
    const next = this.groups.find((g) => [...g.files].some((p) => this.busy(p)));
    return { done, total, label: next?.label ?? this.groups.at(-1)?.label ?? '', trouble: this.failing };
  }
  /** 0 to 1, and never backwards, even when more turns out to be needed. */
  get share(): number { const { done, total } = this.progress; return (this.best = Math.max(this.best, total ? done / total : 0)); }
  /** Something that is needed has not arrived. */
  get waiting(): boolean { for (const p of this.items.keys()) if (this.busy(p)) return true; return false; }
  private busy(path: string): boolean { const s = this.items.get(path)?.state; return s === 'waiting' || s === 'coming'; }

  /** Nothing gets through any more, whatever the browser thinks of the connection. */
  get dead(): boolean { return this.o.online?.() === false || this.fails >= 3; }

  /** The browser has brought something that the page had asked for before the program ran (`tools/build/early.mjs`). Until somebody takes it nobody hears of it otherwise, and the meter stood still for seconds. */
  seen(address: string, bytes = 0): void {
    const path = this.pathOf(address); if (path === null) { this.beside += bytes; this.changed(); return; } if (this.early.has(path)) return;
    this.early.add(path); const i = this.items.get(path); if (i) i.got = i.bytes; this.changed();
  }

  // ---- Asking for things

  /** Fetches ahead of time and keeps it until somebody asks, or until the wheels turn. Never fails. */
  async warm(paths: Iterable<string>): Promise<void> { await Promise.all([...paths].map((p) => this.fetch(this.o.base + p).then(async (r) => { const b = await r.blob(); if (this.shut) this.kept.set(p, b); }).catch(() => undefined))); }
  /** The connection is back, or somebody pressed "try again". */
  retryNow(): void { this.fails = 0; for (const w of [...this.wakers]) w(); }

  /** The path inside the published folder, or null for anything that is not ours to look after. */
  pathOf(input: RequestInfo | URL): string | null {
    const url = where(input); let full: string; try { full = new URL(url, this.o.base).href; } catch { return null; }
    const inside = pathAt(this.o.base, full, this.sites); if (inside === null) return null;
    const path = decodeURIComponent(inside.split(/[?#]/)[0]); return OURS.test(path) ? path : null;
  }
  /** The same request, to the site where the file really stands. */
  private sent(input: RequestInfo | URL, path: string): RequestInfo | URL {
    if (siteOf(path, this.sites) === null) return input;
    const url = where(input), to = addressOf(this.o.base, pathAt(this.o.base, new URL(url, this.o.base).href, this.sites)!, this.sites); return input instanceof Request ? new Request(to, input) : to;
  }
  async fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const path = this.pathOf(input), method = init?.method ?? (input instanceof Request ? input.method : 'GET'); if (path === null || method !== 'GET') return this.native(input, init); input = this.sent(input, path);
    if (init?.cache === 'reload') return this.pull(input, init, undefined, null, path); // what we have is from another version
    const had = this.kept.get(path); if (had) return new Response(had, { status: 200, headers: had.type ? { 'content-type': had.type } : {} });
    // Two people asking for the same thing at the same moment get one download between them, unless one of them may change his mind.
    if (init?.signal) return this.bring(path, input, init);
    let p = this.coming.get(path); if (!p) { p = this.bring(path, input, init); this.coming.set(path, p); const over = (): void => void this.coming.delete(path); p.then(over, over); } return (await p).clone();
  }
  private async bring(path: string, input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    // Struck off too soon: somebody does want it after all.
    let item = this.items.get(path); if (!item && this.shut && init?.priority === 'high') { /* whoever asks like this cannot go on without it */ this.items.set(path, (item = { bytes: GUESS, got: 0, asked: true, state: 'waiting', failures: 0 })); this.changed(); }
    if (item) { item.asked = true; if (this.shut && item.state === 'spare') item.state = 'waiting'; }
    const here = this.o.pantry && (await this.o.pantry.get(where(input))); if (here) { if (item) { item.state = 'here'; item.got = item.bytes; } this.changed(); return here; }
    const late = (): void => { if (!item && (item = this.items.get(path))) item.asked = true; }; late(); // somebody may have said meanwhile that it is needed
    const site = siteOf(path, this.sites); let ask!: Ask; await new Promise<void>((go) => { this.queue.push((ask = { path, needed: !!item, bytes: path === MAP ? 0 : item?.bytes ?? GUESS, site, go })); if (this.shut) this.watch ??= setInterval(() => this.pump(), 500); this.pump(); });
    late(); const own = item && this.busy(path) ? item : undefined; if (own) own.state = 'coming';
    try { const r = await this.pull(input, init, own, site, path); if (item) { item.state = 'here'; item.got = item.bytes; } return r; } catch (e) { if (item) item.state = 'spare'; throw e; } finally { this.flying--; this.weight -= ask.bytes; if (ask.extra) this.extras--; if (site !== null) this.away.set(site, this.away.get(site)! - 1); this.pump(); this.changed(); }
  }
  /** Lets as many go as there are lanes for. */
  private pump(): void { for (let q = this.next(); q; q = this.next()) { this.queue.splice(this.queue.indexOf(q), 1); this.flying++; this.weight += q.bytes; if (this.shut && !q.needed) { q.extra = true; this.extras++; } if (q.site !== null) this.away.set(q.site, (this.away.get(q.site) ?? 0) + 1); q.go(); } }
  private next(): Ask | null {
    const full = this.flying >= (!this.shut ? LANES.later : this.busy(MAP) ? LANES.map : LANES.first); if (full && !(this.o.wide && this.shut && this.flying < WIDE.lanes)) return null; const room = !this.held && this.extras < LANES.extra;
    let best: Ask | null = null, least = Infinity; for (const q of this.queue) { const extra = this.shut && !q.needed; if ((extra && !(room && EXTRA.test(q.path))) || (q.site !== null && !this.sure.has(q.site) && this.away.get(q.site))) continue; const r = this.rank(q.path) + (extra ? 1000 : 0); if (r < least) { least = r; best = q; } }
    if (full && best && this.weight + best.bytes > (this.busy(MAP) ? WIDE.map : WIDE.bytes)) return null;
    if (best || !this.shut || this.flying || !this.queue.length || this.now() - this.moved < PATIENCE) return best;
    this.moved = this.now() - PATIENCE + 1000; return this.queue[0];
  }

  private async pull(input: RequestInfo | URL, init: RequestInit | undefined, item?: Item, site: string | null = null, path = ''): Promise<Response> {
    const { quiet = 15, pause = (n) => Math.min(8, 0.6 * 2 ** (n - 1)) } = this.o, theirs = init?.signal ?? (input instanceof Request ? input.signal : undefined), began = this.now(); let hung = false;
    for (let attempt = 1; ; attempt++) {
      const stop = new AbortController(), pass = (): void => stop.abort(theirs?.reason); let timer: ReturnType<typeof setTimeout> | undefined, went = false;
      const alive = (): void => { clearTimeout(timer); timer = setTimeout(() => { went = true; stop.abort(); }, quiet * 1000); };
      if (theirs?.aborted) pass(); else theirs?.addEventListener('abort', pass, { once: true });
      let had = 0;
      try {
        alive(); const r = await this.native(input, { ...init, signal: stop.signal, ...(hung ? { cache: 'reload' as const } : {}) }); if (site !== null && r.status < 500) this.sure.add(site);
        if (!r.ok) { if (r.status < 500 && r.status !== 408 && r.status !== 429) { if (item) throw new Gone(r.status); return r; } throw new Error(`${r.status}`); }
        const promised = Number(r.headers.get('content-length')); if (item?.bytes === GUESS && promised) item.bytes = promised; const parts: Uint8Array<ArrayBuffer>[] = [], reader = r.body?.getReader();
        if (reader) for (;;) { const { done, value } = await reader.read(); if (done) break; alive(); parts.push(value); had += value.length; this.bytes += value.length; if (item) { item.got = Math.max(had, this.early.has(path) ? item.bytes : 0); this.moved = this.now(); this.changed(); } }
        // The length is that of what was sent. When it was packed on the way, a file that is dense already is sent a few bytes longer than it is, and from another address the browser does not say that it was packed.
        const packing = r.type === 'cors' ? 64 + promised / 1000 : 0; if (promised && !r.headers.get('content-encoding') && had < promised - packing) throw new Error('cut short');
        if (item && item.failures) { item.failures = 0; this.look(null); }
        this.good = this.now(); this.fails = 0; const type = r.headers.get('content-type'), whole = new Blob(parts, type ? { type } : {}); this.o.pantry?.put(where(input), r.headers.get('last-modified'), whole); return new Response(whole, { status: 200, headers: type ? { 'content-type': type } : {} });
      } catch (e) {
        if (theirs?.aborted) throw e; if (site !== null) this.sure.delete(site);
        // A question that got no answer stands in the browser's cache as long as anybody holds on to it, as the page does with what it asked for early, and the same question again would only queue behind it.
        if (went) hung = true;
        if (!(e instanceof Gone)) this.fails++; this.changed();
        // A street that never came would be a hole in the ground for good. As long as nothing at all gets through it is the line, and not the file.
        if (!item && (e instanceof Gone || (attempt >= TRIES && (this.good > began || !STREETS.test(path))))) throw e;
        if (item) { this.early.delete(path); item.got = 0; item.failures = attempt; if (attempt > 1 || e instanceof Gone) this.look(e instanceof Gone ? 'missing' : this.o.online?.() === false ? 'offline' : went ? 'quiet' : 'offline'); }
        await this.rest(pause(attempt));
      } finally { clearTimeout(timer); theirs?.removeEventListener('abort', pass); }
    }
  }
  /** Waits, or less if the connection comes back first. */
  private rest(seconds: number): Promise<void> { return new Promise((go) => { const done = (): void => { clearTimeout(t); this.wakers.delete(done); go(); }, t = setTimeout(done, seconds * 1000); this.wakers.add(done); }); }
  private look(trouble: Progress['trouble']): void { const still = [...this.items.values()].some((i) => i.failures > 1 && i.state === 'coming'); this.failing = trouble ?? (still ? this.failing : null); this.changed(); }
}
const where = (input: RequestInfo | URL): string => (typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
/** The server says there is no such file. */
class Gone extends Error { constructor(status: number) { super(`${status}`); } }
