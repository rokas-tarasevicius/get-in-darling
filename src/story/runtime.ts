/**
 * Plays a ride against a real drive.
 *
 * There are two lanes. `main` is the story. `aside` is something the drive has provoked: a bump, a landmark, small talk on a long road.
 * Only one lane ever talks. An aside leaves the story exactly where it was, and the story picks up from there.
 *
 * Fitting the road: the compiler has measured how much talk and how much written silence is left from every knot (`RideScript.pace`).
 * The engine knows how many seconds of road are left. Whatever is over goes into the silences; if there is not enough, they shrink,
 * `time_for()` says no, and in the end the talking finishes at the kerb. Nothing the story needs is ever dropped.
 */
import type { CharacterId, Emotion, Line, Ride, RideRuntime, RideTrigger, StoryFrame } from '../contracts';
import { SWITCHES, BEAT, hash, isReaction, speakingTime, triggerKnot, type PauseUntil } from './format';
import { InkRide, type DriveAnswers, type Flags, type LaneName, type Order, type Step, type StepChoice } from './ink';
import type { Left, RideScript } from './script';

/** What the story needs to know about the drive, asked whenever it matters. The game answers from the sim. */
export interface RideDrive {
  times?(action: string): number; did?(action: string): boolean; junction?(street: string): boolean;
  gentle?(): boolean; clockMinutes?(): number; dayShift?(): boolean; metresLeft?(): number;
  /** Seconds of road left, at the pace the cab is really making, to the next place the story has to stop: a stop on the way, or the drop-off. */ secondsLeft(): number;
  /** 0 to 1 of the whole trip. */ progress(): number;
  /** Standing where they get out. */ atKerb(): boolean;
  /** Already parked at the next intermediate stop, before the story caught up. */
  atNextStop?(): boolean;
  /** Standing at a place on the way. */ at(place: string): boolean; /** Waiting at a stop for somebody to come back: there is no road to fit. */ waiting(): boolean;
  /** Close enough to look at. */ near(place: string): boolean;
  /** The road left goes by it. */ ahead(place: string): boolean; /** Seconds until we are by it, or null if the road left does not go there. */ secondsTo(place: string): number | null;
  beenPast(place: string): boolean; onRoad(name: string): boolean;
  /** Both hands full: sliding, spinning, just hit something. */ busy(): boolean;
  stopped(): boolean; stuck(): boolean; lost(): boolean; late(): boolean; mph(): number;
  /** The whole ride so far, 0 to 1. */ comfort(): number;
  /** Something rough happened in the last half minute. */ rough(): boolean;
  raining(): boolean; snowing(): boolean; foggy(): boolean; hot(): boolean; dark(): boolean; satnav(): boolean; /** On the way to being there sooner than the sat-nav said. */ beatingSatnav(): boolean; month(): number; /** The drop-off is this place, or this kind of place. */ goingTo(place: string): boolean;
  aboard(who: string): boolean; /** Pounds on the meter. */ fare(): number; /** That goal is going well, or went well. */ winning(goal: string): boolean;
}
export interface RideOptions {
  drive: RideDrive; called?: number; seed?: number; /** Flags earlier rides left. */ flags?: Flags; /** From `save()`. */ saved?: string | null;
  /** Real length of a recorded line, in seconds. */ duration?: (line: Line) => number | undefined;
  /** 1 is normal; 1.4 gives people longer to read and to answer. */ slow?: number; /** Never run out of time to answer. */ patient?: boolean; /** How fast the time to answer runs just now, 1 for real time. */ haste?: () => number;
  /** Tips, sounds, lost property and the rest, at the moment they happen. */ order?: (o: Order) => void;
}

interface Pause { start?: number; until: PauseUntil; max: number | null; waited: number; /** Of that, with the cab standing still. */ parked?: number; /** Nothing may break it. */ hold: boolean; /** Nothing comes in here either: it lies between an answer and its reply, or after a line marked #hold. */ tight?: boolean }
interface Lane {
  at: 'ready' | 'line' | 'pause' | 'choice' | 'end'; /** Quiet to keep before the next step. */ gap: number; /** Fetched but not started. */ next: Step[];
  line: Line | null; left: number; total: number; hold: boolean; you: boolean;
  pause: Pause | null; choices: StepChoice[]; timer: number | null; full: number | null; picked: number | null; /** Lines said since the last answer. */ lines: number; /** Nothing comes between the last thing and the next line: it was marked #hold, or it was the driver's answer, in words or in the driving, or the breath inside a joke. */ tight?: boolean;
}
interface Waiting { knot: string; sudden: boolean; weight: number; left: number; /** Still worth saying while the cab is by it. */ place?: string; street?: string }
interface State {
  calls?: number; lastAction?: { action: string; done: boolean }; turn?: { street: string; entries: number; taken: number };
  time: number; main: Lane; aside: Lane | null; /** What the aside is. */ asideKnot: string; asideSudden: boolean;
  queue: Waiting[]; played: Record<string, number>; dry: Record<string, number>; /** When each kind of knock was last felt, and when it began. */ felt?: Record<string, number>; since?: Record<string, number>; lastAside: number; mainLines: number;
  /** A line of the story that was cut off and will be said again. */ cut: { line: Line; hold: boolean } | null;
  /** Showing the chopped-off words for a moment. */ chop: { line: Line; left: number } | null;
  said: string[]; quiet: number; held: number; lulls: number;
  knot: string; /** The last point in the story the pace table knows, and the written silence kept since. */ mark: string; quietUsed: number; /** The last thing anybody said. */ last: string;
  /** Past the first gate; past the second. */ arriving: boolean; kerb: boolean; /** Going through `arriving` without saying it, because the cab is already there. */ skim: boolean; givenUp: boolean; /** They gave up before a place the story needs, so it ends where they get out. */ short: boolean; done: boolean;
  /** Pulled up somewhere on the way, and people still have to get in or out: this many times, and it is this long since the last. */ stop?: { place: string; doors: number; idle: number } | null;
  bumps: number; crashes: number; moods: Record<CharacterId, Emotion>; moodAge: Record<CharacterId, number>; lastSpeaker: string;
}
const newLane = (): Lane => ({ at: 'ready', gap: 0, next: [], line: null, left: 0, total: 0, hold: false, you: false, pause: null, choices: [], timer: null, full: null, picked: null, lines: 0 });

