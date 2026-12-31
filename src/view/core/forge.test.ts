import { type Material, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, type WebGLRenderer, WebGLRenderTarget } from 'three';
import { expect, it } from 'vitest';
import { Forge, later, scrap } from './forge';

/** A driver that is done at once, and a chip that is never busy. Materials of one colour share a program, as three.js has it with those of one kind. */
function bench() {
  const programs = new Map<number, object>(), props = new Map<object, { currentProgram?: object }>(), told: Material[] = [], drawn: Material[] = [], of = (m: Material) => (m as MeshBasicMaterial).color.getHex();
  const gl = { fenceSync: () => ({}), flush: () => undefined, clientWaitSync: () => 0, deleteSync: () => undefined, TIMEOUT_EXPIRED: 1 };
  const r = {
    getContext: () => gl, extensions: { has: () => true }, properties: { get: (m: object) => props.get(m) ?? (props.set(m, {}), props.get(m)!) }, getRenderTarget: () => null, setRenderTarget: () => undefined, autoClear: true,
    compile: (o: Mesh) => { const m = o.material as Material; told.push(m); let p = programs.get(of(m)); if (!p) programs.set(of(m), (p = { isReady: () => true, getUniforms: () => 0, getAttributes: () => 0 })); r.properties.get(m).currentProgram = p; },
    render: (s: Scene) => { for (const o of s.children) drawn.push((o as Mesh).material as Material); },
  };
  return { forge: new Forge(r as unknown as WebGLRenderer, new PerspectiveCamera()), told, drawn, to: new WebGLRenderTarget(1, 1) };
}
const thing = (color: number): Mesh<ReturnType<typeof scrap>, MeshBasicMaterial> => new Mesh(scrap({ position: 3 }), new MeshBasicMaterial({ color }));

it('makes what the first picture needs, and orders the rest only once that is open', () => {
  const { forge, told, drawn, to } = bench(), street = new Scene(), house = thing(1), boat = later(thing(2)), umbrella = later(thing(3)); street.add(house, boat, umbrella);
  forge.look(street, to, true); expect(told).toEqual([house.material]); expect(forge.has()).toBe(false);
  forge.want((m) => m === umbrella.material); forge.strike(); expect(drawn).toEqual([house.material, umbrella.material]); expect(forge.has()).toBe(true); expect(forge.waiting).toBe(1);
  forge.open(); expect([house, boat, umbrella].map((o) => o.material.visible)).toEqual([true, false, true]); // nothing is drawn with a shader that is not there
  forge.strike(); expect(boat.material.visible).toBe(true); expect(forge.waiting).toBe(0);
});

it('never hides somebody whose shader another one has had made already', () => {
  const { forge, to } = bench(), street = new Scene(); street.add(thing(1)); forge.look(street, to, true); forge.strike(); forge.open();
  const next = thing(1), new_ = thing(2); street.add(next, new_); forge.look(street, to, true); expect(next.material.visible).toBe(true); expect(new_.material.visible).toBe(false); while (forge.waiting) forge.strike(); expect(new_.material.visible).toBe(true);
});
