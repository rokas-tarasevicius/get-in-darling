import type { BoatKind } from '../../contracts/river';
import type { Clock, WeatherState } from '../../contracts';
import type { Leg } from './track';
import timetable from './timetable.json';

/**
 * Who sails, where and when. Every journey begins and ends at the edge of the map, so nobody ever sees a boat appear. The timetable repeats every hour of
 * playing time; `tools/river/timetable.ts` finds departures at which no two of all these boats ever get in each other's way, so any choice of them can be
 * left out by hour, season, weather and tide.
 */
export interface When { clock: Clock; weather: WeatherState; /** Metres per second, above 0 on the ebb. */ stream: number; /** Hours of the sun: up, down. */ sun: readonly [number, number] }
export interface Service {
  id: string; /** The timetable lets boats of different bands cross; the river itself keeps them apart: whoever comes later waits until the way is clear. */ band?: 'day' | 'night' | 'work'; kind: BoatKind; /** Metres per second. The limit above Wapping is 12 knots, 6.2 m/s. */ speed: number; /** Journeys begun in an hour. */ each: number; legs: readonly Leg[];
  /** Which call may take longer than it says, so that she keeps out of her sisters' way. The timetable says how much longer. */ spare?: number;
  /** Barges behind her, two abreast. */ tow?: readonly BoatKind[]; party?: true; blue?: true; variants: readonly number[];
  sails(w: When): boolean; /** Share of the places taken. */ full(w: When): number;
}
const up = (more: readonly Leg[]): Leg[] => [{ do: 'enter', lane: 'up' }, ...more], down = (more: readonly Leg[]): Leg[] => [{ do: 'enter', lane: 'down' }, ...more], out: Leg = { do: 'leave' };
const call = (pier: string, wait: number, slot = 0): Leg => ({ do: 'call', pier, wait, slot });
const hour = (w: When): number => w.clock.minutes / 60, weekend = (w: When): boolean => w.clock.weekday % 6 === 0, summer = (w: When): boolean => w.clock.month >= 4 && w.clock.month <= 10, fair = (w: When): boolean => w.weather.fog < 0.5 && w.weather.preset !== 'storm';
/** The last evening of the year belongs to the fireworks: from six o'clock nothing sails through Central London. */
export const lastNight = (c: Pick<Clock, 'month' | 'day' | 'minutes'>): boolean => (c.month === 12 && c.day === 31 && c.minutes >= 18 * 60) || (c.month === 1 && c.day === 1 && c.minutes < 150);
const rush = (w: When): boolean => !weekend(w) && ((hour(w) >= 6.5 && hour(w) < 10) || (hour(w) >= 16 && hour(w) < 20));
const crowd = (w: When): number => { const h = hour(w), day = Math.exp(-(((h - 14.5) / 5.5) ** 2)); return Math.max(0.05, (summer(w) ? 0.95 : 0.5) * day * (weekend(w) ? 1 : 0.8) * (1 - 0.55 * w.weather.rain)); };
/** Friday and Saturday nights, and most nights before Christmas. */
const partying = (w: When): boolean => { const h = hour(w), d = w.clock.weekday, late = h < 1.5 ? (d + 6) % 7 : d, on = h >= 19 || h < 1.5; return on && (late === 5 || late === 6 || (w.clock.month === 12 && w.clock.day >= 4 && w.clock.day <= 23) || (summer(w) && late === 4)); };

const running = (w: When): boolean => { const h = hour(w); return weekend(w) ? h >= 8.4 && h < 23.6 : h >= 6 && h < 23.4; }, riding = (w: When): number => (rush(w) ? 0.85 : 0.25 + 0.5 * crowd(w));

