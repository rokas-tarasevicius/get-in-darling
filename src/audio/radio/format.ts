/**
 * How `content/radio/*.txt` is read. The rows inside an item follow docs/WRITING.md (`Name: words. #tag`, `...` for a silence, a trailing dash for being cut off),
 * and lines get their ids from the same function as the rides, so one voice tool can record both.
 */
import type { CharacterId, Line, WeatherPreset } from '../../contracts';
import { parsePause, parseTags, slug, speakingTime, splitSpeaker, toLine, WEATHERS, type Cast } from '../../story/format';

export const STATIONS = ['foreshore', 'minuet', 'flat94', 'fullbeam', 'smallhours'] as const;
export type StationId = (typeof STATIONS)[number];
export const KINDS = ['jingle', 'link', 'call', 'advert', 'traffic', 'weather', 'news', 'time', 'track', 'letter', 'find', 'tide', 'answerphone'] as const;
export type TalkKind = (typeof KINDS)[number];
/** Made in code by `sfx.ts`. The name is also the subtitle. */
export const SOUNDS = ['beep', 'line-drop', 'splash', 'door', 'knock', 'airhorn', 'rewind', 'brownout', 'shingle'] as const;
export type SoundName = (typeof SOUNDS)[number];
export const TIDES = ['high', 'ebb', 'low', 'flood'] as const;
export type Tide = (typeof TIDES)[number];

/** When an item may go out. Everything given has to be true. */
export interface When {
  months?: number[]; /** Days of the month, both included. */ days?: [number, number]; /** 0 Sunday to 6 Saturday. */ weekdays?: number[];
  /** From this hour up to, not including, that one. May wrap past midnight. */ hours?: [number, number];
  weather?: WeatherPreset[]; tide?: Tide[]; /** Story flags: `name`, `!name` or `name=value`. */ needs?: string[]; near?: { place: string; metres: number };
}
export type Step = { kind: 'line'; line: Line; /** Comes in on top of the end of the line before. */ cutsIn: boolean } | { kind: 'pause'; seconds: number } | { kind: 'sound'; sound: SoundName };
export interface TalkItem {
  id: string; station: StationId; kind: TalkKind; steps: Step[]; when: When;
  /** Heard at most once in a playthrough. */ once: boolean; /** Only after this item has been heard. */ after?: string; /** Introduces this record, which follows it. */ track?: string;
  /** Row in the file, for messages. */ row: number;
}
export interface Script { station: StationId; items: TalkItem[]; cast: Cast; problems: { row: number; text: string }[] }

/** A plain `...` on the radio. Longer than feels safe. */
export const BREATH = 1.1;
/** Between two people talking, and when one cuts the other off. */
export const GAP = 0.28, CUT_IN = -0.08;

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const LIST = (v: string): string[] => v.split(',').map((s) => s.trim()).filter(Boolean);
/** "1-4, 12" → [1, 2, 3, 4, 12]. A range may wrap: "11-2". Null if it is not that. */
function numbers(v: string, lo: number, hi: number, names?: string[]): number[] | null {
  const read = (s: string): number => (names?.includes(s) ? names.indexOf(s) : /^\d+$/.test(s) ? Number(s) : NaN), out = new Set<number>();
  for (const part of LIST(v.toLowerCase())) {
    const [a, b = a] = part.split('-').map((s) => read(s.trim()));
    if (!(a >= lo && a <= hi && b >= lo && b <= hi)) return null;
    for (let i = a; ; i = i === hi ? lo : i + 1) { out.add(i); if (i === b) break; }
  }
  return out.size ? [...out].sort((a, b) => a - b) : null;
}

