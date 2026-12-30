/** The settings screen and the controls name things differently. This is the dictionary between them: what the player chose there is what the hands use here. */
import type { Settings } from '../ui';
import type { Action as Control } from '../ui/input';

type Own = keyof Settings['keys'];
const NAMES: Partial<Record<Own, Control>> = {
  throttle: 'accelerate', brake: 'brake', left: 'left', right: 'right', handbrake: 'handbrake', savoy: 'savoy', boost: 'boost', horn: 'horn', indicateLeft: 'indicateLeft', indicateRight: 'indicateRight',
  mirror: 'mirror', lights: 'lights', brassHorn: 'brassHorn', jump: 'jump', cruise: 'cruise',
  light: 'light', camera: 'camera', lookBack: 'lookBack', map: 'map', pause: 'pause', answer1: 'choice1', answer2: 'choice2', answer3: 'choice3', answer4: 'choice4',
};
/** "b7" is "Pad7". The sticks steer and look round by themselves. */
const pad = (code: string): string[] => /^Pad(Camera|Light|Horn|Boost)Hold$/.test(code) ? [code] : /^b\d+$/.test(code) ? [`Pad${code.slice(1)}`] : [];

/** What `createInput` would have found if it had kept the settings itself. */
export function controlsFrom(s: Pick<Settings, 'keys' | 'pads' | 'sensitivity' | 'thumbs' | 'buzz'>): { version: number; keys: Partial<Record<Control, string[]>>; settings: object } {
  const keys: Partial<Record<Control, string[]>> = {};
  for (const [own, control] of Object.entries(NAMES) as [Own, Control][]) keys[control] = [...(s.keys[own] ?? []), ...(s.pads[own] ?? []).flatMap(pad)];
  return { version: 1, keys, settings: { touch: s.thumbs === 'two' ? 'auto' : 'one-handed', hand: s.thumbs === 'two' ? null : s.thumbs, keySteering: 0.55 + 0.9 * s.sensitivity, rumble: s.buzz ? 1 : 0 } };
}
/** A store with exactly that in it. Nothing is written back: the settings screen is the only place where controls are changed. */
export const heldKeys = (s: Settings): Pick<Storage, 'getItem' | 'setItem'> => { const text = JSON.stringify(controlsFrom(s)); return { getItem: () => text, setItem: () => undefined }; };
