import { describe, expect, it } from 'vitest';
import { AGAIN, Ejector, HOLD } from '../../src/ui/hud/out';

const run = (e: Ejector, seconds: number): boolean => { for (let t = 0; t < seconds; t += 1 / 60) if (e.tick(1 / 60)) return true; return false; };

describe('telling somebody to get out', () => {
  it('takes more than one tap', () => { const e = new Ejector(); expect(e.press()).toBe(false); expect(run(e, 0.1)).toBe(false); e.release(); expect(e.asking).toBe(true); expect(run(e, AGAIN + 1)).toBe(false); expect(e.asking).toBe(false); expect(e.press()).toBe(false); });
  it('is a second press while the question is up', () => { const e = new Ejector(); e.press(); e.release(); run(e, 1); expect(e.press()).toBe(true); expect(e.asking).toBe(false); });
  it('or one that is held', () => { const e = new Ejector(); e.press(); expect(run(e, HOLD * 0.5)).toBe(false); expect(e.fill).toBeGreaterThan(0.4); expect(run(e, HOLD * 0.6)).toBe(true); expect(e.press()).toBe(false); });
  it('is forgotten when the cab moves on', () => { const e = new Ejector(); e.press(); e.release(); e.drop(); expect(e.press()).toBe(false); });
});
