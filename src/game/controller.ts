/**
 * The game. The page makes a world and a library, hands them over, then every frame calls `update(seconds, input)` and draws `view`.
 * No DOM, no clock on the wall, no storage of its own: bots play whole shifts through this same class.
 */
import { NO_INPUT, type CabInput, type CabState, type Line, type P2, type Place, type Route, type SimWorld, type StoryFrame, type WeatherPreset } from '../contracts';
import { cabKit } from '../contracts';
import { createRng, hashString, type Rng } from '../sim/rng';
import { createStepper, type Stepper } from '../sim/stepper';
import { slug, StoryRide, type Flags, type Library, type RideDrive, type RideScript } from '../story';
import { approach, bookingVia } from './booking';
import { BREAKFAST, hutClock, atMinute, bookingMinute, chapterMinute, forecast, DAY_NAMES, MONTH_NAMES, chapter, clockAt, clockText, nextChapter, shiftMinutes, toMinutes, type Chapter, type Half } from './calendar';
import { Fare, type FareOptions, type FarePlan, type Receipt, type Spot } from './fare';
import { HailStand, paved, spotAt, waitAt, wants, workAbout, type Moment } from './hails';
import { dressing, FOODS, LATE, mechanicSays, wordOn } from './hut';
import { Lessons, type LessonId } from './lessons';
import { MESS, UPGRADES, hasButton, offend, payRent, post, rentMan, rewardFor, settle, tuningOf, upgradeState, whipRound, type Bill, type Life } from './life';
import { shareText, tonightsRun, type TonightsRun } from './run';
import { SLOTS, SaveBox, exportText, importText, newSave, plateOf, type SaveData, type SaveStorage, type ShiftSave, type Slot } from './save';
import { beforeWork, bookings, hutScenes, missed } from './roster';
import { OPENING, openingOn, standAt, type Opening } from './opening';
import { Places } from './places';
import { Events, createStore, type ReadStore, type Store } from './store';
import { Streets, mapPrint } from './streets';
import { MINIMUM, pounds } from './tariff';
import { Trip, clamp, crow, inQueue, kerbSide, legTo, pointAt } from './trip';
import type { ArchView, GameEvents, GameView, HutView, Mode, NavView, Notice, Phase, RegularView, RunView, SaveView, YearView } from './view';

export const TICK = 1 / 60;
export interface GameOptions {
  world: SimWorld; library: Library; storage: SaveStorage; /** Luck for a new game. */ seed?: number; /** Today where the player is, YYYY-MM-DD. */ today?: () => string;
  /** How long a recorded line lasts, once there are recordings. */ duration?: (line: Line) => number | undefined; /** The page's address, for the shared result. */ url?: string;
}
export interface Settings { /** 1 is normal, 1.4 is slower talk and more time to answer. */ talk: number; /** Never run out of time to answer. */ patient: boolean }

interface Shift { chapter: Chapter; cruise: boolean; slots: number[]; slot: number; stage: 'looking' | 'fare' | 'home'; takings: number; tips: number; fares: number; satnavBeaten: number; seconds: number; learned: number; /** Letters from the police so far tonight. */ letters: number; /** The booking has been put back to this minute of the shift. */ booked?: number }
const BLANK: NavView = { mode: 'satnav', purpose: null, name: '', pin: null, area: null, route: null, along: 0, metres: 0, seconds: 0, next: null, street: '', postcode: '', borough: '', newStreet: false, offRoute: false };
/** Pull up this close and they get straight in. Stop a bit short and they come over to you, after a moment. */
const REACH = 6.5, WALK = 17, /** Whoever has booked runs after a cab that has pulled up too far along. */ RUN = 38, WALK_AFTER = 1.4, HOME_REACH = 30, AUTOSAVE = 15; /** Skipping the empty road puts you about this many metres short of them. */ const SKIP_TO = 195; /** Street fares in a shift with no story in it. */ const PLENTY = 4; /** Minutes before a booking with a time on it from which nobody else gets in. */ const PRESSED = 8;
/** On the pedal for this many seconds without moving: stuck. Letting go of the turn-round button before this many ticks: a tap. */ const STUCK = 3, TAP = 25;
/** Stopped straight across the road from somebody. They come over, however wide it is: Aldwych and Theobalds Road are wider than `WALK`. */
const opposite = (c: CabState, from: Spot): boolean => { const dx = c.x - from.x, dz = c.z - from.z, s = Math.sin(from.heading), k = Math.cos(from.heading), out = dx * k + dz * s; return c.edge === from.edge && Math.abs(dx * s - dz * k) < 8 && out > 0 && out < 24; };

export class GameController {
  readonly view: ReadStore<GameView>; readonly world: SimWorld; readonly settings: Settings = { talk: 1, patient: false };
  private readonly store: Store<GameView>; private readonly events = new Events<GameEvents>(); private readonly box: SaveBox; private readonly stand: HailStand; private readonly lib: Library; /** Every place there is, and stand-ins for any the words want and the map lacks. */ readonly places: Places;
  private readonly stepper: Stepper;
  private data: SaveData; private streets: Streets; private rng: Rng; private mode: Mode = 'none'; private phase: Phase = 'title'; private paused = false;
  private shift: Shift | null = null; private fare: Fare | null = null; private story: Fare | null = null; private leading: Trip | null = null; private scene: StoryRide | null = null; private sceneId = ''; private left: { ped: number; t: number; /** Metres a second, and which way along the pavement. */ v: number; h: number; x: number; z: number }[] = [];
  private run: { r: TonightsRun; state: RunView['state']; seconds: number; trip: Trip; knocks: number; cameras: number; savoys: number; share: string; won: boolean; still: number; track: number[]; streets: string[]; yours: Float32Array | null; /** The way the sat-nav would have gone. */ said: Float32Array | null } | null = null;
  private lessons: Lessons; private cruisePin: Trip | null = null; private costs: { text: string; pence: number }[] = []; private hadTonight: string[] = []; private reading = false; private corner: GameView['corner'] = 'hut';
  private street = { name: '', postcode: '', borough: '', fresh: false }; private receipt: Receipt | null = null; private bills: Bill[] = []; private still = 0; /** Seconds on the pedal without getting anywhere. */ private pushing = 0; /** Ticks the turn-round button has been down, and how many turns there had been. */ private turning = 0; private turns = 0; private tenth = 0; private lastSave = 0; private cameraAt = -99; private edgeAt = -99; private lightAt = -99; private time = 0; private frame: StoryFrame | null = null; private revision = -1; private fareCount = 0; private last: { x: number; z: number };

  constructor(private readonly o: GameOptions) {
    this.world = o.world; this.lib = o.library; this.stepper = createStepper({ cab: o.world.cab, step: (i: CabInput) => this.tick(i) } as SimWorld); this.places = new Places(o.world.map, o.library); this.box = new SaveBox(o.storage); this.last = { x: o.world.cab.x, z: o.world.cab.z };
    const loaded = this.box.load(); this.data = loaded.data ?? newSave(o.seed ?? 1); this.rng = createRng(hashString(`game ${this.data.n}`, this.data.seed)); this.lessons = new Lessons(this.life.learned);
    this.streets = new Streets(o.world.map, this.data.streets); this.stand = new HailStand(o.world, o.library.hails, this.rng.fork('hails'), this.places);
    Object.assign(this.settings, { talk: num(this.data.settings.talk, 1), patient: this.data.settings.patient === true });
    this.store = createStore<GameView>({
      mode: 'none', phase: 'title', corner: 'hut', paused: false, reading: false, clock: this.clockView(), shift: null, fare: null, hails: [], nav: BLANK, story: null, moods: {}, money: this.life.money, points: this.life.points, light: true, prompt: '', lesson: null, receipt: null, hut: null, arch: null, year: null, run: null,
      streets: { count: this.streets.count, share: this.streets.share }, canLeave: false, canSkip: false, canThrowOut: false, stopFirst: false, hasButton: hasButton(this.life), saveNotice: loaded.state === 'older' || loaded.state === 'lost' ? loaded.state : '', canResume: this.data.at !== 'title', saves: this.shelve(),
    });
    this.view = this.store; this.listen();
  }
  on<K extends keyof GameEvents>(k: K, fn: (e: GameEvents[K]) => void): () => void { return this.events.on(k, fn); }
  private get life(): Life { return this.data.life; }
  /** For tests and the bot: what is really going on. */
  get inside(): { life: Life; fare: Fare | null; waiting: Fare | null; shift: Shift | null; stand: HailStand; streets: Streets; scene: StoryRide | null } { return { life: this.life, fare: this.fare, waiting: this.story, shift: this.shift, stand: this.stand, streets: this.streets, scene: this.scene }; }

  // ---- Every frame

