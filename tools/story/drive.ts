/** A stand-in for the cab: enough road, traffic and bad luck to try a ride against, without a map. */
import type { RideTrigger } from '../../src/contracts';
import type { Order } from '../../src/story/ink';
import type { RideDrive } from '../../src/story/runtime';
import { SWITCHES, isReaction, placeInKnot } from '../../src/story/format';
import { waitsIn, type RideScript } from '../../src/story/script';
import { StoryRide } from '../../src/story/runtime';
import { atMinute, bookingMinute, chapter, hutClock, BREAKFAST } from '../../src/game/calendar';
import { beforeWork } from '../../src/game/roster';
import { monthFor, rng } from './random';

export const STYLES = ['smooth', 'rough', 'fast', 'slow', 'lost', 'jam', 'never'] as const;
export type Style = (typeof STYLES)[number];
export type Answers = 'random' | 'nothing' | 'first' | 'late' | number[];

/** Every place a ride cares about, from its compiled words and its header. */
export function placesIn(s: RideScript): { near: string[]; at: string[] } {
  const near = new Set<string>(s.ride.via ?? []), at = new Set<string>();
  for (const u of waitsIn(s)) { if (u.kind === 'near') near.add(u.place); if (u.kind === 'at') at.add(u.place); }
  for (const k of s.knots) { const p = placeInKnot(k); if (p) near.add(p); }
  return { near: [...near], at: [...at] };
}

