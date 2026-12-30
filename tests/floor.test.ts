import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FLOOR_BLOCK, FLOOR_TRUST, floorUv, type FloorFile, type FloorIndex } from '../src/contracts/floor';
import { parseTile } from '../src/map/tiles';
import { buildGround, signsOf, type GroundOut } from '../src/view/city/build/ground';
import { joined, Laid, type FloorRound } from '../src/view/city/build/laid';
import { K } from '../src/view/city/kit/mats';
import { setPrint } from '../src/view/city/kit/print';

setPrint(JSON.parse(readFileSync('public/textures/city/print.json', 'utf8')));
const KEY = '-2_-4', OX = -512, OZ = -1024, N = FLOOR_TRUST;
/** Every block of the tile on pages of four, as the baker would write them. */
const file: FloorFile = { v: 1, tile: KEY, pages: Array.from({ length: 16 }, (_, k) => ({ file: `${k}`, half: `${k}h` })), trust: 't', by: ['nobody'], seen: ['2026-06'], blocks: Array.from({ length: 64 }, (_, k) => ({ x: OX + (k & 7) * FLOOR_BLOCK, z: OZ + (k >> 3) * FLOOR_BLOCK, page: k >> 2, u: k & 1 ? 1032 : 8, v: k & 2 ? 1032 : 8, real: 1 })) };
const trust = (f: (x: number, z: number) => number): Uint8Array => Uint8Array.from({ length: N * N }, (_, k) => f(OX + ((k % N) + .5) / 2, OZ + (Math.floor(k / N) + .5) / 2));
const raw = readFileSync(`public/map/tiles/${KEY}.blt`), tile = parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), round = (own: Uint8Array | null, next: Uint8Array | null = null): FloorRound => ({ own: own && { file, trust: own }, trust: Array.from({ length: 9 }, (_, k) => (k === 4 ? own : next)), gone: [] }), build = async (t: Uint8Array | null, next: Uint8Array | null = null): Promise<GroundOut> => buildGround(await tile, OX, OZ, undefined, t || next ? round(t, next) : null);
/** Material and flag of every triangle of what lies on the ground. */
const triangles = (g: GroundOut): { mat: number; iron: number; gives: number[] }[] => { const d = g.decal.out(), o = []; for (let i = 0; i < d.index.length; i += 3) o.push({ mat: d.aMat[d.index[i]! * 4]!, iron: d.aExt[d.index[i]! * 4]!, gives: [0, 1, 2].map((k) => d.aSkin?.[d.index[i + k]! * 2] ?? 0) }); return o; };

