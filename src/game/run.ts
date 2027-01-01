/** Tonight's Run: one route a day, the same for everybody, from the date. No sat-nav. Beat what the sat-nav said. */
import type { Place, SimMap, WeatherPreset } from '../contracts';
import { createRng, hashString } from '../sim/rng';
import { DAY_NAMES, MONTH_NAMES } from './calendar';
import { satnavSeconds } from './satnav';
import { crow, inside, legTo } from './trip';
import { NAME } from '../contracts/name';

export interface TonightsRun { date: string; number: number; from: Place; to: Place; month: number; weekday: number; day: number; /** Minutes since midnight. */ start: number; weather: WeatherPreset; /** Seconds, as the sat-nav said. */ satnav: number; metres: number; /** By road, for a cab. */ cabMetres: number }
const FIRST = Date.UTC(2026, 11, 25), KINDS: readonly Place['kind'][] = ['landmark', 'station', 'theatre', 'museum', 'hospital', 'market', 'park', 'hotel', 'bridge', 'court'];

/** `date` is YYYY-MM-DD, wherever the player is. */
export function tonightsRun(map: SimMap, date: string): TonightsRun {
  const [y, m, d] = date.split('-').map(Number), when = new Date(Date.UTC(y, m - 1, d)), rng = createRng(hashString(`cab ${date}`));
  // Sorted by id, so the order the map lists its places in does not matter.
  const known = map.places.filter((p) => KINDS.includes(p.kind) && inside(map, p.stop.x, p.stop.z, 25)), pool = (known.length >= 6 ? known : map.places).slice().sort((a, b) => (a.id < b.id ? -1 : 1));
  const start = rng.pick([20 * 60 + 30, 21 * 60 + 15, 22 * 60, 23 * 60 + 40, 60]), weather = rng.pick<WeatherPreset>(['clear', 'clear', 'cloudy', 'drizzle', 'clear', 'rain', 'fog', 'windy']);
  const far = Math.max(...pool.map((p) => crow(p.stop, pool[0].stop))), lo = Math.min(900, far * 0.35), hi = Math.min(1700, far * 1.5); // a mile or so by road: five to eight minutes for the sat-nav
  let best: TonightsRun | null = null, off = Infinity;
  for (let tries = 0; tries < 60; tries++) {
    const from = rng.pick(pool), to = rng.pick(pool), d0 = crow(from.stop, to.stop); if (from === to) continue;
    const miss = d0 < lo ? lo - d0 : d0 > hi ? d0 - hi : 0; if (miss >= off) continue;
    const a = legTo(from, true).pos, b = legTo(to, true).pos, cab = map.graph.route(a, b, 'cab', { flat: true }), w = satnavSeconds(map, [a, b], { minutes: start, weekday: when.getUTCDay() }, weather); if (!cab || w.seconds === null) continue;
    best = { date, number: Math.max(1, Math.round((when.getTime() - FIRST) / 86400000) + 1), from, to, month: m, day: d, weekday: when.getUTCDay(), start, weather, satnav: Math.round(w.seconds), metres: Math.round(w.metres), cabMetres: Math.round(cab.length) }; off = miss;
    if (miss === 0) break;
  }
  if (!best) throw new Error('There is no route on this map for a daily run');
  return best;
}
export interface RunResult { seconds: number; metres: number; wrongTurns: number; savoys: number; knocks: number; cameras: number; tries: number; streak: number }
const time = (s: number): string => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** The text people paste to their friends. It never gives the route away. */
export function shareText(r: TonightsRun, x: RunResult, url = ''): string {
  const won = x.seconds <= r.satnav, bar = (s: number, full: string): string => full.repeat(Math.max(1, Math.round((Math.min(s, Math.max(x.seconds, r.satnav)) / Math.max(x.seconds, r.satnav)) * 10))), extras = [x.wrongTurns ? `${x.wrongTurns} wrong turn${x.wrongTurns > 1 ? 's' : ''}` : 'no wrong turns', x.savoys ? `${x.savoys} Savoy turn${x.savoys > 1 ? 's' : ''}` : '', x.knocks ? `${x.knocks} dent${x.knocks > 1 ? 's' : ''}` : 'not a scratch', x.cameras ? `${x.cameras} letter${x.cameras > 1 ? 's' : ''} from the police` : ''].filter(Boolean);
  return [`${NAME} · Tonight’s Run ${r.number}`, `${DAY_NAMES[r.weekday].slice(0, 3)} ${r.day} ${MONTH_NAMES[r.month - 1].slice(0, 3)}: ${r.from.name} to ${r.to.name}`, `🚕 ${bar(x.seconds, '🟧')} ${time(x.seconds)}`, `🛰️ ${bar(r.satnav, '⬜')} ${time(r.satnav)}`, won ? `Beat the sat-nav by ${time(r.satnav - x.seconds)}, ${extras.join(', ')}.` : `The sat-nav said ${time(x.seconds - r.satnav)} less, ${extras.join(', ')}.`, x.streak > 1 ? `${x.streak} nights running.` : '', url].filter(Boolean).join('\n');
}
