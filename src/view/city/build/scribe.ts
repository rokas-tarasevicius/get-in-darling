import { paintMark, readMark, type Art } from '../signs/mark';
import { honest } from '../signs/honest';
import { loadSignFonts, paintSign } from '../signs/paint';
import { SLUG } from '../../../contracts/name';
import type { Marks } from '../../../contracts/kept';
import { workerPantry, type Pantry } from '../../core/pantry';
import type { SignJob } from './shop';

/** Paints shop names and street plates away from the main thread. A page of London has hundreds of them, about a millisecond each. */
export type ScribeAsk = { fonts: string; kept?: Marks | null; /** Folder of the logos. */ marks: string } | { id: number; jobs: SignJob[] };
/** `inks`: one grey picture per job, bottom row first, the way the GPU wants it. `cannot`: this browser has no canvas or no fonts in a worker, or does not say what is on it. */
export type ScribeAnswer = { id: number; inks: Uint8Array<ArrayBuffer>[] } | { cannot: true } | { can: true };

type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
let pen: OffscreenCanvasRenderingContext2D | null = null;
const arts = new Map<string, Art | null>(); let pantry: Pantry | null = null;
/** Fetches the logos these signs need. One that does not come is left out, and its board stays plain. */
export async function fetchMarks(folder: string, jobs: readonly SignJob[]): Promise<void> { await Promise.all([...new Set(jobs.map((j) => j.mark?.file).filter((f): f is string => !!f && !arts.has(f)))].map(async (f) => { try { const r = await (pantry ? pantry.fetch(folder + f) : fetch(folder + f)); arts.set(f, r.ok ? readMark(await r.text()) : null); } catch { arts.set(f, null); } })); }
function draw(ctx: Pen, j: SignJob, x: number, y: number): void {
  ctx.fillStyle = '#000'; ctx.fillRect(x, y, j.w, j.h); try { if (j.mark) { const art = arts.get(j.mark.file); if (art) { ctx.save(); ctx.translate(x, y); paintMark(ctx, art, j.mark.ink, j.w, j.h); ctx.restore(); } } else paintSign(ctx, { ...j, x, y }); } catch (e) { console.error('sign', String(e)); }
}
/** Cuts one sign out of the bytes of a sheet `wide` pixels across. */
function cut(s: Uint8ClampedArray, wide: number, x: number, y: number, { w, h }: { w: number; h: number }): Uint8Array<ArrayBuffer> {
  const o = new Uint8Array(w * h); for (let b = 0; b < h; b++) for (let a = 0, d = (h - 1 - b) * w, q = ((y + b) * wide + x) * 4; a < w; a++, q += 4) o[d + a] = s[q]; return o;
}
/** One sign as grey bytes. For the main thread, where a worker cannot do it. */
export function ink(ctx: Pen, j: SignJob): Uint8Array<ArrayBuffer> { draw(ctx, j, 0, 0); return cut(ctx.getImageData(0, 0, j.w, j.h).data, j.w, 0, 0, j); }
/** Finds signs a place on sheets of `wide` by `high` pixels, in rows, tall ones first. `used` is how far down each sheet is taken. */
export function lay(jobs: readonly { w: number; h: number }[], wide: number, high: number): { at: { sheet: number; x: number; y: number }[]; used: number[] } {
  const at = jobs.map(() => ({ sheet: 0, x: 0, y: 0 })), used = [0]; let sheet = 0, x = 0, y = 0, row = 0;
  for (const i of jobs.map((_, k) => k).sort((a, b) => jobs[b]!.h - jobs[a]!.h)) { const { w, h } = jobs[i]!; if (x + w > wide) { y += row; x = row = 0; } if (y + h > high) { sheet++; x = y = row = 0; used.push(0); } at[i] = { sheet, x, y }; x += w; row = Math.max(row, h); used[sheet] = y + row; }
  return { at, used };
}
/**
 * Many signs as grey bytes, in their order. They are painted on one sheet and read back in one go: every time a worker in Firefox reads a canvas it waits for the
 * main thread, which is busy drawing the street, so sign by sign the names on the shops took five minutes to turn up.
 */
export function inkAll(ctx: Pen, jobs: readonly SignJob[]): Uint8Array<ArrayBuffer>[] {
  const { at, used } = lay(jobs, ...SHEET), out: Uint8Array<ArrayBuffer>[] = [];
  used.forEach((high, n) => { const mine = jobs.flatMap((j, i) => (at[i]!.sheet === n ? [i] : [])); if (!high) return; for (const i of mine) draw(ctx, jobs[i]!, at[i]!.x, at[i]!.y); const s = ctx.getImageData(0, 0, SHEET[0], high).data; for (const i of mine) out[i] = cut(s, SHEET[0], at[i]!.x, at[i]!.y, jobs[i]!); }); return out;
}
/** Widest and highest sign there is, in pixels. */ export const BOARD = [1400, 256] as const;
/** What a worker paints on: room for a few rows of signs. */ const SHEET = [1400, 1024] as const;

if (typeof document === 'undefined' && typeof self !== 'undefined') {
  const port = self as unknown as { onmessage: ((e: MessageEvent<ScribeAsk>) => void) | null; postMessage(m: ScribeAnswer, move?: Transferable[]): void };
  let ready: Promise<boolean> = Promise.resolve(false), marks = '';
  port.onmessage = ({ data: q }) => {
    if ('fonts' in q) { marks = q.marks; pantry = workerPantry(SLUG, q.kept); ready = (async () => { if (typeof OffscreenCanvas === 'undefined' || typeof FontFace === 'undefined' || !(globalThis as { fonts?: unknown }).fonts) return false; pen = new OffscreenCanvas(...SHEET).getContext('2d', { willReadFrequently: true }); if (!honest(pen)) return false; await loadSignFonts(q.fonts); return true; })().catch(() => false); void ready.then((ok) => port.postMessage(ok ? { can: true } : { cannot: true })); return; }
    void ready.then(async (ok) => { if (!ok || !pen) return; await fetchMarks(marks, q.jobs); const inks = inkAll(pen, q.jobs); port.postMessage({ id: q.id, inks }, inks.map((i) => i.buffer)); });
  };
}
