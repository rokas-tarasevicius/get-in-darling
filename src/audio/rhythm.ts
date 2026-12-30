import type { Clock, WeatherState } from '../contracts';
import { sunHeight } from '../sim/clock';
import { clamp, line, smooth } from './rig';

/** When London makes which noise. Plain functions of the clock, so they can be tested without a sound card. All answer 0 to 1. */

export const hourOf = (c: Clock): number => c.minutes / 60;
/** Half past one on Saturday morning is still Friday night. */
export const nightOf = (c: Clock): number => (c.minutes < 330 ? (c.weekday + 6) % 7 : c.weekday);
const wrap = (h: number): number => (h < 6 ? h + 24 : h);

const PUB_DAY = [0.6, 0.45, 0.55, 0.7, 0.9, 1, 0.95], CLUB_DAY = [0.35, 0.25, 0.3, 0.45, 0.8, 1, 1];
/** People outside pubs with a drink in their hand. Rain sends them in, a warm evening fills the pavement. */
export function pubCrowd(c: Clock, w: Pick<WeatherState, 'rain' | 'snow' | 'temperature'>): number {
  const day = nightOf(c), late = day === 5 || day === 6 ? 24.1 : day === 0 ? 22.8 : 23.4, h = wrap(hourOf(c));
  const busy = line(h, [[11, 0], [12.2, 0.3], [14, 0.3], [15.5, 0.18], [17, 0.45], [18.5, 0.85], [20, 1], [late - 0.7, 1], [late, 0.4], [late + 0.35, 0]]);
  const out = clamp(0.5 + (w.temperature - 6) / 22, 0.35, 1.2) * (1 - 0.72 * clamp(Math.max(w.rain, w.snow) * 2.2)); return clamp(busy * PUB_DAY[day] * out * (c.month === 12 ? 1.2 : 1));
}
export function clubNight(c: Clock): number {
  const day = nightOf(c), late = day >= 4 ? 28.8 : 27.2; return line(wrap(hourOf(c)), [[21.4, 0], [22.6, 0.65], [23.5, 1], [late - 0.5, 1], [late, 0]]) * CLUB_DAY[day];
}
export function stationBusy(c: Clock): number { const work = c.weekday > 0 && c.weekday < 6, h = wrap(hourOf(c)); return line(h, [[6, 0.2], [7.4, work ? 0.9 : 0.35], [8.6, work ? 1 : 0.45], [10, 0.55], [16, 0.6], [17.6, work ? 1 : 0.65], [19, 0.7], [22, 0.45], [24, 0.3], [24.8, 0.06], [28.5, 0.04]]); }
/** Theatres empty on to the pavement at ten, and fill up before half past seven. */
export function theatreCrowd(c: Clock): number { if (c.weekday === 0) return 0; const h = hourOf(c), matinee = c.weekday === 3 || c.weekday === 6; return Math.max(line(h, [[18.7, 0], [19.2, 0.9], [19.5, 0.7], [19.7, 0]]), line(h, [[21.9, 0], [22.1, 1], [22.5, 0.7], [22.9, 0]]), matinee ? line(h, [[14, 0], [14.3, 0.7], [14.6, 0]]) : 0); }
/** Smithfield sells meat in the small hours; the others keep shop hours. */
export function marketBusy(c: Clock, id: string): number { const h = hourOf(c); return id === 'smithfield' ? (c.weekday > 0 && c.weekday < 6 ? line(h, [[1.2, 0], [2.5, 0.9], [6, 0.8], [8, 0]]) : 0) : line(h, [[7.5, 0], [9.5, 0.6], [12, 1], [14.5, 0.9], [17.5, 0]]) * (c.weekday === 0 || c.weekday === 1 ? 0.6 : 1); }
/** How much traffic there is over the roofs. It never stops. */
export function cityHum(c: Clock): number { const h = hourOf(c), end = c.weekday === 0 ? 0.75 : c.weekday === 6 ? 0.85 : 1; return line(h, [[0, 0.5], [2, 0.3], [3.8, 0.2], [5, 0.32], [7, 0.85], [9, 1], [18.5, 1], [21, 0.75], [24, 0.5]]) * end; }
/** Noisy work is only allowed in working hours: eight to six, and Saturday mornings. */
export function roadworks(c: Clock): number { const h = hourOf(c); return c.weekday === 0 ? 0 : c.weekday === 6 ? +(h > 8 && h < 13) : +(h > 8 && h < 18 && !(h > 12.5 && h < 13.2)); }