  /** Moves everything on by `seconds` of real time: call once a frame, then draw `cab`. Returns how far the frame is between two ticks, 0 to 1. */
  update(seconds: number, input: CabInput = NO_INPUT): number { if (!this.paused && this.phase !== 'title') this.stepper.advance(seconds, () => input); return this.stepper.alpha; }
  /** The cab as it should be drawn this frame. `world.cab` moves in sixtieths of a second and would judder. */
  get cab(): CabState { return this.phase === 'title' ? this.world.cab : this.stepper.cab; }
  /** Exactly one tick. Bots use this. */
  tick(input: CabInput = NO_INPUT): void {
    const { world } = this; this.time += TICK;
    const parked = this.phase !== 'driving' || this.run?.state === 'done' || this.reading;
    let i = parked ? { ...NO_INPUT, brake: 1, handbrake: true } : input;
    const kit = cabKit(world.cab), wait = this.fare?.story?.waitingFor, request = wait?.kind === 'action' ? wait.action : '';
    kit.passenger = this.fare?.trip?.leg.stop ? this.fare.trip.leg : this.fare ? null : this.story?.plan.from ?? null;
    if (!this.fare && world.cab.forHire) for (const offer of this.stand.offers) {
      if (!kit.passenger || crow(offer.plan.from, world.cab) < crow(kit.passenger, world.cab)) kit.passenger = offer.plan.from;
    }
    if (request === 'lights-off') kit.darkRequested = true;
    if (request === 'lights-on') kit.darkRequested = false;
    const month = this.shift?.chapter.month ?? 0;
    const fitted = hasButton(this.life) || month >= 7;
    const fittings = kit.fittings ??= { mirror: true, lights: true };
    fittings.jump = fitted || request === 'button';
    fittings.brassHorn = fitted;
    // The programme handles the physical switch. The year owns the seal, including after a reload.
    kit.brassSeal = this.life.brassUsed ? 'spent' : month === 12 && request === 'brass' && !this.shift?.cruise ? 'open' : 'sealed';
    if (i.boost && !fitted) i = { ...i, boost: false };
    if (i.jump && !fittings.jump) i = { ...i, jump: false };
    if (i.heat && ![7, 12].includes(this.shift?.chapter.month ?? 0) && !request.startsWith('heat-')) i = { ...i, heat: false };
    if (this.fare) i = this.fare.steer(i);
    world.step(i);
    this.pushing = !parked && i.throttle > 0.1 && !i.reverse && i.brake < 0.3 && !i.handbrake && !i.savoy && Math.abs(world.cab.speed) < 0.5 ? this.pushing + TICK : 0;
    // On a phone a tap on the bent arrow does nothing, and nothing said that it has to be held.
    if (!parked && input.savoy) { if (!this.turning++) this.turns = this.life.stats.savoys; }
    else { if (!parked && this.turning && this.turning < TAP && this.thumbs && this.turns === this.life.stats.savoys && this.lessons.now?.id !== 'savoy') this.lessons.turnBack(); this.turning = 0; }
    if (i.heat) this.notice({ kind: 'note', text: kit.heat ? 'HEAT on' : 'HEAT off' });
    if (this.phase === 'driving') this.drive();
    if (this.scene) { try { this.scene.tick(TICK); } catch (e) { this.events.emit('trouble', { what: `${this.sceneId}: ${(e as Error).message}` }); this.endScene(); } if (this.scene?.frame.done) this.endScene(); }
    for (const p of this.left) if (p.v && p.t > 0.6) { p.x += Math.sin(p.h) * p.v * TICK; p.z -= Math.cos(p.h) * p.v * TICK; world.setPed(p.ped, { x: p.x, z: p.z, heading: p.h, anim: p.v > 3 ? 'run' : 'walk' }); }
    if ((this.tenth += TICK) >= 0.1) { this.slow(this.tenth); this.tenth = 0; }
    this.showStory();
  }
  private drive(): void {
    const c = this.world.cab, { life } = this; this.still = Math.abs(c.speed) < 0.4 ? this.still + TICK : 0;
    if (this.run) { this.runTick(); return; }
    const s = this.shift; if (!s || this.reading) return; s.seconds += TICK;
    if (this.fare) {
      this.fare.tick(TICK);
      if (this.fare.phase === 'over') this.fareOver();
    } else if (this.still > 0.3) {
      const reach = this.still > WALK_AFTER ? WALK : REACH;
      if (this.story && (this.story.distance() < reach || (this.still > WALK_AFTER && opposite(c, this.story.plan.from)) || (this.still > 4.5 && this.story.distance() < RUN && this.sameStreet(this.story.plan.from.edge)))) this.pickUp(this.story);
      else if (c.forHire && !this.pressed) { const o = this.stand.beside(reach, life, this.moment()) ?? (this.still > 2.2 ? this.stand.keen(42) : null); if (o) this.answerHail(o); }
      if (!this.fare && s.stage === 'home' && this.still > 0.8 && this.leading && crow(c, this.leading.leg) < HOME_REACH) this.goHome();
    }
    life.stats.seconds += TICK; if (this.time - this.lastSave > AUTOSAVE) this.save();
  }
  /** A booking with a time on it is about to begin. Its clock runs from when they get in, so a street fare now would have them say "before ten past two" at a quarter past. */
  private get pressed(): boolean { const s = this.shift; return !!s && !s.cruise && !this.fare && !!this.story?.plan.script?.ride.goals.some((g) => g.kind === 'arrive-by') && chapterMinute(s.chapter, this.world.clock) > this.booked() - PRESSED; }
  /** Whoever still has an arm up thinks better of it and walks on. */
  private armsDown(): void { for (const o of [...this.stand.offers]) { const { x, z, heading } = o.plan.from; this.world.setPed(o.ped, { hailing: false, anim: 'walk' }); this.left.push({ ped: o.ped, t: 0, v: 1.35, h: heading, x, z }); this.stand.take(o); } this.stand.clear(); }
  private sameStreet(edge: number): boolean { const { edges, names } = this.world.map.graph, here = edges[this.world.cab.edge], there = edges[edge]; return !!here && !!there && (here === there || (here.name === there.name && !!names[here.name])); }
  private sky?: WeatherPreset;
  /** The sky of the hour, in so many seconds. After a card with the time it has been so for a while, and the road is as wet as it should be. */
  private updateForecast(over = 25): void {
    const s = this.shift;
    if (!s || s.cruise) return;
    const next = forecast(s.chapter, chapterMinute(s.chapter, this.world.clock));
    if (this.sky !== next) { this.sky = next; this.world.setWeather(next, over); }
  }
  /** Ten times a second. */
  private slow(dt: number): void {
    const { world, life } = this, c = world.cab; this.settle();
    { const now = !!this.frame?.choices.length; if (this.asking && !now) life.stats.answers++; this.asking = now; }
    if (this.phase === 'driving') {
      const moved = crow(c, this.last); if (moved < 30) { life.stats.metres += moved; if (this.shift && !this.shift.cruise) life.battery = clamp(life.battery - moved / 52000, 0.05, 1); } this.last = { x: c.x, z: c.z };
      const name = this.streets.learn(c.edge); if (name) { this.street.fresh = true; if (this.shift) this.shift.learned++; this.events.emit('street', { name, count: this.streets.count }); }
      const s = this.shift; if (s && !s.cruise) { life.damage = Math.max(life.damage, c.damage); life.dirt = c.dirt; }
      if (s) {
        this.updateForecast();
        if (this.leading) this.leading.update(dt); else if (!this.fare && !this.stand.early && !life.stats.fares) this.leadOn();
        const pressed = this.pressed; if (pressed && this.stand.offers.length) this.armsDown();
        if (!this.fare && !(s.cruise && this.story)) this.stand.update(c.forHire && !pressed ? dt : 0, life, this.moment(), workAbout(this.moment()));
        // While you look for work the evening waits for you, more or less.
        world.clock.rate = !s.cruise && !this.fare && this.story && chapterMinute(s.chapter, world.clock) > this.booked() + 25 ? 0.6 : 4;
      }
      this.cruisePin?.update(dt); if (this.cruisePin && crow(c, this.cruisePin.leg) < 25) this.cruisePin = null;
      const r = this.run; if (r) { r.trip.update(dt); const n = r.track.length; if (r.state === 'going' && (n < 2 || Math.hypot(c.x - r.track[n - 2], c.z - r.track[n - 1]) > 7)) { r.track.push(Math.round(c.x), Math.round(c.z)); if (this.street.name && r.streets.at(-1) !== this.street.name) r.streets.push(this.street.name); } }
      const f = this.fare; if (!this.reading) this.lessons.step(dt, { speed: c.speed, steer: Math.min(1, Math.abs(c.steerAngle) * 2.5), light: c.forHire || !!r, fare: !!f, riding: f?.phase === 'riding' && !f.arrived, toPickup: f ? Infinity : this.nearestArm(), turn: !life.stats.savoys && !!f?.goals?.goals.some((g) => g.kind === 'do' && g.action === 'savoy'), toDrop: f?.trip ? crow(c, f.trip.last_) : Infinity, asked: (this.frame?.choices.length ?? 0) > 0, stuck: this.pushing > STUCK && !inQueue(world), boarded: f?.phase === 'boarding', arrived: f?.arrived ?? false, fares: life.stats.fares, seconds: life.stats.seconds, satnav: life.navigation === 'satnav', fittings: f?.plan.script?.ride.epilogue ? undefined : cabKit(world.cab).fittings });
    }
    for (const p of this.left) p.t += dt;
    for (const p of this.left.filter((x) => x.t > (x.v ? 24 : 60) || (x.t > 6 && this.farFrom(x.ped, 90)))) { world.removePed(p.ped); this.left.splice(this.left.indexOf(p), 1); }
    this.show();
  }
  /** Down the pavement and out of the story. `v` of 0 stays where it is until nobody is looking. */
  private walkOff(ped: number, v: number, back: boolean): void { const p = this.world.peds.find((q) => q.id === ped), c = this.world.cab; if (p) this.left.push({ ped, t: 0, v, h: c.heading + (back ? Math.PI : 0) - (back ? -0.05 : 0.05), x: p.x, z: p.z }); }
  private farFrom(ped: number, d: number): boolean { const p = this.world.peds.find((x) => x.id === ped); return !p || crow(p, this.world.cab) > d; }
  /** Metres to whoever is nearest of those who want this cab. */
  private nearestArm(): number { const c = this.world.cab; return Math.min(this.story?.distance() ?? Infinity, ...(this.pressed ? [] : this.armsAbout())); }
  private armsAbout(): number[] { const c = this.world.cab; return [...this.stand.offers.map((o) => crow(o.plan.from, c)), ...this.stand.crowd().filter((p) => p.hailing).map((p) => crow(p, c))]; }
  private moment(): Moment { const k = this.world.clock, s = this.shift; return { month: s?.chapter.month ?? k.month, half: s?.chapter.half === 'night' && k.minutes > 480 && k.minutes < 960 ? 'day' : s?.chapter.half ?? 'night', minutes: k.minutes, weekday: k.weekday, weather: this.world.weather.preset, flags: this.life.flags }; }

  private listen(): void {
    const w = this.world, driving = (): boolean => this.phase === 'driving' && !this.paused;
    /** The letter from the police. Only a story shift costs money. */
    const caught = (what: string): void => {
      const where = this.street.name || undefined; if (this.run) this.run.cameras++;
      if (!this.shift || this.shift.cruise) { this.notice({ kind: 'note', text: `${what}. This one is on the house` }); return; }
      // Nobody knows where the cameras are on their first night. The second one costs money.
      if (!this.life.learned.includes('letter')) { this.life.learned.push('letter'); this.notice({ kind: 'note', text: `${what}. Only a warning, this once` }); return; }
      const o = offend(this.life, where ? `${what}, ${where}` : what, this.when(), this.shift.letters++); if (!o) { this.notice({ kind: 'note', text: `${what}. They have run out of envelopes` }); return; }
      this.notice({ kind: 'fine', amount: -o.pence, what: o.points ? what : `${what}. The awareness course again`, ...(where ? { where } : {}), ...(o.points ? { points: o.points } : {}) }); if (this.fare) this.costs.push({ text: where ? `${what}, ${where}` : what, pence: -o.pence });
    };
    w.on('brassSealed', ({ spent }) => {
      if (spent) return;
      this.fare?.senses?.sealed();
      this.notice({ kind: 'note', text: 'The brass horn is sealed' });
    });
    w.on('cabAction', ({ action, active }) => {
      if (driving()) this.lessons.did(action);
      if (action === 'brassHorn' && active) { this.life.brassUsed = true; this.events.emit('sound', { name: 'ships-horn' }); this.events.emit('sound', { name: 'windows-shatter' }); }
      if (action === 'mirror') this.notice({ kind: 'note', text: active ? 'Mirror up' : 'Mirror down' });
      if (action === 'lights') this.notice({ kind: 'note', text: active ? 'Lights out' : 'Lights automatic' });
    });
    w.on('unlit', () => { if (driving()) caught('Driving without lights'); });
    // The flash goes off as early as the real ones do. Paper comes for speeding, not for keeping up with the traffic.
    w.on('speedCamera', (e) => { if (!driving() || this.time - this.cameraAt < 6 || e.mph < e.limitMph * 1.2 + 6) return; this.cameraAt = this.time; caught(`${Math.round(e.mph)} in a ${e.limitMph}`); });
    // Not every light has a camera on it, but you never know which.
    w.on('redLight', (e) => { if (!driving() || this.time - this.lightAt < 6) return; this.lightAt = this.time; if (hashString(`light ${e.signal}`, this.data.seed) % 12 === 0) caught('Red light'); });
    w.on('savoyTurn', () => { if (!driving()) return; this.life.stats.savoys++; this.lessons.did('savoy'); this.lessons.did('edge'); if (this.run?.state === 'going') this.run.savoys++; });
    w.on('collision', (e) => { if (e.impulse > 2600 && this.run?.state === 'going') this.run.knocks++; });
    w.on('mapEdge', () => { if (!driving()) return; this.lessons.turnBack(); if (this.time - this.edgeAt < 20) return; this.edgeAt = this.time; this.notice({ kind: 'note', text: 'That is my lot. Not going past here' }); });
    w.on('rescued', () => { if (!driving()) return; this.pushing = 0; this.lessons.did('back'); this.notice({ kind: 'note', text: 'Back on the road' }); });
    w.on('busLane', () => { if (driving()) this.lessons.hint('buslane'); });
    w.on('street', (e) => { this.street = { name: e.name, postcode: e.postcode, borough: e.borough, fresh: !!e.name && !this.streets.knows(e.name) }; });
  }
  private when(): { month: number; half: Half; minutes: number } { const c = this.shift?.chapter ?? this.lastChapter; return { month: c?.month ?? this.data.month, half: c?.half ?? 'night', minutes: Math.floor(this.world.clock.minutes) }; }
  private notice(n: Notice): void { this.events.emit('notice', n); }

