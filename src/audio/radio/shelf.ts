/** Fetches and decodes sound files, and keeps only a few of them, because a decoded record is fifty times the size of its file. */

/** FM stops at 15 kHz, so 32,000 samples a second carries all of it and takes a third less memory than the usual 48,000. */
export const RATE = 32000;

type Offline = typeof OfflineAudioContext;
let decoder: BaseAudioContext | null = null;
function decode(ctx: BaseAudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  if (!decoder) {
    const Ctor: Offline | undefined = globalThis.OfflineAudioContext ?? (globalThis as unknown as { webkitOfflineAudioContext?: Offline }).webkitOfflineAudioContext;
    // Older Safari refuses rates below 44,100: decode at the rate of the real thing instead.
    try { decoder = Ctor ? new Ctor(2, 1, RATE) : ctx; } catch { decoder = ctx; }
  }
  // The callback form as well as the promise: old Safari only has the first.
  return new Promise((ok, no) => { void decoder!.decodeAudioData(data, ok, no)?.catch(no); });
}

export class Shelf {
  private readonly made = new Map<string, Promise<AudioBuffer>>(); private readonly ctx: BaseAudioContext; private readonly room: number; private readonly mono: boolean;
  /** `room`: how many to keep. `mono`: fold stereo down to save half the memory. */
  constructor(ctx: BaseAudioContext, room: number, mono = false) { this.ctx = ctx; this.room = room; this.mono = mono; }
  get(url: string): Promise<AudioBuffer> {
    let p = this.made.get(url);
    if (p) this.made.delete(url);
    else {
      p = fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.arrayBuffer(); }).then((d) => decode(this.ctx, d)).then((b) => (this.mono && b.numberOfChannels > 1 ? this.fold(b) : b));
      p.catch(() => this.made.delete(url));
    }
    this.made.set(url, p);
    for (const k of this.made.keys()) { if (this.made.size <= this.room) break; this.made.delete(k); }
    return p;
  }
  private fold(b: AudioBuffer): AudioBuffer {
    const out = this.ctx.createBuffer(1, b.length, b.sampleRate), to = out.getChannelData(0), l = b.getChannelData(0), r = b.getChannelData(1);
    for (let i = 0; i < to.length; i++) to[i] = (l[i] + r[i]) * 0.5;
    return out;
  }
}
