/** The camera of `dev/press.mjs`: what a shot file says is where the camera is. */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { eased, Follow, reckon, type Key } from '../dev/press/moves';

const flat = (): number => 5, cab = { x: 100, y: 5, z: 200, heading: -Math.PI / 2 /* west */ }, at = (keys: Key[], t: number, ease: 'through' | 'inout' = 'inout') => reckon(keys, t, eased(ease), cab, cab, flat);
describe('a camera with keys', () => {
  it('rides beside the cab, on the side it was told', () => { const p = at([{ t: 0, from: { ahead: 2, right: 1.5, up: 0.4 } }], 0); expect([p.x, p.y, p.z]).toEqual([expect.closeTo(98, 6), expect.closeTo(5.4, 6), expect.closeTo(198.5, 6)]); });
  it('goes round it clockwise from behind, and looks at it', () => { const p = at([{ t: 0, from: { round: { turn: 90, away: 10, up: 2 } } }], 0); expect(p.x).toBeCloseTo(100, 6); expect(p.z).toBeCloseTo(210, 6); /* south: the left of a cab that goes west */ expect(p.heading).toBeCloseTo(0, 6); expect(p.pitch).toBeLessThan(0); });
  it('stands on the ground of the map, or at a height above the sea', () => { expect(at([{ t: 0, from: { at: [0, 0], up: 1.6 } }], 0).y).toBeCloseTo(6.6, 6); expect(at([{ t: 0, from: { at: [0, 0], y: 40 } }], 0).y).toBeCloseTo(40, 6); });
  it('looks where a direction says', () => { const p = at([{ t: 0, from: { at: [0, 0] }, to: { heading: 90, pitch: 10 } }], 0); expect(p.heading).toBeCloseTo(Math.PI / 2, 6); expect(p.pitch).toBeCloseTo(Math.PI / 18, 6); });
  it('is at each key when its time comes, and never jumps between', () => {
    const keys: Key[] = [0, 3, 5, 9].map((t, i) => ({ t, from: { at: [[0, 0], [10, 2], [14, 9], [30, 9]][i] as [number, number], up: i }, fov: 30 + i * 5 })); let was = at(keys, 0, 'through'), pace = 0;
    for (const [i, k] of keys.entries()) expect(at(keys, k.t, 'through').fov).toBeCloseTo(30 + i * 5, 6);
    for (let f = 1; f <= 540; f++) { const p = at(keys, f / 60, 'through'), v = Math.hypot(p.x - was.x, p.y - was.y, p.z - was.z); expect(Math.abs(v - pace)).toBeLessThan(0.006); pace = v; was = p; }
  });
  it('has the cab sharp unless it is told metres, and all of it sharp with the lens shut', () => { expect(at([{ t: 0, from: { ahead: -10, up: 0.9 }, open: 0.05 }], 0).lens).toEqual({ open: 0.05, focus: expect.closeTo(8.8, 6) }); expect(at([{ t: 0, from: { ahead: -10 } }], 0).lens).toBeNull(); });
});
it('does not fall behind a cab at an even speed, and rounds off a jolt', () => {
  const f = new Follow(0.4), c = { x: 0, y: 0, z: 0, heading: 0 }; let p = f.step(c, 0); for (let i = 0; i < 240; i++) { c.x += 10 / 60; p = f.step(c, 1 / 60); } expect(Math.abs(p.x - c.x)).toBeLessThan(0.15);
  c.y += 0.1; expect(f.step(c, 1 / 60).y).toBeLessThan(0.01);
});
it('has shots that can be read', () => { const all = readdirSync('dev/press/shots').map((n) => JSON.parse(readFileSync(`dev/press/shots/${n}`, 'utf8')) as { seconds: number; camera: string | Key[] }); expect(all.length).toBeGreaterThan(1); for (const s of all) if (typeof s.camera !== 'string') for (const k of s.camera) expect(k.t).toBeLessThanOrEqual(s.seconds); });