  // ---- Starting and stopping

  /** Wipes the year and goes back to the first of January. */
  newGame(seed = (this.data.seed * 16807 + 1) % 2147483647): void { const settings = this.data.settings, streets = this.streets.save(), runs = this.life.runs; this.stopAll(); const navigation = this.life.navigation; this.data = { ...newSave(seed), settings, streets, n: this.data.n }; Object.assign(this.life, { runs, navigation }); this.rng = createRng(hashString('game', seed)); this.lessons = new Lessons(this.life.learned); this.begin(1, 'night'); }
  /** Drives the next chapter, by day or by night. */
  startShift(half: Half): void {
    if (this.phase !== 'hut' && this.phase !== 'title' && this.phase !== 'year-end') return;
    if (this.before || this.data.ending || (this.data.at === 'year-end' && this.scene && this.lib.scenes.some((s) => s.scene?.finale))) return;
    // Whoever we never sat down with has talked all the same, and we said nothing to any of it.
    if (this.phase === 'hut' && this.data.at !== 'year-end') { this.leaveScene(); for (const x of this.scenes()) if (x.state === 'new') { this.talk(x.id); this.leaveScene(); } }
    // Rent left on the hatch goes on the slate, with a bit on top.
    if (this.phase === 'hut' && this.life.rent.due > 0) this.life.rent.due += LATE;
    if (this.data.at === 'year-end') this.anotherYear(half); else this.begin(this.data.month, half);
  }
  /** Where the save left off: in the middle of a shift, at the hut, or at the end of the year. */
  resume(): void {
    const d = this.data;
    if (d.at === 'year-end' && d.ending === 'credits') { this.rollCredits(); return; }
    if (d.at === 'year-end' && d.ending === 'january') { this.january(); return; }
    if (d.shift && d.at === 'driving') { if (this.restore(structuredClone(d.shift))) return; d.shift = null; }
    if (d.at === 'title') { this.begin(d.month, 'night'); return; }
    // The hut as it was left: the same night, the same bills, the same empty mug.
    const last = this.life.chapters.at(-1), r = d.rest;
    this.before = r?.before ? chapter(d.month, r.before) : null;
    const c = this.before ?? (last ? chapter(last.month, last.half) : null); this.lastChapter = c; this.bills = r?.bills ?? []; this.hadTonight = r?.had ?? [];
    this.world.setClock(r?.clock ?? (c ? clockAt(c, c.start + 330) : {})); this.world.setWeather((r?.weather ?? c?.weather ?? 'cloudy') as WeatherPreset, 0); this.world.clock.rate = 1; this.mend(); this.parkAtHut(); this.setPhase('story', 'hut');
    if (r?.scene) this.talk(r.scene.id, r.scene.saved);
    if (!this.scene) this.nextScene();
  }
  private begin(month: number, half: Half, saved?: ShiftSave): void {
    this.stopAll(); const c = chapter(month, half), { world, life } = this;
    if (!saved && !this.asked && month === 12 && hutScenes(this.lib, month, half, life.flags).some((s) => beforeWork(s) && !life.seenScenes.includes(s.ride.id))) {
      this.before = this.lastChapter = c;
      this.data.shift = null; this.hadTonight = []; this.bills = [];
      world.setClock(hutClock(c, BREAKFAST)!); world.setWeather(c.weather, 0); world.clock.rate = 1;
      this.parkAtHut(); this.setPhase('story', 'hut'); this.nextScene(); this.save();
      return;
    }
    const slots = this.slotsOf(month, half), asked = this.lib.rides.find((r) => r.ride.id === this.asked)?.ride;
    this.shift = { chapter: c, cruise: false, slots, slot: Math.max(0, asked && !saved ? slots.indexOf(asked.order) : 0), stage: 'looking', takings: 0, tips: 0, fares: 0, satnavBeaten: 0, seconds: 0, learned: 0, letters: 0 };
    if (saved) Object.assign(this.shift, { slot: saved.slot, stage: saved.stage === 'fare' ? 'looking' : saved.stage, takings: saved.takings, tips: saved.tips, fares: saved.fares, satnavBeaten: saved.satnavBeaten, seconds: saved.seconds, learned: saved.learned, letters: saved.letters ?? 0, booked: saved.booked });
    Object.assign(world.tuning, tuningOf(life)); Object.assign(world.cab, { battery: life.battery, damage: life.damage, dirt: life.dirt }); world.clock.rate = 4;
    this.setPhase('story', 'driving');
    if (saved) return;
    this.nextStory();
    const first = this.story?.plan.script?.ride, start = this.asked && first ? bookingMinute(c, first.time) - 5 : c.start, fresh = this.asked ? null : this.opening(c);
    // The very first fare is in the morning, with the badge an hour old. Then the card with the time says that it is evening.
    world.setClock(fresh ? morning(c) : atMinute(c, start)); this.sky = forecast(c, fresh ? OPENING.minutes : start); world.setWeather(this.sky, 0);
    // Close enough to be in the first fare inside a minute.
    if (fresh) { world.placeCab(fresh.cab.x, fresh.cab.z, fresh.cab.heading); this.stand.plant(waitAt(world.map, fresh.kerb, 1), life, this.moment(), OPENING.hail, OPENING.to); }
    else if (this.story) this.placeNear(this.story.plan.from, approach(this.story.plan.script!.ride, 125)); else { const hut = this.hutPlace(); world.placeCab(hut.stop.x, hut.stop.z, hut.stop.heading); }
    this.moved(); this.leadOn(); this.show(); this.save();
  }
  /** Where a brand new cab stands, or null when this is not anybody's first night, or not a map with the bridge on it. */
  private opening(c: Chapter): Opening | null {
    if (c.month !== 1 || c.half !== 'night' || this.life.stats.fares || this.life.chapters.length) return null;
    return openingOn(this.world.map);
  }
  /** Before anything has started: puts the cab and the evening where pressing start will, so that the street behind the front page is the one you are about to drive. On the first day it stands across the road, facing the lens, with Big Ben behind it. */
  rehearse(): void {
    if (this.phase !== 'title') return; const { data, world } = this, v = data.at === 'driving' ? data.shift : null, c = chapter(v?.month ?? data.month, v?.half ?? 'night');
    if (v) { world.setClock(v.clock); world.setWeather(v.weather as WeatherPreset, 0); world.placeCab(v.cab.x, v.cab.z, v.cab.heading, v.cab.y); return; }
    const first = data.at === 'title' ? bookings(this.lib, c.month, c.half).filter((r) => wants(r.ride.needs, this.life.flags)).sort((a, b) => a.ride.order - b.ride.order)[0]?.ride : undefined, from = first && this.places.get(first.pickup, first);
    const own = data.at === 'title' ? this.opening(c) : null; world.setClock(own ? morning(c) : clockAt(c, c.start)); world.setWeather(c.weather, 0);
    if (own) world.placeCab(own.front.x, own.front.z, own.front.heading); else if (from && first) this.placeNear(spotAt(from), approach(first, 125)); else this.parkAtHut();
  }
  /** For tests and films: any month's shift, whether or not its turn has come. */
  startChapter(month: number, half: Half): void { this.data.month = month; this.asked = ''; this.begin(month, half); }
  /** For tests, films and writers: straight to one ride, waiting just up the road, whatever has happened so far. */
  startRide(id: string): boolean { const r = this.lib.rides.find((x) => x.ride.id === id)?.ride; if (!r) return false; this.asked = id; this.data.month = r.month; this.begin(r.month, r.shift); return this.story?.id === id; }
  private asked = '';
  startCruise(o: { month?: number; minutes?: number; weather?: WeatherPreset; at?: string } = {}): void {
    this.save(); this.stopAll(); const { world } = this, month = o.month ?? 6, minutes = o.minutes ?? 22 * 60, half: Half = minutes >= 6 * 60 && minutes < 18 * 60 ? 'day' : 'night', c = chapter(month, half);
    this.shift = { chapter: c, cruise: true, slots: [], slot: 0, stage: 'looking', takings: 0, tips: 0, fares: 0, satnavBeaten: 0, seconds: 0, learned: 0, letters: 0 };
    Object.assign(world.tuning, tuningOf(this.life)); this.mend(); world.clock.rate = 4; world.setClock(clockAt(c, minutes)); world.setWeather(o.weather ?? c.weather, 0);
    const p = (o.at ? this.places.get(o.at) : undefined) ?? this.rng.pick(world.map.places.filter((x) => x.kind !== 'garage')), from = standAt(world.map, p); world.placeCab(from.x, from.z, from.heading); this.moved();
    this.setPhase('cruise', 'driving');
  }
  startRun(date = this.o.today?.() ?? '2027-01-01'): void {
    this.save(); this.stopAll(); const { world } = this, r = tonightsRun(world.map, date);
    Object.assign(world.tuning, { power: 1, grip: 1, brakes: 1, suspension: 1, boost: 1 }); this.mend(); world.clock.rate = 4;
    world.setClock({ month: r.month, day: r.day, weekday: r.weekday, minutes: r.start }); world.setWeather(r.weather, 0); world.placeCab(r.from.stop.x, r.from.stop.z, r.from.stop.heading); world.cab.forHire = false; this.moved();
    this.run = { r, state: 'ready', seconds: 0, trip: new Trip(world, [legTo(r.to, true)]), knocks: 0, cameras: 0, savoys: 0, share: '', won: false, still: 0, track: [], streets: [], yours: null, said: null };
    this.setPhase('run', 'driving');
  }
  /** Back to the front page. A story shift is saved where it stands. */
  quit(): void { if (this.phase === 'title') return; this.save(); if (this.shift?.cruise && this.phase === 'driving') { this.fare?.dispose(); this.fare = null; this.cruisePin = null; this.showStory(); this.setPhase('cruise', 'cruise-end'); return; } this.stopAll(); this.setPhase('none', 'title'); }
  pause(on: boolean): void { if (this.paused === on) return; this.paused = on; if (on) this.save(); this.store.set({ paused: on }); }
  private stopAll(): void { this.before = null; Object.assign(cabKit(this.world.cab), { mirrorUp: false, lightsOff: false, heat: false, scarf: this.life.flags.laurie_scarf }); this.scene = null; this.sceneId = ''; this.fare?.dispose(); this.story?.dispose(); this.fare = this.story = null; this.cruisePin = null; this.costs = []; this.reading = false; this.corner = 'hut'; this.stand.clear(); for (const p of this.left) this.world.removePed(p.ped); this.left = []; this.shift = null; this.run = null; this.leading = null; this.receipt = null; this.paused = false; this.frame = null; this.revision = -1; this.store.set({ story: null, moods: {} }); this.world.cab.forHire = true; this.world.cab.doorsOpen = 0; }
  /** A cab with nothing wrong with it: at the hut, and for drives that are not part of the story. */
  private mend(): void { Object.assign(this.world.cab, { battery: 1, damage: 0, dirt: 0 }); }
  private setPhase(mode: Mode, phase: Phase): void { this.mode = mode; this.phase = phase; if (mode === 'story') this.data.at = phase === 'driving' ? 'driving' : phase === 'year-end' || this.data.at === 'year-end' ? 'year-end' : 'hut'; this.events.emit('phase', { phase, mode }); this.show(); }
  private moved(): void { this.last = { x: this.world.cab.x, z: this.world.cab.z }; this.still = 0; }

