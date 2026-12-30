import { describe, expect, it } from 'vitest';
import { levelled, loudness } from '../../src/audio/radio/level';

const tone = (db: number, spoken = 1): AudioBuffer => { const sr = 32000, d = Float32Array.from({ length: sr * 4 }, (_, i) => ((i / sr) % 1 < spoken ? 10 ** (db / 20) * Math.SQRT2 * Math.sin((2 * Math.PI * 1000 * i) / sr) : 0)); return { sampleRate: sr, getChannelData: () => d } as unknown as AudioBuffer; };

describe('how loud somebody on the radio is', () => {
  it('goes by the parts in which they speak', () => { expect(loudness(tone(-20))).toBeCloseTo(-20, -0.3); expect(Math.abs(loudness(tone(-20, 0.4)) - loudness(tone(-20)))).toBeLessThan(0.8); });
  it('brings the quiet and the loud to the same place, within reason', () => { expect(loudness(tone(-24)) + levelled(tone(-24), -14)).toBeCloseTo(-14, 5); expect(loudness(tone(-12)) + levelled(tone(-12), -14)).toBeCloseTo(-14, 5); expect(levelled(tone(-60), -14)).toBe(10); });
});
