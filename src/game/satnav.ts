/** What the sat-nav said it would take: the road an ordinary car may use, at the limit, in the traffic of the hour. It does not know about bus lanes and taxi turns. */
import type { Clock, SimMap, WeatherPreset } from '../contracts';
import type { Leg } from './trip';

/** It knows about the traffic, and cannot make it go away. */
export function traffic(c: Pick<Clock, 'minutes' | 'weekday'>): number { const h = c.minutes / 60, work = c.weekday > 0 && c.weekday < 6; return h < 5 || h >= 23 ? 1 : work && ((h >= 7.5 && h < 10) || (h >= 16 && h < 19)) ? 1.4 : h >= 20 ? 1.12 : 1.22; }
const WEATHER: Partial<Record<WeatherPreset, number>> = { rain: 1.06, storm: 1.16, fog: 1.2, drizzle: 1.02, snow: 1.35 };
/** Finding somewhere to stop, at each end. */ const KERB = 14;
export interface Said { /** Real seconds, or null when it cannot find a road there. */ seconds: number | null; metres: number }
export function satnavSeconds(map: SimMap, legs: Leg['pos'][], clock: Pick<Clock, 'minutes' | 'weekday'>, weather: WeatherPreset): Said {
  let s = KERB, m = 0;
  for (let i = 1; i < legs.length; i++) { const r = map.graph.route(legs[i - 1], legs[i], 'car', { flat: true }) ?? map.graph.route(legs[i - 1], legs[i], 'cab', { flat: true }); if (!r) return { seconds: null, metres: 0 }; s += r.seconds; m += r.length; }
  return { seconds: s * traffic(clock) * (WEATHER[weather] ?? 1), metres: m };
}
export interface Comparison extends Said { yours: number; won: boolean; /** Its last word, unless the ride has a better one. */ note: string }
export function compare({ seconds, metres }: Said, yours: number): Comparison {
  const won = seconds === null || yours <= seconds, gap = seconds === null ? 0 : Math.abs(seconds - yours);
  const note = seconds === null ? 'It could not find the road. You were on it.' : gap < 8 ? 'To the minute. It will be unbearable.' : won ? (gap > 60 ? 'It is still asking you to turn around.' : 'It has gone very quiet.') : gap > 60 ? 'It did say.' : 'It had you down for sooner.';
  return { seconds, yours, metres, won, note };
}