const SUDDEN: Partial<Record<RideTrigger['kind'], number>> = { crash: 9, 'near-miss': 7, 'hard-brake': 6, 'hard-corner': 5, bump: 5 };
/** How much each trigger matters and how many seconds it stays worth mentioning. */
const SOFT: Partial<Record<RideTrigger['kind'], [weight: number, keeps: number]>> = {
  near: [4, 9], street: [4, 9], savoy: [5, 5], 'red-light': [5, 6], 'wrong-way': [5, 6], speeding: [4, 8], airborne: [6, 4], thunder: [3, 5], left: [3, 3], right: [3, 3], stop: [2, 6], late: [4, 40], lost: [4, 25], stuck: [3, 20], smooth: [2, 25], progress: [3, 20],
};
const LASTING: readonly Emotion[] = ['asleep', 'drunk', 'high', 'sick'];
const SLOW_TO_FADE: readonly Emotion[] = ['sad', 'cry', 'scared', 'tired', 'angry'];
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
/** A pause written as 1 or 2 is timing, not room for somebody else. */
const beat = (p: Pause): boolean => p.until.kind === 'seconds' && p.until.seconds !== BEAT && p.until.seconds <= 2;
/** The longest written pause that still belongs to what was said before it. */
const PART = 6;
/** Waits for a stretch of road: time standing still does not count against them. */
const ROAD: readonly PauseUntil['kind'][] = ['near', 'last', 'progress', 'junction'];
/** What nobody can do at a red light. That long is not held against them; whoever goes on standing there does not want to. */
const MOVING = /^(left|right|brake|bump|crash|near-miss|airborne|speeding|red-light|wrong-way|taxi-lane|tunnel|(near|street)-.+)$/, RED = 45;
/** Turning round on the spot can be done from standing still. Nobody does it in the middle of a queue, so there is a little patience, but not a whole red light. */
const SPIN = 10;
const forgiven = (u: PauseUntil): number => (ROAD.includes(u.kind) ? Infinity : u.kind === 'action' && u.action === 'savoy' ? SPIN : u.kind === 'turn' || (u.kind === 'action' && MOVING.test(u.action)) ? RED : 0);
/** What the driver does about these is an answer, too, and the next line is the reply to it. */
const ASKED: readonly PauseUntil['kind'][] = ['junction', 'turn', 'action'];
/** Asked for here and now, with nothing to look for first: whoever is waiting for it does not chat, or it sounds as if they had never asked. */
const NOW = /^(savoy|stop|horn|brass|button|brake|(mirror|lights|heat|taxi)-.+)$/;
const wordsIn = (s: string): number => s.split(/\s+/).filter(Boolean).length;
/** Short enough that people really do say it twice: "No." "What?" */
const TINY = 3;
/** Over before anybody could cut it off. */
const SHORT = 5;
/** Bumping is over when nothing has been felt for this many seconds. */
const CALM = 6;
/** How long a sudden one stays worth saying. */
const FRESH = 1.4;
/** Share of a line after which nobody breaks it off: all of it has been on the screen since the first word, so the end of a joke has been read by then. Only what was cut before this is said again. */
const TOLD = 0.5;
const SAVE_VERSION = 1;
const NONE: readonly StepChoice[] = [];

export class StoryRide implements RideRuntime {
  readonly ride: Ride;
  /** Approach lines that the cab beat to the door. */
  readonly skipped: Line[] = [];
  readonly frame: StoryFrame = { line: null, choices: [], timer: null, done: false, timerFull: null, cut: false, moods: {}, revision: 0 };
  private ink: InkRide; private readonly o: RideOptions; private readonly drive: RideDrive; private s: State; private said: Set<string>; private open: readonly StepChoice[] = NONE;

  constructor(readonly script: RideScript, o: RideOptions) {
    this.ride = script.ride; this.o = o; this.drive = o.drive;
    this.ink = this.fresh();
    this.s = { time: 0, main: newLane(), aside: null, asideKnot: '', asideSudden: false, queue: [], played: {}, dry: {}, lastAside: -99, mainLines: 0, cut: null, chop: null, said: [], quiet: 0, held: 0, lulls: 0, knot: '', mark: '', quietUsed: 0, last: '', arriving: false, kerb: false, skim: false, givenUp: false, short: false, done: false, bumps: 0, crashes: 0, moods: {}, moodAge: {}, lastSpeaker: this.ride.passengers[0] ?? '' };
    this.s.main.gap = script.kind === 'scene' ? 0.3 : 1.2; // They sit down first.
    this.s.kerb = script.kind === 'scene'; // No road to fit, and nothing to butt in.
    if (o.flags) this.ink.setFlags(o.flags);
    if (o.saved) this.load(o.saved);
    this.said = new Set(this.s.said);
    this.show();
  }

  private fresh(): InkRide { return new InkRide(this.script, this.answers(), (order) => { if (this.s?.stop && (order.kind === 'gets_in' || order.kind === 'gets_out')) { this.s.stop.doors--; this.s.stop.idle = 0; } this.o.order?.(order); }, this.o.seed ?? 1); }

  // ---- What Ink may ask

