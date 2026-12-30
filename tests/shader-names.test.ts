import { expect, test } from 'vitest';
import { cityMaterial, type Variant } from '../src/view/core/materials';

/** Node cannot compile a shader. Two landings that each declare the same uniform pass every other check and leave a whole kind of thing invisible, as happened to the trees. */
const twice = (glsl: string): string[] => {
  const code = glsl.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''), seen = new Set<string>(), double: string[] = [];
  for (const m of code.matchAll(/\b(?:uniform|varying|attribute)\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+([^;]+);/g)) for (const part of m[1].replace(/\[[^\]]*\]/g, '').split(',')) { const n = part.trim(); if (seen.has(n)) double.push(n); seen.add(n); }
  return double;
};
test('no shader of the city declares a name twice', () => {
  expect(twice('uniform vec4 uA, uB; varying float v;\nuniform highp sampler2D uB;')).toEqual(['uB']);
  for (const v of ['near', 'mid', 'far', 'prop', 'tree', 'ground', 'decal', 'plain'] as Variant[]) { const m = cityMaterial(v, { value: null } as never); for (const s of [m.vertexShader, m.fragmentShader]) expect(twice(s), v).toEqual([]); }
});
