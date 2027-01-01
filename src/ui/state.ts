/**
 * What the interface shows, and what it asks for.
 *
 * `src/game/page.ts` has the game in exactly these shapes and `connect.ts` copies them across, so the signals change when the
 * game does. `Ui.frame` takes the numbers that move all the time. The interface never changes game state by itself: it asks,
 * through `UiActions`. `sample.ts` fills all of this with believable data for `dev/ui.html` and the tests.
 */
import { signal, type Signal } from '@preact/signals';
import type { CabInput, CabKit, Choice, Clock, Line, P2, PlaceKind, RideGoal, Route, SimMap, SimWorld, WeatherPreset, WeatherState } from '../contracts';
import type { PictureNow } from './picture';
import type { Settings } from './settings';

export type Shift = 'day' | 'night';
/** What fills the screen. `drive` is the only one with the city in full view. */
export type Screen = 'title' | 'card' | 'drive' | 'receipt' | 'hut' | 'arch' | 'year' | 'cruise' | 'tonight' | 'tonight-result';
/** Laid on top of any screen while the game stands still. */
export type Sheet = 'photographers' | 'leaf' | 'wall' | 'pause' | 'map' | 'settings' | 'saves' | 'photo' | 'credits';

/** Pounds are always whole pence, so nothing ever rounds twice. */
export type Pence = number;

export interface Loading { /** 0 to 1, from bytes that have really arrived. */ done: number; /** What is on its way right now, in plain words. */ label: string; megabytes?: { done: number; total: number }; /** The first street can be driven. */ ready: boolean; /** Something went wrong, in words a player can act on. */ error?: string }

export interface ShiftInfo { mode: 'story' | 'cruise' | 'tonight'; month: number; shift: Shift; /** Story fares: 1 of 3. */ job: number; jobs: number; /** Taken so far this shift. */ takings: Pence; /** Where the next story is waiting. */ next?: { /** Whose booking it is. */ who?: string; place: string; time: string; /** They are standing there already. */ late?: boolean } | null; /** Work is done: back to the hut. */ home?: boolean }

export interface Person { id: string; name: string; /** Subtitle colour from the character file. */ colour: string }
export interface Goal {
  kind: Exclude<RideGoal['kind'], 'rough' | 'quiet' | 'meter' | 'at' | 'avoid'> | 'turn' | 'way' | 'never'; /** In the words of the ride file. */ text: string;
  state: 'open' | 'risk' | 'done' | 'missed';
  /** Where it stands, very short: "2 min in hand", "0:41", "steady". */ note?: string;
  /** 0 to 1, for goals that are a level (smooth) or a countdown (wait). */ level?: number;
  /** Something still to be done: its words stay up until it is. */ keep?: boolean;
}
export interface Job {
  /** Flagged us down: not one of the fares that the shift counts. */ street?: boolean;
  /** They are still on their way to the door: no mirror and no meter yet. */ coming?: boolean;
  people: Person[]; from: string; /** As the driver knows it: "Lower Marsh, SE1", or the vague words they were given. */ to: string;
  /** They do not know the address; `to` is all we have. */ vague?: boolean; /** `to` is a stop on the way: they get out further on. */ first?: boolean;
  goals: Goal[]; /** Sat-nav line, or the Knowledge. */ nav: 'satnav' | 'knowledge';
  /** Minutes for the trip: ours, and what the sat-nav said. */ race?: { you: number; satnav: number };
}
export interface Meter { state: 'for-hire' | 'hired' | 'stopped' | /** They ride for nothing. */ 'free' | 'off'; fare: Pence; tariff: 1 | 2 | 3; extras: Pence }

/** One line on screen with who said it. `null` line means nobody is talking. */
export interface Talk { /** In the hut: everybody who is in. */ room?: readonly string[]; tearPage?: boolean; /** Stay in the scene through its pauses. */ active?: boolean; /** They can be left talking. */ leave?: boolean; line: Line | null; speaker: Person | null; /** The line was chopped off in the middle of a word. */ cut?: boolean; choices: Choice[]; /** Seconds the player gets in total, or null for no limit. The running count comes with `Live.answerIn`. */ time: number | null }
export const QUIET: Talk = { line: null, speaker: null, choices: [], time: null };

