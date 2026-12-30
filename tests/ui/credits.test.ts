import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { sourceOf } from '../../src/ui/screens/Credits';
import { sorted, streetOf, type Asset } from '../../src/ui/screens/sources';

it('finds the source of the published game from its own address, and nowhere else', () => {
  expect(sourceOf('some-body.github.io', '/get-in-darling/')).toBe('https://github.com/some-body/get-in-darling'); expect(sourceOf('some-body.github.io', '/')).toBeNull(); expect(sourceOf('127.0.0.1', '/get-in-darling/')).toBeNull(); expect(sourceOf('github.io.example.com', '/get-in-darling/')).toBeNull();
});

it('folds the photographs a street was measured from into one line, and loses nobody on the way', () => {
  const { assets } = JSON.parse(readFileSync('public/credits.json', 'utf8')) as { assets: Asset[] }, { single, streets } = sorted(assets), all = [...single, ...streets.flatMap((s) => s.photographs)];
  expect(all).toHaveLength(assets.length); expect(new Set(all)).toEqual(new Set(assets)); expect(single.length).toBeLessThan(300); expect(new Set(streets.map((s) => s.name)).size).toBe(streets.length);
  expect(single.some((a) => /^Sound: /.test(a.name))).toBe(true); expect(streets.find((s) => s.name === 'Penton Street')!.photographs.length).toBeGreaterThan(5);
});
it.each([['Penton Street survey measurements, 1060751855519431', 'Penton Street'], ["St Martin's Lane street survey · 2026-05 · 1511229483733260", "St Martin's Lane"], ['Street measurements · Fleet Street · Wikimedia Commons 174835681', 'Fleet Street'], ['Berwick Street market paving and entrances, 17 and 30 June 2026', 'Berwick Street'], ['Street measurements from Geograph 1311476', 'All over town'], ['Strand East facade reference · 190 Strand 7 Jan 2017 03', 'Strand']])('%s belongs to %s', (name, street) => expect(streetOf(name)).toBe(street));
