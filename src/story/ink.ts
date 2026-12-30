/** A thin, typed layer over the Ink runtime: turns its text into lines, silences and choices, and connects `content/drive.ink` to the game. */
import { Story } from 'inkjs';
import type { Emotion, Line } from '../contracts';
import { parsePause, parseTags, speakerId, splitSpeaker, toLine, type PauseUntil } from './format';
import type { RideScript } from './script';

export type Flag = string | number | boolean;
export type Flags = Record<string, Flag>;
/** Answers to the questions in `content/drive.ink`. */
export interface DriveAnswers {
  did(what: string): boolean; times(what: string): number; took(street: string): boolean; called(): number; gentle(): boolean; day_shift(): boolean; clock(): number; metres_left(): number;
  late(): boolean; lost(): boolean; stuck(): boolean; stopped(): boolean; smooth(): boolean; rough(): boolean; bumps(): number; crashes(): number; mph(): number;
  raining(): boolean; snowing(): boolean; foggy(): boolean; hot(): boolean; dark(): boolean; satnav(): boolean; near(place: string): boolean; on_road(name: string): boolean; been_past(place: string): boolean;
  progress(): number; time_for(seconds: number): boolean; minutes_left(): number; beating_satnav(): boolean; month(): number; going_to(place: string): boolean; aboard(who: string): boolean; fare(): number; winning(goal: string): boolean;
}
export type Order =
  | { kind: 'cue'; id: string; active: boolean }
  | { kind: 'props' | 'where_to'; value: string } | { kind: 'tunnel'; inside: boolean }
  | { kind: 'tip'; pounds: number; why: string } | { kind: 'no_charge'; why: string } | { kind: 'runner' } | { kind: 'leaves'; thing: string } | { kind: 'mess'; howBad: number }
  | { kind: 'reroute'; place: string } | { kind: 'sound' | 'sound_on' | 'sound_off'; name: string } | { kind: 'goal'; text: string } | { kind: 'no_goal'; goal: string } | { kind: 'looks'; who: string; how: string } | { kind: 'gets_in' | 'gets_out'; who: string } | { kind: 'change_weather'; weather: string };

export interface StepChoice { call?: boolean; index: number; text: string; silence: boolean; action: boolean; timer: number | null }
export type Step =
  | { kind: 'line'; line: Line; hold: boolean; again: boolean } | { kind: 'pause'; until: PauseUntil; max: number | null; mood: Emotion | null; /** Whose face, if it says. */ who: string | null; hold: boolean } | { kind: 'bare'; text: string }
  | { kind: 'choices'; choices: StepChoice[] } | { kind: 'end' };
/** The story itself, or something that has butted in on it. */
export type LaneName = 'main' | 'aside';

const QUESTIONS = ['did', 'times', 'took', 'called', 'gentle', 'day_shift', 'clock', 'metres_left', 'late', 'lost', 'stuck', 'stopped', 'smooth', 'rough', 'bumps', 'crashes', 'mph', 'raining', 'snowing', 'foggy', 'hot', 'dark', 'satnav', 'near', 'on_road', 'been_past', 'progress', 'time_for', 'minutes_left', 'beating_satnav', 'month', 'going_to', 'aboard', 'fare', 'winning'] as const satisfies readonly (keyof DriveAnswers)[];
/** Ink prints a run of spaces as one. */
const squeeze = (s: string): string => s.replace(/[ \t]+/g, ' ').trim();
export const isSilence = (text: string): boolean => /^(\.{3,}|…)$/.test(text.trim());

/** Ink's own reader is slow because it looks at every number for a "2.0". Rides almost never have one, so read them the quick way, once each. */
const readInk = (text: string): Record<string, unknown> | string => (/[[,:]\s*-?\d+\.0+\s*[,\]}]/.test(text) ? text : (JSON.parse(text) as Record<string, unknown>));
const parsed = new WeakMap<RideScript, Record<string, unknown> | string>();
const inkOf = (script: RideScript): string => { let v = parsed.get(script); if (v === undefined) parsed.set(script, (v = readInk(script.ink))); return v as string; };

export class InkRide {
  readonly story: Story;
  private readonly header: Set<string>;
  private readonly echo: Record<LaneName, string | null> = { main: null, aside: null };
  private lane: LaneName = 'main';
  constructor(readonly script: RideScript, answers: DriveAnswers, order: (o: Order) => void, seed = 1) {
    const s = (this.story = new Story(inkOf(script)));
    s.state.storySeed = Math.abs(Math.trunc(seed)) % 2147483647;
    // Not "lookahead safe": Ink must ask at the moment the next line is wanted, not one line early.
    for (const q of QUESTIONS) s.BindExternalFunction(q, (...a: unknown[]) => (answers[q] as (...a: unknown[]) => unknown)(...a), false);
    const give = (name: string, make: (...a: never[]) => Order): void => s.BindExternalFunction(name, (...a: unknown[]) => { order(make(...(a as never[]))); return 0; }, false);
    for (const kind of ['props', 'where_to'] as const) give(kind, (value: string) => ({ kind, value: String(value) }));
    give('cue', (id: string, active: boolean) => ({ kind: 'cue', id: String(id), active: !!active }));
    give('tunnel', (inside: boolean) => ({ kind: 'tunnel', inside: !!inside }));
    give('tip', (pounds: number, why: string) => ({ kind: 'tip', pounds: Number(pounds) || 0, why: String(why) }));
    give('no_charge', (why: string) => ({ kind: 'no_charge', why: String(why) }));
    give('runner', () => ({ kind: 'runner' }));
    give('leaves', (thing: string) => ({ kind: 'leaves', thing: String(thing) }));
    give('mess', (howBad: number) => ({ kind: 'mess', howBad: Number(howBad) || 0 }));
    give('reroute', (place: string) => ({ kind: 'reroute', place: String(place) }));
    give('sound', (name: string) => ({ kind: 'sound', name: String(name) }));
    for (const kind of ['sound_on', 'sound_off'] as const) give(kind, (name: string) => ({ kind, name: String(name) }));
    give('goal', (text: string) => ({ kind: 'goal', text: String(text) }));
    give('no_goal', (goal: string) => ({ kind: 'no_goal', goal: String(goal) }));
    give('looks', (who: string, how: string) => ({ kind: 'looks', who: String(who), how: String(how) }));
    give('gets_in', (who: string) => ({ kind: 'gets_in', who: String(who) }));
    give('gets_out', (who: string) => ({ kind: 'gets_out', who: String(who) }));
    give('change_weather', (weather: string) => ({ kind: 'change_weather', weather: String(weather) }));
    this.header = new Set(s.globalTags ?? []);
  }
  private get vars(): Record<string, unknown> { return this.story.variablesState as unknown as Record<string, unknown>; }
  has(name: string): boolean { return this.story.variablesState.GlobalVariableExistsWithName(name); }
  flag(name: string): Flag | undefined { const v = this.has(name) ? this.vars[name] : undefined; return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? v : undefined; }
  setFlags(flags: Flags): void { for (const [k, v] of Object.entries(flags)) if (this.has(k)) this.vars[k] = v; }
  /** The knot the current lane is in, or '' at the top of the file or at a stop. */
  get knot(): string { return (this.story.state.currentPathString ?? '').split('.')[0].replace(/^\d+$/, ''); }
  visits(knot: string): number { return this.story.state.VisitCountAtPathString(knot) ?? 0; }

