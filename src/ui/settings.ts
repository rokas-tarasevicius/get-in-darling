/** Everything the player can change, with its defaults, its names on screen, and where it is kept. */
import { signal } from '@preact/signals';
import { bindable, padBrand, type PadBrand } from './input/bindings';
import { SLUG } from '../contracts/name';

export type Action =
  | 'throttle' | 'brake' | 'left' | 'right' | 'handbrake' | 'savoy' | 'boost' | 'horn' | 'indicateLeft' | 'indicateRight'
  | 'mirror' | 'lights' | 'brassHorn' | 'jump' | 'cruise' | 'heat'
  | 'light' | 'camera' | 'lookBack' | 'map' | 'photo' | 'pause' | 'later' | 'out' | 'radio' | 'answer1' | 'answer2' | 'answer3' | 'answer4';
/** `KeyboardEvent.code` values, up to two each. */
export type Keys = Record<Action, string[]>;
/** Standard gamepad: button numbers as "b0", axes as "a0-" and "a0+". */
export type Pads = Record<Action, string[]>;

export const DEFAULT_KEYS: Keys = {
  throttle: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  handbrake: ['Space'], savoy: ['ShiftLeft', 'ShiftRight'], boost: ['KeyF'], horn: ['KeyH'], indicateLeft: ['KeyQ'], indicateRight: ['KeyE'],
  mirror: ['KeyU'], lights: ['KeyO'], brassHorn: ['KeyY'], jump: ['KeyT'], cruise: ['KeyG'], heat: ['KeyJ'],
  light: ['KeyL'], camera: ['KeyC'], lookBack: ['KeyB'], map: ['KeyM', 'Tab'], photo: ['KeyP'], pause: ['Escape'], later: ['KeyN'], out: ['KeyX'], radio: ['KeyR'],
  answer1: ['Digit1', 'Numpad1'], answer2: ['Digit2', 'Numpad2'], answer3: ['Digit3', 'Numpad3'], answer4: ['Digit4', 'Numpad4'],
};
export const DEFAULT_PADS: Pads = {
  throttle: ['b7'], brake: ['b6'], left: ['a0-'], right: ['a0+'], handbrake: ['b0'], savoy: ['b1'], boost: ['b10'], horn: ['b11'], indicateLeft: ['b4'], indicateRight: ['b5'],
  mirror: ['PadCameraHold'], lights: ['PadLightHold'], brassHorn: ['PadHornHold'], jump: ['PadBoostHold'], cruise: [], heat: ['a3-'],
  light: ['b2'], camera: ['b3'], lookBack: ['a3+'], map: ['b8'], photo: ['b14'], pause: ['b9'], later: ['b12'], out: ['b13'], radio: ['b15'], answer1: ['b12'], answer2: ['b15'], answer3: ['b13'], answer4: ['b14'],
};
/** The D-pad answers while there is something to answer, and does these the rest of the time. */
export const SHARED: readonly Action[] = ['later', 'out', 'radio', 'photo'];
export const ACTION_NAMES: Record<Action, string> = {
  throttle: 'Go', brake: 'Stop, then reverse', left: 'Steer left', right: 'Steer right', handbrake: 'Handbrake', savoy: 'Savoy turn', boost: 'Boost', horn: 'Horn', indicateLeft: 'Indicate left', indicateRight: 'Indicate right',
  mirror: 'Flip the mirror', lights: 'Headlights off or auto', brassHorn: 'Brass horn', jump: 'Red button', cruise: 'Cruise at 20 mph', heat: 'Heat',
  light: 'Hire light', camera: 'Change view', lookBack: 'Look behind', map: 'Map', photo: 'Take a photo', pause: 'Stop the clock', later: 'Skip the empty road', out: 'Throw them out', radio: 'Another station', answer1: 'First answer', answer2: 'Second answer', answer3: 'Third answer', answer4: 'Fourth answer',
};

