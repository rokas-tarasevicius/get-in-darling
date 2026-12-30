/**
 * What goes out, and exactly when. No sound in here: times go in and a running order comes out, so it can be played for a week in a test.
 * Times are seconds on the radio's own clock, which only runs while the game does. The game's clock decides what is suitable, never how long a second is.
 */
import type { Clock, P2, WeatherPreset } from '../../contracts';
import { hashString, createRng, type Rng } from '../../sim/rng';
import { CUT_IN, GAP, type Step, type TalkItem } from './format';
import { HOLD } from './sfx';
import { PLACES, type Station } from './stations';
import { tideAt } from './tide';

export interface Track {
  id: string; station: string; title: string; by: string; file: string; seconds: number;
  /** People may talk over the record until here, and again from here on. */ intro: number; outro: number;
  /** For mixing one into the next: tempo, and where the first downbeat is. */ bpm?: number; beat?: number; /** Where somebody is singing. */ sung?: [number, number][];
}
/** The station's own few seconds of music. Starts every jingle, and is the whole of one until somebody has recorded the words. */
export interface Sting { id: string; station: string; file: string; seconds: number; /** When the tune has made its point and a voice can come in on top. */ speak: number }
export interface World { clock: Pick<Clock, 'month' | 'day' | 'weekday' | 'minutes'>; weather: WeatherPreset; flags: Readonly<Record<string, unknown>>; at: P2; /** Passengers are in the middle of something. Nobody on the radio starts talking. */ busy: boolean }
export interface Cue { at: number; until: number; step: Exclude<Step, { kind: 'pause' }> | { kind: 'sting'; sting: Sting } }
export interface RecordSegment { kind: 'record'; key: number; track: Track; at: number; until: number; /** Seconds into the file. */ from: number; rate: number; fadeIn: number; fadeOut: number; /** The moment people may start talking over its ending. */ over: number }
export interface TalkSegment { kind: 'talk'; key: number; item: TalkItem; at: number; until: number; cues: Cue[] }
export type Segment = RecordSegment | TalkSegment;
/** What this player has already heard, by item id with the station in front. Goes in the save. */
export type Heard = Record<string, number>;

/** How far ahead the running order is made. Long enough to fetch and decode a record, short enough to change its mind. */
export const AHEAD = 11;
/** Until somebody has recorded the words of a jingle it is the same few seconds of music every time. Seconds before it may come round again: once every other minute it soon gets on anybody's nerves. */
const TUNE_AGAIN = 300;
/** Bars two records share when one is mixed into the next, and how far a record may be sped up to do it. */
const MIX_BARS = 8, PITCH = 0.065;
const between = (n: number, [from, to]: readonly [number, number]): boolean => (from <= to ? n >= from && n < to : n >= from || n < to);

/** Whether an item may go out now. */
export function fits(x: TalkItem, w: World, heard: Heard): boolean {
  // The last shift of the year runs past midnight, and it is still December until everybody has gone home.
  const c = x.when, k = w.clock, month = k.month === 1 && k.day === 1 && k.minutes < 720 ? 12 : k.month;
  if (x.once && heard[`${x.station}.${x.id}`]) return false;
  if (x.after && !heard[`${x.station}.${x.after}`]) return false;
  if (c.months && !c.months.includes(month)) return false;
  if (c.days && !(k.day >= c.days[0] && k.day <= c.days[1])) return false;
  if (c.weekdays && !c.weekdays.includes(k.weekday)) return false;
  if (c.hours && !between(k.minutes / 60, c.hours)) return false;
  if (c.weather && !c.weather.includes(w.weather)) return false;
  if (c.tide && !c.tide.includes(tideAt(k))) return false;
  if (c.near) { const p = PLACES[c.near.place]; if (!p || Math.hypot(p.x - w.at.x, p.z - w.at.z) > c.near.metres) return false; }
  return (c.needs ?? []).every((f) => { const m = /^(!?)([a-z0-9_]+)(?:=(.+))?$/.exec(f); return !!m && (m[3] !== undefined ? String(w.flags[m[2]]) === m[3] : !!w.flags[m[2]] === !m[1]); });
}
/** How badly an item wants to be heard now: this month's story first, then things that are only true today, then the rest. */
function urgency(x: TalkItem): number {
  const w = x.when;
  if (w.near || w.needs) return 30;
  if (x.once) return w.months ? 40 : 12;
  if (w.weather || w.tide) return 5;
  if (w.hours && (w.hours[1] - w.hours[0] + 24) % 24 < 8 && (w.hours[1] - w.hours[0]) % 24 !== 0) return 3;
  return w.months ? 2 : 1;
}

