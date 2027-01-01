import type { SimMap } from '../contracts';
import { CORE, GRID, markOf, measureMap, measureNow, measurePiece, openMap, Pieces, pieceName, type MapMade, type PieceMade } from '../map';
import type { MapDone, MapJob } from './map-worker';
import { NotHere } from './not-here';

type Hand = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'>;
export interface MapWays { /** A file by its path under `map/`. `fresh`: from the server itself, whatever lies in a cache. */ file(path: string, fresh?: boolean): Promise<ArrayBuffer>; /** The same on the spot, with everything standing still: only when somebody asks about a street that has not arrived. */ now?(path: string): Uint8Array; make?(): Hand; /** The map at the other end is a newer one than ours by now: what is still to come will never fit. */ changed?(): void }
/** A square cut from another map than the core we have. */
class Mixed extends Error {}

/**
 * The map the simulation drives on, as it arrives: first what is known of the whole city and the squares round the cab, and the rest while somebody reads the front page and drives off. A worker
 * unpacks all of it. Where one will not start, or stumbles, it is done here: the same work, only later.
 */
export class MapReader {
  readonly pieces: Pieces; /** What keeps failing while the line is fine: it is asked for again all the time. */ readonly failing = new Set<number>(); private made: MapMade | null = null; private hand: Hand | null = null; private lost = false; private patient = false; private readonly jobs = new Map<number, (d: MapDone | null) => void>(); /** Arrived and not unpacked yet. */ private readonly raw = new Map<number, ArrayBuffer>(); private readonly coming = new Map<number, Promise<void>>();

  constructor(private readonly ways: MapWays) {
    this.pieces = new Pieces(GRID, (k) => this.now(k)); const make = ways.make ?? ((): Hand => new Worker(new URL('./map-worker.ts', import.meta.url), { type: 'module', name: 'map' }));
    // The worker is hired before anything is here.
    try { const w = (this.hand = make()); w.onmessage = ({ data }: MessageEvent<MapDone>) => { const go = this.jobs.get(data.k); this.jobs.delete(data.k); go?.(data); }; w.onerror = (e) => { e.preventDefault(); this.lost = true; for (const go of [...this.jobs.values()]) go(null); this.jobs.clear(); }; } catch { this.lost = true; }
  }

  /** Opens it once the core and these squares are here. */
  async open(first: readonly number[]): Promise<SimMap> {
    const core = this.ways.file(CORE), early = first.map((k) => this.fetch(k)); for (const p of early) p.catch(() => undefined); await this.measure(await core);
    // A new version went out while the core of the old one still lay in a cache here. Then all of it comes from the server once more.
    try { await Promise.all(early); } catch (e) { if (!(e instanceof Mixed)) throw e; await Promise.allSettled(early); this.made = null; this.pieces.clear(); await this.measure(await this.ways.file(CORE, true), true); await Promise.all(first.map((k) => this.fetch(k))); }
    return openMap(this.made!, this.pieces);
  }
  private async measure(bytes: ArrayBuffer, here = false): Promise<void> { const d = here ? null : await this.ask(-1, bytes); this.made = d && 'map' in d ? d.map : await measureMap(bytes); for (const go of this.heads.splice(0)) go(); if (here) { this.hand?.terminate(); this.hand = null; this.lost = true; /* it knows the other one */ } }
  /** Fetches these as well. Asked for in this order; what is here or on its way is not asked for again. */
  async more(which: readonly number[]): Promise<void> { await Promise.all(which.map((k) => this.fetch(k))); }
  /** Everything there is, nearest first. Then the worker can go. What does not come is asked for again until it does: without it there is a hole in town. */
  async rest(x: number, z: number): Promise<void> { this.patient = true; await this.more(this.pieces.round(x, z)); this.hand?.terminate(); this.hand = null; this.lost = true; }

  private fetch(k: number): Promise<void> {
    if (this.pieces.has(k)) return Promise.resolve(); let p = this.coming.get(k);
    if (!p) { p = this.bring(k); this.coming.set(k, p); p.finally(() => this.coming.delete(k)).catch(() => undefined); } return p;
  }
  private async bring(k: number): Promise<void> {
    let bytes: ArrayBuffer; for (let go = 0; ; go++) try { bytes = await this.matching(k); this.failing.delete(k); break; } catch (e) { if (!this.patient) throw e; if (e instanceof Mixed) this.ways.changed?.(); if (go) this.failing.add(k); await new Promise((on) => setTimeout(on, Math.min(8000, 500 * 2 ** go))); if (this.pieces.has(k)) return; } if (this.pieces.has(k)) { this.failing.delete(k); return; } this.raw.set(k, bytes);
    try { const d = await this.ask(k, bytes); if (!this.pieces.has(k)) this.pieces.put(k, d && 'piece' in d ? d.piece : await measurePiece(bytes, k, await this.head())); } finally { this.raw.delete(k); }
  }
  /** The file of a square that belongs to the core we have: what lay in a cache may be from another version. */
  private async matching(k: number): Promise<ArrayBuffer> { const path = pieceName(k, GRID); for (const fresh of [false, true]) { const b = await this.ways.file(path, fresh); if (this.fits(k, new Uint8Array(b), await this.head())) return b; } throw new Mixed(`${path} belongs to another map`); }
  private fits(k: number, b: Uint8Array, { marks }: MapMade['head']): boolean { const m = markOf(b); return !marks || m === null || marks[k] === m; }
  /** A square may have to wait for the core here. */
  private async head(): Promise<MapMade['head']> { if (!this.made) await new Promise<void>((go) => this.heads.push(go)); return this.made!.head; } private readonly heads: (() => void)[] = [];
  /** The worker gets a copy: if it dies, this thread still has the bytes. */
  private ask(k: number, bytes: ArrayBuffer): Promise<MapDone | null> { const w = this.hand; if (this.lost || !w) return Promise.resolve(null); return new Promise((go) => { this.jobs.set(k, go); w.postMessage({ k, bytes } satisfies MapJob); }); }
  /** Until when a square is not tried on the spot again after that has failed: somebody may ask for it with every picture. */ private readonly given = new Map<number, number>();
  private now(k: number): PieceMade {
    const raw = this.raw.get(k), path = pieceName(k, GRID); if (!this.made || (!raw && (!this.ways.now || performance.now() < (this.given.get(k) ?? 0)))) throw new NotHere(k, `${path} is not here yet`);
    let bytes: Uint8Array; try { bytes = raw ? new Uint8Array(raw) : this.ways.now!(path); } catch (e) { this.given.set(k, performance.now() + 2000); throw new NotHere(k, `${path}: ${e instanceof Error ? e.message : String(e)}`); } if (!this.fits(k, bytes, this.made.head)) throw new NotHere(k, `${path} belongs to another map`); return measureNow(bytes, k, this.made.head);
  }
}

/** A file at once: nothing on the page moves until it is here. A broken line gets three goes. */
export function fetchNow(address: string): Uint8Array {
  for (let go = 1; ; go++) try {
    const r = new XMLHttpRequest(); r.open('GET', address, false); r.overrideMimeType('text/plain; charset=x-user-defined'); r.send(); if (r.status !== 200) throw new Error(`${address}: ${r.status}`);
    const t = r.responseText, out = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) out[i] = t.charCodeAt(i); return out;
  } catch (e) { if (go === 3) throw e; }
}