export class PretendDrive implements RideDrive {
  time = 0; /** 0 to 1 */ road = 0; readonly seconds: number; stoppedFor = 0; there = false; gaveUp = false; /** "Just here is fine." */ anywhere = false; /** Asked to stop. */ pull = 0; /** People are still getting in or out at a stop, and the game would not let the cab go. */ hold = false; /** The story has seen that we pulled up. */ told = true; private halt = 0; private busyFor = 0; private roughFor = 0; private smoothness: number; private nextKnock: number; private nextHalt: number; private estimate = 1; private speed = 0;
  private readonly where = new Map<string, number>(); private readonly stops: { place: string; at: number; done: boolean }[]; private readonly seen = new Set<string>(); private readonly streets: string[];
  /** Where a street fare turned out to be going. */ readonly to: string; readonly r: () => number; readonly weather: { rain: boolean; snow: boolean; fog: boolean; hot: boolean; dark: boolean; nav: boolean };
  /** At the hut: no road at all. */ private readonly parked: boolean;
  constructor(readonly script: RideScript, readonly style: Style, seed: number, readonly send: (t: RideTrigger) => void, sky?: string) {
    if (script.ride.taxiLight) { this.active.delete('taxi-off'); this.active.add('taxi-on'); }
    const r = (this.r = rng(seed)), p = placesIn(script); this.parked = script.kind === 'scene'; if (this.parked) this.there = true; this.streets = script.knots.filter((k) => k.startsWith('on_street_')).map((k) => k.slice(10).replace(/_/g, ' '));
    this.seconds = script.ride.minutes * 60 * (style === 'fast' ? 0.35 + r() * 0.25 : style === 'slow' || style === 'jam' ? 1.3 + r() * 1.2 : 0.75 + r() * 0.5);
    for (const place of p.near) if (r() < 0.8) this.where.set(place, 0.1 + r() * 0.8);
    this.stops = p.at.map((place, i) => ({ place, at: (i + 1) / (p.at.length + 1), done: false }));
    this.smoothness = style === 'rough' || style === 'fast' ? 0.35 : 0.85; this.nextKnock = this.gap(); this.nextHalt = 15 + r() * 25; for (const w of script.ride.passengers) this.people.add(w);
    // A street fare comes out in its own weather, in its own month, on its own side of midnight.
    const when = script.hail?.when, any = <T,>(all: readonly T[] | undefined): T | undefined => (all?.length ? all[Math.floor(r() * all.length)] : undefined), luck = r() < 0.3, is = sky ?? script.ride.weather ?? any(when?.weather); this.months = monthFor(script, Math.max(0, seed - 1)); this.to = any(script.hail?.to) ?? script.ride.dropoff;
    this.weather = { rain: is ? is === 'rain' || is === 'storm' || is === 'drizzle' : luck, snow: is === 'snow', fog: is === 'fog', hot: is === 'heat', dark: script.ride.both ? seed % 2 === 1 : (any(when?.shift) ?? script.ride.shift) === 'night', nav: !script.ride.noNav && r() < 0.5 };
  }
  private actions: Record<string, number> = {};
  private active = new Set(['mirror-down', 'lights-on', 'heat-off', 'taxi-off']);
  private request = '';
  private askedAt = 0;
  private crossing = '';
  times(a: string): number { return a.startsWith('item-') ? Number(this.style === 'smooth') : this.actions[a] ?? 0; }
  did(a: string): boolean { return SWITCHES.includes(a) ? this.active.has(a) : this.times(a) > 0; }
  gentle(): boolean { return this.style === 'smooth' || this.style === 'slow'; }
  metresLeft(): number { return (1 - this.progress()) * this.seconds * 6; }
  dayShift(): boolean { return this.script.scene?.changeover ? this.script.scene.changeover === 'night' : !this.weather.dark; }
  clockMinutes(): number {
    const date = chapter(this.months, this.dayShift() ? 'day' : 'night');
    if (!this.script.scene) {
      const start = this.script.hail ? date.start : bookingMinute(date, this.script.ride.time);
      return atMinute(date, start + this.time / 15).minutes!;
    }
    const time = beforeWork(this.script) ? BREAKFAST : this.script.scene.time;
    const start = hutClock(date, time)?.minutes ?? (this.script.scene.finale ? 0 : this.dayShift() ? 1050 : 220);
    return (start + this.time / 60) % 1440;
  }
  junction(street: string): boolean { return this.crossing === street; }
  /** Give the driver time to react. The lost driver takes another street, the one who never arrives ignores everything. */
  respond(ride: StoryRide): string {
    const p = ride.waitingFor, key = p?.kind === 'action' ? p.action : p && 'street' in p ? p.kind + ' ' + p.street : '';
    if (!key || key !== this.request) { this.request = key; this.askedAt = this.time; return ''; }
    if (!p || this.time - this.askedAt < 1.1 || this.style === 'never' || this.style === 'jam') return '';
    this.askedAt = Infinity;
    const mark = (a: string): void => { this.actions[a] = this.times(a) + 1; };
    if (p.kind === 'junction') this.crossing = p.street;
    if (p.kind === 'turn') { this.crossing = ''; mark('street'); if (this.style !== 'lost') mark('street-' + p.street); }
    if (p.kind === 'action') {
      const i = SWITCHES.indexOf(p.action);
      if (i >= 0) { this.active.delete(SWITCHES[i ^ 1]); this.active.add(p.action); }
      if (p.action === 'brass' && (this.script.ride.month !== 12 || this.times('brass'))) return '';
      mark(p.action);
    }
    return key;
  }
  private gap(): number { return this.style === 'rough' ? 3 + this.r() * 14 : this.style === 'fast' ? 5 + this.r() * 20 : 25 + this.r() * 90; }
  step(dt: number): void {
    const r = this.r; this.time += dt; if (this.parked) return; this.busyFor = Math.max(0, this.busyFor - dt); this.roughFor = Math.max(0, this.roughFor - dt);
    const stop = this.stops.find((s) => !s.done);
    // Match Fare.park. If the cab is already stopped when the passengers
    // give up, there need never be another stretch of moving road.
    if ((this.gaveUp || this.anywhere) && this.stoppedFor > 0.8) this.there = true;
    if (this.there) { this.speed = 0; this.stoppedFor += dt; return; }
    if (this.pull > 0) { this.pull -= dt; this.speed = 0; this.stoppedFor += dt; return; }
    if (this.halt > 0) { this.halt -= dt; this.speed = 0; this.stoppedFor += dt; if (this.stoppedFor > 25 && this.stoppedFor - dt <= 25) this.send({ kind: 'stuck' }); return; }
    if (stop && this.road >= stop.at - 1e-6) { this.speed = 0; this.stoppedFor += dt; if (this.stoppedFor > 2 + r() * 3 && this.people.size > 0 && !this.hold && this.told) stop.done = true; return; }
    this.stoppedFor = 0;
    const wander = this.style === 'lost' ? (Math.sin(this.time / 17) > 0.2 ? -0.4 : 1) : this.style === 'never' ? (this.road > 0.7 ? -1 : 1) : 1;
    if (wander < 0 && r() < dt * 0.06) this.send({ kind: r() < 0.4 ? 'wrong-way' : 'lost' });
    this.road = Math.max(0, this.road + (dt / this.seconds) * wander); this.speed = this.style === 'fast' ? 38 : 21;
    // Once they have had enough, anywhere the cab stops will do.
    if (this.gaveUp && r() < dt / 12) this.there = true;
    if (this.style !== 'never' && this.road >= 1) this.there = true;
    if (stop && this.road > stop.at) this.road = stop.at;
    if (this.late() && r() < dt / 20) this.send({ kind: 'late' });
    if (this.anywhere && r() < dt / 9) this.there = true;
    if ((this.nextHalt -= dt) < 0) { this.send({ kind: 'stop' }); this.halt = this.style === 'jam' ? 10 + r() * 40 : 4 + r() * 16; this.nextHalt = this.style === 'jam' ? 6 + r() * 14 : 15 + r() * 35; }
    if ((this.nextKnock -= dt) < 0) { this.nextKnock = this.gap(); const kind = (['bump', 'bump', 'hard-brake', 'hard-brake', 'near-miss', 'crash', 'savoy', 'red-light', 'speeding', 'hard-corner', 'airborne', 'thunder'] as const)[Math.floor(r() * 12)]; this.send({ kind }); this.roughFor = 28; this.busyFor = kind === 'crash' ? 1.6 : 0.7; this.smoothness = Math.max(0, this.smoothness - 0.06); }
    if (r() < dt / 60 && this.roughFor === 0) this.send({ kind: 'smooth' });
    if (r() < dt / 22) this.send({ kind: r() < 0.5 ? 'left' : 'right' });
    if (r() < dt * 0.3) this.estimate = 0.8 + r() * 0.5;
    for (const place of this.where.keys()) if (!this.seen.has(place) && this.near(place)) { this.seen.add(place); this.send({ kind: 'near', place }); }
    for (const name of this.streets) if (r() < dt / 90) this.send({ kind: 'street', name });
  }
  redirect(place: string): void { if (place === 'here') this.anywhere = true; else { this.there = false; this.road = Math.min(this.road, 0.55); } }
  secondsLeft(): number { if (this.there) return 0; if (this.anywhere) return 6; const next = this.stops.find((s) => !s.done)?.at ?? 1; return Math.max(0, next - this.road) * this.seconds * this.estimate + 1; }
  progress(): number { return Math.min(1, this.road); }
  atKerb(): boolean { return this.there && this.stoppedFor > 0.3; }
  at(place: string): boolean { const s = this.stops.find((x) => x.place === place); return !!s && !s.done && Math.abs(this.road - s.at) < 1e-4 && this.stoppedFor > 0.3; }
  waiting(): boolean { return this.people.size === 0 && this.speed === 0 && !this.there; }
  near(place: string): boolean { const at = this.where.get(place); return at !== undefined && Math.abs(at - this.road) * this.seconds < 7; }
  secondsTo(place: string): number | null { const at = this.where.get(place); return at !== undefined && at > this.road && !this.there ? (at - this.road) * this.seconds * this.estimate : null; }
  ahead(place: string): boolean { const at = this.where.get(place); return at !== undefined && at > this.road; }
  beenPast(place: string): boolean { const at = this.where.get(place); return at !== undefined && at < this.road; }
  onRoad(): boolean { return this.r() < 0.2; }
  busy(): boolean { return this.busyFor > 0; } stopped(): boolean { return this.speed === 0; } stuck(): boolean { return this.stoppedFor > 25; } lost(): boolean { return this.style === 'lost' || this.style === 'never'; }
  /** As in the game: half as long again as it should have taken, and a bit. */ late(): boolean { return this.time > this.script.ride.minutes * 60 * 1.5 + 45; } mph(): number { return this.speed; } comfort(): number { return this.smoothness; } rough(): boolean { return this.roughFor > 0; }
  raining(): boolean { return this.weather.rain; } snowing(): boolean { return this.weather.snow; } foggy(): boolean { return this.weather.fog; } hot(): boolean { return this.weather.hot; } dark(): boolean { return this.weather.dark; } satnav(): boolean { return this.weather.nav; }
  beatingSatnav(): boolean { return this.style !== 'slow' && this.style !== 'jam'; } month(): number { return this.months; } goingTo(place: string): boolean { return this.to === place; }
  private readonly months: number; readonly people = new Set<string>(); aboard(who: string): boolean { return this.people.has(who); } fare(): number { return Math.round(4.4 + this.time / 12); } winning(): boolean { return this.style === 'smooth'; }
}

