import cues from '../../../content/setpieces.json';
import type { Clock, PlaceKind, RoadEdge, SimMap, VehicleKind, WeatherState } from '../../contracts';
import { MONTH_DAYS } from '../clock';
import { clamp, lerp, smooth } from './geom';
import { hash01 } from './rng';

// How busy London is, and with whom. The shapes and the mix follow published counts, scaled down to the game: Westminster roads hour by
// hour (DfT, 2023 to 2025), the City's 24-hour survey by kind of vehicle (2017), and the DfT yearly flows for each part of town (2025).

/** What a part of town is for, which decides who is about and when. */
export type Area = 'west-end' | 'city' | 'westminster' | 'smart' | 'homes' | 'south-bank' | 'terminus' | 'east'
  /** Finer parts, for postcodes with their last letter. `shops` is Oxford Street and Regent Street, `theatreland` Covent Garden and Leicester Square, `legal` Holborn and the Inns. */
  | 'soho' | 'theatreland' | 'shops' | 'mayfair' | 'marylebone' | 'fitzrovia' | 'bloomsbury' | 'legal';

/** Postcode districts by area. A lettered district that is not here counts as the one without the letter; anywhere else is `homes`. */
const DISTRICTS: Record<Area, string> = {
  'west-end': 'W1 WC2', soho: 'W1D W1F', theatreland: 'WC2B WC2E WC2H WC2N WC2R', shops: 'W1A W1B W1C', mayfair: 'W1J W1K W1S SW1Y', marylebone: 'W1G W1H W1U', fitzrovia: 'W1T W1W',
  bloomsbury: 'WC1 EC1R', legal: 'WC1R WC1V WC2A EC1N EC4Y', city: 'EC1 EC2 EC3 EC4', east: 'E1 E2 N1 EC1M EC1V EC2A', terminus: 'NW1 N1C W2 SW1E',
  westminster: 'SW1 SW1A SW1H SW1P', smart: 'SW1W SW1X SW3 SW7 W8 W11', 'south-bank': 'SE1', homes: 'SW1V E1W',
};
export const AREAS = Object.keys(DISTRICTS) as Area[];
const AREA_OF = new Map(AREAS.flatMap((a) => DISTRICTS[a].split(' ').map((d): [string, Area] => [d, a])));
/** Takes a district with or without its last letter, or a whole postcode. */
export const areaOf = (postcode: string): Area => {
  const p = postcode.toUpperCase().replace(/\s/g, '').replace(/\d[A-Z]{2}$/, '');
  return AREA_OF.get(p) ?? AREA_OF.get(p.replace(/[A-Z]$/, '')) ?? 'homes';
};

/** What the neighbourhoods named on the map are like. */
const NEIGHBOURHOODS: Partial<Record<Area, string[]>> = {
  soho: ['Soho', 'St Giles'], theatreland: ['Covent Garden', 'Charing Cross', 'Trafalgar Square', 'Strand'], shops: ['Marble Arch', 'Piccadilly', 'Knightsbridge'], mayfair: ['Mayfair', "St James's", 'Hyde Park Corner'],
  marylebone: ['Marylebone', 'Edgware Road'], fitzrovia: ['Fitzrovia'], bloomsbury: ['Bloomsbury', 'Clerkenwell'], legal: ['Holborn', 'Temple', 'Fleet Street'], city: ['City', 'Barbican', 'Tower Hill', 'Blackfriars'],
  east: ['Shoreditch', 'Spitalfields', 'Farringdon', 'Smithfield', 'Islington'], terminus: ["King's Cross", 'Euston', 'Paddington', 'Victoria'], westminster: ['Westminster', 'Whitehall', 'Embankment'],
  smart: ['Belgravia', 'Chelsea', 'Kensington', 'South Kensington', 'Notting Hill', 'Bayswater'], 'south-bank': ['South Bank', 'Bankside', 'Southwark', 'Waterloo', 'Bermondsey', 'Elephant & Castle'], homes: ['Pimlico', 'Kennington', 'Lambeth', 'Vauxhall', 'Battersea', "Earl's Court", "Regent's Park"],
};
/** The districts each of them can be in, so that nothing spills over the river or into the wrong side of town. */
const WITHIN: Partial<Record<Area, RegExp>> = {
  soho: /^(W1|WC2)$/, theatreland: /^(WC2|W1|SW1)$/, shops: /^(W1|SW[137])$/, mayfair: /^(W1|SW1)$/, marylebone: /^(W1|NW1)$/, fitzrovia: /^W1$/, bloomsbury: /^(WC[12]|EC1)$/, legal: /^(WC[12]|EC[14])$/, city: /^(EC\d|E1)$/,
  east: /^(EC[12]|E[12]|N1)$/, terminus: /^(NW1|N1|WC1|W2|SW1)$/, westminster: /^SW1$/, smart: /^(SW[13567]|SW10|W2|W8|W11)$/, 'south-bank': /^SE(1|11|17)$/, homes: /^(S[EW]\d+|NW\d|W\d+)$/,
};
const AREA_BY_NAME = new Map(AREAS.flatMap((a) => (NEIGHBOURHOODS[a] ?? []).map((n): [string, Area] => [n, a])));
const HIGH_STREETS = new Set(['Oxford Street', 'Regent Street', 'New Bond Street', 'Old Bond Street', 'Carnaby Street', 'Brompton Road', 'Kensington High Street', "King's Road"]);
/** A place says nothing about a street further off than this. */ const NEARBY = 650;
/**
 * What sort of street each road on a map is. Its postcodes stop at W1, which is Soho, Mayfair and Oxford Street in one, so a road
 * takes after the nearest place whose neighbourhood we know. A postcode with its last letter knows better.
 */
export const areasOf = (map: SimMap): ((e: RoadEdge) => Area) => {
  const known = new Map<number, Area>(), marks = map.places.flatMap((p) => { const a = AREA_BY_NAME.get(p.area); return a ? [{ x: p.x, z: p.z, a }] : []; });
  return (e) => {
    const was = known.get(e.id); if (was) return was; let area = areaOf(e.postcode);
    if (HIGH_STREETS.has(map.graph.names[e.name])) area = 'shops';
    else if (!/[A-Z]$/.test(e.postcode)) { const at = e.line ?? e.pts, m = Math.floor(at.length / 6) * 3; let near = NEARBY; for (const p of marks) { const d = Math.hypot(p.x - at[m], p.z - at[m + 2]); if (d < near && WITHIN[p.a]?.test(e.postcode)) { near = d; area = p.a; } } }
    known.set(e.id, area); return area;
  };
};