export function parseRadio(source: string): Script {
  const problems: Script['problems'] = [], items: TalkItem[] = [], cast: Cast = {}, phone = new Set<string>();
  let station: StationId | null = null, item: TalkItem | null = null, last: Step | null = null, kindSeen = false;
  const bad = (row: number, text: string): void => void problems.push({ row, text });
  const close = (): void => { if (!item) return; if (!kindSeen) bad(item.row, `${item.id} needs "# kind: ..."`); if (!item.steps.some((s) => s.kind === 'line')) bad(item.row, `${item.id} says nothing`); items.push(item); };

  source.split(/\r?\n/).forEach((raw, i) => {
    const row = i + 1, s = raw.replace(/^\s*\/\/.*$/, '').trim();
    if (!s) return;
    const head = /^===\s*([a-z0-9-]+)\s*===$/.exec(s);
    if (head) {
      close();
      if (!station) { bad(row, 'the file needs "# station: ..." at the top'); station = STATIONS[0]; }
      if (items.some((x) => x.id === head[1])) bad(row, `there are two items called ${head[1]}`);
      item = { id: head[1], station, kind: 'link', steps: [], when: {}, once: false, row }; last = null; kindSeen = false; return;
    }
    const meta = /^#\s*([a-z]+)(?:\s*:\s*(.*))?$/i.exec(s);
    if (meta) {
      const key = meta[1].toLowerCase(), v = (meta[2] ?? '').trim();
      if (!item) {
        if (key === 'station') { if ((STATIONS as readonly string[]).includes(v)) station = v as StationId; else bad(row, `station is one of: ${STATIONS.join(', ')}`); }
        else if (key === 'cast') for (const pair of LIST(v)) { const p = /^(.+?)\s*=\s*([a-z0-9-]+)$/.exec(pair); if (p) cast[slug(p[1])] = p[2]; else bad(row, 'write it as: cast: Ray = ray-pocock'); }
        else if (key === 'phone') for (const n of LIST(v)) phone.add(slug(n));
        else bad(row, `"${key}" does not belong at the top of the file`);
        return;
      }
      const w = item.when, range = (lo: number, hi: number, names?: string[]): number[] | undefined => { const r = numbers(v, lo, hi, names); if (!r) bad(row, `${key}: cannot read "${v}"`); return r ?? undefined; };
      switch (key) {
        case 'kind': kindSeen = true; if ((KINDS as readonly string[]).includes(v)) item.kind = v as TalkKind; else bad(row, `kind is one of: ${KINDS.join(', ')}`); break;
        case 'months': w.months = range(1, 12); break;
        case 'weekdays': w.weekdays = range(0, 6, DAYS); break;
        case 'days': case 'hours': {
          const p = /^(\d+)\s*-\s*(\d+)$/.exec(v), hi = key === 'days' ? 31 : 24;
          if (!p || +p[1] > hi || +p[2] > hi) bad(row, `write it as: ${key}: ${key === 'days' ? '20-31' : '22-5'}`); else if (key === 'days') w.days = [+p[1], +p[2]]; else w.hours = [+p[1] % 24, +p[2]]; break;
        }
        case 'weather': w.weather = LIST(v) as WeatherPreset[]; for (const x of w.weather) if (!WEATHERS.includes(x)) bad(row, `weather is one of: ${WEATHERS.join(', ')}`); break;
        case 'tide': w.tide = LIST(v) as Tide[]; for (const x of w.tide) if (!TIDES.includes(x)) bad(row, `tide is one of: ${TIDES.join(', ')}`); break;
        case 'needs': w.needs = LIST(v); for (const f of w.needs) if (!/^!?[a-z][a-z0-9_]*(=.+)?$/.test(f)) bad(row, `"${f}" is not a flag: write name, !name or name=value`); break;
        case 'near': { const p = /^([a-z0-9-]+)\s+(\d+)$/.exec(v); if (p) w.near = { place: p[1], metres: +p[2] }; else bad(row, 'write it as: near: elephant 750'); break; }
        case 'once': item.once = true; break;
        case 'after': item.after = v; break;
        case 'track': item.track = v; break;
        default: bad(row, `"${key}" is not something an item has. Known: kind, months, days, weekdays, hours, weather, tide, needs, near, once, after, track`);
      }
      return;
    }
    if (!item) { bad(row, 'this row is outside any item'); return; }
    const sound = /^~\s*sound\("([a-z-]+)"\)$/.exec(s);
    if (sound) { if ((SOUNDS as readonly string[]).includes(sound[1])) item.steps.push((last = { kind: 'sound', sound: sound[1] as SoundName })); else bad(row, `there is no sound called ${sound[1]}. Known: ${SOUNDS.join(', ')}`); return; }
    const pause = parsePause(s);
    if (pause) { if (pause.until.kind !== 'seconds') bad(row, 'the radio cannot wait for the road: use seconds'); else item.steps.push((last = { kind: 'pause', seconds: s.replace(/[.…\s]/g, '') ? pause.until.seconds : BREATH })); return; }
    const [body, ...tags] = s.split(/\s#(?=[a-z])/), said = splitSpeaker(body);
    if (!said) { bad(row, `nobody is named: "${s.slice(0, 40)}"`); return; }
    const t = parseTags(tags), who = slug(said.prefix);
    if (t.unknown.length) bad(row, `unknown tag: #${t.unknown.join(' #')}`);
    if (!cast[who]) bad(row, `${said.prefix} is not in the cast`);
    if (phone.has(who) && !t.via) t.via = 'phone';
    if (said.words.split(/\s+/).length > 34) bad(row, 'too long to say in one breath: split it');
    const cutsIn = last?.kind === 'line' && /[—–]$/.test(last.line.text);
    item.steps.push((last = { kind: 'line', line: toLine(`radio-${station ?? 'x'}`, said.prefix, said.words, t, cast), cutsIn }));
  });
  close();
  const ids = new Set(items.map((x) => x.id));
  for (const x of items) if (x.after && !ids.has(x.after)) bad(x.row, `${x.id} comes after ${x.after}, which is not here`);
  return { station: station ?? STATIONS[0], items, cast, problems };
}

export const linesOf = (items: readonly TalkItem[]): Line[] => items.flatMap((x) => x.steps.flatMap((s) => (s.kind === 'line' ? [s.line] : [])));
export const speakersOf = (items: readonly TalkItem[]): CharacterId[] => [...new Set(linesOf(items).map((l) => l.speaker))];
/** Rough seconds on air, before anybody has recorded it. Radio is read a little slower than a passenger talks. */
export const guessSeconds = (l: Line): number => speakingTime(l.text, l.emotion) * (l.speaker === 'leonard-vane' ? 1.3 : 1.08);
