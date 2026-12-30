/**
 * The meter, by Transport for London's 2026 table: £4.40 to start, then 20p for so many metres or so many seconds, whichever comes first.
 * It counts the metres really driven and the seconds really spent, so two kilometres of the game's London cost what two kilometres of London cost.
 * Only the clock on the dashboard is in a hurry.
 * Money is in whole pence everywhere.
 */
import type { Clock } from '../contracts';

export type Tariff = 1 | 2 | 3;
export const MINIMUM = 440, UNIT = 20, FESTIVE = 400;
const RATE: Record<Tariff | 4, { metres: number; seconds: number }> = { 1: { metres: 77.9, seconds: 16.8 }, 2: { metres: 64.5, seconds: 13.9 }, 3: { metres: 60.9, seconds: 13.1 }, 4: { metres: 64.5, seconds: 13.9 } };
/** Beyond about six miles the day rate gives way to the long-distance one. */
const LONG = 9660;
/** 1 weekdays 05:00 to 20:00. 2 weekday evenings, and weekends from 05:00 to 22:00. 3 every night 22:00 to 05:00, and public holidays. */
export function tariffAt(c: Pick<Clock, 'month' | 'day' | 'weekday' | 'minutes'>): Tariff {
  const h = c.minutes / 60;
  if (h >= 22 || h < 5 || isHoliday(c)) return 3;
  return c.weekday === 0 || c.weekday === 6 || h >= 20 ? 2 : 1;
}
/** Bank holidays in the game's year, 2027, as month * 100 + day. */
const HOLIDAYS = new Set([101, 326, 329, 503, 531, 830, 1225, 1226, 1227, 1228]);
export const isHoliday = (c: Pick<Clock, 'month' | 'day'>): boolean => HOLIDAYS.has(c.month * 100 + c.day);
/** Christmas and New Year extra: from 20:00 on the eve. */
export const festive = (c: Pick<Clock, 'month' | 'day' | 'minutes'>): boolean => { const d = c.month * 100 + c.day, late = c.minutes >= 1200; return (d === 1224 && late) || d === 1225 || d === 1226 || (d === 1227 && c.minutes < 360) || (d === 1231 && late) || d === 101 || (d === 102 && c.minutes < 360); };

export interface MeterState { pence: number; extras: number; metres: number; seconds: number; tariff: Tariff; running: boolean; /** How far the next 20p has got, 0 to 1. The first two units are in the minimum fare. */ part: number; units: number }
export const newMeter = (c: Clock): MeterState => ({ pence: MINIMUM, extras: festive(c) ? FESTIVE : 0, metres: 0, seconds: 0, tariff: tariffAt(c), running: true, part: 0, units: 0 });
/** Moves the meter on by what was really driven, in real seconds. */
export function runMeter(m: MeterState, c: Clock, metres: number, seconds: number): void {
  if (!m.running) return;
  m.tariff = tariffAt(c); m.metres += metres; m.seconds += seconds;
  const r = RATE[m.metres > LONG && m.tariff === 1 ? 4 : m.tariff];
  // The faster of the two pulls the meter along: distance on an open road, time in a jam.
  m.part += Math.max(metres / r.metres, seconds / r.seconds);
  while (m.part >= 1) { m.part -= 1; m.units++; if (m.units >= 2) m.pence += UNIT; }
}
export const owed = (m: MeterState): number => m.pence + m.extras;
/** What a trip like this comes to when nobody dawdles: a third of the way at the lights, the rest at a trot. */
export function usualFare(c: Clock, metres: number, seconds: number): number { const r = RATE[tariffAt(c)]; return MINIMUM + UNIT * Math.max(0, Math.round(metres / r.metres + (seconds * 0.3) / r.seconds) - 1); }
export const pounds = (pence: number): string => `${pence < 0 ? '-' : ''}£${Math.floor(Math.abs(pence) / 100)}${Math.abs(pence) % 100 ? `.${String(Math.abs(pence) % 100).padStart(2, '0')}` : ''}`;
/** Always with pence, as on the meter. */
export const meterText = (pence: number): string => `£${(pence / 100).toFixed(2)}`;
