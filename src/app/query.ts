/** The address bar, read as wishes: `?at=soho&time=23:40&month=11&weather=rain&cam=chase&hud=0&q=high`. The same things can be done later through `window.__bl`. */
import type { Place, SimMap, WeatherPreset } from '../contracts';
import type { Quality } from '../view/contracts';
import type { CameraMode } from '../view/camera';

const WEATHER: readonly WeatherPreset[] = ['clear', 'cloudy', 'drizzle', 'rain', 'storm', 'fog', 'snow', 'heat', 'windy'], LEVELS: readonly Quality[] = ['low', 'medium', 'high', 'ultra'];
const CAMERAS: Record<string, CameraMode> = { chase: 'chase', bonnet: 'bonnet', seat: 'driver', driver: 'driver', cinematic: 'cinematic' }, MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export interface Wishes {
  /** Drive straight away instead of showing the front page. */ straight: boolean;
  at?: string; minutes?: number; month?: number; weather?: WeatherPreset; camera?: CameraMode; quality?: Quality; /** False hides the interface. */ hud: boolean;
  shift?: { month: number; half: 'day' | 'night' }; ride?: string; /** Let the bot drive. */ bot: boolean; temper?: 'calm' | 'brisk' | 'wild'; /** Street fares the bot takes before each story. */ hails?: number; seed?: number;
  /** Time only moves when a script says so. */ manual: boolean; /** Traffic and people, 1 is normal. */ crowd?: number; /** Without reading or writing the player's own saves. */ clean: boolean; /** For pictures of one spot: metres to the last house that is built. */ reach?: number;
}
export const minutesOf = (text: string | null | undefined): number | undefined => { const m = /^(\d{1,2}):(\d{2})$/.exec(text ?? ''); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : undefined; };
export const cameraOf = (text: string | null | undefined): CameraMode | undefined => CAMERAS[(text ?? '').toLowerCase()];
export const weatherOf = (text: string | null | undefined): WeatherPreset | undefined => WEATHER.find((w) => w === text);
export const shiftOf = (text: string | null | undefined): Wishes['shift'] => { const m = /^([a-z]{3})[a-z]*-(day|night)$/i.exec(text ?? ''), i = m ? MONTHS.indexOf(m[1].toLowerCase()) : -1; return m && i >= 0 ? { month: i + 1, half: m[2].toLowerCase() as 'day' | 'night' } : undefined; };
const number = (text: string | null, lo: number, hi: number): number | undefined => { const n = text === null || text === '' ? NaN : Number(text); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : undefined; };

export function readWishes(q: URLSearchParams): Wishes {
  const at = q.get('at') ?? undefined, shift = shiftOf(q.get('shift')), ride = q.get('ride') ?? undefined, bot = q.has('bot') && q.get('bot') !== '0', minutes = minutesOf(q.get('time')), month = number(q.get('month'), 1, 12), weather = weatherOf(q.get('weather')), temper = q.get('bot');
  return {
    straight: !!(at || shift || ride || bot || minutes !== undefined || month || weather), at, minutes, month: month && Math.round(month), weather, camera: cameraOf(q.get('cam')), quality: LEVELS.find((l) => l === q.get('q')), hud: q.get('hud') !== '0',
    shift, ride, bot, temper: temper === 'calm' || temper === 'brisk' || temper === 'wild' ? temper : undefined, hails: number(q.get('hails'), 0, 9), seed: number(q.get('seed'), 1, 2 ** 31 - 2), manual: q.get('clock') === 'manual', crowd: number(q.get('crowd'), 0, 2), clean: q.has('clean') || !!(at || shift || ride || bot), reach: number(q.get('reach'), 60, 2000),
  };
}

/** What people type for places whose real names they have forgotten. */
const ALSO: Record<string, string> = { soho: 'old-compton-street' };
/** A place by its id, or by whatever part of its name or neighbourhood somebody typed. `x,z` or `x,z,degrees` is a point on the map. */
export function findPlace(map: Pick<SimMap, 'places'>, text: string): Pick<Place, 'stop'>['stop'] | null {
  const [x, z, turn = 0] = text.split(',').map(Number); if (text.includes(',') && [x, z, turn].every(Number.isFinite)) return { x, y: 0, z, heading: (turn * Math.PI) / 180, edge: -1, t: 0 };
  const want = ALSO[text.toLowerCase().trim()] ?? text.toLowerCase().trim().replace(/[\s_]+/g, '-'), slug = (s: string): string => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-'), all = map.places;
  const found = all.find((p) => p.id === want) ?? all.find((p) => p.kind === 'street' && slug(p.area) === want) ?? all.find((p) => slug(p.area) === want) ?? all.find((p) => slug(p.name) === want) ?? all.find((p) => p.id.startsWith(want)) ?? all.find((p) => p.id.includes(want) || slug(p.name).includes(want) || slug(p.area).includes(want));
  return found?.stop ?? null;
}
