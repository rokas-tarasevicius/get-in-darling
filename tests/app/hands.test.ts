import { expect, it } from 'vitest';
import { controlsFrom } from '../../src/app/hands';
import { DEFAULTS } from '../../src/ui/settings';

it('keeps the holds for cab fittings and passes on the chosen keys and buttons', () => {
  const s = structuredClone(DEFAULTS);
  expect(controlsFrom(s).keys).toMatchObject({
    mirror: ['KeyU', 'PadCameraHold'], lights: ['KeyO', 'PadLightHold'],
    brassHorn: ['KeyY', 'PadHornHold'], jump: ['KeyT', 'PadBoostHold'], cruise: ['KeyG'],
  });
  s.pads.mirror = ['b16']; s.keys.lights = ['KeyZ']; s.keys.cruise = [];
  expect(controlsFrom(s).keys).toMatchObject({ mirror: ['KeyU', 'Pad16'], lights: ['KeyZ', 'PadLightHold'], cruise: [] });
});
