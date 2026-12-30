import type { Packed, Unpacked } from './decode-worker';

/**
 * Safari unpacks a picture on the thread that asks for it, 20 ms for one of 1024 pixels, and there are a hundred of them before the first street stands: for seconds
 * nobody answered the workers that build the houses. So there it is asked for in two workers. Chrome has threads of its own for it, and is quicker without.
 * Every browser on an iPhone or iPad is Safari underneath and says so here.
 *
 * Firefox does it on the main thread even when a worker asks, a second and a half before the first street. It has `ImageDecoder` as well, which does not, takes a third
 * of the time and gives the same pixels, but for pictures with see-through parts. It is the one browser whose `vendor` is empty.
 */
const alone = (): boolean => typeof navigator !== 'undefined' && (/apple/i.test(navigator.vendor ?? '') || apart());
const apart = (): boolean => typeof navigator !== 'undefined' && navigator.vendor === '' && 'ImageDecoder' in globalThis;
type Hand = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'>;

export class Decoder {
  private hands: Hand[] = []; private n = 0; private readonly apart = apart(); private readonly out = new Map<number, { job: Packed; done: (m: ImageBitmap | null) => void }>();
  constructor(help = alone(), make: () => Hand = () => new Worker(new URL('./decode-worker.ts', import.meta.url), { type: 'module', name: 'pictures' }), private readonly here: (b: Blob, o: ImageBitmapOptions) => Promise<ImageBitmap> = (b, o) => createImageBitmap(b, o)) {
    if (help) try { for (let i = 0; i < 2; i++) { const w = make(); this.hands.push(w); w.onmessage = ({ data: { id, m } }: MessageEvent<Unpacked>) => { const x = this.out.get(id); this.out.delete(id); if (x && !m) void this.self(x.job).then(x.done); else if (x) x.done(m); else m?.close(); }; w.onerror = (e) => { e.preventDefault(); this.alone(); }; } } catch { this.alone(); }
  }
  /** A worker that will not start: do all of it here after all. */
  private alone(): void { for (const w of this.hands) w.terminate(); this.hands = []; for (const x of [...this.out.values()]) void this.self(x.job).then(x.done); this.out.clear(); }
  private self({ b, o }: Pick<Packed, 'b' | 'o'>): Promise<ImageBitmap | null> { return this.here(b, o).catch(() => null); }
  /** The picture, or null if it cannot be read. */
  open(b: Blob, o: ImageBitmapOptions): Promise<ImageBitmap | null> { if (!this.hands.length) return this.self({ b, o }); return new Promise((done) => { const job: Packed = { id: this.n++, b, o, apart: this.apart }; this.out.set(job.id, { job, done }); this.hands[job.id % this.hands.length].postMessage(job); }); }
  /** Lets the workers go. What is still open is not answered any more. */
  dispose(): void { for (const w of this.hands) w.terminate(); this.hands = []; for (const x of this.out.values()) x.done(null); this.out.clear(); }
}