  // ---- Story fares

  private slotsOf(month: number, half: Half): number[] { return [...new Set(bookings(this.lib, month, half).map((r) => r.ride.order))]; }
  private rideFor(order: number): RideScript | null {
    const { month, half } = this.shift!.chapter;
    if (this.asked) {
      const own = this.lib.rides.find((s) => s.ride.id === this.asked && s.ride.order === order);
      if (own) return own;
      this.asked = '';
    }
    return bookings(this.lib, month, half).find((r) => r.ride.order === order && wants(r.ride.needs, this.life.flags)) ?? null;
  }
  /** When the next story wants to be picked up, in minutes of the shift. */
  private booked(ride = this.story?.plan.script?.ride): number { const s = this.shift!; return s.booked ?? (ride ? bookingMinute(s.chapter, ride.time, this.world.clock.folded) : Infinity); }
  private nextStory(): void {
    const s = this.shift!;
    for (; s.slot < s.slots.length; s.slot++) {
      const script = this.rideFor(s.slots[s.slot]);
      if (!script) continue;
      if (script.ride.both) Object.assign(this.life.flags, missed(this.lib, s.chapter.month, s.chapter.half, this.life.flags));
      if (this.waitingForCab(script)) return;
    }
    this.story = null; s.stage = s.slots.length || s.fares >= PLENTY ? 'home' : 'looking'; this.leadOn();
  }
  private waitingForCab(script: RideScript): boolean {
    const pickup = this.places.get(script.ride.pickup, script.ride), to = this.places.get(script.ride.dropoff);
    if (!pickup || !to) return false;
    const from = waitAt(this.world.map, pickup, script.ride.passengers.length), plan: FarePlan = { kind: 'story', script, people: script.ride.passengers, from, to: to.id, via: bookingVia(script.ride) };
    const peds = plan.people.map((character, i) => this.world.spawnPed({ x: from.x - Math.sin(from.heading) * i * 0.8, z: from.z + Math.cos(from.heading) * i * 0.8, heading: from.heading + Math.PI / 2, character, anim: i ? 'talk' : 'hail', hailing: i === 0 }));
    this.story = this.makeFare(plan, peds); this.stood = paved(this.world.map, pickup) ? null : { story: this.story, pickup }; this.shift!.stage = 'looking'; this.leadOn(); return true;
  }
  /** A booking at the other end of town, where the map had not arrived yet: they stand where the cab will stop. */ private stood: { story: Fare; pickup: Place } | null = null;
  /** Once it has, they find the pavement. */
  private settle(): void {
    const { stood } = this, { map } = this.world; if (!stood || (stood.story === this.story && !paved(map, stood.pickup))) return; this.stood = null; if (stood.story !== this.story) return;
    const { from } = stood.story.plan, at = waitAt(map, stood.pickup, stood.story.people.length), way = this.leading?.leg; if (way && way.x === from.x && way.z === from.z) { way.x = at.x; way.z = at.z; } Object.assign(from, at);
    stood.story.peds.forEach((id, i) => this.world.setPed(id, { x: at.x - Math.sin(at.heading) * i * 0.8, z: at.z + Math.cos(at.heading) * i * 0.8 }));
  }
  private makeFare(plan: FarePlan, peds: number[], saved?: ShiftSave['fare']): Fare {
    const o: FareOptions = { luggage: (word) => this.life.lost.filter((item) => ('-' + slug(item.thing) + '-').includes('-' + word + '-')).length, next: (id) => this.lib.rides.find((r) => r.ride.id === id), checkpoint: () => this.save(), whereTo: (value) => { this.life.flags.where_to_answer = value; }, world: this.world, places: this.places, half: this.shift!.chapter.half, flags: this.life.flags, seed: saved?.seed ?? hashString(`${plan.script?.ride.id ?? 'quiet'} ${this.fareCount++}`, this.data.seed + this.data.n), satnav: () => this.life.navigation === 'satnav', duration: this.o.duration, slow: () => this.settings.talk, patient: () => this.settings.patient, haste: () => this.haste(), sound: (name, on) => this.events.emit('sound', on === undefined ? { name } : { name, on }), looks: (who, how) => this.events.emit('looks', { who, how }), weather: (w) => this.world.setWeather(w as WeatherPreset, 25), trouble: (what) => this.events.emit('trouble', { what }), enough: () => this.notice({ kind: 'note', text: 'They have had enough. Pull over anywhere' }), off: (ped) => this.walkOff(ped, 1.35, this.fareCount % 2 === 1), peds };
    return new Fare(plan, o, saved ?? undefined);
  }
  /** The way to the booking. Not while the first passenger of all has an arm up in front of us: "turn round" is no word to begin with. */
  private leadOn(): void { const s = this.shift; this.leading = null; if (!s || s.cruise || this.fare || (this.stand.early && !this.life.stats.fares)) return; const to = s.stage === 'home' ? legTo(this.hutPlace(), true) : this.story ? { x: this.story.plan.from.x, z: this.story.plan.from.z, name: this.story.plan.from.name, place: this.story.plan.from.place, pos: { edge: this.story.plan.from.edge, t: this.story.plan.from.t }, stop: true, heading: this.story.plan.from.heading } : null; if (to) this.leading = new Trip(this.world, [to]); }
  private pickUp(f: Fare): void {
    const s = this.shift!, ride = f.plan.script!.ride, { clock } = this.world, now = chapterMinute(s.chapter, clock), at = this.booked(ride);
    if (!s.cruise && now < at) { const from = clockText(clock.minutes); this.world.setClock(atMinute(s.chapter, at)); this.updateForecast(at - now > 10 ? 0 : 25); if (at - now > 10) this.events.emit('jump', { from, to: clockText(clock.minutes), line: between(at - now) }); }
    if (ride.weather && ride.weather !== this.world.weather.preset) this.world.setWeather(ride.weather, 20);
    this.story = null; this.fare = f; s.stage = 'fare'; this.leading = null; this.receipt = null; this.stand.clear(); f.board();
    this.events.emit('aboard', { people: f.people, story: true, title: f.title }); this.save();
  }
  private answerHail(o: Parameters<HailStand['take']>[0]): void {
    this.stand.take(o); const f = this.makeFare(o.plan, [o.ped]); this.fare = f; this.leading = null; this.receipt = null; f.board(); this.events.emit('aboard', { people: f.people, story: false, title: f.title });
  }
  private fareOver(): void {
    const f = this.fare!, r = f.receipt!, s = this.shift!, { life } = this, story = f.plan.kind === 'story', when = { month: s.chapter.month, half: s.chapter.half, minutes: Math.floor(this.world.clock.minutes) };
    f.peds.forEach((ped, i) => this.walkOff(ped, r.outcome === 'runner' ? 4.6 : r.outcome === 'thrown-out' ? 2 : 1.35, r.outcome !== 'runner' && (this.fareCount + i) % 2 === 1)); f.peds = []; this.fare = null; this.world.cab.forHire = true; this.receipt = r;
    s.fares++; s.takings += r.fare + r.extras; s.tips += r.tip; life.stats.fares++; life.stats.best = Math.max(life.stats.best, r.fare + r.extras + r.tip); if (r.outcome === 'runner') life.stats.runners++;
    if (!s.cruise) {
      if (r.fare + r.extras) post(life, { ...when, kind: 'fare', text: r.to ? `${r.from} to ${r.to}` : r.from, pence: r.fare + r.extras });
      if (r.tip) post(life, { ...when, kind: 'tip', text: r.title, pence: r.tip });
      r.left.forEach((thing, i) => life.lost.push({ id: `${r.id || 'quiet'}-${s.chapter.month}-${s.fares}-${i}`, thing, from: r.id, name: r.title, month: s.chapter.month, story }));
      if (life.lost.length > 40) life.lost.splice(0, life.lost.length - 40);
    }
    r.number = String(216 + life.stats.fares).padStart(6, '0'); r.costs = this.costs; this.costs = [];
    const mess = MESS[Math.min(3, Math.round(r.mess))]; if (mess) { r.costs.push({ text: 'Cleaning the back seat', pence: mess }); if (!s.cruise) { post(life, { ...when, kind: 'clean', text: `Cleaning up after ${r.title}`, pence: -mess }); this.notice({ kind: 'cost', amount: mess, what: 'Cleaning the back seat' }); } }
    if (r.tip) this.notice({ kind: 'tip', amount: r.tip, why: r.reasons.filter((x) => x.pence > 0).sort((x, y) => y.pence - x.pence)[0]?.text ?? 'the usual' });
    if (r.id && !story) life.heard[r.id] = (life.heard[r.id] ?? 0) + 1;
    if (r.satnav?.won && r.outcome === 'paid') { s.satnavBeaten++; life.stats.satnavBeaten++; }
    Object.assign(life.flags, f.flags()); cabKit(this.world.cab).scarf = String(life.flags.laurie_scarf ?? 'heart'); r.printed = !s.cruise && (story || life.stats.fares === 1); this.reading = r.printed; this.events.emit('receipt', r);
    if (s.cruise && f.plan.script?.ride.epilogue) delete this.data.ending;
    if (story && !s.cruise) {
      life.rides[r.id] = { month: s.chapter.month, half: s.chapter.half, outcome: r.outcome, fare: r.fare + r.extras, tip: r.tip, seconds: Math.round(r.seconds), satnavSeconds: r.satnav?.seconds ? Math.round(r.satnav.seconds) : null, goals: r.goals.map((g) => g.state === 'done') };
      if (f.plan.script!.ride.weather && this.world.weather.preset !== this.sky) this.world.setWeather(this.sky ?? s.chapter.weather, 40);
      s.slot++; delete s.booked; this.nextStory();
    } else if (!s.cruise && !s.slots.length) this.nextStory();
    else {
      this.leadOn();
      // The first street fare takes us on to the booking. Further hails mean the driver is cruising.
      if (!this.reading && !s.cruise && this.story && s.fares === s.slot + 1 && this.story.distance() > SKIP_TO + 40) this.later();
    }
    this.save();
  }

