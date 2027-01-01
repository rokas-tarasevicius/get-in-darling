import { expect, it } from 'vitest';
import { controlsFrom, watchKeys } from '../../src/app/hands';
import { DEFAULTS } from '../../src/ui/settings';
import { createInput } from '../../src/ui/input';

it('keeps the holds for cab fittings and passes on the chosen keys and buttons', () => {
  const s = structuredClone(DEFAULTS);
  expect(controlsFrom(s).keys).toMatchObject({
    mirror: ['KeyU', 'PadCameraHold'], lights: ['KeyO', 'PadLightHold'],
    brassHorn: ['KeyY', 'PadHornHold'], jump: ['KeyT', 'PadBoostHold'], cruise: ['KeyG'],
  });
  s.pads.mirror = ['b16']; s.keys.lights = ['KeyZ']; s.keys.cruise = [];
  expect(controlsFrom(s).keys).toMatchObject({ mirror: ['KeyU', 'Pad16'], lights: ['KeyZ', 'PadLightHold'], cruise: [] });
});

it('knows a foot that went down while the menu had the keys, and lets go when it is lifted', () => {
  const page = new EventTarget(), key = (type: string, code: string, more: object = {}): void => void page.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, key: code, repeat: false, ...more }));
  const keys = watchKeys(page as unknown as Window); page.addEventListener('keydown', (e) => { if (menu) e.stopImmediatePropagation(); }, true); let menu = true;
  const input = createInput({ target: page, view: null, touchRoot: null, storage: null, getGamepads: () => [] }), go = (): number => { for (let i = 0; i < 30; i++) input.poll(1 / 60); return input.read().throttle; };
  key('keydown', 'KeyW'); key('keydown', 'KeyL'); expect(go()).toBe(0); menu = false; input.hold(keys.down()); expect(go()).toBeGreaterThan(0.9); expect(input.read().toggleLight).toBe(false);
  key('keydown', 'KeyW', { repeat: true }); key('keyup', 'KeyW'); expect(keys.down()).toEqual(['KeyL']); expect(go()).toBe(0);
  key('keydown', 'KeyW', { metaKey: true }); expect(keys.down()).toEqual(['KeyL']); key('keydown', 'KeyA');
  // The button that was clicked loses its focus: the window hears that too, and nobody has let go of anything.
  page.dispatchEvent(Object.defineProperty(new Event('blur'), 'target', { value: {} })); expect(keys.down()).toEqual(['KeyL', 'KeyA']); page.dispatchEvent(new Event('blur')); expect(keys.down()).toEqual([]); input.dispose();
});
