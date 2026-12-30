import { test, expect } from 'vitest';
import type { SimWorld } from '../../contracts/sim';
import { windowFigure } from './windows';
test('the ward window is over the hospital door and never a dispatcher pedestrian', () => {
  const world = {
    cab: { kit: { rideId: 'dont-you-dare-put-the-heater-on' } },
    peds: [],
    streets: { active: [{ id: 'door-gosh-front-door', x: 0, y: 5, z: 0, heading: 0 }] },
  } as unknown as SimWorld;
  const child = windowFigure(world, 12)!;
  expect(child.character).toBe('erin');
  expect(child.y).toBeGreaterThan(11);
  expect(child.hailing).toBe(false);
  expect(world.peds).toHaveLength(0);
  expect(windowFigure(world, 11)).toBeUndefined();
  expect(windowFigure({ ...world, peds: [child] }, 12)).toBeUndefined();
});
test('the second window cue belongs to the Santa ride only', () => {
  const world = {
    cab: { x: 0, y: 2, z: 0, heading: 0, kit: { storySignals: ['window'], rideId: 'two-santas' } },
    peds: [],
  } as unknown as SimWorld;
  expect(windowFigure(world, 12)).toMatchObject({ character: 'window-child', x: -1.34, z: 0.94 });
  expect(
    windowFigure({ ...world, cab: { ...world.cab, kit: { rideId: 'unrelated', storySignals: ['window'] } } } as SimWorld, 12)
  ).toBeUndefined();
});