export const services: readonly Service[] = [
  // the fast catamarans, each with a colour of her own
  { id: 'fast-up', kind: 'clipper', speed: 6.2, each: 4, spare: 1, variants: [1, 6, 3, 8], sails: running, full: riding, legs: up([call('tower', 60, 57), call('bankside', 55, 13), call('embankment', 65, 33), call('westminster', 70, 58), call('st-george-wharf', 50), call('power-station', 60), out]) },
  { id: 'fast-down', kind: 'clipper', speed: 6.2, each: 4, spare: 2, variants: [2, 7, 4, 9], sails: running, full: riding, legs: down([call('power-station', 60), call('westminster', 70, 9), call('embankment', 65, -33), call('blackfriars', 50, -21), call('london-bridge', 55), call('tower', 60, -52), out]) },
  { id: 'commute-east', kind: 'clipper', speed: 6.2, each: 1, spare: 2, variants: [2, 5, 8], sails: rush, full: () => 0.7, legs: down([call('cadogan', 40), call('power-station', 60), call('st-george-wharf', 50), call('embankment', 60, -33), call('blackfriars', 60, -21), call('london-bridge', 60), out]) },
  { id: 'commute-west', kind: 'clipper', speed: 6.2, each: 1, spare: 3, variants: [1, 4, 9], sails: rush, full: () => 0.6, legs: up([call('london-bridge', 60), call('blackfriars', 60, 20), call('embankment', 60, 33), call('st-george-wharf', 50), call('power-station', 60), call('cadogan', 40), out]) },
  { id: 'galleries', band: 'day', kind: 'clipper', speed: 6.2, each: 1, variants: [3, 6], sails: (w) => hour(w) >= 9 && hour(w) < 17.5, full: (w) => 0.15 + 0.4 * crowd(w), legs: up([call('bankside', 80, 10), call('millbank', 90), call('st-george-wharf', 120), { do: 'round', lane: 'down' }, call('millbank', 90), call('bankside', 80, -16), out]) },
  // sightseeing: Greenwich, Tower, the Eye, Westminster and back
  { id: 'tour', band: 'day', kind: 'cruiser', speed: 4.3, each: 3, spare: 3, variants: [0, 1, 2], sails: (w) => fair(w) && hour(w) >= 9.6 && hour(w) < (summer(w) ? 19 : 16.4), full: crowd, legs: [{ do: 'enter', lane: 'upslow' }, call('tower', 180, 14), call('eye', 150, 24), call('westminster', 200, 58), { do: 'round', lane: 'downslow' }, call('eye', 120, 26), call('tower', 170, -8), out] },
  { id: 'circular', band: 'day', kind: 'launch', speed: 3.9, each: 3, spare: 4, variants: [0, 1, 2, 3], sails: (w) => fair(w) && hour(w) >= 10 && hour(w) < (summer(w) ? 18.5 : 15.6), full: crowd, legs: [{ do: 'enter', lane: 'upslow' }, call('st-katharines', 150, 14), call('bankside', 100, 14), call('festival', 90), call('westminster', 160, 62), { do: 'round', lane: 'downslow' }, call('festival', 90), call('bankside', 100, -18), out] },
  { id: 'charter', band: 'day', kind: 'launch', speed: 3.4, each: 2, variants: [4, 5], sails: (w) => fair(w) && hour(w) >= 11 && hour(w) < 18, full: (w) => 0.2 + 0.4 * crowd(w), legs: [{ do: 'enter', lane: 'upslow' }, { do: 'round', lane: 'downslow', x: -300, z: 2140 }, out] },
  // straight to Westminster and back to Greenwich, the old passenger launches
  { id: 'greenwich', band: 'day', kind: 'launch', speed: 4.1, each: 2, spare: 1, variants: [3, 0, 4], sails: (w) => fair(w) && hour(w) >= 9.8 && hour(w) < (summer(w) ? 18.2 : 16), full: crowd, legs: [{ do: 'enter', lane: 'upslow' }, call('westminster', 210, 62), { do: 'round', lane: 'downslow' }, out] },
  // speedboats keep to the limit through the bridges and let go below the Tower
  { id: 'speedboat', band: 'day', kind: 'rib', speed: 13, each: 4, variants: [0, 1, 2], sails: (w) => fair(w) && w.weather.snow < 0.2 && hour(w) >= 10 && hour(w) < Math.min(summer(w) ? 19 : 16, w.sun[1]), full: (w) => Math.min(1, 0.45 + 0.6 * crowd(w)), legs: up([{ do: 'pace', speed: 6.2, x: 3830, z: -260 }, call('eye', 300, 38), { do: 'round', lane: 'down' }, { do: 'pace', speed: 14.5, x: 3830, z: -190 }, out]) },
  { id: 'speedboat-tower', band: 'day', kind: 'rib', speed: 13, each: 2, variants: [1, 0], sails: (w) => fair(w) && w.weather.snow < 0.2 && summer(w) && hour(w) >= 10.5 && hour(w) < 18, full: (w) => Math.min(1, 0.45 + 0.6 * crowd(w)), legs: up([{ do: 'pace', speed: 6.2, x: 3830, z: -260 }, call('st-katharines', 240, 18), { do: 'round', lane: 'down' }, { do: 'pace', speed: 14.5, x: 3860, z: -170 }, out]) },
  // the river at work: rubbish goes out on the ebb and the empty boxes come home on the flood; sand comes up full and goes down empty
  { id: 'rubbish-out', band: 'work', kind: 'tug', speed: 3.5, each: 2, variants: [0, 1], tow: ['bargebox', 'bargebox', 'bargebox', 'bargebox'], sails: (w) => w.stream > 0.25, full: () => 1, legs: [{ do: 'enter', lane: 'downslow' }, out] },
  { id: 'rubbish-home', band: 'work', kind: 'tug', speed: 3.4, each: 2, variants: [0, 1], tow: ['bargebox', 'bargebox'], sails: (w) => w.stream < -0.25, full: () => 1, legs: [{ do: 'enter', lane: 'upslow' }, out] },
  { id: 'sand-up', band: 'work', kind: 'tug', speed: 3.1, each: 1, variants: [2, 3], tow: ['bargesand', 'bargesand'], sails: (w) => w.stream < -0.1 && hour(w) > 5, full: () => 1, legs: [{ do: 'enter', lane: 'upslow' }, out] },
  { id: 'sand-down', band: 'work', kind: 'tug', speed: 3.4, each: 1, variants: [2, 3], tow: ['lighter', 'lighter'], sails: (w) => w.stream > 0.1 && hour(w) > 5, full: () => 1, legs: [{ do: 'enter', lane: 'downslow' }, out] },
  // a tug on her own, on the way to the next job
  { id: 'tug-up', band: 'work', kind: 'tug', speed: 4.6, each: 2, variants: [2, 0, 3], sails: (w) => !weekend(w) && hour(w) >= 5.5 && hour(w) < 21, full: () => 1, legs: up([out]) },
  { id: 'tug-down', band: 'work', kind: 'tug', speed: 4.8, each: 2, variants: [3, 1, 2], sails: (w) => !weekend(w) && hour(w) >= 5.5 && hour(w) < 21, full: () => 1, legs: down([out]) },
  // on watch
  { id: 'police-down', kind: 'police', speed: 5.4, each: 1, variants: [0], sails: () => true, full: () => 1, legs: down([out]) },
  { id: 'police-up', kind: 'police', speed: 5.4, each: 1, variants: [0], sails: () => true, full: () => 1, legs: up([out]) },
  { id: 'police-call', kind: 'police', speed: 11, each: 1, variants: [0], blue: true, sails: (w) => (Math.floor(hour(w)) + w.clock.day) % 7 === 0 && !lastNight(w.clock), full: () => 1, legs: up([out]) },
  { id: 'fireboat', band: 'day', kind: 'fireboat', speed: 5.6, each: 1, variants: [0], sails: (w) => hour(w) >= 9 && hour(w) < 18 && (Math.floor(hour(w)) + w.clock.day) % 3 === 0, full: () => 1, legs: up([{ do: 'round', lane: 'down', x: 420, z: 1260 }, out]) },
  { id: 'lifeboat', kind: 'lifeboat', speed: 16, each: 1, variants: [0], blue: true, sails: (w) => (Math.floor(hour(w)) * 5 + w.clock.day) % 6 === 0, full: () => 1, legs: down([out]) },
  // evenings
  { id: 'dinner', band: 'night', kind: 'cruiser', speed: 2.8, each: 2, spare: 1, variants: [3, 4], sails: (w) => hour(w) >= 18.6 && hour(w) < 21, full: () => 0.75, legs: [{ do: 'enter', lane: 'upslow' }, call('embankment', 420, 4), { do: 'round', lane: 'downslow', x: 90, z: 1880 }, out] },
  { id: 'party-west', band: 'night', kind: 'launch', speed: 2.6, each: 2, party: true, variants: [6, 7, 5], sails: (w) => partying(w) && fair(w), full: () => 1, legs: [{ do: 'enter', lane: 'upslow' }, call('temple', 360), { do: 'round', lane: 'downslow', x: -820, z: 2190 }, out] },
  { id: 'party-east', band: 'night', kind: 'launch', speed: 2.5, each: 2, party: true, variants: [7, 6, 2], sails: (w) => partying(w) && fair(w), full: () => 0.9, legs: [{ do: 'enter', lane: 'upslow' }, call('st-katharines', 300, 14), { do: 'round', lane: 'downslow', x: 470, z: 520 }, call('festival', 150), out] },
  { id: 'party-big', band: 'night', kind: 'cruiser', speed: 2.7, each: 1, spare: 1, party: true, variants: [4, 3], sails: (w) => partying(w) && fair(w), full: () => 1, legs: [{ do: 'enter', lane: 'upslow' }, call('tower', 300, -50), { do: 'round', lane: 'downslow', x: 410, z: 1150 }, out] },
  // before the river wakes: crews from Putney, as far as Chelsea and back
  { id: 'crew', band: 'day', kind: 'eight', speed: 4.4, each: 4, variants: [0, 1, 2, 3], sails: (w) => { const h = hour(w), o = w.sun[0]; return h > o - 0.6 && h < Math.max(o + 2, 8.2) && w.weather.wind < 11 && w.weather.fog < 0.6 && !lastNight(w.clock); }, full: () => 1, legs: [{ do: 'enter', lane: 'downslow' }, { do: 'round', lane: 'upslow', x: -1700, z: 2250 }, out] },
];
/** Launches for hire: sights by day, dinners and parties till midnight. */
const daily = (w: When): boolean => fair(w) && (hour(w) >= 9 || hour(w) < 0.5);
/** Boats without a timetable: they go where a cab is about to look (`meet.ts`), and only if they stay clear of everybody else all the way. */
export const guests: readonly Service[] = [
  { id: 'hired-up', kind: 'launch', speed: 3.9, each: 0, variants: [4, 0, 2, 5], sails: daily, full: (w) => 0.3 + 0.5 * crowd(w), legs: [{ do: 'enter', lane: 'upslow' }, out] },
  { id: 'hired-down', kind: 'launch', speed: 3.9, each: 0, variants: [5, 1, 3, 4], sails: daily, full: (w) => 0.3 + 0.5 * crowd(w), legs: [{ do: 'enter', lane: 'downslow' }, out] },
  { id: 'empty-up', kind: 'clipper', speed: 5.6, each: 0, variants: [3, 8, 1, 6], sails: (w) => hour(w) >= 5.5 || hour(w) < 0.5, full: () => 0.05, legs: up([out]) },
  { id: 'empty-down', kind: 'clipper', speed: 5.6, each: 0, variants: [7, 2, 9, 4], sails: (w) => hour(w) >= 5.5 || hour(w) < 0.5, full: () => 0.05, legs: down([out]) },
  { id: 'rib-up', kind: 'rib', speed: 6.2, each: 0, variants: [0, 1, 2], sails: (w) => fair(w) && w.weather.snow < 0.2 && hour(w) >= 9.5 && hour(w) < Math.min(20, w.sun[1]), full: (w) => 0.4 + 0.5 * crowd(w), legs: up([out]) },
  { id: 'rib-down', kind: 'rib', speed: 6.2, each: 0, variants: [2, 0, 1], sails: (w) => fair(w) && w.weather.snow < 0.2 && hour(w) >= 9.5 && hour(w) < Math.min(20, w.sun[1]), full: (w) => 0.4 + 0.5 * crowd(w), legs: down([out]) },
  { id: 'job-up', kind: 'tug', speed: 4.2, each: 0, variants: [1, 0, 3], sails: (w) => hour(w) >= 5 && hour(w) < 22, full: () => 1, legs: up([out]) },
  { id: 'job-down', kind: 'tug', speed: 4.2, each: 0, variants: [0, 2, 1], sails: (w) => hour(w) >= 5 && hour(w) < 22, full: () => 1, legs: down([out]) },
  { id: 'watch-up', kind: 'police', speed: 4.4, each: 0, variants: [0], sails: () => true, full: () => 1, legs: up([out]) },
  { id: 'watch-down', kind: 'police', speed: 4.4, each: 0, variants: [0], sails: () => true, full: () => 1, legs: down([out]) },
];
/** Seconds into the hour at which each journey begins, and how many seconds longer the `spare` call takes. */
export const departures = timetable as unknown as Record<string, readonly (readonly [at: number, more: number])[]>;
/** The journey with that much more time at the spare call. */
export const legsOf = (s: Service, more = 0): readonly Leg[] => (s.spare === undefined || !more ? s.legs : s.legs.map((l, i) => (i === s.spare && l.do === 'call' ? { ...l, wait: l.wait + more } : l)));
