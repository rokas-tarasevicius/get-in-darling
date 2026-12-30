import { describe, expect, it } from 'vitest';
import { ringing, strokes, TOWERS } from '../../src/audio/bells';
import { cityHum, clubNight, fireworks, foxes, nightOf, pubCrowd, roadworks, songbirds } from '../../src/audio/rhythm';
import { blinkOn, Wipers } from '../../src/audio/sync';
import type { Clock } from '../../src/contracts';

const at = (month: number, weekday: number, h: number, m = 0): Clock => ({ month, day: 12, weekday, minutes: h * 60 + m, rate: 4 }), dry = { rain: 0, snow: 0, temperature: 16 };

describe('Big Ben', () => {
  it('strikes the right number', () => { for (const [hour, count] of [[0, 12], [1, 1], [11, 11], [12, 12], [13, 1], [23, 11]]) expect(strokes('great', 0, hour).filter((s) => s.sound === 'bell/great').length, `${hour}`).toBe(count); });
  it('plays one, two, three and four changes of the quarters, and the tune before the hour', () => { expect([1, 2, 3, 0].map((q) => strokes('great', q, 3).filter((s) => s.sound !== 'bell/great').length)).toEqual([4, 8, 12, 16]); expect(Math.min(...strokes('great', 0, 3).map((s) => s.at))).toBeLessThan(-18); });
});
describe('London by the clock', () => {
  it('knows whose night it still is', () => { expect(nightOf(at(6, 6, 1, 30))).toBe(5); expect(nightOf(at(6, 6, 21))).toBe(6); });
  it('fills the pavements on Friday evening and empties them after closing', () => { expect(pubCrowd(at(6, 5, 20), dry)).toBeGreaterThan(0.8); expect(pubCrowd(at(6, 6, 2), dry)).toBe(0); expect(pubCrowd(at(6, 5, 20), { ...dry, rain: 0.7 })).toBeLessThan(0.4); });
  it('keeps clubs for the small hours', () => { expect(clubNight(at(3, 0, 1))).toBeGreaterThan(0.9); expect(clubNight(at(3, 0, 15))).toBe(0); });
  it('has foxes screaming at four in January and not in July', () => { expect(foxes(at(1, 3, 4)).scream).toBeGreaterThan(0.9); expect(foxes(at(7, 3, 4)).scream).toBeLessThan(0.2); expect(foxes(at(1, 3, 13)).about).toBe(0); });
  it('has a dawn chorus in spring, and robins on winter nights', () => { expect(songbirds(at(4, 2, 5, 40)).blackbird).toBeGreaterThan(0.5); expect(songbirds(at(12, 2, 23)).robin).toBeGreaterThan(0.2); expect(songbirds(at(12, 2, 23)).blackbird).toBeLessThan(0.05); });
  it('is never silent, and quietest before dawn', () => { let low = 9, when = 0; for (let h = 0; h < 24; h += 0.25) { const v = cityHum(at(5, 2, 0, h * 60)); expect(v).toBeGreaterThan(0.1); if (v < low) { low = v; when = h; } } expect(when).toBeGreaterThan(2.5); expect(when).toBeLessThan(5); });
  it('digs up the road in working hours only', () => { expect(roadworks(at(5, 2, 11))).toBe(1); expect(roadworks(at(5, 0, 11))).toBe(0); expect(roadworks(at(5, 2, 23))).toBe(0); });
  it('lets off fireworks at midnight on New Year’s Eve', () => { expect(fireworks({ month: 1, day: 1, weekday: 5, minutes: 3, rate: 4 }).near).toBe(1); expect(fireworks({ month: 11, day: 5, weekday: 4, minutes: 1170, rate: 4 }).far).toBeGreaterThan(0.8); expect(fireworks(at(6, 3, 20)).far).toBe(0); });
  it('rings for church on Sunday morning', () => { const t = TOWERS.find((q) => q.id === 'st-martin-in-the-fields')!; expect(ringing(t, at(4, 0, 10))).toBe(true); expect(ringing(t, at(4, 1, 10))).toBe(false); });
});
describe('seen and heard together', () => {
  it('ticks with the lamp', () => { expect([0.1, 0.5, 0.9, 1.3].map(blinkOn)).toEqual([true, false, true, false]); });
  it('wipes out and back, and finishes the stroke it is on', () => {
    const w = new Wipers(), heard: string[] = [], wet = { rain: 0.65, snow: 0 }; for (let i = 0; i < 300; i++) { const s = w.step(1 / 60, wet); if (s) heard.push(s); } expect(heard.length).toBeGreaterThan(9); heard.forEach((s, i) => expect(s).toBe(i % 2 ? 'back' : 'out'));
    let after = 0; for (let i = 0; i < 300; i++) if (w.step(1 / 60, { rain: 0, snow: 0 })) after++; expect(after).toBeLessThan(2); expect(w.turn).toBe(0);
  });
});
