import { describe, expect, it } from 'vitest';
import { NO_INPUT, type CabInput, type CabState } from '../../src/contracts';
import { createStepper } from '../../src/sim/stepper';
import { createSimWorld } from '../../src/sim/world';
import { ACTIONS, ACTION_NAMES, Bindings, DEFAULT_BINDINGS, DEFAULT_SETTINGS, createInput, type Action, type InputOptions } from '../../src/ui/input';
import { standardise, type PadLike } from '../../src/ui/input/gamepad';
import { Pedals, type Feet } from '../../src/ui/input/pedals';
import { lockTime, shapeLook, shapeStick } from '../../src/ui/input/shaping';
import { TRAVEL, thumbPedals, type TouchLayout } from '../../src/ui/input/touch';
import { TouchView, spots, type Spot } from '../../src/ui/input/touchView';
import { airfield } from '../fixtures/airfield';

// --- A browser made of cardboard ---------------------------------------------------------------------------------------------

interface Fired { defaultPrevented: boolean }
class FakeWindow {
  private readonly heard = new Map<string, Set<(e: unknown) => void>>();
  addEventListener(type: string, fn: (e: unknown) => void): void { let s = this.heard.get(type); if (!s) this.heard.set(type, (s = new Set())); s.add(fn); }
  removeEventListener(type: string, fn: (e: unknown) => void): void { this.heard.get(type)?.delete(fn); }
  get listeners(): number { let n = 0; for (const s of this.heard.values()) n += s.size; return n; }
  fire(type: string, more: object = {}): Fired { const e = { type, target: this as unknown, defaultPrevented: false, preventDefault() { e.defaultPrevented = true; }, ...more }; for (const fn of [...(this.heard.get(type) ?? [])]) fn(e); return e; }
}
const NOWHERE = { left: 0, right: 0, top: 0, bottom: 0 };
class FakeElement {
  className = ''; textContent = ''; children: FakeElement[] = []; parent: FakeElement | null = null; rect = NOWHERE;
  readonly style: Record<string, string> = {}; readonly attributes: Record<string, string> = {}; readonly ownerDocument = { createElement: (t: string) => new FakeElement(t) };
  constructor(readonly tagName: string) {}
  append(e: FakeElement): void { this.insertBefore(e, null); }
  insertBefore(e: FakeElement, next: FakeElement | null): void { e.parent = this; this.children.splice(next ? this.children.indexOf(next) : this.children.length, 0, e); }
  remove(): void { this.parent?.children.splice(this.parent.children.indexOf(this), 1); }
  setAttribute(k: string, v: string): void { this.attributes[k] = v; }
  getBoundingClientRect(): typeof NOWHERE & { width: number } { const r = this.style.display === 'none' || this.parent?.style.display === 'none' ? NOWHERE : this.rect; return { ...r, width: r.right - r.left }; }
}
const memory = (first: string | null = null) => { const m = { text: first, getItem: () => m.text, setItem: (_: string, v: string) => { m.text = v; } }; return m; };
type Button = { pressed: boolean; value: number };
interface FakePad extends PadLike { id: string; connected: boolean; buttons: Button[]; axes: number[]; vibrationActuator?: unknown }
const newPad = (o: Partial<FakePad> & { size?: number } = {}): FakePad => ({ index: 0, id: 'Xbox Wireless Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], ...o, buttons: Array.from({ length: o.size ?? 17 }, () => ({ pressed: false, value: 0 })) });
const press = (p: FakePad, i: number, value = 1): void => { p.buttons[i] = { pressed: value > 0.1, value }; };
/** A hand or a speedometer that is never quite still. */
const tremble = (size: number, seed = 7) => (): number => { seed = (seed * 16807) % 2147483647; return ((seed / 2147483647) * 2 - 1) * size; };
/** Where the page puts a control. `sides` and `foot` are what the phone keeps for itself. */
const box = (s: Spot, w: number, h: number, sides: number, foot: number) => { const x = s.centre !== undefined ? w / 2 + s.centre - s.w / 2 : s.left !== undefined ? sides + s.left : w - sides - s.right! - s.w, y = s.top ?? (s.middle !== undefined ? h / 2 + s.middle : h - foot - s.bottom! - s.h); return { a: s.action, x, y, r: x + s.w, b: y + s.h }; };

const HZ = 1 / 60;
function rig(o: InputOptions = {}) {
  const win = new FakeWindow(), view = {} as EventTarget, root = new FakeElement('div'), store = memory(), pads: (FakePad | null)[] = [], screen = { width: 844, height: 390 }, buzzes: number[] = [];
  const cab = { speed: 0, indicator: 0, boost: 0 } as unknown as CabState & { speed: number };
  const input = createInput({ target: win as unknown as EventTarget, view, touchRoot: root as unknown as HTMLElement, size: () => screen, getGamepads: () => pads, storage: store, vibrate: (ms) => buzzes.push(ms), ...o });
  const down = (code: string, more: object = {}) => win.fire('keydown', { code, ...more }), up = (code: string, more: object = {}) => win.fire('keyup', { code, ...more });
  const frame = (dt = HZ) => input.poll(dt, cab);
  /** Frames for so many seconds, each with a tick, and what the last tick was told. */
  const run = (seconds: number, dt = HZ, each?: (i: CabInput) => void): CabInput => { let told = NO_INPUT; for (let i = Math.round(seconds / dt); i > 0; i--) { frame(dt); told = input.read(); each?.(told); } return told; };
  /** Frames with the game paused, which may say that time passes or that none does. */
  const pause = (seconds: number, dt = HZ): void => { for (let i = Math.round(seconds / HZ); i > 0; i--) frame(dt); };
  const layer = () => root.children[0], button = (a: Action) => layer().children.find((c) => c.attributes['aria-label'] === ACTION_NAMES[a])!;
  const finger = (id: number, x: number, y: number, on: Action | null = null, more: object = {}) => win.fire('pointerdown', { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, target: on ? button(on) : view, button: 0, ...more });
  const slide = (id: number, x: number, y: number, more: object = {}) => win.fire('pointermove', { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, buttons: 1, ...more });
  const lift = (id: number, type = 'pointerup') => win.fire(type, { pointerId: id, pointerType: 'touch' });
  /** The touch controls on the page and in their places. */
  const lay = (layout: TouchLayout, sides = 0, foot = 0): void => { finger(99, 1, 1); lift(99); frame(); for (const s of spots(layout, screen.height > screen.width, 'right')) { const b = box(s, screen.width, screen.height, sides, foot); button(s.action).rect = { left: b.x, right: b.r, top: b.y, bottom: b.b }; } };
  return { win, view, root, store, pads, screen, buzzes, cab, input, down, up, frame, run, pause, layer, button, finger, slide, lift, lay };
}
type Rig = ReturnType<typeof rig>;
/** Seconds until `done`, in millisecond frames. */
const until = (r: Rig, done: (i: CabInput) => boolean, limit = 2): number => { for (let t = 1; t <= limit * 1000; t++) { r.frame(0.001); if (done(r.input.read())) return t / 1000; } return Infinity; };
const DEVICES = ['keys', 'gamepad', 'two thumbs', 'one thumb'] as const;
/** Works the same two pedals on every device. */
const driver = (r: Rig, how: (typeof DEVICES)[number]) => {
  const pad = newPad(); if (how === 'gamepad') r.pads.push(pad);
  if (how === 'one thumb') { r.screen.width = 390; r.screen.height = 844; }
  const pedal = (code: string, i: number, a: Action, dy: number) => ({
    down: () => { if (how === 'keys') r.down(code); else if (how === 'gamepad') press(pad, i, 0.8); else if (how === 'two thumbs') r.finger(1, 700, 300, a); else { r.finger(1, 200, 500); r.slide(1, 200, 500 + dy); } },
    up: () => { if (how === 'keys') r.up(code); else if (how === 'gamepad') press(pad, i, 0); else r.lift(1); },
  });
  return { go: pedal('KeyW', 7, 'accelerate', -TRAVEL), stop: pedal('KeyS', 6, 'brake', TRAVEL) };
};
/** The speed of a cab that does what the pedals say, a frame later. */
const roll = (v: number, i: Feet): number => { v += i.throttle * (i.reverse ? -3 : 3) * HZ; const b = i.brake * 8 * HZ; return v > 0 ? Math.max(0, v - b) : Math.min(0, v + b); };

// --- Rules -------------------------------------------------------------------------------------------------------------------

describe('steering keys', () => {
  it('answers in the first frame and turns an 80 ms tap into a correction of about 0.3 at any speed', () => {
    for (const speed of [0, 13, 30]) for (const hz of [50, 60, 100, 200]) {
      const r = rig(); r.cab.speed = speed; r.down('KeyD'); r.frame(1 / hz); expect(r.input.read().steer).toBeCloseTo(3.75 / hz, 6);
      const peak = r.run(Math.round(0.08 * hz) / hz - 1 / hz, 1 / hz).steer; expect(peak).toBeGreaterThan(0.28); expect(peak).toBeLessThan(0.34);
      r.up('KeyD'); expect(r.run(0.05, 1 / hz).steer).toBe(0);
    }
  });
  it.each([[0, 0.22], [1.5, 0.22], [13, 0.3], [27, 0.5], [45, 0.5], [-3, 0.227]])('at %f m/s reaches full lock in %f s and never less than full', (speed, seconds) => {
    const r = rig(); r.cab.speed = speed; r.down('ArrowLeft'); expect(until(r, (i) => i.steer === -1)).toBeCloseTo(seconds, 2); expect(lockTime(speed)).toBeCloseTo(seconds, 2);
  });
  it('comes back in 0.14 s and crosses the centre at that quicker rate', () => {
    const r = rig(); r.cab.speed = 13; r.down('KeyD'); expect(r.run(0.5).steer).toBe(1);
    r.up('KeyD'); expect(until(r, (i) => i.steer === 0)).toBeCloseTo(0.14, 2);
    r.down('KeyD'); r.run(0.5); r.up('KeyD'); r.down('KeyA'); expect(until(r, (i) => i.steer < 0)).toBeCloseTo(0.141, 2); expect(until(r, (i) => i.steer === -1)).toBeCloseTo(0.3, 2);
  });
  it('feels the same at 30, 60 and 120 frames a second', () => {
    const drive = (hz: number) => { const r = rig(), out: number[] = []; r.cab.speed = 9; for (const [code, s] of [['KeyD', 0.1], ['KeyA', 0.2], ['', 0.1]] as const) { if (code) r.down(code); out.push(r.run(s, 1 / hz).steer); if (code) r.up(code); } return out; };
    for (const hz of [30, 120]) drive(hz).forEach((v, i) => expect(v).toBeCloseTo(drive(60)[i], 9));
  });
  it('lets the last of two keys win, and goes back to the first when it is let go', () => {
    const r = rig(); r.down('KeyA'); r.run(0.3); r.down('KeyD'); r.frame(); expect(r.input.read().steer).toBeGreaterThan(-1); expect(r.run(0.5).steer).toBe(1);
    r.up('KeyD'); expect(r.run(0.5).steer).toBe(-1); r.down('ArrowRight'); r.down('ArrowLeft'); expect(r.run(0.5).steer).toBe(-1);
    r.up('ArrowLeft'); r.up('KeyA'); expect(r.run(0.5).steer).toBe(1);
  });
  it('does not lose a tap that is over before the next frame, and can be made calmer', () => {
    const r = rig(); r.down('KeyD'); r.up('KeyD'); r.frame(); expect(r.input.read().steer).toBeCloseTo(0.0625, 3); expect(r.run(0.05).steer).toBe(0);
    r.input.settings.keySteering = 0.5; r.down('KeyD'); expect(until(r, (i) => i.steer === 1)).toBeCloseTo(0.44, 2);
  });
});

describe('pedal keys', () => {
  it('gives 0.7 of the accelerator in 60 ms and all of it by 250 ms', () => {
    const r = rig(); r.down('KeyW'); expect(until(r, (i) => i.throttle >= 0.7 - 1e-9)).toBeCloseTo(0.06, 2); expect(until(r, (i) => i.throttle === 1)).toBeCloseTo(0.19, 2);
    r.up('KeyW'); expect(until(r, (i) => i.throttle === 0)).toBeLessThanOrEqual(0.081);
  });
  it('gives 0.45 of the brake in 60 ms and all of it by 800 ms', () => {
    const r = rig(); r.cab.speed = 15; r.down('KeyS'); expect(until(r, (i) => i.brake >= 0.45 - 1e-9)).toBeCloseTo(0.06, 2); expect(until(r, (i) => i.brake === 1)).toBeCloseTo(0.74, 1);
    r.up('KeyS'); expect(until(r, (i) => i.brake === 0)).toBeLessThanOrEqual(0.081);
  });
  it('changes feet at once and lets the brake win, without forgetting the accelerator underneath', () => {
    const r = rig(); r.cab.speed = 15; r.down('KeyS'); r.run(1); r.up('KeyS'); r.down('KeyW'); r.frame(); expect(r.input.read()).toMatchObject({ brake: 0 }); expect(r.input.read().throttle).toBeGreaterThan(0.1);
    r.run(0.5); r.down('KeyS'); r.frame(); expect(r.input.read().throttle).toBe(0); expect(r.input.read().brake).toBeGreaterThan(0.1); r.up('KeyS'); r.frame(); expect(r.input.read()).toMatchObject({ throttle: 1, brake: 0 });
  });
});

describe.each(DEVICES)('brake and reverse with %s', (how) => {
  it('brakes going forwards, and reverses once stopped and held for another quarter of a second', () => {
    const r = rig(), { stop } = driver(r, how); r.cab.speed = 10; r.frame(); stop.down(); expect(r.run(1)).toMatchObject({ throttle: 0, reverse: false }); expect(r.input.read().brake).toBeGreaterThan(0.7);
    r.cab.speed = 0.39; const wait = until(r, (i) => i.reverse); expect(wait).toBeCloseTo(0.25, 2); expect(r.input.read()).toMatchObject({ brake: 0, reverse: true }); expect(r.input.read().throttle).toBeGreaterThan(0.7);
  });
  it('reverses at once when pressed afresh at a standstill, but not at 0.5 m/s', () => {
    const r = rig(), { stop } = driver(r, how); r.cab.speed = 0.3; r.frame(); stop.down(); r.frame(); expect(r.input.read()).toMatchObject({ brake: 0, reverse: true }); expect(r.input.read().throttle).toBeGreaterThan(0.09);
    stop.up(); r.cab.speed = 5; r.run(0.5); expect(r.input.read().reverse).toBe(false); r.cab.speed = 0.5; r.frame(); stop.down(); r.frame(); expect(r.input.read()).toMatchObject({ throttle: 0, reverse: false }); expect(r.input.read().brake).toBeGreaterThan(0.09);
    const q = rig(), again = driver(q, how).stop; q.run(0.5); q.cab.speed = 0.5; q.frame(); again.down(); q.frame(); expect(q.input.read()).toMatchObject({ throttle: 0, reverse: false }); // the same when it is only just moving off
  });
  it('stops a backwards roll with the accelerator, then drives off without another press', () => {
    const r = rig(), { go } = driver(r, how); r.cab.speed = -4; r.frame(); go.down(); r.run(0.3); expect(r.input.read()).toMatchObject({ throttle: 0 }); expect(r.input.read().brake).toBeGreaterThan(0.7);
    for (const v of [-0.6, -0.35]) { r.cab.speed = v; r.frame(); expect(r.input.read().throttle).toBe(0); } for (const v of [-0.2, -0.35, -0.6]) { r.cab.speed = v; r.frame(); expect(r.input.read()).toMatchObject({ brake: 0, reverse: false }); expect(r.input.read().throttle).toBeGreaterThan(0.7); } // and does not change its mind on the way
  });
  it('backs up on the brake, then drives off on the accelerator', () => {
    const r = rig(), { go, stop } = driver(r, how), move = (s: number) => r.run(s, HZ, (i) => { r.cab.speed = roll(r.cab.speed, i); });
    r.frame(); stop.down(); move(2); expect(r.cab.speed).toBeLessThan(-3); stop.up(); go.down(); expect(move(5)).toMatchObject({ brake: 0, reverse: false }); expect(r.cab.speed).toBeGreaterThan(4);
    go.up(); stop.down(); move(4); expect(r.cab.speed).toBeLessThan(-3); // and the whole way round again
  });
  it('stays in drive when the brake comes up just as it would become reverse', () => {
    for (let hold = 0.1; hold < 0.24; hold += 0.02) { const r = rig(), { stop } = driver(r, how); r.cab.speed = 5; r.frame(); stop.down(); r.run(0.6); r.cab.speed = 0; r.run(hold); stop.up(); r.run(0.6, HZ, (i) => expect(i).toMatchObject({ throttle: 0, reverse: false })); }
  });
});

describe('pedals around zero speed', () => {
  /** A cab that does what the pedals say, seen through a speedometer that jitters. */
  const drive = (from: number, go: number, stop: number, jitter: number) => {
    const p = new Pedals(), shake = tremble(jitter); let v = from, swaps = 0, last = '', wait = 0;
    for (let i = 0; i < 600; i++) {
      const f = p.step({ go, stop }, v + shake(), HZ); expect(f.throttle > 0 && f.brake > 0).toBe(false);
      const doing = f.brake > 0 ? 'brake' : f.reverse ? 'back' : 'go'; if (last && doing !== last) swaps++; last = doing; if (v === 0 && doing === 'brake') wait += HZ;
      v = roll(v, f);
    }
    return { swaps, last, wait };
  };
  it.each([0, 0.1, 0.3, 0.5])('changes its mind exactly once with a speed that jitters by %f m/s', (jitter) => {
    const stop = drive(6, 0, 1, jitter); expect(stop).toMatchObject({ swaps: 1, last: 'back' }); expect(stop.wait).toBeGreaterThan(0.15); expect(stop.wait).toBeLessThan(0.27); expect(drive(-6, 1, 0, jitter)).toMatchObject({ swaps: 1, last: 'go' });
    const off = drive(0, 1, 0, jitter), back = drive(0, 0, 1, jitter); expect([off.last, back.last]).toEqual(['go', 'back']); expect(Math.max(off.swaps, back.swaps)).toBeLessThanOrEqual(jitter > 0.4 ? 1 : 0); // more than 0.4 may look like rolling when the pedal goes down
    expect(drive(6, 0.3, 0.3, jitter)).toMatchObject({ swaps: 0, last: 'brake' }); // both feet down: it stops and stays stopped
  });
  it('shrugs off a knock but not a shove, and goes back into drive when left alone', () => {
    const p = new Pedals(), off = { go: 0, stop: 0 }, stop = { go: 0, stop: 1 }; p.step(stop, 0, HZ); expect(p.step(stop, 1.2, HZ)).toMatchObject({ throttle: 1, reverse: true }); expect(p.step(stop, 2, HZ)).toMatchObject({ brake: 1, throttle: 0, reverse: false });
    p.step(off, 0, HZ); p.step(stop, 0, HZ); for (let i = 0; i < 60; i++) expect(p.step(off, -3, HZ)).toMatchObject({ reverse: true, throttle: 0, brake: 0 }); // still rolling back
    for (let i = 0; i < 20; i++) p.step(off, 0, HZ); expect(p.step(off, 0, HZ).reverse).toBe(false);
    p.step(stop, 0, HZ); expect(p.step(off, 0.6, HZ).reverse).toBe(true); expect(p.step(stop, 0.6, HZ)).toMatchObject({ brake: 1, reverse: false }); // rolling forwards by the time it is pressed again
  });
  it('keeps braking in a spin and in a backwards roll, and reverses only from a real standstill', () => {
    const r = rig(), move = r.cab as { speed: number; vx: number; vz: number }; r.cab.speed = 9; r.down('KeyS'); r.run(0.5); Object.assign(move, { speed: 0.1, vx: 8, vz: 0 }); expect(r.run(1)).toMatchObject({ brake: 1, reverse: false }); // sideways
    r.up('KeyS'); r.run(0.2); r.down('KeyS'); r.frame(); expect(r.input.read()).toMatchObject({ throttle: 0, reverse: false }); Object.assign(move, { speed: -6, vx: -6 }); expect(r.run(1)).toMatchObject({ brake: 1, reverse: false }); Object.assign(move, { speed: 0, vx: 0 }); expect(r.run(0.2).reverse).toBe(false); expect(r.run(0.1)).toMatchObject({ throttle: 1, reverse: true });
  });
  it('does not take a trigger squeezed harder at the stop line for a new press', () => {
    for (const light of [0.1, 0.2, 0.4]) { const r = rig(), pad = newPad(); r.pads.push(pad); r.cab.speed = 3; press(pad, 6, light); r.run(0.5); r.cab.speed = 0; press(pad, 6, 0.9); r.frame(); expect(r.input.read()).toMatchObject({ brake: 0.9, reverse: false }); }
  });
  it('takes a second press of the key for a new one, even before the pedal has come up from the first', () => {
    const r = rig(); r.cab.speed = 5; r.down('KeyS'); r.run(0.6); r.cab.speed = 0; r.run(0.05); r.up('KeyS'); r.frame(); expect(r.input.read()).toMatchObject({ reverse: false }); r.down('KeyS'); r.frame(); expect(r.input.read()).toMatchObject({ brake: 0, reverse: true });
  });
  it('with both down stays put, and waits its turn when the accelerator is let go first', () => {
    const r = rig(); r.down('KeyW'); r.down('KeyS'); r.run(2, HZ, (i) => expect(i).toMatchObject({ throttle: 0, reverse: false })); r.up('KeyW'); expect(r.run(0.2)).toMatchObject({ brake: 1, reverse: false }); expect(r.run(0.1)).toMatchObject({ throttle: 1, reverse: true });
    const q = rig(); q.down('KeyW'); q.down('KeyS'); q.run(1); q.up('KeyS'); q.frame(); expect(q.input.read()).toMatchObject({ throttle: 1, brake: 0 });
    const w = rig(), pad = newPad(); w.pads.push(pad); w.cab.speed = -4; press(pad, 7, 0.3); press(pad, 6, 0.9); w.frame(); expect(w.input.read()).toMatchObject({ throttle: 0, brake: 0.9 }); // rolling backwards too, whichever is pressed harder
  });
});

describe('a finger resting on a trigger', () => {
  /** Holds the triggers about there with an unsteady hand, and lists what the pedals did, without repeats. */
  const hold = (r: Rig, pad: FakePad, go: number, stop: number, seconds = 4): string[] => { const shake = tremble(0.015), did: string[] = []; r.run(seconds, HZ, (i) => { press(pad, 7, go && Math.min(1, go + shake())); press(pad, 6, stop && Math.min(1, stop + shake())); const now = i.brake > 0 ? 'brake' : i.throttle > 0 ? (i.reverse ? 'back' : 'go') : 'nothing'; if (did.at(-1) !== now) did.push(now); }); return did.slice(1); };
  const start = (speed: number, go = 0, stop = 0): [Rig, FakePad] => { const r = rig(), pad = newPad(); r.pads.push(pad); r.cab.speed = speed; press(pad, 7, go); press(pad, 6, stop); r.run(0.1); return [r, pad]; };
  it.each([0.05, 0.08, 0.1, 0.12, 0.15, 0.18])('takes nothing away from the other one at %f, forwards or backwards', (rest) => {
    const [r, pad] = start(12, 1); expect(hold(r, pad, 1, rest)).toEqual([]); expect(r.input.read()).toMatchObject({ brake: 0, reverse: false }); expect(r.input.read().throttle).toBeGreaterThan(0.95);
    const [q, two] = start(0, 0, 1); q.cab.speed = -5; expect(hold(q, two, rest, 1)).toEqual([]); expect(q.input.read()).toMatchObject({ brake: 0, reverse: true }); expect(q.input.read().throttle).toBeGreaterThan(0.95);
  });
  it('counts once it is squeezed past 0.2, until it is back below 0.12', () => {
    const [r, pad] = start(12, 1), brake = (v: number) => { press(pad, 6, v); r.frame(); const i = r.input.read(); return [i.throttle, i.brake]; }; expect([0.19, 0.21, 0.13, 0.11, 0.19, 0.5, 0].map(brake)).toEqual([[1, 0], [0, 0.21], [0, 0.13], [1, 0], [1, 0], [0, 0.5], [1, 0]]);
    const [q, two] = start(0, 0, 1); q.cab.speed = -5; const go = (v: number) => { press(two, 7, v); q.frame(); const i = q.input.read(); return i.brake > 0 ? 'brake' : i.reverse ? 'back' : 'go'; }; expect([0.19, 0.21, 0.13, 0.11, 0].map(go)).toEqual(['back', 'brake', 'brake', 'back', 'back']);
  });
  it.each([[0.1, 0.1], [0.08, 0.1], [0.16, 0.1], [0.05, 0.05], [0.18, 0.15], [0.15, 0.18]])('does not flicker with a finger on each, at %f and %f', (go, stop) => { for (const speed of [0, 9]) { const [r, pad] = start(speed); expect(hold(r, pad, go, stop).filter((d) => d !== 'nothing').length).toBeLessThanOrEqual(2); } });
  it.each([0.05, 0.08, 0.1, 0.12, 0.15, 0.18])('only holds the cab still at the end of a stop, at %f', (rest) => {
    for (const held of [0, 0.1, 0.2]) { const [r, pad] = start(5, 0, 0.8); r.cab.speed = 0; r.run(held); hold(r, pad, 0, rest); r.run(1, HZ, (i) => expect(i).toMatchObject({ throttle: 0, reverse: false })); press(pad, 6, 0.6); r.frame(); expect(r.input.read()).toMatchObject({ throttle: 0.6, brake: 0, reverse: true }); }
  });
  it('is still a brake if the cab has rolled off under it', () => { const [r, pad] = start(0, 0, 0.1); r.run(1); r.cab.speed = 3; r.run(0.5); press(pad, 6, 0.8); r.frame(); expect(r.input.read()).toMatchObject({ throttle: 0, brake: 0.8, reverse: false }); });
  it('lets a trigger ease right down in reverse, and rolls to a stop on a light brake, not on the power', () => {
    const [r, pad] = start(0, 0, 1); r.cab.speed = -4; const ease = (v: number) => { press(pad, 6, v); r.frame(); const i = r.input.read(); return [i.throttle, i.brake]; }; expect([0.5, 0.2, 0.13, 0.1].map(ease)).toEqual([[0.5, 0], [0.2, 0], [0.13, 0], [0, 0.1]]); r.cab.speed = 0; r.run(0.3); expect(r.input.read()).toMatchObject({ throttle: 0, brake: 0.1, reverse: false });
  });
  it('does not make the brake lights flicker when it hardly touches', () => { for (const rest of [0.03, 0.04, 0.05, 0.06]) { const [r, pad] = start(12), did = hold(r, pad, 0, rest, 6); expect(did.length, String(rest)).toBeLessThanOrEqual(2); } });
});

describe('keys', () => {
  it('has the default keys', () => {
    const want: Record<string, Action> = { KeyU: 'mirror', KeyO: 'lights', KeyY: 'brassHorn', KeyT: 'jump', KeyG: 'cruise', KeyW: 'accelerate', ArrowUp: 'accelerate', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'handbrake', ShiftLeft: 'savoy', ShiftRight: 'savoy', KeyE: 'savoy', KeyB: 'boost', KeyH: 'horn', Comma: 'indicateLeft', Period: 'indicateRight', KeyL: 'light', KeyC: 'camera', KeyV: 'lookBack', KeyM: 'map', Escape: 'pause', KeyP: 'pause', Digit1: 'choice1', Digit2: 'choice2', Digit3: 'choice3', Digit4: 'choice4' };
    for (const [code, action] of Object.entries(want)) { const r = rig(); expect(r.down(code).defaultPrevented).toBe(true); const f = r.frame(); expect([...f.pressed]).toEqual([action]); expect(f.device).toBe('keyboard'); expect(r.frame().pressed.size).toBe(0); }
    expect(ACTIONS.flatMap((a) => DEFAULT_BINDINGS[a]).filter((c) => !c.startsWith('Pad')).sort()).toEqual(Object.keys(want).sort());
  });
  it('holds the handbrake, Savoy turn, horn, boost and look back for as long as the key is down', () => {
    const r = rig(); for (const [code, k] of [['Space', 'handbrake'], ['ShiftLeft', 'savoy'], ['KeyH', 'horn'], ['KeyB', 'boost']] as const) { r.down(code); expect(r.run(1)[k]).toBe(true); r.up(code); expect(r.run(0.05)[k]).toBe(false); }
    r.down('KeyV'); expect(r.frame().look.back).toBe(true); r.up('KeyV'); expect(r.frame().look.back).toBe(false);
    r.down('ShiftLeft'); r.down('KeyD'); expect(r.run(1)).toMatchObject({ savoy: true, steer: 1 });
  });
  it.each([20, 30, 60, 144, 240])('gives every quick press to exactly one tick at %i Hz', (hz) => {
    const r = rig(); let left = 0, lights = 0, was = false, horns = 0; const signals: number[] = [];
    for (let i = 0; i < hz * 6; i++) {
      if (i % hz === 3) { r.down('KeyL'); r.up('KeyL'); r.down('Comma'); r.up('Comma'); r.down('KeyH'); r.up('KeyH'); } // over between two frames
      r.frame(1 / hz); let honked = false;
      for (left += 1 / hz; left >= HZ - 1e-9; left -= HZ) { const t = r.input.read(); if (t.toggleLight && !was) lights++; was = t.toggleLight; if (t.indicator !== null) { signals.push(t.indicator); r.cab.indicator = t.indicator; } honked ||= t.horn; }
      if (honked) horns++;
    }
    expect(lights).toBe(6); expect(signals).toEqual([-1, 0, -1, 0, -1, 0]); expect(horns).toBe(6);
  });
  it('works the indicators like a stalk', () => {
    const r = rig(), tap = (...codes: string[]) => { for (const c of codes) { r.down(c); r.up(c); } r.frame(); const i = r.input.read().indicator; if (i !== null) r.cab.indicator = i; return i; };
    expect(tap()).toBe(null); expect(tap('Comma')).toBe(-1); expect(tap('Period')).toBe(1); expect(tap('Period')).toBe(0); expect(tap('Comma', 'Comma')).toBe(0); expect(tap('Comma', 'Period')).toBe(1); expect(r.input.read().indicator).toBe(null);
    r.cab.indicator = 0; expect(tap('Period')).toBe(1); // the cab cancelled it after the turn
  });
  it('gives two flicks of the light in one frame a gap', () => {
    const r = rig(); for (let i = 0; i < 2; i++) { r.down('KeyL'); r.up('KeyL'); } r.frame(); expect([1, 2, 3, 4].map(() => r.input.read().toggleLight)).toEqual([true, false, true, false]);
  });
  it.each([['real time', HZ], ['no time', 0]])('forgets what was pressed in a paused game that is given %s', (_, dt) => {
    const r = rig(); r.run(0.5); for (const c of ['KeyL', 'KeyH', 'Comma']) { r.down(c); r.up(c); } expect(r.frame(dt).pressed.has('light')).toBe(true); r.pause(0.5, dt); r.run(0.2, HZ, (i) => expect(i).toMatchObject({ toggleLight: false, horn: false, indicator: null }));
    r.down('KeyL'); r.up('KeyL'); r.frame(0); expect(r.input.read().toggleLight).toBe(true); // two frames at the same instant are not a pause
  });
});

describe('never a stuck key', () => {
  const drive = (r: Rig) => { r.down('KeyW'); r.down('KeyD'); r.down('Space'); r.down('ShiftLeft'); expect(r.run(1)).toMatchObject({ throttle: 1, steer: 1, handbrake: true, savoy: true }); };
  const nothing = { throttle: 0, brake: 0, steer: 0, handbrake: false, savoy: false, horn: false, boost: false };
  it('lets go of everything on blur, a hidden page and the Command key', () => {
    for (const [type, more] of [['blur', {}], ['visibilitychange', {}], ['keyup', { code: 'MetaLeft', key: 'Meta' }], ['keyup', { code: 'MetaRight', key: 'Meta' }]] as const) { const r = rig(); drive(r); r.win.fire(type, more); expect(r.input.read()).toMatchObject(nothing); expect(r.run(0.5)).toMatchObject(nothing); }
    for (const type of ['blur', 'visibilitychange']) { const r = rig(); r.finger(1, 150, 250); r.slide(1, 250, 250); r.finger(2, 780, 330, 'accelerate'); expect(r.run(0.5)).toMatchObject({ throttle: 1, steer: 1 }); r.win.fire(type); expect(r.input.read()).toMatchObject(nothing); expect(r.run(0.5)).toMatchObject(nothing); }
  });
  it('has no right click menu on the view, and lets go of everything under any other, because a menu keeps the release to itself', () => {
    const r = rig(), all = { throttle: 1, steer: 1, handbrake: true, savoy: true }; drive(r); expect(r.win.fire('contextmenu', { target: r.view }).defaultPrevented).toBe(true); expect(r.run(0.5)).toMatchObject(all); // nothing opened, so the keys really are still down
    r.win.fire('contextmenu', { target: {}, defaultPrevented: true }); expect(r.run(0.5)).toMatchObject(all); // somebody else stopped that one
    expect(r.win.fire('contextmenu', { target: { tagName: 'A' } }).defaultPrevented).toBe(false); expect(r.input.read()).toMatchObject(nothing); expect(r.run(0.5)).toMatchObject(nothing);
  });
  it('ignores repeats, but still stops them scrolling the page', () => {
    const r = rig(); r.down('KeyH'); expect(r.frame().pressed.size).toBe(1); expect(r.down('KeyH', { repeat: true }).defaultPrevented).toBe(true); r.down('KeyH'); expect(r.frame().pressed.size).toBe(0);
    const q = rig(); q.down('KeyW', { repeat: true }); expect(q.run(0.5).throttle).toBe(0);
  });
  it('lets go of both Shifts together, because Windows only reports one', () => { const r = rig(); r.down('ShiftLeft'); r.down('ShiftRight'); expect(r.run(0.1).savoy).toBe(true); r.up('ShiftRight', { shiftKey: false }); expect(r.run(0.1).savoy).toBe(false); r.down('ShiftLeft'); r.down('ShiftRight'); r.up('ShiftRight', { shiftKey: true }); expect(r.run(0.1).savoy).toBe(true); });
  it('leaves the browser its own keys and shortcuts', () => {
    const r = rig(); for (const code of ['F5', 'Tab', 'KeyQ', 'Enter']) expect(r.down(code).defaultPrevented).toBe(false);
    for (const held of ['ctrlKey', 'metaKey', 'altKey']) { expect(r.down('KeyS', { [held]: true }).defaultPrevented).toBe(false); expect(r.frame().pressed.size).toBe(0); } expect(r.run(0.2)).toMatchObject(nothing);
    r.down('KeyW'); r.run(0.5); r.up('KeyW', { ctrlKey: true }); expect(r.run(0.1).throttle).toBe(0); // a release always counts
  });
  it('keeps out of text fields, and leaves sliders and buttons the keys they need', () => {
    const r = rig(), at = (code: string, target: object) => r.down(code, { target }).defaultPrevented;
    for (const target of [{ tagName: 'INPUT', type: 'text' }, { tagName: 'INPUT', type: 'search' }, { tagName: 'TEXTAREA' }, { tagName: 'SELECT' }, { tagName: 'DIV', isContentEditable: true }]) { expect(at('KeyW', target)).toBe(false); expect(at('Space', target)).toBe(false); expect(r.frame().pressed.size).toBe(0); }
    const slider = { tagName: 'INPUT', type: 'range' }, reached = { tagName: 'BUTTON', matches: () => true }, clicked = { tagName: 'BUTTON', matches: () => false };
    expect(at('ArrowLeft', slider)).toBe(false); expect(at('Escape', slider)).toBe(true); expect(at('Space', reached)).toBe(false); expect(at('KeyW', reached)).toBe(true); expect(at('ArrowUp', clicked)).toBe(true); expect(at('Space', clicked)).toBe(true);
    r.down('KeyH'); expect(r.run(0.1).horn).toBe(true); r.up('KeyH', { target: { tagName: 'INPUT', type: 'text' } }); expect(r.run(0.1).horn).toBe(false); // let go after a text field took the focus
  });
  it('leaves keys alone that somebody else has dealt with', () => { const r = rig(); r.down('Escape', { defaultPrevented: true }); expect(r.frame().pressed.size).toBe(0); });
  it('takes a stutter for a stutter, and bad numbers for nothing', () => { const r = rig(); r.cab.speed = 20; r.down('KeyD'); r.frame(9); expect(r.input.read().steer).toBeLessThan(0.4); r.frame(NaN); r.frame(-1); expect(r.input.read().steer).toBeLessThan(0.4); r.cab.speed = NaN; r.down('KeyS'); r.frame(); expect(Object.values(r.input.read()).every((v) => !Number.isNaN(v))).toBe(true); });
});

describe('gamepad', () => {
  it('maps the standard buttons', () => {
    const want: [number, Action][] = [[7, 'accelerate'], [6, 'brake'], [0, 'handbrake'], [2, 'savoy'], [1, 'boost'], [3, 'camera'], [4, 'lookBack'], [5, 'horn'], [12, 'choice1'], [15, 'choice2'], [13, 'choice3'], [14, 'choice4'], [10, 'light'], [9, 'pause']];
    for (const [i, action] of want) { const r = rig(), pad = newPad(); r.pads.push(pad); r.frame(); press(pad, i); const f = r.frame(); expect([...f.pressed]).toEqual([action]); expect(f.device).toBe('gamepad'); expect(r.frame().pressed.size).toBe(0); press(pad, i, 0); r.frame(); press(pad, i); expect(r.frame().pressed.size).toBe(1); }
    const r = rig(), pad = newPad(); r.pads.push(pad); for (const i of [0, 1, 2, 4, 5]) press(pad, i); expect(r.frame().look.back).toBe(true); expect(r.run(1)).toMatchObject({ handbrake: true, boost: true, savoy: true, horn: true });
  });
  it('passes triggers and stick straight through in the same frame', () => {
    const r = rig(), pad = newPad(); r.pads.push(pad); r.cab.speed = 20;
    for (const v of [0.31, 0.8, 0.12, 1, 0.5]) { press(pad, 7, v); pad.axes[0] = v; r.frame(0.002); const i = r.input.read(); expect(i.throttle).toBe(v); expect(i.steer).toBe(shapeStick(v, 0.12)); }
    press(pad, 7, 0); press(pad, 6, 0.42); pad.axes[0] = 0; r.frame(0.002); expect(r.input.read()).toMatchObject({ throttle: 0, brake: 0.42, steer: 0 }); press(pad, 6, 0.03); r.frame(0.002); expect(r.input.read().brake).toBe(0); press(pad, 6, 0.98); r.frame(0.002); expect(r.input.read().brake).toBe(1); // few triggers quite reach either end
  });
  it('wants a firm push for a button, and does not chatter on the way back', () => { const r = rig(), pad = newPad(); r.pads.push(pad); expect([0.3, 0.4, 0.25, 0.4, 0.1, 0.3].map((v) => { press(pad, 5, v); return [r.frame().pressed.size, r.input.read().horn]; })).toEqual([[0, false], [1, true], [0, true], [0, true], [0, false], [0, false]]); });
  it('shapes the stick: dead in the middle, full before the edge, fine near the centre, never a step', () => {
    expect(shapeStick(0.11, 0.12)).toBe(0); expect(shapeStick(0.95, 0.12)).toBe(1); expect(shapeStick(-0.95, 0.12)).toBe(-1); expect(shapeStick(0.53, 0.12)).toBeCloseTo(0.35, 2); let last = 0;
    for (let v = 0; v <= 1; v += 0.01) { const s = shapeStick(v, 0.12); expect(s).toBeGreaterThanOrEqual(last); expect(s - last).toBeLessThan(0.025); last = s; }
    const l = shapeLook(0.6, 0.6, 0.12); expect(l.x).toBeCloseTo(l.y, 9); expect(shapeLook(0.09, 0.07, 0.12)).toEqual({ x: 0, y: 0 });
    const r = rig(), pad = newPad(); r.pads.push(pad); pad.axes = [0, 0, 1, -1]; const { look } = r.frame(); expect(look.x).toBeGreaterThan(0.6); expect(look.y).toBeGreaterThan(0.6); r.input.settings.invertLook = true; expect(r.frame().look.y).toBeLessThan(-0.6);
    pad.axes = [0.3, 0, 0, 0]; r.input.settings.deadzone = 0.35; r.frame(); expect(r.input.read().steer).toBe(0);
  });
  it('can be plugged in, pulled out and swapped at any time', () => {
    const r = rig(), a = newPad(), b = newPad({ index: 2, id: 'DualSense Wireless Controller (Vendor: 054c)' }); expect(r.run(0.1).throttle).toBe(0);
    r.pads.push(a); press(a, 7); press(a, 0); expect(r.run(0.1)).toMatchObject({ throttle: 1, handbrake: true }); r.pads[0] = null; r.frame(); expect(r.input.read()).toMatchObject({ throttle: 0, handbrake: false });
    r.pads.push(null, b); b.axes[0] = -1; r.frame(); expect(r.input.read().steer).toBe(-1); expect(r.input.bindings.label('Pad0')).toBe('Cross'); b.connected = false; r.frame(); expect(r.input.read().steer).toBe(0);
    b.connected = true; b.axes[0] = 0; press(a, 7, 0); press(a, 0, 0); r.pads[0] = a; r.frame(); press(b, 7, 0.6); r.frame(); expect(r.input.read().throttle).toBe(0.6); press(b, 7, 0); press(a, 7, 0.4); r.frame(); expect(r.input.read().throttle).toBe(0.4); // whichever is being used
  });
  it.each([['real time', HZ], ['no time', 0]])('keeps a button that was pressed in a paused game given %s out of the driving until it is let go', (_, dt) => {
    for (const [i, action, k] of [[0, 'handbrake', 'handbrake'], [1, 'boost', 'boost'], [2, 'savoy', 'savoy'], [5, 'horn', 'horn'], [10, 'light', 'toggleLight']] as const) for (const late of [false, true]) {
      const r = rig(), pad = newPad(), never = (t: CabInput) => expect(t[k], k).toBe(false); r.pads.push(pad); r.run(0.5); r.pause(0.5, dt); press(pad, i); if (!late) { expect([...r.frame(dt).pressed]).toEqual([action]); r.pause(0.05, dt); } // the menu still hears it
      r.run(0.3, HZ, never); press(pad, i, 0); r.run(0.05, HZ, never); press(pad, i); r.frame(); expect(r.input.read()[k], `${k} the next time`).toBe(true);
    }
  });
  it('does the same behind a menu while the game runs on, but a foot already on a trigger is there to drive', () => {
    const r = rig(), pad = newPad(), never = (t: CabInput) => expect(t).toMatchObject({ handbrake: false, savoy: false }); r.pads.push(pad); r.run(0.5); r.input.touchControls = false; press(pad, 0); r.run(0.1, HZ, never); r.input.touchControls = true; press(pad, 2); r.run(0.3, HZ, never); // the second one between two frames, as the menu closed
    press(pad, 0, 0); press(pad, 2, 0); r.run(0.05); press(pad, 0); expect(r.run(0.05).handbrake).toBe(true); press(pad, 0, 0);
    r.pause(0.5); press(pad, 7, 0.8); r.pause(0.1); r.frame(); expect(r.input.read().throttle).toBe(0.8); r.input.bindings.rebind('accelerate', 'Pad0'); press(pad, 7, 0); r.pause(0.5); press(pad, 0); r.pause(0.1); expect(r.run(0.2).throttle).toBe(0); // driving on A, the button that chose Resume
  });
  it('makes sense of pads the browser does not know', () => {
    const linux = newPad({ mapping: '', size: 11, axes: [0.5, 0, 0, 0.7, 0, 0, 0, 0] }); let s = standardise(linux); expect(s.buttons.every((v) => v === 0)).toBe(true); // untouched triggers read 0
    linux.axes = [0.5, 0, -1, 0.7, -0.2, 1, 1, -1]; press(linux, 7); press(linux, 9); s = standardise(linux); expect(s.sticks).toEqual([0.5, 0, 0.7, -0.2]); expect(s.buttons.map((v, i) => (v ? i : -1)).filter((i) => i >= 0)).toEqual([7, 9, 10, 12, 15]);
    const old = newPad({ mapping: '', size: 14, axes: [0, 0, 0.3, -1, -1, 0.4, 0, 0, 0, 9 / 7] }); press(old, 1); press(old, 7); s = standardise(old); expect(s.sticks).toEqual([0, 0, 0.3, 0.4]); expect([s.buttons[0], s.buttons[7], s.buttons[12], s.buttons[13]]).toEqual([1, 1, 0, 0]);
    for (const [at, ways] of [[-1, [12]], [-5 / 7, [12, 15]], [-3 / 7, [15]], [1 / 7, [13]], [5 / 7, [14]], [1, [12, 14]], [0, []]] as [number, number[]][]) { old.axes[9] = at; expect(standardise(old).buttons.map((v, i) => (v && i > 11 ? i : -1)).filter((i) => i >= 0)).toEqual(ways); }
    expect(standardise(newPad({ mapping: '', size: 2, axes: [] })).sticks).toEqual([0, 0, 0, 0]);
  });
  it('ignores things that only claim to be gamepads, and a browser that forbids them', () => {
    const r = rig(), odd = newPad({ index: 0, id: 'Mouse receiver', mapping: '', size: 3, axes: [1, 0, -1, 1] }), pad = newPad({ index: 1 }); r.pads.push(odd, pad); r.frame(); expect(r.input.read().steer).toBe(0); expect(r.frame().device).toBe('keyboard');
    pad.axes[0] = -1; r.frame(); expect(r.input.read().steer).toBe(-1); pad.axes[0] = 0; press(odd, 0); expect(r.frame().look).toEqual({ x: 0, y: 0, back: false }); expect(r.input.read().steer).toBe(0); // in use, but its stuck axes are still not sticks
    const q = rig(), late = newPad({ mapping: '', size: 12, axes: [-1, 0, 0, 0] }); q.pads.push(late); q.frame(); expect(q.input.read().steer).toBe(0); late.axes[0] = 0.1; q.frame(); late.axes[0] = -1; q.frame(); expect(q.input.read().steer).toBe(-1); // woken with the stick held over
    expect(rig({ getGamepads: () => { throw new Error('blocked'); } }).run(0.1).throttle).toBe(0);
  });
});

describe('two thumbs', () => {
  it('steers from wherever the left thumb lands and drives with the right', () => {
    const r = rig(); r.finger(1, 150, 250); r.finger(2, 780, 330, 'accelerate'); expect(r.run(0.5)).toMatchObject({ steer: 0, throttle: 1 });
    r.slide(1, 150 + TRAVEL, 250); r.frame(); expect(r.input.read().steer).toBe(1); r.slide(1, 150 + TRAVEL / 2, 260); r.frame(); expect(r.input.read().steer).toBeGreaterThan(0.25); expect(r.input.read().steer).toBeLessThan(0.45);
    r.slide(1, 153, 250); r.frame(); expect(r.input.read().steer).toBe(0); r.slide(1, 40, 250); r.frame(); expect(r.input.read().steer).toBe(-1); r.slide(1, 40 + TRAVEL, 250); r.frame(); expect(r.input.read().steer).toBe(0); // turning back answers at once
    r.lift(1); r.frame(); expect(r.input.read()).toMatchObject({ steer: 0, throttle: 1 }); r.lift(2); expect(r.run(0.1).throttle).toBe(0);
  });
  it('lets the right thumb roll from one pedal to the other', () => {
    const r = rig(); r.cab.speed = 12; r.lay('two-handed');
    r.finger(2, 780, 330, 'accelerate'); expect(r.run(0.4).throttle).toBe(1); r.slide(2, 747, 330); expect(r.run(0.1).throttle).toBe(1); r.slide(2, 700, 330); expect(r.run(0.9)).toMatchObject({ throttle: 0, brake: 1 }); r.slide(2, 780, 320); expect(r.run(0.4)).toMatchObject({ throttle: 1, brake: 0 });
  });
  it('gives every finger its own job, and drops the job when it is cancelled', () => {
    const r = rig(); r.finger(1, 150, 250); r.slide(1, 230, 250); r.finger(2, 300, 200); r.slide(2, 100, 200); r.frame(); expect(r.input.read().steer).toBe(1);
    r.lift(2); r.frame(); expect(r.input.read().steer).toBe(1); r.finger(3, 700, 150, 'savoy'); r.finger(4, 640, 150, 'horn'); expect(r.run(0.1)).toMatchObject({ steer: 1, savoy: true, horn: true }); r.lift(3, 'pointercancel'); expect(r.run(0.1)).toMatchObject({ savoy: false, horn: true });
    r.lift(1, 'pointercancel'); r.lift(4, 'pointercancel'); expect(r.run(0.1)).toMatchObject({ steer: 0, horn: false, throttle: 0 });
    r.finger(5, 100, 200); r.slide(5, 200, 200); r.finger(6, 100, 200, null, { isPrimary: true }); r.frame(); expect(r.input.read().steer).toBe(0); // a lift that the browser never reported
  });
  it('takes a thumb that just misses a control for that control, and gives a pedal the benefit of the doubt', () => {
    // On this phone Go is at x 705 to 781, y 245 to 353, and Brake at x 617 to 693, y 265 to 353.
    const land = (x: number, y: number): [Rig, string] => { const r = rig(); r.lay('two-handed', 47, 21); r.finger(1, x, y); const f = r.frame(); r.slide(1, x + 30, y); return [r, [...f.pressed].join() || (r.frame().look.x ? 'look' : r.input.read().steer ? 'steer' : 'nothing')]; };
    for (const [what, ...spots] of [['accelerate', [789, 300], [743, 361], [743, 237], [702, 300], [840, 386], [805, 225]], ['brake', [696, 300], [655, 380], [595, 340], [655, 257]], ['savoy', [785, 200], [743, 150]], ['handbrake', [661, 180]], ['horn', [537, 280], [590, 325]], ['look', [743, 130], [575, 345], [520, 120], [587, 211]], ['steer', [400, 300]]] as [string, ...[number, number][]][]) for (const [x, y] of spots) expect(land(x, y)[1], `${x}, ${y}`).toBe(what);
    const [r] = land(743, 361); r.cab.speed = 9; expect(r.run(0.5)).toMatchObject({ throttle: 1, brake: 0 }); r.slide(1, 655, 310); expect(r.run(0.9)).toMatchObject({ throttle: 0, brake: 1 }); r.lift(1); expect(r.run(0.1).brake).toBe(0); // and it rolls across like any other
    const q = rig(); q.finger(1, 743, 361); q.slide(1, 780, 361); expect(q.frame().look.x).toBeGreaterThan(0.1); // the first touch of all: the pedals are not on the screen yet
    const tall = rig(); Object.assign(tall.screen, { width: 390, height: 844 }); tall.input.settings.touch = 'two-handed'; tall.lay('two-handed'); tall.finger(1, 190, 780); expect(tall.frame().pressed.size).toBe(0); tall.slide(1, 190 - TRAVEL, 780); tall.frame(); expect(tall.input.read()).toMatchObject({ steer: -1, brake: 0 }); // the left half steers, 20 px from the brake or not
  });
  it('hands the steering to the other finger when the first one lifts, starting straight ahead', () => {
    const r = rig(); r.finger(1, 150, 250); r.slide(1, 250, 250); r.finger(2, 300, 200); r.slide(2, 280, 200); r.frame(); expect(r.input.read().steer).toBe(1); r.lift(1); r.frame(); expect(r.input.read().steer).toBe(0); r.slide(2, 280 - TRAVEL, 200); r.frame(); expect(r.input.read().steer).toBe(-1); r.lift(2); r.frame(); expect(r.input.read().steer).toBe(0);
  });
});

describe('one thumb', () => {
  const phone = (): Rig => { const r = rig(); r.screen.width = 390; r.screen.height = 844; return r; };
  it('drives gently at rest, harder up, brakes down, steers sideways', () => {
    const r = phone(); r.finger(1, 280, 560); r.frame(); expect(r.input.read()).toMatchObject({ throttle: 0.35, brake: 0, steer: 0 }); r.slide(1, 280, 560 - TRAVEL / 2); r.frame(); const half = r.input.read().throttle; expect(half).toBeGreaterThan(0.5); expect(half).toBeLessThan(0.8);
    r.slide(1, 280 + TRAVEL, 560 - TRAVEL); r.frame(); expect(r.input.read()).toMatchObject({ throttle: 1, steer: 1 }); r.cab.speed = 8; r.lift(1); r.finger(1, 80, 600); r.slide(1, 80, 600 + TRAVEL * 0.3); r.frame(); expect(r.input.read()).toMatchObject({ throttle: 0, brake: 0 });
    r.slide(1, 80 - TRAVEL, 600 + TRAVEL); r.frame(); expect(r.input.read()).toMatchObject({ throttle: 0, brake: 1, steer: -1 }); r.lift(1); r.frame(); expect(r.input.read()).toMatchObject({ throttle: 0, brake: 0, steer: 0 });
    r.cab.speed = 0; r.finger(1, 200, 700); r.slide(1, 200, 700 - 3 * TRAVEL); expect(r.run(0.1).throttle).toBe(1); r.slide(1, 200, 700 - 2 * TRAVEL); expect(r.run(0.1)).toMatchObject({ throttle: 0.35, brake: 0 }); r.slide(1, 200, 700 - TRAVEL); r.cab.speed = 8; expect(r.run(0.1).brake).toBe(1); // however far it went, it is one travel back
  });
  it('holds about 20 mph with a resting thumb and has no jump anywhere in its travel', () => {
    const r = phone(); let v = 0; r.finger(1, 200, 560); for (let i = 0; i < 60 * 60; i++) { r.cab.speed = v; r.frame(); v += (r.input.read().throttle * 5 - 0.3) * HZ; } expect(v * 2.237).toBeGreaterThan(17); expect(v * 2.237).toBeLessThan(22);
    let last = thumbPedals(-1, 0.35); for (let up = -1; up <= 1; up += 0.01) { const p = thumbPedals(up, 0.35); expect(Math.abs(p.go - last.go) + Math.abs(p.stop - last.stop)).toBeLessThan(0.12); expect(p.go * p.stop).toBe(0); last = p; }
  });
  it('steers from the buttons too, so the Savoy turn needs no second thumb', () => {
    const r = phone(); r.finger(1, 195, 790, 'savoy'); r.slide(1, 221, 790); r.frame(); expect(r.input.read()).toMatchObject({ savoy: true, steer: 1, throttle: 0.35 }); r.lift(1); r.frame(); expect(r.input.read()).toMatchObject({ savoy: false, steer: 0 });
    r.finger(1, 111, 790, 'handbrake'); r.slide(1, 111 - TRAVEL, 790); r.frame(); expect(r.input.read()).toMatchObject({ handbrake: true, steer: -1, throttle: 0 }); r.lift(1); r.finger(1, 279, 790, 'horn'); r.frame(); expect(r.input.read()).toMatchObject({ horn: true, throttle: 0 }); // no creeping at a red light
    r.lift(1); r.finger(1, 200, 560); r.slide(1, 200, 480); r.finger(2, 279, 790, 'horn'); r.slide(2, 200, 790); r.frame(); expect(r.input.read()).toMatchObject({ horn: true, throttle: 1, steer: 0 }); // a second finger only gets the horn
  });
  it('hands the driving to a thumb that is already down, from where it is, and follows it with the small buttons', () => {
    const r = phone(), edge = () => (r.button('pause').style.left ? 'left' : 'right'); r.finger(1, 290, 560); r.slide(1, 290, 560 - TRAVEL); r.finger(2, 90, 600); r.slide(2, 110, 580); expect(r.run(0.1)).toMatchObject({ throttle: 1, steer: 0 }); expect(edge()).toBe('right'); // still the first one's
    r.lift(1); expect(r.run(0.1)).toMatchObject({ throttle: 0.35, steer: 0 }); expect(edge()).toBe('left'); r.slide(2, 110 - TRAVEL, 580 - TRAVEL); expect(r.run(0.1)).toMatchObject({ throttle: 1, steer: -1 }); r.lift(2, 'pointercancel'); expect(r.run(0.1)).toMatchObject({ throttle: 0, steer: 0 });
    r.finger(1, 290, 560); r.finger(2, 195, 790, 'savoy'); r.lift(1); r.slide(2, 221, 790); expect(r.run(0.1)).toMatchObject({ savoy: true, steer: 1 }); r.lift(2); // a thumb on a button leans, as it always does
    r.finger(1, 290, 560); r.finger(2, 90, 560); r.finger(3, 195, 790, 'savoy'); r.lift(1); r.slide(2, 90, 560 - TRAVEL); expect(r.run(0.1)).toMatchObject({ savoy: true, throttle: 1 }); r.lift(2); r.lift(3); r.finger(1, 290, 560); r.finger(2, 200, 100); r.lift(1); expect(r.run(0.1).throttle).toBe(0); // the bare view before a button, and never the finger that looks
  });
  it('drives from anywhere on the bare view, right beside a button too', () => { const r = phone(); r.lay('one-handed'); r.finger(1, 195, 748); expect(r.frame().pressed.size).toBe(0); expect(r.input.read()).toMatchObject({ savoy: false, throttle: 0.35 }); });
  it('leaves the small buttons where they are when a button is tapped', () => {
    const r = phone(), tap = (x: number, on: Action | null = null) => { r.finger(1, x, on ? 790 : 560, on); r.frame(); r.lift(1); r.frame(); return r.button('pause').style.left ? 'left' : 'right'; };
    expect([tap(290), tap(111, 'handbrake'), tap(195), tap(90), tap(279, 'horn'), tap(195, 'savoy'), tap(300)]).toEqual(['right', 'right', 'right', 'left', 'left', 'left', 'right']);
  });
  it('looks round with a drag above the thumb, and is chosen by the shape of the screen or the player', () => {
    const r = phone(); r.finger(1, 200, 100); r.slide(1, 310, 100); expect(r.frame().look.x).toBeCloseTo(0.5, 2); expect(r.input.read()).toMatchObject({ throttle: 0, steer: 0 }); r.finger(2, 200, 150); r.slide(2, 90, 150); expect(r.frame().look.x).toBeCloseTo(0.5, 2); r.lift(1); expect(r.frame().look.x).toBe(0); r.lift(2); // one finger looks at a time
    r.screen.width = 844; r.screen.height = 390; r.finger(1, 200, 250); r.frame(); expect(r.input.read().throttle).toBe(0); r.lift(1); r.input.settings.touch = 'one-handed'; r.frame(); r.finger(1, 200, 250); r.frame(); expect(r.input.read().throttle).toBeCloseTo(0.35, 6);
    r.lift(1); r.input.settings.touch = 'auto'; r.screen.width = 820; r.screen.height = 1180; r.frame(); r.finger(1, 200, 900); r.frame(); expect(r.input.read().throttle).toBe(0); // an upright tablet is still held in two hands
  });
});

describe('touch controls on the page', () => {
  const screens = [[568, 300, 0, 0], [640, 300, 0, 0], [844, 390, 47, 21], [932, 430, 59, 21], [320, 568, 0, 0], [360, 640, 0, 0], [390, 844, 0, 34], [430, 932, 0, 34], [820, 1180, 0, 20]];
  it('fit every phone: 48 px or more, on the screen, clear of each other and in reach of the thumb', () => {
    for (const [w, h, sides, foot] of screens) for (const layout of ['two-handed', 'one-handed'] as const) for (const side of ['left', 'right'] as const) {
      const all = spots(layout, h > w, side).map((s) => box(s, w, h, sides, foot)), where = `${w}x${h} ${layout} ${side}`, at = (a: Action) => { const b = all.find((q) => q.a === a)!; return [(b.x + b.r) / 2, (b.y + b.b) / 2]; };
      for (const b of all) { expect(Math.min(b.r - b.x, b.b - b.y), where).toBeGreaterThanOrEqual(48); expect(b.x, where).toBeGreaterThanOrEqual(sides + 4); expect(b.r, where).toBeLessThanOrEqual(w - sides - 4); expect(b.y, where).toBeGreaterThanOrEqual(8); expect(b.b, where).toBeLessThanOrEqual(h - foot - 8); }
      for (const p of all) for (const q of all) if (p !== q) expect(p.r + 4 <= q.x || q.r + 4 <= p.x || p.b + 4 <= q.y || q.b + 4 <= p.y, `${where}: ${p.a} and ${q.a}`).toBe(true);
      if (layout === 'one-handed' && h > w && w < 600) for (const a of ['light', 'camera', 'map', 'pause'] as const) { const [x, y] = at(a); expect(Math.hypot(x - (side === 'left' ? 110 : w - 110), y - (h - foot - 280)), `${where}: ${a}`).toBeLessThan(330); } // 5 cm from a resting thumb, not at the top of the phone
      const [tx, ty] = at(layout === 'two-handed' ? 'accelerate' : 'savoy'); for (const a of ['savoy', 'handbrake', 'horn'] as const) { const [x, y] = at(a); expect(Math.hypot(x - tx, y - ty), `${where}: ${a}`).toBeLessThan(200); }
    }
  });
  it('are labelled buttons, see-through, inside the safe area, and hidden until somebody touches the screen', () => {
    const r = rig(); r.down('KeyW'); r.frame(); expect(r.layer().style.display).toBe('none'); r.finger(1, 100, 200); r.frame(); expect(r.layer().style.display).toBe('block');
    const phone = rig({ device: 'touch' }); expect(phone.frame().device).toBe('touch'); expect(phone.layer().style.display).toBe('none'); // it could be a tablet with a keyboard
    const page = new FakeElement('body'), ui = new FakeElement('div'); page.append(ui); new TouchView(page as unknown as HTMLElement, ui as unknown as Node); expect(page.children.indexOf(ui)).toBe(1); // menus cover them
    const css = r.layer().children.find((c) => c.tagName === 'style')!.textContent; expect(css).toMatch(/button\{[^}]*opacity:\.75/); expect(css).toMatch(/\.bl-touch\{[^}]*pointer-events:none/); expect(css).toMatch(/button\{[^}]*pointer-events:auto;touch-action:none/);
    for (const a of ['accelerate', 'brake', 'savoy', 'handbrake', 'horn', 'light', 'camera', 'map', 'pause'] as const) { const b = r.button(a); expect(b.tagName).toBe('button'); expect(parseFloat(b.style.width)).toBeGreaterThanOrEqual(48); expect(`${b.style.right}${b.style.left}`).toContain('env(safe-area-inset-'); expect(`${b.style.top}${b.style.bottom}`).toContain('env(safe-area-inset-'); expect(b.style.display).toBe(''); }
    expect(r.button('boost').style.display).toBe('none'); (r.cab as { boost: number }).boost = 1; r.frame(); expect(r.button('boost').style.display).toBe(''); // only once it is fitted
    expect(r.button('brake').style.display).toBe(''); Object.assign(r.screen, { width: 390, height: 844 }); r.win.fire('resize'); r.frame(); expect(r.button('brake').style.display).toBe('none'); expect(r.button('pause').style.top).toContain('50%'); // turned upright
    r.finger(2, 700, 200, 'horn'); r.frame(); expect(r.button('horn').className).toContain('on'); r.down('KeyD'); r.frame(); expect(r.layer().style.display).toBe('none');
  });
  it('show where the thumb is, press like any other button, and go when the input goes', () => {
    const r = rig(); r.finger(1, 100, 200); r.slide(1, 130, 200); r.frame(); const pad = r.layer().children.find((c) => c.className === 'pad')!; expect(pad.style).toMatchObject({ left: '100px', top: '200px' }); expect(pad.children[0].style.transform).toBe('translate(30px,0px)');
    r.finger(2, 800, 30, 'pause'); r.lift(2); const f = r.frame(); expect([...f.pressed]).toEqual(['pause']); expect(f.device).toBe('touch'); expect(r.win.listeners).toBeGreaterThan(5); r.input.dispose(); expect(r.win.listeners).toBe(0); expect(r.root.children.length).toBe(0); expect(r.input.read()).toMatchObject({ steer: 0 });
  });
  it('step aside for a menu', () => {
    const r = rig(); r.finger(1, 100, 200); r.slide(1, 180, 200); r.frame(); expect(r.input.read().steer).toBe(1); r.input.touchControls = false; r.frame(); expect(r.input.read().steer).toBe(0); expect(r.layer().style.display).toBe('none');
    r.finger(1, 100, 200); r.slide(1, 180, 200); expect(r.frame().device).toBe('touch'); expect(r.input.read().steer).toBe(0); r.input.touchControls = true; r.finger(1, 100, 200); r.slide(1, 180, 200); r.frame(); expect(r.input.read().steer).toBe(1); expect(r.layer().style.display).toBe('block');
  });
  it('step aside even if a key was pressed since, and leave the mouse its view', () => {
    const r = rig(); r.finger(1, 100, 200); r.slide(1, 180, 200); r.down('KeyH'); expect(r.run(0.1).steer).toBe(1); r.input.touchControls = false; expect(r.run(0.1).steer).toBe(0); r.input.touchControls = true; expect(r.run(0.1).steer).toBe(0);
    r.input.touchControls = false; r.win.fire('pointerdown', { pointerId: 7, pointerType: 'mouse', target: r.view, button: 0, clientX: 500, clientY: 300 }); r.frame(); r.slide(7, 610, 300, { pointerType: 'mouse' }); expect(r.frame().look.x).toBeCloseTo(0.5, 2);
  });
  it('take the long press for driving, not for a menu, and leave taps on real menus alone', () => {
    const r = rig(); r.finger(1, 100, 200, null, { target: {} }); r.slide(1, 180, 200); r.frame(); expect(r.input.read().steer).toBe(0); r.finger(1, 700, 300, 'accelerate'); expect(r.win.fire('contextmenu', { target: r.button('accelerate') }).defaultPrevented).toBe(true); expect(r.run(0.5).throttle).toBe(1);
  });
});

describe('mouse', () => {
  it('takes a thumb for the wheel when it comes down on an answer and slides, or stays', () => {
    const r = rig(), on = (hold?: string) => ({ target: { closest: () => ({ dataset: hold === undefined ? {} : { hold } }) } });
    r.finger(1, 190, 300, null, on()); expect(r.run(0.1).steer).toBe(0); r.slide(1, 196, 302); expect(r.run(0.1).steer).toBe(0); r.slide(1, 190 + TRAVEL, 300); expect(r.run(0.1).steer).toBe(1); r.lift(1); expect(r.run(0.1).steer).toBe(0);
    // Over on the pedals' side it is only a slip.
    r.finger(2, 640, 300, null, on()); r.slide(2, 640 + TRAVEL, 300); expect(r.run(0.1).steer).toBe(0); r.lift(2);
    r.finger(3, 190, 300, null, on()); r.lift(3); r.slide(3, 300, 300); expect(r.run(0.1).steer).toBe(0);
  });
  it('looks round while the view is dragged, and leaves the way back to the camera', () => {
    const r = rig(), mouse = { pointerId: 1, pointerType: 'mouse', target: r.view, button: 0 }; r.win.fire('pointerdown', { ...mouse, clientX: 500, clientY: 300 }); r.slide(1, 610, 245, { pointerType: 'mouse' }); const { look, device } = r.frame(); expect(look.x).toBeCloseTo(0.5, 2); expect(look.y).toBeCloseTo(0.25, 2); expect(device).toBe('keyboard'); expect(r.input.read().steer).toBe(0); r.input.settings.invertLook = true; expect(r.frame().look.y).toBeCloseTo(-0.25, 2);
    r.slide(1, 700, 245, { pointerType: 'mouse', buttons: 0 }); expect(r.frame().look).toEqual({ x: 0, y: 0, back: false }); // the button came up outside the window. Nothing left over, or a parked view would follow it part of the way
    for (const more of [{ target: {} }, { button: 2 }]) { r.win.fire('pointerdown', { ...mouse, clientX: 0, clientY: 0, ...more }); r.slide(1, 200, 0, { pointerType: 'mouse' }); expect(r.frame().look.x).toBe(0); }
  });
});

describe('together', () => {
  it('takes the larger pedal, and adds and clamps the steering', () => {
    const r = rig(), pad = newPad(); r.pads.push(pad); press(pad, 7, 0.6); pad.axes[0] = 0.53; r.frame(); expect(r.input.read().throttle).toBe(0.6); r.down('KeyW'); expect(r.run(0.5).throttle).toBe(1); r.up('KeyW'); expect(r.run(0.5).throttle).toBe(0.6);
    const own = r.input.read().steer; r.down('KeyA'); expect(r.run(0.5).steer).toBeCloseTo(own - 1, 6); r.up('KeyA'); r.down('KeyD'); expect(r.run(0.5).steer).toBe(1);
    const q = rig(), two = newPad(); q.screen.width = 390; q.screen.height = 844; q.pads.push(two); q.finger(1, 280, 560); press(two, 7, 0.5); expect(q.run(0.1).throttle).toBe(0.5); press(two, 7, 0.25); expect(q.run(0.1).throttle).toBe(0.35); // the thumb at rest is worth 0.35
    q.cab.speed = 9; press(two, 7, 0); q.slide(1, 280, 560 + TRAVEL * 0.675); press(two, 6, 0.4); expect(q.run(0.1).brake).toBeCloseTo(0.55, 6); press(two, 6, 0.8); expect(q.run(0.1).brake).toBe(0.8);
  });
  it('names the device used last, and does not let a drifting stick talk over the keys', () => {
    const r = rig({ device: 'touch' }), pad = newPad(); expect(r.frame().device).toBe('touch'); r.pads.push(pad); pad.axes[0] = 0.5; expect(r.frame().device).toBe('gamepad'); r.down('KeyW'); expect(r.frame().device).toBe('keyboard'); expect(r.frame().device).toBe('keyboard'); press(pad, 0); expect(r.frame().device).toBe('gamepad'); r.finger(1, 1, 1); press(pad, 0, 0); expect(r.frame().device).toBe('touch');
  });
});

describe('remapping', () => {
  it('lists, adds and replaces keys, and says who lost one', () => {
    const b = new Bindings(); expect(b.list('accelerate')).toEqual(['KeyW', 'ArrowUp', 'Pad7']); expect(b.rebind('accelerate', 'KeyI', 'KeyW')).toBe(null); expect(b.list('accelerate')).toEqual(['KeyI', 'ArrowUp', 'Pad7']); expect(b.find('KeyW')).toBe(null);
    expect(b.rebind('horn', 'Space')).toBe('handbrake'); expect(b.list('horn')).toEqual(['KeyH', 'Pad5', 'Space']); expect(b.list('handbrake')).toEqual(['Pad0']); expect(b.rebind('horn', 'Space')).toBe(null); expect(b.list('horn').length).toBe(3);
    expect(b.rebind('horn', 'ControlLeft')).toBe(null); expect(b.find('ControlLeft')).toBe(null); expect(b.unbind('KeyH')).toBe('horn'); expect(b.find('KeyH')).toBe(null);
    b.reset('handbrake'); expect(b.list('handbrake')).toEqual(['Space', 'Pad0']); expect(b.list('horn')).toEqual(['Pad5']); b.reset(); for (const a of ACTIONS) expect(b.list(a)).toEqual(DEFAULT_BINDINGS[a]); expect(b.toJSON()).toEqual({});
  });
  it('drives with the new key straight away', () => { const r = rig(); expect(r.input.bindings.rebind('accelerate', 'KeyH', 'KeyW')).toBe('horn'); r.down('KeyH'); expect(r.run(0.5)).toMatchObject({ throttle: 1, horn: false }); r.down('KeyW'); expect(r.frame().pressed.size).toBe(0); });
  it('catches the next key, which then does nothing else', async () => {
    const r = rig(); let got = r.input.bindings.capture(); r.down('ControlLeft', { ctrlKey: true }); r.down('CapsLock'); expect(r.down('Space').defaultPrevented).toBe(true); expect(r.frame().pressed.size).toBe(0); expect(await got).toBe('Space'); expect(r.run(0.2).handbrake).toBe(false); r.up('Space');
    got = r.input.bindings.capture(); r.down('Escape'); expect(await got).toBe(null); expect(r.frame().pressed.size).toBe(0); const first = r.input.bindings.capture(); got = r.input.bindings.capture(); expect(await first).toBe(null); r.down('F5'); expect(await got).toBe('F5');
  });
  it('catches a gamepad button, but not the one still held from choosing the menu line', async () => {
    const r = rig(), pad = newPad(); r.pads.push(pad); press(pad, 0); expect(r.run(0.1).handbrake).toBe(true); const got = r.input.bindings.capture(); r.frame(); press(pad, 0, 0); r.frame(); press(pad, 5); expect(r.frame().pressed.size).toBe(0); expect(await got).toBe('Pad5');
    r.input.bindings.rebind('handbrake', 'Pad5'); expect(r.run(0.1).handbrake).toBe(false); press(pad, 5, 0); r.frame(); press(pad, 5); expect(r.run(0.1)).toMatchObject({ handbrake: true, horn: false });
  });
  it('steers with buttons and drives with an analogue trigger wherever they are put', () => { const r = rig(), pad = newPad(); r.pads.push(pad); r.input.bindings.rebind('left', 'Pad14'); r.input.bindings.rebind('accelerate', 'Pad6'); press(pad, 14); press(pad, 6, 0.3); r.frame(); const i = r.input.read(); expect(i.steer).toBeCloseTo(-0.0625, 3); expect(i.throttle).toBe(0.3); expect(r.run(0.5).steer).toBe(-1); });
  it('has labels people can read, on their own keyboard and gamepad', async () => {
    const b = new Bindings(), say = (codes: string) => codes.split(' ').map((c) => b.label(c));
    expect(say('KeyW Digit1 ArrowLeft Space ShiftLeft Comma Period Escape Numpad7 PageUp F5 BracketLeft Enter')).toEqual(['W', '1', 'Left arrow', 'Space', 'Left Shift', 'Comma', 'Full stop', 'Esc', 'Numpad 7', 'Page up', 'F5', 'Left bracket', 'Enter']); expect(say('Pad0 Pad7 Pad12 Pad30')).toEqual(['A button', 'Right trigger', 'D-pad up', 'Button 31']);
    b.brand = 'playstation'; expect(say('Pad0 Pad7')).toEqual(['Cross', 'R2']); expect([b.prompt('horn', 'keyboard'), b.prompt('horn', 'gamepad'), b.prompt('horn', 'touch'), b.prompt('indicateLeft', 'gamepad')]).toEqual(['H', 'R1', '', '']);
    const r = rig({ keyboardLayout: async () => [['KeyW', 'z'], ['KeyM', ','], ['KeyA', 'ф']] as const }); await Promise.resolve(); await Promise.resolve(); expect(['KeyW', 'KeyM', 'KeyA'].map((c) => r.input.bindings.label(c))).toEqual(['Z', 'Comma', 'A']); r.down('KeyA', { key: 'q' }); expect(r.input.bindings.label('KeyA')).toBe('Q'); r.down('Comma', { key: '<', shiftKey: true }); expect(r.input.bindings.label('Comma')).toBe('Comma');
  });
  it('remembers keys and settings', () => {
    const only = memory(); rig({ storage: only }).input.bindings.rebind('horn', 'KeyJ', 'KeyH'); expect(JSON.parse(only.text!).keys).toEqual({ horn: ['KeyJ', 'Pad5'] }); // at once, without waiting for a frame
    const store = memory(), a = rig({ storage: store }); a.input.bindings.rebind('horn', 'Space'); a.input.settings.touch = 'one-handed'; a.input.settings.deadzone = 7; a.frame(); expect(a.input.settings.deadzone).toBe(0.4);
    expect(JSON.parse(store.text!)).toEqual({ version: 1, keys: { horn: ['KeyH', 'Pad5', 'Space'], handbrake: ['Pad0'] }, settings: { ...DEFAULT_SETTINGS, touch: 'one-handed', deadzone: 0.4 } });
    const b = rig({ storage: store }); expect(b.input.bindings.list('horn')).toEqual(['KeyH', 'Pad5', 'Space']); expect(b.input.bindings.list('handbrake')).toEqual(['Pad0']); expect(b.input.settings).toEqual({ ...DEFAULT_SETTINGS, touch: 'one-handed', deadzone: 0.4 });
  });
  it('survives missing, old, newer and damaged data', () => {
    const bad = [null, '', 'not json', '42', '[]', 'null', '{}', '{"version":1}', '{"version":1,"keys":null,"settings":7}', '{"version":99,"keys":{"horn":["KeyZ"]}}', '{"version":1,"keys":{"horn":"KeyZ","brake":[1,null,{}],"nonsense":["KeyQ"],"__proto__":["KeyX"]},"settings":{"touch":"nose","deadzone":"wide","keySteering":null,"rumble":true}}'];
    for (const text of bad) { const r = rig({ storage: memory(text) }); for (const a of ACTIONS) expect(r.input.bindings.list(a), String(text)).toEqual(DEFAULT_BINDINGS[a]); expect(r.input.settings).toEqual(DEFAULT_SETTINGS); r.down('KeyW'); expect(r.run(0.5).throttle).toBe(1); }
    const old = new Bindings({ horn: ['KeyB', 'KeyB', 'MetaLeft'], light: ['KeyB'], map: [] }); expect([old.list('horn'), old.list('light'), old.list('map'), old.list('boost')]).toEqual([['KeyB'], [], [], ['Pad1']]); // saved before boost had a key: the player keeps theirs
  });
  it('works with storage that throws, or none', () => {
    const angry = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('full'); } };
    for (const storage of [angry, null]) { const r = rig({ storage }); expect(r.input.bindings.rebind('horn', 'KeyJ')).toBe(null); r.input.settings.rumble = 0.5; r.frame(); r.down('KeyJ'); expect(r.run(0.1).horn).toBe(true); }
  });
});

