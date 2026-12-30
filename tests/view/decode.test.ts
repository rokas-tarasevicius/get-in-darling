import { describe, expect, it } from 'vitest';
import { Decoder } from '../../src/view/core/decode';

type Hand = { got: { id: number }[]; gone: boolean; postMessage(m: { id: number }): void; terminate(): void; onmessage: ((e: { data: { id: number; m: unknown } }) => void) | null; onerror: ((e: { preventDefault(): void }) => void) | null };
const crew = () => { const all: Hand[] = []; return { all, make: () => { const h: Hand = { got: [], gone: false, postMessage: (m) => void h.got.push(m), terminate: () => { h.gone = true; }, onmessage: null, onerror: null }; all.push(h); return h as never; } }; };
const picture = (name: string) => ({ name, close: () => undefined }) as unknown as ImageBitmap, blob = {} as Blob, here = async (): Promise<ImageBitmap> => picture('here');

describe('unpacking pictures away from the main thread', () => {
  it('shares them out between two workers', async () => {
    const c = crew(), d = new Decoder(true, c.make, here), a = d.open(blob, {}), b = d.open(blob, {}); expect(c.all.map((h) => h.got.length)).toEqual([1, 1]);
    c.all[1].onmessage!({ data: { id: c.all[1].got[0].id, m: picture('two') } }); c.all[0].onmessage!({ data: { id: c.all[0].got[0].id, m: picture('one') } }); expect([await a, await b]).toMatchObject([{ name: 'one' }, { name: 'two' }]);
  });
  it('does the work here when a worker will not start, and says null for a broken picture', async () => {
    const c = crew(), d = new Decoder(true, c.make, here), a = d.open(blob, {}); c.all[0].onerror!({ preventDefault: () => undefined }); expect(await a).toMatchObject({ name: 'here' }); expect(c.all.every((h) => h.gone)).toBe(true); expect(await d.open(blob, {})).toMatchObject({ name: 'here' });
    expect(await new Decoder(false, undefined, () => Promise.reject(new Error('not a picture'))).open(blob, {})).toBeNull();
  });
  it('leaves nobody waiting when it is closed', async () => { const c = crew(), d = new Decoder(true, c.make, here), a = d.open(blob, {}); d.dispose(); expect(await a).toBeNull(); });
});
