import { afterEach, describe, expect, it, vi } from 'vitest';

/** Everything the page has handed to a worker, and a way to answer. */
class Hand { static all: Hand[] = []; sent: { id: number; do: string; i?: number; n?: number }[] = []; onmessage: ((e: { data: unknown }) => void) | null = null; onerror = null; constructor() { Hand.all.push(this); } postMessage(m: Hand['sent'][number]): void { this.sent.push(m); } terminate(): void {} done(id: number, ok: unknown = null): void { this.onmessage?.({ data: { id, ok } }); } }
afterEach(() => { vi.unstubAllGlobals(); Hand.all = []; });

describe('jobs for the workers that build streets', () => {
  it('forgets the streets nobody will see, and lets what is wanted now go first', async () => {
    vi.stubGlobal('Worker', Hand); const { Pool } = await import('../../src/view/city/pool'), pool = new Pool(1, Object.assign(async () => undefined, { file: async () => undefined })), hand = Hand.all[0]!;
    let gone = false, soon = 40; const near = (n: number, rank: number | (() => number), live?: () => boolean): Promise<unknown> => pool.ask(0, { do: 'near', i: 0, j: 0, n }, rank, live);
    void near(1, 0); void near(2, 0); const lost = near(3, 5, () => !gone), later = near(4, () => soon), last = near(5, 9); expect(hand.sent.map((j) => j.n)).toEqual([1, 2]); // the one it is at and the next
    gone = true; soon = 6; hand.done(hand.sent[0]!.id); expect(await lost).toBeNull(); expect(hand.sent.map((j) => j.n)).toEqual([1, 2, 4]);
    hand.done(hand.sent[1]!.id); expect(hand.sent.map((j) => j.n)).toEqual([1, 2, 4, 5]); hand.done(hand.sent[2]!.id, 'here'); hand.done(hand.sent[3]!.id); expect(await later).toBe('here'); expect(await last).toBeNull();
  });
  it('hands a piece of the skyline over only with its street here, where no small file stands beside it', async () => {
    vi.stubGlobal('Worker', Hand); const { Pool } = await import('../../src/view/city/pool'); let come!: (b: ArrayBuffer) => void; const held = new Promise<ArrayBuffer>((go) => { come = go; }), asked: string[] = [], soon = (): Promise<void> => new Promise((go) => setTimeout(go));
    const pool = new Pool(1, Object.assign(async () => undefined, { file: (i: number, j: number) => { asked.push(`${i}_${j}`); return held; }, plain: async (i: number) => (i === 9 ? new ArrayBuffer(1) : undefined) })), hand = Hand.all[0]!; // the street is not wanted before the front page is up
    void pool.ask(0, { do: 'plain', i: 3, j: 3, without: [] } as never, 1); void pool.ask(0, { do: 'plain', i: 9, j: 3, without: [] } as never, 2); void pool.ask(0, { do: 'near', i: 0, j: 0, n: 1 }, 5); await soon(); expect(asked).toEqual(['3_3']);
    expect(hand.sent.map((j) => `${j.do} ${j.i}`)).toEqual(['near 0', 'plain 9']); hand.done(hand.sent[0]!.id); come(new ArrayBuffer(1)); await soon(); expect(hand.sent.map((j) => `${j.do} ${j.i}`)).toEqual(['near 0', 'plain 9', 'plain 3']);
  });
});
