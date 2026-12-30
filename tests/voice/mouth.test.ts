import { describe, expect, it } from 'vitest';
import { mouthCues } from '../../src/contracts/voice';

describe('mouth cues', () => {
  it('reads shapes and lengths, and rests at a dash', () => {
    expect(mouthCues('-6A4e3-10p2')).toEqual([
      { start: 0.12, end: 0.2, shape: 'aa', weight: 0.75 }, { start: 0.2, end: 0.26, shape: 'ee', weight: 0.5 }, { start: 0.46, end: 0.5, shape: 'press', weight: 0.8 },
    ]);
    expect(mouthCues('')).toEqual([]);
  });

  it('makes one move of a vowel that gets louder half way', () => {
    expect(mouthCues('o5O5-5o5')).toEqual([{ start: 0, end: 0.2, shape: 'oh', weight: 0.75 }, { start: 0.3, end: 0.4, shape: 'oh', weight: 0.5 }]);
  });
});
