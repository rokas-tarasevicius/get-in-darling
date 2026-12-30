import { describe, expect, it } from 'vitest';
import type { Clock, PlaceKind, VehicleKind, WeatherPreset, WeatherState } from '../../src/contracts';
import { createClock, MONTH_DAYS, stepClock, weekdayOf } from '../../src/sim/clock';
import { createRng } from '../../src/sim/rng';
import { AREAS, areaOf, cheering, crowdAt, crowdOutside, curve, doorsOf, fixture, footDemand, nightOf, roadDemand, type Area } from '../../src/sim/traffic/demand';
import { PRESETS, Weather } from '../../src/sim/weather';

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
type Day = (typeof WEEK)[number];
/** A moment in the second week of a month. Hours run on past midnight: `on('Fri', 25.5)` is half past one on Saturday morning. */
const on = (day: Day, hour: number, month = 10): Clock => { let d = 8; while (weekdayOf(month, d) !== WEEK.indexOf(day)) d++; return date(month, d, hour); };
const date = (month: number, day: number, hour: number): Clock => { if (hour >= 24) { hour -= 24; if (++day > MONTH_DAYS[month - 1]) { day = 1; month = (month % 12) + 1; } } return createClock({ month, day, minutes: hour * 60 }); };
const sky = (c: Clock, preset: WeatherPreset = 'cloudy'): WeatherState => new Weather(preset, c, createRng(1)).state;
const road = (area: Area, c: Clock, preset?: WeatherPreset): ReturnType<typeof roadDemand> => roadDemand(c, sky(c, preset), area);
const foot = (area: Area, c: Clock, preset?: WeatherPreset): ReturnType<typeof footDemand> => footDemand(c, sky(c, preset), area);
const crowd = (kind: PlaceKind, c: Clock, preset?: WeatherPreset, area: Area = 'soho'): number => crowdAt(kind, c, sky(c, preset), area);
/** Vehicles of some kinds, and their share of everything on the road. */
const some = (area: Area, c: Clock, kinds: VehicleKind[], preset?: WeatherPreset): number => { const { mix } = road(area, c, preset); return kinds.reduce((a, k) => a + mix[k], 0); };
const share = (area: Area, c: Clock, kinds: VehicleKind[], preset?: WeatherPreset): number => some(area, c, kinds, preset) / some(area, c, Object.keys(road(area, c).mix) as VehicleKind[], preset);
/** The hour, to the quarter, at which something is at its most between five in the morning and five the next. */
const peak = (f: (hour: number) => number, from = 5, to = 29): number => { let best = from, top = -Infinity; for (let h = from; h < to; h += 0.25) { const v = f(h); if (v > top) { top = v; best = h; } } return best; };
const within = (v: number, lo: number, hi: number, what = ''): void => { expect(v, what).toBeGreaterThanOrEqual(lo); expect(v, what).toBeLessThanOrEqual(hi); };

describe('areas', () => {
  it('knows districts with and without their last letter, and whole postcodes', () => {
    const want: Record<string, Area> = {
      W1: 'west-end', WC2: 'west-end', W1D: 'soho', W1F: 'soho', W1J: 'mayfair', W1K: 'mayfair', W1G: 'marylebone', W1H: 'marylebone', W1U: 'marylebone', W1T: 'fitzrovia', W1W: 'fitzrovia', W1B: 'shops', W1C: 'shops',
      WC2E: 'theatreland', WC2H: 'theatreland', WC2A: 'legal', WC1: 'bloomsbury', WC1B: 'bloomsbury', EC1: 'city', EC2V: 'city', EC3: 'city', EC4M: 'city', EC4Y: 'legal', EC2A: 'east', EC1V: 'east', E1: 'east', E2: 'east', N1: 'east', N1C: 'terminus',
      NW1: 'terminus', W2: 'terminus', SW1: 'westminster', SW1A: 'westminster', SW1P: 'westminster', SW1V: 'homes', SW1X: 'smart', SW3: 'smart', SW7: 'smart', SE1: 'south-bank', SE11: 'homes', SE17: 'homes', E14: 'homes', W14: 'homes', '': 'homes', nonsense: 'homes',
      'w1d 4hs': 'soho', W1D4HS: 'soho', 'SE1 9TG': 'south-bank', SE19TG: 'south-bank', 'EC2V 7HN': 'city', 'SW1A 1AA': 'westminster', W1X: 'west-end',
    };
    for (const [code, area] of Object.entries(want)) expect(areaOf(code), code).toBe(area);
    expect(new Set(Object.values(want)).size).toBe(AREAS.length);
  });
});

