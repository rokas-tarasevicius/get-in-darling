/** One fare, from an arm in the air to a door closing. The story engine does the talking; this does everything else. */
import type { CabProp, CabInput, Line, RideGoal, SimWorld, WeatherPreset } from '../contracts';
import { cabKit } from '../contracts';
import { propsOf, StoryRide, parseGoal, slug, stopsIn, type Flags, type Order, type RideScript } from '../story';
import { elapsedMinute } from '../sim/clock';
import { shiftMinutes, type Half } from './calendar';
import { Goals, type GoalView, type GoalsState } from './goals';
import type { FareOutcome } from './life';
import { Senses, type SensesState } from './senses';
import { bookingVia } from './booking';
import { watchList, type Places } from './places';
import { newMeter, owed, runMeter, usualFare, type MeterState } from './tariff';
import { Trip, atLights, clamp, crow, inQueue, kerbSide, legTo, type Leg, type TripState } from './trip';
import { compare, satnavSeconds, type Comparison, type Said } from './satnav';

export type FarePhase = 'waiting' | 'boarding' | 'riding' | 'leaving' | 'over';
export interface Spot { x: number; z: number; heading: number; edge: number; t: number; name: string; place: string }
export interface FarePlan { kind: 'story' | 'street'; script: RideScript | null; people: string[]; from: Spot; to: string; via: string[]; /** Afraid to lose the cab: runs to it, also when a walk would do. */ keen?: boolean }
export interface Reason { text: string; pence: number }
export interface Receipt {
  kind: 'story' | 'street'; id: string; title: string; people: string[]; from: string; to: string; outcome: FareOutcome; /** Why nobody paid, when nobody did. */ why: string; fare: number; extras: number; tip: number; reasons: Reason[]; goals: GoalView[]; metres: number; /** Real seconds from their door closing to pulling up. */ seconds: number; tariff: 1 | 2 | 3;
  left: string[]; mess: number; /** Cleaning, and fines while they were aboard. */ costs: { text: string; pence: number }[]; /** Filled in by the game: 000217, and when they got out. */ number: string; at: { month: number; day: number; weekday: number; minutes: number }; /** Dashboard minutes the trip took. */ minutes: number; /** What the sat-nav said, on story fares. */ satnav: Comparison | null; comfort: number; wrongTurns: number;
  /** On paper, with the cab standing still while it is read: every story, and the first fare anybody ever has. Everything else is a slip in passing. */ printed?: boolean;
}
interface FirstHalf { id: string; title: string; flags: Flags; called: number; goals: GoalView[]; metres: number; wrongTurns: number; noNav?: boolean; satnav?: string }
export interface FareState { taxiLight?: boolean; cues?: Record<string, boolean>; first?: FirstHalf; props?: readonly CabProp[]; hidden?: string; darkRequested?: boolean; plan: Omit<FarePlan, 'script'>; /** The words, by name: they are not in the save. */ script: string | null; phase: FarePhase; clock: number; people: string[]; story: string | null; trip: TripState | null; senses: SensesState | null; goals: GoalsState | null; meter: MeterState | null; reasons: Reason[]; left: string[]; mess: number; outcome: FareOutcome; deadline: number | null; /** What the sat-nav said. */ said: Said; expected: number; there: boolean; kerbGap: number; anywhere: boolean; /** Pulled up here on the way. */ stoppedAt?: string | null; boardedAt: number; seed: number; weather: WeatherPreset; forced: number; took: number; patient: number; /** What they are asking for now. */ aims: RideGoal[]; humming: string[]; why: string; /** The slip has their address on it. */ told?: boolean }

export interface FareOptions { luggage?: (word: string) => number; next?: (id: string) => RideScript | undefined; checkpoint?: () => void; whereTo?: (value: string) => void; world: SimWorld; places: Places; half: Half; flags: Flags; seed: number; satnav: () => boolean; duration?: (line: Line) => number | undefined; slow: () => number; patient: () => boolean; haste?: () => number; sound: (name: string, on?: boolean) => void; looks: (who: string, how: string) => void; weather: (w: string) => void; /** Something went wrong in a script. The fare goes on. */ trouble: (what: string) => void; /** They have had enough and want to get out, anywhere. */ enough: () => void; /** Somebody got out at a stop: off they go down the pavement. */ off?: (ped: number) => void; peds?: number[] }

const BOARD = 2.4, LEAVE = 2.2, DOOR = 1.5, /** Seconds the back door takes to swing open. */ SWING = 0.5, REACH = 26, /** Straight past it, in metres: "here is fine". */ PAST = 62, HOLD_INPUT: Partial<CabInput> = { throttle: 0, brake: 1, handbrake: true, steer: 0, savoy: false, reverse: false, boost: false, jump: false };
/** Wishes about getting there: nobody who gave up on the way got there in time. */
const THERE: readonly string[] = ['arrive-by', 'at', 'beat-satnav'];
const round50 = (p: number): number => Math.round(p / 50) * 50;

