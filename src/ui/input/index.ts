import { PadHolds } from './equipment';
import { readCabKit, type CabInput, type CabState } from '../../contracts';
import { Bindings, padBrand, type Action, type Device } from './bindings';
import { Pads, type PadLike } from './gamepad';
import { Pedals, type Feet } from './pedals';
import { DEFAULT_SETTINGS, load, save, tidySettings, type InputSettings, type Store } from './saved';
import { ACCELERATE, BRAKE, rampKey, turnWheel } from './shaping';
import { Fingers, type TouchLayout } from './touch';
import { STAYS, slid } from './tap';
import { TouchView } from './touchView';

export { ACTIONS, ACTION_NAMES, Bindings, DEFAULT_BINDINGS, bindable, type Action, type Device } from './bindings';
export { DEFAULT_SETTINGS, type InputSettings } from './saved';
export type { TouchLayout } from './touch';

export interface InputFrame {
  /** -1 to 1, right and up positive: 1 is as far as the camera goes, and 0 from the moment it is let go. `back` while the look back key is held. */ look: { x: number; y: number; back: boolean };
  /** Actions that went down since the last poll. */ pressed: ReadonlySet<Action>;
  /** Last device used, for on-screen prompts. */ device: Device;
}
/** What the pedals, the wheel and the indicator stalk need to know about the cab. */
export type CabNow = Pick<CabState, 'speed' | 'vx' | 'vz' | 'indicator' | 'boost'>;
export interface Input {
  /** Once per drawn frame, before its ticks, `dt` in seconds. In menus and with the game paused too, because gamepads are only heard here, with real time or 0 for `dt` as you like; leave the cab out where there is none yet. */ poll(dt: number, cab?: CabNow): InputFrame;
  /** Once per sim tick: what the driver is doing. A quick press is never lost on a 144 Hz screen, where a frame can have no tick, and never doubled on a slow one, where a frame has several. */ read(): CabInput;
  /** Keys that are down already, although somebody else heard them go down: a foot on a pedal and a hand on the wheel count, nothing else. */ hold(down: Iterable<string>): void;
  bindings: Bindings; settings: InputSettings;
  /** Set to false while a menu or a scene has the screen: the touch controls step aside and fingers do not drive. A gamepad button that is down then, or while no ticks are read, does nothing to the cab until it has been let go; only the triggers count at once. */ touchControls: boolean;
  /** Shakes the gamepad or phone, if that is what is being used. Strength 0 to 1. */ rumble(strength: number, seconds: number): void; dispose(): void;
}
/** What the browser provides. Everything has a sensible default there. */
export interface InputOptions {
  /** Where key, pointer, blur and visibility events arrive. The window. */ target?: EventTarget;
  /** The picture of the city: dragging it looks round, touching it drives. `#view`. */ view?: EventTarget | null;
  /** Where to build the touch controls, or null for none. They normally go just under `#ui`, so that menus cover them. */ touchRoot?: HTMLElement | null;
  /** Size of the page in CSS pixels. */ size?: () => { width: number; height: number };
  getGamepads?: () => readonly (PadLike | null)[]; storage?: Store | null; vibrate?: (milliseconds: number) => void;
  /** What is printed on the keys, by key code. */ keyboardLayout?: () => Promise<Iterable<readonly [string, string]>>;
  /** Whose prompts to show before anything has been used. */ device?: Device;
  /** For a word to the driver about what they have just switched on. */ say?: (words: string) => void;
}

/** Longest frame that counts, seconds: a stutter is not somebody holding a key. */
const MAX_FRAME = 0.1;
/** A press that no tick has asked about for this long was made with the game paused, and is forgotten. */
const STALE = 0.2;
/** What a frame counts for when the game says that no time passed. */
const FRAME = 1 / 60;
const PARKED: CabNow = { speed: 0, vx: 0, vz: 0, indicator: 0, boost: 0 }, AHEAD = { x: 0, y: 0 };
const SETTINGS = Object.keys(DEFAULT_SETTINGS) as (keyof InputSettings)[];
const clamp = (v: number): number => Math.max(-1, Math.min(1, v)) || 0;
const isPad = (code: string): boolean => code.startsWith('Pad');