export interface ProgrammeOptions { station: Station; items: readonly TalkItem[]; tracks: readonly Track[]; stings?: readonly Sting[]; seed: number; heard: Heard; /** How long an item's line lasts, or null when nobody has recorded it (the item is then left out). */ seconds: (step: Extract<Step, { kind: 'line' }>) => number | null; /** When its bare tune was last on, from a running order that was thrown away. */ tuneAt?: number }

/** No two segments ever share a key, whatever station they are on. */
let keys = 0;

export class Programme {
  segments: Segment[] = [];
  private readonly rng: Rng; private readonly o: ProgrammeOptions; private slot = 0; private turn = 0;
  /** The turn each record and item last went out. */ private readonly used = new Map<string, number>();
  /** This station's, one of them, for the whole session. */ private readonly sting: Sting | undefined;
  private nextTalk = 0; private met = false; private wasBusy = false; /** They have not said who they are yet. */ private shy = false; private toldStory = false;
  /** What time it is, and when the station's tune was last on with nobody saying anything over it. */ private now = 0; tuneAt: number;
  constructor(o: ProgrammeOptions) { this.o = o; this.tuneAt = o.tuneAt ?? -Infinity; this.rng = createRng(hashString(o.station.id, o.seed)); this.sting = o.stings?.length ? this.rng.pick(o.stings) : undefined; this.met = Object.keys(o.heard).some((k) => k.startsWith(`${o.station.id}.`)); }

  /** Called several times a second for the station you are listening to. */
  plan(now: number, w: World): void {
    this.now = now;
    this.segments = this.segments.filter((s) => s.until > now - 1);
    if (w.busy) this.hush(now); else if (this.wasBusy) this.comeBack(now);
    this.wasBusy = w.busy;
    const live = this.segments.some((s) => s.until > now + 0.4);
    if (!live) this.join(now, w);
    for (let guard = 0; guard < 60 && this.horizon() < now + AHEAD; guard++) if (!this.extend(w, now)) break;
    if (this.o.station.style === 'mix') this.talkOver(now, w);
  }
  /** A recording is late. That talk waits for it, and so does everything after, unless the records never stop. */
  slip(key: number, by: number): void {
    const i = this.segments.findIndex((s) => s.key === key), first = this.segments[i], mix = this.o.station.style === 'mix'; if (first?.kind !== 'talk' || (mix && this.wheel(first))) return;
    for (const s of mix ? [first] : this.segments.slice(i)) { s.at += by; s.until += by; if (s.kind === 'record') s.over += by; else for (const q of s.cues) { q.at += by; q.until += by; } }
  }
  /** A passenger has started: forget any talk that has not begun, and whatever was going to follow it. */
  private hush(now: number): void {
    const i = this.segments.findIndex((s) => s.kind === 'talk' && s.at > now + 0.1);
    if (i < 0) return;
    this.segments = this.o.station.style === 'mix' ? this.segments.filter((s) => s.kind === 'record' || s.at <= now + 0.1) : this.segments.slice(0, i);
  }
  /** They have got out. The driver is alone, which is what a radio is for: fade the record and say something. */
  private comeBack(now: number): void {
    if (this.o.station.style === 'mix') { this.nextTalk = Math.min(this.nextTalk, now + 5); return; }
    this.segments = this.segments.filter((s) => s.at <= now + 0.1);
    const r = this.lastRecord(); if (r && r.over > now + 22) { r.over = now + 9.5; r.until = now + 13; r.fadeOut = 5; }
  }
  /** Switching on. Nobody hears a record from the start unless they are lucky, but they should not wait long for a voice either. */
  private join(now: number, w: World): void {
    const s = this.o.station, t = this.pickTrack();
    this.segments = [];
    if (s.style === 'mix') { if (t) { const bar = t.bpm ? 240 / t.bpm : 2, from = (t.beat ?? 0) + bar * this.rng.int(2, Math.max(2, Math.floor((t.outro - (t.beat ?? 0)) / bar / 2))); this.record(t, now, { from, fadeIn: 0.04 }); } this.nextTalk = now + (this.met ? this.rng.range(5, 14) : 1.2); this.shy = !this.met; }
    // The first time ever, they say who they are straight away.
    else if (!this.met && !w.busy) { this.slot = 0; const j = this.pick(s.clock[0] as TalkItem['kind'][], w); if (j) { this.slot = 1; this.talk(j, now + 0.25); } else if (t) this.record(t, now, { fadeIn: 0.04 }); }
    else if (t) { const left = this.rng.range(8, 20); this.record(t, now, { from: Math.max(0, t.outro - left), fadeIn: 0.04 }); }
    this.met = true;
  }
  /** When the next decision takes effect. */
  private horizon(): number {
    const s = this.last(); if (!s) return -Infinity;
    return s.kind === 'talk' ? s.until : s.over;
  }
  private last(): Segment | undefined { return this.o.station.style === 'mix' ? this.lastRecord() : this.segments.at(-1); }
  private lastRecord(): RecordSegment | undefined { return this.segments.findLast((s): s is RecordSegment => s.kind === 'record'); }