export interface Street { name: string; borough: string; postcode: string; /** First time down here. */ fresh?: boolean; /** Streets known so far. */ known?: number }
/** Finding the way: the plan as the sat-nav has it, or the pin and nothing else. */
export interface Way { /** A called run has no cotton or learned road overlays either. */ unmarked?: boolean; mode: 'satnav' | 'knowledge'; /** x,y,z triples, on the correct side of the road. */ route: Float32Array | null; /** Metres along it already done. */ along: number; pin: (P2 & { name: string }) | null; /** Somewhere in here, when they cannot say. */ area: { x: number; z: number; r: number } | null; metres: number; /** The next bend in the line, once it is near enough to matter. */ next?: { turn: 'left' | 'right' | 'uturn'; metres: number; onto: string } | null }
/** Small things the player may do right now. */
export interface Can { skip: boolean; throwOut: boolean; /** Somebody could be put out, if only we stood still. */ stopFirst?: boolean }

export type Slip =
  | { kind: 'tip'; amount: Pence; why: string } | { kind: 'fine'; amount: Pence; what: string; where?: string; points?: number }
  | { kind: 'fare'; amount: Pence; tip: Pence; what: string } | { kind: 'left'; what: string }
  | { kind: 'radio'; station: string; what: string } | { kind: 'note'; text: string; tone?: 'good' | 'bad' }
  | { kind: 'cost'; amount: Pence; what: string } | { kind: 'sound'; text: string };
export type SlipShown = Slip & { key: number };

/** Something in the world worth pointing at. Screen pixels; `edge` when it is out of view and x, y sit on the rim. */
export interface Marker { id: number; kind: 'hail' | 'story' | 'drop' | 'home' | 'place' | 'rank'; x: number; y: number; edge: boolean; /** Metres. */ distance: number; label?: string }
/** The things that move every frame and never go through a signal. */
export interface Live { /** Seconds left to answer, or null. */ answerIn: number | null; markers: readonly Marker[] }
export interface SimLike { signal?: SimWorld['signal']; readonly cab: { x: number; z: number; heading: number; speed: number; edge: number; kit?: CabKit }; readonly clock: Clock; readonly weather: Pick<WeatherState, 'preset' | 'temperature'>; }

export interface Lesson {
  /** Picks the words in `hud/Lessons.tsx`, unless there is `text`: words with controls in square brackets, "[throttle] to go". */ id: string; text: string;
  /** How far through doing it the player is, 0 to 1. The prompt ticks itself off and leaves at 1. */ done: number;
}

export interface Receipt {
  number: string; date: string; time: string; from: string; to: string; people: string;
  miles: number; minutes: number; tariff: 1 | 2 | 3;
  fare: Pence; extras: { what: string; amount: Pence }[];
  tip: Pence; /** What moved the tip, in the passenger's terms. */ reasons: { why: string; amount: Pence }[];
  costs: { what: string; amount: Pence }[];
  goals: { text: string; done: boolean }[];
  /** What the sat-nav said it would take. */ satnav: { minutes: number; /** One dry sentence. */ note: string } | null;
  left?: string; /** They got out without paying, or you waved it away. */ unpaid?: string; /** Put out on the way. Then nobody skips the road to the next booking. */ out?: boolean;
}

export interface Regular { id: string; name: string; /** What they are up to tonight, a few words. */ doing: string; state: 'new' | 'talked' | 'out' | 'gone' }
export interface Food { id: string; name: string; note: string; price: Pence; state: 'on' | 'off' | 'had'; section: string }
export interface LedgerRow { when: string; what: string; amount: Pence }
/** Found on the back seat, on a nail by the hatch until somebody claims it. */
export interface Lost { id: string; thing: string; /** Whose ride it was. */ from: string }
export interface WallEntry { street: string; memory: string; proved: boolean; note?: string }
export interface Hut {
  wall?: readonly WallEntry[]; sign?: string; shelf?: string; contents?: string[]; cabBalance?: Pence;
  place: Street; month: number; /** The night so far, in one line under the board. */ word: string;
  regulars: Regular[]; food: Food[]; ledger: LedgerRow[]; cash: Pence;
  rent: { due: Pence; by: string; paid: boolean };
  lost?: Lost[]; /** On the licence. Twelve and they want a word. */ points?: number; /** Streets known, and what share of Zone 1 that is. */ streets?: { count: number; share: number }; /** What the shift came to. */ record?: { takings: Pence; kept: Pence; fares: number; beaten: number } | null;
}
export interface Upgrade { id: string; part: 'motor' | 'tyres' | 'brakes' | 'springs' | 'button' | 'light' | 'cabin' | 'battery'; name: string; /** What he says about it. */ note: string; price: Pence; state: 'on-offer' | 'fitted' | 'locked'; /** Why it is locked. */ when?: string }
export interface Arch { mechanic: string; word: string; cash: Pence; upgrades: Upgrade[] }