  private answers(): DriveAnswers {
    const d = (): RideDrive => this.drive, smoothGoal = this.ride.goals.find((g) => g.kind === 'smooth');
    return {
      did: (a) => this.s.lastAction?.action === a && !SWITCHES.includes(a) ? this.s.lastAction.done : d().did?.(a) ?? false,
      times: (a) => d().times?.(a) ?? 0, took: (street) => this.took(street), called: () => this.called,
      gentle: () => d().gentle?.() ?? false, clock: () => Math.floor(d().clockMinutes?.() ?? 0), day_shift: () => d().dayShift?.() ?? this.ride.shift === 'day', metres_left: () => Math.round(d().metresLeft?.() ?? 0),
      late: () => d().late(), lost: () => d().lost(), stuck: () => d().stuck(), stopped: () => d().stopped(), mph: () => Math.round(d().mph()),
      smooth: () => d().comfort() >= (smoothGoal?.kind === 'smooth' ? smoothGoal.min : 0.65), rough: () => d().rough(), bumps: () => this.s.bumps, crashes: () => this.s.crashes,
      raining: () => d().raining(), snowing: () => d().snowing(), foggy: () => d().foggy(), hot: () => d().hot(), dark: () => d().dark(), satnav: () => d().satnav(),
      near: (p) => d().near(p), on_road: (n) => d().onRoad(n), been_past: (p) => d().beenPast(p), progress: () => Math.round(d().progress() * 100),
      time_for: (seconds) => this.roomFor(Number(seconds)), minutes_left: () => Math.round(Math.min(5999, d().secondsLeft()) / 60),
      beating_satnav: () => d().beatingSatnav(), month: () => d().month(), going_to: (p) => d().goingTo(p), aboard: (w) => d().aboard(w), fare: () => d().fare(), winning: (g) => d().winning(g),
    };
  }

  // ---- Fitting the road

  /** Talk and written silence still to come before the story next has to wait for the cab. */
  private rest(): Left { const p = this.script.pace[this.s.mark] ?? { talk: 0, quiet: 0 }; return { ...p, quiet: Math.max(0, p.quiet - this.s.quietUsed) }; }
  /** Seconds the `arriving` part needs. */
  private lead(): number { const p = this.script.pace.arriving ?? { talk: 0, quiet: 0 }; return (p.talk + p.quiet * 0.6) * this.slow; }
  private get slow(): number { return this.o.slow ?? 1; }
  /** Seconds of road left over once everything that must be said has been. */
  private spare(): number { const r = this.rest(); return Math.min(3600, this.drive.secondsLeft()) - (this.s.arriving || r.stop ? 0 : this.lead()) - r.talk * this.slow; }
  /** The same, up to the next landmark the story wants to be at. Null if there is none, or the road does not go there. */
  private spareToSight(): { seconds: number; quiet: number } | null { const n = this.script.pace[this.s.mark]?.near, t = n ? this.drive.secondsTo(n.place) : null; return n && t !== null ? { seconds: t - n.talk * this.slow, quiet: Math.max(0, n.quiet - this.s.quietUsed) } : null; }
  private hurry(): boolean { return !this.s.kerb && (this.drive.atKerb() || this.s.givenUp); }
  /** How long a silence written as `seconds` lasts on this road. */
  private stretched(p: Pause, seconds: number): number {
    if (this.s.kerb || this.drive.waiting()) return seconds;
    if (this.hurry()) return seconds * 0.35;
    let f = (this.spare() + p.waited) / Math.max(seconds, this.rest().quiet); const sight = this.spareToSight();
    // Not so long that we are over the bridge before anybody mentions it.
    if (sight) f = Math.min(f, (sight.seconds + p.waited) / Math.max(seconds, sight.quiet));
    return seconds * clamp(f, 0.4, seconds <= 2 ? 1 : seconds <= 3 ? 1.5 : 2.4);
  }
  private gapAfter(line: Line, you: boolean): number {
    const end = line.text.trim();
    if (/[—–-]$/.test(end)) return 0.04;
    const base = you ? 0.3 : /(\.{3}|…)$/.test(end) ? 0.8 : /\?$/.test(end) ? 0.45 : 0.34;
    if (this.s.kerb) return base;
    if (this.hurry() || this.spare() < 0) return Math.min(base, 0.22);
    const lines = Math.max(1, this.rest().talk / 3.6), sight = this.spareToSight();
    return base + clamp(Math.min(this.spare() - this.rest().quiet * 2.4, sight ? sight.seconds - sight.quiet * 2.4 : Infinity) / lines, 0, 1.1);
  }
  private roomFor(seconds: number): boolean { const sight = this.spareToSight(); return !this.s.givenUp && !this.drive.atKerb() && this.spare() - this.rest().quiet * 0.6 > seconds && (!sight || sight.seconds - sight.quiet * 0.5 > seconds); }
  private lengthOf(line: Line): number {
    const real = this.o.duration?.(line);
    // The voice says when it is finished; this is only the longest we wait for it.
    if (real !== undefined && real > 0) return real + 0.25;
    return (speakingTime(line.text, line.emotion) + (line.speaker === 'narrator' ? 1 : 0)) * this.slow;
  }

  // ---- The clock

