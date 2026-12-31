import type { InstancedBufferAttribute, InstancedBufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { Glints, type LampRec, type VehicleLight } from './lights';

const lamp = (x: number): LampRec => ({ x, y: 6, z: 0, r: 1, g: 0.8, b: 0.5, reach: 20, down: 0, size: 0.1 }), car = (x: number): VehicleLight => ({ x, y: 0, z: 5, heading: 0, head: true, brake: true });
/** What the chip holds: only what is said to have changed is copied, as three.js does it. */
function chip(g: Glints): { draw(): number[] } {
  const geometry = g.mesh.geometry as InstancedBufferGeometry, a = geometry.getAttribute('iA') as InstancedBufferAttribute, held = new Float32Array(a.array.length); let seen = -1;
  return { draw() {
    if (a.version !== seen) { seen = a.version; if (!a.updateRanges.length) held.set(a.array); for (const r of a.updateRanges) held.set(a.array.subarray(r.start, r.start + r.count), r.start); a.clearUpdateRanges(); }
    return Array.from({ length: geometry.instanceCount }, (_, i) => held[i * 4]);
  } };
}

describe('bright points', () => {
  it('leaves no lights of cars hanging in the air when a new street brings its lamps', () => {
    const g = new Glints(), c = chip(g); g.setLamps([lamp(1), lamp(2)]); g.setVehicles([car(500), car(600)]); expect(c.draw()).toHaveLength(2 + 8);
    g.setLamps([1, 2, 3, 4, 5].map(lamp)); g.setVehicles([car(700)]); const now = c.draw();
    expect(now.slice(0, 5)).toEqual([1, 2, 3, 4, 5]); expect(now.slice(5).every((x) => Math.abs(x - 700) < 2)).toBe(true); g.dispose();
  });
  it('sends only the vehicles while the streets stay the same, and nothing old when the last car has gone', () => {
    const g = new Glints(), c = chip(g), a = (g.mesh.geometry as InstancedBufferGeometry).getAttribute('iA') as InstancedBufferAttribute; g.setLamps([lamp(1), lamp(2)]); g.setVehicles([car(500)]); c.draw();
    g.setVehicles([car(510)]); expect(a.updateRanges).toEqual([{ start: 8, count: 16 }]); c.draw(); g.setVehicles([]); expect(c.draw()).toEqual([1, 2]);
    g.setLamps([lamp(3), lamp(4), lamp(5)]); g.setVehicles([]); expect(c.draw()).toEqual([3, 4, 5]); g.setLamps([]); g.setVehicles([]); expect(c.draw()).toEqual([]); g.dispose();
  });
});
