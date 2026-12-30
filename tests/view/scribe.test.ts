import { describe, expect, it } from 'vitest';
import { inkAll, lay } from '../../src/view/city/build/scribe';
import type { SignJob } from '../../src/view/city/build/shop';
import { honest } from '../../src/view/city/signs/honest';
import { createRng } from '../../src/sim/rng';

/** A canvas that only knows rectangles in one grey. `tell` changes what it says when somebody reads it. */
function pen(w: number, h: number, tell: (v: number, i: number) => number = (v) => v): { ctx: never; reads: () => number; put(x: number, y: number, v: number): void } {
  const px = new Uint8Array(w * h); let reads = 0; const none = (): void => undefined;
  const ctx = { fillStyle: '#000', save: none, restore: none, setTransform: none, translate: none, beginPath: none, rect: none, clip: none, scale: none, fillRect(x: number, y: number, a: number, b: number) { const v = this.fillStyle === '#fff' ? 255 : 0; for (let j = y; j < y + b; j++) px.fill(v, j * w + x, j * w + x + a); }, getImageData(x: number, y: number, a: number, b: number) { reads++; const data = new Uint8ClampedArray(a * b * 4); for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) data.fill(tell(px[(y + j) * w + x + i], j * a + i), (j * a + i) * 4, (j * a + i) * 4 + 4); return { data }; } };
  return { ctx: ctx as never, reads: () => reads, put: (x, y, v) => { px[y * w + x] = v; } };
}

describe('the sheet signs are painted on', () => {
  it('gives every sign a place of its own, inside the sheet', () => {
    const r = createRng(4), jobs = Array.from({ length: 90 }, () => ({ w: 20 + Math.floor(r() * 1380), h: 8 + Math.floor(r() * 248) })), { at, used } = lay(jobs, 1400, 1024); expect(used.length).toBeGreaterThan(1);
    jobs.forEach((a, i) => { const p = at[i]; expect(p.x + a.w).toBeLessThanOrEqual(1400); expect(p.y + a.h).toBeLessThanOrEqual(used[p.sheet]); jobs.forEach((b, k) => { const q = at[k]; if (k <= i || q.sheet !== p.sheet) return; expect(p.x + a.w <= q.x || q.x + b.w <= p.x || p.y + a.h <= q.y || q.y + b.h <= p.y, `${i} and ${k}`).toBe(true); }); });
  });
  it('is read once, and each sign comes back upside down with what was painted on it', () => {
    const jobs = [{ w: 30, h: 10 }, { w: 12, h: 20 }, { w: 50, h: 20 }].map((s) => ({ ...s, x: 5, y: 5, text: '', font: 0, caps: 'title', tracking: 0, kind: 'fascia', mark: { file: 'none.svg', ink: '#fff' } }) as unknown as SignJob), p = pen(1400, 1024), { at } = lay(jobs, 1400, 1024), read = (p.ctx as { getImageData: (...a: number[]) => unknown }).getImageData;
    // The logo is not there, so the boards are bare. Leave a mark on each just before it is read.
    Object.assign(p.ctx, { getImageData(this: unknown, ...a: number[]) { jobs.forEach((j, i) => p.put(at[i].x + i, at[i].y + j.h - 1, 10 + i)); return read.apply(this, a); } });
    const all = inkAll(p.ctx, jobs); expect(p.reads()).toBe(1); all.forEach((a, i) => { expect(a.length).toBe(jobs[i].w * jobs[i].h); expect(a[i]).toBe(10 + i); expect(a.reduce((s, v) => s + v, 0)).toBe(10 + i); });
  });
});

it('knows a canvas that says what is on it from one that makes something up', () => {
  const noise = createRng(9); expect(honest(pen(8, 2).ctx)).toBe(true); expect(honest(pen(8, 2, (v, i) => v ^ (i % 5 ? 0 : 1)).ctx)).toBe(true);
  expect(honest(pen(8, 2, () => Math.floor(noise() * 256)).ctx)).toBe(false); expect(honest(pen(8, 2, () => 255).ctx)).toBe(false); expect(honest(null)).toBe(false);
});