export interface RoadDemand { /** Vehicles in the live area around the cab at density 1, up to about 120. */ count: number; /** Relative number of each kind on the road. */ mix: Record<VehicleKind, number>; /** 0 to 1: how much of it is stop-start commuting rather than free running. */ rush: number }
export interface FootDemand {
  /** People per 100 m of ordinary busy pavement, one side, at density 1. */ walkers: number;
  /** Shares from 0 to 1. */ umbrellas: number; drunk: number; pairs: number; hurry: number; phones: number;
  /** Share of those with company who have a child with them. */ families: number;
  /** New street hailers a minute within sight of the cab. */ hailers: number;
}
/** Hour of day as a smooth curve through 24 points, wrapping at midnight. */
export const curve = (points: readonly number[], minutes: number): number => { const h = (minutes / 60 + 24) % 24, i = Math.floor(h), f = h - i; return points[i % 24] * (1 - f) + points[(i + 1) % 24] * f; };

// ---- Days and nights ----

/** A day as Londoners count it: it starts at five in the morning and `hour` runs on past 24, so half past one on Saturday morning is Friday at 25.5. */
export interface LondonDay { month: number; day: number; weekday: number; hour: number }
const today = (c: Clock): LondonDay => ({ month: c.month, day: c.day, weekday: c.weekday, hour: c.minutes / 60 });
const yesterday = (c: Clock): LondonDay => { const same = c.day > 1, last = (c.month + 10) % 12; return { month: same ? c.month : last + 1, day: same ? c.day - 1 : MONTH_DAYS[last], weekday: (c.weekday + 6) % 7, hour: c.minutes / 60 + 24 }; };
/** The night it belongs to: until five in the morning it is still yesterday. */
export const nightOf = (c: Clock): LondonDay => (c.minutes < 300 ? yesterday(c) : today(c));
/** Works something out for the day it is, sliding from the old day into the new one between half past four and half past five, when nobody is looking. */
const settle = (c: Clock, f: (d: LondonDay) => number[]): number[] => {
  const h = c.minutes / 60; if (h >= 5.5) return f(today(c));
  const old = f(yesterday(c)); if (h <= 4.5) return old;
  const now = f(today(c)); return old.map((v, i) => lerp(v, now[i], h - 4.5));
};

/** Bank holidays in the game's 2027, as month * 100 + day. */
const HOLIDAYS = new Set([101, 326, 329, 503, 531, 830, 1225, 1226, 1227, 1228]);
/** 0 is a working day, 1 a Saturday, 2 a Sunday or bank holiday. */
type Sort = 0 | 1 | 2;
const sortOf = (month: number, day: number, weekday: number): Sort => (weekday === 0 || HOLIDAYS.has(month * 100 + day) ? 2 : weekday === 6 ? 1 : 0);
const sort = (d: LondonDay): Sort => sortOf(d.month, d.day, d.weekday);
const tomorrow = (d: LondonDay): Sort => { const roll = d.day >= MONTH_DAYS[d.month - 1]; return sortOf(roll ? (d.month % 12) + 1 : d.month, roll ? 1 : d.day + 1, (d.weekday + 1) % 7); };
/** How big a night out it is, 0 to 1. The night before a day off is a big one, whichever day that is. */
const nightOut = (d: LondonDay): number => (tomorrow(d) ? 1 : [0.24, 0.2, 0.28, 0.42, 0.7, 1, 1][d.weekday]);
/** Share of people at their desks. Tuesday to Thursday are full, Monday and Friday no longer are, and the week after Christmas hardly counts. */
const desk = (d: LondonDay): number => (sort(d) === 2 ? 0.04 : [0, 0.84, 1, 1, 0.98, 0.74, 0.07][d.weekday] * (d.month === 12 && d.day > 23 ? 0.4 : 1));

/** 0 to 1 and back: builds up for `lead` hours before `from`, then dies away after `to`. */
const during = (h: number, from: number, to: number, lead = 1.5, out = lead): number => smooth(from - lead, from, h) * (1 - smooth(to, to + out, h));
/** A crowd that gathers, peaks and goes. */
const burst = (h: number, from: number, peak: number, to: number): number => smooth(from, peak, h) * (1 - smooth(peak, to, h));

/** First and last day of something in the street programme. One that ends in the small hours ended the day before. */
const dated = (id: string): { month: number; first: number; last: number } => { const c = cues.find((q) => q.id === id), [a, b] = [c?.start ?? '01-01 00:00', c?.end ?? '01-01 00:00'].map((s) => s.split(/[- :]/).map(Number)); return { month: a[0], first: a[1], last: b[2] < 6 ? b[1] - 1 : b[1] }; };
/** Days that break the rules, on the game's 2027 calendar. At the height of it: times the traffic, the people on foot and the people wanting a cab, and how many more stand about at landmarks, bridges and parks. Streets that are shut are in `content/setpieces.json`. */
interface Special { month: number; first: number; last: number; from: number; to: number; where?: readonly Area[]; road: number; foot: number; rides: number; crowd?: number; /** Hours it takes to clear up afterwards, if not the usual one and a half. */ out?: number }
const SPECIALS: readonly Special[] = [
  /* Marathon weekend */ { ...dated('marathon'), from: 9, to: 16, where: ['westminster', 'city', 'south-bank', 'east'], road: 0.6, foot: 2, rides: 1.2, crowd: 20 },
  /* Chelsea Flower Show */ { ...dated('chelsea'), from: 9, to: 19, where: ['smart'], road: 1.12, foot: 1.6, rides: 1.6 },
  /* Pride */ { ...dated('pride'), from: 11, to: 26, where: ['west-end', 'soho', 'theatreland', 'shops', 'mayfair', 'westminster'], road: 0.65, foot: 1.8, rides: 1.4, crowd: 15 },
  /* Carnival, from this side of it */ { ...dated('chepstow'), from: 11, to: 21, where: ['terminus', 'smart', 'homes'], road: 1.15, foot: 1.6, rides: 1.5 },
  /* Halloween parties */ { month: 10, first: 29, last: 31, from: 19, to: 27, where: ['west-end', 'soho', 'theatreland', 'east'], road: 1, foot: 1.15, rides: 1.15 },
  /* Bonfire Night */ { month: 11, first: 5, last: 6, from: 18.5, to: 21.5, road: 1.05, foot: 1.15, rides: 1.15, crowd: 14 },
  /* Christmas Day, nothing open */ { month: 12, first: 25, last: 25, from: 5, to: 30, road: 0.35, foot: 0.2, rides: 0.4 },
  /* New Year's Eve by the river, roads shut for the fireworks. They have gone by the time the barriers do. */ { month: 12, first: 31, last: 31, from: 20, to: 24.9, out: 0.8, where: ['westminster', 'south-bank'], road: 0.55, foot: 12, rides: 1.6, crowd: 30 },
  /* New Year's Eve everywhere */ { month: 12, first: 31, last: 31, from: 20, to: 25.1, out: 0.8, road: 1, foot: 1.35, rides: 1.5, crowd: 16 },
];
const special = (d: LondonDay, area: Area): { road: number; foot: number; rides: number; crowd: number } => {
  const f = { road: 1, foot: 1, rides: 1, crowd: 0 };
  for (const s of SPECIALS) if (s.month === d.month && d.day >= s.first && d.day <= s.last && (!s.where || s.where.includes(area))) { const k = during(d.hour, s.from, s.to, 1.5, s.out); f.road *= lerp(1, s.road, k); f.foot *= lerp(1, s.foot, k); f.rides *= lerp(1, s.rides, k); f.crowd += k * (s.crowd ?? 0); }
  return f;
};
/** The tube strike, 0 to 1: the day the street programme says. */
const WALKOUT = dated('strike'), strike = (d: LondonDay): number => (d.month === WALKOUT.month && d.day >= WALKOUT.first && d.day <= WALKOUT.last ? during(d.hour, 7, 23, 1.5) : 0);