export interface Settings {
  quality: 'auto' | 'low' | 'medium' | 'high' | 'ultra'; /** What goes first while the game picks the level. `auto`: whatever suits the machine. */ favour: 'auto' | 'sharp' | 'smooth'; view: 'chase' | 'bonnet' | 'seat' | 'cinematic';
  /** 0 to 1. */ shake: number; flashes: boolean; reducedMotion: boolean; frameRate: boolean; hud: 'full' | 'less' | 'none'; /** Bigger or smaller everything, 0.8 to 1.4. */ scale: number;
  master: number; voices: number; engine: number; city: number; radio: number; mono: boolean; quiet: boolean;
  textSize: 's' | 'm' | 'l' | 'xl'; /** Darkness behind subtitles, 0 to 1. */ backing: number; names: boolean; sounds: boolean;
  /** How long you get to answer. */ answerTime: 'normal' | 'long' | 'forever'; holdAnswers: boolean; swearing: boolean;
  nav: 'satnav' | 'knowledge'; mapTurns: boolean;
  steering: number; stability: number; braking: number; lane: number; colours: 'standard' | 'safe'; lessons: boolean;
  sensitivity: number; thumbs: 'two' | 'left' | 'right'; buzz: boolean;
  keys: Keys; pads: Pads;
}

export const DEFAULTS: Settings = {
  quality: 'auto', favour: 'auto', view: 'chase', shake: 0.6, flashes: true, reducedMotion: false, frameRate: false, hud: 'full', scale: 1,
  master: 0.8, voices: 1, engine: 0.7, city: 0.8, radio: 0.6, mono: false, quiet: false,
  textSize: 'm', backing: 0.68, names: true, sounds: true, answerTime: 'normal', holdAnswers: false, swearing: true,
  nav: 'satnav', mapTurns: true, steering: 0.7, stability: 0.7, braking: 0, lane: 0, colours: 'standard', lessons: true,
  sensitivity: 0.5, thumbs: 'two', buzz: true, keys: DEFAULT_KEYS, pads: DEFAULT_PADS,
};

