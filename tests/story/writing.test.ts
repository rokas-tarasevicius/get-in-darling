import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parsePause, speakerId, splitSpeaker } from '../../src/story/format';
import { checkRide, flagValues } from '../../tools/story/check';
import { compileRide } from '../../tools/story/compile';
import { readContent } from '../../tools/story/files';
import { scan } from '../../tools/story/scan';

const content = readContent(), prelude = content.prelude, source = readFileSync('content/rides/pocket-dial.ink', 'utf8');
const check = (src: string, walks = 40, places: { ids: Set<string>; streets: Set<string> } | null = null) => { const c = { ...compileRide('t', src, prelude), source: src }; return checkRide(c, { characters: content.characters, places, flags: flagValues([{ compiled: c, scan: scan('t', src, c.header.cast, c.header.length) }]), kept: new Map(), prelude }, walks); };
const ids = (src: string): string[] => { const c = compileRide('t', src, prelude); return scan('t', src, c.header.cast, c.header.length).lines.map((l) => l.line.id); };

describe('the example ride', () => {
  it('has nothing wrong with it, not even a warning', () => { expect(check(source, 150).problems).toEqual([]); });
  it('has every kind of line in it, and the scan finds them all', () => { const lines = scan('t', source, { dad: 'crystal-dad' }, 19).lines; expect(lines.length).toBeGreaterThan(45); for (const via of ['phone', 'outside']) expect(lines.some((l) => l.line.via === via)).toBe(true); expect(lines.some((l) => l.line.clean)).toBe(true); expect(lines.some((l) => l.line.also)).toBe(true); });
});

describe('line ids', () => {
  it('change only for the line that changed', () => {
    const before = ids(source), after = ids(source.replace('He has it like tar.', 'He has it like creosote.'));
    expect(after.length).toBe(before.length);
    expect(before.filter((id, i) => id !== after[i])).toHaveLength(1);
  });
  it('do not care where a line sits in the file', () => { expect(new Set(ids(source.replace('=== the_bridge ===', '\n\n=== the_bridge ===\n// moved')))).toEqual(new Set(ids(source))); });
  it('are different for the same words said differently', () => { const s = (tag: string) => ids(source.replace('He has it like tar. #whisper', `He has it like tar.${tag}`)); expect(new Set([...s(''), ...s(' #sad'), ...s(' #phone'), ...s(' #sad #whisper')]).size).toBe(new Set(ids(source)).size + 3); });
});

it('reads silences and names', () => {
  expect(parsePause('...')!.until.kind).toBe('seconds');
  expect(parsePause('... 20')!.until).toEqual({ kind: 'seconds', seconds: 20 });
  expect(parsePause('... near big-ben 30')).toEqual({ until: { kind: 'near', place: 'big-ben' }, max: 30 });
  expect(parsePause('... 60%')!.until).toEqual({ kind: 'progress', at: 60 });
  expect(parsePause('... pull over')!.until).toEqual({ kind: 'pull-over' });
  expect(parsePause('... whenever')).toBeNull();
  expect(splitSpeaker('Big Reet: Tea: two sugars.')).toEqual({ prefix: 'Big Reet', words: 'Tea: two sugars.' });
  expect(speakerId('Mrs. O’Hara', {})).toBe('mrs-ohara');
});