export class Fare {
  phase: FarePhase; trip: Trip | null = null; senses: Senses | null = null; goals: Goals | null = null; story: StoryRide | null = null; meter: MeterState | null = null; people: string[]; peds: number[]; receipt: Receipt | null = null;
  /** Real seconds in this phase. */ private t = 0; private reasons: Reason[] = []; private left: string[] = []; private mess = 0; private outcome: FareOutcome = 'paid'; private why = ''; private deadline: number | null = null; private said: Said = { seconds: null, metres: 0 }; private expected = 240; /** When they run out of patience, in seconds aboard. */ private patient = 700;
  private there = false; /** Seconds aboard when we pulled up for good, or -1. */ private took = -1; private still = 0; private kerbGap = 1; anywhere = false; private forced = 0; private boardedAt = 0; private last: { x: number; z: number }; private tenth = 0; private stopping: string | null = null; private weather: WeatherPreset; private stoppedAt: string | null = null; /** Sounds still going. */ private humming: string[] = []; /** The back door, open for a moment at a stop. */ private door_ = 0; /** The stop the story was last waiting for. */ private asked: string | null = null; /** Seconds parked with nothing in the way; seconds in queues that were nobody's fault. */ private idle = 0; private forgiven = 0;

  constructor(readonly plan: FarePlan, private readonly o: FareOptions, saved?: FareState) {
    this.people = [...plan.people]; this.peds = o.peds ?? []; this.phase = 'waiting'; this.last = { x: o.world.cab.x, z: o.world.cab.z }; this.weather = o.world.weather.preset;
    if (saved) this.restore(saved);
  }
  private first?: FirstHalf;
  private cues: Record<string, boolean> = {};
  private cue(id: string, active: boolean): void {
    this.cues[id] = active;
    if (id === 'window') {
      const kit = cabKit(this.o.world.cab), other = (kit.storySignals ?? []).filter((s) => s !== id);
      kit.storySignals = active ? [...other, id] : other;
    } else this.o.world.streets?.set(id, active);
  }
  get noNav(): boolean { return !!(this.plan.script?.ride.noNav || this.first?.noNav); }
  get title(): string { return this.first?.title ?? this.plan.script?.ride.title ?? 'A quiet one'; }
  /** A lit roof with passengers aboard is only possible at their invitation. */
  taxiAllowed = false;
  get id(): string { return this.first?.id ?? this.plan.script?.ride.id ?? ''; }
  /** The cab is held still: doors open, people getting in or out, or saying goodbye. */
  get held(): boolean { return this.phase === 'boarding' || this.phase === 'leaving' || this.outcome === 'thrown-out' || this.waitingAt || this.door_ > 0 || (this.phase === 'riding' && this.there && (this.story ? this.story.part === 'kerb' || this.story.part === 'done' : true)); }
  /** "Wait here, engine running." Everybody is out at a stop on the way, and coming back. */
  private get empty(): boolean { return this.phase === 'riding' && this.stoppedAt !== null && this.people.length === 0 && !!this.story && !this.story.frame.done && !this.anywhere; }
  /** Pulled up at a stop on the way, and people are still getting in or out, or have all gone and are coming back. */
  get waitingAt(): boolean { return this.empty || (this.phase === 'riding' && this.stoppedAt !== null && !this.anywhere && this.story?.atStop === this.stoppedAt); }
  get arrived(): boolean { return this.there; }
  /** One ride in two halves. The second one has to be reached, so nobody gets out of the first, however it is driven: not thrown out, and not by themselves. */
  get stays(): boolean { return !!(this.first || this.plan.script?.ride.next); }
  /** They ride for nothing, and the meter says so. */
  get free(): boolean { return this.outcome === 'free'; }
  /** Where to is known: they have had time to say it, or the cab is on its way. */
  private told_ = false; private lines = 0; private heard = '';
  get told(): boolean { return this.told_ || this.anywhere; }
  private listen(): void {
    const l = this.story?.frame.line; if (l && l.speaker !== 'you' && l.id !== this.heard) { this.heard = l.id; this.lines++; }
    this.told_ = !this.story || this.lines > 3 || this.trip!.driven > 12 || this.senses!.s.time > 25;
  }
  /** The stop we have driven right past. Nobody insists on a lap of the one-way system for the sake of fifty yards. */
  private missed: Leg | null = null; private beyond = false;
  get past(): boolean { return !this.there && !!this.trip && this.missed === this.trip.leg && crow(this.o.world.cab, this.trip.leg) > REACH && crow(this.o.world.cab, this.trip.leg) < PAST; }
  private get reach(): number { return this.trip && this.missed === this.trip.leg ? PAST : REACH; }
  /** Input as the cab should get it. */
  steer(i: CabInput): CabInput { return this.held ? { ...i, ...HOLD_INPUT } : i; }
  get dropoff(): string { return this.trip?.last_.place ?? this.plan.to; }

  // ---- Waiting at the kerb

