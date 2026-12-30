import { readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SFX, takesOf } from '../../src/audio/bank';
import { cueFor } from '../../src/audio/cues';

const FOLDER = 'public/audio/sfx', files = readdirSync(FOLDER).filter((f) => f !== 'LICENCE.txt'), source = (dir: string): string => readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n');

describe('the effects', () => {
  it('has a file for every row, and a row for every file', () => { expect(files.filter((f) => !f.startsWith('.')).sort()).toEqual(Object.values(SFX).map((r) => r.f).sort()); });
  it('stays under 13 MB, most of it only fetched when somebody asks for it', () => { expect(files.reduce((n, f) => n + statSync(`${FOLDER}/${f}`).size, 0)).toBeLessThan(13_000_000); });
  it('only uses formats every browser reads: Opus in WebM', () => { for (const f of files) expect(readFileSync(`${FOLDER}/${f}`).subarray(0, 4).toString('hex'), f).toBe('1a45dfa3'); });
  it('knows every sound the engine names', () => {
    const names = [...source('src/audio').matchAll(/'((?:bell|bird|bump|cab|card|city|club|crash|crowd|door|firework|fox|horn|meter|rain|river|siren|skid|sky|snow|station|story|street|thunder|traffic|tyre|ui|wind|wiper)\/[a-z][a-z0-9/-]*)'/g)].map((m) => m[1]);
    expect(names.length).toBeGreaterThan(80); expect([...new Set(names)].filter((n) => !takesOf(n).length)).toEqual([]);
  });
});

describe('outside recordings', () => {
  const list = JSON.parse(readFileSync('tools/audio/sources.json', 'utf8')) as { file: string; by: string; licence: string; page: string }[], credits = (JSON.parse(readFileSync('public/credits.json', 'utf8')) as { assets: { source: string; licence: string; author: string }[] }).assets;
  it('are all listed, credited and free to use', () => {
    const used = new Set([...readFileSync('tools/audio/recorded.py', 'utf8').matchAll(/'([^']+\.(?:ogg|oga|mp3|wav))'/g)].map((m) => m[1])); expect([...used].sort()).toEqual(list.map((s) => s.file).sort());
    for (const s of list) { expect(['CC0-1.0', 'CC-BY-3.0', 'CC-BY-4.0', 'Public domain'], s.file).toContain(s.licence); const c = credits.find((a) => a.source === s.page); expect(c, s.file).toBeDefined(); expect(c!.licence).toBe(s.licence); expect(c!.author).toBe(s.by); }
  });
});

describe('what writers ask for', () => {
  it.each([['cab-door-shuts', 'door/shut'], ['phone-buzzing-on-the-back-seat', 'story/phone-buzz'], ['ringtone', 'story/phone-ring'], ['phone-hangs-up', 'story/hang-up'], ['kettle-down-the-phone', 'story/kettle']])('%s', (name, sound) => { expect(cueFor(name)?.sound).toBe(sound); });
});
