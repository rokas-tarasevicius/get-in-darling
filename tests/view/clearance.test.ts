import { expect, it } from 'vitest';
import { cabKit } from '../../src/contracts';
import { createSimWorld } from '../../src/sim/world';
import { createCameraRig } from '../../src/view/camera';
import { Walls } from '../../src/view/camera/walls';
import { airfield } from '../fixtures/airfield';

const ahead = { x: 0, y: 0, back: false };
it('shortens the boom at a shop shade, but keeps room to drive parallel to the facade', () => {
  const map = airfield({ solids: [['building', [-2, -20, -2, 20, -6, 20, -6, -20]]] });
  const walls = new Walls(map);
  walls.gather(0, 0, 10, { x: 0, y: 0, z: 0 });
  expect(walls.reach(0, 1.45, 0, -1, 4, 6, 0.4)).toBeCloseTo(0.4);
  expect(walls.reach(0, 1.45, 0, 0, 4, 6, 0.4)).toBe(1);
  expect(walls.reach(0, 1.45, 0, -1, 1.45, 6, 0.4)).toBe(1);
});

it('keeps the chase camera in front of a following double decker', () => {
  const world = createSimWorld({ map: airfield() }), c = world.cab, rig = createCameraRig(world.map);
  world.spawnVehicle({ kind: 'bus', x: c.x, z: c.z + 10, heading: 0 });
  cabKit(c).cameraTraffic = world.vehicles;
  const bus = world.vehicles[0], front = bus.z - bus.length / 2;
  for (let i = 0; i < 30; i++) expect(rig.update(c, 1 / 30, ahead, 1.78).z).toBeLessThan(front - 0.24);
  cabKit(c).cameraTraffic = [];
  for (let i = 0; i < 120; i++) rig.update(c, 1 / 30, ahead, 1.78);
  expect(rig.pose.z).toBeGreaterThan(front + 1);
});

it('shows only the rear lamps in the dark with both switches set, and returns to the chosen view', () => {
  const world = createSimWorld({ map: airfield() }), c = world.cab, kit = cabKit(c), rig = createCameraRig(world.map);
  rig.mode = 'driver';
  const step = () => rig.update(c, 1 / 30, { x: 1, y: 0, back: true }, 0.5);
  kit.darkTunnel = true; kit.mirrorUp = true;
  expect(step().tunnel).toBeUndefined();
  kit.lightsOff = true;
  expect(step().tunnel).toBe(c);
  expect(rig.mode).toBe('chase');
  for (let i = 0; i < 90; i++) step();
  expect(rig.pose.z).toBeGreaterThan(c.z + 4);
  expect(rig.pose.heading).toBeCloseTo(0);
  kit.darkTunnel = false;
  expect(step().tunnel).toBeUndefined();
  expect(rig.mode).toBe('driver');
  kit.darkTunnel = true; kit.mirrorUp = false; rig.cut(c);
  expect(rig.pose.tunnel).toBeUndefined();
});

it('shows the cab leaving a rising deck even if the camera map is still at the original height', () => {
  const world = createSimWorld({ map: airfield() }), c = world.cab, rig = createCameraRig(world.map);
  c.y = 5; rig.cut(c);
  const deck = rig.pose.y;
  c.y += 1.2; cabKit(c).jumping = true; rig.cut(c);
  expect(rig.pose.y).toBeGreaterThanOrEqual(deck);
  expect(rig.pose.y).toBeLessThan(deck + 0.3);
  expect(rig.pose.y).toBeGreaterThan(c.y + 1);
});
