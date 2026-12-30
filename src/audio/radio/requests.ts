/** Passengers with opinions about the radio. Decides who says what and when, and whether they got it. The game decides what that is worth. */
import type { Line } from '../../contracts';
import { parseTags, toLine } from '../../story/format';
import type { Rng } from '../../sim/rng';
import { STATIONS, type StationId } from './format';

/** The four voices recorded for passengers nobody wrote a story for. */
export const FARES = ['lad', 'girl', 'posh', 'nan'] as const;
export type Fare = (typeof FARES)[number];
/** A station, or just something: anything else, silence, more of this, or any sound at all. */
export type Want = StationId | 'change' | 'off' | 'louder' | 'on';
export interface Remark { who: Fare; want: Want | 'any'; line: Line; /** Only about this station. */ from?: StationId }
export interface Remarks { ask: Remark[]; thanks: Remark[]; sulk: Remark[]; problems: { row: number; text: string }[] }

const WANTS: readonly string[] = [...STATIONS, 'change', 'off', 'louder', 'on'];
const CAST = Object.fromEntries(FARES.map((f) => [f, `fare-${f}`]));

/** Reads `content/radio/requests.txt`. */
export function parseRequests(source: string): Remarks {
  const out: Remarks = { ask: [], thanks: [], sulk: [], problems: [] }; let list: Remark[] | null = null;
  source.split(/\r?\n/).forEach((raw, i) => {
    const s = raw.trim(), bad = (text: string): void => void out.problems.push({ row: i + 1, text }); if (!s || s.startsWith('//')) return;
    const head = /^===\s*(ask|thanks|sulk)\s*===$/.exec(s); if (head) { list = out[head[1] as 'ask' | 'thanks' | 'sulk']; return; }
    const [who, want, said, extra = ''] = s.split('|').map((x) => x.trim()), from = /^from ([a-z0-9]+)$/.exec(extra)?.[1];
    if (!list || !said) return bad('write it as: who | want | what they say');
    if (!(FARES as readonly string[]).includes(who)) return bad(`who is one of: ${FARES.join(', ')}`);
    if (!WANTS.includes(want) && !(want === 'any' && list !== out.ask)) return bad(`want is one of: ${WANTS.join(', ')}`);
    if (extra && !(STATIONS as readonly string[]).includes(from ?? '')) return bad(`"${extra}" should be "from" and a station`);
    const [words, ...tags] = said.split(/\s#(?=[a-z])/);
    list.push({ who: who as Fare, want: want as Want, line: toLine('radio-fare', who[0].toUpperCase() + who.slice(1), words, parseTags(tags), CAST), ...(from ? { from: from as StationId } : {}) });
  });
  return out;
}

export interface Dial { on: boolean; station: StationId; volume: number }
export type Remarked = { kind: 'ask' | 'thanks' | 'sulk'; /** Null when they keep it to themselves. */ line: Line | null; want: Want };
/** Seconds they give you before they decide you are not going to. */
export const PATIENCE = 22;

export class Requests {
  private readonly remarks: Remarks; private readonly rng: Rng; private who: Fare | null = null; private due = Infinity;
  private open: { want: Want; was: Dial; until: number } | null = null;
  constructor(remarks: Remarks, rng: Rng) { this.remarks = remarks; this.rng = rng; }
  /** Somebody has got in. About half of them will have something to say about the radio. */
  board(who: Fare, now: number): void { this.who = who; this.open = null; this.due = this.rng.chance(0.5) ? now + this.rng.range(14, 50) : Infinity; }
  alight(): void { this.who = null; this.open = null; this.due = Infinity; }
  /** A passenger with a story has asked, in words of their own. */
  asked(want: Want, dial: Dial, now: number): void { this.open = { want, was: { ...dial }, until: now + PATIENCE }; this.due = Infinity; }
  /** Every so often. `quiet`: nobody is speaking, so this is a good moment. */
  update(dial: Dial, quiet: boolean, now: number): Remarked | null {
    if (this.open) {
      const { want, was, until } = this.open, got = granted(want, was, dial); if (!got && now < until) return null;
      if (!quiet) return null;
      this.open = null; const list = got ? this.remarks.thanks : this.remarks.sulk, mine = list.filter((r) => r.who === this.who && (r.want === want || r.want === 'any')), exact = mine.filter((r) => r.want === want);
      const pick = exact.length ? this.rng.pick(exact) : mine.length ? this.rng.pick(mine) : null;
      return { kind: got ? 'thanks' : 'sulk', want, line: got || this.rng.chance(0.7) ? (pick?.line ?? null) : null };
    }
    if (!this.who || now < this.due || !quiet) return null;
    const can = this.remarks.ask.filter((r) => r.who === this.who && (dial.on ? r.want !== 'on' && r.want !== dial.station && (!r.from || r.from === dial.station) && !(r.want === 'louder' && dial.volume > 0.9) : r.want === 'on' || (STATIONS as readonly string[]).includes(r.want)));
    this.due = Infinity; if (!can.length) return null;
    const r = this.rng.pick(can); this.asked(r.want as Want, dial, now); return { kind: 'ask', want: r.want as Want, line: r.line };
  }
}
function granted(want: Want, was: Dial, is: Dial): boolean {
  if (want === 'off') return !is.on;
  if (want === 'on') return is.on;
  if (want === 'louder') return is.on && is.volume > was.volume + 0.04;
  if (want === 'change') return !is.on || is.station !== was.station;
  return is.on && is.station === want;
}
