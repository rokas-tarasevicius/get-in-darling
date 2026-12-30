import { expect, it } from 'vitest';
import { cabKit, NO_INPUT, readCabKit } from '../../src/contracts';
import { createSimWorld } from '../../src/sim/world';
import { createStepper } from '../../src/sim/stepper';
import { gridMap } from '../fixtures/gridMap';

it('keeps the taxi lamp separate and publishes fitted controls once per change, through the stepper too', () => {
  const w = createSimWorld({ map: gridMap(), clock: { minutes: 1380 } }), kit = cabKit(w.cab), step = createStepper(w);
  const seen: string[] = []; w.on('cabAction', e => seen.push(e.action + (e.active ? '+' : '-')));
  const press = { ...NO_INPUT, toggleMirror: true, toggleHeadlights: true, brassHorn: true };
  w.step(press); expect(seen).toEqual([]); expect(w.cab.horn).toBe(false); expect(w.cab.headlights).toBe(true);
  kit.fittings = { mirror: true, lights: true, brassHorn: true }; w.step(NO_INPUT);
  step.advance(0.08, () => press);
  expect(readCabKit(step.cab)).toMatchObject({ mirrorUp: true, lightsOff: true, brassHorn: true });
  expect(step.cab).toMatchObject({ headlights: false, forHire: true, horn: true });
  w.step(NO_INPUT); w.step({ ...press, brassHorn: false });
  expect(w.cab).toMatchObject({ headlights: true, forHire: true, horn: false });
  expect(seen).toEqual(['brassHorn+', 'mirror+', 'lights+', 'brassHorn-', 'mirror-', 'lights-']);
});