/** Kick-offs by weekday, Sunday first, and how many of those days have one: midweek at eight, Saturday at teatime, Sunday in the afternoon. */
const KICK_OFFS: readonly (readonly [hour: number, chance: number])[] = [[16.5, 0.85], [20, 0.35], [20, 0.6], [20, 0.6], [20, 0.3], [20, 0.4], [17.5, 0.9]];
/** Is there a match on, when does it start, and does London like the result? From August to the end of May. */
export const fixture = (d: { month: number; day: number; weekday: number }): { at: number; won: boolean } | null => {
  const n = d.month * 40 + d.day, season = d.month < 6 || d.month > 8 || (d.month === 8 && d.day > 13), [at, chance] = KICK_OFFS[d.weekday]; return season && n !== 505 && hash01(n, 40) < chance ? { at, won: hash01(n, 41) < 0.55 } : null;
};
/** What a match does to the streets, 0 to 1: people on their way to it, smokers on the pavement at half time, everybody out at once when it is over, and the way home. */
interface Match { going: number; half: number; over: number; home: number }
const QUIET: Match = { going: 0, half: 0, over: 0, home: 0 };
const match = (d: LondonDay): Match => { const f = fixture(d), h = d.hour; return f ? { going: burst(h, f.at - 1.8, f.at - 0.6, f.at), half: burst(h, f.at + 0.66, f.at + 0.86, f.at + 1.1), over: burst(h, f.at + 1.7, f.at + 2, f.at + 2.8), home: burst(h, f.at + 1.9, f.at + 2.4, f.at + 3.5) } : QUIET; };
/** How loudly the pubs are celebrating, 0 to 1. */
export const cheering = (c: Clock): number => { const d = nightOf(c); return fixture(d)?.won ? match(d).over : 0; };
/** Where people change trains for the grounds: King's Cross, Baker Street, Victoria, Waterloo and London Bridge. */
const GROUNDS = new Set<Area>(['terminus', 'marylebone', 'smart', 'south-bank']);

/** What the weather does to plans. All 0 to 1 and all smooth, so nothing jumps when the sky changes. */
interface Feel { rain: number; snow: number; cold: number; warm: number; gale: number }
const feelOf = (w: WeatherState): Feel => { const rain = clamp(w.rain, 0, 1); return { rain, snow: clamp(Math.max(w.snowCover, 0.4 * w.snow), 0, 1), cold: 1 - smooth(-2, 9, w.temperature), warm: smooth(13, 25, w.temperature) * (1 - rain), gale: smooth(8, 17, w.wind) }; };

type Twelve = readonly [number, number, number, number, number, number, number, number, number, number, number, number];
/** Hourly counts from the hour that starts at 05:00 to the one that starts at 04:00 the next morning, in percent of the busiest hour of a working day. */
type Hours = readonly [...Twelve, ...Twelve];
/** Reads the row for a working day, a Saturday or a Sunday; a missing row is the same as the one before it. As in a real count, each number is reached half way through its hour. */
const read = (rows: readonly Hours[], d: LondonDay): number => curve(rows[Math.min(sort(d), rows.length - 1)], (clamp(d.hour, 5.5, 28.5) - 5.5) * 60) / 100;

/** January to December against an ordinary month. January is flat, August is half empty, December is shopping and parties. */
const YEAR: Record<'road' | 'bikes' | 'desks' | 'shops' | 'out' | 'sights' | 'rides', Twelve> = {
  road:   [0.88, 0.93, 0.97, 0.96, 1,    1.02, 1,    0.86, 1,    1.03, 1.05, 1.09],
  bikes:  [0.7,  0.75, 0.84, 0.92, 1.05, 1.13, 1.14, 0.98, 1.1,  1,    0.84, 0.66],
  desks:  [0.97, 1,    1,    0.95, 0.98, 1,    0.96, 0.8,  1.02, 1.03, 1.03, 0.9 ],
  shops:  [0.84, 0.82, 0.9,  0.95, 0.98, 1.02, 1.03, 0.96, 0.95, 1.02, 1.22, 1.65],
  out:    [0.7,  0.84, 0.92, 0.96, 1.02, 1.1,  1.08, 0.9,  1,    1.02, 1.06, 1.36],
  sights: [0.5,  0.6,  0.75, 0.96, 1.05, 1.2,  1.35, 1.25, 1.05, 0.9,  0.72, 0.95],
  rides:  [0.5,  0.75, 0.88, 0.92, 1,    1.06, 1,    0.76, 1,    1.04, 1.15, 1.45],
};

// ---- On the road ----

//   5   6   7   8   9  10  11  12  13  14  15  16  17  18  19  20  21  22  23   0   1   2   3   4
/** Private cars and minicabs. The congestion charge keeps the private ones away until six in the evening. */
const CARS: Hours[] = [
  [ 36, 66, 70, 70, 67, 67, 67, 69, 70, 72, 75, 81, 90,100, 99, 88, 78, 72, 64, 48, 32, 21, 15, 17],
  [ 17, 20, 27, 36, 48, 61, 73, 83, 89, 92, 94, 96, 98,100, 97, 89, 82, 78, 72, 58, 42, 30, 22, 17],
  [ 14, 15, 18, 25, 36, 51, 66, 78, 86, 90, 92, 92, 90, 86, 78, 68, 58, 48, 38, 26, 17, 12, 11, 15]];
