/** Everything the page needs to draw, in one plain object. Read it from `GameController.view`; never change it. Money is in pence, time in real seconds unless it says otherwise. */
import type { CharacterId, Emotion, P2, StoryFrame, WeatherPreset } from '../contracts';
import type { Half } from './calendar';
import type { Receipt } from './fare';
import type { GoalView } from './goals';
import type { Food } from './hut';
import type { Lesson } from './lessons';
import type { Bill, ChapterRecord, LedgerEntry, LostItem, Upgrade } from './life';
import type { NextTurn } from './trip';

export type Mode = 'none' | 'story' | 'cruise' | 'run';
export type Phase = 'title' | 'driving' | 'hut' | 'cruise-end' | 'run-end' | 'year-end';
export interface FareView {
  kind: 'story' | 'street'; title: string; phase: 'waiting' | 'boarding' | 'riding' | 'leaving' | 'over'; /** They have sat down. Before that they are still on their way to the door, and the meter waits for them. */ seated: boolean; /** Who is in the back, for the mirror. */ people: CharacterId[]; from: string; /** Where the cab has to stop next, in their words when they do not know the address. Empty until they have had time to say it. */ to: string; vague: boolean; /** `to` is a stop on the way, and they get out further on. */ onTheWay: boolean;
  /** On the meter. */ meter: number; extras: number; tariff: 1 | 2 | 3; meterRunning: boolean; /** Nobody pays for this one. */ free: boolean; goals: GoalView[]; /** They want to get out, anywhere will do. */ anywhere: boolean; /** Pulled up where they get out, though they may still be talking. */ arrived: boolean;
  /** Dashboard minutes the whole trip will take you, and what the sat-nav said. Null on street fares. */ race: { you: number; satnav: number } | null;
}
export interface HailView { id: number; x: number; z: number; kind: 'story' | 'street'; character: CharacterId; name: string; metres: number }
export interface NavView {
  mode: 'satnav' | 'knowledge'; /** What we are heading for. */ purpose: 'pickup' | 'dropoff' | 'stop' | 'home' | 'finish' | 'pin' | null; name: string; /** Where to draw the pin. Null when they only know it by its door, or you are doing it from memory and are not there yet. */ pin: P2 | null;
  /** Somewhere in here, when they cannot say exactly. */ area: { x: number; z: number; r: number } | null; /** The line to follow as x,y,z triples, or null without the sat-nav. */ route: Float32Array | null; /** Metres along `route`. */ along: number;
  /** To the next stop, by road. */ metres: number; seconds: number; next: NextTurn | null; street: string; postcode: string; borough: string; /** Never driven down before tonight. */ newStreet: boolean; offRoute: boolean;
}
export interface ShiftView { month: number; half: Half; name: string; about: string; /** Story fares done and in all. */ done: number; of: number; /** The next one: where they are waiting and when. */ next: { title: string; /** Names, as many as fit. */ who: string; place: string; time: string; /** The time has come, and they are standing there. */ late: boolean; metres: number } | null; heading: 'work' | 'home'; takings: number; tips: number; fares: number; satnavBeaten: number }
/** Somebody to sit down with. `id` is the scene. */
export interface RegularView { id: string; who: CharacterId; name: string; doing: string; people: CharacterId[]; state: 'new' | 'talked' }
export interface HutView {
  sign: string; contents: string[]; cabBalance?: number;
  month: number; name: string; /** One line under the board. */ word: string; /** What tonight came to. */ record: ChapterRecord | null; bills: Bill[]; rent: { due: number; shifts: number; paid: boolean }; money: number; ledger: LedgerEntry[]; points: number;
  regulars: RegularView[]; food: (Food & { state: 'on' | 'off' | 'had' })[]; lost: LostItem[]; streets: { count: number; share: number };
}
export interface ArchView { mechanic: string; word: string; money: number; upgrades: (Upgrade & { state: 'fitted' | 'later' | 'first' | 'dear' | 'ready'; /** Why not yet. */ when: string })[] }
export interface YearView { /** The month to drive next. */ month: number; months: { month: number; day: 'done' | 'open' | 'shut'; night: 'done' | 'open' | 'shut' }[]; day: { hours: string; about: string }; night: { hours: string; about: string }; weather: WeatherPreset; happening: string; /** Turns of Run 321 found so far: flags called `run321_<place>`. */ run321: { name: string; x: number; z: number }[]; over: boolean }
export interface RunView {
  state: 'ready' | 'going' | 'done'; number: number; /** YYYY-MM-DD, and as printed. */ date: string; day: string; from: string; fromCode: string; to: string; toCode: string; seconds: number; /** As the sat-nav said, in seconds. */ satnav: number; best: number | null; tries: number; streak: number; won: boolean; share: string; weather: WeatherPreset; time: string;
  /** Straight-line miles, and miles driven. */ miles: number; driven: number; /** x,z pairs, when it is over. */ yours: Float32Array | null; /** The way the sat-nav would have gone. */ said: Float32Array | null; streets: string[]; fines: number;
}
export interface SaveView { slot: string; plate: string; month: number; half: Half; /** Since midnight, by the clock in the cab. */ minutes: number; /** Story fare of the shift, from 1, or 0 at the hut. */ job: number; money: number; /** Real hours at the wheel. */ hours: number; when: string; auto: boolean; driving: boolean }
/** Small news. The same shapes as the interface's slips. */
export type Notice = { kind: 'tip'; amount: number; why: string } | { kind: 'fine'; amount: number; what: string; where?: string; points?: number } | { kind: 'cost'; amount: number; what: string } | { kind: 'note'; text: string };
export interface GameView {
  mode: Mode; phase: Phase; /** Which part of the evening after work: the hut, Shelley's arch, or the calendar. */ corner: 'hut' | 'arch' | 'year'; paused: boolean; /** A printed receipt is up, and the cab waits until it is torn off. */ reading: boolean; clock: { month: number; day: number; weekday: number; minutes: number; text: string };
  shift: ShiftView | null; fare: FareView | null; hails: HailView[]; nav: NavView; /** Subtitles and answers. Null when nobody is talking to you. */ story: StoryFrame | null; /** How everyone in the back looks. */ moods: Readonly<Record<CharacterId, Emotion>>;
  money: number; points: number; light: boolean; /** What to do now, in a few words. */ prompt: string; lesson: Lesson | null; /** The last fare, until the next one. */ receipt: Receipt | null; hut: HutView | null; arch: ArchView | null; year: YearView | null; run: RunView | null; streets: { count: number; share: number };
  /** Sitting with somebody at the hut who can be left talking. */ canLeave: boolean; canSkip: boolean; canThrowOut: boolean; /** They could be put out if the cab were not rolling. */ stopFirst: boolean; hasButton: boolean; /** From a save that could not be read, or only an older copy could; or there is no room to save. */ saveNotice: '' | 'older' | 'lost' | 'full'; canResume: boolean; /** Every cab there is, the automatic one first. */ saves: SaveView[];
}
/** Things that happen once. */
export interface GameEvents {
  /** Open the credits sheet. Call afterCredits when it closes. */ credits: { answer: string };
  /** `on` is true to start a sound that goes on, false to stop it, and left out for one that happens once. */ sound: { name: string; on?: boolean }; /** Somebody in the back looks different from now on. */ looks: { who: CharacterId; how: string }; notice: Notice; receipt: Receipt; phase: { phase: Phase; mode: Mode }; aboard: { people: CharacterId[]; story: boolean; title: string }; street: { name: string; count: number };
  /** Time has jumped, for the card between: "22:41", "00:35", "Later". */ jump: { from: string; to: string; line: string; /** Where the cab has been put, if it is somewhere else now. */ place?: string }; saved: { ok: boolean }; /** A script went wrong and was put aside. For the log, not the player. */ trouble: { what: string };
}
/** A sound's name is also its subtitle. */
export const soundWords = (name: string): string => name.replace(/-/g, ' ');