  // ---- What the player can press

  choose(index: number): void { (this.scene ?? this.fare?.story)?.choose(index); this.showStory(); }
  /** The player drives with their thumbs. The page says so. */ thumbs = false; private asking = false;
  /** Thumbs cannot steer and answer, and nobody can read their first questions while finding the brake. So on the move the time hardly runs. */
  private haste(): number { return Math.abs(this.world.cab.speed) > 2 && (this.thumbs || this.life.stats.answers < 3) ? 0.25 : 1; }
  /** Say nothing. */
  silence(): void { const s = this.scene ?? this.fare?.story, c = s?.frame.choices.find((x) => x.silence); if (c) this.choose(c.index); }
  /** The voice has finished this line, or the player skipped it. */
  lineDone(id?: string): void { (this.scene ?? this.fare?.story)?.lineDone(id); }
  setNavigation(mode: 'satnav' | 'knowledge'): void { if (mode === 'knowledge' && this.life.navigation !== mode && this.phase === 'driving') this.lessons.hint('knowledge'); this.life.navigation = mode; this.show(); }
  set(s: Partial<Settings>): void { Object.assign(this.settings, s); Object.assign(this.data.settings, s); }
  /** Tears off the receipt and gets back to work. */
  tearReceipt(driveFromHere = false): void {
    if (!this.reading) return;
    this.reading = false; this.still = 0;
    if (!driveFromHere && this.story && this.receipt?.outcome !== 'thrown-out') {
      if (this.story.distance() > SKIP_TO + 40) this.later();
      if (this.shift?.slot === 1 && this.shift.fares === 1) this.stand.onWay(this.leading?.route ?? null);
    }
    // They have just read what it said: this is how to be quicker.
    if (this.receipt?.satnav) this.lessons.hint('satnav');
    this.show();
  }
  /** Something the page wants kept with the save. */
  remember(key: string, value: string | number | boolean): void { this.data.settings[key] = value; }
  recall(key: string): string | number | boolean | undefined { return this.data.settings[key]; }
  /** "Out." Only when stopped. */
  throwOut(): void { const f = this.fare; if (!f || f.phase !== 'riding' || f.arrived || Math.abs(this.world.cab.speed) > 1) return; if (f.stays) return; f.throwOut('you threw them out'); this.showStory(); }
  /** Skips the empty road: to just round the corner from the next story, or straight to the hut. */
  later(): void {
    const s = this.shift; if (!s || s.cruise || this.fare || this.phase !== 'driving') return; this.reading = false;
    if (s.stage === 'home') { this.goHome(); return; }
    if (!this.story || this.story.distance() < SKIP_TO) return;
    const ride = this.story.plan.script!.ride, before = clockText(this.world.clock.minutes), now = chapterMinute(s.chapter, this.world.clock), early = this.booked() - (s.slot === 1 && s.fares === 1 ? 18 : 3), at = early > now ? early : now + 4, gap = Math.max(4, Math.round(at - now));
    // Nobody is brought to a booking that is already over: they have been told it will be a few minutes later.
    if (at > this.booked() - 1) s.booked = Math.floor(at) + 3;
    this.stand.clear(); this.world.setClock(atMinute(s.chapter, at)); this.updateForecast(0);
    this.placeNear(this.story.plan.from, approach(ride, SKIP_TO)); this.moved(); this.nameStreet(); this.leadOn(); this.receipt = null; this.events.emit('jump', { from: before, to: clockText(this.world.clock.minutes), line: between(gap), place: this.story.plan.from.name }); this.save(); this.show();
  }
  /** The street the cab has been put in. The world only names one once the wheels have turned in it, and until then the plate would show the one we left. */
  private nameStreet(): void { const { graph } = this.world.map, { cab } = this.world, e = graph.edges[cab.edge >= 0 ? cab.edge : graph.nearestEdge(cab.x, cab.z, { maxDist: 40, profile: 'cab' })?.edge ?? -1], name = e ? graph.names[e.name] ?? '' : ''; this.street = { name, postcode: e?.postcode ?? '', borough: e ? graph.boroughs[e.borough] ?? '' : '', fresh: !!name && !this.streets.knows(name) }; }
  /** Where `later()` would put the cab, while a receipt is being read: its streets can be fetched meanwhile. */
  get ahead(): P2 | null { const s = this.shift, next = this.story; return s && !s.cruise && s.stage !== 'home' && !this.fare && this.reading && next?.plan.script && next.distance() > SKIP_TO + 40 && this.receipt?.outcome !== 'thrown-out' ? this.spotNear(next.plan.from, approach(next.plan.script.ride, SKIP_TO)) : null; }
  /** Puts the cab about this far short of somewhere, on the road that leads to it. */
  private placeNear(to: Spot, metres: number): void { const at = this.spotNear(to, metres); this.world.placeCab(at.x, at.z, at.heading); }
  private spotNear(to: Spot, metres: number): P2 & { heading: number } {
    const { map } = this.world, far = [...map.places].filter((p) => p.stop.edge !== to.edge).sort((a, b) => Math.abs(crow(a.stop, to) - metres * 2.2) - Math.abs(crow(b.stop, to) - metres * 2.2));
    for (const p of far.slice(0, 8)) {
      const r = map.graph.route({ edge: p.stop.edge, t: p.stop.t }, { edge: to.edge, t: to.t }, 'cab', { arrive: to.heading }); if (!r || r.length < 60) continue;
      // A point on a crossing can snap to the street underneath, or the opposite carriageway.
      // Check the actual route from the cut before putting the driver there.
      for (const delta of [0, -12, 12, -25, -50, -80]) {
        const at = pointAt(r.pts, r.length - metres - delta), heading = Math.atan2(at.dx, -at.dz);
        const road = map.graph.route(at, to, 'cab', { heading, arrive: to.heading });
        if (road && road.length <= metres + 35) return { x: at.x, z: at.z, heading };
      }
    }
    return { x: to.x + 2.1 * Math.cos(to.heading), z: to.z + 2.1 * Math.sin(to.heading), heading: to.heading };
  }

  // ---- The hut

