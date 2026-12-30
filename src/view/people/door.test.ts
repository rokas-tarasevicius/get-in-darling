import { Object3D } from 'three';
import { expect, test } from 'vitest';
import type { CabState, Ped } from '../../contracts/sim';
import { cast } from './cast';
import { Doorway } from './door';
import { sit } from './seats';

const seats: Record<string, number> = { SeatL: -0.513, SeatC: 0, SeatR: 0.513 };
const anchor = (name: string) => {
  const o = new Object3D();
  o.position.set(seats[name], 0.747, 1.656);
  return o;
};
const cab = { x: 40, y: 12, z: -70, heading: 0.9, doorsOpen: 1 } as CabState;
const c = Math.cos(cab.heading),
  s = Math.sin(cab.heading);
const ped = (id: number, character: string, anim: string, x: number, z: number) =>
  ({
    id,
    character,
    anim,
    x: cab.x + x * c - z * s,
    y: cab.y,
    z: cab.z + x * s + z * c,
    heading: cab.heading + (anim === 'enter' ? 1 : -1) * (Math.PI / 2),
  }) as Ped;

test('people climb from the kerb to their own seat without jumping, and leave from it', () => {
  const door = new Doorway(),
    root = new Object3D(),
    ids = ['nicola', 'shaz', 'pat'];
  door.anchor = anchor;
  const follow = (peds: Ped[], from: number) =>
    peds.map((p) => {
      let last = root.position.clone(),
        moved = 0;
      const heights: number[] = [];
      for (let i = 0; i <= 108; i++) {
        const seated = door.place(p, cast[p.character], from + i / 60, cab, root);
        if (seated === undefined) break;
        if (i) moved = Math.max(moved, last.distanceTo(root.position));
        last = root.position.clone();
        heights.push(root.position.y - cab.y);
      }
      return { last, moved, heights };
    });
  const going = ids.map((id, i) => ped(i + 1, id, 'enter', -1.85 - 0.7 * i, 0.5));
  door.observe(going, 5, cab);
  expect(going.every((p) => door.busy(p))).toBe(true);
  for (const [i, { last, moved, heights }] of follow(going, 5).entries()) {
    const seat = new Object3D();
    sit(seat, ids, i, anchor);
    const { x, z } = seat.position;
    expect(last.x).toBeCloseTo(cab.x + x * c - z * s, 3);
    expect(last.z).toBeCloseTo(cab.z + x * s + z * c, 3);
    expect(moved).toBeLessThan(0.12); // The last of three has to hurry, but nobody jumps.
    expect(Math.min(...heights)).toBeGreaterThan(-0.001); // nobody goes through the pavement
    expect(heights[0]).toBeCloseTo(0, 5);
  }
  door.seat(ids);
  const out = ids.map((id, i) => ped(i + 11, id, 'exit', -2.1, 0.6 - 0.7 * i));
  door.observe(out, 90, cab);
  door.seat([]);
  for (const [i, { last, moved }] of follow(out, 90).entries()) {
    expect(moved).toBeLessThan(0.13);
    expect(Math.hypot(last.x - out[i].x, last.z - out[i].z)).toBeLessThan(0.02);
    expect(door.busy(out[i])).toBe(false);
  }
});

test('other doors are none of our business', () => {
  const door = new Doorway();
  const stranger = ped(5, '', 'exit', -2.1, 0.6),
    across = ped(6, '', 'enter', 4, 0.5);
  door.observe([stranger, across], 1, cab); // no cab model yet
  door.anchor = anchor;
  door.observe([stranger, across], 1, cab);
  expect(door.busy(stranger) || door.busy(across)).toBe(false);
  const ours = ped(7, '', 'enter', -1.85, 0.5);
  door.observe([ours], 1, { ...cab, doorsOpen: 0 });
  expect(door.busy(ours)).toBe(false);
  door.observe([ours], 1, cab);
  expect(door.busy(ours)).toBe(true);
});
