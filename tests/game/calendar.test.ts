import { dressing } from '../../src/game/hut';
import { newLife, RENT, SALE, settle } from '../../src/game/life';

import { describe, expect, it } from 'vitest';
import { atMinute, bookingMinute, chapter, chapterMinute, hutClock, clockAt, clockText, forecast } from '../../src/game/calendar';
import { createClock, elapsedMinute, stepClock } from '../../src/sim/clock';

describe('a year on London time', () => {
  it('starts before dawn in February and takes both halves of the last day', () => {
    expect(chapter(2, 'day')).toMatchObject({ day: 14, start: 400, weather: 'fog' });
    expect(chapter(12, 'day')).toMatchObject({ day: 31, start: 650, weather: 'snow' });
    expect(clockAt(chapter(12, 'day'), 1445)).toMatchObject({ month: 1, day: 1, minutes: 5, weekday: 6 });
    const july = chapter(7, 'night');
    expect(forecast(july, 1499)).toBe('heat'); expect(forecast(july, 1500)).toBe('storm');
  });
  it.each([[3, 59, '02:00'], [10, 119, '01:00']] as const)('changes the hands just once in month %i, even after a reload', (month, minute, time) => {
    const c = chapter(month, 'night'), k = createClock({ ...clockAt(c, 1440 + minute), rate: 4 });
    const before = elapsedMinute(k);
    stepClock(k, 15);
    expect(clockText(k.minutes)).toBe(time); expect(elapsedMinute(k) - before).toBe(1);
    const saved = createClock(JSON.parse(JSON.stringify(k)));
    expect(atMinute(c, chapterMinute(c, saved))).toMatchObject({ minutes: saved.minutes, day: saved.day });
    stepClock(saved, 900);
    expect(elapsedMinute(saved) - before).toBe(61); expect(clockText(saved.minutes)).toBe(month === 3 ? '03:00' : '02:00');
  });
  it('skips empty roads by elapsed time, including the repeated hour', () => {
    const spring = chapter(3, 'night'), autumn = chapter(10, 'night');
    expect(bookingMinute(spring, '02:05') - bookingMinute(spring, '00:55')).toBe(10);
    expect(bookingMinute(autumn, '01:10', true) - bookingMinute(autumn, '01:50')).toBe(20);
    expect(atMinute(autumn, 1565)).toMatchObject({ day: 31, folded: true, minutes: 65 });
  });
});

describe('one cab for the whole year', () => {
  const close = { month: 11, half: 'night' as const, minutes: 80 };
  it('leaves the rent in the tin and charges the cash price only once', () => {
    const life = newLife(); life.battery = 1; life.money = SALE.price + RENT;
    settle(life, close); expect(life.money).toBe(RENT); expect(life.flags.cab_bought).toBe('cash');
    settle(life, { ...close, month: 12 }); settle(life, close);
    expect(life.money).toBe(RENT); expect(life.rent.due).toBe(RENT); expect(life.cabBalance).toBe(0);
  });
  it('hands over the same keys on terms, then stops charging', () => {
    const life = newLife(); life.battery = 1; life.money = SALE.price + RENT - 1;
    settle(life, close); expect(life.flags.cab_bought).toBe('terms'); expect(life.cabBalance).toBe(SALE.price);
    for (let i = 0; i < 25; i++) settle(life, { ...close, month: (11 + i) % 12 + 1 });
    expect(life.money).toBe(RENT - 1); expect(life.cabBalance).toBe(0); expect(life.rent.due).toBe(RENT);
  });
  it.each(['night', 'day'] as const)('keeps the three autumn meetings at the same time after %s work', (half) => {
    expect(hutClock(chapter(9, half))).toMatchObject({ day: 26, weekday: 0, minutes: 1080 });
    expect(hutClock(chapter(10, half))).toMatchObject({ day: 31, weekday: 0, minutes: 1020 });
    expect(hutClock(chapter(11, half))).toMatchObject({ day: 5, weekday: 5, minutes: 1380 });
    expect(hutClock(chapter(12, half), '00:15')).toMatchObject({ month: 1, day: 1, minutes: 15 });
  });
  it('changes the sign, turns the mug round and remembers the postcard', () => {
    expect(dressing(8, {}).contents).toContain('daves-mug');
    expect(dressing(9, {})).toMatchObject({ sign: '£400', contents: expect.arrayContaining(['daves-mug-turned']) });
    expect(dressing(11, {}).sign).toBe('');
    expect(dressing(12, {})).toMatchObject({ sign: 'SOLD, TO BUTTER', contents: expect.arrayContaining(['postcard', 'hamper', 'toothbrush', 'seven-dials-postcard']) });
    expect(dressing(12, { helen_safe: false }).contents).not.toContain('postcard');
  });
});