describe('in the real cab', () => {
  it.each([30, 60, 144])('goes, stops, backs up and goes again on two keys at %i Hz, with one change of gear each way', (hz) => {
    const r = rig(), world = createSimWorld({ map: airfield(), cab: { x: 0, z: 0, heading: 0 } }), stepper = createStepper(world), gears: string[] = []; let top = 0, low = 0;
    const drive = (seconds: number, code: string) => { r.down(code); for (let i = 0; i < seconds * hz; i++) { r.input.poll(1 / hz, stepper.cab); stepper.advance(1 / hz, () => { const told = r.input.read(); expect(told.throttle * told.brake).toBe(0); return told; }); if (gears.at(-1) !== world.cab.gear) gears.push(world.cab.gear); top = Math.max(top, world.cab.speed); low = Math.min(low, world.cab.speed); } r.up(code); };
    drive(3, 'KeyW'); expect(top).toBeGreaterThan(9); drive(5, 'KeyS'); expect(low).toBeLessThan(-3); drive(5, 'KeyW'); expect(world.cab.speed).toBeGreaterThan(9); expect(gears).toEqual(['D', 'R', 'D']);
  });
});

describe('without a browser', () => {
  it('starts with nothing given, and drives nowhere', () => { const input = createInput(), f = input.poll(HZ); expect(f.pressed.size).toBe(0); expect(f.device).toBe('keyboard'); expect(input.read()).toEqual(NO_INPUT); input.rumble(1, 1); input.dispose(); });
});

