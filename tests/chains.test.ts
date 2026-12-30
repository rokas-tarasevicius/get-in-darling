import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { FrontFile } from '../src/contracts/front';
import type { SignFile } from '../src/contracts/signs';
import type { SkinFile } from '../src/contracts/skins';
import { parseTile } from '../src/map/tiles';
import { Geo } from '../src/view/city/kit/geo';
import { Rng } from '../src/view/city/kit/rng';
import { buildBuilding } from '../src/view/city/build/building';
import { TextPage } from '../src/view/city/build/shop';
import { branded, bySigns, dressed, named, type NamedUnit } from '../src/view/city/build/signed';
import { chainOf, forget, setBook, type Book } from '../src/view/city/signs/book';
import { readMark } from '../src/view/city/signs/mark';

const SIGNS = 'public/textures/signs/', book = JSON.parse(readFileSync(`${SIGNS}book.json`, 'utf8')) as Book, tile = async (k: string) => { const raw = readFileSync(`public/map/tiles/${k}.blt`); return parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer); };

describe('shop signs', () => {
  it('has a book of chains that is up to date', async () => { const { text } = (await import('../tools/streets/signs/book.mjs' as string)) as { text: () => string }; expect(text() === readFileSync(`${SIGNS}book.json`, 'utf8'), 'run node tools/streets/signs/book.mjs').toBe(true); });
  it('can read every logo: outlines only, and every colour is one of its inks', () => {
    const wrong: string[] = []; for (const [id, c] of Object.entries(book.brands)) for (const m of [c.mark, ...Object.values(c.boards ?? {})]) { if (!m) continue; const s = readFileSync(SIGNS + m.file, 'utf8'), art = readMark(s), drawn = [...s.matchAll(/<(path|circle|ellipse|rect|polygon|polyline|line|text|image|use|linearGradient|style)\b/g)].length; if (!art.shapes.length || art.shapes.length !== drawn) wrong.push(`${id}: ${art.shapes.length} of ${drawn} shapes`); if (art.shapes.some((q) => (q.fill && !m.inks.includes(q.fill)) || (q.stroke && !m.inks.includes(q.stroke)))) wrong.push(`${id}: a colour that is not among its inks`); if (Math.abs(art.box[2] / art.box[3] - m.aspect) > .01) wrong.push(`${id}: the wrong shape`); if (art.shapes.some((q) => q.m.some((v) => !Number.isFinite(v)) || q.n.some((v) => !Number.isFinite(v)))) wrong.push(`${id}: a number that is none`); }
    expect(wrong).toEqual([]);
  });
  it('gives the shops on the map the names they have today, and chains their own fronts', async () => {
    setBook(book); const f = JSON.parse(readFileSync(`${SIGNS}-1_-5.json`, 'utf8')) as SignFile, t = await tile('-1_-5'), signs = bySigns(f), all = f.fronts.reduce((n, q) => n + q.shops.length, 0); let got = 0, chains = 0;
    for (const b of t.buildings) for (const u of named(b, signs).shops as NamedUnit[]) { if (!u.sign) continue; got++; expect(u.name).toBe(u.sign.name); const d = dressed(u.sign, 0, u.to - u.from, 3.8, new Rng(1)); if (!d) continue; chains++; for (const s of d.fascia?.signs ?? []) { expect(s.x1).toBeGreaterThan(s.x0); expect(s.y1).toBeLessThanOrEqual(3.81); } }
    expect(got / all).toBeGreaterThan(.9); expect(chains).toBeGreaterThan(10);
  });
  it('takes a business off the streets when it is on the list', async () => { setBook({ ...book, hide: ['Boots', 'pretamanger'] }); expect(chainOf('Boots')).toBeUndefined(); expect(branded({ x0: 0, x1: 5, name: 'Boots', kind: 'pharmacy' }, 4)).not.toHaveProperty('mark'); setBook(book); expect(chainOf('BOOTS')?.mark).toBeTruthy(); });
  it('takes it off measured walls as well, and the photograph of the sign with it', () => {
    const wall = (building: number, name: string, text: string) => ({ building, edges: [3], length: 6, seen: '2026-06', sure: 1, houses: [{ x0: 0, x1: 6, top: 9, wall: { material: 'red-brick', colour: '#884433' }, storeys: [], things: [{ kind: 'blade', x: 1, y: 3, w: .6, h: .6, text: 'B' }, { kind: 'lamp', x: 2, y: 3, w: .1, h: .1 }], ground: { top: 3.6, shops: [{ x0: 0, x1: 6, name, kind: 'pharmacy', brand: 'boots', fascia: { y0: 3, y1: 3.5, colour: '#112244', signs: [{ text, x0: 1, x1: 3, y0: 3.1, y1: 3.4, colour: '#ffffff' }] } }] } }] });
    const other = { ...wall(2, 'Bootmaker', 'BOOTMAKER') }; delete (other.houses[0].ground.shops[0] as { brand?: string }).brand; const file = { v: 1, tile: '0_0', fronts: [wall(1, 'Boots', 'Boots'), other] } as unknown as FrontFile, skin = { v: 1, tile: '0_0', pages: [], by: ['somebody'], fronts: [1, 2].map((building) => ({ building, edge: 3, of: 'x', patches: [], real: 1, seen: [] })) } as unknown as SkinFile;
    setBook(book); expect(forget(file, skin)).toEqual([file, skin]);
    setBook({ ...book, hide: ['Boots'] }); const [f, s] = forget(file, skin); setBook(book);
    expect(JSON.stringify(f!.fronts[0])).not.toMatch(/boots/i); expect(f!.fronts[0].houses[0].things!.map((t) => t.kind)).toEqual(['lamp']); expect(f!.fronts[1]).toBe(file.fronts[1]); expect(s!.fronts.map((q) => q.building)).toEqual([2]);
  });
  it('can build a whole tile of them, with room for every sign', async () => { setBook(book); const k = '-3_-5', t = await tile(k), signs = bySigns(JSON.parse(readFileSync(`${SIGNS}${k}.json`, 'utf8')) as SignFile), page = new TextPage(0), lib = { byKind: {}, avg: [[.3, .2, .1]] } as never; for (const lod of [2, 1, 0] as const) for (const b of t.buildings) { if (b.hero) continue; const g = new Geo(4096); buildBuilding(g, lod, b, { ox: t.i * 256, oz: t.j * 256, page, glows: [], lib, slot: 1, signs }); for (let i = 0; i < g.nv * 3; i++) if (!Number.isFinite(g.pos[i])) throw new Error(`building ${b.id} has a corner nowhere`); } expect(page.missed).toBe(0); expect(page.jobs.some((j) => j.mark)).toBe(true); });
});