describe('the night it belongs to', () => {
  it('lasts until five in the morning, over the ends of weeks, months and the year', () => {
    expect(nightOf(on('Fri', 25.5))).toMatchObject({ weekday: 5, hour: 25.5 });
    expect(nightOf(on('Sat', 4.9)).weekday).toBe(5); expect(nightOf(on('Sat', 5.1))).toMatchObject({ weekday: 6, hour: 5.1 });
    expect(nightOf(on('Sun', 1))).toMatchObject({ weekday: 6, hour: 25 });
    expect(nightOf(date(3, 1, 2))).toMatchObject({ month: 2, day: 28 }); expect(nightOf(date(1, 1, 0.5))).toMatchObject({ month: 12, day: 31, hour: 24.5 });
  });
  it('makes a big night of any night before a day off', () => {
    const late = (month: number, day: number): number => foot('soho', date(month, day, 25)).walkers;
    expect(late(5, 2)).toBeGreaterThan(1.5 * late(5, 9)); // the Sunday before a bank holiday, and an ordinary one
    expect(foot('city', date(8, 30, 8.5)).walkers).toBeLessThan(0.2 * foot('city', date(8, 23, 8.5)).walkers);
  });
});

describe('the roads', () => {
  it('are busiest when Londoners say they are', () => {
    for (const a of AREAS) {
      const at = (d: Day, h: number): number => road(a, on(d, h)).count;
      expect(at('Wed', 18.5), a).toBeGreaterThan(at('Wed', 13)); expect(at('Wed', 8.5), a).toBeGreaterThan(at('Wed', 11)); expect(at('Wed', 13), a).toBeGreaterThan(at('Wed', 24)); expect(at('Sun', 8.5), a).toBeLessThan(0.5 * at('Wed', 8.5));
      for (const d of WEEK) within(at(d, 28), 5, 30, `${a} at four on ${d} night`);
      within(at('Tue', 28), 10, 26, `${a} at four`);
    }
    let top = 0, where = ''; for (const a of AREAS) for (const d of WEEK) for (let h = 5; h < 29; h += 0.5) { const n = road(a, on(d, h)).count; if (n > top) { top = n; where = `${a} ${d}`; } }
    within(top, 108, 122, where);
  });

  it('follow the published counts through the day', () => {
    // Everything on wheels by clock hour. City: 15 sites on Thursday 16 November 2017. Westminster: 24 sites, 07:00 to 19:00, 2023 to 2025.
    const city = [7075, 4775, 3330, 2785, 3180, 4980, 8960, 12085, 16375, 13980, 10415, 9720, 9735, 9390, 9475, 9775, 10800, 14020, 15445, 12585, 10760, 10000, 9835, 9585], westminster = [717, 839, 775, 712, 710, 731, 720, 729, 740, 773, 861, 883];
    const rms = (real: number[], model: number[]): number => { const r = Math.max(...real), m = Math.max(...model); return 100 * Math.sqrt(real.reduce((a, v, i) => a + (v / r - model[i] / m) ** 2, 0) / real.length); };
    const raw = (a: Area, c: Clock): number => some(a, c, Object.keys(road(a, c).mix) as VehicleKind[]);
    expect(rms(city, city.map((_, h) => raw('city', on('Thu', h < 5 ? h + 24.5 : h + 0.5, 11))))).toBeLessThan(9);
    const parts: Area[] = ['soho', 'theatreland', 'shops', 'mayfair', 'marylebone', 'westminster', 'smart', 'west-end'];
    expect(rms(westminster, westminster.map((_, i) => parts.reduce((s, a) => s + raw(a, on('Wed', 7.5 + i, 5)), 0)))).toBeLessThan(6);
    // Half the wheels in the City at the morning peak are bicycles, against 8 to 10 in the hundred in Westminster at midday.
    within(share('city', on('Wed', 8.5, 5), ['cycle', 'ebike']), 0.4, 0.56); within(share('shops', on('Wed', 11.5, 5), ['cycle', 'ebike']), 0.05, 0.14);
    within(share('west-end', on('Wed', 13, 5), ['car', 'suv', 'cab']), 0.48, 0.62); within(share('west-end', on('Wed', 7.5, 5), ['van', 'luton']), 0.18, 0.28);
  });

  it('empty in the City at weekends and not in Soho', () => {
    for (const d of ['Sat', 'Sun'] as const) { expect(road('city', on(d, 13)).count).toBeLessThan(0.42 * road('city', on('Wed', 13)).count); expect(road('soho', on(d, 15)).count).toBeGreaterThan(0.8 * road('soho', on('Wed', 15)).count); }
    for (const a of ['soho', 'theatreland', 'east', 'mayfair'] as const) { expect(road(a, on('Sat', 25)).count, a).toBeGreaterThan(1.5 * road(a, on('Mon', 25)).count); expect(road(a, on('Fri', 25)).count, a).toBeGreaterThan(1.5 * road(a, on('Tue', 25)).count); }
    expect(road('city', on('Sun', 28)).count).toBeGreaterThan(1.4 * road('city', on('Sat', 28)).count); // Monday's deliveries
  });

  it('give each kind of vehicle its own clock', () => {
    const top = (k: VehicleKind[], day: Day = 'Wed', from?: number, to?: number, a: Area = 'west-end'): number => peak((h) => some(a, on(day, h), k), from, to);
    within(top(['cycle'], 'Wed', 5, 12), 8, 9); within(top(['cycle'], 'Wed', 12, 24), 17.5, 18.75); within(top(['cycle'], 'Sun'), 12, 16);
    within(top(['van', 'luton']), 7, 10); within(top(['lorry']), 6.5, 10); within(top(['moped']), 18.5, 21); within(top(['ebike']), 18, 21);
    const bins = (h: number): number => some('soho', on('Wed', h), ['bin-lorry']); expect(bins(5.5)).toBeGreaterThan(8 * bins(13)); expect(bins(22.5)).toBeGreaterThan(8 * bins(13));
    expect(some('city', on('Wed', 25.5), ['lorry'])).toBeLessThan(0.1 * some('city', on('Wed', 7.5), ['lorry'])); expect(some('city', on('Sat', 20), ['lorry'])).toBeLessThan(0.1);
    within(some('west-end', on('Wed', 27), ['bus']) / some('west-end', on('Wed', 13), ['bus']), 0.2, 0.45); // night buses
    for (const a of ['soho', 'theatreland', 'mayfair', 'west-end'] as const) for (const d of ['Wed', 'Thu', 'Fri', 'Sat'] as const) for (const h of [22.5, 23.5, 25]) {
      const { mix } = road(a, on(d, h, 3)); for (const k of Object.keys(mix) as VehicleKind[]) if (k !== 'cab') expect(mix.cab, `${k} in ${a} on ${d} at ${h}`).toBeGreaterThan(mix[k]);
    }
    expect(share('soho', on('Fri', 23.5), ['cab'])).toBeGreaterThan(1.8 * share('soho', on('Fri', 9.5), ['cab']));
  });

  it('fill with cabs and cars in the rain, lose the cyclists, and empty in snow', () => {
    const c = on('Wed', 18.5), n = (k: VehicleKind[], p?: WeatherPreset): number => some('west-end', c, k, p);
    expect(n(['cab'], 'rain')).toBeGreaterThan(1.05 * n(['cab'])); expect(n(['car', 'suv'], 'rain')).toBeGreaterThan(1.02 * n(['car', 'suv'])); within(n(['cycle'], 'rain') / n(['cycle']), 0.4, 0.75); expect(n(['cycle'], 'storm')).toBeLessThan(n(['cycle'], 'rain'));
    expect(road('west-end', c, 'snow').count).toBeLessThan(0.55 * road('west-end', c).count); expect(share('west-end', c, ['cab'], 'snow')).toBeGreaterThan(1.3 * share('west-end', c, ['cab']));
  });

  it('are light in August, flat in January and heavy in December', () => {
    const at = (m: number): number => road('west-end', on('Wed', 15, m)).count;
    for (const m of [2, 3, 4, 5, 6, 9, 10, 11, 12]) { expect(at(8), `August against ${m}`).toBeLessThan(at(m)); expect(at(1), `January against ${m}`).toBeLessThan(at(m)); }
    for (let m = 1; m < 12; m++) if (m !== 7) expect(at(12), `December against ${m}`).toBeGreaterThan(at(m));
    expect(road('west-end', date(7, 16, 15)).count).toBeGreaterThan(1.1 * road('west-end', date(7, 9, 15)).count); expect(road('west-end', on('Sat', 15, 7)).count).toBeLessThan(1.05 * road('west-end', on('Sat', 15, 6)).count); // the strike
  });
});

