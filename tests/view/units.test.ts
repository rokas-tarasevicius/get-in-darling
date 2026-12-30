import { describe, expect, it } from 'vitest';
import { cityMaterial, type Variant } from '../../src/view/core/materials';

/** Names of the pictures a shader reads: declared as a sampler, and mentioned again somewhere. */
const pictures = (source: string): string[] => {
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), names = new Set<string>();
  for (const m of code.matchAll(/uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?[iu]?sampler\w+\s+([^;]+);/g)) for (const n of m[1].split(',')) names.add(n.trim());
  return [...names].filter((n) => (code.match(new RegExp(`\\b${n}\\b`, 'g')) ?? []).length > 1);
};

describe('pictures a material reads', () => {
  // WebGL 2 promises sixteen in the pixels and sixteen at the corners. One more and the whole city stays black on the machines that keep to it.
  for (const v of ['near', 'mid', 'far', 'prop', 'tree', 'ground', 'decal', 'plain'] satisfies Variant[]) it(`fit into sixteen: ${v}`, () => {
    const m = cityMaterial(v, { value: null }), pixels = pictures(m.fragmentShader), corners = pictures(m.vertexShader);
    expect(pixels.length, pixels.join(' ')).toBeLessThanOrEqual(16); expect(corners.length, corners.join(' ')).toBeLessThanOrEqual(16); expect(corners).toContain('tSunny');
  });
});