export interface MonthCard { month: number; /** Done shifts. */ day: 'done' | 'open' | 'shut'; night: 'done' | 'open' | 'shut' }
export type Destination = 'home' | 'drive' | 'again' | 'silence';
export interface Year { ending?: Destination; /** 1 to 12: the page the calendar is open at. */ month: number; months: MonthCard[]; /** The turns of Run 321 found so far, as place ids or points. */ run321: { name: string; x: number; z: number }[]; /** Words for the open month. */ day: ShiftBlurb; night: ShiftBlurb; weather: WeatherPreset; happening: string; /** All twelve done. */ over?: boolean }
export interface ShiftBlurb { hours: string; /** Who is about, in a cabbie's words. */ about: string }

export interface CruiseSet { month: number; minutes: number; weather: WeatherPreset; place: string; radio: boolean }
/** What a cruise came to, once you have pulled up. */
export interface CruiseEnd { fares: number; takings: Pence; streets: number; /** The most any cruise has ever brought in, this one included. */ best?: number }
export interface Spot { id: string; name: string; area: string; kind: PlaceKind; postcode?: string }

export interface TonightRun { number: number; date: string; from: string; fromCode: string; to: string; toCode: string; /** As the sat-nav said. */ satnavSeconds: number; best: number | null; /** Crow-flies miles. */ miles: number; weather: WeatherPreset; time: string; closes: string }
export interface TonightResult { run: TonightRun; seconds: number; miles: number; /** Road lines as x,z pairs for the card. */ yours: Float32Array; said: Float32Array; streets: string[]; fines: number; place?: string; won?: boolean; tries?: number; streak?: number; /** What to paste to a friend. */ share?: string }

export interface Save { slot: string; /** Plate number of that cab. */ plate: string; month: number; shift: Shift; job: number; cash: Pence; /** Real hours in the seat. */ hours: number; when: string; auto: boolean }

/** Up between two streets. It never takes itself away: whoever has the streets (`Session`) does, once there is something behind it. */
export interface TimeCard { from: string; to: string; line: string; /** The street we come out in, if the cab has been moved. */ place?: string }

export interface MapInfo { /** The planned line, when there is one to show. */ route: Route | null; /** Straight cotton to the destination. */ to: (P2 & { name: string }) | null; from: (P2 & { name: string }) | null; /** Edges you have driven. */ known?: readonly number[]; /** Story fares so far, end to end: the cotton on the wall at the hut. */ cotton?: readonly (readonly [number, number, number, number])[] }

/** How the camera is held. The picture is taken by `snap()`; the film, the date in the corner and the white border are put on afterwards by the interface. `photo/pose.ts` turns this into a camera. */
export interface PhotoSet {
  /** 1 is as it was; 3 is three times closer. */ zoom: number; /** Horizon, radians, right side down positive. */ tilt: number; /** Metres to what is sharp, or 0 for everything. */ focus: number; film: string; stamp: boolean; frame: boolean;
  /** Walked round the cab, radians clockwise from where the camera was: 0 is behind it. */ turn: number; /** Height of the camera above the road, metres. */ height: number; /** Metres from the cab. */ away: number;
  /** Aimed off the cab, radians right and up, so that it need not be in the middle. */ pan?: number; look?: number;
}

/** What somebody on the radio is saying. Only shown while nobody in the cab is. */
export interface Caption { name: string; text: string; colour: string; /** Seconds it takes to say. */ seconds: number }
/** The set on the dash. Null when there is no radio in the cab. */
export interface RadioShown { on: boolean; name: string; mhz: string; /** Who is talking, or what is playing. */ text: string }

export interface UiState {
  screen: Signal<Screen>; sheets: Signal<Sheet[]>;
  loading: Signal<Loading>; /** Somebody has said go, and waits for the street. */ chosen: Signal<boolean>; shift: Signal<ShiftInfo>; job: Signal<Job | null>; meter: Signal<Meter>; talk: Signal<Talk>; street: Signal<Street | null>;
  slips: Signal<SlipShown[]>; lesson: Signal<Lesson | null>; receipt: Signal<Receipt | null>; hut: Signal<Hut | null>; arch: Signal<Arch | null>; year: Signal<Year | null>;
  timeCard: Signal<TimeCard | null>; cruise: Signal<CruiseSet>; spots: Signal<Spot[]>; tonight: Signal<TonightRun | null>; result: Signal<TonightResult | null>;
  way: Signal<Way>; prompt: Signal<string>; can: Signal<Can>; cruiseEnd: Signal<CruiseEnd | null>; simMap: Signal<SimMap | null>; /** Something about the save that needs saying. */ notice: Signal<string>; caption: Signal<Caption | null>; radio: Signal<RadioShown | null>;
  saves: Signal<Save[]>; map: Signal<MapInfo>; settings: Signal<Settings>;
  /** What is being drawn just now, for the settings. Null until there is a city. */ picture: Signal<PictureNow | null>;
  /** The city can be drawn behind the title and the calendar. Until then the interface paints its own night. */ cityReady: Signal<boolean>;
}

