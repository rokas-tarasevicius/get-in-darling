import { expect, it } from 'vitest';
import { Meter } from '../../src/app/meter';

/** A visit over a line of so many bytes a second, and then so much work. */
function visit(rate: number, all = 12e6, work = 1.2): { at: number; n: number }[] {
  const m = new Meter(), out: { at: number; n: number }[] = [], line = all / rate, end = line + work * 0.6; for (let t = 0; t < end; t += 0.1) { const got = Math.min(all, t * rate); out.push({ at: t / end, n: m.read({ seconds: t, got, bytes: all - got, work: work * Math.min(1, (end - t) / (work * 0.6)) , stuck: false }) }); } return out;
}
it('says which part of the waiting is over, on a slow line and on a quick one', () => {
  for (const rate of [0.6e6, 2.5e6, 9e6]) { const v = visit(rate); for (const { at, n } of v.filter((x) => x.at > 0.3)) expect(Math.abs(at - n), `${rate} at ${at}`).toBeLessThan(0.16); expect(v.at(-1)!.n).toBeGreaterThan(0.9); }
});
it('never goes back and never stands still, unless nothing gets through', () => {
  const v = visit(2.5e6); for (let i = 1; i < v.length; i++) expect(v[i]!.n).toBeGreaterThan(v[i - 1]!.n);
  const m = new Meter(), l = { seconds: 2, got: 4e6, bytes: 4e6, work: 1, stuck: false }, was = m.read(l); expect(m.read({ ...l, bytes: 9e6 })).toBe(was); expect(m.read({ ...l, seconds: 30, stuck: true })).toBe(was); // all is in, and the work takes longer than it should
  const slow = [3, 4, 5, 6].map((seconds) => m.read({ seconds, got: 8e6, bytes: 0, work: 0.5, stuck: false })); for (let i = 1; i < slow.length; i++) expect(slow[i]!).toBeGreaterThan(slow[i - 1]!); expect(slow[3]!).toBeLessThan(1);
});
