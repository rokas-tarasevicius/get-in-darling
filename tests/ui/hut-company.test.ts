import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { company, face } from '../../src/ui/screens/company';

const scenes = readdirSync(new URL('../../content/hut/', import.meta.url)).filter((f) => f.endsWith('.ink')).map((f) => ({ f, room: (/^# passengers: (.*)$/m.exec(readFileSync(new URL(`../../content/hut/${f}`, import.meta.url), 'utf8'))?.[1] ?? '').split(',').map((s) => s.trim()).filter(Boolean) }));

it('puts everybody who is in the hut on a bench, or at least shows their face', () => {
  expect(scenes.length).toBeGreaterThan(50);
  for (const { f, room } of scenes) {
    const there = company(room).map((p) => p.id); expect(new Set(there).size).toBe(there.length);
    for (const id of room) if (id !== 'raymond') expect(face(id), `${id} in ${f}`).toBeTruthy(); /* Raymond is a raven, and has his own ideas about chairs */
    for (const id of ['terry', 'reet', 'yusuf']) if (room.includes(id)) expect(there, f).toContain(id);
  }
});
it('gives whoever talks their place, and does not let two people swap with every line', () => {
  expect(company(['terry', 'shelley', 'laurie'], 'laurie').map((p) => p.id)).toContain('laurie');
  expect(company(['terry', 'laurie'], 'rumana').map((p) => p.id)).toEqual(['laurie', 'terry']);
  expect(company([], 'reet').map((p) => p.id)).toEqual(['reet']); expect(company(['terry'], 'you').map((p) => p.id)).toEqual(['terry']); expect(company([], undefined)).toEqual([]);
});
