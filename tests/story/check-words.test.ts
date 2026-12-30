import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkRide, flagValues } from '../../tools/story/check';
import { compileRide } from '../../tools/story/compile';
import { readContent } from '../../tools/story/files';
import { scan } from '../../tools/story/scan';

const content = readContent(), prelude = content.prelude, source = readFileSync('content/rides/pocket-dial.ink', 'utf8');
const check = (src: string, walks = 12, places: { ids: Set<string>; streets: Set<string> } | null = null) => { const c = { ...compileRide('t', src, prelude), source: src }; return checkRide(c, { characters: content.characters, places, flags: flagValues([{ compiled: c, scan: scan('t', src, c.header.cast, c.header.length) }]), kept: new Map(), prelude }, walks); };
const errors = (src: string): string => check(src).problems.filter((p) => p.level === 'error').map((p) => `${p.line}: ${p.text}`).join('\n');

describe('the checker catches', () => {
  const swap = (a: string, b: string): string => { expect(source).toContain(a); return errors(source.replace(a, b)); };
  it.each<[string, string, string, RegExp]>([
    ['a misspelt speaker, once', 'Crystal: Shush now.', 'Crytal: Shush now.', /^\d+: Nobody is called "crytal" \(speaks 1 time\)\. Did you mean crystal\?$/],
    ['a line nobody says', 'Crystal: Shush now.', 'Shush now.', /Who says this\?/],
    ['a misspelt tag', '#shocked', '#shokced', /Did you mean shocked\?/],
    ['an over-long line', 'Crystal: That\'s all I ever do.', 'Crystal: That is all I ever do and I have told everybody in this whole city about it, every single night, twice on a Saturday, until they beg me to stop, love.', /Too long to say/],
    ['no silent answer, on the right row', "* ... #10s\n  Crystal: No, you're right. What would I say? #sad #whisper\n", '', /^6\d: No silent answer/],
    ['a trigger the drive does not have', 'on_hard_brake', 'on_hardbrake', /Did you mean on_hard_brake\?/],
    ['a missing ending', '-> kerb\n', '-> END\n', /never reaches "=== kerb ==="/],
    ['a knot nobody can reach', '-> the_bridge', '-> arriving', /Nothing ever leads to "the_bridge"/],
    ['a dead end', 'Crystal: Right eye. Hold her steady.\n-> arriving', 'Crystal: Right eye. Hold her steady.', /stops dead/],
    ['a bad silence', '... near waterloo-bridge', '... near Waterloo Bridge', /Cannot read this silence/],
    ['a figure under the minutes on the receipt', '# minutes:', '# satnav: 4 minutes. It would have turned round.\n# minutes:', /no figure in it/],
    ['a stop nobody told the driver about', '... near waterloo-bridge', '... at bank', /Nobody has told the driver to stop at bank/],
  ])('%s', (_, a, b, want) => { expect(swap(a, b)).toMatch(want); });
});
