/** Everything the player can do, in the order the settings screen lists it. */
export const ACTIONS = ['accelerate', 'brake', 'left', 'right', 'handbrake', 'savoy', 'boost', 'horn', 'mirror', 'lights', 'brassHorn', 'jump', 'cruise', 'indicateLeft', 'indicateRight', 'light', 'camera', 'lookBack', 'map', 'pause', 'choice1', 'choice2', 'choice3', 'choice4'] as const;
export type Action = (typeof ACTIONS)[number];
export type Device = 'keyboard' | 'gamepad' | 'touch';
/** For the settings screen, and read out on the touch buttons. */
export const ACTION_NAMES: Record<Action, string> = {
  accelerate: 'Accelerate', brake: 'Brake and reverse', left: 'Steer left', right: 'Steer right', handbrake: 'Handbrake', savoy: 'Savoy turn', boost: 'Boost', horn: 'Horn', indicateLeft: 'Indicate left', indicateRight: 'Indicate right',
  mirror: 'Flip mirror', lights: 'Headlights off or auto', brassHorn: 'Brass horn', jump: 'Red button', cruise: 'Cruise at 20 mph',
  light: 'Taxi light', camera: 'Change camera', lookBack: 'Look back', map: 'Map', pause: 'Pause', choice1: 'Answer 1', choice2: 'Answer 2', choice3: 'Answer 3', choice4: 'Answer 4',
};
/** Keys go by `KeyboardEvent.code`, a place on the keyboard rather than a letter. Gamepad buttons are `Pad` and their number in the standard layout. */
export const DEFAULT_BINDINGS: Record<Action, readonly string[]> = {
  accelerate: ['KeyW', 'ArrowUp', 'Pad7'], brake: ['KeyS', 'ArrowDown', 'Pad6'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  handbrake: ['Space', 'Pad0'], savoy: ['ShiftLeft', 'ShiftRight', 'KeyE', 'Pad2'], boost: ['KeyB', 'Pad1'], horn: ['KeyH', 'Pad5'], indicateLeft: ['Comma'], indicateRight: ['Period'],
  mirror: ['KeyU', 'PadCameraHold'], lights: ['KeyO', 'PadLightHold'], brassHorn: ['KeyY', 'PadHornHold'], jump: ['KeyT', 'PadBoostHold'], cruise: ['KeyG'],
  light: ['KeyL', 'Pad10'], camera: ['KeyC', 'Pad3'], lookBack: ['KeyV', 'Pad4'], map: ['KeyM', 'Pad8'], pause: ['Escape', 'KeyP', 'Pad9'],
  choice1: ['Digit1', 'Pad12'], choice2: ['Digit2', 'Pad15'], choice3: ['Digit3', 'Pad13'], choice4: ['Digit4', 'Pad14'],
};

/** Ctrl, Alt and Meta turn other keys into browser shortcuts, and lock keys never say they were let go, so none of them can be used to drive. */
export const bindable = (code: unknown): code is string => typeof code === 'string' && /^[A-Z][A-Za-z0-9]{1,23}$/.test(code) && !/^((Control|Alt|Meta|OS)(Left|Right)|(Caps|Num|Scroll|Fn)Lock|Fn|PrintScreen|Unidentified)$/.test(code);

const CODE_NAMES: Record<string, string> = { ArrowUp: 'Up arrow', ArrowDown: 'Down arrow', ArrowLeft: 'Left arrow', ArrowRight: 'Right arrow', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', Escape: 'Esc' };
const PRINTED: Record<string, string> = { Comma: ',', Period: '.', Semicolon: ';', Quote: "'", Slash: '/', Backslash: '\\', IntlBackslash: '\\', Backquote: '`', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=' };
const MARK_NAMES: Record<string, string> = { ',': 'Comma', '.': 'Full stop', ';': 'Semicolon', ':': 'Colon', "'": 'Apostrophe', '/': 'Slash', '\\': 'Backslash', '`': 'Backtick', '[': 'Left bracket', ']': 'Right bracket', '-': 'Minus', '=': 'Equals', '#': 'Hash', '!': 'Exclamation mark' };
const DPAD = ['D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];
const PAD_NAMES = {
  xbox: ['A button', 'B button', 'X button', 'Y button', 'Left bumper', 'Right bumper', 'Left trigger', 'Right trigger', 'View button', 'Menu button', 'Left stick click', 'Right stick click', ...DPAD, 'Xbox button'],
  playstation: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share button', 'Options button', 'L3', 'R3', ...DPAD, 'PS button'],
  nintendo: ['B button', 'A button', 'Y button', 'X button', 'L button', 'R button', 'ZL', 'ZR', 'Minus button', 'Plus button', 'Left stick click', 'Right stick click', ...DPAD, 'Home button'],
};
export type PadBrand = keyof typeof PAD_NAMES;
export const padBrand = (id: string): PadBrand => (/054c|dualshock|dualsense|playstation|^wireless controller/i.test(id) ? 'playstation' : /057e|nintendo|joy-con/i.test(id) ? 'nintendo' : 'xbox');

/** Which keys and buttons do what. Each action may have several; each key has one job. */
export class Bindings {
  /** Whose names to use for gamepad buttons. */ brand: PadBrand = 'xbox';
  private readonly codes = {} as Record<Action, readonly string[]>;
  private readonly jobs = new Map<string, Action>(); private readonly printed = new Map<string, string>();
  private waiting: ((code: string | null) => void) | null = null;

  /** `saved` is what `toJSON` once returned, or anything at all: what cannot be understood falls back to the defaults. */
  constructor(saved?: unknown, private readonly changed: () => void = () => {}) {
    const from = (saved && typeof saved === 'object' ? saved : {}) as Partial<Record<Action, unknown>>, taken = new Set<string>();
    const chosen = (a: Action): readonly unknown[] | null => { const l = from[a]; return Array.isArray(l) && (!l.length || l.some(bindable)) ? l : null; };
    const keep = (a: Action, list: readonly unknown[]): void => { this.codes[a] = list.filter((c): c is string => bindable(c) && !taken.has(c) && !!taken.add(c)); };
    // The player's own keys first, so that a new default never takes one of them.
    for (const a of ACTIONS) { const l = chosen(a); if (l) keep(a, l); }
    for (const a of ACTIONS) if (!chosen(a)) keep(a, DEFAULT_BINDINGS[a]);
    this.index();
  }

  /** Keys and buttons of an action, oldest first. */ list(action: Action): readonly string[] { return this.codes[action]; }
  /** What a key or button does, or null. */ find(code: string): Action | null { return this.jobs.get(code) ?? null; }

  /** Gives a key to an action, in place of `instead` if that is one of its keys, or as one more. Returns the action that lost the key, or null. */
  rebind(action: Action, code: string, instead?: string): Action | null {
    const had = this.find(code);
    if (!bindable(code) || (had === action && (instead === undefined || instead === code))) return null;
    const keys = this.codes[action].filter((c) => c !== code), at = instead === undefined ? -1 : keys.indexOf(instead);
    if (at < 0) keys.push(code); else keys[at] = code;
    if (had) this.codes[had] = this.codes[had].filter((c) => c !== code);
    this.codes[action] = keys; this.update();
    return had === action ? null : had;
  }
  /** Takes a key away from whatever it did. */
  unbind(code: string): Action | null { const had = this.find(code); if (had) { this.codes[had] = this.codes[had].filter((c) => c !== code); this.update(); } return had; }
  /** Back to the default keys, for one action (taking them back from others) or for everything. */
  reset(action?: Action): void {
    if (action) for (const a of ACTIONS) this.codes[a] = this.codes[a].filter((c) => !DEFAULT_BINDINGS[action].includes(c));
    for (const a of action ? [action] : ACTIONS) this.codes[a] = [...DEFAULT_BINDINGS[a]];
    this.update();
  }

  /** The next key or button to be pressed, which then does nothing else. Null if Escape is pressed or `cancelCapture` is called first. Gamepads are only heard while the game keeps polling. */
  capture(): Promise<string | null> { this.cancelCapture(); return new Promise((done) => { this.waiting = done; }); }
  cancelCapture(): void { const done = this.waiting; this.waiting = null; done?.(null); }
  /** Hands a press to whoever is waiting in `capture`. True if someone was: the press is theirs, even if the key is no use. */
  offer(code: string): boolean {
    if (!this.waiting) return false;
    if (code === 'Escape') this.cancelCapture();
    else if (bindable(code)) { const done = this.waiting; this.waiting = null; done(code); }
    return true;
  }

  /** "W", "Left arrow", "Full stop", "Right trigger". */
  label(code: string): string {
    const hold = /^Pad(Camera|Light|Horn|Boost)Hold$/.exec(code);
    if (hold) {
      const base = this.codes[hold[1].toLowerCase() as Action].find(c => /^Pad\d+$/.test(c));
      return base ? 'Hold ' + this.label(base) : '';
    }
    const pad = /^Pad(\d+)$/.exec(code); if (pad) return PAD_NAMES[this.brand][+pad[1]] ?? `Button ${+pad[1] + 1}`;
    const mark = this.printed.get(code) ?? PRINTED[code] ?? /^(?:Key|Digit)(\w)$/.exec(code)?.[1];
    if (mark) return MARK_NAMES[mark] ?? mark.toUpperCase();
    const words = code.replace(/([a-z])(?=[A-Z0-9])/g, '$1 ');
    return CODE_NAMES[code] ?? words[0] + words.slice(1).toLowerCase();
  }
  /** What to show on screen for an action: its first key on this device, or nothing (on touch the button itself is on screen). */
  prompt(action: Action, device: Device): string {
    if (device === 'touch') return '';
    const codes = this.codes[action], pad = device === 'gamepad';
    const code = pad ? codes.find(c => /^Pad\d+$/.test(c)) ?? codes.find(c => c.startsWith('Pad')) : codes.find(c => !c.startsWith('Pad'));
    return code ? this.label(code) : '';
  }
  /** Remembers what is printed on a key, so that a French driver is told Z where a British one is told W. */
  learn(code: string, key: string): void { if ((/^Key/.test(code) || code in PRINTED) && [...key].length === 1 && /[\p{Script=Latin}\p{P}\p{S}]/u.test(key)) this.printed.set(code, key.toLowerCase()); }

  /** Only what the player changed, so that new defaults still reach everything else. */
  toJSON(): Partial<Record<Action, readonly string[]>> { return Object.fromEntries(ACTIONS.filter((a) => this.codes[a].join() !== DEFAULT_BINDINGS[a].join()).map((a) => [a, this.codes[a]])); }
  private index(): void { this.jobs.clear(); for (const a of ACTIONS) for (const c of this.codes[a]) this.jobs.set(c, a); }
  private update(): void { this.index(); this.changed(); }
}