  /** Which streets have been driven, for the map on the wall: `has(edge)`, `count`, `share`, and `revision` when it changes. */
  get driven(): Pick<Streets, 'has' | 'knows' | 'count' | 'share' | 'revision'> { return this.streets; }
  /** The green shelter by the river, or the nearest thing this map has to one. */
  hutPlace(): Place { const p = this.world.map.places; return p.find((x) => x.id === 'hut') ?? p.find((x) => x.kind === 'shelter') ?? p.find((x) => x.kind === 'rank') ?? p[0]; }
  private parkAtHut(): void { const h = this.hutPlace(); this.world.placeCab(h.stop.x, h.stop.z, h.stop.heading); this.moved(); }
  private goHome(): void {
    const s = this.shift!, { life } = this, c = s.chapter;
    const sitting = hutClock(c);
    if (sitting) this.world.setClock(sitting);
    // Even a very fast last run comes back to the hut in the new year.
    if (!nextChapter(c.month) && chapterMinute(c, this.world.clock) < 1440) this.world.setClock(atMinute(c, 1440));
    const minutes = Math.floor(this.world.clock.minutes);
    Object.assign(life.flags, missed(this.lib, c.month, c.half, life.flags));
    if (c.month === 7 && !hasButton(life)) { life.upgrades.push('button'); Object.assign(this.world.tuning, tuningOf(life)); }
    this.bills = settle(life, { month: c.month, half: c.half, minutes }); { const w = { month: c.month, half: c.half, minutes }, took = rentMan(life, w); if (took) this.bills.push({ kind: 'rent', text: 'The rent man came round', pence: -took }); const mug = whipRound(life, w); if (mug) this.bills.push({ kind: 'other', text: 'The hut had a whip-round', pence: mug }); } this.mend();
    const spent = life.ledger.filter((e) => e.month === c.month && e.half === c.half).reduce((n, e) => n + e.pence, 0);
    life.chapters.push({ month: c.month, half: c.half, takings: s.takings + s.tips, kept: spent, fares: s.fares, satnavBeaten: s.satnavBeaten });
    this.data.shift = null; this.stand.clear(); this.leading = null; this.receipt = null; this.parkAtHut(); this.world.clock.rate = 1; const next = nextChapter(c.month);
    if (next) this.data.month = next;
    this.shift = null; this.lastChapter = c; this.hadTonight = []; this.setPhase('story', 'hut'); if (!next) this.data.at = 'year-end';
    this.nextScene(); this.save();
  }
  private before: Chapter | null = null;
  private lastChapter: Chapter | null = null;
  private scenes(): RegularView[] {
    const c = this.lastChapter ?? { month: this.life.chapters.at(-1)?.month ?? 1, half: this.life.chapters.at(-1)?.half ?? ('night' as Half) }, seen = (id: string): boolean => this.life.seenScenes.includes(id);
    return hutScenes(this.lib, c.month, c.half, this.life.flags).filter((s) => beforeWork(s) === !!this.before).filter((s) => !seen(s.ride.id) || this.hadTonight.includes('scene ' + s.ride.id))
      .map((x) => ({ id: x.ride.id, who: x.ride.passengers[0], name: this.lib.characters[x.ride.passengers[0]]?.name ?? x.ride.title, doing: x.scene!.doing || x.ride.title, people: x.ride.passengers, state: seen(x.ride.id) ? 'talked' : 'new' }));
  }
  /** Sits down with someone at the hut. */
  talk(id: string, saved?: string): void {
    const s = this.lib.scenes.find((x) => x.ride.id === id), c = this.lastChapter;
    if (!s || this.phase !== 'hut' || this.scene || this.life.seenScenes.includes(id)) return;
    if (c && !saved && s.scene?.time) this.world.setClock(hutClock(c, s.scene.time)!);
    this.scene = new StoryRide(s, {
      drive: { ...AT_REST, month: () => c?.month ?? 1, dayShift: () => c?.half === 'day', clockMinutes: () => this.world.clock.minutes },
      saved, seed: hashString(id, this.data.seed), flags: this.life.flags, duration: this.o.duration, slow: this.settings.talk,
      patient: !s.scene?.changeover && this.settings.patient,
      order: (x) => {
        if (x.kind === 'sound' && !this.hushed) this.events.emit('sound', { name: x.name });
        if (x.kind === 'tip') post(this.life, { ...this.when(), kind: 'other', text: x.why, pence: Math.round(x.pounds * 100) });
        if (x.kind === 'where_to') this.life.flags.where_to_answer = x.value;
      },
    });
    this.sceneId = id;
  }
  /** The first of the night begins by itself. After that only what the year cannot do without: whoever drove the other half, breakfast on the last day, and the last page. Everybody else waits to be sat down with. */
  private nextScene(): void {
    const all = this.scenes().filter((s) => s.state === 'new'), must = (id: string): boolean => { const h = this.lib.scenes.find((s) => s.ride.id === id)?.scene; return !!this.before || this.data.at === 'year-end' || !!h?.changeover || !!h?.finale; };
    const scene = this.hadTonight.some((x) => x.startsWith('scene ')) ? all.find((s) => must(s.id)) : all[0];
    if (scene) this.talk(scene.id);
    else if (this.before) this.begin(this.before.month, this.before.half);
  }
  /** Not the last page of the year: that question is for the player. */
  private get canLeave(): boolean { return this.phase === 'hut' && !!this.scene && !this.lib.scenes.find((s) => s.ride.id === this.sceneId)?.scene?.finale; }
  /** Leaves them talking. It goes on to its end without us, and we say nothing to any of it, so everything that comes of it still does. */
  leaveScene(): void {
    const s = this.scene; if (!s || !this.canLeave) return; this.hushed = true;
    try { for (let i = 0; i < 5000 && !s.frame.done; i++) { const c = s.frame.choices; if (c.length) s.choose((c.find((x) => x.silence) ?? c[c.length - 1]).index); else s.lineDone(); s.tick(5); } } catch (e) { this.events.emit('trouble', { what: `${this.sceneId}: ${(e as Error).message}` }); }
    this.hushed = false; this.endScene(); this.showStory();
  }
  /** Nobody hears a cup fall in a talk they have walked away from. */ private hushed = false;
  private endScene(): void {
    this.hadTonight.push('scene ' + this.sceneId);
    Object.assign(this.life.flags, this.scene!.flags());
    if (!this.life.seenScenes.includes(this.sceneId)) this.life.seenScenes.push(this.sceneId);
    const last = this.lib.scenes.find((s) => s.ride.id === this.sceneId)?.scene?.finale;
    this.scene = null; this.sceneId = '';
    if (last && this.data.at === 'year-end') { this.rollCredits(); return; }
    this.nextScene(); this.save(); this.show();
  }
  buy(id: string): boolean { const u = UPGRADES.find((x) => x.id === id); if (!u || this.phase !== 'hut' || upgradeState(this.life, u) !== 'ready') return false; post(this.life, { ...this.when(), kind: 'arch', text: u.name, pence: -u.price }); this.life.upgrades.push(id); Object.assign(this.world.tuning, tuningOf(this.life)); this.save(); this.show(); return true; }
  /** Gives something found on the back seat to Reet, who knows a man. */
  handIn(id: string): boolean { const i = this.life.lost.findIndex((x) => x.id === id); if (i < 0 || this.phase !== 'hut') return false; const [item] = this.life.lost.splice(i, 1); post(this.life, { ...this.when(), kind: 'reward', text: `Handed in: ${item.thing}`, pence: rewardFor(item) }); if (item.from && item.story) this.life.flags[`returned_${item.from.replace(/-/g, '_')}`] = true; this.save(); this.show(); return true; }
  /** Something off the hatch. One of each a night. */
  order(id: string): boolean { const f = FOODS.find((x) => x.id === id); if (!f || this.phase !== 'hut' || this.hadTonight.includes(id) || this.life.money < f.price) return false; post(this.life, { ...this.when(), kind: 'food', text: f.name, pence: -f.price }); this.life.eaten[id] = (this.life.eaten[id] ?? 0) + 1; this.hadTonight.push(id); this.save(); this.show(); return true; }
  /** Round to Shelley's, over to the calendar, or back to the hatch. */
  go(to: GameView['corner']): void { if (this.phase !== 'hut') return; this.corner = to; this.show(); }
  payRent(): boolean { if (this.phase !== 'hut' || !payRent(this.life, this.when())) return false; this.save(); this.show(); return true; }
  /** The player has done something the game cannot see, such as opening the map: "map", "view". */
  did(lesson: LessonId): void { this.lessons.did(lesson); }
  /** Cruise: a pin on the map to be guided to, or none. */
  setPin(at: { x: number; z: number } | null): void { if (!this.shift?.cruise) return; const n = at && this.world.map.graph.nearestEdge(at.x, at.z, { maxDist: 200, profile: 'cab' }); this.cruisePin = n && at ? new Trip(this.world, [{ x: at.x, z: at.z, name: this.world.map.graph.names[this.world.map.graph.edges[n.edge].name] || 'Your pin', place: '', pos: { edge: n.edge, t: n.t }, stop: true }]) : null; this.show(); }
  private rollCredits(): void {
    const c = this.lastChapter;
    if (c && !nextChapter(c.month) && chapterMinute(c, this.world.clock) < 1530) {
      this.world.setClock(atMinute(c, 1530)); this.world.setWeather(forecast(c, 1530), 0);
    }
    this.data.ending = 'credits'; this.setPhase('story', 'year-end'); this.save();
    this.events.emit('credits', { answer: String(this.life.flags.where_to_answer ?? 'silence') });
  }
  /** Only the credits which follow Yusuf's question should move the cab. */
  afterCredits(): void {
    if (this.phase !== 'year-end' || this.data.ending !== 'credits') return;
    if (this.life.flags.where_to_answer === 'again') { this.anotherYear(); return; }
    this.data.ending = 'january'; this.january();
  }
  private january(): void {
    const script = this.lib.rides.find((r) => r.ride.epilogue);
    const minutes = script ? toMinutes(script.ride.time) : 20 * 60 + 5;
    if (!script) delete this.data.ending;
    this.startCruise({ month: 1, at: script?.ride.pickup, minutes, weather: script?.ride.weather ?? 'cloudy' });
    this.world.setClock({ month: 1, day: 2, weekday: 0, minutes });
    if (script) this.waitingForCab(script);
    this.show();
  }
  /** Leaves the hut for the last time this year. */
  endYear(): void { if (this.phase === 'hut' && this.data.at === 'year-end') this.setPhase('story', 'year-end'); this.save(); }
  /** Round again: the same life and the same cab, and the half of each month you did not drive. */
  anotherYear(half: Half = this.life.chapters.findLast((c) => c.month === 1)?.half === 'night' ? 'day' : 'night'): void {
    if (this.data.at !== 'year-end') return;
    const { life, data } = this;
    delete data.ending; delete life.brassUsed; data.month = 1; data.at = 'hut'; data.rest = null;
    life.flags = life.flags.cab_bought ? { cab_bought: life.flags.cab_bought } : {};
    life.rides = {}; life.heard = {}; life.seenScenes = []; life.offences = 0;
    this.asked = ''; this.begin(1, half);
  }

  // ---- Tonight's Run

