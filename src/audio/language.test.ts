import { describe, expect, it, vi } from 'vitest';
import type { Radio } from './radio';
import { RadioSilence, silence } from './language';
import { openVoices } from './voice';

function parameter() {
  const events: number[][] = [];
  const at = (v: number, t: number) => events.push([v, t]);
  const gain = { cancelScheduledValues: vi.fn(() => { events.length = 0; }), setValueAtTime: at, linearRampToValueAtTime: at };
  return { events, gain: gain as unknown as AudioParam };
}

describe('language setting', () => {
  it('keeps the recorded markers and tells the radio how the callers were mixed', async () => {
    const clips = { line: { s: 4, m: '', x: [[0.3, 1.2]] }, 'line-clean': { s: 2, m: '' } };
    vi.stubGlobal('fetch', async () => Response.json({ clips }));
    try {
      const bank = await openVoices('test/');
      expect(bank.gaps?.('line')).toEqual(clips.line.x);
      expect(bank.seconds('line-clean')).toBe(2);
      expect(bank.phoned).toBe(true);
    } finally { vi.unstubAllGlobals(); }
  });
  it('asks for the list of recordings again when the connection drops, and not when there is none', async () => {
    vi.useFakeTimers(); let answers: (() => Response)[] = []; let asked = 0;
    const lost = (): Response => { throw new TypeError('Failed to fetch'); };
    vi.stubGlobal('fetch', async () => { asked++; return answers.shift()!(); });
    try {
      answers = [lost, () => new Response('', { status: 502 }), () => Response.json({ clips: { line: { s: 4, m: '' } } })];
      const bank = await openVoices('test/'); expect(bank.seconds('line')).toBeNull();
      await vi.advanceTimersByTimeAsync(4000); expect([asked, bank.seconds('line')]).toEqual([2, null]);
      await vi.advanceTimersByTimeAsync(8000); expect([asked, bank.seconds('line')]).toEqual([3, 4]);
      await vi.advanceTimersByTimeAsync(300_000); expect(asked).toBe(3);
      answers = [() => new Response('', { status: 404 })]; await openVoices('test/');
      await vi.advanceTimersByTimeAsync(300_000); expect(asked).toBe(4);
    } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
  });
  it('stays shut when resuming inside a word and merges close or overlapping windows', () => {
    const { gain, events } = parameter();
    silence(gain, 2, [[4, 5], [0, 1], [1.5, 2.2], [2.21, 2.8], [2.6, 3]]);
    expect(events).toEqual([[0, 2], [0, 3], [1, 3.008], [1, 3.992], [0, 4], [0, 5], [1, 5.008]]);
    silence(gain, 2.1, []);
    expect(events).toEqual([[1, 2.1]]);
  });
  it('follows the radio clock after a pause and drops the schedule on tuning away', () => {
    const { gain, events } = parameter();
    const context = { currentTime: 10, createGain: () => ({ context, connect() {}, gain }) };
    const mask = new RadioSilence({ context } as unknown as AudioNode);
    const cue = (cleanId?: string) => ({ at: 3, step: { kind: 'line', line: { id: 'line', cleanId } } });
    const order = [{ kind: 'talk', cues: [cue(), { ...cue('alternate'), at: 5 }] }];
    const radio = { state: { on: true }, player: { time: 1, order } } as unknown as Radio;
    const update = () => mask.update(radio, () => [[0.5, 1]]);
    update(); update();
    expect(gain.cancelScheduledValues).toHaveBeenCalledTimes(1);
    expect(events.filter(([v]) => !v)).toEqual([[0, 12.5], [0, 13.03]]);
    context.currentTime = 13; update();
    expect(events).toContainEqual([0, 15.5]);
    order.length = 0; update();
    expect(events).toEqual([[1, 13]]);
  });
});
