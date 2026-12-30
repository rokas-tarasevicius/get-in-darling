import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkRide, clashes, flagValues } from '../../tools/story/check';
import { compileRide } from '../../tools/story/compile';
import { readContent } from '../../tools/story/files';
import { scan } from '../../tools/story/scan';

const content = readContent(), prelude = content.prelude, source = readFileSync('content/rides/pocket-dial.ink', 'utf8');
const check = (src: string, walks = 12, places: { ids: Set<string>; streets: Set<string> } | null = null) => { const c = { ...compileRide('t', src, prelude), source: src }; return checkRide(c, { characters: content.characters, places, flags: flagValues([{ compiled: c, scan: scan('t', src, c.header.cast, c.header.length) }]), kept: new Map(), prelude }, walks); };
const errors = (src: string): string => check(src).problems.filter((p) => p.level === 'error').map((p) => `${p.line}: ${p.text}`).join('\n');

describe('the checker catches', () => {
  const swap = (a: string, b: string): string => { expect(source).toContain(a); return errors(source.replace(a, b)); };
  it.each<[string, string, string, RegExp]>([
    ['a line in pieces', 'Crystal: Shush now.', 'Crystal: { late(): Hurry | Shush } now.', /put together from pieces/],
    ['a bad goal', '# goal: smooth 0.6', '# goal: smoothly 0.6', /is not a goal/],
    ['a missing person', '# passengers: crystal', '# passengers: crystal, bernard', /bernard has no file/],
    ['a kept flag that does not exist', '# keeps: crystal_goodnight,', '# keeps: crystal_mum,', /never made/],
    ['a loop', '-> the_bridge\n', '-> the_phone\n', /can come up twice|never ends/],
    ['an interruption that hijacks the story', "=== on_late ===\nCrystal: I'm on at eleven. It's a small crowd, darling, they'll notice.\n-> DONE", "=== on_late ===\nCrystal: I'm on at eleven.\n-> arriving", /goes off to "arriving"/],
    ['somebody talking after they have got out', 'Crystal: Did he say anything? #outside', 'Crystal: Did he say anything?', /out of the cab but still talking/],
    ['a name that is taken', '=== the_bridge ===', '=== lost ===', /already the name of a question/],
    ['a question inside a condition', '{ time_for(8):\n', '{ time_for(8):\n* Really?\n* ...\n', /cannot sit inside \{ \}/],
    ['stage directions', 'Crystal: Shush now.', 'Crystal: (laughs) Shush now.', /Stage directions/],
    ['curly quotes', '~ tip(2, "one good eye")', '~ tip(2, “one good eye”)', /Curly quotes/],
  ])('%s', (_, a, b, want) => { expect(swap(a, b)).toMatch(want); });
  it('everything at once, header and all', () => { const e = errors(source.replace('# weather: rain', '# weather: sleet').replace('#shocked', '#shokced').replace('on_hard_brake', 'on_brake')); expect(e).toMatch(/weather is one of/); expect(e).toMatch(/shokced/); expect(e).toMatch(/on_brake/); });
  it('places that are not on the map', () => { const p = check(source, 5, { ids: new Set(['old-compton-street', 'waterloo-bridge', 'lower-marsh-market']), streets: new Set(['strand']) }).problems.map((x) => x.text).join(); expect(p).toMatch(/No place called "lower-marsh" on the map/); expect(p).not.toMatch(/strand/); });
  it('two rides after the same slot, unless their flags keep them apart', () => { const c = (id: string, needs = '') => compileRide(id, source.replace('# keeps', `${needs}# keeps`), prelude); expect(clashes([c('a'), c('b')])).toHaveLength(1); expect(clashes([c('a', '# needs: x\n'), c('b', '# needs: !x\n')])).toEqual([]); });
  it('nothing wrong with one line at the kerb', () => { expect(errors(`${source.slice(0, source.indexOf('Crystal: Lower Marsh'))}Crystal: Hello.\n-> arriving\n=== arriving ===\nCrystal: Here.\n-> kerb\n=== kerb ===\nCrystal: Bye.\n-> END\n`)).toBe(''); });
});


it('checks and paces each month of a returning street fare', () => {
  const src = `# title: Again
# passengers: crystal
# to: station
# when: feb, may
{ month() == 2: -> early | -> later }
=== early ===
Crystal: February.
-> kerb
=== later ===
Crystal: May.
-> kerb
=== kerb ===
Crystal: Goodbye.
-> END`;
  const c = compileRide('again', src, prelude, 'hail');
  expect(c.script?.pace).toHaveProperty('early');
  expect(c.script?.pace).toHaveProperty('later');
  const report = checkRide({ ...c, source: src }, { characters: content.characters, places: null, flags: new Map(), kept: new Map(), prelude }, 2);
  expect(report.problems.filter((p) => p.level === 'error')).toEqual([]);
});
