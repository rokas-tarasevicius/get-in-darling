import type { TileData } from '../../contracts/tile';
import { marksHere } from '../core/pantry';
import { tileBuffers } from '../../map/tiles';
import type { SignJob } from './build/shop';
import { BOARD, ink, type ScribeAnswer, type ScribeAsk, fetchMarks } from './build/scribe';
import type { Answer, Ask, Have, Need } from './build/worker';
import { honest } from './signs/honest';
import { loadSignFonts } from './signs/paint';
import type { TileSource } from './source';

type AskBody = Ask extends infer A ? (A extends { id: number } ? Omit<A, 'id'> : never) : never;
interface Job { id: number; rank: number | (() => number); /** The files it needs are here. */ ready: boolean; q: AskBody; /** Whether anybody still wants it. */ live?: () => boolean; done: (a: Answer | null) => void }
/** Jobs a worker has in hand at once: the one it is at, and the next, so that it never waits for the main thread. */
const HAND = 2;

/**
 * The workers that build streets. Each does its jobs in order of `rank`, lowest first, whatever order they were asked in. A job is only handed over once the
 * map files it needs are here, or a street at the edge of town that is still on its way would hold up the lamp posts in front of us.
 */
export class Pool {
  private w: Worker[] = []; private n = 1; private out = new Map<number, { k: number; job: Job }>(); private lists: Job[][] = []; private hands: number[] = [];
  /** Files as they came over the wire, kept for a while: neighbouring tiles are built by different workers, and each needs the walls next door. */ private files = new Map<string, Promise<ArrayBuffer | undefined>>();
  constructor(count: number, private source: TileSource | Promise<TileSource>) {
    for (let i = 0; i < count; i++) {
      const w = new Worker(new URL('./build/worker.ts', import.meta.url), { type: 'module', name: 'streets' }); this.w.push(w); this.lists.push([]); this.hands.push(0);
      w.onmessage = (e: MessageEvent<Answer | Need>) => { if ('need' in e.data) { void this.serve(w, e.data); return; } if (e.data.error) console.error('city worker:', e.data.error.slice(0, 600)); this.answer(e.data.id, e.data); };
      w.onerror = (e) => { console.error('city worker failed:', e.message, e.filename, e.lineno); for (const [id, o] of [...this.out]) if (o.k === i) this.answer(id, null); }; // nobody waits for a dead worker
    }
  }
  get size(): number { return this.w.length; }
  get busy(): number[] { return this.lists.map((l, i) => l.length + this.hands[i]); }
  /** The worker with the least to do. */ idlest(): number { const b = this.busy; return b.indexOf(Math.min(...b)); }
  private file(source: TileSource, i: number, j: number, slim = false): Promise<ArrayBuffer | undefined> { const k = `${i}_${j}${slim ? ' plain' : ''}`; let f = this.files.get(k); if (!f) { f = slim ? source.plain!(i, j) : source.file!(i, j); this.files.set(k, f); f.catch(() => this.files.delete(k)); if (this.files.size > 80) this.files.delete(this.files.keys().next().value!); } return f; }
  /** Has the files for a tile here before anybody asks for it. */
  ahead(i: number, j: number): void { void Promise.resolve(this.source).then((s) => (s.file ? this.file(s, i, j) : undefined)).catch(() => undefined); }
  /** Fetches what a job needs from the map: a street, and for the real thing the eight round it, whose walls stand against its own. */
  private async fetch(q: AskBody): Promise<void> {
    const source = await this.source; if (q.do === 'plain' && source.plain) { q.slim = true; if (await this.file(source, q.i, q.j, true).catch(() => undefined)) return; /* Without a small file it takes the street itself. That has to be here before a worker gets the job, or the skyline holds all of them while it waits behind the front page. */ } if (!source.file || (q.do !== 'tile' && q.do !== 'plain')) return; const r = q.do === 'tile' ? 1 : 0, all: Promise<unknown>[] = []; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) all.push(this.file(source, q.i + a, q.j + b).catch(() => undefined)); await Promise.all(all);
  }
  private async serve(w: Worker, { need, i, j, slim }: Need): Promise<void> {
    try {
      const source = await this.source; if (!source.file) { const tile: TileData | undefined = await source(i, j); w.postMessage({ have: need, tile } satisfies Have, tile ? tileBuffers(tile) : []); return; }
      w.postMessage({ have: need, file: await this.file(source, i, j, slim) } satisfies Have);
    } catch (e) { console.warn('Could not load a street', String(e)); w.postMessage({ have: need } satisfies Have); }
  }
  private next(k: number): void { const l = this.lists[k]; for (let i = l.length; i--; ) if (l[i]!.live?.() === false) l.splice(i, 1)[0]!.done(null); /* a jump across town leaves a whole list of streets nobody will see */ while (this.hands[k] < HAND && l.length) { let b = -1, least = Infinity; for (let i = 0; i < l.length; i++) { const { ready, rank } = l[i]!, r = ready ? (typeof rank === 'number' ? rank : rank()) : Infinity; if (r < least) { least = r; b = i; } } if (b < 0) return; const [job] = l.splice(b, 1); this.hands[k]++; this.out.set(job.id, { k, job }); this.w[k].postMessage({ ...job.q, id: job.id }); } }
  private answer(id: number, a: Answer | null): void { const o = this.out.get(id); if (!o) return; this.out.delete(id); this.hands[o.k]--; this.next(o.k); o.job.done(a); }
  /** `live`: asked again before the job is handed over, so that nothing is built for a street that has gone. */
  ask<T>(k: number, q: AskBody, rank: Job['rank'] = 0, live?: () => boolean): Promise<T | null> { const i = k % this.w.length; return new Promise((done) => { const job: Job = { id: this.n++, rank, ready: q.do !== 'tile' && q.do !== 'plain', q, live, done: (a) => done((a?.ok as T) ?? null) }; this.lists[i].push(job); if (!job.ready) void this.fetch(q).then(() => { job.ready = true; this.next(i); }, () => { job.ready = true; this.next(i); }); this.next(i); }); }
  all(q: AskBody): Promise<unknown> { return Promise.all(this.w.map((_, i) => this.ask(i, q, -1))); }
  dispose(): void { for (const w of this.w) w.terminate(); for (const id of [...this.out.keys()]) { const o = this.out.get(id)!; this.out.delete(id); o.job.done(null); } for (const l of this.lists) for (const j of l.splice(0)) j.done(null); }
}