  tick(dt: number): void {
    const s = this.s;
    if (s.done || !(dt > 0)) return;
    s.time += dt; s.quiet += dt;
    if (s.queue.length) { const talking = s.aside !== null && s.asideSudden; for (const q of s.queue) { if (!(q.sudden && talking) && !this.waitsFor(q, s.aside ?? s.main)) q.left -= dt; if (q.left <= 0 && ((q.place && this.drive.near(q.place)) || (q.street && this.drive.onRoad(q.street)))) q.left = 0.5; } s.queue = s.queue.filter((q) => q.left > 0); }
    for (const who in s.moodAge) { const age = (s.moodAge[who] += dt), m = s.moods[who]; if (!m || LASTING.includes(m)) delete s.moodAge[who]; else if (age > (SLOW_TO_FADE.includes(m) ? 14 : 3)) { delete s.moodAge[who]; s.moods = { ...s.moods, [who]: 'neutral' }; } }
    if (s.chop) { s.quiet = 0; s.chop.left -= dt; if (s.chop.left > 0) return; s.chop = null; }
    if (s.aside && s.main.pause) s.main.pause.waited += dt;
    if (s.short && !s.aside) { this.windUp(dt); this.show(); return; }
    this.advance(s.aside ? 'aside' : 'main', dt);
    // The business at a stop is over when everybody has got in or out who is going to, or the story has moved on to something that needs the road.
    if (s.stop) {
      const p = s.main.pause?.until;
      // A timed beat still belongs to this stop. A long exchange before
      // somebody gets out is progress, even when nobody opens a door.
      if (s.main.line || s.main.choices.length || p?.kind === 'exactly') s.stop.idle = 0;
      else if (!this.drive.waiting()) s.stop.idle += dt;
      if (s.stop.doors <= 0 || s.stop.idle > 45 || s.givenUp || s.arriving ||
          (p && p.kind !== 'seconds' && p.kind !== 'exactly' && !(p.kind === 'at' && p.place === s.stop.place))) s.stop = null;
    }
    if (!s.done) this.butIn();
    this.show();
  }

  /** The end of a story that will never get where it was going: finish the sentence, say so, get out. */
  private windUp(dt: number): void {
    const s = this.s, l = s.main; if (l.at === 'line') { l.left -= dt; if (l.left > 0) return; l.line = null; }
    l.at = 'end'; l.choices = []; const last = s.queue.find((q) => q.knot === 'gives_up'); s.queue = last ? [last] : [];
    if (last && this.start(last)) return; if (this.drive.atKerb()) { s.done = true; s.queue = []; }
  }
  private advance(name: LaneName, dt: number): void {
    const s = this.s;
    for (let guard = 0; guard < 400; guard++) {
      const lane = name === 'aside' ? s.aside : s.main;
      if (!lane) return;
      switch (lane.at) {
        case 'line': {
          s.quiet = 0; lane.left -= dt; dt = 0;
          // Answers come up while the last words are still being said, so a quick player can answer at once.
          if (!lane.choices.length && lane.left < 1.1 && !lane.you) { const w = this.ink.waiting(); if (w && !s.skim) this.offer(lane, w.choices); }
          if (lane.left > 0) return;
          this.finish(lane, name);
          break;
        }
        case 'choice': {
          if (lane.picked === null && lane.timer !== null && !this.o.patient && !this.drive.busy()) { lane.timer -= dt * (this.o.haste?.() ?? 1); dt = 0; if (lane.timer <= 0) lane.picked = (lane.choices.find((c) => c.silence) ?? lane.choices[lane.choices.length - 1]).index; }
          if (lane.picked === null) return;
          this.answer(lane);
          break;
        }
        case 'pause': {
          const p = lane.pause!;
          p.waited += dt; if (this.drive.stopped()) p.parked = Math.min((p.parked ?? 0) + dt, forgiven(p.until)); dt = 0;
          if (!this.over(p, name)) return;
          if (name === 'main' && p.until.kind === 'seconds') s.quietUsed += p.until.seconds;
          if (name === 'main' && p.until.kind === 'at') { const mark = `@${p.until.place}`, n = this.script.pace[mark]?.doors ?? 0; if (n && this.drive.at(p.until.place)) s.stop = { place: p.until.place, doors: n, idle: 0 }; this.reach(mark); }
          if (p.until.kind === 'gate' && p.until.gate === 'arriving') { s.arriving = true; s.knot = 'arriving'; this.reach('arriving'); s.skim = this.drive.atKerb() || s.givenUp; }
          if (p.until.kind === 'gate' && p.until.gate === 'kerb') { s.kerb = true; s.knot = 'kerb'; this.reach('kerb'); s.queue = []; }
          lane.tight = p.hold || !!p.tight || beat(p) || ASKED.includes(p.until.kind); lane.pause = null; lane.at = 'ready'; lane.gap = 0;
          break;
        }
        case 'ready': {
          if (lane.gap > 0) { lane.gap -= dt; dt = 0; if (lane.gap > 0) return; }
          // Hold the next line while the driver has their hands full, but not for ever.
          if (!s.skim && !s.kerb && this.drive.busy() && s.held < 6) { s.held += dt || 1 / 60; return; }
          s.held = 0;
          const fetched = lane.next.length > 0, step = lane.next.shift() ?? this.ink.next();
          if (name === 'main') {
            this.note();
            // A landmark or a grumble may go first, when it would not split a question from its answer.
            if (!fetched && step.kind === 'line' && !lane.tight && this.breather() && this.fits(4)) { const soft = this.pick(false); if (soft && this.start(soft)) { lane.next.unshift(step); return; } }
          }
          if (!this.begin(lane, name, step)) return;
          break;
        }
        case 'end': return;
      }
    }
    throw new Error(`${this.ride.id}: stuck in "${s.knot}"`);
  }

