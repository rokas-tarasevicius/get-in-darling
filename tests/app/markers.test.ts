import { PerspectiveCamera } from 'three';
import { expect, it } from 'vitest';
import type { GameView } from '../../src/game';
import { markersFor } from '../../src/app/markers';

it('marks a booking at the other end of town without asking for ground that has not arrived', () => {
  const camera = new PerspectiveCamera(50, 1.6, 0.1, 5000); camera.position.set(0, 12, 0); camera.updateMatrixWorld(); const asked: number[] = [], v = { phase: 'driving', reading: false, hails: [{ id: 1, kind: 'street', x: 3, z: -40, metres: 40, name: '' }, { id: 2, kind: 'story', x: 200, z: -3000, metres: 3000, name: 'Iggy' }], nav: { pin: null } } as unknown as GameView;
  const map = { ground: (x: number, z: number) => { asked.push(z); return { y: 10.4, nx: 0, ny: 1, nz: 0, surface: 1, edge: -1 }; }, arrived: { whole: false, here: (_: number, z: number) => z > -600, under: () => false, near: async () => undefined } }, m = markersFor(v, map, camera, 1600, 1000);
  expect(asked).toEqual([-40]); expect(m.map((x) => x.id)).toEqual([1, -1]); expect(m.every((x) => Number.isFinite(x.x) && Number.isFinite(x.y))).toBe(true); expect(m[1]!.edge).toBe(false);
});
