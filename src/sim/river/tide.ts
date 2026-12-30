import type { Clock } from '../../contracts';

/** The tide at London Bridge, near enough for a game and a radio station. Not for navigation. The game's year is 2027. */
const YEAR = 2027;
/** Days from new moon to new moon, and a new moon to count from. */
const MONTH = 29.530588853, NEW_MOON = Date.UTC(2000, 0, 6, 18, 14) / 86400000;
/** Hours between two high waters, from the moon being overhead to high water at the bridge, and from high water to low: the river comes in faster than it goes out. */
export const CYCLE = 12.4206, LAG = 1.7, EBB = 6.6;
type When = Pick<Clock, 'month' | 'day' | 'minutes'>;

function moon(c: When): { hour: number; age: number } {
  const day = Date.UTC(YEAR, c.month - 1, c.day), summer = day >= Date.UTC(YEAR, 2, 28) && day < Date.UTC(YEAR, 9, 31) ? 60 : 0, hour = (c.minutes - summer) / 60, days = day / 86400000 + hour / 24;
  return { hour, age: (((days - NEW_MOON) % MONTH) + MONTH) % MONTH };
}
/** Hours since the last high water, 0 to 12.4. */
export function hoursSinceHigh(c: When): number { const { hour, age } = moon(c), overhead = 12 + (age * 24) / MONTH; return (((hour - overhead - LAG) % CYCLE) + CYCLE) % CYCLE; }
/** 1 at spring tides, two days after new and full moon, 0 at neaps. */
export const springs = (c: When): number => 0.5 + 0.5 * Math.cos((4 * Math.PI * (moon(c).age - 2)) / MONTH);

/** Height of the water in metres above datum. Springs run from about +3.9 down to -2.5, neaps from +2.9 to -1.6. */
export function tideLevel(c: When): number {
  const h = hoursSinceHigh(c), s = springs(c), high = 2.9 + s, low = -1.6 - 0.9 * s, phase = h < EBB ? (h / EBB) * Math.PI : Math.PI + ((h - EBB) / (CYCLE - EBB)) * Math.PI;
  return (high + low) / 2 + ((high - low) / 2) * Math.cos(phase);
}
/** Metres per second in midstream, above 0 when it runs out. */
export function tideStream(c: When): number {
  const h = hoursSinceHigh(c), s = 0.7 + 0.5 * springs(c); return h < EBB ? 1.15 * s * Math.sin((h / EBB) * Math.PI) : -1.35 * s * Math.sin(((h - EBB) / (CYCLE - EBB)) * Math.PI);
}
