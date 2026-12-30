/**
 * How the words in `content/` are read. Shared by the tools and the game, so what a writer checks is what a player hears.
 * docs/WRITING.md is the human version of this file.
 */
import type { CabProp, CharacterId, Emotion, Line, PlaceKind, Ride, RideGoal, RideTrigger, WeatherPreset } from '../contracts';

export const EMOTIONS: readonly Emotion[] = ['neutral', 'happy', 'laugh', 'sad', 'cry', 'angry', 'scared', 'flirt', 'drunk', 'high', 'tired', 'smug', 'shocked', 'whisper', 'shout', 'sick', 'asleep'];
export const WEATHERS: readonly WeatherPreset[] = ['clear', 'cloudy', 'drizzle', 'rain', 'storm', 'fog', 'snow', 'heat', 'windy'];
/** Voices that need no file in `content/characters/`. */
export const PLAIN_SPEAKERS = ['narrator', 'radio', 'phone', 'you'] as const;

/** Named knots the drive can call, apart from `on_near_<place>`, `on_street_<name>` and `on_progress_<percent>`. */
export const TRIGGER_KNOTS = {
  on_sealed: 'sealed', on_bump: 'bump', on_hard_brake: 'hard-brake', on_near_miss: 'near-miss', on_crash: 'crash', on_savoy: 'savoy', on_speeding: 'speeding', on_red_light: 'red-light',
  on_hard_corner: 'hard-corner', on_airborne: 'airborne', on_thunder: 'thunder', on_wrong_way: 'wrong-way', on_lost: 'lost', on_late: 'late', on_stuck: 'stuck', on_smooth: 'smooth', on_left: 'left', on_right: 'right', on_stop: 'stop',
} as const satisfies Record<string, RideTrigger['kind']>;
/** Knots the engine plays by itself: after an interruption, when the road is longer than the story, and when the passenger has had enough. */
export const SERVICE_KNOTS = ['resume', 'lull', 'gives_up'] as const;
/** Every ride ends through these two. The story waits at each until the cab gets there. */
export const GATES = ['arriving', 'kerb'] as const;
/** A story fare, a small street fare, or a scene at the hut. Same Ink, different header. */
export type ScriptKind = 'ride' | 'hail' | 'scene';
/** When a street fare can turn up. Within a list any will do; every list that is not empty must match. */
export interface When { shift: ('day' | 'night')[]; weather: WeatherPreset[]; months: number[]; hours: ('rush' | 'late')[]; weekend: boolean }
export const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] as const;
export const PLACE_KINDS: readonly PlaceKind[] = ['landmark', 'station', 'hotel', 'pub', 'club', 'theatre', 'restaurant', 'hospital', 'market', 'park', 'shelter', 'rank', 'garage', 'street', 'bridge', 'museum', 'court', 'shop', 'other'];

export const slug = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const knotOf = (s: string): string => slug(s).replace(/-/g, '_');
/** The knot that answers a trigger, or null when nothing in Ink can. */
export function triggerKnot(t: RideTrigger): string | null {
  if (t.kind === 'near') return `on_near_${knotOf(t.place)}`;
  if (t.kind === 'street') return `on_street_${knotOf(t.name)}`;
  if (t.kind === 'progress') return `on_progress_${Math.round(t.at)}`;
  for (const [knot, kind] of Object.entries(TRIGGER_KNOTS)) if (kind === t.kind) return knot;
  return null;
}
/** The place in `on_near_big_ben`, or null. `on_near_miss` is something else. */
export const placeInKnot = (knot: string): string | null => (knot.startsWith('on_near_') && !(knot in TRIGGER_KNOTS) ? knot.slice(8).replace(/_/g, '-') : null);
export const isReaction = (knot: string): boolean => knot.startsWith('on_') || (SERVICE_KNOTS as readonly string[]).includes(knot);

/** 32-bit FNV-1a, as seven base-36 characters. */
export function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36).padStart(7, '0');
}
const tidy = (s: string): string => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
/**
 * A line is named after what is said, who says it and how, never after where it sits in the file.
 * So changing one line renames that line only, which is also the only one that needs recording again.
 */
export const lineId = (ride: string, speaker: string, text: string, emotion: Emotion, via?: string, more = ''): string => `${ride}.${speaker}.${hash([tidy(text), emotion, via ?? ''].join('|') + more)}`;