export interface UiActions {
  /** False if it cannot be done now, and somebody has said why. */
  start(what: { kind: 'new' } | { kind: 'story' } | { kind: 'save'; slot: string } | { kind: 'cruise'; set: CruiseSet } | { kind: 'tonight' }): void | false;
  choose(index: number): void;
  /** The game stands still while this is true. */ pause(on: boolean): void;
  tearReceipt(driveFromHere?: boolean): void;
  /** Hut: sit down with someone, order something, pay the rent, go somewhere. */
  sitWith(id: string): void; order(id: string): void; payRent(): void; go(to: 'arch' | 'hut' | 'year' | 'title'): void; fit(id: string): void;
  startShift(month: number, shift: Shift): void;
  save(slot: string): void; erase(slot: string): void; quit(): void;
  /** On the road: skip the empty bit, tell them to get out. At the hut: give Reet something from the back seat. The log book: the whole save as text, out and in. */
  skip?(): void; throwOut?(): void; /** Get up from the table. */ leaveTalk?(): void; handIn?(id: string): void; exportSave?(): string; importSave?(text: string): boolean; /** Get on with it: the line on screen has been read. */ hurry?(): void; /** After December: round again, the same cab. */ anotherYear?(): void;
  settings(s: Settings): void;
  photo(set: PhotoSet | null): void; /** The picture on screen, without the interface. */ snap(): Promise<Blob | null>;
  /** Put a pin on the map and be taken there, or take it out. Cruise only. */ pin(at: P2 | null): void;
  /** The radio: another station, or on and off. */ tune?(to: 'next' | 'previous' | 'power'): void;
  /** The heater, on or off. */ heat?(): void;
  /** Small interface noises, for the audio module: paper, enamel, relay clicks. */ noise(kind: Noise): void;
}

export type Noise = 'tick' | 'pick' | 'open' | 'close' | 'print' | 'tear' | 'stamp' | 'plate' | 'slip' | 'wiper' | 'shutter' | 'chalk' | 'ratchet';

/** What thumbs are doing on a phone. Merge into `CabInput` when `active`. */
export type TouchState = Pick<CabInput, 'throttle' | 'brake' | 'steer' | 'handbrake' | 'savoy' | 'horn'> & { active: boolean; /** Go up by one for each tap: the roof light, and the eye that changes the view. */ light: number; view: number };

export function createUiState(settings: Settings): UiState {
  return {
    screen: signal<Screen>('title'), sheets: signal<Sheet[]>([]),
    loading: signal<Loading>({ done: 0, label: 'Fetching London', ready: false }), chosen: signal(false),
    shift: signal<ShiftInfo>({ mode: 'story', month: 1, shift: 'night', job: 1, jobs: 3, takings: 0 }),
    job: signal<Job | null>(null), meter: signal<Meter>({ state: 'for-hire', fare: 0, tariff: 1, extras: 0 }), talk: signal<Talk>(QUIET), street: signal<Street | null>(null),
    slips: signal<SlipShown[]>([]), lesson: signal<Lesson | null>(null), receipt: signal<Receipt | null>(null), hut: signal<Hut | null>(null), arch: signal<Arch | null>(null), year: signal<Year | null>(null),
    timeCard: signal<TimeCard | null>(null), cruise: signal<CruiseSet>({ month: 6, minutes: 19 * 60 + 30, weather: 'clear', place: 'westminster-bridge', radio: true }), spots: signal<Spot[]>([]),
    tonight: signal<TonightRun | null>(null), result: signal<TonightResult | null>(null), saves: signal<Save[]>([]),
    way: signal<Way>({ mode: 'satnav', route: null, along: 0, pin: null, area: null, metres: 0 }), prompt: signal(''), can: signal<Can>({ skip: false, throwOut: false }), cruiseEnd: signal<CruiseEnd | null>(null), simMap: signal<SimMap | null>(null), notice: signal(''), caption: signal<Caption | null>(null), radio: signal<RadioShown | null>(null),
    map: signal<MapInfo>({ route: null, to: null, from: null }), settings: signal(settings), picture: signal<PictureNow | null>(null), cityReady: signal(false),
  };
}
