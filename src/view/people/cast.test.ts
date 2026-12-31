import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { bodies, cast, familyCast, lookFor, walkingChild, streetBodies } from './cast';
import { shapes } from './acting';
import { AS_IS, wardrobes, type Season } from './wardrobe';
import { parseHeader, PLAIN_SPEAKERS } from '../../story/format';
import { scan } from '../../../tools/story/scan';

test('every passenger and speaking role has an explicit look', () => {
  const unseen = new Set<string>([
    ...PLAIN_SPEAKERS,
    'parrot',
    'anoushka',
    'tobe-mum',
    'dale-daughter',
    'whip',
    'brenda',
    'alan',
  ]); // A phone, a covered parrot and a set of traffic lights.
  const root = process.env.CAST_CONTENT ?? 'content';
  const roles = new Set<string>();
  for (const file of readdirSync(root + '/characters').filter((f) => f.endsWith('.json'))) {
    const { id, age } = JSON.parse(readFileSync(root + '/characters/' + file, 'utf8'));
    if (!unseen.has(id)) roles.add(id);
    if (cast[id] && age) expect(cast[id].age, id).toEqual(age);
  }
  for (const [dir, kind] of [
    ['rides', 'ride'],
    ['hails', 'hail'],
    ['hut', 'scene'],
  ] as const) {
    for (const file of readdirSync(root + '/' + dir).filter((f) => f.endsWith('.ink'))) {
      const id = file.slice(0, -4),
        source = readFileSync(root + '/' + dir + '/' + file, 'utf8');
      const { header } = parseHeader(id, source, kind);
      for (const passenger of header.ride.passengers) roles.add(passenger);
      for (const match of source.matchAll(/\bgets_in\(\s*"([^"]+)"/g)) roles.add(header.cast[match[1]] ?? match[1]);
      for (const { line } of scan(id, source, header.cast, header.length).lines)
        if (!unseen.has(line.speaker)) roles.add(line.speaker);
    }
  }
  expect(
    [...roles].filter((id) => !Object.hasOwn(cast, id)),
    'Add a person() row per missing ID in src/view/people/cast.ts'
  ).toEqual([]);
});

test('only the four child roles have child proportions and extras are adults', () => {
  expect(Object.keys(cast).length).toBeGreaterThanOrEqual(60);
  const children: Record<string, number> = { tobe: 11, erin: 8, 'window-child': 6, edie: 9 };
  for (const [id, actor] of Object.entries(cast)) {
    if (actor.animal) continue;
    if (id in children) {
      expect(actor.age).toBe(children[id]);
      expect(actor.height).toBeLessThan(1.5);
      expect(actor.outfit || actor.props).toBeTruthy();
    } else expect(actor.age).toBeGreaterThanOrEqual(18);
    expect(bodies).toContain(actor.body);
  }
  expect(lookFor('', 932)).toEqual(lookFor('', 932));
  expect(lookFor('prewitt')).toBe(cast.prewitt);
  expect(lookFor('constructor').age).toBeGreaterThanOrEqual(18);
});

test('each published rig fits the streaming budget and has all facial targets', () => {
  let size = 0;
  for (const body of bodies) {
    const glb = readFileSync('public/models/people/' + body + '.glb');
    size += glb.length;
    expect(glb.length).toBeLessThan(1_000_000);
    const doc = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
    const head = doc.meshes.find((m: { name: string }) => m.name === 'head');
    expect(head.extras.targetNames, body).toEqual(shapes);
    expect(doc.extensionsRequired).toContain('EXT_meshopt_compression');
  }
  expect(size).toBeLessThan(60_000_000);
});

test('a street sample draws on all age groups and a range of builds and faces', () => {
  const looks = Array.from({ length: 400 }, (_, i) => lookFor('', i * 7919));
  expect(new Set(looks.map((l) => l.body)).size).toBeGreaterThanOrEqual(12);
  expect(looks.some((l) => l.age > 79)).toBe(true);
  expect(looks.some((l) => l.age < 22)).toBe(true);
  expect(looks.every((l) => l.age >= 18)).toBe(true);
  expect(looks.some((l) => l.build! > 1.22)).toBe(true);
  expect(looks.some((l) => l.build! < 0.9)).toBe(true);
});

test('family fares keep their own cast at a stop', () => {
  expect(familyCast(['paul', 'edie'])).toEqual(['paul', 'edie']);
  expect(familyCast(['tobe', 'draughty'])).toEqual(['tobe']);
  expect(familyCast(['erin', 'erin-dad', 'josh'])).toEqual(['erin', 'erin-dad']);
  expect(familyCast(['window-child', 'jonty', 'bex'])).toEqual(['window-child']);
  expect(familyCast(['ken', 'gladys'])).toEqual(['ken', 'gladys']);
});

test('accompanied street children keep a clothed crowd model and child scale', () => {
  for (let i = 0; i < 100; i++) {
    const l = walkingChild(i * 7919);
    expect(l.age).toBeLessThan(10);
    expect(l.height).toBeGreaterThanOrEqual(1.05);
    expect(l.height).toBeLessThanOrEqual(1.35);
    expect(wardrobes.cold).toContain(l.body);
    expect(l.wear).toBeTruthy();
  }
});

test('nobody shivers in January or sweats in June, and not everybody wears black', () => {
  const month: Record<Season, number> = { cold: 1, mild: 5, warm: 6 };
  for (const season of ['cold', 'mild', 'warm'] as const) {
    const looks = Array.from({ length: 1200 }, (_, i) => lookFor('', Math.imul(i, 0x9e3779b1) >>> 1, { month: month[season], minutes: 720, weekday: 3 }));
    expect(new Set(looks.map((l) => l.body))).toEqual(new Set(wardrobes[season]));
    const light = (c: number) => Math.max(c >> 16, (c >> 8) & 255, c & 255), dark = looks.filter((l) => l.wear!.top !== AS_IS && light(l.wear!.top) < 0x4a).length / looks.length;
    expect(dark, season).toBeLessThan(season === 'cold' ? 0.4 : 0.3);
    expect(dark, season).toBeGreaterThan(0.02);
    const have = (kind: string) => looks.filter((l) => l.gear!.some((g) => g.kind === kind)).length;
    expect(have('scarf') > 0, season).toBe(season !== 'warm');
    expect(have('beanie') + have('bobble') > 0, season).toBe(season === 'cold');
    expect(have('sunhat') + have('cap') > 0, season).toBe(season === 'warm');
  }
});
