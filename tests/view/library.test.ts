import { describe, expect, it } from 'vitest';
import { nearer, PRINT, REACH, ROOM, sides, sighted, stuffIn, stuffOf, THINGS, unseen } from '../../src/view/city/build/stuff';
import type { MeshOut } from '../../src/view/city/kit/geo';
import { K, LAYER } from '../../src/view/city/kit/mats';
import type { PackedStack } from '../../src/view/core/packed';
import { Row, SIZES } from '../../src/view/core/textures';

/** Upright rectangles: x, z, width, height, kind, room. */
const walls = (...l: [number, number, number, number, number, number?][]): MeshOut => ({
  position: new Float32Array(l.flatMap(([x, z, w, h]) => [x, 0, z, x + w, 0, z, x + w, h, z, x, h, z])), aMat: new Uint8Array(l.flatMap(([, , , , k, r]) => Array.from({ length: 4 }, () => [k, r ?? 0, 0, 0]).flat())), index: new Uint32Array(l.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((v) => v + i * 4))),
} as unknown as MeshOut);
const look = (list: Uint32Array, x: number, y: number, z: number): Float32Array => { const near = new Float32Array(THINGS).fill(REACH); nearer(near, list, x, y, z, REACH); return near; };

describe('what lies where', () => {
  it('knows how far away every material is, also in the middle of one long wall', () => {
    const list = stuffOf([walls([0, 0, 100, 12, LAYER['brick-red']], [20, 50, 4, 4, LAYER.slate])]);
    for (const x of [2, 33, 51, 98]) { const d = look(list, x, 2, 20)[LAYER['brick-red']]!; expect(d, `${x}`).toBeGreaterThan(19); expect(d).toBeLessThanOrEqual(20); }
    expect(look(list, 22, 2, 40)[LAYER.slate]!).toBeLessThanOrEqual(10); expect(look(list, 22, 2, 40)[LAYER.stucco]).toBe(REACH); expect(look(list, 50, 2, 20 + REACH)[LAYER['brick-red']]).toBe(REACH);
  });
  it('finds a room behind a shop window, with its shutter, and what the ground is really made of', () => {
    const near = look(stuffOf([walls([0, 0, 4, 3, K.SHOP, 7], [40, 0, 2, 2, K.ROOM, 3])]), 2, 1, 5); expect(near[ROOM + 7]!).toBeLessThan(6); expect(near[LAYER['metal-shutter']]!).toBeLessThan(6); expect(near[ROOM + 3]!).toBeGreaterThan(30);
    const ground = look(stuffOf([walls([0, 0, 4, 3, LAYER.yorkstone], [0, 0, 4, 3, K.PRINT])], true), 2, 1, 5); expect(ground[LAYER.yorkstone]).toBe(REACH); for (const t of [LAYER['stone-smooth'], LAYER.asphalt, PRINT]) expect(ground[t]!).toBeLessThan(6);
    expect(stuffIn(walls([0, 0, 1, 1, LAYER['metal-paint']], [0, 0, 1, 1, K.PRINT])).sort((a, b) => a - b)).toEqual([LAYER['metal-paint'], PRINT]);
  });
});

describe('what is in sight', () => {
  // Looking along -z, as a camera does, with 60 degrees from top to bottom.
  const view = sides([1, 0, 0], [0, 1, 0], [0, 0, -1], Math.tan(Math.PI / 6), Math.tan(Math.PI / 6) * 1.5);
  it('is ahead, and what is behind or under the wheels is not', () => {
    const at = (x: number, y: number, z: number): boolean => sighted(view, x, y, z, .1, .1, .1); expect(at(0, 0, -5)).toBe(true); expect(at(4, 0, -5)).toBe(true); expect(at(0, 0, 5)).toBe(false); expect(at(12, 0, -2)).toBe(false); expect(at(0, -2, -1)).toBe(false); expect(at(0, -2, -4)).toBe(true); expect(sighted(view, 0, -2, 0, 50, 0, 50), 'a floor all round').toBe(true);
  });
  it('counts, and what is not counts as twice as far away', () => {
    const list = stuffOf([walls([0, 0, 4, 3, LAYER.slate], [0, 20, 4, 3, LAYER.lead])]), near = new Float32Array(THINGS).fill(REACH); nearer(near, list, 2, 1.5, 10, REACH, view); expect(near[LAYER.slate]!).toBeCloseTo(9.6, 1); expect(near[LAYER.lead]!).toBeCloseTo(unseen(9.6), 1);
  });
  it('finds a strip of kerb a hundred metres long, wherever one stands beside it', () => { const list = stuffOf([walls([3, 7, 100, .15, LAYER.kerb])]); expect(list.length).toBeLessThan(80); for (const x of [3, 40.5, 77, 103]) expect(look(list, x, 1.5, 9)[LAYER.kerb]!).toBeLessThan(2.4); });
});

