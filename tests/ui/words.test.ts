import { describe, expect, it } from 'vitest';
import { clockText, curly, dayWords, digits, distanceText, driveTo, minutesText, money, oldPostcode, onTo, ordinal, runTime } from '../../src/ui/format';
import { DEFAULTS, keyName, mendSettings } from '../../src/ui/settings';
import { LESSONS, wordsFor } from '../../src/ui/hud/Lessons';
import { chunk, chunkTimes } from '../../src/ui/talk/chunk';
import { bleep, hasSwearing } from '../../src/ui/talk/clean';
import { PEOPLE, TALKS } from '../../src/ui/sample';

describe('subtitles', () => {
  it('leaves a short line alone', () => expect(chunk('Lower Marsh, darling.', 78)).toEqual(['Lower Marsh, darling.']));
  it('cuts at a sentence before anything else', () => expect(chunk("I'm still in his favourites, as Chris. My sister says he can't work out how to delete it.", 60)).toEqual(["I'm still in his favourites, as Chris.", "My sister says he can't work out how to delete it."]));
  it('never loses, repeats or breaks a word, at any width', () => {
    for (const t of Object.values(TALKS)) for (const max of [24, 34, 46, 60, 78]) if (t.line) {
      const parts = chunk(t.line.text, max); expect(parts.join(' ')).toBe(t.line.text); for (const p of parts) expect(p.length).toBeLessThanOrEqual(Math.max(max, ...t.line.text.split(' ').map((w) => w.length)));
    }
  });
  it('gives longer pieces longer on screen and ends at the end', () => { const t = chunkTimes(['One.', 'A much longer piece than that one was.']); expect(t[0]).toBeLessThan(0.35); expect(t.at(-1)).toBeCloseTo(1); });
  it('can take the swearing out', () => { expect(bleep('His arse keeps in touch.')).toBe('His a— keeps in touch.'); expect(hasSwearing('Scunthorpe, Essex, Cockspur Street and a cocktail')).toBe(false); expect(bleep('Absolute bollocks')).not.toMatch(/bollocks/); });
});

describe('words and numbers', () => {
  it('writes money, time and distance the way a London cab does', () => {
    expect([money(1460), money(-450), money(8000, { short: true }), money(600, { sign: true }), money(112800)]).toEqual(['£14.60', '-£4.50', '£80', '+£6.00', '£1,128.00']);
    expect(digits(80)).toBe('0.80'); expect(clockText(1439.9)).toBe('23:59'); expect(clockText(1440)).toBe('00:00'); expect(runTime(874)).toBe('14:34'); expect(minutesText(1)).toBe('1 min');
    expect(distanceText(46)).toBe('50 yds'); expect(distanceText(1700)).toBe('1.1 mi'); expect([1, 2, 3, 11, 24].map(ordinal)).toEqual(['1st', '2nd', '3rd', '11th', '24th']);
  });
  it('puts the stops back in a postcode', () => expect(['W1', 'WC2', 'SE1', 'EC3', 'N1'].map(oldPostcode)).toEqual(['W.1', 'W.C.2', 'S.E.1', 'E.C.3', 'N.1']));
  it('curls quotes', () => expect(curly(`"Dad, don't." 'Ere, '79 was hot...`)).toBe('“Dad, don’t.” ’Ere, ’79 was hot…'));
});

describe('settings', () => {
  it('mends what it does not understand and keeps the rest', () => {
    const s = mendSettings({ textSize: 'xl', shake: 'lots', voices: 0.2, nonsense: 1, keys: { horn: ['KeyG', 3], bad: ['KeyX'] } });
    expect(s.textSize).toBe('xl'); expect(s.shake).toBe(DEFAULTS.shake); expect(s.voices).toBe(0.2); expect(s.keys.horn).toEqual(['KeyG']); expect(s.keys.throttle).toEqual(DEFAULTS.keys.throttle); expect('nonsense' in s).toBe(false);
  });
  it('knows what is printed on a key', () => expect([keyName('KeyW'), keyName('Digit1'), keyName('ShiftLeft'), keyName('Numpad4'), keyName('KeyQ', new Map([['KeyQ', 'a']]))]).toEqual(['W', '1', 'Shift', 'Pad 4', 'A']));
});
it('samples keep to the writers\' limits', () => { for (const t of Object.values(TALKS)) { expect((t.line?.text ?? '').split(/\s+/).length).toBeLessThanOrEqual(26); for (const c of t.choices) expect(c.text.length).toBeLessThanOrEqual(60); } expect(PEOPLE.crystal.colour).toMatch(/^#/); });

it('says when a cab was put away as somebody would, and not as a computer writes it', () => {
  const now = new Date(2026, 11, 28, 0, 30); expect(['2026-12-28', '2026-12-27', '2026-12-05', '2025-12-28', 'long ago'].map((d) => dayWords(d, now))).toEqual(['Today', 'Yesterday', '5 December', '28 December 2025', 'long ago']);
});

it('the buttons under the receipt say where they lead, however long the name of the place is', () => {
  const drury = { place: 'Drury Lane', time: '01:52' }; expect([onTo(drury), onTo({ ...drury, late: true }), driveTo(drury)]).toEqual(['On to Drury Lane, 01:52', 'On to Drury Lane', 'Drive to Drury Lane yourself']);
  expect([onTo({ place: 'The bus stop on Aldwych', time: '10:50' }), driveTo({ place: 'The bus stop on Aldwych' })]).toEqual(['On to the bus stop on Aldwych, 10:50', 'Drive there yourself']);
  expect(onTo({ place: "The old front door of the children's hospital", time: '12:30' })).toBe('On to the next booking, 12:30');
});

describe('the lessons', () => {
  it('say nothing about a booking where nobody can book', () => {
    const say = (id: string, cruise: boolean, device: 'keys' | 'touch' = 'keys') => wordsFor({ id, text: '', done: 0 }, device, false, cruise);
    for (const device of ['keys', 'touch'] as const) { expect(say('hail', false, device)).toMatch(/your booking/); expect(say('hail', true, device)).toBe('An arm up is a fare: stop beside them.'); expect(say('go', true, device)).toBe(say('go', false, device)); }
    for (const l of Object.keys(LESSONS)) expect(say(l, true), l).not.toMatch(/booking/);
  });
});