/** What a silence waits for. */
export const PROPS: readonly CabProp[] = ['lamp', 'mattress', 'door', 'dinosaur', 'grey-kilt', 'rabbit-ears', 'cardboard-cab', 'corpse-flower', 'covered-flower', 'foil-blanket', 'bearskin', 'coffin', 'horse', 'snowman', 'snowman-small', 'snowman-melted'];
export const SWITCHES = ['mirror-up', 'mirror-down', 'lights-off', 'lights-on', 'heat-on', 'heat-off', 'taxi-on', 'taxi-off'];
export const ACTIONS = [...SWITCHES, 'sealed', 'brass', 'button', 'horn', 'savoy', 'brake', 'bump', 'airborne', 'stop', 'left', 'right', 'red-light', 'taxi-lane', 'police', 'children', 'seen', 'together', 'hat', 'stopped-for-hat', 'tunnel', 'wrong-way', 'crash', 'speeding', 'near-miss'];
export const validAction = (s: string): boolean => ACTIONS.includes(s) || /^(?:near|street|signal|item)-[a-z0-9-]+$/.test(s);
export type PauseUntil = { kind: 'last'; metres: number } | { kind: 'exactly'; seconds: number } | { kind: 'action'; action: string } | { kind: 'junction' | 'turn'; street: string } | { kind: 'seconds'; seconds: number } | { kind: 'near' | 'at'; place: string } | { kind: 'progress'; at: number } | { kind: 'stopped' | 'moving' | 'pull-over' } | { kind: 'gate'; gate: (typeof GATES)[number] };
/** Put at the top of the two gates by the compiler, so the story stops there before it looks at the drive or says a word. */
export const gateMark = (gate: string): string => `... @${gate}`;
export const BEAT = 1.8;
export function parsePause(text: string): { until: PauseUntil; max: number | null } | null {
  const m = /^(?:\.{3,}|…)\s*(.*)$/.exec(text.trim());
  if (!m) return null;
  const w = m[1].trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!w.length) return { until: { kind: 'seconds', seconds: BEAT }, max: null };
  const num = (s: string | undefined): number | null => (s !== undefined && /^\d+(\.\d+)?s?$/.test(s) ? parseFloat(s) : null);
  if (w.length === 1 && num(w[0]) !== null) return { until: { kind: 'seconds', seconds: num(w[0])! }, max: null };
  if (/^\d+%$/.test(w[0]) && w.length <= 2) return { until: { kind: 'progress', at: parseInt(w[0]) }, max: num(w[1]) };
  if (w[0] === '@arriving' || w[0] === '@kerb') return { until: { kind: 'gate', gate: w[0].slice(1) as (typeof GATES)[number] }, max: null };
  if ((w[0] === 'near' || w[0] === 'at') && w[1] && /^[a-z0-9-]+$/.test(w[1]) && (w.length === 2 || (w.length === 3 && num(w[2]) !== null))) return { until: { kind: w[0], place: w[1] }, max: num(w[2]) };
  if (w[0] === 'last' && num(w[1]) !== null && (w.length === 2 || (w.length === 3 && num(w[2]) !== null))) return { until: { kind: 'last', metres: num(w[1])! }, max: num(w[2]) };
  if (w[0] === 'exactly' && num(w[1]) !== null && w.length === 2) return { until: { kind: 'exactly', seconds: num(w[1])! }, max: null };
  if ((w[0] === 'junction' || w[0] === 'turn') && /^[a-z0-9-]+$/.test(w[1] ?? '') && (w.length === 2 || (w.length === 3 && num(w[2]) !== null))) return { until: { kind: w[0], street: w[1] }, max: num(w[2]) };
  if (validAction(w[0]) && (w.length === 1 || (w.length === 2 && num(w[1]) !== null))) return { until: { kind: 'action', action: w[0] }, max: num(w[1]) };
  if (w[0] === 'pull' && w[1] === 'over' && (w.length === 2 || (w.length === 3 && num(w[2]) !== null))) return { until: { kind: 'pull-over' }, max: num(w[2]) };
  if ((w[0] === 'stopped' || w[0] === 'moving') && w.length <= 2 && (w.length === 1 || num(w[1]) !== null)) return { until: { kind: w[0] }, max: num(w[1]) };
  return null;
}

