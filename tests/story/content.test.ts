import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadLibrary } from '../../src/story';
import { compileCached } from '../../tools/story/cache';
import { libraryOf, readContent } from '../../tools/story/files';

it('does not remember a script that has changed', () => { const src = readFileSync('content/hails/not-an-uber.ink', 'utf8'), drive = readFileSync('content/drive.ink', 'utf8'), a = compileCached('t', src, drive, 'hail'), b = compileCached('t', src.replace('Deep.', 'Profound.'), drive, 'hail'), c = compileCached('t', src, drive, 'hail'); expect(c).toEqual(a); expect(b.script!.hash).not.toBe(a.script!.hash); expect(b.script!.ink).toContain('Profound.'); });
it('gives the browser exactly the words the tools read from disk, all of them', async () => {
  const web = await loadLibrary(), disk = libraryOf(readContent()), ids = (l: typeof web) => [...l.rides, ...l.hails, ...l.scenes].map((s) => `${s.kind} ${s.ride.id} ${s.hash}`).sort();
  expect(ids(web)).toEqual(ids(disk)); expect(Object.keys(web.characters).sort()).toEqual(Object.keys(disk.characters).sort());
  const files = ['rides', 'hails', 'hut'].flatMap((d) => readdirSync(`content/${d}`).filter((f) => f.endsWith('.ink'))); const defaults = readContent().rides.filter((r) => r.file.startsWith('src/story/'));
  expect(ids(web)).toHaveLength(files.length + defaults.length);
  expect(web.scenes.filter((s) => s.scene?.finale)).toHaveLength(1);
  expect(web.rides.filter((s) => s.ride.epilogue)).toHaveLength(1);
});
it('nobody in a street fare sits in a parked cab and says nothing, but for the two who are meant to', () => {
  expect(libraryOf(readContent()).hails.filter((h) => !h.knots.includes('on_stuck')).map((h) => h.ride.id).sort()).toEqual(['one-return', 'one-single']);
});
