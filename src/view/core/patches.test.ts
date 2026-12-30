import { Mesh, type InstancedBufferGeometry, type Object3D } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import type { Quality } from '../contracts';
import { SunPatches } from './patches';
import { U } from './shared';

const street = (quality: Quality): { quality: Quality; all: Set<Object3D>; add(o: Object3D): void; remove(o: Object3D): void } => { const all = new Set<Object3D>(); return { quality, all, add: (o) => void all.add(o), remove: (o) => void all.delete(o) }; };
afterEach(() => { U.uShOn.value = 0; });

describe('shadows of what moves, on the lowest level', () => {
  it('are one draw for everybody, and as many as were put there', () => {
    U.uShOn.value = 1; const city = street('low'), p = new SunPatches(city); for (let i = 0; i < 70; i++) p.add(i, 0, 0, 0, 0, 1.8, 4.4, 1.5); p.finish();
    const [mesh] = [...city.all] as Mesh<InstancedBufferGeometry>[]; expect(city.all.size).toBe(1); expect(mesh!.visible).toBe(true); expect(mesh!.geometry.instanceCount).toBe(70); expect(mesh!.geometry.getAttribute('aAt').getX(69), 'nobody is lost when there are more than there was room for').toBe(69); expect(mesh!.geometry.getAttribute('aAt').getX(3)).toBe(3);
    p.finish(); expect(mesh!.visible, 'they have all driven off').toBe(false); p.dispose(); expect(city.all.size).toBe(0);
  });
  it('stay away where there are real ones, and when there is no sun', () => {
    for (const [q, sun] of [['medium', 1], ['ultra', 1], ['low', 0]] as const) { U.uShOn.value = sun; const city = street(q), p = new SunPatches(city); p.add(0, 0, 0, 0, 0, 1.8, 4.4, 1.5); p.finish(); expect(city.all.size, `${q} ${sun}`).toBe(0); p.dispose(); }
  });
});
