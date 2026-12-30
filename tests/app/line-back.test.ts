import { describe, expect, it } from 'vitest';
import { lineBack } from '../../src/app/line-back';

/** A line that behaves as written, one entry per look at it: 'off' is no connection, 'deaf' is one that nobody answers on. */
const line = (...says: ('off' | 'deaf' | 'ok')[]) => { const waits: number[] = []; let i = 0; const now = () => says[Math.min(i, says.length - 1)]; return { waits, o: { online: () => now() !== 'off', ask: () => (now() === 'ok' ? Promise.resolve(true) : Promise.reject(new Error('Failed to fetch'))), wait: (s: number) => { waits.push(s); i++; return Promise.resolve(); } } }; };

describe('a dead line', () => {
  it('is waited for until somebody answers, and not only until the browser says so', async () => { const l = line('off', 'off', 'deaf', 'ok'); expect(await lineBack(l.o)).toBe(true); expect(l.waits).toEqual([1, 2, 3]); });
  it('is told from a line that was fine all along, or the page would open itself again for ever', async () => { const l = line('ok'); expect(await lineBack(l.o)).toBe(false); expect(l.waits).toEqual([]); });
});