const CABS: Hours[] = [
  [ 10, 26, 45, 63, 76, 77, 80, 84, 87, 92, 92, 92, 95, 95,100, 94, 88, 70, 50, 32, 18, 11,  8,  7],
  [  8, 11, 18, 29, 42, 55, 64, 71, 75, 79, 83, 86, 90, 95, 97, 90, 82, 72, 58, 42, 28, 18, 11,  7],
  [  6,  8, 13, 21, 33, 45, 55, 62, 66, 68, 70, 71, 71, 69, 63, 55, 46, 37, 27, 17, 10,  7,  5,  6]];
/** Cabs and minicabs working the night out, on top of the usual. */
const RIDE_HOME: Hours[] = [
  [  3,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  5, 15, 30, 42, 56, 80,100,100, 82, 54, 30,  9]];
const VANS: Hours[] = [
  [ 54, 90,100, 94, 95, 94, 90, 82, 74, 70, 66, 58, 42, 29, 24, 20, 18, 16, 15, 14, 12, 14, 20, 28],
  [ 32, 46, 56, 60, 60, 58, 54, 49, 45, 41, 37, 33, 28, 23, 19, 17, 15, 14, 13, 11,  9,  8, 10, 15],
  [ 16, 21, 26, 31, 35, 38, 38, 37, 36, 34, 32, 29, 26, 22, 18, 16, 14, 12, 11,  9,  8, 10, 15, 25]];
/** Kept out at night and at weekends by the London lorry ban. */
const LORRIES: Hours[] = [
  [ 56, 80,100, 92, 92, 88, 78, 70, 60, 54, 45, 27, 19, 13, 10,  8,  7,  6,  6,  5,  5,  7, 12, 28],
  [ 28, 38, 40, 38, 36, 32, 27, 20, 13,  9,  7,  5,  4,  4,  3,  3,  3,  3,  3,  3,  3,  3,  4,  5],
  [  4,  5,  6,  6,  6,  6,  6,  6,  6,  6,  6,  5,  5,  5,  5,  5,  5,  5,  5,  4,  4,  6, 12, 28]];
const BIN_LORRIES: Hours[] = [
  [100, 95, 60, 25, 12,  8,  6,  6,  6,  6,  6,  6,  8, 12, 25, 50, 75,100, 95, 65, 35, 25, 35, 70]];
/** Night buses take over after midnight. */
const BUSES: Hours[] = [
  [ 50, 74, 92, 96,100, 98, 95, 95, 95, 95, 96, 98,100, 98, 90, 78, 68, 63, 58, 46, 32, 28, 28, 34],
  [ 44, 58, 72, 80, 86, 88, 88, 88, 88, 88, 88, 88, 88, 86, 80, 72, 65, 62, 58, 50, 40, 36, 35, 36],
  [ 38, 46, 56, 64, 70, 72, 74, 74, 74, 74, 74, 74, 72, 70, 66, 60, 55, 52, 48, 40, 31, 28, 28, 34]];
const CYCLES: Hours[] = [
  [  5, 21, 56,100, 60, 28, 24, 27, 28, 27, 30, 46, 90, 98, 52, 29, 18, 12,  7,  3,  2,  1,  1,  2],
  [  3,  6, 11, 18, 26, 33, 37, 39, 40, 41, 40, 37, 32, 26, 20, 15, 11,  8,  6,  4,  3,  2,  1,  1],
  [  4,  9, 17, 24, 30, 35, 38, 40, 41, 41, 39, 35, 28, 21, 15, 11,  8,  5,  4,  2,  1,  1,  1,  2]];
/** Hire bikes: to work, back again, out for the evening, and home from that when the tube has stopped. Dinner goes by e-bike too. */
const EBIKES: Hours[] = [
  [  4, 12, 36, 74, 52, 30, 32, 44, 44, 36, 37, 50, 82,100, 98, 92, 78, 62, 50, 40, 30, 19, 10,  5],
  [  4,  5,  9, 16, 26, 36, 46, 56, 58, 56, 56, 60, 72, 88, 94, 90, 78, 66, 58, 52, 42, 28, 14,  6],
  [  4,  5,  8, 14, 24, 35, 45, 54, 56, 55, 54, 57, 70, 88, 94, 84, 64, 46, 32, 22, 13,  8,  5,  4]];
/** Scooters to work, couriers by day, and everybody's dinner from half past six. */
const MOPEDS: Hours[] = [
  [  9, 24, 58, 68, 52, 40, 46, 64, 63, 50, 50, 64, 84, 96,100, 98, 84, 62, 42, 28, 18, 10,  5,  4],
  [  4,  6, 10, 17, 27, 36, 50, 67, 68, 55, 52, 60, 78, 96,100,100, 88, 70, 52, 38, 26, 14,  7,  4],
  [  3,  5,  8, 14, 24, 34, 48, 66, 67, 55, 53, 62, 82,100,100, 96, 78, 54, 34, 20, 11,  6,  4,  4]];

/** Vehicles round the cab from each kind of traffic in its own busiest hour, then how late the area stays up and how much of its working-week self is left at the weekend, both 0 to 1. */
const ROADS: Record<Area, readonly number[]> = {
  //             cars cabs vans lorry  bus cycle ebike moped  late weekend
  'west-end':    [ 28,  25,  20,  4,   7.5,  18,    8,    9, 0.75, 0.9 ],
  soho:          [ 18,  19,  14,  2.4, 8,    19,    9,    9, 1,    1   ],
  theatreland:   [ 22,  25,  16,  2.6, 8,    19,    9,    9, 0.9,  1   ],
  shops:         [ 20,  28,  14,  2.4, 12,   17,    8,    8, 0.6,  1   ],
  mayfair:       [ 36,  30,  21,  2.8, 7.5,  9,     5,    8, 0.55, 0.65],
  marylebone:    [ 40,  22,  23,  4.2, 5,    7,     4,    9, 0.3,  0.75],
  fitzrovia:     [ 25,  16,  18,  3.2, 4,    15,    7,    8, 0.4,  0.5 ],
  bloomsbury:    [ 20,  13,  16,  2.2, 4,    24,    9,    6, 0.25, 0.55],
  legal:         [ 19,  15,  16,  3,   5,    20,    8,    7, 0.15, 0.16],
  city:          [ 23,  17,  21,  4.6, 5.5,  43,    15,   9, 0.35, 0.14],
  westminster:   [ 29,  20,  19,  3.6, 6.5,  26,    10,   8, 0.25, 0.6 ],
  smart:         [ 46,  21,  20,  2.8, 6,    9,     5,    8, 0.4,  1   ],
  'south-bank':  [ 31,  15,  22,  4.2, 7.5,  28,    10,   9, 0.35, 0.85],
  terminus:      [ 48,  25,  27,  4.6, 7.5,  12,    7,   10, 0.4,  0.8 ],
  homes:         [ 26,  5,   14,  2,   2.4,  11,    5,    6, 0.15, 1   ],
  east:          [ 34,  13,  23,  3.6, 5,    20,    10,  11, 0.85, 0.85],
};
const LATE_AT = 8, WEEKEND_AT = 9;

