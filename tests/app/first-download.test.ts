import { expect, it } from 'vitest';
import sizes from 'virtual:file-sizes';
import { FIRST_PICTURES, SHARP_PICTURES } from '../../src/app/downloads';

/** What is fetched before anybody can drive is picked from this list by folder. Whatever grows with the city must not be on it. */
it('does not make anybody wait for streets they are not in', () => {
  const all = Object.keys(sizes); expect(all.some((p) => p.startsWith('textures/city/'))).toBe(true); expect(all.filter((p) => /^(map\/tiles|textures\/(signs|skins|floor))\//.test(p))).toEqual([]);
  const first = Object.entries(sizes).filter(([p]) => FIRST_PICTURES.test(p)).reduce((n, [, b]) => n + b, 0); expect(first / 1e6).toBeGreaterThan(2); expect(first / 1e6).toBeLessThan(6);
  // every picture of the city is either needed at once or a sharper size that can wait
  for (const p of all.filter((x) => x.startsWith('textures/'))) expect([FIRST_PICTURES.test(p), SHARP_PICTURES.test(p)].filter(Boolean), p).toHaveLength(1);
});