describe('the pavements', () => {
  const walkers = (a: Area, d: Day, h: number, month?: number, p?: WeatherPreset): number => foot(a, on(d, h, month), p).walkers;

  it('fill in the City for work, lunch and home, and empty at weekends', () => {
    for (const h of [8.5, 13, 17.75]) expect(walkers('city', 'Tue', h), `at ${h}`).toBeGreaterThan(1.7 * walkers('city', 'Tue', 10.75));
    for (const h of [8.5, 13, 17.75]) expect(walkers('city', 'Sun', h), `Sunday at ${h}`).toBeLessThan(0.2 * walkers('city', 'Tue', h));
    expect(walkers('city', 'Fri', 8.5)).toBeLessThan(0.85 * walkers('city', 'Tue', 8.5));
    expect(foot('city', on('Tue', 8.5)).hurry).toBeGreaterThan(3 * foot('shops', on('Sat', 15)).hurry); expect(foot('city', on('Tue', 8.5)).pairs).toBeLessThan(0.4 * foot('soho', on('Fri', 21)).pairs);
  });

  it('are fullest on Oxford Street on a December Saturday', () => {
    expect(walkers('shops', 'Sat', 15.5)).toBeGreaterThan(1.4 * walkers('shops', 'Wed', 15.5)); expect(walkers('shops', 'Sat', 15.5, 12)).toBeGreaterThan(1.2 * walkers('shops', 'Sat', 15.5)); expect(walkers('shops', 'Wed', 15.5, 1)).toBeLessThan(0.9 * walkers('shops', 'Wed', 15.5));
    for (const a of AREAS) if (a !== 'shops') expect(walkers(a, 'Sat', 15.5, 12), a).toBeLessThan(walkers('shops', 'Sat', 15.5, 12));
    expect(walkers('shops', 'Sun', 10)).toBeLessThan(0.4 * walkers('shops', 'Sun', 14)); // shut until noon
  });

  it('belong to Soho from seven to one, Thursday to Saturday', () => {
    for (const d of ['Thu', 'Fri', 'Sat'] as const) { for (const h of [19.5, 21, 22.5, 24]) for (const a of AREAS) if (a !== 'soho' && a !== 'theatreland') expect(walkers('soho', d, h), `${a} on ${d} at ${h}`).toBeGreaterThan(walkers(a, d, h)); expect(walkers('soho', d, 24)).toBeGreaterThan(1.3 * walkers('soho', 'Mon', 24)); }
    for (const d of ['Fri', 'Sat'] as const) { within(peak((h) => walkers('soho', d, h)), 18.5, 25, d); expect(walkers('soho', d, 25)).toBeGreaterThan(walkers('soho', d, 11)); expect(walkers('soho', d, 25.5)).toBeGreaterThan(3 * walkers('soho', 'Mon', 25.5)); }
  });

  it('jump when the theatres go in and come out', () => {
    for (const d of ['Tue', 'Sat'] as const) { expect(walkers('theatreland', d, 22.1)).toBeGreaterThan(1.3 * walkers('theatreland', d, 21.4)); expect(walkers('theatreland', d, 19.2)).toBeGreaterThan(1.1 * walkers('theatreland', d, 20)); }
    for (const d of ['Wed', 'Thu', 'Sat'] as const) expect(walkers('theatreland', d, 17.05), d).toBeGreaterThan(1.15 * walkers('theatreland', d, 16.5));
  });

  it('thin out in the rain and the cold and fill up in the heat', () => {
    for (const a of ['west-end', 'south-bank', 'soho'] as const) { expect(walkers(a, 'Sat', 15, 10, 'rain'), a).toBeLessThan(0.8 * walkers(a, 'Sat', 15)); expect(walkers(a, 'Sat', 15, 6, 'heat'), a).toBeGreaterThan(1.02 * walkers(a, 'Sat', 15, 6)); expect(walkers(a, 'Sat', 15, 12, 'snow'), a).toBeLessThan(0.8 * walkers(a, 'Sat', 15, 12)); }
    const wet = (p: WeatherPreset): number => foot('west-end', on('Wed', 13), p).umbrellas; expect(wet('cloudy')).toBe(0); within(wet('drizzle'), 0.15, 0.4); within(wet('rain'), 0.5, 0.7); expect(wet('storm')).toBeLessThan(wet('rain')); // blown inside out
    expect(foot('west-end', on('Wed', 13), 'rain').hurry).toBeGreaterThan(1.3 * foot('west-end', on('Wed', 13)).hurry);
  });

  it('get drunker from half past ten, on Fridays and Saturdays above all', () => {
    const drunk = (d: Day, h: number, a: Area = 'soho'): number => foot(a, on(d, h)).drunk;
    for (const d of ['Fri', 'Sat'] as const) { within(peak((h) => drunk(d, h)), 25, 27.5, d); within(drunk(d, 26), 0.3, 0.5, d); expect(drunk(d, 20)).toBeLessThan(0.05); expect(drunk(d, 23.5)).toBeGreaterThan(2 * drunk(d, 22)); expect(drunk('Mon', 26)).toBeLessThan(0.35 * drunk(d, 26)); }
    expect(drunk('Sat', 11)).toBe(0); expect(drunk('Fri', 23.5)).toBeGreaterThan(1.3 * drunk('Fri', 23.5, 'homes'));
  });

  it('put the most arms up after ten and in the rain, and the most phones out by December', () => {
    const hails = (d: Day, h: number, month?: number, p?: WeatherPreset): number => foot('soho', on(d, h, month), p).hailers;
    within(peak((h) => hails('Fri', h)), 22, 25.5); expect(hails('Fri', 23.5)).toBeGreaterThan(2.5 * hails('Fri', 15)); expect(hails('Fri', 23.5, 10, 'rain')).toBeGreaterThan(1.4 * hails('Fri', 23.5)); expect(hails('Fri', 23.5, 1)).toBeLessThan(0.55 * hails('Fri', 23.5, 12)); expect(hails('Mon', 23.5)).toBeLessThan(0.5 * hails('Fri', 23.5));
   
    expect(hails('Fri', 23, 12, 'snow')).toBeGreaterThan(hails('Fri', 23, 12));
  });
});