  private extend(w: World, now: number): boolean {
    const { station } = this.o;
    if (station.style === 'mix') { const t = this.pickTrack(); if (!t) return false; this.mix(t); return true; }
    for (let i = 0; i < station.clock.length; i++) {
      const slot = station.clock[this.slot % station.clock.length]; this.slot++;
      if (slot === 'record') {
        const t = this.pickTrack(); if (!t) continue;
        const intro = w.busy ? null : this.pick(['track'], w, (x) => x.track === t.id);
        if (intro) this.talk(intro, this.voiceAt(now));
        this.record(t, this.recordAt(t, now)); return true;
      }
      if (w.busy) continue;
      const x = this.pick(slot, w); if (!x) continue;
      this.talk(x, this.voiceAt(now));
      if (x.track) { const t = this.o.tracks.find((r) => r.id === x.track); if (t) this.record(t, this.recordAt(t, now)); }
      return true;
    }
    const t = this.pickTrack(); if (!t) return false;
    this.record(t, this.recordAt(t, now)); return true;
  }
  /** The next moment somebody can speak. */
  private voiceAt(now: number): number {
    const s = this.last(); if (!s) return now + 0.2;
    if (s.kind === 'talk') return s.until + (s.item.kind === 'jingle' ? 0.3 : this.rng.range(0.55, 0.95));
    return s.over + (this.o.station.talksOverEndings ? 0.35 : 0.6);
  }
  /** When a record starts: under the last words if it has a beginning to talk over, and never on top of the one before. */
  private recordAt(t: Track, now: number): number {
    const s = this.last(), r = this.lastRecord(); if (!s) return now + 0.05;
    const clear = r ? r.until - (this.o.station.talksOverEndings ? Math.min(2.5, (r.until - r.at) * 0.1) : -0.5) : -Infinity;
    if (s.kind === 'record') return clear;
    const under = this.o.station.talksOverEndings ? Math.min(t.intro, (s.until - s.at) * 0.75, 9) : -0.45;
    return Math.max(s.until - under, clear);
  }
  private record(track: Track, at: number, o: Partial<Pick<RecordSegment, 'from' | 'rate' | 'fadeIn' | 'fadeOut'>> = {}): RecordSegment {
    const from = o.from ?? 0, rate = o.rate ?? 1, s: RecordSegment = { kind: 'record', key: ++keys, track, at, from, rate, until: at + (track.seconds - from) / rate, fadeIn: o.fadeIn ?? 0.01, fadeOut: o.fadeOut ?? 0.05, over: at + ((this.o.station.talksOverEndings ? track.outro : track.seconds) - from) / rate };
    this.used.set(track.id, ++this.turn); this.segments.push(s); return s;
  }
  private talk(item: TalkItem, at: number): TalkSegment | null {
    const cues = this.cues(item, at); if (!cues) return null;
    const s: TalkSegment = { kind: 'talk', key: ++keys, item, at, until: Math.max(...cues.map((c) => c.until)), cues };
    this.used.set(item.id, ++this.turn); this.segments.push(s); if (this.bare(cues)) this.tuneAt = at; return s;
  }
  private bare(cues: readonly Cue[]): boolean { return cues.length === 1 && cues[0].step.kind === 'sting'; }
  /** Lays an item out in time. Null if it cannot be spoken yet. */
  cues(item: TalkItem, at: number): Cue[] | null {
    const out: Cue[] = [], sting = item.kind === 'jingle' ? this.sting : undefined; let t = at, before: Step['kind'] | null = null;
    if (sting) { out.push({ at, until: at + sting.seconds, step: { kind: 'sting', sting } }); t += sting.speak; }
    for (const step of item.steps) {
      if (step.kind === 'pause') t += step.seconds;
      else {
        const len = step.kind === 'line' ? this.o.seconds(step) : HOLD[step.sound]; if (len === null) return sting ? out.slice(0, 1) : null;
        if (step.kind === 'line' && before === 'line') t += step.cutsIn ? CUT_IN : GAP;
        out.push({ at: t, until: t + len, step }); t += len;
      }
      before = step.kind;
    }
    return out.length ? out : null;
  }

