import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TRIGGER_KNOTS } from '../../src/story/format';
import { compileRide } from '../../tools/story/compile';

const guide = readFileSync('docs/WRITING.md', 'utf8'), prelude = readFileSync('content/drive.ink', 'utf8');
const HEAD = '# title: T\n# month: 1\n# shift: night\n# order: 1\n# time: 22:00\n# passengers: crystal\n# pickup: a\n# dropoff: b\n# minutes: 3\n# via: bank\n';
const samples = [...guide.matchAll(/```ink\n([\s\S]*?)```/g)].map((m) => [guide.slice(0, m.index).split('\n').length, m[1]] as const);

describe('docs/WRITING.md', () => {
  it.each(samples)('the sample on row %i is real Ink', (_, sample) => {
    const body = sample.split('\n').filter((r) => !/^#/.test(r) && r.trim() !== '...').join('\n'), has = (k: string): boolean => new RegExp(`=== ${k} `).test(body);
    const wanted = new Set([...[...body.matchAll(/-> ([a-z_]+)/g)].map((m) => m[1]), 'arriving', 'kerb', 'speaker']);
    const flags = ['crystal_met = false', 'crystal_glazing = false'].filter((f) => !body.includes(`VAR ${f.split(' ')[0]}`)).map((f) => `VAR ${f}`).join('\n');
    const c = compileRide('t', `${HEAD}${flags}\n${body}\n-> END\n${[...wanted].filter((k) => !has(k)).map((k) => `=== ${k} ===\nCrystal: x\n-> END\n`).join('')}`, prelude);
    expect(c.problems.filter((p) => p.level === 'error')).toEqual([]);
  });
  it('names every question and every order there is, and no others', () => {
    const real = [...prelude.matchAll(/^EXTERNAL\s+([a-z_]+)/gm)].map((m) => m[1]);
    for (const n of real) expect(guide, n).toContain(`${n}(`);
    for (const [, n] of guide.matchAll(/`(?:~ )?([a-z_]+)\([^`]*`/g)) expect(real).toContain(n);
  });
  it('names every knot the drive can call, and no others', () => { for (const k of Object.keys(TRIGGER_KNOTS)) expect(guide, k).toContain(`\`${k}\``); });
});