describe('outside', () => {
  it('pubs spill out on warm evenings, most on Thursday and Friday, and shut at eleven', () => {
    const at = (d: Day, h: number, month = 6, p: WeatherPreset = 'clear', a?: Area): number => crowd('pub', on(d, h, month), p, a);
    for (const d of ['Thu', 'Fri'] as const) { for (const o of ['Sun', 'Mon', 'Tue', 'Wed'] as const) expect(at(d, 19), `${d} against ${o}`).toBeGreaterThan(at(o, 19)); expect(at(d, 19)).toBeGreaterThan(3 * at(d, 19, 1)); expect(at(d, 19, 7, 'heat')).toBeGreaterThan(20); expect(at(d, 22.75)).toBeGreaterThan(4); expect(at(d, 23.7)).toBeLessThan(0.1); }
    expect(at('Thu', 19, 6, 'rain')).toBeLessThan(0.3 * at('Thu', 19)); expect(at('Sat', 19, 6, 'clear', 'city')).toBeLessThan(0.25 * at('Thu', 19, 6, 'clear', 'city'));
  });
  it('theatres fill the pavement four times on a matinee day and twice on others', () => {
    const at = (d: Day, h: number): number => crowd('theatre', on(d, h));
    for (const d of ['Mon', 'Wed', 'Thu', 'Sat'] as const) { within(peak((h) => at(d, h), 18, 20.5), 19, 19.5, d); within(peak((h) => at(d, h), 21, 23.5), 21.9, 22.25, d); expect(at(d, 20.2)).toBeLessThan(2); expect(at(d, 23)).toBeLessThan(2); }
    for (const d of ['Wed', 'Thu', 'Sat'] as const) { expect(at(d, 14.25), d).toBeGreaterThan(15); expect(at(d, 17), d).toBeGreaterThan(18); expect(at(d, 15.5), d).toBeLessThan(2); } for (const d of ['Mon', 'Tue', 'Fri'] as const) expect(at(d, 14.25), d).toBeLessThan(2);
  });
  it('clubs queue from eleven to four on Friday and Saturday nights', () => {
    for (const d of ['Fri', 'Sat'] as const) { for (const h of [23.25, 24, 25, 26, 27]) expect(crowd('club', on(d, h)), `${d} at ${h}`).toBeGreaterThan(12); expect(crowd('club', on(d, 21))).toBe(0); expect(crowd('club', on(d, 28.75))).toBeLessThan(0.5); expect(crowd('club', on('Mon', 24))).toBeLessThan(0.2 * crowd('club', on(d, 24))); }
  });
  it('stations have commuters on weekdays and last trains', () => {
    const at = (d: Day, h: number): number => crowd('station', on(d, h), undefined, 'terminus');
    for (const h of [8.5, 18]) { expect(at('Tue', h)).toBeGreaterThan(1.8 * at('Tue', 13)); expect(at('Tue', h)).toBeGreaterThan(1.7 * at('Sun', h)); } expect(at('Tue', 23.9)).toBeGreaterThan(1.2 * at('Tue', 22.25)); expect(at('Tue', 27)).toBeLessThan(1); expect(at('Sat', 25.5)).toBeGreaterThan(3 * at('Tue', 25.5)); // the night tube
  });
  it('markets, museums and parks are for the day, and courts for working days', () => {
    for (const k of ['market', 'museum', 'park', 'landmark'] as const) { expect(crowd(k, on('Sat', 13, 6)), k).toBeGreaterThan(6); expect(crowd(k, on('Sat', 25, 6)), k).toBeLessThan(1); expect(crowd(k, on('Sat', 13, 6)), k).toBeGreaterThan(1.1 * crowd(k, on('Wed', 13, 6))); }
    expect(crowd('park', on('Sun', 15, 6), 'heat')).toBeGreaterThan(2 * crowd('park', on('Sun', 15, 1))); expect(crowd('court', on('Wed', 9.5), undefined, 'legal')).toBeGreaterThan(5); expect(crowd('court', on('Sun', 9.5))).toBe(0); expect(crowd('street', on('Wed', 13))).toBe(0);
  });
  it('the calendar has its days', () => {
    const c = date(12, 31, 23.9), eve = date(12, 30, 23.9), river = (k: Clock): number => foot('westminster', k).walkers;
    expect(river(c)).toBeGreaterThan(6 * river(eve)); expect(river(date(12, 31, 24.4))).toBeGreaterThan(6 * river(date(12, 30, 24.4))); expect(road('westminster', c).count).toBeLessThan(0.75 * road('westminster', eve).count); expect(crowdOutside('bridge', c, sky(c))).toBeGreaterThan(10); expect(crowd('bridge', c, undefined, 'south-bank')).toBeGreaterThan(30);
    expect(foot('soho', date(6, 26, 16)).walkers).toBeGreaterThan(1.4 * foot('soho', date(6, 19, 16)).walkers); expect(foot('terminus', date(8, 29, 13)).walkers).toBeGreaterThan(1.4 * foot('terminus', date(8, 22, 13)).walkers); expect(crowd('bridge', date(11, 5, 20))).toBeGreaterThan(5 * crowd('bridge', date(11, 12, 20)));
    expect(foot('shops', date(12, 25, 14)).walkers).toBeLessThan(0.3 * foot('shops', date(12, 18, 14)).walkers); const july = date(7, 16, 8.5), june = date(7, 9, 8.5), saturday = on('Sat', 13, 7); expect(foot('city', july).walkers).toBeGreaterThan(1.15 * foot('city', june).walkers); expect(some('city', july, ['cycle'])).toBeGreaterThan(1.4 * some('city', june, ['cycle'])); expect(foot('soho', saturday).walkers).toBeLessThan(1.1 * foot('soho', on('Sat', 13, 6)).walkers);
  });
});

