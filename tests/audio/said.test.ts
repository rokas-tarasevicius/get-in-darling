import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SFX, takesOf } from '../../src/audio/bank';
import { SAID } from '../../src/audio/said';
import { cueFor } from '../../src/audio/words';

const asked = new Set(['rides', 'hut', 'hails'].flatMap((d) => readdirSync(`content/${d}`).filter((f) => f.endsWith('.ink')).flatMap((f) => [...readFileSync(`content/${d}/${f}`, 'utf8').matchAll(/~\s*sound(?:_on|_off)?\("([^"]+)"/g)].map((m) => m[1]))));

describe('what the writers ask for by name', () => {
  it('only ever gets sounds there are', () => {
    const missing = [...asked, ...SAID.keys()].flatMap((n) => { const c = cueFor(n); return c ? [c.sound, ...(c.then ?? []).map((t) => t[0])].filter((s) => !takesOf(s).length).map((s) => `${n}: ${s}`) : []; });
    expect(missing).toEqual([]);
  });
  it('never stops a sound that comes round again before it has begun', () => {
    for (const [name, c] of SAID) if (c?.again !== undefined && c.again < 0) expect(Math.min(...takesOf(c.sound).map((t) => SFX[t].d)) / (c.rate ?? 1) + c.again, name).toBeGreaterThan(0.2);
  });
  it.each([['an-electric-toothbrush', 'story/toothbrush'], ['a-coat-being-put-on-very-slowly', 'story/bag'], ['knuckles-on-the-window', 'story/knock'], ['a-bicycle-bell', 'traffic/bell'], ['an-owl-in-a-tree', 'bird/owl'], ['a-pair-of-trainers-coming-off', 'bump/soft'], ['a-train-going-by-behind-a-house', 'station/train'], ["a-form-being-turned-over-to-see-who-it's-from", 'story/page']])('%s is %s', (name, sound) => expect(cueFor(name)?.sound).toBe(sound));
  it('leaves people to people', () => { for (const n of ['a-crumpet-crying', 'father-moy-laughing-without-making-a-noise', 'a-hut-full-of-people-stopping-talking']) expect(cueFor(n)).toBeNull(); });
});
