import { Matrix4, Vector3, Vector4 } from 'three';
import { expect, it } from 'vitest';
import { Movers, MOVERS } from './movers';

it('knows where a bit of paint was in the last picture, however far from the middle of London', () => {
  const m = new Movers(), at = (z: number, turn: number): Matrix4 => new Matrix4().makeRotationY(turn).setPosition(-3000, 20, z), eye = new Vector3(-3004, 22, 2000), flat = new Matrix4(), paint = new Vector3(0.9, 1, -2);
  m.tell(7, at(1990, 0.1), 1.8, 4.5, eye); m.pack(eye, flat); m.tell(7, at(1989.8, 0.15), 1.8, 4.5, eye); m.pack(eye, flat); expect(m.count).toBe(1);
  const now = paint.clone().applyMatrix4(at(1989.8, 0.15)).sub(eye), was = paint.clone().applyMatrix4(at(1990, 0.1)).sub(eye), q = new Vector4(now.x, now.y, now.z, 1).applyMatrix4(m.back[0]!); for (const k of ['x', 'y', 'z'] as const) expect(q[k]).toBeCloseTo(was[k], 6);
  const own = now.clone().applyMatrix4(new Matrix4().copy(m.inside[0]!).set(...(m.inside[0]!.clone().transpose().elements.slice(0, 12) as [number, number, number, number, number, number, number, number, number, number, number, number]), 0, 0, 0, 1)); expect(own.distanceTo(paint)).toBeLessThan(1e-6);
});
it('takes the nearest ones, and forgets who is gone', () => {
  const m = new Movers(), eye = new Vector3(), flat = new Matrix4(), put = (n: number): void => { for (let i = 0; i < n; i++) m.tell(i, new Matrix4().setPosition(0, 0, -(n - i) * 2), 1.8, 4.5, eye); };
  put(30); m.tell('far', new Matrix4().setPosition(0, 0, -90), 2, 5, eye); m.pack(eye, flat); expect(m.count).toBe(MOVERS); expect(m.inside[0]!.elements[14]).toBeCloseTo(2, 6); m.pack(eye, flat); expect(m.count).toBe(0); put(3); m.pack(eye, flat); expect(m.count).toBe(3);
});