  private runTick(): void {
    const r = this.run!, c = this.world.cab;
    if (r.state === 'ready') { if (Math.abs(c.speed) > 0.5) r.state = 'going'; return; }
    if (r.state !== 'going') return;
    r.seconds += TICK; c.forHire = false; r.still = Math.abs(c.speed) < 0.45 ? r.still + TICK : 0;
    if (r.still > 0.3 && crow(c, r.r.to.stop) < 26) {
      r.state = 'done'; r.yours = Float32Array.from(r.track); const way = this.world.map.graph.route(legTo(r.r.from, true).pos, legTo(r.r.to, true).pos, 'car', { flat: true }); r.said = way ? Float32Array.from({ length: (way.pts.length / 3) * 2 }, (_, i) => way.pts[(i >> 1) * 3 + (i & 1 ? 2 : 0)]) : null; const runs = this.life.runs, date = r.r.date, old = runs.find((x) => x.date === date); r.won = r.seconds <= r.r.satnav;
      if (old) { old.tries++; old.seconds = Math.min(old.seconds, r.seconds); } else runs.push({ date, seconds: r.seconds, satnavSeconds: r.r.satnav, tries: 1 }); if (runs.length > 400) runs.shift();
      r.share = shareText(r.r, { seconds: r.seconds, metres: r.trip.driven, wrongTurns: r.trip.wrongTurns, savoys: r.savoys, knocks: r.knocks, cameras: r.cameras, tries: old?.tries ?? 1, streak: this.streak(date) }, this.o.url); this.setPhase('run', 'run-end'); this.save();
    }
  }
  private streak(date: string): number { const days = new Set(this.life.runs.map((x) => x.date)); let n = 0; for (let t = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)); days.has(new Date(t).toISOString().slice(0, 10)); t -= 86400000) n++; return n; }

  // ---- Saving

  /** Without a slot this is the save that looks after itself. */
  save(slot: Slot = 'auto'): boolean {
    this.lastSave = this.time; const s = this.shift, c = this.world.cab, k = this.world.clock;
    this.data.streets = this.streets.save(); this.data.when = this.o.today?.() ?? this.data.when;
    // While they are getting out nothing is settled yet. The save from a moment ago, with them still talking at the kerb, is the one to keep.
    if (s && !s.cruise && this.phase === 'driving' && this.fare?.phase !== 'leaving') this.data.shift = { mode: 'story', month: s.chapter.month, half: s.chapter.half, slot: s.slot, stage: s.stage, takings: s.takings, tips: s.tips, fares: s.fares, satnavBeaten: s.satnavBeaten, booked: s.booked, cab: { x: c.x, y: c.y, z: c.z, heading: c.heading, lightsOff: cabKit(c).lightsOff, mirrorUp: cabKit(c).mirrorUp, heat: cabKit(c).heat }, clock: { folded: k.folded, month: k.month, day: k.day, weekday: k.weekday, minutes: k.minutes }, weather: this.world.weather.preset, fare: this.fare && this.fare.phase === 'riding' ? structuredClone(this.fare.save()) : null, arms: this.arms(), seconds: s.seconds, learned: s.learned, letters: s.letters, receipts: s.fares };
    if (this.phase === 'hut') this.data.rest = { before: this.before?.half, ...(this.scene ? { scene: { id: this.sceneId, saved: this.scene.save() } } : {}), clock: { folded: k.folded, month: k.month, day: k.day, weekday: k.weekday, minutes: k.minutes }, weather: this.world.weather.preset, bills: this.bills, had: this.hadTonight };
    const ok = (slot === 'auto' ? this.box : new SaveBox(this.o.storage, slot)).save(this.data); this.shelve(slot); if (!ok) this.store.set({ saveNotice: 'full' }); else if (this.store.state.saveNotice === 'full') this.store.set({ saveNotice: '' }); this.events.emit('saved', { ok }); return ok;
  }
  /** Everybody with an arm up near the cab, and whoever is just getting in: nothing has been said yet, so they can do it again. */
  private arms(): ShiftSave['arms'] {
    const f = this.fare, all = this.stand.offers.map(({ plan, left }) => ({ plan, left })); if (f?.phase === 'boarding' && f.plan.kind === 'street') all.unshift({ plan: f.plan, left: 600 });
    return all.map(({ plan: { script, ...plan }, left }) => ({ plan: structuredClone(plan), script: script?.ride.id ?? null, left }));
  }
  /** Every save there is, the automatic one first. */
  saves(): SaveView[] { return this.store.state.saves; }
  private readonly shelf = new Map<Slot, SaveView | null>();
  /** Looks at one saved cab again, or at all of them. Reading them back is slow, so only when they have changed. */
  private shelve(only?: Slot): SaveView[] {
    for (const slot of SLOTS) if (!this.shelf.has(slot) || only === undefined || slot === only || slot === 'auto') {
      const d = slot === 'auto' && this.data.at !== 'title' ? this.data : new SaveBox(this.o.storage, slot).load().data, s = d?.at === 'driving' ? d.shift : null;
      this.shelf.set(slot, !d || d.at === 'title' ? null : { slot, plate: plateOf(d.seed), month: s?.month ?? d.month, half: s?.half ?? 'night', minutes: s?.clock.minutes ?? 0, job: s ? Math.min(s.slot + 1, Math.max(1, this.slotsOf(s.month, s.half).length)) : 0, money: d.life.money, hours: Math.round(d.life.stats.seconds / 360) / 10, when: d.when, auto: slot === 'auto', driving: s !== null });
    }
    const saves = SLOTS.flatMap((slot) => this.shelf.get(slot) ?? []); if (this.store && JSON.stringify(saves) !== JSON.stringify(this.store.state.saves)) this.store.set({ saves }); return saves;
  }
  /** Puts away what is going on and takes out another cab. */
  load(slot: Slot): boolean { if (slot === 'auto' && this.phase !== 'title') this.save(); const d = new SaveBox(this.o.storage, slot).load().data; if (!d) return false; this.stopAll(); d.n = Math.max(d.n, this.data.n); this.adopt(d); this.box.save(d); this.resume(); return true; }
  erase(slot: Slot): void { new SaveBox(this.o.storage, slot).clear(); if (slot === 'auto' && this.phase === 'title') { this.adopt(newSave((this.data.seed * 16807 + 1) % 2147483647)); this.store.set({ canResume: false }); } this.shelve(slot); }
  /** Takes over another life. How the player likes to be guided is theirs, not the cab's. */
  private adopt(d: SaveData): void { const { navigation } = this.life; this.data = d; d.life.navigation = navigation; this.streets = new Streets(this.world.map, d.streets); this.lessons = new Lessons(d.life.learned); this.bills = []; this.hadTonight = []; this.lastChapter = null; }
  private restore(v: ShiftSave): boolean {
    try {
      const { world } = this; this.begin(v.month, v.half, v); world.setClock(v.clock); this.sky = forecast(this.shift!.chapter, chapterMinute(this.shift!.chapter, world.clock)); world.setWeather(v.weather as WeatherPreset, 0); world.placeCab(v.cab.x, v.cab.z, v.cab.heading, v.cab.y); Object.assign(cabKit(world.cab), { lightsOff: !!v.cab.lightsOff, mirrorUp: !!v.cab.mirrorUp, heat: !!v.cab.heat }); this.moved(); const f = v.fare;
      if (f) {
        const script = f.script ? [...this.lib.rides, ...this.lib.hails].find((x) => x.ride.id === f.script) ?? null : null;
        // The words may have been taken out since. A street fare goes on in silence; a story starts again from the kerb.
        if (script || f.plan.kind === 'street') { const n = world.map.graph.nearestEdge(f.plan.from.x, f.plan.from.z, { maxDist: 60, profile: 'cab' }); this.fare = this.makeFare({ ...f.plan, from: n ? { ...f.plan.from, edge: n.edge, t: n.t } : f.plan.from, script }, [], f); if (this.fare.phase === 'riding') { this.shift!.stage = f.plan.kind === 'story' ? 'fare' : 'looking'; if (f.plan.kind === 'street') this.standStory(); this.show(); this.showStory(); return true; } this.fare.dispose(); this.fare = null; }
      }
      for (const a of v.arms ?? []) { const at = world.map.graph.nearestEdge(a.plan.from.x, a.plan.from.z, { maxDist: 60, profile: 'cab' }), script = this.lib.hails.find((x) => x.ride.id === a.script) ?? null; if (at) this.stand.again({ ...a.plan, from: { ...a.plan.from, edge: at.edge, t: at.t }, script }, a.left); }
      if (this.shift!.stage === 'home') this.leadOn(); else this.nextStory();
      this.show(); return true;
    } catch { this.stopAll(); return false; }
  }
  /** Puts the next story passenger back on the pavement while a street fare is still aboard. */
  private standStory(): void { const f = this.fare; this.fare = null; this.nextStory(); this.fare = f; this.leading = null; if (!f?.taxiAllowed) this.world.cab.forHire = false; }
  exportSave(): string { this.save(); return exportText(this.data); }
  /** False, and nothing changes, if the text is not a whole save. */
  importSave(text: string): boolean { const d = importText(text); if (!d) return false; this.stopAll(); d.n = Math.max(d.n, this.data.n); this.adopt(d); this.box.save(d); this.shelve('auto'); this.setPhase('none', 'title'); this.store.set({ canResume: d.at !== 'title', saveNotice: '' }); return true; }
  /** Another tab has written in the log book since we read it. Only matters on the front page: while we drive, nobody else writes. */
  reread(): void {
    if (this.phase !== 'title') return; const { data, state } = this.box.load(); if (state === 'lost' || data?.n === this.data.n) { this.shelve(); return; }
    this.stopAll(); this.adopt(data ?? newSave(this.data.seed)); this.shelf.clear(); this.shelve(); this.setPhase('none', 'title'); this.store.set({ canResume: this.data.at !== 'title', saveNotice: '' });
  }
  wipe(): void { this.stopAll(); this.box.clear(); this.adopt(newSave(this.o.seed ?? 1)); this.shelve('auto'); this.setPhase('none', 'title'); this.store.set({ canResume: false, saveNotice: '' }); }

  // ---- What the page sees

  private clockView(): GameView['clock'] { const k = this.world.clock; return { month: k.month, day: k.day, weekday: k.weekday, minutes: Math.floor(k.minutes), text: clockText(k.minutes) }; }
  private showStory(): void {
    // Somebody who is getting out has said all they are going to say.
    const f = (this.scene ?? (this.fare?.phase === 'riding' ? this.fare.story : null))?.frame ?? null;
    if (!f) { if (this.frame) { this.frame = null; this.revision = -1; this.store.set({ story: null, moods: {} }); } return; }
    if (f !== this.frame || f.revision !== this.revision) { this.frame = f; this.revision = f.revision ?? 0; this.store.set({ story: { ...f }, moods: f.moods ?? {} }); }
  }
  /** Where we are going: a fare, somebody waiting, the hut, or a pin on the map. */
  private get trip(): Trip | null { const f = this.fare; return this.run ? this.run.trip : f ? (f.phase === 'riding' ? f.trip : null) : this.cruisePin ?? this.leading; }
  /** The road ahead as the map wants it, or null when the driver is meant to know. */
  get route(): Route | null { return this.view.state.nav.route ? this.trip?.route ?? null : null; }
  private navView(): NavView {
    const f = this.fare, satnav = this.life.navigation === 'satnav' && !this.run && !f?.noNav, at = { street: this.street.name, postcode: this.street.postcode, borough: this.street.borough, newStreet: this.street.fresh, mode: satnav ? 'satnav' : 'knowledge' } as const;
    const { trip } = this;
    if (!trip || this.phase !== 'driving') return { ...BLANK, ...at };
    if (f?.anywhere && !f.arrived) return { ...BLANK, ...at, purpose: 'dropoff', name: 'Anywhere here' };
    const leg = trip.leg, vague = !!f?.plan.script?.ride.vague && f.plan.to === leg.place && !f.arrived, close = crow(this.world.cab, leg) < (vague ? 70 : 160), purpose = this.run ? 'finish' : f ? (trip.at < trip.legs.length - 1 && leg.stop ? 'stop' : 'dropoff') : this.cruisePin ? 'pin' : this.shift?.stage === 'home' ? 'home' : 'pickup', show = (satnav && !vague) || close || purpose === 'pickup' || purpose === 'pin';
    const off = hashString(leg.place || leg.name), a = (off % 628) / 100, r = 140;
    return { ...at, purpose, name: vague ? f!.plan.script!.ride.vague! : leg.name, pin: show ? { x: leg.x, z: leg.z } : null, area: vague && !close ? { x: leg.x + Math.cos(a) * 70, z: leg.z + Math.sin(a) * 70, r } : null, route: satnav && !vague ? trip.route?.pts ?? null : null, along: Math.round(trip.along), metres: Math.round(trip.nextStop().metres), seconds: Math.round(trip.secondsLeft()), next: satnav && !vague ? trip.nextTurn() : null, offRoute: trip.offRoute };
  }
  private promptText(): string {
    const f = this.fare, s = this.shift, c = this.world.cab;
    if (this.phase !== 'driving') return '';
    if (this.run) return this.run.state === 'ready' ? `To ${this.run.r.to.name}. The clock starts when you do` : crow(c, this.run.r.to.stop) < 60 ? 'Pull up' : '';
    if (f) {
      const wait = f.story?.waitingFor;
      if (wait?.kind === 'action') {
        const key: Record<string, string> = { 'mirror-up': 'U · Mirror up', 'mirror-down': 'U · Mirror down', 'lights-off': 'O · Lights off', 'lights-on': 'O · Lights on', 'taxi-on': 'L · TAXI on', 'taxi-off': 'L · TAXI off', button: 'T · Red button', brass: 'Y · Brass horn', 'heat-on': 'J · HEAT on', 'heat-off': 'J · HEAT off', horn: 'H · Horn' };
        if (key[wait.action]) return key[wait.action];
      }
      if (f.phase === 'boarding') return 'Hold it there'; if (f.phase === 'leaving') return f.receipt?.outcome === 'runner' ? 'Oi!' : ''; if (f.anywhere && !f.arrived) return 'Pull over anywhere, they want to get out'; if (f.story?.wantsStop) return 'Pull over!'; if (f.waitingAt) return f.people.length ? 'Hold it there' : 'Wait for them';
      if (f.arrived) return f.held ? '' : 'They have not finished talking';
      if (f.past) return 'Here will do. Pull in';
      const leg = f.trip?.leg; if (leg && crow(c, leg) < 45) { const k = kerbSide(this.world.map, c); return this.still > 0.3 && k && (k.gap > 2.3 || !k.withTraffic) ? 'A bit closer to the kerb' : 'Pull in at the kerb'; }
      return '';
    }
    if (this.story && this.story.distance() < 45) return 'Pull up beside them';
    if (s?.stage === 'home') return 'Back to the hut'; if (!c.forHire) return 'Your light is off';
    if (this.pressed) return '';
    const arms = [...this.stand.offers.map((o) => o.plan.from).filter((p) => crow(p, c) < 60), ...this.stand.crowd().filter((p) => p.hailing && crow(p, c) < 45)].sort((a, b) => crow(a, c) - crow(b, c)), near = arms[0]; if (!near) return '';
    // Stopped for them, but not beside them.
    if (this.still < 2.5 || crow(near, c) < WALK) return 'Someone wants you'; const on = (near.x - c.x) * Math.sin(c.heading) - (near.z - c.z) * Math.cos(c.heading);
    return on > 8 ? 'Someone wants you, a bit further on' : on < -8 ? 'Someone wants you, just behind you' : 'Someone wants you';
  }
  private show(): void {
    const { life, shift: s, fare: f, run } = this, c = this.world.cab, name = (id: string): string => this.lib.characters[id]?.name ?? '', hails: GameView['hails'] = [];
    if (this.phase === 'driving' && !f) { if (!this.pressed) { for (const o of this.stand.offers) hails.push({ id: o.ped, x: o.plan.from.x, z: o.plan.from.z, kind: 'street', character: o.plan.people[0], name: name(o.plan.people[0]), metres: Math.round(crow(o.plan.from, c)) }); for (const p of this.stand.crowd()) { const metres = Math.round(crow(p, c)); if (metres < 170) hails.push({ id: p.id, x: p.x, z: p.z, kind: 'street', character: '', name: '', metres }); } } if (this.story) hails.push({ id: this.story.peds[0] ?? 0, x: this.story.plan.from.x, z: this.story.plan.from.z, kind: 'story', character: this.story.people[0], name: name(this.story.people[0]), metres: Math.round(crow(this.story.plan.from, c)) }); }
    const removable = !!f && !f.stays && f.phase === 'riding' && !f.arrived, stop = f?.trip?.nextStop() ?? null, vague = !stop || stop.last ? f?.plan.script?.ride.vague : undefined, next = this.story?.plan.script?.ride;
    this.store.set({
      mode: this.mode, phase: this.phase, corner: this.corner, paused: this.paused, reading: this.reading, clock: this.clockView(), money: life.money, points: life.points, light: c.forHire, hails, nav: this.navView(), prompt: this.promptText(), lesson: this.phase === 'driving' ? this.lessons.now : null, receipt: this.receipt, hasButton: hasButton(life) || (this.shift?.chapter.month ?? 0) >= 7, streets: { count: this.streets.count, share: this.streets.share }, canResume: this.data.at !== 'title',
      shift: s ? { month: s.chapter.month, half: s.chapter.half, name: s.chapter.name, about: s.chapter.about, done: Math.min(s.slot, s.slots.length), of: s.slots.length, next: next ? { title: next.title, who: this.whoWaits(), place: this.story!.plan.from.name, time: s.booked === undefined ? next.time : clockText(atMinute(s.chapter, s.booked).minutes!), late: chapterMinute(s.chapter, this.world.clock) >= this.booked(), metres: Math.round(this.leading?.metresLeft() ?? crow(this.story!.plan.from, c)) } : null, heading: s.stage === 'home' ? 'home' : 'work', takings: s.takings, tips: s.tips, fares: s.fares, satnavBeaten: s.satnavBeaten } : null,
      fare: f ? { kind: f.plan.kind, title: f.title, phase: f.phase, seated: f.seated, people: f.people, from: this.address(f.plan.from.name, f.plan.from.edge), to: f.anywhere ? 'Anywhere here' : !f.told || !stop ? '' : vague ?? this.address(stop.leg.name, 'edge' in stop.leg.pos ? stop.leg.pos.edge : -1), vague: !!vague && f.told, onTheWay: !!stop && !stop.last && f.told && !f.anywhere, free: f.free, meter: f.meter?.pence ?? MINIMUM, extras: f.meter?.extras ?? 0, race: f.race(), tariff: f.meter?.tariff ?? 1, meterRunning: f.meter?.running ?? false, goals: f.told ? f.goalViews() : [], anywhere: f.anywhere, arrived: f.arrived } : null,
      canLeave: this.canLeave, canSkip: !!s && !s.cruise && !f && this.phase === 'driving' && (s.stage === 'home' || (!!this.story && this.story.distance() > SKIP_TO + 40)), canThrowOut: removable && Math.abs(c.speed) < 1, stopFirst: removable && Math.abs(c.speed) >= 1,
      hut: this.phase === 'hut' ? this.hutView() : null, arch: this.phase === 'hut' ? this.archView() : null, year: this.phase === 'hut' || this.phase === 'title' || this.phase === 'year-end' ? this.yearView() : null, run: run ? this.runView() : null,
    });
    if (this.frame && this.store.state.story && this.frame.timer !== this.store.state.story.timer) this.store.set({ story: { ...this.frame } });
  }
  /** Whose booking it is, the way a cabbie would write it down. */
  private whoWaits(): string { const f = this.story!, all = f.people.map((id) => this.lib.characters[id]?.name ?? '').filter(Boolean); return !all.length ? f.title : all.length < 3 ? all.join(' & ') : `${all[0]} and ${all.length - 1} others`; }
  /** "Lower Marsh, SE1". */
  private address(name: string, edge: number): string { const code = this.world.map.graph.edges[edge]?.postcode ?? ''; return code ? `${name}, ${code}` : name; }
  private hutView(): HutView {
    const { life } = this, last = this.before ? null : life.chapters.at(-1) ?? null, friday = this.world.clock.weekday === 5, month = this.before?.month ?? last?.month ?? 1;
    return { ...dressing(month, life.flags), cabBalance: life.cabBalance, month, name: this.before?.name ?? (last ? chapter(last.month, last.half).name : ''), word: wordOn(last, month), record: last, bills: this.bills, rent: { ...life.rent, paid: life.rent.due <= 0 }, money: life.money, ledger: life.ledger.slice(-60), points: life.points, regulars: onePerson(this.scenes()), food: FOODS.map((f) => ({ ...f, state: this.hadTonight.includes(f.id) ? 'had' : f.id === 'pie' && !friday ? 'off' : 'on' })), lost: life.lost, streets: { count: this.streets.count, share: this.streets.share } };
  }
  private archView(): ArchView {
    const { life } = this; return { mechanic: 'Shelley', word: mechanicSays(life.upgrades.length), money: life.money, upgrades: UPGRADES.map((u) => { const state = upgradeState(life, u); return { ...u, state, when: state === 'later' ? `After ${MONTH_NAMES[Math.min(11, u.after - 1)]}` : state === 'first' ? `Needs ${UPGRADES.find((x) => x.id === u.needs)?.name.toLowerCase()} first` : state === 'dear' ? `${pounds(u.price - life.money)} short` : '' }; }) };
  }
  private yearView(): YearView {
    const { life, data } = this, done = (month: number, half: Half): boolean => life.chapters.some((c) => c.month === month && c.half === half), over = data.at === 'year-end', /** Round again starts in January. */ open = over ? 1 : data.month, again = done(open, 'day') && done(open, 'night'), hours = (half: Half): string => { const c = chapter(open, half), all = bookings(this.lib, open, half).map((r) => shiftMinutes(toMinutes(r.ride.time), half)), end = Math.max(c.start + 240, ...all.map((t) => t + 40)); return `${clockText(c.start)} to ${clockText(Math.ceil(end / 30) * 30)}`; };
    const state = (month: number, half: Half): 'done' | 'open' | 'shut' => (done(month, half) && !(again && month === open) ? 'done' : month === open ? 'open' : 'shut'), blurb = (half: Half) => ({ hours: hours(half), about: chapter(open, half).about });
    return { month: open, months: MONTH_NAMES.map((_, i) => ({ month: i + 1, day: state(i + 1, 'day'), night: state(i + 1, 'night') })), day: blurb('day'), night: blurb('night'), weather: chapter(open, 'night').weather, happening: chapter(open, 'night').about, over, run321: Object.entries(life.flags).flatMap(([k, v]) => { const p = k.startsWith('run321_') && v ? this.places.get(k.slice(7).replace(/_/g, '-')) : undefined; return p ? [{ name: p.name, x: p.stop.x, z: p.stop.z }] : []; }) };
  }
  private runView(): RunView {
    const { r, ...x } = this.run!, mine = this.life.runs.find((q) => q.date === r.date), code = (edge: number): string => this.world.map.graph.edges[edge]?.postcode ?? '';
    return { state: x.state, number: r.number, date: r.date, day: `${DAY_NAMES[r.weekday].slice(0, 3)} ${r.day} ${MONTH_NAMES[r.month - 1].slice(0, 3)}`, from: r.from.name, fromCode: code(r.from.stop.edge), to: r.to.name, toCode: code(r.to.stop.edge), seconds: Math.round(x.seconds * 10) / 10, satnav: r.satnav, best: mine?.seconds ?? null, tries: mine?.tries ?? 0, streak: this.streak(r.date), won: x.won, share: x.share, weather: r.weather, time: clockText(r.start), miles: Math.round((crow(r.from.stop, r.to.stop) / 1609) * 10) / 10, driven: Math.round((x.trip.driven / 1609) * 10) / 10, yours: x.yours, said: x.said, streets: x.streets, fines: x.cameras };
  }
  /** Tonight's Run before it is started, for the card. */
  tonight(date = this.o.today?.() ?? '2027-01-01'): Omit<RunView, 'yours' | 'said' | 'streets' | 'share'> { const keep = this.run; this.run = { r: tonightsRun(this.world.map, date), state: 'ready', seconds: 0, trip: { driven: 0 } as Trip, knocks: 0, cameras: 0, savoys: 0, share: '', won: false, still: 0, track: [], streets: [], yours: null, said: null }; const v = this.runView(); this.run = keep; return v; }
  /** In words, for logs. */
  describe(): string { const v = this.view.state; return `${v.clock.text} ${v.phase}${v.fare ? `, ${v.fare.phase} with ${v.fare.people.join('+') || 'nobody'} to ${v.fare.to}` : ''}${v.shift ? `, ${v.shift.done}/${v.shift.of} stories, ${pounds(v.shift.takings + v.shift.tips)}` : ''}`; }
}
const morning = (c: Chapter): ReturnType<typeof clockAt> => clockAt({ ...c, half: 'day' }, OPENING.minutes);
const between = (minutes: number): string => (minutes > 100 ? 'Nobody, nobody, nobody, then' : minutes > 45 ? 'An hour of other people’s errands' : minutes > 20 ? 'Twice round the park' : 'Round the corner');
/** One line on the board for everybody who is in, however much they have to say: what is still to be heard first. The lines stand in the order the talks were written in, or somebody's second one gets ahead of somebody else's hello. */
const onePerson = (all: RegularView[]): RegularView[] => [...new Set(all.map((r) => r.who))].map((who) => { const own = all.filter((r) => r.who === who); return own.find((r) => r.state === 'new') ?? own[own.length - 1]; }).sort((a, b) => all.indexOf(a) - all.indexOf(b));
const num = (v: unknown, otherwise: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : otherwise);
const no = (): boolean => false;
/** Sitting in the hut: nothing to drive, nothing to react to. */
const AT_REST: RideDrive = { secondsLeft: () => 0, progress: () => 1, atKerb: no, at: no, waiting: no, near: no, ahead: no, secondsTo: () => null, beenPast: no, onRoad: no, busy: no, stopped: () => true, stuck: no, lost: no, late: no, mph: () => 0, comfort: () => 1, rough: no, raining: no, snowing: no, foggy: no, hot: no, dark: () => true, satnav: no, beatingSatnav: no, month: () => 1, goingTo: no, aboard: () => true, fare: () => 0, winning: no };
export type { Flags };