/** Songbirds. The chorus starts an hour before the sun in spring and is over by breakfast; robins sing under street lamps all winter. */
export function songbirds(c: Clock): { blackbird: number; thrush: number; robin: number } {
  const sun = sunHeight(c), morning = c.minutes < 720, spring = line(c.month, [[1, 0.1], [2, 0.35], [3, 0.8], [4, 1], [5, 1], [6, 0.85], [7, 0.4], [8, 0.05], [10, 0.04], [12, 0.08]]);
  const twilight = smooth(sun, -0.2, -0.05) * (1 - smooth(sun, 0.05, 0.4)), day = smooth(sun, 0.05, 0.3), dusk = !morning ? twilight : 0, dawn = morning ? twilight : 0, dark = 1 - smooth(sun, -0.25, -0.1);
  return { blackbird: spring * clamp(dawn + 0.75 * dusk + 0.22 * day), thrush: spring * clamp(0.8 * dawn + 0.25 * day), robin: clamp((c.month >= 8 || c.month <= 6 ? 1 : 0.2) * (0.6 * dawn + 0.5 * dusk + 0.3 * day + 0.32 * dark)) };
}
/** Gulls: all day over the river; all night too in the nesting months. */
export const gulls = (c: Clock): number => Math.max(smooth(sunHeight(c), -0.08, 0.15), c.month >= 4 && c.month <= 8 ? 0.55 : 0.12);
/** Foxes are about from eleven; from December to February they scream, worst around four. */
export function foxes(c: Clock): { about: number; scream: number } { const h = wrap(hourOf(c)), night = line(h, [[22.5, 0], [24, 0.4], [26.5, 0.8], [28, 1], [29, 0.8], [30, 0]]), season = c.month === 1 ? 1 : c.month === 12 || c.month === 2 ? 0.8 : c.month <= 4 ? 0.3 : 0.12; return { about: night * (0.35 + 0.65 * season), scream: season }; }
export const owls = (c: Clock): number => (1 - smooth(sunHeight(c), -0.35, -0.1)) * (c.month >= 9 || c.month <= 3 ? 1 : 0.4);
/** Late trains stop; at weekends the Tube runs all night. */
export const tubeRuns = (c: Clock): number => { const h = hourOf(c), day = nightOf(c); if (c.month === 7 && c.day === 16) return 0; /* On strike. */ return h > 0.6 && h < 5.4 ? (day === 5 || day === 6 ? 0.45 : 0) : 1; };
/** Planes come in over the river from half past four in the morning until eleven at night. */
export const planes = (c: Clock): number => { const h = hourOf(c); return h > 4.5 && h < 6 ? 0.6 : h >= 6 && h < 22.8 ? 1 : 0; };
/** Friday night has more blue lights than Tuesday morning. */
export const trouble = (c: Clock): number => { const h = wrap(hourOf(c)), day = nightOf(c); return line(h, [[6, 0.35], [12, 0.6], [18, 0.7], [23, day === 5 || day === 6 ? 1.5 : 0.8], [27, day === 5 || day === 6 ? 1.3 : 0.6], [29, 0.35]]); };

/** People eating outside, or with the doors open: lunch, then dinner, and only when it is warm enough. */
export function tables(c: Clock, w: Pick<WeatherState, 'rain' | 'snow' | 'temperature'>): number {
  const h = wrap(hourOf(c)), meal = line(h, [[8, 0.1], [11.5, 0.2], [12.6, 0.9], [14, 0.7], [15.5, 0.25], [18, 0.4], [19.5, 1], [21.8, 0.9], [23, 0.3], [24, 0]]); return meal * clamp((w.temperature - 4) / 14, 0.12, 1) * (1 - clamp(Math.max(w.rain, w.snow) * 2.5)) * (c.weekday === 1 ? 0.7 : 1);
}
/** How loud the road itself is, by the clock, the day and what kind of road it is: 0 a mews at four in the morning, 1 Euston Road at half past five. */
export const roadHum = (c: Clock, cls: string | undefined): number => cityHum(c) * ({ motorway: 1, trunk: 1, primary: 0.95, secondary: 0.8, tertiary: 0.62, unclassified: 0.42, residential: 0.32, living_street: 0.2, service: 0.2, pedestrian: 0.15 }[cls ?? ''] ?? 0.45);
/** Shutters go up at eight and nine and come down again at six and seven. */
export const shutters = (c: Clock): number => line(hourOf(c), [[6.8, 0], [7.8, 1], [9.3, 0.8], [10.2, 0], [17.4, 0], [18.2, 0.9], [19.5, 0.6], [20.5, 0], [22.5, 0], [23.3, 0.5], [24, 0.3]]);
/** Empties go into the bins when the pubs shut, and the bins into the lorry before it gets light. */
export const bottles = (c: Clock): number => line(wrap(hourOf(c)), [[10, 0.25], [17, 0.1], [22.8, 0.2], [23.8, 1], [26.5, 0.6], [28.5, 0.9], [30, 0.4]]);
/** Cages of bread, milk and beer over the kerb. */
export const deliveries = (c: Clock): number => (c.weekday === 0 ? 0.3 : 1) * line(hourOf(c), [[4, 0.1], [5.5, 1], [8.5, 0.9], [11, 0.4], [16, 0.15], [20, 0]]);
/** People with luggage: check-out, check-in, last trains. */
export const luggage = (c: Clock): number => line(hourOf(c), [[5, 0.3], [8, 0.8], [11.5, 1], [15, 0.9], [19, 0.6], [23, 0.4], [24, 0.1]]);