  /** Starts a step. False when there is nothing more to do in this lane this tick. */
  private begin(lane: Lane, name: LaneName, step: Step): boolean {
    const s = this.s;
    switch (step.kind) {
      case 'bare': case 'line': {
        const line: Line = step.kind === 'line' ? step.line : { id: `${this.ride.id}.narrator.${hash(step.text)}`, speaker: 'narrator', text: step.text, emotion: 'neutral' };
        const cut = s.cut?.line.id === line.id;
        if (s.skim) { if (!s.givenUp) this.skipped.push(line); return true; }
        if (!cut && this.said.has(line.id) && !(step.kind === 'line' && step.again) && (name === 'aside' || wordsIn(line.text) > TINY)) return true;
        this.say(lane, line, step.kind === 'line' && step.hold, false);
        return true;
      }
      case 'pause': {
        if (s.skim && step.until.kind === 'gate') s.skim = false;
        if (s.skim) return true;
        if (step.mood) this.mood(step.who ?? s.lastSpeaker, step.mood);
        const u = step.until;
        if (u.kind === 'junction' || (u.kind === 'turn' && s.turn?.street !== u.street)) s.turn = { street: u.street, entries: this.drive.times?.('street') ?? 0, taken: this.drive.times?.('street-' + u.street) ?? 0 };
        lane.pause = { ...(u.kind === 'action' ? { start: this.drive.times?.(u.action) ?? 0 } : {}), until: step.until, max: step.max, waited: 0, hold: step.hold, tight: lane.tight && (u.kind === 'seconds' || u.kind === 'exactly') && u.seconds <= PART }; lane.at = 'pause';
        return true;
      }
      case 'choices': {
        if (s.skim) { this.ink.choose((step.choices.find((c) => c.silence) ?? step.choices[step.choices.length - 1]).index); return true; }
        this.offer(lane, step.choices); lane.at = 'choice';
        return true;
      }
      case 'end': {
        lane.at = 'end';
        if (name === 'aside') this.endAside(); else { s.done = true; s.queue = []; }
        return false;
      }
    }
  }
  private say(lane: Lane, line: Line, hold: boolean, you: boolean): void {
    const s = this.s;
    const long = you ? clamp(0.45 + wordsIn(line.text) * 0.17, 0.7, 2.4) : this.lengthOf(line);
    lane.line = { ...line, duration: Math.round(long * 100) / 100 }; lane.hold = hold; lane.you = you; lane.at = 'line'; lane.choices = []; lane.timer = lane.full = lane.picked = null;
    lane.total = lane.left = long;
    s.quiet = 0;
    if (!you && line.speaker !== 'narrator') { this.mood(line.speaker, line.emotion); if (!line.via) s.lastSpeaker = line.speaker; }
  }
  private finish(lane: Lane, name: LaneName): void {
    const s = this.s, line = lane.line!;
    lane.gap = this.gapAfter(line, lane.you); lane.tight = lane.hold || lane.you; lane.line = null; lane.lines = lane.you ? 0 : lane.lines + 1;
    if (!lane.you) { this.said.add(line.id); if (s.cut?.line.id === line.id) s.cut = null; if (name === 'main') { s.mainLines++; this.reach(line.id); } }
    lane.you = false; lane.at = lane.choices.length ? 'choice' : 'ready';
  }
  private offer(lane: Lane, choices: StepChoice[]): void {
    const spoken = choices.filter((c) => !c.silence), quiet = choices.find((c) => c.silence);
    lane.choices = choices; lane.picked = null;
    lane.full = lane.timer = !quiet ? 45 : (quiet.timer ?? clamp(4.5 + spoken.reduce((n, c) => n + wordsIn(c.text), 0) * 0.32, 7, 13)) * this.slow;
    if (!spoken.length) lane.picked = choices[0].index;
  }
  private answer(lane: Lane): void {
    const s = this.s, c = lane.choices.find((x) => x.index === lane.picked)!;
    if (c.call && !c.silence) s.calls = this.called + 1;
    this.ink.choose(c.index);
    lane.choices = []; lane.timer = lane.full = lane.picked = null; lane.lines = 0; lane.at = 'ready'; lane.gap = 0.15; lane.tight = true;
    if (!c.silence && !c.action) this.say(lane, { id: `${this.ride.id}.you.${hash(c.text)}`, speaker: 'you', text: c.text, emotion: 'neutral' }, false, true);
  }
  private mood(who: string, m: Emotion): void { if (!who) return; if (this.s.moods[who] !== m) this.s.moods = { ...this.s.moods, [who]: m }; if (m === 'neutral') delete this.s.moodAge[who]; else this.s.moodAge[who] = 0; }
  /** Keeps track of which knot the story is in, for fitting the road. */
  private note(): void { const s = this.s, k = this.ink.knot; if (k && k !== s.knot && !isReaction(k) && k in this.script.pace && k !== 'arriving' && k !== 'kerb' && !s.arriving) { s.knot = k; this.reach(k); } }
  /** The story has got to a point the pace table knows. Spare lines are not in it, so they change nothing. */
  private reach(mark: string): void { if (mark in this.script.pace) { this.s.mark = mark; this.s.quietUsed = 0; } }