/** The only words each of these can be. Anything else is damage, or from another version of the game. */
const WORDS: Partial<Record<keyof Settings, readonly string[]>> = {
  quality: ['auto', 'low', 'medium', 'high', 'ultra'], favour: ['auto', 'sharp', 'smooth'], view: ['chase', 'bonnet', 'seat', 'cinematic'], hud: ['full', 'less', 'none'], textSize: ['s', 'm', 'l', 'xl'],
  answerTime: ['normal', 'long', 'forever'], nav: ['satnav', 'knowledge'], colours: ['standard', 'safe'], thumbs: ['two', 'left', 'right'],
};
export const SETTINGS_KEY = `${SLUG}.settings`;
const code = (v: unknown, pad: boolean): v is string => (pad ? typeof v === 'string' && /^(b\d{1,2}|a\d[+-]|Pad(Camera|Light|Horn|Boost)Hold)$/.test(v) : bindable(v));
/** Unknown or damaged values fall back to the default, one by one. */
export function mendSettings(raw: unknown): Settings {
  const out = structuredClone(DEFAULTS) as unknown as Record<string, unknown>;
  if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw)) {
    if (!Object.hasOwn(out, k)) continue;
    if (k === 'keys' || k === 'pads') { if (v && typeof v === 'object') for (const [a, list] of Object.entries(v)) if (Object.hasOwn(out[k] as object, a) && Array.isArray(list)) (out[k] as Record<string, string[]>)[a] = list.filter((c) => code(c, k === 'pads')).slice(0, 2); if (v) yieldTo(out[k] as Keys, Object.keys(v) as Action[], k === 'pads'); }
    else if (typeof v !== typeof out[k]) continue;
    else if (typeof v === 'number') { if (Number.isFinite(v)) out[k] = k === 'scale' ? Math.max(0.8, Math.min(1.4, v)) : Math.max(0, Math.min(1, v)); }
    else if (typeof v !== 'string' || WORDS[k as keyof Settings]?.includes(v)) out[k] = v;
  }
  if (!(raw && typeof raw === 'object' && 'reducedMotion' in raw) && typeof matchMedia === 'function') {
    out.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return out as unknown as Settings;
}
/** How much the picture may move and flash. A still picture beats both of the others, which keep what the player gave them for when it is switched off again. */
export const calm = (s: Pick<Settings, 'shake' | 'flashes' | 'reducedMotion'>): { shake: number; flashes: boolean } => (s.reducedMotion ? { shake: 0, flashes: false } : { shake: s.shake, flashes: s.flashes });
export function readSettings(): Settings { try { return mendSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null')); } catch { return mendSettings(null); } }
export function keepSettings(s: Settings): void { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* private window: they last for this visit */ } }

const CODES: Record<string, string> = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt', MetaLeft: 'Cmd', MetaRight: 'Right Cmd', Escape: 'Esc', Enter: 'Enter', NumpadEnter: 'Pad Enter', Tab: 'Tab', Backspace: 'Backspace', CapsLock: 'Caps', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backquote: '`', Backslash: '\\', Comma: ',', Period: '.', Slash: '/', IntlBackslash: '§' };
/** What is printed on the key, near enough. `layout` comes from `navigator.keyboard.getLayoutMap()` where there is one, so AZERTY players see their own letters. */
export function keyName(code: string, layout?: ReadonlyMap<string, string>): string {
  const own = layout?.get(code); if (own) return own.toUpperCase();
  return CODES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Pad ');
}
/** Whose pad is in the player's hands, so that the prompts say what is printed on it. */
export const padMake = signal<PadBrand>('xbox');
export const meetPad = (id: string): void => { const make = padBrand(id); if (padMake.peek() !== make) padMake.value = make; };
const FACES: Record<PadBrand, readonly string[]> = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3'], playstation: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'L3', 'R3'],
};
const PAD_NAMES: Record<string, string> = { b12: 'D-pad ↑', b13: 'D-pad ↓', b14: 'D-pad ←', b15: 'D-pad →', b16: 'Home', 'a0-': 'Left stick ←', 'a0+': 'Left stick →', 'a1-': 'Left stick ↑', 'a1+': 'Left stick ↓', 'a2-': 'Right stick ←', 'a2+': 'Right stick →', 'a3-': 'Right stick ↑', 'a3+': 'Right stick ↓' };
const face = (b: string): string => (b[0] === 'b' ? FACES[padMake.value][Number(b.slice(1))] : undefined) ?? PAD_NAMES[b] ?? b;
const hold: Record<string, Action> = { PadCameraHold: 'camera', PadLightHold: 'light', PadHornHold: 'horn', PadBoostHold: 'boost' };
export function padName(b: string, pads: Pads = DEFAULT_PADS): string {
  const tap = hold[b]; if (!tap) return face(b);
  const key = pads[tap]?.[0]; return key ? `Hold ${face(key)}` : 'Unbound';
}

// ---- Changing the controls

/** The answers and the D-pad's other jobs are never wanted at the same moment, so one button may do both. */
const kin = (a: Action, b: Action): boolean => (SHARED.includes(a) && b.startsWith('answer')) || (a.startsWith('answer') && SHARED.includes(b));
/** A control that is new in this version never takes a key the player has already given to something else. */
function yieldTo(all: Keys, own: readonly Action[], pad: boolean): void { for (const a of Object.keys(all) as Action[]) if (!own.includes(a)) all[a] = all[a].filter((c) => !own.some((b) => all[b]?.includes(c) && !(pad && kin(a, b)))); }
export interface Rebound<T> { all: T; /** What did this until now, and has nothing left to do it with. */ lost: Action[]; /** What gave the key up. */ from: Action[] }
/** Gives a key or a button to an action, as its nth. Whatever had it gives it up. */
export function rebind<T extends Keys | Pads>(was: T, action: Action, to: string, n: number, pad: boolean): Rebound<T> {
  const all = structuredClone(was), from: Action[] = [];
  for (const a of Object.keys(all) as Action[]) if (a !== action && !(pad && kin(a, action)) && all[a].includes(to)) { all[a] = all[a].filter((c) => c !== to); from.push(a); }
  const mine = all[action].filter((c, i) => i === n || c !== to); mine[Math.min(n, mine.length)] = to; all[action] = [...new Set(mine)];
  return { all, from, lost: from.filter((a) => !all[a].length) };
}
export function unbind<T extends Keys | Pads>(was: T, action: Action, n: number): T { const all = structuredClone(was); all[action] = all[action].filter((_, i) => i !== n); return all; }
/** Why a key cannot be used, in words for the player, or null if it can. */
export const refused = (key: string): string | null => (bindable(key) ? null : /^(Control|Alt|Meta|OS)/.test(key) ? 'Ctrl, Alt and Cmd belong to your browser. Press another key.' : 'That key does not tell us when it is let go. Press another one.');