describe('the photographed road', () => {
  it('changes nothing where there is none', async () => { const a = await build(null), b = await build(trust(() => 0)); expect(a.laid).toBeNull(); expect(triangles(b).every((t) => !t.gives.some(Boolean))).toBe(true); expect(b.decal.out().position).toEqual(a.decal.out().position); expect(b.laid!.map.every((v) => v === 0)).toBe(true); expect(b.laid!.blocks).toHaveLength(0); });
  it('takes the place of every line and word on the road when all of it is seen, and nothing on the pavement', async () => {
    const all = triangles(await build(trust(() => 255))), paint = all.filter((t) => t.mat === K.PAINT); expect(paint.length).toBeGreaterThan(500); expect(paint.filter((t) => t.gives[0]).length / paint.length).toBeGreaterThan(.95); const covers = all.filter((t) => t.mat === K.PRINT && t.iron); expect(covers.some((t) => t.gives[0])).toBe(true); expect(covers.some((t) => !t.gives[0])).toBe(true);
  });
  it('leaves nothing half there: a triangle goes or stays as one', async () => { const half = triangles(await build(trust((x, z) => (Math.sin(x / 9) + Math.cos(z / 7) > 0 ? 255 : 0)))); expect(half.some((t) => t.gives[0])).toBe(true); expect(half.some((t) => !t.gives[0])).toBe(true); expect(half.every((t) => t.gives.every((g) => g === t.gives[0]))).toBe(true); });
  it('knows what lies next door, where lines run on past the edge of their tile', async () => {
    const full = trust(() => 255), out = (g: GroundOut): number[] => { const d = g.decal.out(), o: number[] = []; for (let v = 0; v < d.position.length / 3; v++) if (d.aMat[v * 4] === K.PAINT && (d.position[v * 3]! < -3 || d.position[v * 3]! > 259 || d.position[v * 3 + 2]! < -3 || d.position[v * 3 + 2]! > 259)) o.push(d.aSkin?.[v * 2] ?? 0); return o; };
    const beside = await build(null, full), all = await build(full, full), inside = triangles(beside).filter((t) => t.mat === K.PAINT); expect(beside.laid).toBeNull(); expect(inside.filter((t) => t.gives[0]).length).toBeLessThan(inside.length * .2); expect(out(all).length).toBeGreaterThan(4); expect(out(all).every(Boolean)).toBe(true); expect(out(beside).every(Boolean)).toBe(true);
  });
  it('leaves out the marks that the photograph shows a little further on, and nothing else that begins there', async () => {
    const t = await tile, words = t.marks.filter((m) => m.kind === 'text' || m.kind === 'arrow'), r = (n: number): number => Math.round(n * 10) / 10, gone = words.map((m): [number, number] => [r(m.pts[0]!), r(m.pts[2]!)]); expect(words.length).toBeGreaterThan(3);
    const l = new Laid({ ...round(trust(() => 0)), gone }, OX, OZ); expect(words.every((m) => l.gone(m))).toBe(true); const line = { ...words[0]!, kind: 'edge' as const }; expect(l.gone(line)).toBe(false); expect(t.marks.filter((m) => m.kind === 'lane' && l.gone(m))).toHaveLength(0);
  });
  it('takes the strokes of a bicycle for one sign', async () => {
    const bikes = signsOf((await tile).marks).filter((g) => g.length > 1); expect(bikes.filter((g) => g.length === 8).length).toBeGreaterThan(2); const x = -289.6, z = -975.9, at = bikes.find((g) => g.some((m) => Math.hypot(m.pts[0]! - x, m.pts[2]! - z) < 1))!; expect(at).toHaveLength(8);
    /** Flags of the paint within half a metre of it. */ const near = (g: GroundOut): number[] => { const d = g.decal.out(), o: number[] = []; for (let v = 0; v < d.position.length / 3; v++) if (d.aMat[v * 4] === K.PAINT && Math.hypot(d.position[v * 3]! + OX - x, d.position[v * 3 + 2]! + OZ - z) < .5) o.push(d.aSkin?.[v * 2] ?? 0); return o; };
    const drawn = near(await build(null)).length; expect(drawn).toBeGreaterThan(20); const under = near(await build(trust(() => 255))); expect(under).toHaveLength(drawn); expect(under.every(Boolean)).toBe(true);
    expect(near(await build(trust((a) => (a < x ? 255 : 0))))).toHaveLength(0); expect(near(await build(trust((a) => (a < x - 12 ? 255 : 0))))).toHaveLength(drawn);
  });
  it('decides about a word as a whole, and clears the photograph under one that stays', () => {
    const half = new Laid(round(trust((x) => (x < -400 ? 255 : 0))), OX, OZ); expect(half.sign(-405, -900, 0, 1, 1.6, 3)).toBe(true); expect(half.sign(-398, -900, 0, 1, 1.6, 3)).toBe(false); expect(half.sign(-399.6, -950, 0, 1, 1.6, 3)).toBe(false);
    const { map } = half.out(() => 20)!, at = (x: number, z: number): number => map[Math.floor((z - OZ) * 2) * N + Math.floor((x - OX) * 2)]!; expect(at(-400.8, -950)).toBeLessThan(128); expect(at(-400.8, -960)).toBe(255); expect(at(-398, -960)).toBeGreaterThan(30); expect(at(-398, -960)).toBeLessThan(128); expect(at(-380, -960)).toBe(0);
  });
  it('leaves out a small piece that lies by itself, and keeps one that goes on next door', () => {
    const lone = joined(round(trust((x, z) => (x > -400 && x < -385 && z > -900 && z < -890 ? 255 : 0)))); expect(lone.own!.trust.some(Boolean)).toBe(false); expect(lone.trust[4]).toBe(lone.own!.trust);
    const street = round(trust((x, z) => (z > -900 && z < -890 ? 255 : 0))); expect(joined(street)).toBe(street);
    const edge = trust((x, z) => (x < OX + 10 && z > -900 && z < -890 ? 255 : 0)), west = trust((x, z) => (z > -900 && z < -890 ? 255 : 0)), f: FloorRound = { ...round(edge), trust: Array.from({ length: 9 }, (_, k) => (k === 4 ? edge : k === 1 ? west : null)) }; expect(joined(f).own!.trust).toBe(edge); expect(joined({ ...f, trust: f.trust.map((t, k) => (k === 1 ? null : t)) }).own!.trust.some(Boolean)).toBe(false);
  });
  it('lies at the height of the road, block by block', async () => { const g = await build(trust(() => 255)); expect(g.laid!.blocks.length).toBeGreaterThan(50); for (const b of g.laid!.blocks) { const h = g.index.at(b.x + 16, b.z + 16); if (h) expect(Math.abs(h.y - b.y)).toBeLessThan(4); expect(b.at).toBeGreaterThanOrEqual(0); expect(b.at).toBeLessThan(4); } });
  it('finds a point of the world on its page', () => { const b = file.blocks[3]!; expect(floorUv(b, b.x, b.z)).toEqual([1032 / 2048, 1032 / 2048]); expect(floorUv(b, b.x + 32, b.z)[0]).toBeCloseTo(2040 / 2048, 6); });
  it('is named in the index, and the index names nothing else', () => { const dir = 'public/textures/floor'; if (!existsSync(`${dir}/index.json`)) return; const i = JSON.parse(readFileSync(`${dir}/index.json`, 'utf8')) as FloorIndex; expect([...i.tiles].sort()).toEqual(readdirSync(dir).filter((f) => /^-?\d+_-?\d+\.json$/.test(f)).map((f) => f.slice(0, -5)).sort()); });
});
