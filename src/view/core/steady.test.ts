import { expect, test } from 'vitest';
import { Matrix4, Vector4, type Material, type WebGLRenderer } from 'three';
import { follow, steady } from './steady';

/** As much of three.js as is touched. */
class Uniforms { static upload(): void { throw new Error('Nobody took over'); } }
const renderer = (gl: object): WebGLRenderer => ({ getContext: () => gl, info: { render: { frame: 0 } }, properties: { get: () => ({ currentProgram: { getUniforms: () => new Uniforms() } }) } }) as unknown as WebGLRenderer;
const slot = (id: string) => { const sent: number[][] = []; return { id, addr: {}, sent_: sent, setValue: (_: unknown, v: ArrayLike<number>) => { sent.push(Array.from(v)); } }; };

test('a list goes to each program once, and again when it has changed', () => {
  const gl = {}, r = renderer(gl), up = (seq: object[], values: object): void => (Uniforms as unknown as { upload(...a: unknown[]): void }).upload(gl, seq, values, null); follow(r); steady(r, {} as Material);
  const lamps = [new Vector4(1, 2, 3, 4), new Vector4(5, 6, 7, 8)], maps = [new Matrix4()], a = slot('uDyn'), b = slot('uDyn'), m = slot('uShMat'), other = slot('diffuse'), values = { uDyn: { value: lamps }, uShMat: { value: maps }, diffuse: { value: [1, 1, 1] } };
  r.info.render.frame++; up([a, m, other], values); up([a, m, other], values); up([b], values); expect(a.sent_).toEqual([[1, 2, 3, 4, 5, 6, 7, 8]]); expect(b.sent_).toHaveLength(1); expect(m.sent_).toHaveLength(1); expect(other.sent_).toHaveLength(2);
  r.info.render.frame++; up([a], values); expect(a.sent_).toHaveLength(1);
  lamps[1].x = 9; r.info.render.frame++; up([a], values); expect(a.sent_[1]).toEqual([1, 2, 3, 4, 9, 6, 7, 8]); lamps[0].x = 0; r.info.render.frame++; up([b], values); expect(b.sent_).toHaveLength(2); expect(b.sent_[1][0]).toBe(0);
  // Another list under the same name, and a new renderer that begins to count from the start.
  up([a], { uDyn: { value: [new Vector4(7, 7, 7, 7)] } }); expect(a.sent_[2]).toEqual([7, 7, 7, 7]); up([a], values); expect(a.sent_).toHaveLength(4);
  const next = renderer(gl), c = slot('uDyn'); follow(next); lamps[0].y = 5; up([c], values); expect(c.sent_).toEqual([[0, 5, 3, 4, 9, 6, 7, 8]]);
});