const tag = (t: EventTarget | null): string => (t as Partial<Element> | null)?.tagName?.toLowerCase() ?? '';
const isTyping = (t: EventTarget | null): boolean => {
  const name = tag(t), e = t as Partial<HTMLInputElement> | null;
  return !!e?.isContentEditable || name === 'textarea' || name === 'select' || (name === 'input' && !/^(button|checkbox|radio|range|submit|reset|color|file|image)$/.test(e?.type ?? ''));
};
/** A slider keeps its arrow keys and a button its Space, or menus could not be used from the keyboard. A button that was only clicked does not: it would fire again at every handbrake turn. */
const isTheirs = (t: EventTarget | null, code: string): boolean => /^(Arrow|Space|Enter)/.test(code) && (tag(t) === 'input' || (/^(button|a|summary)$/.test(tag(t)) && !!(t as Partial<Element>).matches?.(':focus-visible')));

/** The browser's storage, unless even asking for it is forbidden. */
const browserStore = (): Store | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };

const FEET: ReadonlySet<Action> = new Set<Action>(['accelerate', 'brake', 'left', 'right']);
export function createInput(o: InputOptions = {}): Input {
  const win = typeof window === 'undefined' ? null : window, doc = win?.document ?? null, nav = win?.navigator;
  const target = o.target ?? win ?? new EventTarget(), view = o.view === undefined ? doc?.getElementById('view') ?? null : o.view;
  const size = o.size ?? (() => ({ width: win?.innerWidth ?? 0, height: win?.innerHeight ?? 0 })), getGamepads = o.getGamepads ?? (() => nav?.getGamepads?.() ?? []), vibrate = o.vibrate ?? ((ms: number) => void nav?.vibrate?.(ms));
  const store = o.storage === undefined ? browserStore() : o.storage, saved = load(store);
  const bindings: Bindings = new Bindings(saved.keys, () => save(store, bindings, input.settings));

  const under = o.touchRoot === undefined ? doc?.getElementById('ui') ?? null : null, root = o.touchRoot === undefined ? under?.parentElement ?? doc?.body ?? null : o.touchRoot;
  const touchView = root ? new TouchView(root, under) : null;
  const holds = new PadHolds();
  let cruise = false;
  const pads = new Pads(), pedals = new Pedals(), fingers = new Fingers(), keys = new Set<string>(); let hand: InputSettings['hand'] = null;
  let device: Device = o.device ?? (win?.matchMedia?.('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'keyboard'), touched = false, padBusy = false, kept = { ...saved.settings }, page = size();

  // What the keys and buttons add up to.
  let presses: Action[] = [], held = new Set<Action>(), side = 0, wheel = 0, keyGo = 0, keyStop = 0, fitted = false; /** Nothing else had the screen at the last poll. */ let driving = true;
  let feet: Feet = { throttle: 0, brake: 0, reverse: false }, steer = 0;
  // Presses waiting for a tick to see them.
  const tapped = new Set<Action>(); let flicks = 0, flicked = false, stalk: CabInput['indicator'] = null, ticked = false, sinceTick = 0;
  const buzz = { strength: 0, left: 0 };

  const tap = (a: Action, indicator: CabNow['indicator']): void => {
    tapped.add(a);
    if (a === 'light') flicks++;
    if (a === 'cruise') { cruise = !cruise; o.say?.(cruise ? 'Cruise at 20 mph. Brake to cancel' : 'Cruise off'); }
    if (a === 'indicateLeft' || a === 'indicateRight') { const way = a === 'indicateLeft' ? -1 : 1; stalk = (stalk ?? indicator) === way ? 0 : way; }
  };
  const forget = (): void => { tapped.clear(); flicks = 0; stalk = null; holds.clear(); cruise = false; };
  /** Lets go of everything. */
  const release = (): void => { keys.clear(); fingers.clear(); fingers.pressed.length = 0; held.clear(); forget(); presses = []; wheel = keyGo = keyStop = steer = 0; feet = { ...feet, throttle: 0, brake: 0 }; };

  const off: (() => void)[] = [];
  const on = <E extends Event>(t: EventTarget, type: string, fn: (e: E) => void): void => { const f = fn as (e: Event) => void; t.addEventListener(type, f); off.push(() => t.removeEventListener(type, f)); };

  const onKey = (e: KeyboardEvent): void => {
    const { code } = e, up = e.type === 'keyup';
    if (up) {
      keys.delete(code);
      if (/^(Meta|OS)/.test(code) || e.key === 'Meta') return release(); // macOS never says that a key went up while Command was down
      if (/^Shift/.test(code) && !e.shiftKey) { keys.delete('ShiftLeft'); keys.delete('ShiftRight'); } // Windows only reports the second of two Shifts
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || isTyping(e.target)) return;
    if (!up && !e.shiftKey && e.key) bindings.learn(code, e.key);
    if (!up && !e.repeat && bindings.offer(code)) { e.preventDefault(); return; }
    const action = bindings.find(code); if (!action) return;
    if (!isTheirs(e.target, code)) e.preventDefault();
    if (up || e.repeat || keys.has(code)) return;
    keys.add(code); presses.push(action); device = 'keyboard';
  };
  on<KeyboardEvent>(target, 'keydown', onKey); on<KeyboardEvent>(target, 'keyup', onKey);
  on(target, 'blur', release); on((target as Partial<Window>).document ?? target, 'visibilitychange', release);

  /** Fingers that came down on an answer. If they slide or stay they were meant for the wheel. */
  const loans = new Map<number, { x: number; y: number; at: { x: number; y: number }; t: number; hold: boolean }>();
  const drives = (id: number): void => {
    const f = loans.get(id); loans.delete(id); if (!f || !input.touchControls) return; const { width, height } = page, how = layout(); if (how === 'two-handed' && f.x >= width / 2) return;
    fingers.land(id, f.x, f.y, { action: null, layout: how, width, height }); fingers.slide(id, f.at.x, f.at.y);
  };
  const layout = (): TouchLayout => (input.settings.touch !== 'auto' ? input.settings.touch : page.width < Math.min(page.height, 600) ? 'one-handed' : 'two-handed');
  on(target, 'resize', () => { page = size(); });
  on<PointerEvent>(target, 'pointerdown', (e) => {
    const mouse = e.pointerType === 'mouse'; let action = mouse ? null : touchView?.actionAt(e.target) ?? null;
    if (!mouse) { device = 'touch'; touched = true; if (e.isPrimary) { fingers.clear(); loans.clear(); } } // the first finger down means that no other is, whatever we thought
    const row = mouse ? null : (e.target as Partial<Element> | null)?.closest?.('.answers.asking'); if (row) { const at = { x: e.clientX, y: e.clientY }; loans.set(e.pointerId, { ...at, at, t: performance.now(), hold: (row as HTMLElement).dataset?.hold !== undefined }); }
    const onView = !!view && e.target === view && (!mouse || e.button === 0); if ((!action && !onView) || (!mouse && !input.touchControls)) return;
    const { width, height } = (page = size()), how = layout();
    if (!mouse && !action && how === 'two-handed' && e.clientX >= width / 2) action = touchView?.near(e.clientX, e.clientY) ?? null;
    if (mouse) { device = 'keyboard'; try { (view as Partial<Element>).setPointerCapture?.(e.pointerId); } catch { /* The drag still works inside the window. */ } }
    fingers.land(e.pointerId, e.clientX, e.clientY, { action, layout: how, width, height, mouse, split: action === 'accelerate' || action === 'brake' ? touchView?.split() : undefined });
  });
  on<PointerEvent>(target, 'pointermove', (e) => { if (e.pointerType === 'mouse' && e.buttons === 0) fingers.lift(e.pointerId); else { const f = loans.get(e.pointerId); if (f) { f.at = { x: e.clientX, y: e.clientY }; if (slid(f.at.x - f.x, f.at.y - f.y)) drives(e.pointerId); } fingers.slide(e.pointerId, e.clientX, e.clientY); } });
  for (const type of ['pointerup', 'pointercancel']) on<PointerEvent>(target, type, (e) => { loans.delete(e.pointerId); fingers.lift(e.pointerId); });
  // On the view a long press is somebody driving and a right click is a slip. A menu that does open swallows the release of every key held under it.
  on(target, 'contextmenu', (e) => { if (e.target === view || touchView?.actionAt(e.target)) e.preventDefault(); else if (!e.defaultPrevented) release(); });

  // Chromium can say what is printed on the keys at once; elsewhere it is learnt as they are pressed.
  const board = (nav as { keyboard?: { getLayoutMap?(): Promise<Iterable<readonly [string, string]>> } } | undefined)?.keyboard;
  (o.keyboardLayout?.() ?? board?.getLayoutMap?.())?.then((map) => { for (const [code, key] of map) bindings.learn(code, key); }).catch(() => {});

  const readPads = (): readonly (PadLike | null)[] => { try { return getGamepads(); } catch { return []; } };

  const input: Input = {
    bindings, settings: saved.settings, touchControls: true,
    hold(down) { for (const code of down) if (FEET.has(bindings.find(code)!)) keys.add(code); },
    poll(dt, cab = PARKED) {
      dt = Math.max(0, Math.min(MAX_FRAME, dt || 0));
      const s = input.settings; if (SETTINGS.some((k) => s[k] !== kept[k])) { kept = tidySettings(s); Object.assign(s, kept); save(store, bindings, s); }

      if (ticked) tapped.clear(); ticked = false; // every tick of the last frame has seen them
      sinceTick += dt || FRAME; const paused = sinceTick > STALE; if (paused) forget();
      const menu = paused || !input.touchControls || !driving; driving = input.touchControls;

      for (const [id, f] of loans) if (!f.hold && performance.now() - f.t > STAYS) drives(id);
      if (!driving) { fingers.dismiss(); loans.clear(); }
      presses.push(...fingers.pressed.splice(0)); for (const a of presses) tap(a, cab.indicator);
      const quick = new Set(presses); // keys and touch buttons that went down, even if they are already up again
      pads.poll(readPads(), s.deadzone, s.keySteering); fingers.slack = Math.max(0.65, Math.min(1.4, 1 / s.keySteering)); if (hand !== s.hand) fingers.hand = hand = s.hand; if (menu) pads.hush(); // the A button that chose Resume is not the handbrake
      if (pads.pad) bindings.brand = padBrand(pads.pad.id);
      if (pads.pressed.length || (pads.busy && !padBusy)) device = 'gamepad'; padBusy = pads.busy;
      const kit = readCabKit(cab), fittings = kit?.fittings;
      const padPress = (action: Action): void => { presses.push(action); if (!menu) tap(action, cab.indicator); };
      if (menu) { holds.clear(); cruise = false; }
      for (const code of pads.pressed) {
        const action = bindings.find(code);
        if (bindings.offer(code)) pads.mute(code);
        else if (action && (menu || !holds.start(code, action, bindings, fittings))) padPress(action);
      }

      held = new Set(fingers.held());
      for (const code of keys) { const action = bindings.find(code); if (action) held.add(action); }
      const buttons = new Set(pads.held());
      holds.poll(dt, buttons, padPress, held);
      for (const code of buttons) { const action = bindings.find(code); if (action && action !== 'accelerate' && action !== 'brake') held.add(action); }
      const down = (a: Action): boolean => held.has(a) || quick.has(a), pad = (a: Action): number => Math.max(0, ...bindings.list(a).filter(isPad).map((c) => pads.pedal(c)));

      // With both steering keys down the last one pressed wins. Rolling from one to the other overlaps them for a moment, and cancelling would waste it going straight.
      for (const a of presses) if (a === 'left' || a === 'right') side = a === 'left' ? -1 : 1;
      const left = down('left'), right = down('right');
      wheel = turnWheel(wheel, left && right ? side : left ? -1 : right ? 1 : 0, cab.speed, dt * s.keySteering);
      steer = clamp(wheel + pads.steer + fingers.steer);

      // A foot that moves across to the other pedal leaves the first one at once.
      const go = down('accelerate'), stop = down('brake'), thumb = fingers.pedals(cab.speed);
      keyGo = stop && !go ? 0 : rampKey(keyGo, go, dt, ACCELERATE); keyStop = go && !stop ? 0 : rampKey(keyStop, stop, dt, BRAKE);
      const press = { go: Math.max(keyGo, pad('accelerate'), thumb.go), stop: Math.max(keyStop, pad('brake'), thumb.stop), goKey: go, stopKey: stop, again: quick.has('brake') };
      feet = pedals.step(press, cab.speed, dt, Math.max(Math.abs(cab.speed), Math.hypot(cab.vx || 0, cab.vz || 0)));

      if (press.go > 0 || press.stop > 0 || down('handbrake') || down('savoy')) cruise = false;
      if (cruise) feet = { throttle: Math.max(0, Math.min(0.39, 0.085 + (8.85 - cab.speed) * 0.23)), brake: Math.max(0, Math.min(0.5, (cab.speed - 9.15) * 0.18)), reverse: false };
      const drag = fingers.look ?? AHEAD; // straight back to nothing when it ends: how the view swings home is up to the camera
      buzz.left -= dt; fitted ||= cab.boost > 0;
      touchView?.draw(fingers, touched && device === 'touch' && input.touchControls, layout(), page.height > page.width, fitted, fittings);

      const frame: InputFrame = { look: { x: clamp(drag.x + pads.look.x), y: clamp((drag.y + pads.look.y) * (s.invertLook ? -1 : 1)), back: down('lookBack') }, pressed: new Set(presses), device };
      presses = [];
      return frame;
    },
    read() {
      const flick = flicks > 0 && !flicked, indicator = stalk, isOn = (a: Action): boolean => held.has(a) || tapped.has(a);
      if (flick) flicks--; flicked = flick; stalk = null; ticked = true; sinceTick = 0; // two flicks of the light need a gap between them
      const extras: Partial<CabInput> = {};
      if (isOn('mirror')) extras.toggleMirror = true;
      if (isOn('lights')) extras.toggleHeadlights = true;
      if (isOn('brassHorn')) extras.brassHorn = true;
      if (isOn('jump')) extras.jump = true;
      if (cruise) extras.cruise = true;
      return { ...feet, ...extras, steer, handbrake: isOn('handbrake'), savoy: isOn('savoy'), horn: isOn('horn'), boost: isOn('boost'), indicator, toggleLight: flick };
    },
    rumble(strength, seconds) {
      const s = Math.min(1, strength) * input.settings.rumble, duration = Math.min(5, seconds) * 1000; if (device === 'keyboard' || !(s > 0.01 && seconds > 0) || (buzz.left > 0.03 && s <= buzz.strength)) return; // a kerb does not cut a crash short
      buzz.strength = s; buzz.left = duration / 1000;
      try {
        const motor = (pads.pad as Partial<Gamepad> | null)?.vibrationActuator as Partial<GamepadHapticActuator> | null | undefined;
        if (device === 'gamepad') motor?.playEffect?.('dual-rumble', { duration, strongMagnitude: s, weakMagnitude: s })?.catch(() => {});
        else vibrate(Math.round(duration * s)); // phones only buzz or not, so a weaker one is shorter
      } catch { /* No motor, or not allowed to use it. */ }
    },
    dispose() { for (const f of off.splice(0)) f(); release(); bindings.cancelCapture(); touchView?.dispose(); },
  };
  return input;
}