describe('all of it', () => {
  const MILD: WeatherState = Object.freeze({ preset: 'drizzle', cloud: 0.8, rain: 0.2, snow: 0, fog: 0, wet: 0.5, puddles: 0, snowCover: 0, leaves: 0, haze: 0, wind: 4, windDir: 0, temperature: 15, lightning: 0 });
  const KINDS: PlaceKind[] = ['landmark', 'station', 'hotel', 'pub', 'club', 'theatre', 'restaurant', 'hospital', 'market', 'park', 'shelter', 'rank', 'garage', 'street', 'bridge', 'museum', 'court', 'shop', 'other'];

  it('doors: theatres fill and empty, stations breathe with the working day, pubs and clubs turn out at closing time', () => {
    const at = (k: PlaceKind, d: Day, h: number, a: Area = 'soho'): number => doorsOf(k, on(d, h, 2), a); // in February, on a night without football
    for (const d of ['Mon', 'Thu'] as const) { expect(at('theatre', d, 22.05), d).toBeGreaterThan(1); expect(at('theatre', d, 19.25), d).toBeLessThan(-0.35); for (const h of [12, 16, 20.5, 23.5, 27]) expect(at('theatre', d, h), `${d} ${h}`).toBeCloseTo(0, 5); }
    expect(at('station', 'Wed', 8.7, 'city')).toBeGreaterThan(0.6); expect(at('station', 'Wed', 17.9, 'city')).toBeLessThan(-0.5); expect(Math.abs(at('station', 'Sun', 8.7, 'city'))).toBeLessThan(0.05);
    expect(at('pub', 'Fri', 22.95)).toBeGreaterThan(0.3); expect(at('club', 'Sat', 27.05)).toBeGreaterThan(0.8); expect(at('club', 'Sat', 23.7)).toBeLessThan(0); expect(doorsOf('pub', date(9, 17, 22), 'soho')).toBeGreaterThan(0.4); expect(doorsOf('museum', on('Sat', 13), 'soho')).toBe(0);
  });
  it('football: pubs fill for it, stand outside at half time and empty all at once, and the stations for the grounds get their waves', () => {
    // Friday 17 September, eight o'clock, and London won. The Friday before there was nothing on.
    const at = (day: number, h: number): number => crowd('pub', date(9, day, h)), trains = (day: number, h: number, a: Area = 'terminus'): number => crowd('station', date(9, day, h), undefined, a), clock = date(9, 17, 22); expect(fixture(clock)).toEqual({ at: 20, won: true }); expect(fixture(date(9, 10, 20))).toBeNull(); expect(fixture(date(7, 14, 20))).toBeNull();
    expect(at(17, 20.85)).toBeGreaterThan(at(10, 20.85) + 7); expect(at(17, 21.4)).toBeLessThan(0.65 * at(17, 20.85)); expect(at(17, 22)).toBeGreaterThan(at(10, 22) + 15); expect(at(17, 23.7)).toBeLessThan(1); expect(cheering(clock)).toBeGreaterThan(0.9); expect(cheering(date(9, 10, 22))).toBe(0);
    for (const h of [19.4, 22.5]) { expect(trains(17, h)).toBeGreaterThan(1.3 * trains(10, h)); expect(trains(17, h, 'mayfair')).toBeLessThan(1.5 * trains(10, h, 'mayfair')); }
    let n = 0; for (let d = 0; d < 365; d++) { let m = 1, day = d + 1; while (day > MONTH_DAYS[m - 1]) { day -= MONTH_DAYS[m - 1]; m++; } if (fixture({ month: m, day, weekday: weekdayOf(m, day) })) n++; } within(n, 110, 190, 'days with a match in the year');
  });
  it('the street programme and the crowds agree about the dates', () => {
    expect(foot('smart', date(5, 20, 13)).walkers).toBeGreaterThan(1.3 * foot('smart', date(5, 27, 13)).walkers); expect(foot('smart', date(5, 23, 13)).walkers).toBeLessThan(1.1 * foot('smart', date(5, 30, 13)).walkers);
    const eve = (h: number): number => crowd('bridge', date(12, 31, h), 'cloudy', 'south-bank'); expect(eve(24.2)).toBeGreaterThan(25); expect(eve(25.9)).toBeLessThan(4);
  });

  it('moves smoothly: no jump at an hour, at midnight, at dawn or at the end of a month', () => {
    // The most anything may change in a minute of an ordinary week. The quickest real thing is a theatre emptying, two people a minute. Big days may move three times as fast.
    const limits = { count: 0.75, rush: 0.015, walkers: 0.5, hails: 0.06, shares: 0.025, mix: 0.01, crowd: 2.4 }, over: string[] = [];
    for (const [month, day, minutes, pace] of [[10, 11, 7 * 1440, 1], [2, 28, 2880, 1], [6, 25, 4320, 3], [7, 31, 1600, 3], [12, 31, 2880, 3]]) for (const a of ['soho', 'city', 'westminster'] as const) {
      const c = createClock({ month, day, minutes: 0 }), look = (): { [k in keyof typeof limits]: number[] } => {
        const { count, rush, mix } = roadDemand(c, MILD, a), f = footDemand(c, MILD, a), n = Object.values(mix), sum = n.reduce((p, v) => p + v, 0);
        return { count: [count], rush: [rush], walkers: [f.walkers], hails: [f.hailers], shares: [f.umbrellas, f.drunk, f.pairs, f.hurry, f.phones], mix: n.map((v) => v / sum), crowd: KINDS.map((k) => crowdAt(k, c, MILD, a)) };
      };
      let was = look();
      for (let t = 0; t < minutes; t += 2) { stepClock(c, 30); const now = look(); for (const k in limits) { const q = k as keyof typeof limits; for (let i = 0; i < now[q].length; i++) if (Math.abs(now[q][i] - was[q][i]) > 2 * limits[q] * pace) over.push(`${k} ${i} in ${a}, ${c.month}/${c.day} at ${c.minutes / 60}: ${was[q][i]} to ${now[q][i]}`); } was = now; }
    }
    expect(over.slice(0, 5)).toEqual([]);
  });

  it('is never negative, never broken and never more than the streets hold', () => {
    const rng = createRng(7), presets = Object.keys(PRESETS) as WeatherPreset[], bad: string[] = [];
    for (let i = 0; i < 6000; i++) {
      const month = rng.int(1, 12), c = createClock({ month, day: rng.int(1, MONTH_DAYS[month - 1]), weekday: rng.int(0, 6), minutes: rng.chance(0.05) ? rng.pick([0, 270, 300, 330, 1439.999]) : rng.range(0, 1440) }), w = sky(c, rng.pick(presets)), a = rng.pick(AREAS), r = roadDemand(c, w, a), f = footDemand(c, w, a), k = rng.pick(KINDS), o = crowdAt(k, c, w, a);
      const ok = [...Object.values(r.mix), ...Object.values(f), o].every((v) => Number.isFinite(v) && v >= 0) && r.count > 1 && r.count <= 125 && r.rush >= 0 && r.rush <= 1 && f.walkers > 0 && f.walkers <= 32 && [f.umbrellas, f.drunk, f.pairs, f.hurry, f.phones].every((v) => v <= 1) && f.hailers <= 6.5 && o <= 90;
      if (!ok) bad.push(JSON.stringify([c, w.preset, a, k, r, f, o]));
    }
    expect(bad.slice(0, 2)).toEqual([]);
  });

  it('is pure: the same question always gets the same answer, and nothing is touched', () => {
    const c = Object.freeze(on('Fri', 28.9)), ask = (): unknown[] => [roadDemand(c, MILD, 'soho'), footDemand(c, MILD, 'soho'), crowdOutside('club', c, MILD)]; expect(ask()).toEqual(ask());
    expect(curve([0, 1, ...new Array<number>(22).fill(0)], 30)).toBeCloseTo(0.5); expect(curve(Array.from({ length: 24 }, (_, i) => i), 23.5 * 60)).toBeCloseTo(11.5);
  });
});