const KINDS: readonly VehicleKind[] = ['car', 'suv', 'van', 'luton', 'lorry', 'bus', 'cab', 'cycle', 'ebike', 'moped', 'police', 'ambulance', 'fire', 'bin-lorry'];
/** Vehicles of each kind round the cab, in the order of `KINDS`. */
const onTheRoad = (d: LondonDay, w: Feel, area: Area): number[] => {
  const [cars, cabs, vans, lorries, buses, cycles, ebikes, mopeds, late, weekend] = ROADS[area], m = d.month - 1, off = sort(d) > 0, walkout = strike(d);
  // Through traffic keeps a dead office district busier than its pavements, and Monday's deliveries start on Sunday night.
  const day = off ? lerp(Math.sqrt(weekend), 1, tomorrow(d) ? 0 : smooth(25, 28.5, d.hour)) : [1, 0.95, 1, 1.01, 1.03, 1, 1][d.weekday];
  const all = YEAR.road[m] * day * special(d, area).road, home = late * nightOut(d) * read(RIDE_HOME, d);
  // Rain brings out anything with a roof and sends cyclists home. Snow empties the roads, cabs last.
  const car = cars * all * (read(CARS, d) + 0.65 * home) * (1 + 0.1 * w.rain) * (1 - 0.62 * w.snow) * (1 + 0.15 * walkout), cab = cabs * all * (read(CABS, d) + 1.4 * home) * (1 + 0.18 * w.rain) * (1 - 0.35 * w.snow) * (1 + 0.15 * walkout);
  const van = vans * all * read(VANS, d) * (1 - 0.55 * w.snow), lorry = lorries * all * read(LORRIES, d) * (1 - 0.7 * w.snow), bus = buses * all * read(BUSES, d) * (1 - 0.5 * w.snow), bins = 1.2 * read(BIN_LORRIES, d) * (1 - 0.8 * w.snow);
  const pedal = all * YEAR.bikes[m] * lerp(0.5, 1, off ? weekend : desk(d)) * (1 + 0.6 * walkout) * (1 - 0.92 * w.snow) * (1 - 0.3 * w.gale) * (1 - 0.2 * w.cold) * (1 + 0.1 * w.warm);
  const suvs = area === 'smart' || area === 'mayfair' ? 0.45 : 0.28;
  return [
    car * (1 - suvs), car * suvs, van * 0.84, van * 0.16, lorry, bus, cab,
    cycles * pedal * read(CYCLES, d) * (1 - 0.62 * w.rain), ebikes * pedal * read(EBIKES, d) * (1 - 0.45 * w.rain), mopeds * all * read(MOPEDS, d) * (1 - 0.15 * w.rain) * (1 - 0.88 * w.snow),
    0.35 + home, 0.22 + 0.3 * home, 0.06, bins,
  ];
};
const total = (n: readonly number[]): number => n.reduce((a, v) => a + v, 0);
/** Streets and pavements fill up: past `easy` it gets harder to fit more in, and `easy + spare` is all there is. */
const fit = (n: number, easy: number, spare: number): number => (n <= easy ? n : easy + spare * (1 - Math.exp((easy - n) / spare)));
/** What each area holds at half past six on a dry Wednesday in May, which is as full as it normally gets. */
const FULL = Object.fromEntries(AREAS.map((a) => [a, total(onTheRoad({ month: 5, day: 12, weekday: 3, hour: 18.5 }, { rain: 0, snow: 0, cold: 0, warm: 0, gale: 0 }, a))])) as Record<Area, number>;

export const roadDemand = (clock: Clock, weather: WeatherState, area: Area): RoadDemand => {
  const w = feelOf(weather), n = settle(clock, (d) => onTheRoad(d, w, area)), sum = total(n);
  return { count: fit(sum, 100, 25), mix: Object.fromEntries(KINDS.map((k, i) => [k, n[i]])) as Record<VehicleKind, number>, rush: smooth(0.42, 1.02, sum / FULL[area]) };
};

// ---- On foot ----

//   5   6   7   8   9  10  11  12  13  14  15  16  17  18  19  20  21  22  23   0   1   2   3   4
const TO_WORK: Hours[] = [
  [  3, 12, 41,100, 62, 20, 12, 12, 12, 14, 19, 38, 95, 72, 32, 15,  9,  8,  5,  1,  1,  0,  0,  1]];
const LUNCH: Hours[] = [
  [  0,  0,  0,  2,  6, 14, 30, 96,100, 44, 22, 10,  2,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0]];
/** Big shops may only open for six hours on a Sunday, so they start at noon. */
const SHOPPING: Hours[] = [
  [  0,  0,  1,  5, 18, 45, 65, 84, 86, 78, 76, 80, 92,100, 78, 46, 20,  8,  3,  1,  0,  0,  0,  0],
  [  0,  0,  1,  5, 22, 62,104,136,156,168,170,164,146,118, 84, 48, 22,  9,  3,  1,  0,  0,  0,  0],
  [  0,  0,  0,  2,  8, 26, 64,112,136,146,146,132,100, 58, 30, 16,  8,  4,  1,  0,  0,  0,  0,  0]];
/** Food and drink. */
const EVENING: Hours[] = [
  [  0,  0,  0,  0,  2,  5, 10, 26, 28, 18, 14, 22, 46, 72, 94,100, 98, 88, 62, 32, 12,  4,  1,  0],
  [  0,  0,  0,  1,  4, 12, 24, 40, 46, 42, 38, 42, 56, 78, 97,100, 98, 90, 68, 36, 14,  4,  1,  0],
  [  0,  0,  0,  0,  3, 10, 24, 50, 60, 58, 52, 50, 56, 66, 70, 64, 50, 34, 17,  7,  2,  1,  0,  0]];
/** Clubs, and bars that stay open. */
const LATE: Hours[] = [
  [  8,  1,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  6, 16, 40, 78,100, 92, 70, 44, 20]];
const SIGHTS: Hours[] = [
  [  0,  1,  3,  8, 26, 58, 84, 96, 98,100,100, 94, 80, 62, 48, 38, 28, 18,  9,  4,  2,  1,  0,  0]];
