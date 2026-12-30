import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addressOf, pathAt, rightful, siteOf, sitesOf, tableOf, type Sites } from '../../src/contracts/sites';

const BASE = 'https://cab.example/get-in-darling/', tiles = (JSON.parse(readFileSync('public/map/manifest.json', 'utf8')) as { tiles: { i: number; j: number }[] }).tiles.map((t) => `${t.i}_${t.j}`), page = (t: string, k = 3): string => `textures/skins/${t}-${k}.ktx2`;
const street = (n: number): Sites => tableOf({ 'textures/skins': Array.from({ length: n }, (_, i) => (i ? `streets-${i + 1}` : 'streets')), 'textures/floor': Array.from({ length: n }, (_, i) => (i ? `streets-${i + 1}` : 'streets')), 'audio/voice/': 'voices' });

describe('folders that stand in sites of their own', () => {
  it('reads the table as people write it, and says what is wrong with it', () => {
    expect(tableOf({ 'a/b': 'one', 'c/': ['one', 'https://files.example/x//'], d: ['two'] })).toEqual({ 'a/b/': 'one', 'c/': ['one', 'https://files.example/x/'], 'd/': 'two' });
    expect(() => tableOf({ a: ['one', 'one'] })).toThrow(/twice/); expect(() => tableOf({ a: ['https://x.example/', 'one'] })).toThrow(/before/); expect(() => tableOf({ a: 'some thing' })).toThrow(/name of a site/); expect(() => tableOf({ a: [] })).toThrow();
    expect(() => tableOf(JSON.parse(readFileSync('sites.json', 'utf8')) as Sites)).not.toThrow();
  });
  it('spreads the tiles of London evenly, and everything of one tile stands together', () => {
    for (const n of [2, 3, 4]) { const s = street(n), count: Record<string, number> = {}; for (const t of tiles) { const at = siteOf(page(t), s)!; count[at] = (count[at] ?? 0) + 1; for (const f of [`textures/skins/${t}.json`, `textures/skins/${t}-12-half.ktx2`, `textures/floor/${t}.json`, `textures/floor/${t}-0.ktx2`, `textures/floor/${t}-trust.webp`]) expect(siteOf(f, s), f).toBe(at); } expect(Object.keys(count)).toHaveLength(n); for (const c of Object.values(count)) expect(Math.abs(c / (tiles.length / n) - 1), JSON.stringify(count)).toBeLessThan(.25); }
  });
  it('moves nothing between the sites that were there when another one is added', () => { for (const t of tiles) { const was = siteOf(page(t), street(2)), is = siteOf(page(t), street(3)); if (is !== 'streets-3') expect(is).toBe(was); } });
  it('keeps lists in the first site, and a ride with all its voices together', () => {
    const s = tableOf({ 'textures/skins': ['streets', 'streets-2'], 'audio/voice': ['voices', 'voices-2'] }); for (const f of ['textures/skins/index.json', 'textures/skins/', 'textures/skins/LICENCE.txt']) expect(siteOf(f, s)).toBe('streets'); expect(siteOf('audio/voice/index.json', s)).toBe('voices');
    const rides = Array.from({ length: 40 }, (_, k) => `ride-${k}`), at = (r: string, l: string): string => siteOf(`audio/voice/${r}.${l}.webm`, s)!; for (const r of rides) expect(at(r, 'liam.02b8enu')).toBe(at(r, 'terry.9zz')); expect(new Set(rides.map((r) => at(r, 'x.1'))).size).toBe(2);
    expect(sitesOf('textures/skins/', s)).toEqual(['streets', 'streets-2']); expect(sitesOf('map/', s)).toEqual([]);
  });
  it('finds the address of a file and the file behind an address, beside us and on another host', () => {
    for (const s of [street(1), street(3), tableOf({ 'textures/skins': ['streets', 'https://files.example/get-in-darling'] }), tableOf({ 'textures/skins': 'https://files.example/get-in-darling/' })]) for (const t of tiles.slice(0, 60)) {
      const a = addressOf(BASE, page(t), s); expect(pathAt(BASE, a, s)).toBe(page(t)); expect(a).toMatch(/^https:\/\/(cab\.example\/streets(-\d)?|files\.example\/get-in-darling)\/textures\/skins\//);
      expect(rightful(addressOf(BASE, 'textures/skins/', s) + `${t}-3.ktx2`, s), 'who only knows the folder').toBe(a); expect(pathAt(BASE, addressOf(BASE, 'textures/skins/', s) + `${t}-3.ktx2`, s)).toBe(page(t));
    }
    expect(rightful(`${BASE}map/fronts/0_0.json`, street(3))).toBe(`${BASE}map/fronts/0_0.json`); expect(pathAt(BASE, 'https://files.example/get-in-darling/x', street(3))).toBeNull();
  });
});
