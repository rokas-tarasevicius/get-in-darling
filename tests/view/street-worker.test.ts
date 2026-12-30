import { afterEach, describe, expect, it, vi } from 'vitest';
import { fixtureTile } from '../../src/view/city/fixture';

const settle = (): Promise<void> => new Promise((go) => setTimeout(go, 0));
afterEach(() => { vi.unstubAllGlobals(); });

describe('a worker that builds streets', () => {
  it('does not remember a street that was let go while it was being built', async () => {
    type Said = { id?: number; need?: number; i?: number; j?: number; ok?: { slots?: Uint16Array } | null; error?: string }; const said: Said[] = [], self: { onmessage?: (e: { data: unknown }) => void; postMessage(m: Said): void } = { postMessage: (m) => void said.push(m) }; vi.stubGlobal('self', self); vi.resetModules(); await import('../../src/view/city/build/worker');
    const tell = (data: unknown): void => self.onmessage!({ data }), answer = async (id: number): Promise<Said> => { for (let k = 0; k < 3000; k++) { for (const m of said.splice(0)) { if (m.need !== undefined) tell({ have: m.need, tile: fixtureTile(m.i!, m.j!) ?? undefined }); else if (m.id === id) return m; } await settle(); } throw new Error('No answer'); };
    tell({ id: 2, do: 'tile', i: -2, j: -5, hour: 12 }); tell({ id: 3, do: 'drop', i: -2, j: -5 }); const dropped = await answer(2); expect(dropped).toMatchObject({ ok: null }); expect(dropped.error).toBeUndefined();
    tell({ id: 4, do: 'spill', i: -2, j: -5, hour: 20 }); expect((await answer(4)).ok, 'nothing is left of it').toBeNull();
    tell({ id: 5, do: 'tile', i: -2, j: -5, hour: 12 }); const built = await answer(5); expect(built.error).toBeUndefined(); expect(built.ok).toBeTruthy(); tell({ id: 6, do: 'spill', i: -2, j: -5, hour: 20 }); expect((await answer(6)).ok, 'and one that is wanted is remembered').toBeTruthy();
  });
});
