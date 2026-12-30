import { describe, expect, it } from 'vitest';
import { controlsFrom } from '../../src/app/hands';
import { createInput } from '../../src/ui/input';
import type { PadLike } from '../../src/ui/input/gamepad';
import { Fingers, TRAVEL } from '../../src/ui/input/touch';
import { PadMoves, inHand, type Move } from '../../src/ui/nav';
import { SECTIONS } from '../../src/ui/screens/Settings';
import { ACTION_NAMES, DEFAULTS, calm, meetPad, mendSettings, padName, rebind, refused, unbind, type Action } from '../../src/ui/settings';

describe('what was saved', () => {
  it('never lets a word or a number through that the game does not know', () => {
    const s = mendSettings({ textSize: 'enormous', quality: 'potato', view: 3, answerTime: 'never', thumbs: 'three', scale: 40, master: 9, engine: -2, voices: Infinity, backing: null, keys: { horn: ['AltLeft', 'KeyG', 'KeyV', 'KeyZ'], __proto__: ['KeyX'] }, pads: { horn: ['b3', 'KeyH', 7] } });
    expect(s).toMatchObject({ textSize: 'm', quality: 'auto', view: 'chase', answerTime: 'normal', thumbs: 'two', scale: 1.4, master: 1, engine: 0, voices: 1, backing: DEFAULTS.backing });
    expect(s.keys.horn).toEqual(['KeyG', 'KeyV']); expect(s.pads.horn).toEqual(['b3']); expect(s.keys.boost).toEqual(DEFAULTS.keys.boost);
  });
  it('does not let a new control take a key the player has given away', () => {
    const { heat: _, ...keys } = { ...DEFAULTS.keys, horn: ['KeyJ'] }, { later: __, ...pads } = DEFAULTS.pads, s = mendSettings({ keys, pads }); expect(s.keys.horn).toEqual(['KeyJ']); expect(s.keys.heat).toEqual([]); expect(s.pads.later).toEqual(['b12']); expect(mendSettings({ keys: DEFAULTS.keys, pads: DEFAULTS.pads })).toEqual(DEFAULTS);
  });
  it('takes everything back that the form can write', () => {
    for (const { rows } of SECTIONS) for (const r of rows) for (const v of r.kind === 'pick' ? r.options.map(([x]) => x) : r.kind === 'yes' ? [true, false] : [0, 0.35, 1]) expect(mendSettings({ [r.key]: v })[r.key], `${r.key} ${String(v)}`).toBe(v);
  });
  it('is the whole of the defaults when there is nothing, or rubbish', () => { for (const raw of [null, undefined, 7, 'x', [], {}]) expect(mendSettings(raw)).toEqual(DEFAULTS); });
  it('remembers shake and flashes while motion is reduced', () => {
    const s = mendSettings({ reducedMotion: true, shake: 0.8, flashes: true });
    expect(calm(s)).toEqual({ shake: 0, flashes: false }); expect(calm({ ...s, reducedMotion: false })).toEqual({ shake: 0.8, flashes: true });
  });
});

describe('changing the keys', () => {
  it('takes a key from whatever had it, and says so', () => {
    const { all, from, lost } = rebind(DEFAULTS.keys, 'horn', 'KeyF', 0, false);
    expect(all.horn).toEqual(['KeyF']); expect(all.boost).toEqual([]); expect(from).toEqual(['boost']); expect(lost).toEqual(['boost']); expect(DEFAULTS.keys.boost).toEqual(['KeyF']);
    expect(rebind(DEFAULTS.keys, 'horn', 'ArrowUp', 1, false)).toMatchObject({ from: ['throttle'], lost: [], all: { horn: ['KeyH', 'ArrowUp'], throttle: ['KeyW'] } });
  });
  it('does not put the same key in both boxes', () => { expect(rebind(DEFAULTS.keys, 'throttle', 'ArrowUp', 0, false).all.throttle).toEqual(['ArrowUp']); expect(rebind(DEFAULTS.keys, 'throttle', 'KeyW', 0, false).all.throttle).toEqual(['KeyW', 'ArrowUp']); });
  it('lets the D-pad keep its two jobs', () => { const r = rebind(DEFAULTS.pads, 'answer1', 'b13', 0, true); expect(r.all.out).toEqual(['b13']); expect(r.all.answer3).toEqual([]); expect(r.from).toEqual(['answer3']); });
  it('can leave a box empty', () => { expect(unbind(DEFAULTS.keys, 'throttle', 0).throttle).toEqual(['ArrowUp']); expect(unbind(DEFAULTS.keys, 'horn', 0).horn).toEqual([]); });
  it('says why some keys are no use', () => { for (const k of ['AltLeft', 'ControlRight', 'MetaLeft', 'CapsLock', 'PrintScreen', '']) expect(refused(k), k).toMatch(/Press another/); for (const k of ['KeyA', 'Space', 'F2', 'Numpad4', 'ShiftLeft']) expect(refused(k), k).toBe(null); });
  it('gives the hands every key the form accepts', () => {
    const { all } = rebind(DEFAULTS.keys, 'horn', 'IntlBackslash', 0, false), win = new EventTarget();
    const store = { getItem: () => JSON.stringify(controlsFrom({ ...DEFAULTS, keys: all })), setItem: () => undefined }, input = createInput({ target: win, view: null, touchRoot: null, storage: store, size: () => ({ width: 800, height: 600 }), getGamepads: () => [] });
    expect(input.bindings.list('horn')).toContain('IntlBackslash'); input.dispose();
  });
});