  /** A pilot can read the answer key. It never goes into the player's choices. */
  get correctCall(): number | undefined { return this.open.find((c) => c.call)?.index; }
  get called(): number { return this.s.calls ?? this.o.called ?? 0; }
  get waitingFor(): PauseUntil | undefined { return (this.s.aside ?? this.s.main).pause?.until; }
  private took(street: string): boolean {
    const t = this.s.turn;
    return (this.drive.times?.('street-' + street) ?? 0) > (t?.street === street ? t.taken : 0);
  }
  private over(p: Pause, name: LaneName): boolean {
    const d = this.drive, u = p.until, w = p.waited, driven = w - (p.parked ?? 0), hurry = this.hurry();
    switch (u.kind) {
      // Inside an interruption nothing is stretched: there is no road to fill.
      case 'seconds': return w >= (name === 'aside' ? u.seconds : u.seconds === BEAT ? u.seconds * (hurry ? 0.5 : 1) : this.stretched(p, u.seconds));
      case 'last': return (d.metresLeft?.() ?? Infinity) <= u.metres || hurry || driven >= (p.max ?? 180);
      case 'exactly': return this.s.givenUp || w >= u.seconds;
      case 'junction': {
        // The junction may already be behind us by the time the passenger
        // speaks. Don't wait another minute for a turn while parked at the
        // next stop. Only actual street entries count towards took().
        if (!d.junction?.(u.street) && !this.took(u.street) && !hurry && !d.atNextStop?.() && driven < (p.max ?? 90)) return false;
        // Streets we crossed while waiting for the junction aren't the driver's answer.
        if (this.s.turn) this.s.turn.entries = d.times?.('street') ?? 0;
        return true;
      }
      case 'turn': return this.took(u.street) || (d.times?.('street') ?? 0) > (this.s.turn?.entries ?? 0) || hurry || !!d.atNextStop?.() || driven >= (p.max ?? 25);
      case 'action': {
        const done = SWITCHES.includes(u.action) ? !!d.did?.(u.action) : (d.times?.(u.action) ?? 0) > (p.start ?? 0);
        if (!done && driven < (p.max ?? 15) && !this.s.givenUp) return false;
        this.s.lastAction = { action: u.action, done };
        return true;
      }
      case 'near': return d.near(u.place) || (w > 0.8 && (hurry || !d.ahead(u.place))) || driven > (p.max ?? 150);
      case 'at': return ((d.at(u.place) || d.atKerb()) && w > 0.4) || this.s.givenUp || w > (p.max ?? 900);
      // Even if that much road has gone already, somebody has to breathe.
      case 'progress': return hurry || (d.progress() * 100 >= u.at && w > 1.2) || driven > (p.max ?? 180);
      case 'stopped': return (d.stopped() && w > 0.4) || hurry || w > (p.max ?? 30);
      case 'pull-over': return (d.stopped() && w > 0.4) || hurry || w > (p.max ?? 25);
      case 'moving': return !d.stopped() || hurry || w > (p.max ?? 30);
      case 'gate': return u.gate === 'kerb' ? d.atKerb() && w > (this.s.quiet > 0.7 ? 0 : 0.5) : this.hurry() || d.secondsLeft() <= this.lead() + 2.5;
    }
  }

  // ---- The drive butting in

