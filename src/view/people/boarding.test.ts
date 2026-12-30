import { expect, test } from 'vitest';
import type { Ped } from '../../contracts/sim';
import { boarding } from './boarding';
import { cast, lookFor } from './cast';

const cab = { x: 0, z: 0, heading: 0, doorsOpen: 1 };
const hail = { x: -1.8, z: 0.5, id: 73, anim: 'enter', character: '', look: 876543 } as Ped;
test.each(['street-421'])('a passing Londoner keeps their look when cast as %s and on departure', (id) => {
  const city = {},
    street = boarding(city),
    mirror = boarding(city);
  const before = street.street(hail);
  street.observe([hail], 12, cab);
  street.observe([], 12.85, cab);
  expect(mirror.seat([id, 'pat'])).toEqual([before, cast.pat]);
  expect(mirror.seat([id])).toEqual([before]);
  const leaving = { ...hail, id: 91, anim: 'exit', character: id } as Ped;
  street.observe([leaving], 136, cab);
  mirror.seat([]);
  leaving.anim = 'walk';
  expect(street.street(leaving)).toEqual(before);
  expect(mirror.seat([id])).toEqual([lookFor(id)]);
});

test('a cancelled pickup cannot recast the next fare or a different cab', () => {
  const a = boarding({});
  a.observe([hail], 0, cab);
  expect(boarding({}).seat(['des'])).toEqual([cast.des]);
  a.observe([], 10, cab);
  expect(a.seat(['des'])).toEqual([cast.des]);
  a.observe([hail], 11, cab);
  a.observe([{ ...hail, character: 'reet' }], 12, cab);
  expect(a.seat(['reet'])).toEqual([cast.reet]);
});

test('another vehicle boarding a pedestrian across the road cannot replace Nicola', () => {
  const mirror = boarding({});
  const other = { ...hail, x: 5 };
  mirror.observe([{ ...hail, character: 'nicola' }, other], 10, cab);
  mirror.observe([other], 10.7, cab);
  expect(mirror.seat(['nicola', 'shaz', 'pat'])).toEqual([cast.nicola, cast.shaz, cast.pat]);
  mirror.seat([]);
  mirror.observe([hail], 13, { ...cab, doorsOpen: 0 });
  expect(mirror.seat(['des'])).toEqual([cast.des]);
});

test('a scripted hail keeps its own face even if the sim first marked an anonymous pedestrian', () => {
  const manifest = boarding({});
  manifest.observe([hail], 10, cab);
  expect(manifest.seat(['nicola', 'pat'])).toEqual([cast.nicola, cast.pat]);
});

test('an accompanied child stays on the pavement when an anonymous fare boards', () => {
  const manifest = boarding({});
  const small = { ...hail, underTen: true };
  expect(manifest.street(small).age).toBeLessThan(10);
  manifest.observe([small], 10, cab);
  expect(manifest.seat(['street-421'])).toEqual([lookFor('street-421')]);
});
