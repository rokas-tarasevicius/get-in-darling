import { BoxGeometry, Group, Mesh } from 'three';
import { expect, test } from 'vitest';
import { trimCab } from './framing';

test('discard only faces wholly outside the mirror, keeping shared seats and anchors', () => {
  const cab = new Group();
  const block = (y: number, z: number) => {
    const m = new Mesh(new BoxGeometry(0.1, 0.1, 0.1));
    m.position.set(0, y, z);
    cab.add(m);
    return m;
  };
  const behind = block(1, -1),
    below = block(0, 1);
  const straddles = block(0.72, 1),
    seat = block(0.9, 1);
  trimCab(cab);
  expect(behind.visible).toBe(false);
  expect(below.visible).toBe(false);
  expect(straddles.geometry.index?.count).toBe(30);
  expect(seat.geometry.index?.count).toBe(36);
  expect(cab.children).toHaveLength(4);
});