export interface Heard { at: number; who: string; text: string; emotion: string; id: string; aside: boolean; cut: boolean; part: string; road: number }
export interface Played { flags: ReturnType<StoryRide['flags']>; called: number; /** Where a street fare went. */ to: string; heard: Heard[]; events: { at: number; text: string }[]; problems: string[]; seconds: number; arrivedAt: number; longestQuiet: number; atKerb: number }

/** Plays one ride from getting in to getting out, watching for anything the guide promises cannot happen. */
export function playRide(script: RideScript, o: { next?: RideScript; called?: number; style: Style; seed: number; answers?: Answers; flags?: Record<string, string | number | boolean>; dt?: number; /** Save and load at random moments. */ saves?: boolean; weather?: string }): Played {
  const r = rng(o.seed * 31 + 7), dt = o.dt ?? 0.1, heard: Heard[] = [], events: Played['events'] = [], problems: string[] = [], picks = Array.isArray(o.answers) ? [...o.answers] : [];
  const bad = (t: string): void => { if (!problems.includes(t)) problems.push(t); };
  let ride!: StoryRide;
  const drive = new PretendDrive(script, o.style, o.seed, (t) => { events.push({ at: drive.time, text: t.kind === 'near' ? `near ${t.place}` : t.kind === 'street' ? `on ${t.name}` : t.kind }); ride.trigger(t); }, o.weather);
  const order = (x: Order): void => { if (x.kind === 'gets_in') drive.people.add(x.who); if (x.kind === 'gets_out') drive.people.delete(x.who); if (x.kind === 'reroute') drive.redirect(x.place); events.push({ at: drive.time, text: `~ ${Object.values(x).join(' ')}` }); };
  const options = { drive, called: o.called, seed: o.seed, flags: o.flags, order };
  ride = new StoryRide(script, options);
  let line: string | null = null, started = 0, wanted = 0, arrivedAt = -1, quiet = 0, longest = 0, choosing = 0, waitFor = 0;
  const limit = script.ride.minutes * 60 * 6 + 900, said = new Map<string, number>();
  while (!ride.frame.done) {
    if (drive.time > limit) { bad(`Never ends: still going after ${Math.round(limit / 60)} minutes, in "${ride.part}"`); break; }
    drive.step(dt);
    const action = drive.respond(ride); if (action) events.push({ at: drive.time, text: action });
    if (!drive.gaveUp && drive.time > script.ride.minutes * 60 * 2.5 + 60) { drive.gaveUp = true; events.push({ at: drive.time, text: 'has had enough' }); ride.giveUp(); }
    if (drive.there && arrivedAt < 0) arrivedAt = drive.time; if (!drive.there) arrivedAt = -1;
    if (ride.wantsStop && drive.pull <= 0 && r() < dt / 5) drive.pull = 12;
    try { ride.tick(dt); } catch (e) { bad(`Crashed: ${(e as Error).message}`); break; } drive.hold = ride.atStop !== null; drive.told = ride.stopWanted === null || !drive.at(ride.stopWanted);
    // Loading says the line again from its start. Nobody loads ten times in a minute, so a question that has waited for half of one is left alone and has to get by.
    if (o.saves && !(choosing && wanted > 30) && r() < dt / 6) { const cutting = ride.frame.cut, text = ride.save(), before = JSON.stringify([ride.frame.line?.id, ride.frame.choices.map((c) => c.index), ride.part]); ride = new StoryRide(script, { ...options, saved: text }); const after = JSON.stringify([ride.frame.line?.id, ride.frame.choices.map((c) => c.index), ride.part]); if (!cutting && before !== after) bad(`Loading a save changed the moment: ${before} became ${after}`); events.push({ at: drive.time, text: '(saved and loaded)' }); }
    const f = ride.frame, now = f.line?.id ?? null;
    if (f.cut) { const h = heard.findLast((x) => x.id === now); if (h && !h.cut) { h.cut = true; h.text = f.line!.text; said.set(h.id, (said.get(h.id) ?? 1) - 1); } line = null; continue; }
    if (now !== line) {
      if (line && now && drive.time - started < 0.25 && !o.saves) bad(`Talks over itself: "${heard.at(-1)?.text}" lasted ${(drive.time - started).toFixed(1)}s`);
      if (f.line) {
        const n = (said.get(f.line.id) ?? 0) + 1; said.set(f.line.id, n);
        if (n > 1 && f.line.speaker !== 'you' && f.line.text.split(/\s+/).length > 3 && !o.saves) bad(`Says it twice: "${f.line.text}"`);
        heard.push({ at: drive.time, who: f.line.speaker, text: f.line.text, emotion: f.line.emotion, id: f.line.id, aside: ride.inAside, cut: false, part: ride.part, road: drive.progress() });
        if (ride.part === 'kerb' && !drive.there) bad('Says the kerb part before getting there');
        started = drive.time;
      }
      line = now;
    }
    quiet = f.line || f.choices.length ? 0 : quiet + dt; if (!drive.there) longest = Math.max(longest, quiet);
    if (f.choices.length) {
      if (!choosing) { choosing = 1; wanted = 0; waitFor = o.answers === 'first' || picks.length ? 0.4 : o.answers === 'late' ? 6 + r() * 6 : 0.4 + r() * 4; if (!f.choices.some((c) => c.silence)) bad(`No silent answer among: ${f.choices.map((c) => c.text).join(' / ')}`); }
      wanted += dt;
      if (wanted > 60) { bad('A question waits for ever'); break; }
      if (o.answers !== 'nothing' && wanted > waitFor) {
        const say = f.choices.filter((c) => !c.silence), i = picks.length ? Math.max(1, Math.min(f.choices.length, picks.shift()!)) - 1 : -1;
        ride.choose(i >= 0 ? f.choices[i].index : o.answers === 'first' ? (say[0] ?? f.choices[0]).index : f.choices[Math.floor(r() * f.choices.length)].index); choosing = 0;
      }
    } else choosing = 0;
  }
  if (ride.frame.done) { if (!drive.there) bad('Ends before getting there'); if (script.kind !== 'scene' && !script.ride.next && !ride.cutShort && !heard.some((h) => h.part === 'kerb' || h.part === 'done')) bad('Nothing is said at the kerb'); }
  if (o.next && script.ride.next === o.next.ride.id) {
    const next = playRide(o.next, { ...o, next: undefined, called: ride.called, flags: { ...o.flags, ...ride.flags() }, answers: Array.isArray(o.answers) ? picks : o.answers });
    return { ...next, flags: { ...ride.flags(), ...next.flags }, seconds: drive.time + next.seconds, arrivedAt: drive.time + next.arrivedAt,
      longestQuiet: Math.max(longest, next.longestQuiet), problems: [...problems, ...next.problems],
      heard: [...heard, ...next.heard.map((h) => ({ ...h, at: drive.time + h.at }))],
      events: [...events, { at: drive.time, text: 'saved at the handover' }, ...next.events.map((e) => ({ ...e, at: drive.time + e.at }))] };
  }
  return { flags: ride.flags(), called: ride.called, to: drive.to, heard, events, problems, seconds: drive.time, arrivedAt, longestQuiet: longest, atKerb: arrivedAt < 0 ? 0 : drive.time - arrivedAt };
}
export const reactionsIn = (s: RideScript): string[] => s.knots.filter(isReaction);
