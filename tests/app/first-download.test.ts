import { expect, it } from 'vitest';
import sizes from 'virtual:file-sizes';
import { FIRST_PICTURES, LARGE_PICTURES, ON_THE_BRIDGE, SHARP_PICTURES } from '../../src/app/downloads';

/** What is fetched before anybody can drive is picked from this list by folder. Whatever grows with the city must not be on it. */
it('does not make anybody wait for streets they are not in', () => {
  const all = Object.keys(sizes); expect(all.some((p) => p.startsWith('textures/city/'))).toBe(true); expect(all.filter((p) => /^(map\/tiles|textures\/(signs|skins|floor))\//.test(p))).toEqual([]);
  const first = Object.entries(sizes).filter(([p]) => FIRST_PICTURES.test(p)).reduce((n, [, b]) => n + b, 0); expect(first / 1e6).toBeGreaterThan(.8); expect(first / 1e6).toBeLessThan(1.3);
  // every picture of the city is either needed at once, or a sharper size or a large sheet that can wait
  for (const p of all.filter((x) => x.startsWith('textures/') && x !== 'textures/first/surface.webp')) expect([FIRST_PICTURES.test(p), SHARP_PICTURES.test(p), LARGE_PICTURES.test(p)].filter(Boolean), p).toHaveLength(1);
  // and each large sheet has a small copy that is made anew when it changes: python3 tools/assets/first.py
  for (const p of all.filter((x) => LARGE_PICTURES.test(x))) expect(all).toContain(p.replace('city', 'first')); expect(all).toContain('textures/first/surface.webp'); expect(all.filter((p) => ON_THE_BRIDGE.test(p))).toHaveLength(14);
});