/** People round stations. */
const TRAINS: Hours[] = [
  [  8, 24, 62,100, 72, 42, 38, 42, 44, 42, 46, 62, 96, 98, 70, 48, 38, 36, 34, 22,  6,  2,  2,  3],
  [  4,  9, 18, 28, 40, 50, 55, 58, 60, 60, 60, 60, 60, 58, 52, 44, 38, 38, 38, 28, 12,  7,  6,  5],
  [  3,  6, 11, 18, 28, 40, 48, 52, 54, 56, 58, 60, 60, 56, 50, 42, 34, 28, 22, 12,  4,  2,  2,  3]];
/** People who live here: dogs, school, milk. */
const LOCALS: Hours[] = [
  [  5, 14, 34, 70, 48, 40, 42, 46, 44, 46, 74, 62, 66, 64, 50, 36, 26, 18, 10,  5,  2,  1,  1,  2],
  [  3,  6, 14, 28, 46, 62, 70, 70, 68, 66, 66, 64, 58, 50, 42, 34, 28, 22, 15,  8,  4,  2,  1,  1]];
/** Percent of people on a night out who are visibly the worse for it, on a Friday or Saturday. */
const DRUNK: Hours[] = [
  [ 14,  3,  0,  0,  0,  0,  0,  0,  1,  1,  1,  1,  1,  2,  3,  4,  5,  8, 17, 31, 43, 45, 38, 24]];

/** Walkers per 100 m from each reason to be out in its own busiest hour, then how keen the area is on cabs. */
const FEET: Record<Area, readonly number[]> = {
  //             desks shops out  late shows sights trains locals hails
  'west-end':    [ 5.5,  4.4, 5.6, 3.8,  2.6,  3.2,  2,    0.7, 1   ],
  soho:          [ 4.4,  2,   12,  10,   2,    2,    1,    0.7, 1.1 ],
  theatreland:   [ 4,    4,   7,   3.4,  8,    4.6,  1.6,  0.4, 1.1 ],
  shops:         [ 4.6,  9.4, 2.4, 0.8,  1,    3,    2,    0.3, 0.9 ],
  mayfair:       [ 5.4,  1.6, 3,   1.1,  0.4,  1.1,  0.4,  0.5, 1.1 ],
  marylebone:    [ 4.6,  2,   2.3, 0.3,  0,    0.8,  0.5,  1.2, 0.7 ],
  fitzrovia:     [ 6.4,  1,   4,   0.8,  0,    0.5,  0.8,  0.7, 0.7 ],
  bloomsbury:    [ 5.6,  0.7, 1.9, 0.2,  0.1,  2,    1.3,  0.8, 0.45],
  legal:         [ 8.8,  0.3, 1.5, 0.1,  0,    0.6,  0.8,  0.2, 0.55],
  city:          [ 20,   0.5, 3,   0.25, 0,    0.7,  1.2,  0.1, 0.8 ],
  westminster:   [ 6.6,  0.4, 1.5, 0.2,  0.4,  5,    1,    0.3, 0.6 ],
  smart:         [ 2,    2.4, 1.9, 0.35, 0.05, 2,    0.5,  1.5, 0.8 ],
  'south-bank':  [ 6.2,  1.4, 3.4, 0.6,  1.2,  6,    2.6,  0.7, 0.55],
  terminus:      [ 4.6,  0.8, 2.1, 0.6,  0,    1,    6.2,  1,   0.8 ],
  homes:         [ 1,    0.6, 0.9, 0.15, 0,    0.25, 0.3,  2,   0.18],
  east:          [ 6,    2.2, 7.4, 7,    0.1,  2.2,  1.6,  1.1, 0.7 ],
};
/** Why people are out: how many are in pairs, in a hurry and on their phones, how many the rain, the cold and the snow keep in, and how many more a warm day brings. */
const REASONS: readonly (readonly number[])[] = [
  // pairs hurry phones  rain  cold  snow  warm
  [  0.12, 0.62, 0.24,   0.12, 0,    0.25, 0    ], // to and from work
  [  0.46, 0.25, 0.18,   0.5,  0.2,  0.4,  0.25 ], // lunch
  [  0.5,  0.12, 0.14,   0.4,  0.1,  0.35, 0    ], // shopping
  [  0.7,  0.14, 0.14,   0.3,  0.15, 0.35, 0.25 ], // food and drink
  [  0.66, 0.08, 0.24,   0.25, 0.1,  0.35, 0.1  ], // still out
  [  0.8,  0.35, 0.1,    0.1,  0,    0.3,  0    ], // a show
  [  0.72, 0.05, 0.3,    0.5,  0.25, 0.3,  0.15 ], // the sights
  [  0.26, 0.5,  0.28,   0.1,  0,    0.3,  0    ], // a train
  [  0.32, 0.18, 0.14,   0.4,  0.2,  0.35, 0.2  ], // living here
  [  0.06, 0.45, 0.2,    0.1,  0,    0.1,  0    ], // cleaners, porters, somebody always
  [  1,    0.35, 0.08,   0.1,  0,    0.2,  0    ], // to school and back
];

/** How likely children are to be out, by hour: before and after school, all day at weekends and in the holidays, in bed by nine. */
const SCHOOL = [0, 0, 0, 0, 0, 0, 0, 0.35, 0.85, 0.3, 0.16, 0.16, 0.18, 0.18, 0.3, 0.9, 1, 0.8, 0.5, 0.28, 0.08, 0, 0, 0], FREE = [0, 0, 0, 0, 0, 0, 0, 0.1, 0.4, 0.8, 1, 1, 1, 1, 1, 1, 1, 0.9, 0.75, 0.5, 0.2, 0.05, 0, 0];
/** For each of `REASONS`: how often somebody with company on that errand has a child along. */
const BRINGS = [0.02, 0.02, 0.3, 0.12, 0, 0.12, 0.5, 0.25, 0.75, 0, 1];
const holidays = (d: LondonDay): boolean => sort(d) > 0 || d.month === 8 || (d.month === 7 && d.day > 22) || (d.month === 12 && d.day > 19) || (d.month === 1 && d.day < 5) || (d.month === 4 && d.day < 13);