export interface LineTags { emotion: Emotion; also?: Emotion; via?: 'phone' | 'radio' | 'outside'; clean?: string; spoken?: string; /** Said on purpose more than once. */ again: boolean; /** Moods on one line beyond the two allowed. */ moods: number; id?: string; /** Nothing may cut this line off. */ hold: boolean; /** Seconds to answer, on the silent choice. */ timer?: number; unknown: string[] }
export function parseTags(tags: readonly string[]): LineTags {
  const out: LineTags = { emotion: 'neutral', hold: false, again: false, moods: 0, unknown: [] };
  for (const raw of tags) {
    const t = raw.trim(), low = t.toLowerCase();
    if (!t) continue;
    if ((EMOTIONS as readonly string[]).includes(low)) { if (!out.moods++) out.emotion = low as Emotion; else out.also ??= low as Emotion; }
    else if (low === 'phone' || low === 'radio' || low === 'outside') out.via = low;
    else if (low === 'call') continue;
    else if (low === 'again') out.again = true;
    else if (low === 'hold') out.hold = true;
    else if (/^clean\b/.test(low)) out.clean = t.replace(/^clean\s*:?\s*/i, '');
    else if (/^spoken\b/.test(low)) out.spoken = t.replace(/^spoken\s*:?\s*/i, '');
    else if (/^id\s*:?\s*[a-z0-9._-]+$/.test(low)) out.id = low.replace(/^id\s*:?\s*/, '');
    else if (/^\d+(\.\d+)?\s*s$/.test(low)) out.timer = parseFloat(low);
    else out.unknown.push(t);
  }
  return out;
}