describe('rumble', () => {
  it('shakes the device in use, and a kerb does not cut a crash short', () => {
    const r = rig(), played: number[] = [], pad = newPad({ vibrationActuator: { playEffect: (_: string, p: { strongMagnitude: number }) => { played.push(p.strongMagnitude); return Promise.reject(new Error('busy')); } } }); r.pads.push(pad);
    r.input.rumble(1, 0.5); expect(played).toEqual([]); press(pad, 7); r.frame(); r.frame(); r.input.rumble(0.8, 0.5); r.input.rumble(0.2, 0.1); expect(played).toEqual([0.8]); r.run(0.6); r.input.rumble(0.2, 0.1); expect(played).toEqual([0.8, 0.2]); r.input.rumble(NaN, 1); r.input.rumble(1, 0); expect(played.length).toBe(2);
    r.run(0.5); r.finger(1, 5, 5); r.frame(); r.input.rumble(0.5, 0.2); expect(r.buzzes).toEqual([100]); r.run(1); r.input.settings.rumble = 0; r.input.rumble(1, 1); expect(r.buzzes.length).toBe(1);
  });
});

describe('equipment at the arch', () => {
  const fit = (r: Rig) => Object.assign(r.cab, { kit: { fittings: { mirror: true, lights: true, brassHorn: true, jump: true } } });
  it('reads all four switches by key, finger and a single gamepad button, without the short press too', () => {
    for (const [action, field, button, normal] of [
      ['mirror', 'toggleMirror', 3, 'camera'], ['lights', 'toggleHeadlights', 10, 'light'],
      ['brassHorn', 'brassHorn', 5, 'horn'], ['jump', 'jump', 1, 'boost'],
    ] as const) {
      const r = rig(), p = newPad(); fit(r); r.pads.push(p);
      const key = DEFAULT_BINDINGS[action][0];
      r.down(key); r.up(key); r.frame(); expect(r.input.read()[field]).toBe(true); r.run(0.2);
      r.input.bindings.rebind(action, 'KeyZ', key); r.down('KeyZ'); r.frame(); expect(r.input.read()[field]).toBe(true); r.up('KeyZ'); r.run(0.1);
      r.lay('two-handed'); expect(r.button(action).style.display).toBe('');
      r.finger(1, 0, 0, action); r.lift(1); r.frame(); expect(r.input.read()[field]).toBe(true); r.run(0.1);
      press(p, button); let fired = 0;
      for (let n = 0; n < 28; n++) { const f = r.frame(); expect(f.pressed.has(normal)).toBe(false); fired += Number(f.pressed.has(action)); const i = r.input.read(); expect(i.horn || i.toggleLight || i.boost).toBe(false); }
      expect(fired).toBe(1); expect(r.input.read()[field]).toBe(true); press(p, button, 0); r.run(0.1);
      press(p, button); r.run(0.1); press(p, button, 0); expect(r.frame().pressed.has(normal)).toBe(true);
    }
  });
  it('explains gamepad holds on the current button, including after a remap', () => {
    const b = new Bindings();
    expect(b.prompt('jump', 'gamepad')).toBe('Hold B button');
    b.rebind('boost', 'Pad11', 'Pad1');
    expect(b.prompt('jump', 'gamepad')).toBe('Hold Right stick click');
    b.unbind('KeyT'); expect(b.prompt('jump', 'keyboard')).toBe('');
    b.rebind('jump', 'Pad3'); expect(b.prompt('jump', 'gamepad')).toBe('Y button');
    expect(b.prompt('mirror', 'gamepad')).toBe('');
  });
  it('holds walking controls on their own and cancels cruise on braking or losing focus', () => {
    const r = rig(); r.down('KeyG'); r.up('KeyG'); expect(r.run(0.2).throttle).toBeGreaterThan(0);
    r.down('KeyA'); expect(r.run(0.2)).toMatchObject({ cruise: true }); r.up('KeyA');
    r.cab.speed = 8; r.down('KeyS'); expect(r.run(0.1).throttle).toBe(0); r.up('KeyS'); r.run(0.5);
    r.down('KeyG'); r.frame(); r.win.fire('blur'); expect(r.run(0.1).throttle).toBe(0);
  });
});
