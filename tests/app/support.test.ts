import { describe, expect, it } from 'vitest';
import { crampedBy } from '../../src/app/support';

const chip = (size: number, units: number, varyings: number) => crampedBy((k) => ({ MAX_TEXTURE_SIZE: size, MAX_TEXTURE_IMAGE_UNITS: units, MAX_VARYING_VECTORS: varyings })[k]);

describe('room for a city', () => {
  it('is there on every real chip', () => { expect(chip(8192, 16, 30)).toBeNull(); expect(chip(4096, 16, 15)).toBeNull(); });
  it('is not there when Firefox resists fingerprinting', () => { const why = chip(2048, 8, 8); expect(why).toContain('MAX_TEXTURE_SIZE 2048'); expect(why).toContain('MAX_TEXTURE_IMAGE_UNITS 8'); });
});
