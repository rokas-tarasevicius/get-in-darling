import { expect, it } from 'vitest';
import { readMap } from '../../src/app/map';
import { mapBuffers, measureMap } from '../../src/map';
import { fileSource } from '../../src/map/node';

type Hand = ReturnType<NonNullable<Parameters<typeof readMap>[1]>>;
const file = async (): Promise<ArrayBuffer> => { const b = (await fileSource()('sim.blt')) as Uint8Array; return b.slice().buffer as ArrayBuffer; };
const hand = (post: (h: Hand, b: ArrayBuffer) => void): (() => Hand) => () => { const h: Hand = { onmessage: null, onerror: null, terminate: () => undefined, postMessage: ((b: ArrayBuffer) => post(h, b)) as Hand['postMessage'] }; return h; };
const say = (h: Hand, data: unknown): void => void h.onmessage!.call(h as Worker, { data } as MessageEvent);

it('opens the same map whether a worker measured it, stumbled over it, or never started', async () => {
  let handed = 0; const well = await readMap(file(), hand((h, b) => void measureMap(b).then((map) => { const move = mapBuffers(map); handed = move.length; say(h, { map: structuredClone(map, { transfer: move }) }); })));
  const others = [await readMap(file(), hand((h) => say(h, { error: 'no' }))), await readMap(file(), hand((h) => void h.onerror!.call(h as Worker, { preventDefault: () => undefined } as ErrorEvent))), await readMap(file(), () => { throw new Error('no workers here'); })];
  expect(handed).toBeGreaterThan(30); const { minX, maxX, minZ, maxZ } = well.bounds; let s = 11; const roll = (): number => (s = (s * 48271) % 2147483647) / 2147483647;
  for (const m of others) { expect(m.graph.edges.length).toBe(well.graph.edges.length); expect(m.graph.links.at(-1)).toEqual(well.graph.links.at(-1)); expect(m.parked).toEqual(well.parked); }
  for (let i = 0; i < 3000; i++) { const x = minX + roll() * (maxX - minX), z = minZ + roll() * (maxZ - minZ), y = roll() * 25, near = well.solidsNear(x, z, 12).map((q) => q.id), g = well.ground(x, z, y); for (const m of others) { expect(m.ground(x, z, y)).toEqual(g); expect(m.solidsNear(x, z, 12).map((q) => q.id)).toEqual(near); } }
});
