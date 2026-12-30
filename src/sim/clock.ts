import type { Clock } from '../contracts';

/** The game's year is 2027: 1 January is a Friday. */
const JAN_1 = 5;
export const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** 0 Sunday to 6 Saturday. */
export const weekdayOf = (month: number, day: number): number => { let n = day - 1; for (let m = 1; m < month; m++) n += MONTH_DAYS[m - 1]; return (JAN_1 + n) % 7; };

export const createClock = (c: Partial<Clock> = {}): Clock => { const k: Clock = { month: 1, day: 8, weekday: 5, minutes: 21 * 60, rate: 4 }; setClock(k, { month: k.month, ...c }); return k; };
/** Sets what is given and keeps the rest. The weekday follows the date unless it is given too. */
export const setClock = (k: Clock, c: Partial<Clock>): void => {
  for (const f of ['month', 'day', 'weekday', 'minutes', 'rate'] as const) { const v = c[f]; if (typeof v === 'number' && Number.isFinite(v)) k[f] = v; }
  k.month = ((Math.round(k.month) - 1) % 12 + 12) % 12 + 1; k.day = Math.max(1, Math.min(MONTH_DAYS[k.month - 1], Math.round(k.day))); k.minutes = ((k.minutes % 1440) + 1440) % 1440;
  if (c.folded !== undefined || c.month !== undefined || c.day !== undefined) k.folded = !!c.folded;
  if (Number.isFinite(c.weekday)) k.weekday = ((Math.round(k.weekday) % 7) + 7) % 7; else if (Number.isFinite(c.month) || Number.isFinite(c.day)) k.weekday = weekdayOf(k.month, k.day);
};
const spring = (k: Clock): boolean => k.month === 3 && k.day === 28;
const autumn = (k: Clock): boolean => k.month === 10 && k.day === 31;
/** Minutes on GMT. Rules about durations stay on this clock while the dashboard shows London time. */
const summer = (k: Clock): boolean => (k.month > 3 && k.month < 10)
  || (k.month === 3 && (k.day > 28 || (spring(k) && k.minutes >= 120)))
  || (k.month === 10 && (!autumn(k) || (!k.folded && k.minutes < 120)));
export const elapsedMinute = (k: Clock): number => k.minutes - (summer(k) ? 60 : 0);
export const stepClock = (k: Clock, dt: number): void => {
  let advance = (k.rate * dt) / 60;
  while (advance > 0) {
    const before = k.minutes;
    k.minutes += advance;
    if (spring(k) && before < 60 && k.minutes >= 60) k.minutes += 60;
    if (autumn(k) && !k.folded && before < 120 && k.minutes >= 120) { k.minutes -= 60; k.folded = true; }
    if (k.minutes < 1440) break;
    advance = k.minutes - 1440; k.minutes = 0; k.folded = false;
    k.weekday = (k.weekday + 1) % 7;
    if (++k.day > MONTH_DAYS[k.month - 1]) { k.day = 1; k.month = (k.month % 12) + 1; }
  }
};
/** How high the sun is over London, -1 to 1: 0 is the horizon. Good enough for drying roads and warm afternoons. */
export const sunHeight = (k: Clock): number => {
  let n = k.day; for (let m = 1; m < k.month; m++) n += MONTH_DAYS[m - 1];
  const hour = (elapsedMinute(k) / 1440) * 2 * Math.PI - Math.PI, tilt = -0.409 * Math.cos((2 * Math.PI * (n + 10)) / 365), lat = 0.899;
  return Math.sin(lat) * Math.sin(tilt) + Math.cos(lat) * Math.cos(tilt) * Math.cos(hour);
};
