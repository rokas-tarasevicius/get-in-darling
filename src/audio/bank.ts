import rows from './sfx.json';

/** One line of `sfx.json`, written by `tools/audio/build.py`. */
export interface SfxRow { /** File in `public/audio/sfx/`. */ f: string; /** Seconds. */ d: number; /** Channels. */ c: number; /** Loudness of the file in LUFS: loops over their length, one-shots over their loudest 400 ms. */ v: number; /** What it belongs to, for loading together. */ g: string; /** Where the part that goes round starts and ends, seconds. */ l?: number[]; /** Decode at this rate: dull sounds do not need 48 kHz of memory. */ r?: number }
export type SfxName = keyof typeof rows;
export const SFX = rows as Record<string, SfxRow>;

/** Sounds with several takes: `bump/hard` stands for `bump/hard-1`, `-2`, ... */
const TAKES = new Map<string, string[]>();
for (const n of Object.keys(SFX)) { const m = /^(.+)-\d+$/.exec(n); if (m) TAKES.set(m[1], [...(TAKES.get(m[1]) ?? []), n]); }
export const takesOf = (name: string): readonly string[] => (SFX[name] ? [name] : TAKES.get(name) ?? []);

interface Entry { buffer: AudioBuffer | null; loading: Promise<AudioBuffer | null> | null; bytes: number; used: number; pins: number; fails: number; retryAt: number }

/**
 * Fetches, decodes and forgets sounds. Decoded audio is big (200 KB a second), so the least recently used ones are dropped
 * when the budget is reached; anything still playing stays.
 */
export class Bank {
  private readonly entries = new Map<string, Entry>(); private readonly lastTake = new Map<string, number>(); private active = 0; private readonly waiting: (() => void)[] = [];
  /** Speech and transients keep full bandwidth. Long effects on small devices share a lower rate. */
  longRate?: number;
  bytes = 0; private clock = 0;
  constructor(private readonly ctx: BaseAudioContext, private readonly base: string, public budget: number, private readonly random: () => number = Math.random) {}

  /** The sound if it is ready. If not, starts fetching it and returns null: the caller simply asks again next frame. */
  get(name: string): AudioBuffer | null {
    const e = this.entry(name); if (!e) return null;
    e.used = ++this.clock;
    if (!e.buffer && !e.loading && e.fails < 4 && performance.now() >= e.retryAt) void this.fetch(name, e);
    return e.buffer;
  }
  /** One of the takes, never the same twice running. Prefers takes that are already loaded. */
  take(name: string): string | null {
    const all = takesOf(name); if (!all.length) return null; if (all.length === 1) return all[0];
    const last = this.lastTake.get(name) ?? -1; let i = Math.floor(this.random() * all.length); if (i === last) i = (i + 1) % all.length;
    if (!this.get(all[i])) { const ready = all.findIndex((n, k) => k !== last && this.entries.get(n)?.buffer); if (ready >= 0) i = ready; }
    this.lastTake.set(name, i); return all[i];
  }
  /** Loads names, takes or whole groups (`@cab`). Never rejects: a missing sound is silence, not a crash. */
  async load(...names: string[]): Promise<void> {
    const list = names.flatMap((n) => (n[0] === '@' ? Object.keys(SFX).filter((k) => SFX[k].g === n.slice(1)) : takesOf(n)));
    await Promise.all(list.map((n) => { const e = this.entry(n)!; e.used = ++this.clock; return e.buffer ?? e.loading ?? this.fetch(n, e); }));
  }
  pin(name: string, by: 1 | -1): void { const e = this.entries.get(name); if (e) e.pins += by; }
  ready(name: string): boolean { return !!this.entries.get(name)?.buffer; }
  stats(): { loaded: number; megabytes: number } { let n = 0; for (const e of this.entries.values()) if (e.buffer) n++; return { loaded: n, megabytes: Math.round(this.bytes / 1e5) / 10 }; }

  private entry(name: string): Entry | null {
    let e = this.entries.get(name);
    if (!e) { if (!SFX[name]) return null; this.entries.set(name, (e = { buffer: null, loading: null, bytes: 0, used: 0, pins: 0, fails: 0, retryAt: 0 })); }
    return e;
  }
  private fetch(name: string, e: Entry): Promise<AudioBuffer | null> {
    e.loading = (async () => {
      // A few at a time: decoding dozens at once is what makes phones run out of memory.
      if (this.active >= 4) await new Promise<void>((go) => this.waiting.push(go));
      this.active++;
      try {
        const row = SFX[name], r = await fetch(`${this.base}${row.f}`); if (!r.ok) throw new Error(`${r.status}`);
        const rate = this.longRate && row.d > 1 ? Math.min(this.longRate, row.r ?? Infinity) : row.r;
        const buffer = heal(await decode(this.ctx, await r.arrayBuffer(), rate), row);
        e.buffer = buffer; e.bytes = buffer.length * buffer.numberOfChannels * 4; this.bytes += e.bytes; this.trim(); return buffer;
      } catch (err) { e.fails++; e.retryAt = performance.now() + 3000 * e.fails; if (e.fails === 1) console.warn(`audio: ${name} did not load`, err); return null; }
      finally { e.loading = null; this.active--; this.waiting.shift()?.(); }
    })();
    return e.loading;
  }
  private trim(): void {
    if (this.bytes <= this.budget) return;
    const idle = [...this.entries.values()].filter((e) => e.buffer && e.pins <= 0).sort((a, b) => a.used - b.used);
    for (const e of idle) { if (this.bytes <= this.budget) break; this.bytes -= e.bytes; e.buffer = null; e.bytes = 0; }
  }
}

/** Where a loop goes round, in whole samples and seconds. */
export function turn(b: AudioBuffer, row: SfxRow): { from: number; to: number } { const sr = b.sampleRate; return { from: Math.round(row.l![0] * sr) / sr, to: Math.min(Math.round(row.l![1] * sr), b.length) / sr }; }
/**
 * No codec gives back exactly the wave it was given, so the two ends of a loop never quite meet. This melts the last 60 ms into
 * what comes just before the start, and then they do.
 */
export function heal(b: AudioBuffer, row: SfxRow): AudioBuffer {
  if (!row.l) return b; const { from, to } = turn(b, row), sr = b.sampleRate, i0 = Math.round(from * sr), i1 = Math.round(to * sr), n = Math.min(Math.round(0.06 * sr), i0);
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 1; i <= n; i++) { const t = 1 - i / (n + 1), w = t * t * (3 - 2 * t); d[i1 - i] += w * (d[i0 - i] - d[i1 - i]); } }
  return b;
}

/** Old Safari only has the callback form. `rate` decodes to fewer samples, which plays back the same. */
export async function decode(ctx: BaseAudioContext, data: ArrayBuffer, rate?: number): Promise<AudioBuffer> {
  const run = (c: BaseAudioContext, d: ArrayBuffer): Promise<AudioBuffer> => new Promise((ok, no) => { const p = c.decodeAudioData(d, ok, no) as Promise<AudioBuffer> | undefined; p?.then(ok, no); });
  if (rate && rate < ctx.sampleRate && typeof OfflineAudioContext !== 'undefined') { try { return await run(new OfflineAudioContext(1, 1, rate), data.slice(0)); } catch { /* This browser will not: use the ordinary way. */ } }
  return run(ctx, data);
}
