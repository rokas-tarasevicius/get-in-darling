import type { WeatherPreset } from '../contracts';
import type { Pence } from './state';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEATHER_WORDS: Record<WeatherPreset, string> = { clear: 'clear', cloudy: 'cloudy', drizzle: 'drizzle', rain: 'rain', storm: 'storm', fog: 'fog', snow: 'snow', heat: 'heatwave', windy: 'windy' };

const two = (n: number): string => (n < 10 ? '0' : '') + n;
/** "£14.60", "£80", "-£4.50". Whole pounds lose their noughts only when asked. */
export function money(p: Pence, o: { sign?: boolean; short?: boolean; bare?: boolean } = {}): string {
  const a = Math.abs(Math.round(p)), pounds = Math.floor(a / 100).toLocaleString('en-GB'), rest = a % 100;
  return `${p < 0 ? '-' : o.sign ? '+' : ''}${o.bare ? '' : '£'}${pounds}${o.short && !rest ? '' : '.' + two(rest)}`;
}
/** What the meter shows: no pound sign, no commas. */
export const digits = (p: Pence): string => `${Math.floor(Math.round(p) / 100)}.${two(Math.round(p) % 100)}`;
export const clockText = (minutes: number): string => { const m = ((Math.floor(minutes) % 1440) + 1440) % 1440; return `${two(Math.floor(m / 60))}:${two(m % 60)}`; };
/** "11:48", "1:02:09". */
export const runTime = (seconds: number): string => { const s = Math.max(0, Math.round(seconds)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`; };
export const minutesText = (m: number): string => { const n = Math.max(0, Math.round(m)); return n === 1 ? '1 min' : `${n} min`; };
/** Yards near, miles far: this is London. */
export const distanceText = (metres: number): string => { const y = metres * 1.0936; return y < 880 ? `${Math.max(10, Math.round(y / 10) * 10)} yds` : `${(metres / 1609.34).toFixed(1)} mi`; };
/** "Three hours later", as somebody would say it who has no watch on. */
export function laterText(minutes: number): string {
  const n = Math.max(0, Math.round(minutes)), hours = ['', 'An hour', 'Two hours', 'Three hours', 'Four hours', 'Five hours', 'Six hours', 'Seven hours', 'Eight hours', 'Nine hours', 'Ten hours', 'Eleven hours', 'Twelve hours'];
  const some = n < 8 ? 'A few minutes' : n < 13 ? 'Ten minutes' : n < 18 ? 'A quarter of an hour' : n < 25 ? 'Twenty minutes' : n < 38 ? 'Half an hour' : n < 53 ? 'Three quarters of an hour' : n < 75 ? hours[1] : n < 106 ? 'An hour and a half' : hours[Math.round(n / 60)] ?? 'Half a day'; return `${some} later`;
}
/** "2026-12-28" as somebody would say it: today, yesterday, 28 December, and the year only if it is another one. */
export function dayWords(date: string, now = new Date()): string {
  const [y, m, d] = date.split('-').map(Number); if (!y || !MONTHS[m - 1] || !d) return date;
  const ago = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(y, m - 1, d)) / 864e5);
  return ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : `${d} ${MONTHS[m - 1]}${y === now.getFullYear() ? '' : ` ${y}`}`;
}
export const ordinal = (n: number): string => { const t = n % 100, u = n % 10; return `${n}${t > 10 && t < 14 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th'}`; };
/** Old plates put the stops in: W.1, W.C.2, S.E.1. */
export const oldPostcode = (code: string): string => { const m = /^([A-Z]+)(\d.*)$/.exec(code.trim().toUpperCase()); return m ? `${m[1].split('').join('.')}.${m[2]}` : code.toUpperCase(); };
export const joinNames = (names: string[]): string => (names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
/** What the two buttons under a receipt say about the next booking. Some wait at a place with a name as long as a sentence, and there is only so much room. */
export const onTo = (b: { place: string; time: string; late?: boolean }): string => `On to ${b.place.length > 32 ? 'the next booking' : b.place.replace(/^The /, 'the ')}${b.late ? '' : `, ${b.time}`}`;
export const driveTo = (b: { place: string }): string => (b.place.length > 12 ? 'Drive there yourself' : `Drive to ${b.place} yourself`);
/** Straight quotes from the writers' files become proper ones on screen. */
export const curly = (s: string): string => s.replace(/(^|[\s([{—-])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s([{—“-])'(?=\d\d(?:s|\b)|[Tt]is|[Ee]re|[Aa]ve|[Ee]m\b|[Cc]ause|[Aa]ppen|[Oo]w\b)/g, '$1’').replace(/(^|[\s([{—“-])'/g, '$1‘').replace(/'/g, '’').replace(/\.\.\./g, '…').replace(/ - /g, ' – ').replace(/(\p{L})-(?=\p{L})/gu, '$1-\u2060');
