import { describe, expect, it } from 'vitest';
import { cityMaterial, type Variant } from '../../src/view/core/materials';

/** Names declared more than once at the top of a shader. Two pieces of work that each add the same uniform to a shared one stop it from compiling, in every browser. */
function twice(source: string): string[] {
  const seen = new Map<string, number>(); let text = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
  while (/\{[^{}]*\}/.test(text)) text = text.replace(/\{[^{}]*\}/g, ';');
  for (const m of text.matchAll(/\b(?:uniform|varying|attribute|in|out)\s+(?:(?:lowp|mediump|highp|flat)\s+)*\w+\s+([^;()]+);/g)) for (const part of m[1]!.split(',')) { const name = /^\s*(\w+)/.exec(part)?.[1]; if (name) seen.set(name, (seen.get(name) ?? 0) + 1); }
  return [...seen].filter(([, n]) => n > 1).map(([name]) => name);
}
const all: Variant[] = ['near', 'mid', 'far', 'prop', 'tree', 'ground', 'decal', 'plain'];

describe('shaders', () => {
  it('notices a name that is there twice', () => { expect(twice('uniform vec4 a, b;\nfloat f(in vec3 a){ return a.x; }\nuniform float b;')).toEqual(['b']); });
  it.each(all)('of the city declare everything once: %s', (v) => { const m = cityMaterial(v, { value: null }); expect(twice(m.vertexShader)).toEqual([]); expect(twice(m.fragmentShader)).toEqual([]); });
});
