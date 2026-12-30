import { PerspectiveCamera, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Frontage, LAMP } from '../../src/app/title';
import { forwardX, forwardZ, type CabState } from '../../src/contracts';
import { signPlace } from '../../src/ui/title/frame';
import { applyCamera } from '../../src/view/camera';

const cab = { x: 120, y: 4, z: -310, heading: 2.2, speed: 0 } as CabState, street = { solidsNear: () => [], ground: () => ({ y: 4 }) } as never;
const see = (w: number, h: number, front = new Frontage(street)): { x: number; y: number; width: number } => {
  vi.stubGlobal('innerWidth', w); vi.stubGlobal('innerHeight', h); const c = new PerspectiveCamera(50, w / h, 0.1, 500), pose = front.pose(cab, 0); applyCamera(pose, c); c.updateMatrixWorld();
  const at = (side: number): Vector3 => new Vector3(cab.x + forwardX(cab.heading) * LAMP.ahead + forwardX(cab.heading + Math.PI / 2) * side, cab.y + LAMP.up, cab.z + forwardZ(cab.heading) * LAMP.ahead + forwardZ(cab.heading + Math.PI / 2) * side).project(c), l = at(LAMP.wide / 2), r = at(-LAMP.wide / 2), m = at(0);
  return { x: (m.x + 1) / 2, y: (1 - m.y) / 2, width: Math.abs(r.x - l.x) / 2 };
};
afterEach(() => vi.unstubAllGlobals());

describe('the front page', () => {
  it.each([[1440, 900], [1920, 1080], [844, 390], [390, 844], [375, 553], [768, 1024], [2560, 1080]])('has the roof of the cab where the page wants it, at %i x %i', (w, h) => {
    const want = signPlace(w, h), got = see(w, h); expect(got.x).toBeCloseTo(want.x, 1); expect(got.y).toBeCloseTo(want.y, 1); expect(Math.abs(got.width / want.width - 1)).toBeLessThan(0.05); expect(want.x + want.width / 2).toBeLessThan(0.97);
  });
  it('looks from another side when a van is parked in front', () => { vi.stubGlobal('innerWidth', 1440); vi.stubGlobal('innerHeight', 900); const van = { x: cab.x + forwardX(cab.heading + 0.05) * 5, z: cab.z + forwardZ(cab.heading + 0.05) * 5, speed: 0 }, a = new Frontage(street).pose(cab, 0), b = new Frontage(street, () => [van]).pose(cab, 0); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1); });
});
