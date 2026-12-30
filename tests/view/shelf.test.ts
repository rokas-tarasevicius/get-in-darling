import { expect, it } from 'vitest';
import { Shelf } from '../../src/view/core/packed';

it('keeps packed files for whoever comes back, and lets go of the ones nobody has asked for longest', async () => {
  const asked: string[] = [], s = new Shelf(250, async (u) => { asked.push(u); return new Uint8Array(100).fill(u.charCodeAt(0)).buffer; });
  const [a, b] = await Promise.all([s.get('a'), s.get('a')]); expect(asked).toEqual(['a']); expect(a).not.toBe(b); structuredClone(a, { transfer: [a] }); expect(a.byteLength).toBe(0); expect(new Uint8Array(await s.get('a'))[99]).toBe(97); expect(asked).toEqual(['a']);
  await s.get('b'); await s.get('a'); await s.get('c'); expect(s.bytes).toBe(200); await s.get('a'); expect(asked).toEqual(['a', 'b', 'c']); await s.get('b'); expect(asked).toEqual(['a', 'b', 'c', 'b']);
});
it('forgets a file that did not come, and asks again', async () => { let n = 0; const s = new Shelf(100, async () => { if (!n++) throw new Error('504'); return new ArrayBuffer(4); }); await expect(s.get('x')).rejects.toThrow('504'); expect((await s.get('x')).byteLength).toBe(4); });
