import type { Bindings } from './bindings';
import type { TouchLayout } from './touch';
import { SLUG } from '../../contracts/name';

/** The settings menu may write to these at any time: they apply, and are saved, at the next `poll`. */
export interface InputSettings {
  /** 'auto' is one thumb on a phone held upright, and two on its side or on anything bigger. */ touch: TouchLayout | 'auto';
  /** The only thumb there is to drive with, so the buttons stay on its side. Null: they follow whichever is driving. */ hand: 'left' | 'right' | null;
  /** How far a gamepad stick moves before it counts, 0 to 0.4. More for a worn stick that drifts. */ deadzone: number;
  /** How sharp the steering is, 0.4 to 2: how fast the keys turn the wheel, how far a thumb slides to full lock, how soon a stick bites. */ keySteering: number;
  /** Up looks down. */ invertLook: boolean;
  /** Strength of gamepad and phone vibration, 0 to 1. */ rumble: number;
}
export const DEFAULT_SETTINGS: Readonly<InputSettings> = { touch: 'auto', hand: null, deadzone: 0.12, keySteering: 1, invertLook: false, rumble: 1 };
export type Store = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = `${SLUG}.input`, VERSION = 1;
const within = (v: unknown, lo: number, hi: number, or: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or);
/** A complete, usable set of settings from whatever is there. */
export function tidySettings(raw: unknown): InputSettings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<keyof InputSettings, unknown>, d = DEFAULT_SETTINGS;
  return {
    touch: s.touch === 'two-handed' || s.touch === 'one-handed' ? s.touch : 'auto', hand: s.hand === 'left' || s.hand === 'right' ? s.hand : null, deadzone: within(s.deadzone, 0, 0.4, d.deadzone), keySteering: within(s.keySteering, 0.4, 2, d.keySteering),
    invertLook: typeof s.invertLook === 'boolean' ? s.invertLook : d.invertLook, rumble: within(s.rumble, 0, 1, d.rumble),
  };
}

/** What the player saved. Nothing, if it is missing, damaged or from a newer game than this one, or if the browser will not let us look. */
export function load(store: Store | null): { keys?: unknown; settings: InputSettings } {
  try {
    const d: unknown = JSON.parse(store?.getItem(KEY) ?? 'null');
    if (d && typeof d === 'object' && 'version' in d && Number(d.version) <= VERSION) { const { keys, settings } = d as { keys?: unknown; settings?: unknown }; return { keys, settings: tidySettings(settings) }; }
  } catch { /* Carry on with the defaults. */ }
  return { settings: tidySettings(null) };
}
export function save(store: Store | null, keys: Bindings, settings: InputSettings): void {
  try { store?.setItem(KEY, JSON.stringify({ version: VERSION, keys, settings })); } catch { /* Full or blocked: the choice still holds until the page closes. */ }
}
