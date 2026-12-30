import { RGBA_ASTC_4x4_Format } from 'three';
import { expect, it } from 'vitest';
import { SKIN_PAGE } from '../../src/contracts/skins';
import { Wear } from '../../src/view/city/wear';
import type { Worn } from '../../src/view/city/build/worn';

/** A graphics chip that says yes to everything, and a post office that counts. */
const chip = new Proxy({} as Record<string, unknown>, { get: (_, k) => (String(k) === String(k).toUpperCase() ? 1 : () => ({})) });
const nothing = new Proxy({} as Record<string, unknown>, { get: () => () => undefined });
function street(layers: number, pages: number, away = false) {
  const asked: string[] = [], r = { getContext: () => chip, initTexture: () => undefined, state: nothing, properties: { get: () => ({ __webglTexture: {} }) }, capabilities: { getMaxAnisotropy: () => 8 } }, w = new Wear(r as never, { layers, sharp: 22, far: 110 }, '', '');
  // As the baker makes them: the sharpest level alone in the page, the softer ones in its half.
  (w as unknown as { open: unknown }).open = async (f: string) => { asked.push(f); const size = f.endsWith('half') ? SKIN_PAGE / 2 : SKIN_PAGE; return { format: RGBA_ASTC_4x4_Format, mipmaps: Array.from({ length: f.endsWith('half') ? 5 : 1 }, (_, l) => ({ data: new Uint8Array(0), width: size >> l, height: size >> l })) }; };
  // One page every 12 metres along a straight street, each with one wall.
  const worn = { pages: Array.from({ length: pages }, (_, i) => ({ file: `${i}`, half: `${i}-half` })), panels: Array.from({ length: pages }, (_, i) => ({ id: i, x: i * 12 + (away ? 6 : 0), z: 0, y: 0, k: 1, tx: away ? -1 : 1, tz: 0, at: 0, long: 6, shades: [], patches: [{ page: i, x0: 0, x1: 6, y0: 0, y1: 9, u: 0, v: 0, w: 480, h: 720 }] })) } as unknown as Worn;
  w.add('0_0', worn); return { w, asked, stand: async (x: number, seconds: number) => { for (let t = 0; t < seconds; t += 0.1) { w.update(x, 5, 0.1); for (let k = 0; k < 6; k++) await Promise.resolve(); } } };
}

it.each([[5, 30], [2, 30], [12, 40]])('asks for a photograph only when there is room for it: %i layers, %i pages', async (layers, pages) => {
  const s = street(layers, pages); for (let x = 0; x < pages * 12; x += 2) await s.stand(x, 0.3); await s.stand(pages * 6, 6);
  expect(s.asked.length).toBeLessThan(pages * 6); const before = s.asked.length; await s.stand(pages * 6, 30); expect(s.asked.length).toBe(before); const { sharp, halves, waiting } = s.w.stats(); expect(waiting).toBe(0); expect(sharp + halves).toBeGreaterThan(layers === 2 ? 3 : 7); /* with two layers everybody gets a half */ expect(sharp > 0).toBe(layers > 2);
});

it('puts something on every wall that is close before anything gets sharp, and gives a sharp page the softer levels of its half', async () => {
  const s = street(12, 12), put: [n: number, sizes: number[]][] = []; (s.w as unknown as { put: unknown }).put = (_: unknown, n: number, m: { width: number }[]) => put.push([n, m.map((l) => l.width)]); await s.stand(30, 4);
  const first = s.asked.findIndex((f) => !f.endsWith('half')); expect(first).toBeGreaterThanOrEqual(8); /* six pages lie within 60 m, and three are on their way at once */ expect(s.asked.slice(first).some((f) => f === '2')).toBe(true);
  for (const [n, sizes] of put) expect(sizes).toEqual(n === 2 ? [2048, 1024, 512, 256, 128, 64] : [1024, 512, 256, 128, 64]); expect(put.some(([n]) => n === 2)).toBe(true);
});

it('does not send for the houses of the next street, whose backs we see, before we are nearly there', async () => {
  const ours = street(12, 30), theirs = street(12, 30, true); await ours.stand(180, 9); await theirs.stand(180, 9); const far = (l: string[]): number => Math.max(...l.map((f) => Math.abs(parseInt(f) * 12 + 3 - 180)));
  expect(far(ours.asked)).toBeGreaterThan(95); expect(far(theirs.asked)).toBeLessThan(60); expect(theirs.asked.every((f) => f.endsWith('half') || Math.abs(parseInt(f) * 12 + 3 - 180) < 12), 'and nothing sharp').toBe(true);
});
it('on the move sends for what lies ahead, and keeps what has been passed', async () => {
  const s = street(12, 60); for (let x = 200; x < 440; x += 1.2) await s.stand(x, .1); const last = s.asked.slice(-6).map((f) => parseInt(f) * 12); expect(Math.min(...last)).toBeGreaterThan(400); const n = s.asked.length; await s.stand(438, 3); expect(s.asked.slice(n).filter((f) => s.asked.slice(0, n).includes(f))).toEqual([]);
});
it('sends for hardly anything sharp at speed, and for all of it when the cab stops', async () => {
  const drive = async (step: number): Promise<{ sharp: number; s: ReturnType<typeof street> }> => { const s = street(12, 60); s.w.fine = 700; for (let x = 200; x < 440; x += step) await s.stand(x, .1); return { sharp: s.asked.filter((f) => !f.endsWith('half')).length, s }; };
  const slow = await drive(.3), fast = await drive(1.2); expect(slow.sharp).toBeGreaterThan(15); expect(fast.sharp).toBeLessThan(slow.sharp / 3); const n = fast.s.asked.length; await fast.s.stand(438, 5); expect(fast.s.asked.slice(n).filter((f) => !f.endsWith('half')).length).toBeGreaterThan(1);
});
it('gets a page sharp only where the screen shows more than its half has', async () => {
  const sharp = async (fine: number): Promise<number> => { const s = street(12, 30); s.w.fine = fine; await s.stand(183, 9); return s.w.stats().sharp; }; // 80 pixels a metre: at 400 a metre away its half is enough beyond 10 m
  const all = await sharp(Infinity); expect(all).toBeGreaterThan(2); expect(await sharp(5000)).toBe(all); expect(await sharp(400)).toBeLessThan(all); expect(await sharp(400)).toBeGreaterThan(0); expect(await sharp(120)).toBe(0);
});
