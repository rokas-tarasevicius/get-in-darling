import type { WeatherPreset } from './sim';

export type CharacterId = string;
export interface Character {
  id: CharacterId; name: string; age: number; /** How they look, for the model and wardrobe. */ look: string;
  /** Voice direction: accent, age, texture, pace. */ voice: string; /** Subtitle colour. */ colour: string; bio: string;
}
export type Emotion = 'neutral' | 'happy' | 'laugh' | 'sad' | 'cry' | 'angry' | 'scared' | 'flirt' | 'drunk' | 'high' | 'tired' | 'smug' | 'shocked' | 'whisper' | 'shout' | 'sick' | 'asleep';

/** One story fare. The words live in `content/rides/<id>.ink`. */
export interface Ride {
  /** Same booking on either roster. A continuation has no separate booking. */
  both?: boolean; next?: string; off?: Record<string, string | number | boolean>;
  taxiLight?: boolean; props?: CabProp[]; mirrorBlocked?: boolean; noNav?: boolean; once?: boolean; /** The sat-nav's last word, on the receipt. */ satnav?: string;
  /** The first Cruise booking after the credits. */ epilogue?: boolean;
  /** Street dressing and traffic cues, independent of the file name. */ setpiece?: string;
  id: string; title: string; /** 1 to 12. */ month: number; shift: 'day' | 'night'; /** Order within the shift. */ order: number; /** "HH:MM". */ time: string;
  passengers: CharacterId[]; pickup: string; dropoff: string;
  /** Said instead of an address when they do not know where they are going. */ vague?: string;
  via?: string[]; weather?: WeatherPreset; goals: RideGoal[]; /** Flags that must be set (or, with "!", unset). */ needs?: string[];
  /** Target drive length in real minutes, 3 to 7. */ minutes: number;
}
export type CabProp = 'lamp' | 'mattress' | 'door' | 'dinosaur' | 'grey-kilt' | 'rabbit-ears' | 'cardboard-cab' | 'corpse-flower' | 'covered-flower' | 'foil-blanket' | 'bearskin' | 'coffin' | 'horse' | 'snowman' | 'snowman-small' | 'snowman-melted';
export type RideGoal =
  | { kind: 'meter' | 'rough' | 'quiet' | 'at'; limit: number; text: string }
  | { kind: 'do' | 'avoid'; action: string; count: number; text: string }
  | { kind: 'arrive-by'; minutes: number; text: string } | { kind: 'smooth'; min: number; text: string } | { kind: 'follow'; vehicle: string; /** On the blind of a bus to follow: N11. */ number?: string; text: string }
  | { kind: 'lose-tail'; /** What is behind us. A cab has its light on. */ vehicle?: string; text: string } | { kind: 'slow'; mph?: number; text: string } | { kind: 'scenic'; via: string; text: string } | /** Be there sooner than the sat-nav said. */ { kind: 'beat-satnav'; text: string } | { kind: 'wait'; seconds: number; text: string };

/** A line ready to show and speak. `id` is stable and names the voice file. */
export interface Line { id: string; speaker: CharacterId | 'you' | 'narrator' | 'radio' | 'phone'; text: string; clean?: string; emotion: Emotion; /** Seconds, once voiced. */ duration?: number; /** Heard down a phone, on the radio, or from the pavement through the window, instead of from the back seat. */ via?: 'phone' | 'radio' | 'outside'; /** A second colour under `emotion`: drunk and angry. */ also?: Emotion; /** What the voice says when it is not what the subtitle says: another language. */ spoken?: string; /** Voice file for the `clean` words, if there are any. */ cleanId?: string }
export interface Choice { index: number; text: string; /** Saying nothing. */ silence?: boolean; /** Something you do, not something you say. */ action?: boolean }
export interface StoryFrame { line: Line | null; choices: Choice[]; /** Seconds left to choose, or null for no limit. */ timer: number | null; done: boolean;
  /** What `timer` started from, for drawing it. */ timerFull?: number | null;
  /** The line has just been cut off in the middle of a word: stop its voice now. `line.text` ends where they got to. */ cut?: boolean;
  /** How each passenger looks, also between lines and in silences. */ moods?: Readonly<Record<CharacterId, Emotion>>;
  /** Goes up whenever anything above except `timer` changes. */ revision?: number }

/** What the drive tells the conversation. */
export type RideTrigger = { kind: 'start' | 'sealed' | 'near-end' | 'arrived' | 'lost' | 'wrong-way' | 'late' | 'stuck' | 'bump' | 'hard-brake' | 'near-miss' | 'crash' | 'red-light' | 'speeding' | 'savoy' | 'smooth' | /** Thrown sideways by a corner; all four wheels off the ground; a clap of thunder. */ 'hard-corner' | 'airborne' | 'thunder' | /** Turned a corner; came to a halt. */ 'left' | 'right' | 'stop' } | { kind: 'near'; place: string } | { kind: 'street'; name: string } | { kind: 'progress'; at: number };
export interface RideRuntime { readonly ride: Ride; readonly frame: StoryFrame; tick(dt: number): void; choose(index: number): void; trigger(t: RideTrigger): void; /** Voice finished or skipped. */ lineDone(): void; flags(): Record<string, number | string | boolean>; save(): string }