/** Has signs painted by a worker of their own, or paints them here where a browser cannot do that. */
export class Scribe {
  private w: Worker | null = null; private n = 1; private out = new Map<number, (i: Uint8Array<ArrayBuffer>[]) => void>(); private pen: CanvasRenderingContext2D | null = null; private state: 'asking' | 'worker' | 'here' = 'asking'; private early: (() => void)[] = [];
  constructor(fonts: string, private marks: string) {
    const here = async (): Promise<void> => { this.w?.terminate(); this.w = null; const pen = Object.assign(document.createElement('canvas'), { width: BOARD[0], height: BOARD[1] }).getContext('2d', { willReadFrequently: true }); if (honest(pen)) { await loadSignFonts(fonts).catch(() => {}); this.pen = pen; } else console.info('This browser keeps what is on a canvas to itself, so the shops go without their names.'); this.settle('here'); for (const f of this.out.values()) f([]); this.out.clear(); };
    try { const w = (this.w = new Worker(new URL('./build/scribe.ts', import.meta.url), { type: 'module', name: 'signs' })); w.onmessage = ({ data: a }: MessageEvent<ScribeAnswer>) => { if ('cannot' in a) void here(); else if ('can' in a) this.settle('worker'); else { this.out.get(a.id)?.(a.inks); this.out.delete(a.id); } }; w.onerror = (e) => { e.preventDefault(); void here(); }; w.postMessage({ fonts, marks, kept: marksHere() } satisfies ScribeAsk); } catch { void here(); }
  }
  private settle(s: 'worker' | 'here'): void { this.state = s; for (const f of this.early.splice(0)) f(); }
  /** Batches a worker has not finished yet. */ get busy(): number { return this.out.size; }
  /** Pictures for these signs, in their order. On the main thread it takes breaks. */
  async paint(jobs: SignJob[]): Promise<Uint8Array<ArrayBuffer>[]> {
    if (this.state === 'asking') await new Promise<void>((go) => this.early.push(go));
    if (this.state === 'worker' && this.w) { const id = this.n++, w = this.w; const got = await new Promise<Uint8Array<ArrayBuffer>[]>((done) => { this.out.set(id, done); w.postMessage({ id, jobs } satisfies ScribeAsk); }); if (got.length) return got; }
    const { pen } = this; if (!pen) return []; await fetchMarks(this.marks, jobs); const o: Uint8Array<ArrayBuffer>[] = []; for (const j of jobs) { o.push(ink(pen, j)); if (o.length % 3 === 0) await new Promise((go) => setTimeout(go, 8)); } return o;
  }
  dispose(): void { this.w?.terminate(); for (const f of this.out.values()) f([]); this.out.clear(); this.settle('here'); }
}