/** The days that everybody in London can hear. `reach` is in metres. */
export interface Happening { id: string; sound: string; x: number; z: number; level: number; reach: number; music: boolean }
/** The last four miles of the Marathon, Tower Hill to the Mall. */
const COURSE = [[3687, -756], [3233, -654], [2856, -707], [2467, -812], [2210, -859], [1822, -840], [1540, -834], [1278, -819], [1009, -795], [549, -554], [368, -151], [308, 234], [44, 316], [-236, 324], [-691, 410], [-718, 151], [-465, -4], [-166, -211]] as const;
export function happenings(c: Clock): Happening[] {
  const h = hourOf(c), late = wrap(h), out: Happening[] = [];
  // Carnival: two days of sound systems in Notting Hill, felt in the chest as far as Paddington.
  if (c.month === 8 && c.day >= 28 && h > 10 && h < 23.2) out.push({ id: 'carnival', sound: 'club/jungle', x: -4950, z: -1250, level: -8, reach: 3800, music: true }, { id: 'carnival-2', sound: 'club/afro', x: -4600, z: -1500, level: -10, reach: 3000, music: true }, { id: 'carnival-crowd', sound: 'crowd/big', x: -4900, z: -1250, level: -16, reach: 1200, music: false });
  if (c.month === 6 && (c.day === 26 || (c.day === 27 && h < 3)) && late > 11.5 && late < 26.5) out.push({ id: 'pride', sound: 'club/house', x: -330, z: -960, level: -15, reach: 750, music: true }, { id: 'pride-crowd', sound: 'crowd/big', x: h < 18 ? -480 : -330, z: h < 18 ? -640 : -960, level: -20, reach: 800, music: false });
  if (c.month === 4 && c.day === 25 && h > 9.4 && h < 17.5) COURSE.forEach(([x, z], i) => out.push({ id: `marathon-${i}`, sound: 'crowd/big', x, z, level: -22, reach: 420, music: false }));
  if ((c.month === 12 && c.day === 31 && h > 20.5) || (c.month === 1 && c.day === 1 && h < 1.2)) out.push({ id: 'new-year', sound: 'crowd/big', x: 372, z: -150, level: -17, reach: 1300, music: false }, { id: 'new-year-2', sound: 'crowd/pub', x: 380, z: 330, level: -20, reach: 800, music: false });
  return out;
}

/** Bonfire Night and the days round it, Diwali weekend, and midnight on New Year's Eve over the river. */
export function fireworks(c: Clock): { far: number; near: number } {
  const h = hourOf(c); if (c.month === 1 && c.day === 1 && h < 0.35) return { far: 1, near: h < 0.24 ? 1 : 0.2 }; if (c.month === 1 && c.day === 1 && h < 2) return { far: 0.4, near: 0.04 };
  if (c.month === 12 && c.day === 31 && h > 20) return { far: 0.15, near: 0 };
  const near5 = c.month === 11 ? 1 - Math.abs(c.day - 5) / 5 : 0, evening = line(h, [[17.5, 0], [18.8, 1], [21.5, 1], [23, 0.2], [23.6, 0]]); return { far: Math.max(0, near5) * evening, near: c.month === 11 && c.day === 5 ? 0.35 * evening : 0 };
}