  /** Which of two spare flows the current interruption runs in, so one can be tried out while another is still talking. */
  private flow = 'aside';
  /** Starts a knot beside the story, which stays exactly where it is. If something is butting in already, that waits until `instead` or `never`. */
  butIn(knot: string): void { this.flow = this.lane === 'aside' && this.flow === 'aside' ? 'again' : 'aside'; this.story.SwitchFlow(this.flow); this.lane = 'aside'; this.echo.aside = null; this.story.ChoosePathString(knot); }
  private drop(flow: string): void { if (this.story.aliveFlowNames?.includes(flow)) this.story.RemoveFlow(flow); }
  /** The new interruption takes over from the old one. */
  instead(): void { this.drop(this.flow === 'aside' ? 'again' : 'aside'); this.story.SwitchFlow(this.flow); }
  /** The new interruption has nothing to say after all: back to the old one. */
  never(): void { const old = this.flow === 'aside' ? 'again' : 'aside'; this.drop(this.flow); this.flow = old; this.story.SwitchFlow(old); this.lane = 'aside'; }
  /** Back to the story. */
  carryOn(): void { this.story.SwitchToDefaultFlow(); this.drop('aside'); this.drop('again'); this.flow = 'aside'; this.lane = 'main'; }
  goTo(knot: string): void { this.story.ChoosePathString(knot); this.echo[this.lane] = null; }

  /** The next thing that happens. Orders given on the way are carried out as they are passed. */
  next(): Step {
    const s = this.story;
    while (s.canContinue) {
      let text = squeeze(s.Continue() ?? '');
      const tags = parseTags((s.currentTags ?? []).filter((t) => !this.header.has(t))), echo = this.echo[this.lane];
      if (!text) continue;
      // The words of the choice just taken come back first. The game shows those itself.
      // ("* Straight on. -> next" puts them on the same row as whatever follows.)
      if (echo !== null) { this.echo[this.lane] = null; if (text.startsWith(echo)) { text = text.slice(echo.length).trim(); if (!text) continue; } }
      const said = splitSpeaker(text), pause = parsePause(said?.words ?? text);
      if (pause) return { kind: 'pause', ...pause, mood: tags.emotion === 'neutral' ? null : tags.emotion, who: said ? speakerId(said.prefix, this.script.cast) : null, hold: tags.hold };
      if (!said) return { kind: 'bare', text };
      return { kind: 'line', line: toLine(this.script.ride.id, said.prefix, said.words, tags, this.script.cast), hold: tags.hold, again: tags.again };
    }
    return this.waiting() ?? { kind: 'end' };
  }
  /** The choices on offer, if the next step is a choice. Has no side effects, so it can be asked while the last line is still being said. */
  waiting(): Extract<Step, { kind: 'choices' }> | null {
    const s = this.story;
    if (s.canContinue || !s.currentChoices.length) return null;
    return { kind: 'choices', choices: s.currentChoices.map((c) => { const silence = isSilence(c.text); return { ...(c.tags?.some((t) => t.trim() === 'call') ? { call: true } : {}), index: c.index, text: squeeze(c.text), silence, action: this.script.actions.includes(squeeze(c.text)), timer: silence ? parseTags(c.tags ?? []).timer ?? null : null }; }) };
  }
  choose(index: number): void {
    const text = squeeze(this.story.currentChoices[index]?.text ?? '');
    // Answers in square brackets are not repeated by Ink.
    this.echo[this.lane] = !text || this.script.actions.includes(text) ? null : text; this.story.ChooseChoiceIndex(index);
  }

  save(): string { return JSON.stringify({ state: this.story.state.toJson(), lane: this.lane, flow: this.flow, echo: this.echo }); }
  load(text: string): void { const v = JSON.parse(text) as { state: string; lane: LaneName; flow?: string; echo: Record<LaneName, string | null> }; const state = readInk(v.state); if (typeof state === 'string') this.story.state.LoadJson(state); else this.story.state.LoadJsonObj(state); this.lane = v.lane; this.flow = v.flow ?? 'aside'; Object.assign(this.echo, v.echo); }
}
