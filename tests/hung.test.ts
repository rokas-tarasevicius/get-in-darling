import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { TileData } from '../src/contracts/tile';
import { parseTile } from '../src/map/tiles';
import { deck, hung, lift, strips, underside } from '../src/view/city/build/hung';
import { Geo } from '../src/view/city/kit/geo';
import type { Found } from '../src/view/city/walls/runs';
import { underCover } from '../src/view/city/walls/shade';

/** The deck of the Barbican over Beech Street. */
let t: TileData; beforeAll(async () => { const raw = readFileSync('public/map/tiles/8_-8.blt'); t = await parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer); });
const over = () => t.buildings.find((b) => b.id === 338520810)!;

describe('buildings over a street', () => {
  it('have an underside and lights, and nothing of them hangs down into the street', () => {
    const b = over(); expect(hung(b)).toBe(true); expect(lift(b).down).toBe(-2.5); const g = new Geo(4096); g.slot(1); expect(deck(g, b, 0, 0)).toBe(true); underside(g, 0, b, 0, 0); const o = g.out(); let low = 1e9, down = 0;
    for (let i = 1; i < o.position.length; i += 3) low = Math.min(low, o.position[i]!);
    for (let i = 0; i < o.index.length; i += 3) { const [p, q, r] = [0, 1, 2].map((k) => o.index[i + k]! * 3) as [number, number, number], P = o.position, ny = (P[q + 2]! - P[p + 2]!) * (P[r]! - P[p]!) - (P[q]! - P[p]!) * (P[r + 2]! - P[p + 2]!); if (ny < 0) down -= ny / 2; }
    expect(low).toBeGreaterThan(b.base - .5); expect(down).toBeGreaterThan(3500); expect(strips(b).length).toBeGreaterThan(40);
  });
  it('are no attic: what a card puts on top of a house has its windows and its roof', () => {
    const b = { ...over(), base: 27, eaves: 29.1, ridge: 33.5, card: { look: { kind: 'windows' } } } as never; expect(deck(new Geo(64), b, 0, 0)).toBe(false);
  });
  it('keep the sky and the rain off the street', () => {
    const b = over(), l = strips(b)[20]!, vis = new Uint8Array(64 * 64 * 16 * 4).fill(255), found = { under: { tris: [] }, runs: [] } as unknown as Found, o = underCover(vis, t, found, [{ ring: b.rings[0]!, base: b.base, lit: true }], () => b.base - 5.2);
    const at = (x: number, z: number, y: number): number => o[(Math.floor((y - .5) / 4) * 4096 + Math.floor((z - t.j * 256) / 4) * 64 + Math.floor((x - t.i * 256) / 4)) * 4 + 3]!; expect(at(l.x, l.z, b.base - 4)).toBeLessThan(140); expect(at(l.x, l.z, b.base + 12)).toBe(255);
  });
});