describe('gamepads', () => {
  const pad = (o: Partial<PadLike> & { down?: number[] }): PadLike => ({ index: 0, id: 'Xbox', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], ...o, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: !!o.down?.includes(i), value: o.down?.includes(i) ? 1 : 0 })) });
  it('are called what is printed on them', () => {
    meetPad('DualSense Wireless Controller (Vendor: 054c)'); expect(padName('b0')).toBe('Cross'); expect(padName('PadCameraHold')).toBe('Hold Triangle');
    meetPad('Pro Controller (Vendor: 057e)'); expect(padName('b0')).toBe('B'); expect(padName('b1')).toBe('A'); meetPad('Xbox Wireless Controller'); expect([padName('b0'), padName('b7'), padName('a0-'), padName('b12')]).toEqual(['A', 'RT', 'Left stick ←', 'D-pad ↑']);
  });
  it('work a menu even if something that is not a pad comes first', () => {
    let list: (PadLike | null)[] = []; const moves = new PadMoves(() => list), seen: Move[] = [], buttons: [number, boolean][] = [], poll = (dt = 0.016): boolean => moves.poll(dt, (m) => seen.push(m), (b, d) => buttons.push([b, d]));
    const mouse = pad({ index: 0, id: 'Some mouse', mapping: '', axes: [1, 1] }); list = [mouse, pad({ index: 1 })]; expect(poll()).toBe(false); expect(seen).toEqual([]);
    list = [mouse, pad({ index: 1, down: [0] })]; expect(poll()).toBe(true); expect(seen).toEqual(['ok']); expect(moves.pad!.index).toBe(1); poll(); expect(seen).toEqual(['ok']);
    list = [mouse, pad({ index: 1, axes: [0, 0.9, 0, -1] })]; poll(); expect(seen).toEqual(['ok', 'down']); expect(buttons).toEqual([[0, true], [0, false]]); expect(inHand.sticks[3]).toBe(-1);
    for (let t = 0; t < 0.6; t += 0.016) poll(); expect(seen.length).toBeGreaterThan(2); // held: again and again
    list = []; expect(poll()).toBe(false); expect(moves.pad).toBe(null);
  });
  it('are not even asked for where that is forbidden', () => { const m = new PadMoves(() => []); expect(m.poll(0.1, () => undefined, () => undefined)).toBe(false); });
});

describe('one thumb', () => {
  const land = (f: Fingers, x: number): void => f.land(1, x, 600, { action: null, layout: 'one-handed', width: 390, height: 844 });
  it('keeps the buttons on the side of the only hand there is', () => {
    const f = new Fingers(); land(f, 60); expect(f.side).toBe('left'); f.lift(1); f.hand = 'right'; land(f, 60); expect(f.side).toBe('right');
    expect(controlsFrom({ ...DEFAULTS, thumbs: 'left' }).settings).toMatchObject({ touch: 'one-handed', hand: 'left' }); expect(controlsFrom(DEFAULTS).settings).toMatchObject({ touch: 'auto', hand: null });
  });
  it('slides less far when the steering is sharp', () => {
    const at = (slack: number): number => { const f = new Fingers(); f.slack = slack; land(f, 195); f.slide(1, 195 + TRAVEL * 0.6, 600); return f.steer; };
    expect(at(0.7)).toBeGreaterThan(at(1)); expect(at(1.4)).toBeLessThan(at(1)); const f = new Fingers(); f.slack = 1.4; land(f, 150); f.slide(1, 150 + TRAVEL * 1.4, 600); expect(f.steer).toBe(1);
  });
});

it('every action has a name and a place in the form', () => { const all = Object.keys(DEFAULTS.keys) as Action[]; for (const a of all) expect(ACTION_NAMES[a], a).toBeTruthy(); });