/** The school run, 0 to 1: there by ten to nine, home from a quarter past three. */
/** Classes are out with their teachers: a school day, between the register and the bell. */
export const schoolTrips = (c: Clock): boolean => { const d = today(c); return !holidays(d) && d.hour > 9.6 && d.hour < 14.7; };
const schoolRun = (d: LondonDay): number => (holidays(d) ? 0 : burst(d.hour, 7.9, 8.6, 9.15) + 0.9 * burst(d.hour, 14.9, 15.4, 16.6));
/** The pavement outside a full theatre, 0 to 1: in for half past seven and out at ten; on matinee days in for half past two and out at five. */
const showTime = (d: LondonDay): number => {
  const h = d.hour, evening = [0.2, 0.8, 0.9, 1, 1, 1, 1][d.weekday], matinee = [0.25, 0, 0, 0.8, 0.7, 0, 1][d.weekday];
  return evening * (0.85 * burst(h, 18.3, 19.2, 19.7) + burst(h, 21.6, 22.05, 22.8)) + matinee * (0.75 * burst(h, 13.4, 14.2, 14.7) + 0.9 * burst(h, 16.6, 17.05, 17.7));
};
/** How many go out for food and drink. */
const goingOut = (d: LondonDay): number => (sort(d) === 2 ? 0.9 : [0.9, 0.52, 0.6, 0.72, 0.98, 1.12, 1.2][d.weekday]);
/** How much of an area's trade is left when its offices are empty: all of it in Soho, next to none in the City. */
const alive = (d: LondonDay, area: Area): number => lerp(desk(d), 1, ROADS[area][WEEKEND_AT]);
/** People wanting a cab in the ordinary way of things: cabs are out when the work is, and there is more of it in the evening. */
const trade = (d: LondonDay): number => 0.6 * read(CABS, d) + 0.25 * read(EVENING, d);

/** Walkers for each of `REASONS`, then how many of them are drunk, and new hails a minute. */
const onFoot = (d: LondonDay, w: Feel, area: Area): number[] => {
  const [desks, shops, out, late, shows, sights, trains, locals, hails] = FEET[area], m = d.month - 1, night = nightOut(d), open = alive(d, area), walkout = strike(d), extra = special(d, area), work = desks * desk(d) * YEAR.desks[m], game = match(d), far = GROUNDS.has(area) ? 1.2 : 0.25;
  const n = [
    work * read(TO_WORK, d) * (1 + 0.45 * walkout), work * 0.68 * read(LUNCH, d), shops * open * read(SHOPPING, d) * YEAR.shops[m], out * open * (read(EVENING, d) + 0.3 * game.going + 0.34 * game.over) * goingOut(d) * YEAR.out[m], late * open * read(LATE, d) * night * YEAR.out[m],
    shows * showTime(d), sights * read(SIGHTS, d) * YEAR.sights[m] * (sort(d) ? 1.3 : 0.9), trains * (read(TRAINS, d) + far * (0.7 * game.going + game.home)) * (1 - 0.3 * walkout), locals * read(LOCALS, d), 0.15, 1.8 * locals * schoolRun(d),
  ].map((v, i) => { const [, , , rain, cold, snow, warm] = REASONS[i]; return v * extra.foot * (1 - rain * w.rain) * (1 - cold * w.cold) * (1 - snow * w.snow) * (1 + warm * w.warm); });
  const drunk = (n[3] + n[4] + 0.5 * n[7]) * (read(DRUNK, d) * lerp(0.1, 1, night) + 0.12 * game.home) * [0.7, 0.9, 1, 1, 1, 1, 1, 1, 1, 1, 1.05, 1.25][m];
  // Everyone who wants a ride: the ordinary trade, the night out going home, and the theatres turning out. Rain, cold and a strike make more of them.
  const rides = trade(d) * (sort(d) ? ROADS[area][WEEKEND_AT] : 1) + 2.2 * night * (ROADS[area][LATE_AT] * read(RIDE_HOME, d)) ** 1.5 + 0.08 * shows * showTime(d) + 0.35 * game.home * open;
  const wants = hails * rides * YEAR.rides[m] * extra.rides * (1 + 0.9 * w.rain) * (1 + 0.2 * w.cold) * (1 + 0.5 * w.snow) * (1 + 0.7 * walkout);
  return [...n, drunk, wants];
};

export const footDemand = (clock: Clock, weather: WeatherState, area: Area): FootDemand => {
  const w = feelOf(weather), n = settle(clock, (d) => onFoot(d, w, area)), [drunk, hailers] = n.splice(REASONS.length), sum = total(n), share = (k: number): number => REASONS.reduce((a, r, i) => a + n[i] * r[k], 0) / sum, hurry = share(1);
  return {
    walkers: fit(sum, 22, 10), umbrellas: 0.75 * (1 - Math.exp(-((2.2 * w.rain) ** 1.3))) * (1 - 0.5 * w.gale) + 0.1 * w.snow, drunk: Math.min(0.6, drunk / sum),
    pairs: share(0), families: (REASONS.reduce((a, r, i) => a + n[i] * r[0] * BRINGS[i], 0) / Math.max(0.01, share(0) * sum)) * curve(holidays(today(clock)) ? FREE : SCHOOL, clock.minutes), hurry: hurry + (1 - hurry) * (0.35 * w.rain + 0.12 * w.cold) - 0.25 * hurry * w.warm, phones: share(2) * (1 - 0.45 * w.rain), hailers: fit(hailers, 4, 2.5),
  };
};

// ---- Standing about ----

/** Ordinary places: how many at the busiest, when, times how many at a weekend, how many more on a warm day, how many fewer in the rain and how many at any hour. `trade` places shut when the offices round them do. */
interface Spot { most: number; hours: readonly Hours[]; weekend: number; warm: number; rain: number; always?: number; year?: keyof typeof YEAR; trade?: boolean }
const SPOTS: Partial<Record<PlaceKind, Spot>> = {
  landmark: { most: 11, hours: SIGHTS, weekend: 1.3, warm: 0.2, rain: 0.5, year: 'sights' }, bridge: { most: 5, hours: SIGHTS, weekend: 1.3, warm: 0.5, rain: 0.7, year: 'sights' },
  restaurant: { most: 6, hours: EVENING, weekend: 1.1, warm: 0.9, rain: 0.6, year: 'out', trade: true }, shop: { most: 3.5, hours: SHOPPING, weekend: 1, warm: 0, rain: 0.5, year: 'shops', trade: true },
  hotel: { most: 4, hours: TRAINS, weekend: 1.2, warm: 0, rain: 0.2 }, hospital: { most: 5, hours: LOCALS, weekend: 1, warm: 0.2, rain: 0.4, always: 1 },
  shelter: { most: 3, hours: CABS, weekend: 1, warm: 0.1, rain: 0.4 }, garage: { most: 2, hours: SIGHTS, weekend: 0.4, warm: 0, rain: 0.2 },
  //   5   6   7   8   9  10  11  12  13  14  15  16  17  18  19  20  21  22  23   0   1   2   3   4
  market: { most: 26, weekend: 1.3, warm: 0.2, rain: 0.5, hours: [
    [  2,  6, 14, 26, 46, 68, 88,100,100, 80, 60, 38, 20, 10,  5,  3,  1,  0,  0,  0,  0,  0,  0,  1]] },
  museum: { most: 13, weekend: 1.5, warm: 0, rain: 0.1, hours: [
    [  0,  0,  0,  2, 36, 96,100, 95, 92, 96, 90, 56, 18,  4,  1,  0,  0,  0,  0,  0,  0,  0,  0,  0]] },
  park: { most: 6, weekend: 1.7, warm: 1.8, rain: 0.8, hours: [
    [  4, 14, 30, 40, 48, 58, 70, 92,100, 92, 88, 86, 84, 66, 42, 22,  9,  4,  1,  0,  0,  0,  0,  1]] },
  court: { most: 7, weekend: 0, warm: 0, rain: 0.5, hours: [
    [  0,  0,  4, 30,100, 66, 34, 46, 84, 50, 34, 60, 22,  4,  1,  0,  0,  0,  0,  0,  0,  0,  0,  0]] },
};