describe('pictures that get sharper one by one', () => {
  const at = (top = 2048): { row: Row; done: string[]; least: number[]; clock: { t: number } } => { const done: string[] = [], least: number[] = [], clock = { t: 0 }, to = { top, floor: (s: number) => done.push(`floor ${s}`), blank: (i: number, s: number) => done.push(`blank ${i} ${s}`) } as unknown as PackedStack, row = new Row('walls', [{ dir: 'alb', to }], SIZES, (i, v) => { least[i] = v; }, () => clock.t); row.begin(3); return { row, done, least, clock }; };
  const now = (): Promise<void> => Promise.resolve(), settle = async (): Promise<void> => { for (let i = 0; i < 40; i++) await Promise.resolve(); };

  it('fetches nothing for what is far away, and what looks worst first', () => {
    const { row } = at(); row.look(0, 100); row.look(1, 900); row.look(2, 1900); expect(row.next()).toMatchObject({ i: 2, size: 512 }); row.take(2); expect(row.next()).toMatchObject({ i: 1, size: 512 }); row.take(1); expect(row.next()).toBeNull();
    row.got(2, 512, true, now); row.got(1, 512, true, now); expect(row.next()).toMatchObject({ i: 2, size: 1024 }); expect(row.next(512)).toBeNull();
  });
  it('does not paint the average over a colour whose relief is still on its way', async () => {
    const done: string[] = [], stack = (dir: string): PackedStack => ({ top: 1024, floor: () => undefined, blank: (i: number, s: number) => done.push(`${dir} ${i} ${s}`) }) as unknown as PackedStack, alb = stack('alb'), nrm = stack('nrm'), row = new Row('walls', [{ dir: 'alb', to: alb }, { dir: 'nrm', to: nrm }], SIZES, () => undefined, () => 0); row.begin(3); for (const i of [0, 1, 2]) row.look(i, 900);
    row.take(0); row.take(1); row.laid(alb, 1, 512); row.laid(alb, 0, 512); row.laid(nrm, 0, 512); row.got(0, 512, true, now); await settle(); expect(done).toEqual(['alb 2 256', 'alb 2 512', 'nrm 1 256', 'nrm 1 512', 'nrm 2 256', 'nrm 2 512']);
    row.laid(nrm, 1, 512); row.got(1, 512, true, now); expect(row.has).toEqual([512, 512, 128]);
  });
  it('goes no further than the screen can show, nor than the chip can hold', () => {
    const { row } = at(512); row.look(0, 5000); row.take(0); row.got(0, 512, true, now); expect(row.next()).toBeNull(); expect(row.waiting()).toBe(false);
    const big = at().row; big.look(0, 530); big.take(0); big.got(0, 512, true, now); expect(big.next(), 'five hundred and thirty pixels are near enough to 512').toBeNull(); big.look(0, 3000, 512); expect(big.next()).toBeNull();
  });
  it('sends for a size only when it has been called for some looks in a row', () => {
    const { row } = at(), calls = { 1024: 2, 2048: 3 }, look = (px: number): void => row.look(0, px, Infinity, calls); look(300); expect(row.next(), 'the first size at once').toMatchObject({ size: 512 }); row.take(0); row.got(0, 512, true, now);
    look(9000); expect(row.next()).toBeNull(); look(100); look(9000); expect(row.next(), 'something swept past').toBeNull(); look(9000); expect(row.next()).toMatchObject({ size: 1024 }); row.take(0); row.got(0, 1024, true, now); expect(row.waiting()).toBe(false); look(9000); expect(row.next()).toMatchObject({ size: 2048 });
  });
  it('fills a new size with averages before anybody may look at it, then fades in', async () => {
    const { row, done, least } = at(); row.look(1, 2000); row.take(1); row.got(1, 512, true, now); await settle(); expect(done).toEqual(['floor 128', 'blank 0 256', 'blank 0 512', 'blank 2 256', 'blank 2 512', 'floor 512']);
    expect(least).toEqual([1 / 128, 1 / 128, 1 / 128]); row.fade(.1); expect(least[1]!).toBeLessThan(1 / 128); expect(least[1]!).toBeGreaterThan(1 / 512); row.fade(3); expect(least).toEqual([1 / 128, 1 / 512, 1 / 128]);
    row.take(1); row.got(1, 1024, true, now); row.fade(9); expect(least[1], 'not before the others have been filled').toBe(1 / 512); await settle(); row.fade(9); expect(least[1]).toBe(1 / 1024); expect(done.slice(6)).toEqual(['blank 0 1024', 'blank 2 1024', 'floor 1024']);
  });
  it('asks again a minute later for one that did not come', () => { const { row, clock } = at(); row.look(0, 400); row.take(0); row.got(0, 512, false, now); expect(row.waiting()).toBe(false); clock.t = 61000; expect(row.next()).toMatchObject({ i: 0, size: 512 }); });
});