  trigger(t: RideTrigger): void {
    const s = this.s;
    if (t.kind === 'bump') s.bumps++;
    if (t.kind === 'crash') s.crashes++;
    const sudden = SUDDEN[t.kind], soft = SOFT[t.kind], knot = triggerKnot(t);
    // A wall is felt as bumps and as crashes in turn. Said once, it is not said again while the wall is still there, unless it gets worse: only when it has been quiet for a while in between.
    const wall = t.kind === 'bump' || t.kind === 'crash' ? 'wall' : t.kind, was = s.felt?.[wall];
    if (sudden) { (s.felt ??= {})[wall] = s.time; if (was === undefined || s.time - was >= CALM) (s.since ??= {})[wall] = s.time; }
    if (s.done || s.kerb || s.arriving && sudden === undefined) return;
    if (!knot || !this.script.knots.includes(knot)) return;
    const last = s.played[knot], dry = s.dry[knot], from = s.since?.[wall] ?? 0;
    if (sudden && [knot, ...(t.kind === 'bump' ? ['on_crash'] : [])].some((k) => (s.played[k] ?? -1) >= from)) return;
    if ((last !== undefined && s.time - last < (sudden ? 14 : 30)) || (dry !== undefined && s.time - dry < 12)) return;
    const q = s.queue.find((x) => x.knot === knot), left = sudden ? FRESH : soft?.[1] ?? 10;
    if (q) q.left = left; else s.queue.push({ knot, sudden: !!sudden, weight: sudden ?? soft?.[0] ?? 3, left, ...(t.kind === 'near' ? { place: t.place } : t.kind === 'street' ? { street: t.name } : {}) });
  }
  /** Nobody is in the middle of anything: at least two lines since the last answer, and the last line was not a question or cut short. */
  private breather(): boolean { const s = this.s; return s.main.lines >= 2 && s.mainLines >= 3 && s.time - s.lastAside > 14 && !this.asking; }
  private get asking(): boolean { return this.s.last.length > 0 && !/[.!…"”']$/.test(this.s.last); }
  /** There is road enough for something of about this many seconds. */
  private fits(seconds: number): boolean { return !this.hurry() && this.spare() > seconds; }
  private pick(sudden: boolean, not?: string): Waiting | null { let best: Waiting | null = null; for (const q of this.s.queue) if (q.sudden === sudden && q.knot !== not && (!best || q.weight > best.weight || (q.weight === best.weight && q.left < best.left))) best = q; return best; }

  /** In the middle of a line that may be cut off: not one we must hear, not one that was cut off already, not a handful of words, not only just begun, not half over, and not down a phone, where nobody felt the bump. */
  private canCut(l: Lane): boolean { return this.loose(l) && !this.told(l) && l.total - l.left > 0.25; }
  /** The kind of line that may be cut off at all. */
  private loose(l: Lane): boolean { return l.at === 'line' && !l.hold && !l.you && !l.line?.via && wordsIn(l.line!.text) > SHORT && this.s.cut?.line.id !== l.line!.id && !l.choices.length; }
  private told(l: Lane): boolean { return l.total - l.left >= l.total * TOLD; }
  /** Felt too late in a line to cut it off: the remark waits for the end of it, and is as fresh then as it was. */
  private waitsFor(q: Waiting, l: Lane): boolean { return q.sudden && this.loose(l) && this.told(l) && this.during(q, l); }
  /** Between two things that belong together: nobody gets a word in. */
  private closed(l: Lane): boolean { const p = l.pause; return l.at === 'ready' ? !!l.tight : l.at === 'pause' && !!p && (p.hold || !!p.tight || beat(p)); }
  /** What was felt before a line began does not cut it off: whoever let it go by then lets it go. */
  private during(q: Waiting, l: Lane): boolean { return FRESH - q.left <= l.total - l.left + 0.01; }
  private butIn(): void {
    const s = this.s, m = s.main;
    if (s.kerb || s.skim || s.done) return;
    if (s.short) return;
    if (s.aside) {
      // A crash does not wait for small talk to finish. But the way back to the story is not small talk.
      const now = s.asideSudden || s.asideKnot === 'gives_up' || s.asideKnot === 'resume' ? null : this.pick(true);
      if (now && !this.closed(s.aside) && (s.aside.at !== 'line' || (this.canCut(s.aside) && this.during(now, s.aside)))) this.start(now);
      return;
    }
    if ((!s.queue.length && m.at !== 'pause') || this.closed(m)) return;
    const now = this.pick(true), enough = s.queue.find((q) => q.knot === 'gives_up');
    if (enough && m.at !== 'line' && m.at !== 'choice') { if (this.start(enough)) return; }
    if (now && s.time - s.lastAside > (now.weight >= 9 ? 2 : 7) && (m.at !== 'line' || (this.canCut(m) && this.during(now, m))) && this.start(now)) return;
    if (m.at !== 'pause' || s.time - s.lastAside < 3) return;
    const p = m.pause!, asked = p.until.kind === 'action' && NOW.test(p.until.action);
    const soft = this.pick(false, asked ? 'on_stuck' : undefined), long = p.until.kind !== 'seconds' || this.stretched(p, p.until.seconds) - p.waited > 3.5;
    if (soft && long && p.waited > 0.8 && s.quiet > 0.8 && this.fits(3) && this.start(soft)) return;
    // The road is longer than the story: spare small talk, with plenty of quiet between.
    const open = !asked && p.until.kind !== 'seconds' && p.until.kind !== 'stopped' && p.until.kind !== 'moving' && p.until.kind !== 'pull-over';
    if (open && !s.givenUp && this.script.knots.includes('lull') && s.quiet > 14 + Math.min(4, s.lulls) * 9 && this.fits(14) && s.time - (s.dry.lull ?? -99) > 30) { if (this.start({ knot: 'lull', sudden: false, weight: 0, left: 1 })) s.lulls++; }
  }
  /** Tries to begin an aside. If it has nothing (new) to say or do, nobody is interrupted. */
  private start(q: Waiting): boolean {
    const s = this.s, old = s.aside, steps: Step[] = []; let stale = false, ready = false;
    s.queue = s.queue.filter((x) => x !== q);
    this.ink.butIn(q.knot);
    for (let n = 0; n < 200; n++) {
      const step = this.ink.next();
      if (step.kind === 'end') break;
      if (step.kind === 'line' && this.said.has(step.line.id) && !step.again) { stale = true; steps.length = 0; continue; }
      // Answers to a question that has been asked before make no sense on their own.
      if (step.kind === 'choices' && stale) break;
      steps.push(step);
      if (step.kind !== 'pause') { ready = true; break; }
    }
    // A face pulled in silence is something to see, too.
    if (!ready && !steps.some((x) => x.kind === 'pause' && x.mood)) { if (old) this.ink.never(); else this.ink.carryOn(); s.dry[q.knot] = s.time; return false; }
    if (old) { this.ink.instead(); if (old.line) { this.chop(old.line, 1 - old.left / old.total); this.said.add(old.line.id); } }
    const m = s.main;
    if (!old && m.at === 'line') {
      const line = m.line!;
      this.chop(line, 1 - m.left / m.total); s.cut = { line, hold: m.hold };
      m.line = null; m.choices = []; m.timer = m.full = m.picked = null; m.at = 'ready'; m.gap = 0.25;
      m.next.unshift({ kind: 'line', line, hold: m.hold, again: false });
    }
    s.aside = { ...newLane(), next: steps, gap: q.sudden ? 0.06 : 0.3 };
    s.asideKnot = q.knot; s.asideSudden = q.sudden; s.played[q.knot] = s.time;
    return true;
  }
  /** Shows how far they got, for a moment. */
  private chop(line: Line, heard: number): void { const words = line.text.split(/\s+/), upTo = clamp(Math.ceil(words.length * heard), 1, words.length); this.s.chop = { line: { ...line, text: `${words.slice(0, upTo).join(' ').replace(/[.,;:!?—-]+$/, '')}—` }, left: 0.22 }; }
  private endAside(): void {
    const s = this.s;
    this.ink.carryOn();
    s.aside = null; s.lastAside = s.time;
    if (s.asideSudden && s.cut) {
      s.asideSudden = false;
      // "Anyway. As I was saying."
      if (this.script.knots.includes('resume') && this.start({ knot: 'resume', sudden: false, weight: 0, left: 1 })) { s.aside!.gap = 0.7; return; }
      s.main.gap = 0.9;
    } else s.main.gap = Math.max(s.main.gap, s.asideKnot === 'resume' ? 0.35 : 0.6);
  }

  // ---- For the game and the page

  choose(index: number): void {
    const lane = this.s.aside?.choices.length ? this.s.aside : this.s.main;
    if (this.s.done || lane.picked !== null || !lane.choices.some((c) => c.index === index)) return;
    lane.picked = index; this.show();
  }
  /** The voice has finished, or the player skipped it. Pass the line's id and a late call can never skip the wrong line. */
  lineDone(id?: string): void { const lane = this.s.aside ?? this.s.main; if (!this.s.chop && lane.at === 'line' && (id === undefined || lane.line?.id === id)) lane.left = Math.min(lane.left, 0.0001); }
  /** The passenger has had enough and wants to get out wherever the cab next stops. The ending still plays there. */
  giveUp(): void {
    const s = this.s; if (s.givenUp || s.kerb || s.done) return; s.givenUp = true;
    // A robbery needs its pub. If the story was still on its way to somewhere, it stops here; otherwise it finishes wherever they get out.
    s.short = !this.ride.next && this.o.called === undefined && !s.arriving && (s.main.pause?.until.kind === 'at' || !!this.script.pace[s.mark]?.stop);
    if (this.script.knots.includes('gives_up')) s.queue.push({ knot: 'gives_up', sudden: false, weight: 99, left: 90 });
  }
  /** Told to get out, here and now. Whatever is being said breaks off, and the last word is theirs. False when they have none, or have had it already. */
  putOut(): boolean {
    const s = this.s, m = s.main; if (s.givenUp || s.done || !this.script.knots.includes('gives_up')) return false;
    const said = (s.aside ?? m).at === 'line' ? s.aside ?? m : null; if (said?.line && !said.you) this.chop(said.line, 1 - said.left / said.total);
    if (s.aside) { s.asideSudden = false; s.cut = null; this.endAside(); }
    m.line = m.pause = null; m.choices = []; m.timer = m.full = m.picked = null; m.next = []; m.at = 'end';
    s.givenUp = s.short = true; s.stop = null; s.queue = [{ knot: 'gives_up', sudden: false, weight: 99, left: 90 }]; this.show(); return true;
  }
  /** They got out before the story was over, because it needed a place we never reached. */
  get cutShort(): boolean { return this.s.short; }
  /** They gave up on the driver before they got there. */
  get hadEnough(): boolean { return this.s.givenUp; }
  flags(): Flags { return Object.fromEntries(this.script.keeps.flatMap((k) => { const v = this.ink.flag(k); return v === undefined ? [] : [[k, v]]; })); }
  /** Which part of the ride the story is in. */
  get part(): 'road' | 'arriving' | 'kerb' | 'done' { const s = this.s; return s.done ? 'done' : s.kerb ? 'kerb' : s.arriving ? 'arriving' : 'road'; }
  /** What is being said was provoked by the drive, not part of the story. */
  get inAside(): boolean { return this.s.aside !== null; }
  /** In the middle of something nothing may break: a held line, a measured silence, or the breath between two of them. */
  get held(): boolean { const m = this.s.main; return m.at === 'line' ? m.hold : m.at === 'pause' ? m.pause!.hold : m.at === 'ready' && !!m.tight; }
  /** Everything has been said and they are only waiting to get there. */
  get idle(): boolean { const m = this.s.main; return !this.s.aside && m.at === 'pause' && m.pause!.until.kind === 'gate'; }
  /** The place the story is waiting to stop at, if any. */
  get stopWanted(): string | null { const p = this.s.main.pause; return p?.until.kind === 'at' ? p.until.place : null; }

  /** The stop on the way where people are still getting in or out, if any. The cab should not leave. */
  get atStop(): string | null { return this.s.stop?.place ?? null; }

  /** In words, for logs. */
  debug(): string { const s = this.s, l = s.aside ?? s.main; return `story in ${this.part} "${s.knot}", ${s.aside ? `aside ${s.asideKnot}` : 'main'} ${l.at}${l.pause ? ` ${JSON.stringify(l.pause.until)} for ${l.pause.waited.toFixed(0)}s` : ''}${l.line ? ` "${l.line.text.slice(0, 30)}"` : ''}, given up ${s.givenUp}, held ${s.held.toFixed(1)}`; }
  /** They have asked the driver to stop. */
  get wantsStop(): boolean { return (this.s.aside ?? this.s.main).pause?.until.kind === 'pull-over' && !this.drive.stopped(); }

  private show(): void {
    const s = this.s, f = this.frame, lane = s.aside ?? s.main, asked = s.aside?.choices.length ? s.aside : s.main;
    const line = s.chop ? s.chop.line : lane.line, cut = s.chop !== null, open = asked.picked === null ? asked.choices : NONE;
    if (line !== f.line || cut !== f.cut || open !== this.open || s.done !== f.done || s.moods !== f.moods) {
      f.line = line; f.cut = cut; f.done = s.done; f.moods = s.moods; f.revision = (f.revision ?? 0) + 1;
      if (open !== this.open) { this.open = open; f.choices = open.map((c) => (c.silence ? { index: c.index, text: '', silence: true } : { index: c.index, text: c.text, ...(c.action ? { action: true } : {}) })); }
      if (line && !lane.you && !cut) s.last = line.text;
    }
    const timed = open.length > 0 && !this.o.patient; f.timer = timed ? asked.timer : null; f.timerFull = timed ? asked.full : null;
  }

  save(): string { this.s.said = [...this.said]; return JSON.stringify({ v: SAVE_VERSION, id: this.ride.id, hash: this.script.hash, ink: this.ink.save(), flags: this.flags(), state: this.s }); }
  /** Goes back to where `save()` left off. If the words have changed since, starts again from the top of the same part, keeping the flags. */
  private load(text: string): void {
    try {
      const v = JSON.parse(text) as { v: number; id: string; hash: string; ink: string; flags: Flags; state: State };
      if (v.id !== this.ride.id || v.v !== SAVE_VERSION || !v.state?.main || !Array.isArray(v.state.said)) return;
      if (v.hash === this.script.hash) {
        this.ink.load(v.ink); this.s = v.state;
        // Voices cannot start half way, so a line that was being said is said again.
        for (const lane of [this.s.main, this.s.aside]) if (lane?.at === 'line') lane.left = lane.total;
        this.s.chop = null;
        // Nobody gives up on a ride in two halves any more, but an old save may say so, and then nothing waits for a stop.
        if (this.ride.next || this.o.called !== undefined) { this.s.givenUp = false; this.s.queue = this.s.queue.filter((q) => q.knot !== 'gives_up'); }
        return;
      }
      this.ink.setFlags(v.flags);
      const knot = v.state.kerb ? 'kerb' : v.state.arriving ? 'arriving' : v.state.knot;
      if (knot && this.script.knots.includes(knot)) this.ink.goTo(knot);
    } catch { this.ink = this.fresh(); this.ink.setFlags(this.o.flags ?? {}); /* A damaged save: the ride starts again from the beginning. */ }
  }
}