const gathering = (kind: PlaceKind, d: LondonDay, w: Feel, area: Area): number => {
  const m = d.month - 1, h = d.hour, night = nightOut(d), open = alive(d, area), extra = special(d, area), game = match(d), outdoors = (1 - 0.5 * w.snow) * Math.min(2, extra.foot);
  switch (kind) {
    // A pub empties on to the pavement after work on a warm evening, and shuts at eleven, or half past ten on a Sunday. In the cold it is only the smokers.
    case 'pub': {
      const sunday = sort(d) === 2, shut = sunday ? 22.4 : 22.9, trade = sunday ? 0.95 : [0, 0.45, 0.55, 0.7, 1, 1.1, 0.9][d.weekday];
      const usual = 27 * (read(EVENING, d) + 0.25 * desk(d) * burst(h, 16.5, 18.2, 20)) * (0.2 + w.warm) * (1 - 0.6 * w.rain) * trade * YEAR.out[m], football = (8 * game.going + 14 * game.half + 26 * game.over) * (1 - 0.35 * w.rain); // at the final whistle everybody has to go home, cold or not
      return (usual + football) * (1 - smooth(shut, shut + 0.75, h)) * open * outdoors;
    }
    // A club has a queue, then smokers, then everyone at once when the lights come on at three.
    case 'club': return 26 * (read(LATE, d) * during(h, 23.2, 27.2, 1.4) + 0.45 * burst(h, 26.6, 27.05, 27.8)) * (night === 1 ? 1 : 0.7 * night) * (1 - 0.3 * w.rain) * YEAR.out[m] * open * outdoors;
    case 'theatre': return (1 + 38 * showTime(d) + (d.weekday ? 8 : 0) * burst(h, 20.4, 20.7, 21.1) * (1 - 0.7 * w.rain)) * Math.sqrt(YEAR.out[m]) * (1 - 0.15 * w.rain) * Math.min(1, outdoors); // smokers in the interval; and it only has so many seats
    // Last trains, and on a Friday and Saturday some of the tube runs all night.
    case 'station': return 15 * (read(TRAINS, d) + 0.35 * burst(h, 22.8, 23.9, 24.9) + (night === 1 ? 0.25 * smooth(24, 25.5, h) * read(LATE, d) : 0) + (GROUNDS.has(area) ? 0.9 : 0.15) * (0.7 * game.going + game.home)) * open * (1 - 0.3 * w.rain) * outdoors;
    case 'rank': return 9 * (0.6 * trade(d) + 0.9 * night * read(RIDE_HOME, d)) * YEAR.rides[m] * (1 + 0.8 * w.rain) * (1 + strike(d)) * open * extra.rides;
  }
  const s = SPOTS[kind]; if (!s) return 0;
  const usual = s.most * read(s.hours, d) * (sort(d) ? s.weekend : 1) * (s.year ? YEAR[s.year][m] : 1) * (1 + s.warm * w.warm) * (s.trade ? open : 1) * outdoors;
  return (usual + (s.always ?? 0) + (kind === 'landmark' || kind === 'bridge' || kind === 'park' ? extra.crowd : 0)) * (1 - s.rain * w.rain);
};
/** People standing about outside a place in a given part of town: a City pub is packed on a Thursday and shut on a Sunday. */
export const crowdAt = (kind: PlaceKind, clock: Clock, weather: WeatherState, area: Area): number => { const w = feelOf(weather); return settle(clock, (d) => [gathering(kind, d, w, area)])[0]; };
/**
 * People a second through the doors of a place, as the player sees them: more than 0 on their way out, less than 0 on their way in. A theatre
 * empties in a quarter of an hour and fills in three. A station breathes with the working day. Pubs turn out at eleven and at the final whistle.
 */
const doorway = (kind: PlaceKind, d: LondonDay, area: Area): number => {
  const h = d.hour, game = match(d), work = desk(d), night = nightOut(d);
  switch (kind) {
    case 'theatre': { const evening = [0.2, 0.8, 0.9, 1, 1, 1, 1][d.weekday], matinee = [0.25, 0, 0, 0.8, 0.7, 0, 1][d.weekday]; return 1.5 * (evening * burst(h, 21.75, 22.05, 22.7) + matinee * burst(h, 16.75, 17.05, 17.6)) - 0.5 * (evening * burst(h, 18.5, 19.25, 19.65) + matinee * burst(h, 13.5, 14.25, 14.65)); }
    case 'station': return 0.75 * work * burst(h, 7, 8.7, 10) - 0.7 * work * burst(h, 16.3, 17.9, 19.6) + (GROUNDS.has(area) ? 0.5 : 0.1) * (game.home - game.going) - 0.35 * night * burst(h, 23, 23.9, 24.7);
    case 'pub': return (0.5 * game.over + 0.35 * [0.5, 0.45, 0.55, 0.7, 1, 1.1, 1][d.weekday] * burst(h, 22.6, 22.95, 23.5)) * alive(d, area);
    case 'club': return (0.9 * burst(h, 26.7, 27.05, 27.7) - 0.25 * burst(h, 22.5, 23.7, 25.5)) * (night === 1 ? 1 : 0.4 * night);
  }
  return 0;
};
export const doorsOf = (kind: PlaceKind, clock: Clock, area: Area): number => settle(clock, (d) => [doorway(kind, d, area)])[0];

/** People standing about outside a place, at density 1. */
export const crowdOutside = (kind: PlaceKind, clock: Clock, weather: WeatherState): number => crowdAt(kind, clock, weather, 'theatreland');
