import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openStorage } from '../../src/app/storage';
import { Tabs, type Wire } from '../../src/app/tabs';
import { GameController } from '../../src/game';
import { emptyLibrary } from '../../src/story';
import { createGhostWorld } from '../../tools/bot/ghost';
import { gridMap } from '../fixtures/gridMap';

/** A street full of tabs. What one says, all the others hear, unless they are asleep: then they hear it when they wake. */
class Street {
  readonly all: { wire: Wire; asleep: boolean; missed: unknown[] }[] = [];
  open(): { wire: Wire; asleep: boolean; missed: unknown[] } {
    const me: { wire: Wire; asleep: boolean; missed: unknown[] } = { asleep: false, missed: [], wire: { onmessage: null, close: () => void this.all.splice(this.all.indexOf(me), 1), postMessage: (v) => { for (const t of this.all) if (t !== me) { if (t.asleep) t.missed.push(v); else t.wire.onmessage?.({ data: v } as MessageEvent); } } } };
    this.all.push(me); return me;
  }
  wake(t: { wire: Wire; asleep: boolean; missed: unknown[] }): void { t.asleep = false; for (const v of t.missed.splice(0)) t.wire.onmessage?.({ data: v } as MessageEvent); }
}
const tab = (s: Street, id: string) => { const line = s.open(), gave: boolean[] = [], tabs = new Tabs({ wire: line.wire, id, giveUp: (w) => void gave.push(w) }); return { line, gave, tabs }; };

describe('two tabs and one log book', () => {
  beforeEach(() => void vi.useFakeTimers()); afterEach(() => void vi.useRealTimers());
  it('a new tab knows that another one is driving, and when it stops', () => {
    const s = new Street(), a = tab(s, 'a'), early = tab(s, 'e'); a.tabs.drive(true); const b = tab(s, 'b'); expect([early.tabs.elsewhere, b.tabs.elsewhere, a.tabs.elsewhere]).toEqual([true, true, false]);
    a.tabs.drive(false); expect([early.tabs.elsewhere, b.tabs.elsewhere]).toEqual([false, false]); a.tabs.drive(true); a.tabs.close(); expect(b.tabs.elsewhere).toBe(false);
  });
  it('the cab goes to whoever asks for it, after the other has written it all down', async () => {
    const s = new Street(), a = tab(s, 'a'); a.tabs.drive(true); const b = tab(s, 'b'); let got = false; const p = b.tabs.take().then(() => { got = true; }); await p; expect(got).toBe(true);
    expect(a.gave).toEqual([true]); expect(a.tabs.over).toBe(true); expect(b.tabs.elsewhere).toBe(false); b.tabs.drive(true); a.tabs.drive(true); expect(b.gave).toEqual([]);
    // And back again: that page has been loaded anew by then.
    const c = tab(s, 'c'); expect(c.tabs.elsewhere).toBe(true); await c.tabs.take(); expect(b.gave).toEqual([true]);
  });
  it('does not wait for a tab that has crashed, and one that slept through it writes nothing when it wakes', async () => {
    const s = new Street(), a = tab(s, 'a'); a.tabs.drive(true); const b = tab(s, 'b'); a.line.asleep = true; let got = false; void b.tabs.take().then(() => { got = true; });
    await vi.advanceTimersByTimeAsync(400); expect(got).toBe(false); await vi.advanceTimersByTimeAsync(600); expect(got).toBe(true); b.tabs.drive(true); await vi.advanceTimersByTimeAsync(60000); s.wake(a.line); expect(a.gave).toEqual([false]); expect(b.gave).toEqual([]);
  });
  it('the tab the player is in keeps the cab when one wakes up that was left driving in the background', async () => {
    for (const [old, now] of [['a', 'b'], ['b', 'a']] as const) { const s = new Street(), o = tab(s, old); o.tabs.drive(true); o.line.asleep = true; await vi.advanceTimersByTimeAsync(5000); const n = tab(s, now); expect(n.tabs.elsewhere).toBe(false); n.tabs.drive(true); await vi.advanceTimersByTimeAsync(5000); s.wake(o.line); expect(o.gave).toEqual([false]); expect(n.gave).toEqual([]); expect(n.tabs.elsewhere).toBe(false); }
  });
  it('one gives way if both set off at once', () => {
    const s = new Street(), a = tab(s, 'a'), b = tab(s, 'b'); a.line.asleep = b.line.asleep = true; a.tabs.drive(true); b.tabs.drive(true); s.wake(a.line); s.wake(b.line); expect([a.gave.length, b.gave.length]).toEqual([1, 0]);
  });
});

describe('the log book', () => {
  const box = (full = false) => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (full) throw new Error('QuotaExceededError'); m.set(k, v); }, removeItem: (k: string) => void m.delete(k) }; };
  const map = gridMap(), game = (storage: ReturnType<typeof openStorage>) => new GameController({ world: createGhostWorld({ map, seed: 3, rough: 0 }), library: emptyLibrary(), storage, seed: 3 });
  it('is never written in again once it has been given away', () => { const b = box(), k = openStorage(() => b); k.set('x', '1'); k.close(); k.set('x', '2'); k.remove('x'); expect(b.m.get('x')).toBe('1'); expect(k.get('x')).toBe('1'); });
  it('lasts for the visit where the browser keeps nothing', () => { for (const find of [() => { throw new Error('SecurityError'); }, () => null, () => undefined]) { const k = openStorage(find as never); expect(k.kept).toBe(false); k.set('x', '1'); expect(k.get('x')).toBe('1'); } });
  it('says when it is full, still drives, and takes it back when there is room', () => {
    const b = box(true), g = game(openStorage(() => b)); g.newGame(1); expect(g.save()).toBe(false); expect(g.view.state.saveNotice).toBe('full'); g.tick(); expect(g.view.state.phase).toBe('driving');
    b.setItem = (k, v) => void b.m.set(k, v); expect(g.save()).toBe(true); expect(g.view.state.saveNotice).toBe('');
  });
  it('is read again on the front page after another tab has driven', () => {
    const b = box(), here = game(openStorage(() => b)), there = game(openStorage(() => b)); expect(here.view.state.canResume).toBe(false);
    there.newGame(5); there.tick(); there.save(); there.save(); here.reread(); expect(here.view.state.canResume).toBe(true); expect(here.saves()[0]).toMatchObject({ slot: 'auto', plate: there.saves()[0].plate });
    here.resume(); expect(here.view.state.phase).toBe('driving'); const was = here.inside.life; here.reread(); expect(here.inside.life).toBe(was); // not while driving
  });
  it('is empty here too when the other tab has scrapped the cab', () => { const b = box(), one = game(openStorage(() => b)); one.newGame(5); one.save(); one.quit(); const two = game(openStorage(() => b)); expect(two.view.state.canResume).toBe(true); one.erase('auto'); two.reread(); expect(two.view.state.canResume).toBe(false); expect(two.saves()).toEqual([]); });
});