  /** How far the near-side door is from them. */
  distance(): number { const c = this.o.world.cab, dx = -Math.cos(c.heading) * 0.95 - Math.sin(c.heading) * 0.4, dz = -Math.sin(c.heading) * 0.95 + Math.cos(c.heading) * 0.4; return Math.hypot(c.x + dx - this.plan.from.x, c.z + dz - this.plan.from.z); }
  /** They get in. `clock` is the dashboard time. */
  board(): void {
    if (this.phase !== 'waiting') return;
    this.phase = 'boarding'; this.t = 0; const d = this.distance();
    // From across the road or up the street: `from` may have moved to where the cab stopped, so ask where he is himself.
    const lead = this.plan.keen ? this.o.world.peds.find((p) => p.id === this.peds[0]) : undefined; this.far = d > 14 || (!!lead && crow(lead, this.door()) > 4);
    if (d < 3.6) this.note(50, 'pulled up right beside them'); else if (d > 12) this.note(-50, 'made them walk to the cab');
    this.o.world.cab.forHire = false; this.coming = true;
  }
  private coming = false; /** Too far to stroll. */ private far = false; /** Seconds since somebody was near enough to reach for the handle. */ private ajar = 0;
  /** In the back, and not on the way there: from now on there is somebody in the mirror and something on the meter. */
  get seated(): boolean { return this.phase !== 'waiting' && (this.phase !== 'boarding' || (!this.coming && !this.peds.length)); }
  /** The back door on the pavement side. */
  private door(): { x: number; z: number } { const c = this.o.world.cab, lx = -Math.cos(c.heading), lz = -Math.sin(c.heading); return { x: c.x + lx * 1.5 - Math.sin(c.heading) * 0.5, z: c.z + lz * 1.5 + Math.cos(c.heading) * 0.5 }; }
  /** Where to head for next on the way to that door: from the other side of the road, round the nose or the tail and not through the cab. */
  private round(p: { x: number; z: number }): { x: number; z: number } {
    const c = this.o.world.cab, s = Math.sin(c.heading), k = Math.cos(c.heading), dx = p.x - c.x, dz = p.z - c.z, along = dx * s - dz * k, right = dx * k + dz * s; if (right < -1.15) return this.door();
    const end = along >= 0 ? 3.3 : -3.3, out = Math.abs(along) > 3 ? -1.5 : Math.max(1.7, right - 1); return { x: c.x + s * end + k * out, z: c.z - k * end + s * out };
  }
  /** They walk over to where the cab has stopped, and run if it is raining. The door opens for the first of them. True once everybody is at the door and it stands open. */
  private walkOver(dt: number): boolean {
    const { world } = this.o, at = this.door(), run = world.weather.rain > 0.3 || world.weather.snow > 0.3, v = run || this.far ? 3.4 : 1.7; let there = true, near = this.peds.length ? Infinity : 0;
    this.peds.forEach((id, i) => { const p = world.peds.find((q) => q.id === id), left = p ? Math.hypot(at.x - p.x, at.z - p.z) : 0; near = Math.min(near, left); if (!p) return; if (left <= 0.4 + i * 0.7) { if (p.anim !== 'idle') world.setPed(id, { anim: 'idle', hailing: false }); return; } const to = this.round(p), dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz) || 1, stop = to.x === at.x && to.z === at.z ? 0.35 + i * 0.7 : 0; there = false; const go = Math.min(d - stop, v * dt); world.setPed(id, { x: p.x + (dx / d) * go, z: p.z + (dz / d) * go, heading: Math.atan2(dx, -dz), anim: v > 3 ? 'run' : 'walk', hailing: false }); });
    there ||= this.t > 15; if (there || near < 0.45 + v * SWING) this.ajar += dt; this.o.world.cab.doorsOpen = clamp(this.ajar / SWING, 0, 1);
    return there && this.ajar >= SWING;
  }
  private place(id: string) { return this.o.places.get(id, this.plan.script?.ride); }
  private legs(): Leg[] { return [...this.plan.via.flatMap((v) => { const p = this.place(v); return p ? [legTo(p, this.stops(v))] : []; }), legTo(this.place(this.plan.to)!, true)]; }
  private asked_ = false;
  /** What the sat-nav makes of it. Slow to work out, so it is done while they are still getting in. */
  private ask(): void { if (this.asked_) return; this.asked_ = true; const { world } = this.o; this.said = satnavSeconds(world.map, [{ edge: this.plan.from.edge, t: this.plan.from.t }, ...this.legs().map((l) => l.pos)], world.clock, world.weather.preset); }
  private start(): void {
    const { world } = this.o, s = this.plan.script, ride = s?.ride;
    this.phase = 'riding'; this.t = 0; this.boardedAt = world.clock.minutes; for (const p of this.peds) world.removePed(p); this.peds = [];
    this.trip = new Trip(world, this.legs()); this.meter = newMeter(world.clock);
    const by = ride?.goals.find((g) => g.kind === 'arrive-by'); this.deadline = by?.kind === 'arrive-by' ? (elapsedMinute(world.clock) + by.minutes) % 1440 : null;
    this.expected = Math.max(this.trip.plannedSeconds, s?.kind === 'ride' ? Math.min((ride!.minutes * 60), this.trip.plannedSeconds * 1.6) : 0, 40);
    this.patient = this.expected * 2.3 + 110;
    this.weather = world.weather.preset; this.ask();
    this.wire();
  }
  /** Does the script stop here, or only go by? */
  private stops(place: string): boolean { return !!this.plan.script && stopsIn(this.plan.script).includes(place); }
  private loadProps(props: readonly CabProp[] = []): void {
    const kit = cabKit(this.o.world.cab);
    kit.props = props;
    // The cabin draws the door across the whole mirror. Keep the glass to show it.
    kit.mirrorBlocked = !!this.plan.script?.ride.mirrorBlocked && !props.includes('door');
  }
  /** Someone asking us to walk the cab along cannot expect to get there at driving speed. */
  private allowForPace(rerouted = false): void {
    if (!this.trip || !this.senses || !this.goals) return;
    let pace = rerouted ? 6.5 : Infinity;
    for (const g of this.goals.goals) if (g.kind === 'slow' && g.mph) pace = Math.min(pace, g.mph / 2.237);
    if (!Number.isFinite(pace)) return;
    const now = this.senses.s.time, road = this.trip.metresLeft() / pace;
    this.expected = Math.max(this.expected, now + road);
    this.patient = Math.max(this.patient, now + road * 2.3 + 110);
    this.senses.setExpected(this.expected);
  }
  private wire(senses?: SensesState, goals?: GoalsState, story?: string | null, aims?: RideGoal[]): void {
    const { world, o } = { world: this.o.world, o: this.o }, s = this.plan.script, trip = this.trip!;
    const kit = cabKit(world.cab);
    if (s?.ride.setpiece && !Object.hasOwn(this.cues, s.ride.setpiece)) this.cue(s.ride.setpiece, true);
    if (s?.ride.taxiLight) { this.taxiAllowed = true; world.cab.forHire = true; }
    if (s?.ride.goals.some((g) => g.kind === 'do' && g.action === 'taxi-on')) this.taxiAllowed = true;
    kit.rideId = s?.ride.id; kit.setpiece = s?.ride.setpiece; this.loadProps(s?.ride.props);
    kit.darkRequested = !!s?.ride.goals.some((g) => g.kind === 'do' && g.action === 'lights-off');
    this.senses = new Senses(world, { luggage: o.luggage, visible: () => this.people.length - Number(!!kit.hiddenPassenger && this.people.includes(kit.hiddenPassenger)), day: o.half === 'day', places: o.places, trip, watch: s ? watchList(s) : [], goals: s?.ride.goals ?? [], dropoff: () => this.dropoff, month: s?.kind === 'ride' ? s.ride.month : world.clock.month, satnav: () => !this.noNav && o.satnav(), deadline: this.deadline, expected: this.expected, satnavSeconds: this.said.seconds, atKerb: () => this.there, at: (p) => this.stoppedAt === p, waiting: () => this.empty, send: (t) => this.story?.trigger(t), aboard: (w) => this.people.includes(slug(w)), pence: () => (this.meter ? owed(this.meter) : 0), winning: (g) => this.goals?.winning(g) ?? false, anywhere: () => this.anywhere }, senses);
    this.goals = new Goals(world, aims ?? s?.ride.goals ?? [], trip, this.senses, { deadline: this.deadline, satnav: this.said.seconds, expected: this.expected }, goals);
    if (!goals) this.allowForPace();
    if (s) this.story = new StoryRide(s, { drive: this.senses, seed: o.seed, called: this.first?.called, flags: { ...o.flags, ...this.first?.flags }, saved: story, duration: o.duration, get slow() { return o.slow(); }, get patient() { return o.patient(); }, haste: o.haste, order: (x) => this.order(x) });
  }

  // ---- What the story asks for

  private note(pence: number, text: string): void { this.reasons.push({ pence, text }); }
  private order(x: Order): void {
    const { world } = this.o;
    switch (x.kind) {
      case 'cue': this.cue(x.id, x.active); break;
      case 'props': this.loadProps(propsOf(x.value)); break;
      case 'where_to': this.o.whereTo?.(x.value); break;
      case 'tunnel': cabKit(world.cab).darkTunnel = x.inside; this.senses!.s.inside = x.inside; break;
      case 'tip': this.note(Math.round(x.pounds * 100), x.why); break;
      case 'no_charge': this.meter!.running = false; this.outcome = 'free'; this.why = x.why; break;
      case 'runner': this.outcome = 'runner'; break;
      case 'leaves': this.left.push(x.thing); break;
      case 'mess': this.mess += clamp(x.howBad, 0, 3); world.cab.dirt = clamp(world.cab.dirt + x.howBad * 0.1, 0, 1); break;
      case 'sound': this.o.sound(x.name); break;
      case 'sound_on': case 'sound_off': { const on = x.kind === 'sound_on'; this.humming = on ? [...new Set([...this.humming, x.name])] : this.humming.filter((n) => n !== x.name); this.o.sound(x.name, on); break; }
      case 'looks':
        if (x.how === 'hide') cabKit(world.cab).hiddenPassenger = slug(x.who);
        else if (cabKit(world.cab).hiddenPassenger === slug(x.who)) cabKit(world.cab).hiddenPassenger = undefined;
        this.o.looks(slug(x.who), x.how); break;
      case 'goal': {
        const g = parseGoal(x.text);
        if (typeof g !== 'string') {
          this.goals?.add(g);
          if (g.kind === 'slow') this.allowForPace();
          if (this.senses && g.kind === 'arrive-by') { this.deadline = this.goals!.info.deadline; this.senses.setDeadline(this.deadline); }
        }
        break;
      }
      case 'no_goal':
        this.goals?.remove(x.goal);
        if (x.goal === 'seen' && this.cues.window) this.cue('window', false);
        if (x.goal === 'arrive-by') { this.deadline = null; this.senses?.setDeadline(null); }
        break;
      case 'gets_in': { const who = slug(x.who); for (const p of world.peds.filter((q) => q.character === who && crow(q, world.cab) < 80)) world.removePed(p.id); if (!this.people.includes(who) && this.people.length < 5) this.people = [...this.people, who]; this.openDoor(); break; }
      case 'gets_out': { const who = slug(x.who), were = this.people.length; this.people = this.people.filter((p) => p !== who); if (this.people.length < were && this.openDoor()) { this.drop([who]); const ped = this.peds.pop()!; if (this.o.off) this.o.off(ped); else this.peds.push(ped); } break; }
      case 'reroute': if (x.place === 'here') { this.anywhere = true; this.forced = (this.senses?.s.time ?? 0) + 240; break; } { const p = this.place(x.place); if (p && this.trip) {
        // Somewhere the story then waits to stop at is a detour: after it, the drop-off is where it was.
        const end = this.trip.last_, detour = this.stops(x.place) && end.place !== x.place; this.goals?.pulledUp(null); this.trip.redirect(detour ? [legTo(p, true), end] : [legTo(p, true)]); this.there = false; this.took = -1; this.meter!.running = this.outcome !== 'free'; this.allowForPace(true); } break; }
      case 'change_weather': this.o.weather(x.weather); break;
    }
  }
  /** At a stop. False when the cab is moving, and nobody opens anything. */
  private openDoor(): boolean { if (this.phase !== 'riding' || Math.abs(this.o.world.cab.speed) > 0.5) return false; this.door_ = DOOR; return true; }
  /** Puts people on the pavement beside the cab, one before the other: the open door is behind them. */
  private drop(who: string[]): void {
    const { world } = this.o, c = world.cab, lx = -Math.cos(c.heading), lz = -Math.sin(c.heading), fx = Math.sin(c.heading), fz = -Math.cos(c.heading);
    who.forEach((character, i) => this.peds.push(world.spawnPed({ x: c.x + lx * 2.1 - fx * (0.6 - i * 0.7), z: c.z + lz * 2.1 - fz * (0.6 - i * 0.7), heading: c.heading - Math.PI / 2, character, anim: 'exit' })));
  }

  // ---- Every tick

  tick(dt: number): void {
    this.t += dt; const { world } = this.o, c = world.cab;
    if (this.phase === 'boarding') {
      if (this.coming) { if (!this.walkOver(dt)) return; this.coming = false; this.t = 0; for (const p of this.peds) world.setPed(p, { anim: 'enter' }); }
      c.doorsOpen = clamp((BOARD - this.t) / (BOARD * 0.25), 0, 1);
      if (this.t > BOARD * 0.62 && this.peds.length) { for (const p of this.peds) world.removePed(p); this.peds = []; }
      if (this.t > BOARD * 0.35) this.ask();
      if (this.t >= BOARD) { c.doorsOpen = 0; this.start(); }
      return;
    }
    if (this.phase === 'leaving') {
      c.doorsOpen = this.t < 0.5 ? this.t / 0.5 : clamp((LEAVE - this.t) / 0.6, 0, 1);
      if (this.t >= LEAVE) { c.doorsOpen = 0; for (const p of this.peds) world.setPed(p, { anim: this.outcome === 'runner' ? 'run' : 'walk' }); this.phase = 'over'; }
      return;
    }
    if (this.phase !== 'riding') return; if (!this.told_) this.listen();
    const trip = this.trip!, senses = this.senses!, meter = this.meter!, moved = crow(c, this.last); this.last = { x: c.x, z: c.z };
    const wait = this.story?.waitingFor;
    // A voice outside the window is visible to the people in the back too.
    if (this.id === 'two-santas' && this.cues.window === undefined && this.story?.frame.line?.speaker === 'window-child') this.cue('window', true);
    if (wait?.kind === 'action' && wait.action === 'taxi-on') this.taxiAllowed = true;
    if (!this.taxiAllowed) c.forHire = false;
    if (!this.there) runMeter(meter, world.clock, moved < 5 ? moved : 0, dt);
    if (this.door_ > 0) { this.door_ = Math.max(0, this.door_ - dt); c.doorsOpen = clamp(Math.min(this.door_, DOOR - this.door_) / 0.3, 0, 1); }
    this.park(dt); senses.step(dt); if (this.story) try { this.story.tick(dt); } catch (e) { this.o.trouble(`${this.id}: ${(e as Error).message}`); this.story = null; /* They ride on in silence, and still pay. */ }
    if ((this.tenth += dt) >= 0.1) { trip.update(this.tenth); this.goals!.step(this.tenth, this.stoppedAt !== null); const passed = this.tenth; this.tenth = 0; this.patience(passed); }
    if (this.story ? this.story.frame.done : this.there && this.still > 0.8) this.finish();
  }
  /** The bollards. Keep the people and the meter, replace only the road and the words. */
  private continueRide(): boolean {
    const r = this.plan.script?.ride, next = r?.next && !this.first ? this.o.next?.(r.next) : undefined;
    if (!r || !next || !this.o.places.get(next.ride.dropoff)) return false;
    const s = this.senses!.s, trip = this.trip!, props = cabKit(this.o.world.cab).props;
    this.first = { id: r.id, title: r.title, flags: this.flags(), called: this.story?.called ?? 0, goals: this.goals!.view(true), metres: trip.driven, wrongTurns: trip.wrongTurns, noNav: r.noNav, satnav: r.satnav };
    this.goals!.dispose(); this.senses!.dispose();
    Object.assign(this.plan, { script: next, via: bookingVia(next.ride), to: next.ride.dropoff });
    this.trip = new Trip(this.o.world, this.legs());
    this.there = this.anywhere = false; this.took = -1; this.still = this.idle = this.forgiven = 0;
    this.stopping = this.stoppedAt = this.asked = null; this.meter!.running = this.outcome !== 'free';
    this.expected = s.time + Math.max(this.trip.plannedSeconds, next.ride.minutes * 60);
    this.patient = this.expected + 1.3 * (this.expected - s.time) + 110;
    const by = next.ride.goals.find((g) => g.kind === 'arrive-by');
    this.deadline = by?.kind === 'arrive-by' ? (elapsedMinute(this.o.world.clock) + by.minutes) % 1440 : null;
    const more = satnavSeconds(this.o.world.map, [{ x: this.o.world.cab.x, z: this.o.world.cab.z }, ...this.legs().map((l) => l.pos)], this.o.world.clock, this.weather);
    this.said = { metres: this.said.metres + more.metres, seconds: more.seconds === null || this.said.seconds === null ? null : this.said.seconds + more.seconds };
    this.wire({ ...s, marks: [], lostFor: 0, lateSent: false, still: 0 });
    if (!next.ride.props) this.loadProps(props);
    this.o.checkpoint?.();
    return true;
  }
  private park(dt: number): void {
    const { world } = this.o, c = world.cab, trip = this.trip!; this.still = Math.abs(c.speed) < 0.45 ? this.still + dt : 0;
    if (this.still === 0) { this.stoppedAt = null; if (this.there && !this.held && crow(c, trip.leg) > this.reach + 12) { this.there = false; this.took = -1; this.meter!.running = this.outcome !== 'free'; this.goals!.pulledUp(null); } return; }
    if (this.there) return;
    if (this.anywhere && this.still > 0.8) { this.pullUp(5); return; }
    // At their door by a road of our own: what we were meant to pass on the way does not matter now.
    if (trip.at < trip.legs.length - 1 && this.still > 1.6 && crow(c, trip.last_) < REACH && crow(c, trip.leg) > REACH && trip.legs.slice(trip.at, -1).every((l) => !l.stop) && !atLights(world.map, c)) { const k = kerbSide(world.map, c); if (this.still > 5 || (k && k.gap < 2.3 && k.withTraffic)) trip.toEnd(); }
    const leg = trip.leg, d = crow(c, leg);
    if (d < this.reach) {
      const k = kerbSide(world.map, c), good = k !== null && k.gap < 2.3 && k.withTraffic;
      // Badly parked still counts, once they have given up hoping for better.
      if (d < REACH ? this.still > (good ? 0.35 : 2.5) : this.still > 1.6 && !atLights(world.map, c) && !inQueue(world)) {
        if (trip.at === trip.legs.length - 1) { this.beyond = d > REACH; this.pullUp(k?.gap ?? 5); } else this.stoppedAt = leg.place;
      }
    }
    if (this.stoppedAt && this.stopping === this.stoppedAt && this.story?.stopWanted !== this.stoppedAt && !this.waitingAt) {
      this.stopping = null; trip.advance();
      // Sometimes they only want to come back downstairs and settle up.
      // No lap of a one-way system between two visits to the very same door.
      if (this.stoppedAt === trip.last_.place && trip.at === trip.legs.length - 1) this.pullUp(kerbSide(world.map, c)?.gap ?? 5);
    } else if (this.stoppedAt && this.story?.stopWanted === this.stoppedAt) this.stopping = this.stoppedAt;
  }
  private pullUp(gap: number): void { this.there = true; this.kerbGap = gap; this.meter!.running = false; this.took = this.senses!.s.time - this.still; const w = this.o.world.clock; this.goals!.pulledUp({ elapsed: elapsedMinute(w) - (this.still * w.rate) / 60, minutes: w.minutes - (this.still * w.rate) / 60, seconds: this.took }); }
  private patience(dt: number): void {
    const trip = this.trip!, s = this.senses!.s, c = this.o.world.cab;
    if (trip.leg.stop && trip.route && trip.route.length - trip.along < 22 && crow(c, trip.leg) < 22) this.missed = trip.leg;
    // Places on the way that are only driven by.
    if (!this.there && trip.at < trip.legs.length - 1 && !trip.leg.stop && crow(c, trip.leg) < 45) trip.advance();
    // "Never mind the pub."
    if (trip.leg.stop && trip.at < trip.legs.length - 1) { const want = this.story?.stopWanted ?? null; if (want === trip.leg.place) this.asked = want; else if (this.asked === trip.leg.place && this.stoppedAt === null) { this.asked = null; trip.advance(); } }
    // The story has moved on from a stop without us ever getting there.
    if (trip.leg.stop && trip.at < trip.legs.length - 1 && this.story && (this.story.part !== 'road' || this.story.idle)) trip.advance();
    if (this.there) return;
    // Nobody gets up and leaves in the middle of a silence that is being held, so that time counts against nobody, and what would have been the end of their patience waits for the end of it. Not for ever.
    const held = !!this.story?.held && s.time < this.patient + 120, waiting = held || this.waitingAt || (this.stoppedAt !== null && this.story?.stopWanted === this.stoppedAt);
    // Too long, too lost, or parked for four minutes for no reason anybody can see. A queue is a reason, and so is a red light: that time does not count against anybody, up to a point. After eleven minutes in the same jam they would sooner walk.
    const queue = this.still > 1 && !waiting && (atLights(this.o.world.map, c) || inQueue(this.o.world)); this.idle = this.still === 0 ? 0 : waiting ? this.idle : this.idle + dt * (queue ? 0.35 : 1); if (queue && this.forgiven < 600) { this.forgiven += dt; this.patient += dt; }
    if (!this.anywhere && !held && !this.stays && (s.time > this.patient || s.lostFor > 110 || this.idle > 240)) { this.anywhere = true; this.forced = s.time + 150; this.outcome = this.outcome === 'paid' ? 'gave-up' : this.outcome; this.story?.giveUp(); this.o.enough(); }
    // Never stops for them at all: they are out at the next slow corner.
    if (this.anywhere && s.time > this.forced && (Math.abs(c.speed) < 4.5 || s.time > this.forced + 60)) { if (this.stays) this.pullUp(5); else this.throwOut('they jumped out at the lights'); }
  }
  /** Out, now, and no money. If they have something to say about that, they say it on their way out. */
  throwOut(why: string): void {
    if (this.phase !== 'riding' || this.stays) return;
    this.outcome = 'thrown-out'; this.why = why; if (this.story?.putOut()) { this.anywhere = true; this.pullUp(5); } else this.finish();
  }

  private finish(): void {
    if (this.continueRide()) return;
    const { world } = this.o, trip = this.trip!, q = this.senses!, m = this.meter!, goals = this.wishes(), kind = this.plan.kind, metered = owed(m), paid = this.outcome === 'paid';
    m.running = false;
    const took = this.took >= 0 ? this.took : q.s.time, satnav = kind === 'story' && this.outcome !== 'thrown-out' ? compare(this.finallySaid(), took) : null;
    const quip = this.plan.script?.ride.satnav ?? this.first?.satnav;
    if (quip && satnav) satnav.note = quip;
    if (paid) {
      // A tenth or so of what it should have cost: nobody tips more for a slower ride.
      const base = Math.max(50, round50(Math.min(metered, usualFare(world.clock, trip.planned, trip.plannedSeconds)) * (kind === 'story' ? 0.12 : 0.09))), comfort = q.comfort();
      this.reasons.unshift({ text: 'the usual', pence: base });
      if (comfort > 0.86) this.note(100, 'smooth as you like'); else if (comfort < 0.55) this.note(-round50(base * 0.7) || -50, 'threw them about');
      const bangs = q.s.rough.crash ?? 0; if (bangs) this.note(-100 * Math.min(4, bangs), bangs > 1 ? `hit things, ${bangs} times` : 'hit something');
      if (this.noNav || !this.o.satnav()) this.note(round50(metered * 0.12) || 50, 'did it from memory');
      const scenic = goals.some((g) => g.kind === 'scenic' || g.kind === 'slow' || g.kind === 'lose-tail');
      if (!scenic && trip.driven > trip.planned * 1.5 + 250) this.note(-150, 'went all round the houses');
      if (this.kerbGap < 0.7) this.note(50, 'right on the kerb'); else if (this.kerbGap > 2.3) this.note(-50, 'left them in the road');
      if (this.beyond) this.note(-50, 'went past the door');
      for (const g of goals) this.note(g.state === 'done' ? 200 : -100, `${g.state === 'done' ? '' : 'not: '}${g.text}`);
      if (satnav?.won && satnav.seconds !== null) this.note(100, 'quicker than the sat-nav');
    }
    if (paid && q.times('brass')) this.note(-Math.max(0, this.reasons.reduce((n, r) => n + r.pence, 0)), 'the brass horn');
    const sum = this.reasons.reduce((n, r) => n + r.pence, 0), tip = paid ? Math.max(0, round50(sum)) : 0, unpaid = this.outcome === 'runner' || this.outcome === 'free' || this.outcome === 'thrown-out';
    this.receipt = {
      kind, id: this.id, title: this.title, people: this.plan.people, from: this.plan.from.name, to: this.anywhere || this.outcome === 'thrown-out' ? '' : trip.last_.name, outcome: this.outcome, why: this.outcome === 'runner' ? 'did a runner' : this.outcome === 'gave-up' ? 'had had enough' : this.why, fare: unpaid ? 0 : m.pence, extras: unpaid ? 0 : m.extras, tip, reasons: paid ? [...this.reasons.filter((r) => r.pence !== 0), ...addsUp(sum, tip)] : this.outcome === 'gave-up' ? [{ text: 'had had enough of the scenic route', pence: 0 }] : [], goals,
      metres: Math.round(trip.driven + (this.first?.metres ?? 0)), seconds: took, tariff: m.tariff, left: this.left, mess: this.mess, costs: [], number: '', at: { month: world.clock.month, day: world.clock.day, weekday: world.clock.weekday, minutes: Math.floor(world.clock.minutes) }, minutes: Math.max(1, Math.round((took * 4) / 60)), satnav, comfort: q.comfort(), wrongTurns: trip.wrongTurns + (this.first?.wrongTurns ?? 0),
    };
    for (const n of this.humming) this.o.sound(n, false); this.humming = [];
    this.clearCab(); this.goals!.dispose(); this.senses!.dispose(); this.drop(this.people); this.people = []; this.phase = 'leaving'; this.t = 0;
  }
  /** How their wishes ended. Somebody who was put out has been granted none, and somebody who walked the rest was not brought there. */
  private wishes(): GoalView[] {
    const out = this.outcome === 'thrown-out', short = !!this.story?.hadEnough && crow(this.o.world.cab, this.trip!.last_) > REACH;
    return [...(this.first?.goals ?? []), ...this.goals!.view(true)].map((g) => (out || (short && THERE.includes(g.kind)) ? { ...g, state: 'failed' } : g));
  }
  /** What it would have said for where they really went in the end. */
  private finallySaid(): Said { const t = this.trip!; return this.anywhere || t.last_.place === this.plan.to ? this.said : satnavSeconds(this.o.world.map, [{ edge: this.plan.from.edge, t: this.plan.from.t }, ...t.legs.map((l) => l.pos)], this.o.world.clock, this.weather); }
  /** In words, for logs. */
  debug(): string { return `there ${this.there}, still ${this.still.toFixed(0)}, anywhere ${this.anywhere}, stopped at ${this.stoppedAt}, leg ${this.trip?.at} of ${this.trip?.legs.map((l) => l.place + (l.stop ? '!' : '')).join('>')}, ${this.story?.debug() ?? 'no story'}`; }
  flags(): Flags { return { ...this.first?.flags, ...this.story?.flags() }; }
  private clearCab(): void {
    for (const id of Object.keys(this.cues)) this.o.world.streets?.set(id, undefined);
    if (this.cues.window) this.cue('window', false);
    Object.assign(cabKit(this.o.world.cab), { props: [], darkTunnel: false, hiddenPassenger: undefined, rideId: undefined, setpiece: undefined, mirrorBlocked: false, darkRequested: false });
  }
  /** Dashboard minutes for the whole trip: ours, and what the sat-nav said. */
  race(): { you: number; satnav: number } | null { const t = this.trip; if (this.plan.kind !== 'story' || !t || !this.senses || this.said.seconds === null || this.anywhere) return null; const mine = this.took >= 0 ? this.took : this.senses.s.time + t.secondsLeft(); return { you: Math.round((mine * 4) / 60), satnav: Math.round((this.said.seconds * 4) / 60) }; }
  goalViews(): GoalView[] { return this.receipt?.goals ?? this.goals?.view() ?? []; }
  dispose(): void { if (this.phase === 'riding') this.clearCab(); for (const n of this.humming) this.o.sound(n, false); this.goals?.dispose(); this.senses?.dispose(); for (const p of this.peds) this.o.world.removePed(p); this.peds = []; }

  // ---- Saving in the middle

  save(): FareState { const { script, ...plan } = this.plan; return { taxiLight: this.taxiAllowed ? this.o.world.cab.forHire : undefined, first: this.first, cues: this.cues, props: cabKit(this.o.world.cab).props, darkRequested: cabKit(this.o.world.cab).darkRequested, hidden: cabKit(this.o.world.cab).hiddenPassenger, plan, script: script?.ride.id ?? null, phase: this.phase, clock: this.o.world.clock.minutes, people: this.people, story: this.story?.save() ?? null, trip: this.trip?.save() ?? null, senses: this.senses?.s ?? null, goals: this.goals?.s ?? null, meter: this.meter, reasons: this.reasons, left: this.left, mess: this.mess, outcome: this.outcome, deadline: this.deadline, said: this.said, expected: this.expected, there: this.there, kerbGap: this.kerbGap, anywhere: this.anywhere, stoppedAt: this.stoppedAt, boardedAt: this.boardedAt, seed: this.o.seed, weather: this.weather, forced: this.forced, took: this.took, patient: this.patient, aims: this.goals?.goals ?? [], humming: this.humming, why: this.why, told: this.told_ }; }
  private restore(v: FareState): void {
    for (const [id, active] of Object.entries(v.cues ?? {})) this.cue(id, active);
    this.first = v.first; this.people = v.people; this.meter = v.meter; this.reasons = v.reasons; this.left = v.left; this.mess = v.mess; this.outcome = v.outcome; this.deadline = v.deadline; this.said = v.said; this.expected = v.expected; this.there = v.there; this.kerbGap = v.kerbGap; this.anywhere = v.anywhere; this.stoppedAt = this.stopping = v.stoppedAt ?? null; this.boardedAt = v.boardedAt; this.weather = v.weather; this.forced = v.forced; this.took = v.took ?? -1; this.patient = v.patient ?? this.patient; this.humming = v.humming ?? []; this.why = v.why ?? ''; this.told_ = v.told ?? true; for (const n of this.humming) this.o.sound(n, true);
    // Until 28 December one could be thrown out of a ride in two halves: it stood still from then on and never ended. Whoever saved it like that drives on.
    if (this.stays && this.anywhere) { this.anywhere = this.there = false; this.took = -1; if (this.outcome === 'gave-up') this.outcome = 'paid'; if (this.meter) this.meter.running = this.outcome !== 'free'; if (v.goals) v.goals.there = null; }
    if (v.phase !== 'riding' || !v.trip || !v.senses) { this.phase = 'waiting'; return; }
    // Edge numbers do not outlive a new version of the map: places do, and points on the ground.
    const legs = v.trip.legs.map((l) => { const p = l.place ? this.place(l.place) : undefined; return p ? legTo(p, l.stop) : { ...l, pos: { x: l.x, z: l.z } }; });
    this.phase = 'riding'; this.trip = new Trip(this.o.world, legs, v.trip); this.o.world.cab.forHire = false;
    this.wire(v.senses, v.goals ?? undefined, v.story, v.aims);
    if (v.taxiLight !== undefined) { this.taxiAllowed = true; this.o.world.cab.forHire = v.taxiLight; }
    const kit = cabKit(this.o.world.cab);
    // With no script override the last road sample supplies the lighting
    // until the first new sample. Leave the override unset on ordinary roads.
    kit.darkTunnel = v.senses.inside ?? v.senses.active?.includes('tunnel') ?? false;
    this.loadProps(v.props ?? kit.props); kit.hiddenPassenger = v.hidden; kit.darkRequested = v.darkRequested ?? kit.darkRequested;
  }
}
/** The last row under the tip, when the ones above it come to something else than what is printed. */
export const addsUp = (sum: number, tip: number): Reason[] => (sum < 0 ? [{ text: `comes to ${(sum / 100).toFixed(2)}, so no tip for that`, pence: 0 }] : sum === tip ? [] : [{ text: tip > sum ? 'rounded up' : 'rounded down', pence: tip - sum }]);
export const inOrder = (a: string, b: string, half: Half, of: (hhmm: string) => number): number => shiftMinutes(of(a), half) - shiftMinutes(of(b), half);
