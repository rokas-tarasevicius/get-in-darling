import { gunzipSync, gzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import type { SimMap } from '../../src/contracts';
import { MapReader, type MapWays } from '../../src/app/map';
import type { MapJob } from '../../src/app/map-worker';
import { NotHere } from '../../src/app/not-here';
import { CORE, GRID, mapBuffers, markOf, measureMap, measurePiece, pieceName, pieceNamed, type MapMade, type Pieces } from '../../src/map';
import { fileSource } from '../../src/map/node';

type Hand = ReturnType<NonNullable<MapWays['make']>>;
const read = fileSource(), file = async (path: string): Promise<ArrayBuffer> => { const b = (await read(path)) as Uint8Array; return b.slice().buffer as ArrayBuffer; };
const hand = (post: (h: Hand, j: MapJob) => void, end = (): void => undefined): (() => Hand) => () => { const h: Hand = { onmessage: null, onerror: null, terminate: end, postMessage: ((j: MapJob) => post(h, j)) as Hand['postMessage'] }; return h; };
const say = (h: Hand, data: unknown): void => void h.onmessage!.call(h as Worker, { data } as MessageEvent);
const FIRST = ['8_6', '8_5', '7_6'].map((n) => pieceNamed(n));
/** What `map-worker.ts` does. */
function worker(): (h: Hand, j: MapJob) => void {
  let known!: (m: MapMade['head']) => void; const head = new Promise<MapMade['head']>((go) => { known = go; }), away = <T extends object>(v: T, move: ArrayBuffer[]): T => structuredClone(v, { transfer: move });
  return (h, { k, bytes }) => void (k < 0 ? measureMap(bytes).then((map) => { known(map.head); say(h, { k, map: away(map, mapBuffers(map)) }); }) : head.then((q) => measurePiece(bytes, k, q)).then((piece) => say(h, { k, piece: away(piece, mapBuffers(piece)) })));
}
const ground = (m: SimMap): unknown => [[572, 335], [600, 100], [300, 340]].map(([x, z]) => [m.ground(x, z, 9), m.solidsNear(x, z, 40).map((s) => [s.id, s.minY, ...s.ring])]);

it('opens the same map whether a worker measured it, stumbled over it, or never started', async () => {
  const ways: MapWays[] = [{ file, make: hand(worker()) }, { file, make: hand((h, { k }) => say(h, { k, error: 'no' })) }, { file, make: hand((h) => void h.onerror!.call(h as Worker, { preventDefault: () => undefined } as ErrorEvent)) }, { file, make: () => { throw new Error('no workers here'); } }];
  const all: SimMap[] = []; for (const w of ways) { const r = new MapReader(w); all.push(await r.open(FIRST)); expect(FIRST.every((k) => r.pieces.has(k))).toBe(true); expect(r.pieces.whole).toBe(false); }
  for (const m of all.slice(1)) { expect(ground(m)).toEqual(ground(all[0])); expect(m.graph.edges.length).toBe(all[0].graph.edges.length); expect([...m.graph.links[30_000].line!]).toEqual([...all[0].graph.links[30_000].line!]); }
}, 60_000);

it('fetches the rest nearest first, once each, tries again what did not come, and lets the worker go', async () => {
  const asked: string[] = []; let broken = 3, gone = 0; const r = new MapReader({ file: (path) => { asked.push(path); return path === 'sim/8_4.blt' && broken-- > 0 ? Promise.reject(new Error('the line')) : file(path); }, make: hand(worker(), () => { gone++; }) }), map = await r.open(FIRST); expect(asked).toEqual([CORE, 'sim/8_6.blt', 'sim/8_5.blt', 'sim/7_6.blt']);
  const nearest = r.pieces.round(572, 335).filter((k) => !FIRST.includes(k)).map((k) => pieceName(k, GRID)), rest = r.rest(572, 335); expect(asked.slice(4)).toEqual(nearest); await rest; expect(map.arrived!.whole).toBe(true); expect(gone).toBe(1); expect(asked.filter((p) => p === 'sim/8_4.blt')).toHaveLength(4); expect(new Set(asked).size).toBe(asked.length - 3);
}, 60_000);

it('fetches a square on the spot when somebody asks for one that has not come, and does not guess', async () => {
  const now: string[] = [], bytes = new Map(await Promise.all(['sim/6_5.blt', 'sim/6_4.blt'].map(async (p) => [p, new Uint8Array(await file(p))] as const))), r = new MapReader({ file, make: hand(worker()), now: (p) => { now.push(p); const b = bytes.get(p); if (!b) throw new Error('no line'); return b; } }), map = await r.open(FIRST), at = { x: -1000, z: -200 };
  expect(r.pieces.of(at.x, at.z)).toBe(pieceNamed('6_5')); expect((map.arrived as Pieces).missed).toBe(0); const y = map.terrain(at.x, at.z); expect(now).toEqual(['sim/6_5.blt']); expect(() => map.terrain(3000, 1000)).toThrow('no line'); const tries = now.length; expect(() => map.terrain(3000, 1000)).toThrow(NotHere); expect(now.length, 'not with every picture').toBe(tries); await r.rest(0, 0); expect(map.terrain(at.x, at.z)).toBe(y); expect(Number.isFinite(map.terrain(3000, 1000))).toBe(true);
}, 60_000);

describe('squares and core from two versions of the map', () => {
  /** A square as another version would have it: the same numbers under another mark. */
  const other = async (path: string): Promise<ArrayBuffer> => { const b = gzipSync(Buffer.concat([gunzipSync(Buffer.from(await file(path))), Buffer.from([0])])); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
  it('have marks: each square is the one that the core knows', async () => { const { head } = await measureMap(await file(CORE)); for (const k of FIRST) expect(markOf(new Uint8Array(await file(pieceName(k, GRID))))).toBe(head.marks![k]); expect(head.marks).toHaveLength(GRID[2] * GRID[3]); expect(new Set(head.marks).size).toBeGreaterThan(100); });
  it('do not get mixed: an old square in a cache is fetched from the server', async () => {
    const asked: string[] = [], r = new MapReader({ file: (p, fresh) => { asked.push(`${p}${fresh ? ' fresh' : ''}`); return p === 'sim/8_5.blt' && !fresh ? other(p) : file(p); }, make: hand(worker()) }), map = await r.open(FIRST);
    expect(asked).toEqual([CORE, 'sim/8_6.blt', 'sim/8_5.blt', 'sim/7_6.blt', 'sim/8_5.blt fresh']); expect(ground(map)).toEqual(ground(await new MapReader({ file, make: hand(worker()) }).open(FIRST)));
  }, 60_000);
  it('nor is an old core kept when the squares are new', async () => {
    const old = async (): Promise<ArrayBuffer> => { const f = gunzipSync(Buffer.from(await file(CORE))), n = f.readUInt32LE(4), h = JSON.parse(f.subarray(8, 8 + n).toString()) as { marks: number[] }; h.marks = h.marks.map((m) => (m + 1) >>> 0); const head = Buffer.from(JSON.stringify(h)), size = Buffer.alloc(4); size.writeUInt32LE(head.length); const b = gzipSync(Buffer.concat([f.subarray(0, 4), size, head, f.subarray(8 + n)])); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
    const r = new MapReader({ file: (p, fresh) => (p === CORE && !fresh ? old() : file(p)), make: hand(worker()) }), map = await r.open(FIRST); expect(ground(map)).toEqual(ground(await new MapReader({ file, make: hand(worker()) }).open(FIRST)));
    // Already under way: nothing that does not fit is put in, and the page is told.
    let told = 0; const late = new MapReader({ file: (p) => (FIRST.some((k) => pieceName(k, GRID) === p) || p === CORE ? file(p) : other(p)), make: hand(worker()), changed: () => { told++; } }); await late.open(FIRST); void late.rest(572, 335); await vi.waitFor(() => expect(told).toBeGreaterThan(0), { timeout: 50_000, interval: 20 }); expect(FIRST.every((k) => late.pieces.has(k))).toBe(true); expect(late.pieces.round(572, 335).filter((k) => late.pieces.has(k))).toHaveLength(FIRST.length);
  }, 60_000);
});
