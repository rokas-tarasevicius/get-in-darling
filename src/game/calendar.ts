/** The year, 2027: one chapter a month, by day or by night. */
import type { Clock, WeatherPreset } from '../contracts';
import { MONTH_DAYS, weekdayOf } from '../sim/clock';

export type Half = 'day' | 'night';
export interface Chapter { month: number; half: Half; day: number; /** Minutes since midnight. */ start: number; weather: WeatherPreset; name: string; about: string }
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

type Row = [day: number, start: string, weather: WeatherPreset, about: string];
const YEAR: Record<Half, Row>[] = [
  { day: [8, '08:10', 'clear', 'Kipper season. Blue sky, two degrees, and nobody going anywhere under it.'], night: [8, '19:00', 'clear', 'Your first night with the badge. Cold and clear, no work, and a light that goes green for nobody.'] },
  { day: [14, '06:40', 'fog', 'Valentine’s Day, on a Sunday, in fog. Everyone is either late or lying.'], night: [13, '19:20', 'fog', 'The night before Valentine’s. You cannot see the end of the bonnet.'] },
  { day: [5, '09:40', 'windy', 'Two days till Mother’s Day. Flowers going sideways down every street.'], night: [27, '22:10', 'windy', 'The clocks go forward tonight. The whole West End is holding on to its hat.'] },
  { day: [25, '10:40', 'clear', 'Marathon Sunday. Half the roads are shut and the other half are limping.'], night: [25, '19:00', 'clear', 'The last of the runners are coming home.'] },
  { day: [22, '09:00', 'clear', 'Flower Show week. Chelsea has run out of room and taste.'], night: [28, '19:50', 'clear', 'The first warm night. Nobody has gone home.'] },
  { day: [26, '11:00', 'clear', 'Pride. Glitter in the air vents until September.'], night: [26, '19:20', 'clear', 'Pride, after dark. It does not really get dark.'] },
  { day: [16, '12:10', 'heat', 'No Tube, thirty-four degrees. Everybody wants you and nobody likes it.'], night: [16, '20:50', 'heat', 'Still no Tube, still thirty degrees. There is a storm coming up the river.'] },
  { day: [30, '08:00', 'clear', 'Carnival weekend. The rest of London has gone to Cornwall.'], night: [30, '18:40', 'cloudy', 'Carnival, Monday night. You can hear it from here.'] },
  { day: [26, '09:40', 'clear', 'Low gold sun, new shoes, everyone pretending to be busy. Fashion Week.'], night: [17, '19:30', 'clear', 'Fashion Week parties. Somebody has worn a chair.'] },
  { day: [31, '08:00', 'fog', 'Fog, wet leaves, half-term. Small ghosts already out.'], night: [30, '21:00', 'fog', 'Halloween Saturday. It is getting hard to tell who is in costume.'] },
  { day: [5, '10:10', 'clear', 'Bonfire Night. Low sun, one shower, and the smoke got here first.'], night: [5, '17:50', 'rain', 'Remember, remember. Hard rain and gunpowder.'] },
  { day: [31, '10:50', 'snow', 'Snow, lights, last Friday of the year. God help us all.'], night: [31, '18:40', 'snow', 'New Year’s Eve. The snow has stopped everything else.'] },
];
export const toMinutes = (hhmm: string): number => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const clockText = (minutes: number): string => { const m = Math.floor(((minutes % 1440) + 1440) % 1440); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export function chapter(month: number, half: Half): Chapter {
  const [day, start, weather, about] = YEAR[(month - 1 + 12) % 12][half];
  return { month, half, day, start: toMinutes(start), weather, about, name: `${MONTH_NAMES[month - 1]}, ${half}` };
}
/** Minutes into the shift's own day: after midnight on a night shift counts as later, not earlier. */
export const shiftMinutes = (minutes: number, half: Half): number => (half === 'night' && minutes < 12 * 60 ? minutes + 1440 : minutes);
/** The dashboard on a booking. Midnight belongs to the following date even on a long day shift. */
export function clockAt(c: Chapter, minutes: number, folded = false): Partial<Clock> {
  const next = minutes >= 1440 || (c.half === 'night' && minutes < 720), end = next && c.day === MONTH_DAYS[c.month - 1];
  const month = end ? c.month % 12 + 1 : c.month, day = end ? 1 : c.day + Number(next);
  let wall = ((minutes % 1440) + 1440) % 1440;
  if (month === 3 && day === 28 && wall >= 60 && wall < 120) wall += 60;
  return { month, day, weekday: (weekdayOf(c.month, c.day) + Number(next)) % 7, minutes: wall, folded: month === 10 && day === 31 && (wall >= 120 || (folded && wall >= 60)) };
}
/** Measured from the morning of this chapter, including the lost or repeated hour. */
export function chapterMinute(c: Chapter, k: Pick<Clock, 'day' | 'minutes' | 'folded'>): number {
  if (k.day === c.day) return k.minutes;
  return 1440 + k.minutes + (c.month === 3 && c.day === 27 && k.minutes >= 120 ? -60 : c.month === 10 && c.day === 30 && (k.folded || k.minutes >= 120) ? 60 : 0);
}
export function bookingMinute(c: Chapter, hhmm: string, folded = false): number {
  const t = clockAt(c, shiftMinutes(toMinutes(hhmm), c.half), folded);
  return chapterMinute(c, { day: t.day!, minutes: t.minutes!, folded: t.folded });
}
export function atMinute(c: Chapter, elapsed: number): Partial<Clock> {
  const spring = c.month === 3 && c.day === 27 && elapsed >= 1500, autumn = c.month === 10 && c.day === 30 && elapsed >= 1560;
  return clockAt(c, elapsed + (spring ? 60 : autumn ? -60 : 0), autumn);
}
/** In autumn both drivers meet at the same sitting, sometimes days after the earlier shift. */
const SITTINGS: Partial<Record<number, string>> = { 9: '18:00', 10: '17:00', 11: '23:00' };
export const BREAKFAST = '08:00';
export function hutClock(c: Chapter, time = SITTINGS[c.month]): Partial<Clock> | null {
  if (!time) return null;
  const date = SITTINGS[c.month] ? chapter(c.month, 'day') : c;
  const minutes = toMinutes(time);
  // A scene at breakfast on the 31st precedes either shift. Midnight belongs to the first.
  return clockAt({ ...date, half: minutes < 360 ? 'night' : 'day' }, minutes);
}
/** When the sky turns, in minutes of the shift, in order. It rains where somebody says so, and seldom anywhere else. */
const CHANGES: { month: number; half: Half; after: number; weather: WeatherPreset }[] = [
  // "Turned out wet", says Mr Prewitt at midnight, and Imogen puts her foot in it at two.
  { month: 1, half: 'night', after: 1370, weather: 'rain' }, { month: 1, half: 'night', after: 1500, weather: 'drizzle' },
  // April showers.
  { month: 4, half: 'day', after: 860, weather: 'drizzle' }, { month: 4, half: 'day', after: 925, weather: 'clear' },
  { month: 4, half: 'night', after: 1380, weather: 'drizzle' }, { month: 4, half: 'night', after: 1455, weather: 'clear' },
  { month: 7, half: 'night', after: 1500, weather: 'storm' },
  // Gerald runs through it, back to his vote.
  { month: 11, half: 'day', after: 820, weather: 'rain' }, { month: 11, half: 'day', after: 930, weather: 'cloudy' },
  { month: 12, half: 'night', after: 1530, weather: 'cloudy' }, { month: 12, half: 'day', after: 1530, weather: 'cloudy' },
];
export function forecast(c: Chapter, minute: number): WeatherPreset {
  return CHANGES.findLast((w) => w.month === c.month && w.half === c.half && minute >= w.after)?.weather ?? c.weather;
}
export const nextChapter = (month: number): number | null => (month >= 12 ? null : month + 1);