/** `Crystal: Words.` → who and what. Null when nobody is named. */
export function splitSpeaker(text: string): { prefix: string; words: string } | null {
  const m = /^([A-Z][A-Za-z0-9'’. -]{0,28}?):\s+(\S.*)$/s.exec(text.trim());
  return m ? { prefix: m[1].trim(), words: m[2].trim() } : null;
}
export type Cast = Record<string, CharacterId>;
/** `cast` maps what is written in the file ("dad") to a character id ("crystal-dad"). */
export const speakerId = (prefix: string, cast: Cast): string => cast[slug(prefix)] ?? slug(prefix);

export function toLine(ride: string, prefix: string, words: string, tags: LineTags, cast: Cast): Line {
  const speaker = speakerId(prefix, cast);
  words = words.replace(/\s*(--|–|—|(?<=\w)-| -)\s*$/, '—');
  const via = tags.via ?? (speaker === 'phone' || speaker === 'radio' ? speaker : undefined);
  const id = tags.id ? `${ride}.${speaker}.${tags.id}` : lineId(ride, speaker, words, tags.emotion, via, [tags.also, tags.spoken].filter(Boolean).join('|'));
  return { id, speaker, text: words, emotion: tags.emotion, ...(tags.also ? { also: tags.also } : {}), ...(tags.spoken ? { spoken: tags.spoken } : {}), ...(tags.clean ? { clean: tags.clean, cleanId: `${id}-clean` } : {}), ...(via ? { via } : {}) };
}

/** Rough speaking time in seconds for a line nobody has recorded yet. */
export function speakingTime(text: string, emotion: Emotion = 'neutral'): number {
  let words = 0; for (const w of text.split(/\s+/)) { const packed = w.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g)?.length ?? 0; words += packed ? packed / 2.2 : /[\p{L}\p{N}]/u.test(w) ? 1 : 0; }
  const stops = (text.match(/[.!?…,;:—。、！？](?=\s|$)/g) ?? []).length;
  const pace = emotion === 'tired' || emotion === 'sad' || emotion === 'drunk' || emotion === 'whisper' ? 2.5 : emotion === 'angry' || emotion === 'shout' || emotion === 'scared' || emotion === 'high' ? 3.3 : 2.95;
  return Math.max(0.7, 0.25 + words / pace + stops * 0.16);
}

export interface Problem { level: 'error' | 'warn'; line: number; text: string }
export interface Header {
  /** Nothing wrong with it. */ ok: boolean; kind: ScriptKind; ride: Ride; /** Flags this ride leaves behind for later ones. */ keeps: string[]; cast: Cast; about: string; /** Lines of the file used by the header. */ length: number;
  /** Street fares: where they go and come from (place ids or kinds of place), when, and how often compared with the rest. */ hail?: { to: string[]; from: string[]; when: When; weight: number };
  /** Hut scenes: which months, which half (or either), and which comes first. */ scene?: { time?: string; changeover?: 'day' | 'night'; finale?: boolean; months: number[]; half: 'day' | 'night' | null; order: number; /** What they are up to when you come in, in a few words. */ doing: string };
}
const LIST = (v: string): string[] => v.split(',').map((s) => s.trim()).filter(Boolean);

/** What a `follow` goal can put on the road ahead: ordinary traffic, that stops at the lights and is not running away. */
export const FOLLOW: readonly string[] = ['car', 'suv', 'van', 'luton', 'lorry', 'bus', 'cab', 'moped', 'police', 'ambulance'];
export const propsOf = (v: string): CabProp[] => LIST(v).filter((s): s is CabProp => PROPS.includes(s as CabProp));
export function parseGoal(v: string): RideGoal | string {
  const m = /^([a-z-]+)\s*(.*)$/.exec(v);
  if (!m) return 'a goal starts with its kind';
  const [, kind, rest] = m, num = /^(\d+(?:\.\d+)?)\s+(.+)$/.exec(rest), word = /^([a-z0-9-]+)\s+(.+)$/.exec(rest);
  switch (kind) {
    case 'meter': case 'quiet': case 'rough': return num ? { kind, limit: +num[1], text: num[2] } : `write it as: ${kind} 10 What the player reads`;
    case 'at': { const t = /^([01]\d|2[0-3]):([0-5]\d)\s+(.+)$/.exec(rest); return t ? { kind, limit: +t[1] * 60 + +t[2], text: t[3] } : 'write it as: at 23:10 On the dot'; }
    case 'do': case 'avoid': {
      if (!word || !validAction(word[1])) return `write it as: ${kind} savoy Turn round. Actions: ${ACTIONS.join(', ')}`;
      const n = /^([1-9]\d*)\s+(.+)$/.exec(word[2]);
      return { kind, action: word[1], count: n ? +n[1] : 1, text: n ? n[2] : word[2] };
    }
    case 'slow': if (num) return { kind, mph: +num[1], text: num[2] }; return rest ? { kind, text: rest } : 'write it as: slow 8 Walking pace';
    case 'arrive-by': return num ? { kind, minutes: +num[1], text: num[2] } : 'write it as: arrive-by 8 Eight minutes to vote';
    case 'smooth': return num && +num[1] > 0 && +num[1] <= 1 ? { kind, min: +num[1], text: num[2] } : 'write it as: smooth 0.6 Steady hands (0.6 is how smooth, from 0 to 1)';
    case 'wait': return num ? { kind, seconds: +num[1], text: num[2] } : 'write it as: wait 60 Keep the engine running';
    case 'follow': {
      const w = word && /^([a-z]+(?:-[a-z]+)*?)(?:-([a-z]{0,2}\d{1,3}))?$/.exec(word[1]);
      if (!word || !w || !FOLLOW.includes(w[1]) || (w[2] && w[1] !== 'bus')) return `write it as: follow cab Follow that cab, or follow bus-n11 Follow that bus. Vehicles: ${FOLLOW.join(', ')}`;
      return { kind, vehicle: w[1], ...(w[2] ? { number: w[2].toUpperCase() } : {}), text: word[2] };
    }
    case 'scenic': return word ? { kind, via: word[1], text: word[2] } : 'write it as: scenic waterloo-bridge Go by the river';
    case 'lose-tail': if (word && FOLLOW.includes(word[1])) return { kind, vehicle: word[1], text: word[2] }; return rest ? { kind, text: rest } : 'write it as: lose-tail Lose them, or lose-tail cab There is a cab behind us';
    case 'beat-satnav': return rest ? { kind, text: rest } : `write it as: ${kind} What the player reads`;
    default: return `"${kind}" is not a goal. Use arrive-by, smooth, follow, lose-tail, slow, scenic, beat-satnav, wait, at, meter, quiet, rough, do or avoid`;
  }
}

const KEYS: Record<ScriptKind, { must: string[]; may: string[] }> = {
  ride: { must: ['title', 'month', 'shift', 'order', 'time', 'passengers', 'pickup', 'dropoff', 'minutes'], may: ['off', 'next', 'props', 'taxi', 'mirror', 'nav', 'satnav', 'setpiece', 'epilogue', 'about', 'cast', 'vague', 'via', 'weather', 'needs', 'keeps', 'goal'] },
  hail: { must: ['title', 'passengers', 'to'], may: ['off', 'once', 'props', 'taxi', 'mirror', 'nav', 'satnav', 'setpiece', 'about', 'cast', 'from', 'when', 'weight', 'minutes', 'needs', 'keeps', 'goal'] },
  scene: { must: ['title', 'passengers'], may: ['time', 'off', 'changeover', 'finale', 'about', 'cast', 'doing', 'months', 'shift', 'order', 'needs', 'keeps'] },
};
const FLAG = /^!?[a-z][a-z0-9_]*$/;

function parseWhen(words: string[], bad: (t: string) => void): When {
  const w: When = { shift: [], weather: [], months: [], hours: [], weekend: false };
  for (const x of words.map((s) => s.toLowerCase())) {
    if (x === 'day' || x === 'night') w.shift.push(x);
    else if ((WEATHERS as readonly string[]).includes(x)) w.weather.push(x as WeatherPreset);
    else if ((MONTHS as readonly string[]).includes(x)) w.months.push(MONTHS.indexOf(x as (typeof MONTHS)[number]) + 1);
    else if (x === 'rush' || x === 'late') w.hours.push(x);
    else if (x === 'weekend') w.weekend = true;
    else bad(`"${x}" is not a time. Use day, night, rush, late, weekend, a month such as jan, or weather such as rain`);
  }
  return w;
}

/** Reads the `# key: value` lines at the top of a file. */
export function parseHeader(id: string, source: string, kind: ScriptKind = 'ride'): { header: Header; problems: Problem[] } {
  const problems: Problem[] = [], seen: Record<string, { value: string; line: number }> = {}, goals: RideGoal[] = [], cast: Cast = {}, rows = source.split(/\r?\n/), known = [...KEYS[kind].must, ...KEYS[kind].may];
  const bad = (line: number, text: string, level: Problem['level'] = 'error'): void => void problems.push({ level, line, text });
  const off: NonNullable<Ride['off']> = {};
  let length = 0;
  for (; length < rows.length; length++) {
    const row = rows[length].trim(), n = length + 1;
    if (!row || row.startsWith('//')) continue;
    if (!row.startsWith('#')) break;
    const m = /^#\s*([a-z]+)\s*:\s*(.*)$/i.exec(row);
    if (!m) { bad(n, `The header is "# name: value" lines; this is not one: ${row}`); continue; }
    const key = m[1].toLowerCase(), value = m[2].replace(/\s*\/\/.*$/, '').trim();
    if (!known.includes(key)) { bad(n, `"${key}" is not a header line here. Known: ${known.join(', ')}`); continue; }
    if (!value) { bad(n, `"${key}" is empty: fill it in or delete the line`); continue; }
    if (key === 'off') {
      const p = /^([a-z][a-z0-9_]*)\s*=\s*(true|false|-?\d+(?:\.\d+)?|"[^"]*")$/.exec(value);
      if (!p) bad(n, 'write it as: # off: theo_meter = "off"');
      else if (Object.hasOwn(off, p[1])) bad(n, `Two off values for ${p[1]}`);
      else { try { off[p[1]] = JSON.parse(p[2]); } catch { bad(n, 'Use true, false, a number or words in double quotes'); } }
    }
    else if (key === 'goal') { const g = parseGoal(value); if (typeof g === 'string') bad(n, g); else goals.push(g); }
    else if (key === 'cast') for (const pair of LIST(value)) { const p = /^(.+?)\s*=\s*([a-z0-9-]+)$/.exec(pair); if (p) cast[slug(p[1])] = p[2]; else bad(n, 'write it as: cast: Mum = yusuf-mum'); }
    else { if (seen[key]) bad(n, `"${key}" is there twice`); seen[key] = { value, line: n }; }
  }
  for (const key of KEYS[kind].must) if (!seen[key] && !problems.some((p) => p.text.startsWith(`"${key}"`))) bad(1, `The header needs "# ${key}: ..."`);
  const get = (key: string): string => seen[key]?.value ?? '', row = (key: string): number => seen[key]?.line ?? 1;
  const num = (key: string, lo: number, hi: number, whole: boolean, otherwise: number): number => {
    if (!seen[key]) return otherwise;
    const v = Number(get(key));
    if (!Number.isFinite(v) || v < lo || v > hi || (whole && !Number.isInteger(v))) bad(row(key), `${key} is a ${whole ? 'whole ' : ''}number from ${lo} to ${hi}`);
    return v;
  };
  const oneOf = <T extends string>(key: string, all: readonly T[]): T | undefined => { const v = get(key); if (v && !all.includes(v as T)) bad(row(key), `${key} is one of: ${all.join(', ')}`); return (v || undefined) as T | undefined; };
  const places = (key: string): string[] => LIST(get(key)).map((p) => { if (!/^[a-z0-9-]+$/.test(p)) bad(row(key), `Places are written like-this: "${p}" should be "${slug(p)}"`); return p; });
  const flags = (key: string): string[] => LIST(get(key)).filter((f) => { const ok = FLAG.test(f) && (key === 'needs' || !f.startsWith('!')); if (!ok) bad(row(key), `"${f}" is not a flag name: use lower_case${key === 'needs' ? ', with ! in front for "not"' : ''}`); return ok; });
  const both = kind === 'ride' && get('shift') === 'both', half = both ? undefined : oneOf('shift', ['day', 'night'] as const);
  const ride: Ride = {
    id, title: get('title'), month: num('month', 1, 12, true, 1), shift: half ?? 'night', order: num('order', 1, 9, true, 1), time: get('time') || '12:00',
    passengers: LIST(get('passengers')).map((p) => cast[slug(p)] ?? slug(p)), pickup: places('pickup')[0] ?? '', dropoff: places('dropoff')[0] ?? '', goals, minutes: num('minutes', 1, 9, false, kind === 'ride' ? 4 : 2),
  };
  if (both) ride.both = true;
  if (seen.next) ride.next = places('next')[0];
  if (seen.setpiece) ride.setpiece = places('setpiece')[0];
  if (seen.satnav) ride.satnav = get('satnav');
  if (oneOf('epilogue', ['yes'])) ride.epilogue = true;
  if (oneOf('once', ['yes'])) ride.once = true;
  if (oneOf('taxi', ['on'])) ride.taxiLight = true;
  if (oneOf('nav', ['off'])) ride.noNav = true;
  if (oneOf('mirror', ['blocked'])) ride.mirrorBlocked = true;
  if (seen.props) { ride.props = propsOf(get('props')); if (ride.props.length !== LIST(get('props')).length) bad(row('props'), `Choose from ${PROPS.join(', ')}`); }
  if (Object.keys(off).length) {
    ride.off = off;
    if (both) bad(1, 'A booking on both shifts has no off driver');
    for (const f of Object.keys(off)) if (!LIST(get('keeps')).includes(f)) bad(1, `Add ${f} to # keeps before giving it an off value`);
  }
  if (ride.passengers.length > 5) bad(row('passengers'), 'A cab seats five');
  if (seen.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(ride.time)) bad(row('time'), 'time is on the 24-hour clock, like 23:10');
  if (seen.vague) ride.vague = get('vague');
  if (seen.via) ride.via = places('via');
  if (seen.weather) ride.weather = oneOf('weather', WEATHERS);
  if (seen.needs) ride.needs = flags('needs');
  const header: Header = { ok: true, kind, ride, keeps: flags('keeps'), cast, about: get('about'), length };
  if (kind === 'hail') header.hail = { to: places('to'), from: places('from'), when: parseWhen(LIST(get('when')), (t) => bad(row('when'), t)), weight: num('weight', 0.1, 10, false, 1) };
  if (kind === 'scene') header.scene = { months: LIST(get('months')).map((m) => { const i = (MONTHS as readonly string[]).indexOf(m.toLowerCase()) + 1; if (!i) bad(row('months'), `"${m}" is not a month: use jan, feb, mar and so on`); return i; }), half: half ?? null, order: ride.order, doing: get('doing') };
  if (header.scene && seen.time) header.scene.time = ride.time;
  if (header.scene && seen.changeover) {
    header.scene.changeover = oneOf('changeover', ['day', 'night'] as const);
    if (half || header.scene.months.length !== 1) bad(row('changeover'), 'Give one month and the missed half only, without # shift');
  }
  if (header.scene && oneOf('finale', ['yes'])) header.scene.finale = true;
  header.ok = !problems.some((p) => p.level === 'error');
  return { header, problems };
}