  /** Drops the next record in on the beat. If the tempos are too far apart it just cuts, on the one. */
  private mix(t: Track): void {
    const r = this.lastRecord(); if (!r) return;
    const out = r.over, ratio = r.track.bpm && t.bpm ? (r.track.bpm * r.rate) / t.bpm : 0;
    if (Math.abs(ratio - 1) <= PITCH) {
      const bars = (MIX_BARS * 240) / (r.track.bpm! * r.rate), share = Math.min(bars, r.until - out);
      this.record(t, out - (t.beat ?? 0) / ratio, { rate: ratio, fadeIn: share * 0.75 }); r.until = out + share; r.fadeOut = share * 0.6;
    } else { r.until = Math.min(r.until, out + 0.02); r.fadeOut = 0.02; this.record(t, out - (t.beat ?? 0)); }
  }
  /** Voices over a mix: every so often, in the places nobody is singing. */
  private talkOver(now: number, w: World): void {
    if (w.busy) { this.nextTalk = Math.max(this.nextTalk, now + 4); return; }
    const s = this.o.station, talking = this.segments.findLast((x) => x.kind === 'talk');
    if (this.nextTalk > now + AHEAD - 5 || (talking && talking.until > now - 0.5)) return;
    const x = this.pick(s.clock[this.slot++ % s.clock.length] as TalkItem['kind'][], w) ?? this.pick(['link', 'jingle', 'advert'], w); if (!x) { this.nextTalk = now + 20; return; }
    const cues = this.cues(x, 0)!, len = Math.max(...cues.map((c) => c.until)), from = Math.max(now + 0.6, this.nextTalk); let best = from, least = Infinity;
    for (let at = from; at < from + (this.shy ? 0.1 : 14); at += 0.5) { const over = this.singing(at, at + len) + (at - from) * 0.04; if (over < least - 0.01) { least = over; best = at; } }
    const spoken = this.talk(x, best)!, wheel = this.wheel(spoken); this.shy = false;
    // "Pull it up!" The record on the deck is spun back, and goes on again from the top.
    if (wheel) {
      const r = this.segments.findLast((g): g is RecordSegment => g.kind === 'record' && g.at < wheel.at);
      if (r) { this.segments = this.segments.filter((g) => g.kind === 'talk' || g.at <= r.at); r.until = Math.min(r.until, wheel.at + 0.04); r.fadeOut = 0.03; this.record(r.track, spoken.until + 0.12 - (r.track.beat ?? 0), { rate: r.rate }); }
    }
    this.nextTalk = spoken.until + (x.kind === 'jingle' ? this.rng.range(8, 16) : this.rng.range(...(s.every ?? [16, 34])));
  }
  private wheel(t: TalkSegment): Cue | undefined { return t.cues.find((c) => c.step.kind === 'sound' && c.step.sound === 'rewind'); }
  /** Seconds of singing between two moments. */
  private singing(a: number, b: number): number {
    let n = 0;
    for (const s of this.segments) if (s.kind === 'record') for (const [p, q] of s.track.sung ?? []) { const from = s.at + (p - s.from) / s.rate, to = s.at + (q - s.from) / s.rate; n += Math.max(0, Math.min(b, to, s.until) - Math.max(a, from, s.at)); }
    return n;
  }

  /** One of the two or so that have waited longest, so the order is never the same twice and nothing comes round too soon. */
  private pickTrack(): Track | null {
    const { tracks } = this.o; if (!tracks.length) return null;
    const waiting = tracks.map((t) => ({ t, last: this.used.get(t.id) ?? -this.rng() })).sort((a, b) => a.last - b.last);
    return this.rng.pick(waiting.slice(0, Math.max(1, Math.round(tracks.length * 0.4)))).t;
  }
  private pick(kinds: readonly TalkItem['kind'][], w: World, also: (x: TalkItem) => boolean = () => true): TalkItem | null {
    // This month's story can go out in any turn but the jingle's, whatever kind of thing it is. It goes first, but never twice running: it needs something ordinary next to it.
    const { items, heard } = this.o, open = kinds[0] !== 'jingle' && kinds[0] !== 'track', story = (x: TalkItem): boolean => x.once && !!x.when.months;
    const can = items.filter((x) => (kinds.includes(x.kind) || (open && story(x))) && fits(x, w, heard) && also(x) && ((c) => c && !(this.now - this.tuneAt < TUNE_AGAIN && this.bare(c)))(this.cues(x, 0)));
    // Nothing comes round again until plenty of other things have been on. If you tuned away from the story, it tries again sooner.
    const waited = (x: TalkItem): number => this.turn - (this.used.get(x.id) ?? -99), rested = can.filter((x) => waited(x) > (x.once ? 2 : Math.min(24, items.length * 0.5))), any = rested.length ? rested : can.filter((x) => waited(x) > 9);
    const now = open ? any.filter((x) => story(x) !== this.toldStory) : any, from = now.length ? now : any; if (!from.length) return null;
    const weights = from.map((x) => urgency(x) / (1 + (heard[`${x.station}.${x.id}`] ?? 0)) ** 2);
    let r = this.rng() * weights.reduce((a, b) => a + b, 0), i = 0; while (i < from.length - 1 && (r -= weights[i]) > 0) i++;
    if (open) this.toldStory = story(from[i]); return from[i];
  }
}
