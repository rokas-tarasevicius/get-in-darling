import { describe, expect, it } from 'vitest';
import { LoopVoice, type Rig } from '../../src/audio/rig';
import { SFX } from '../../src/audio/bank';
import { TrafficSound } from '../../src/audio/traffic';
import type { Desk } from '../../src/audio/mix';
import type { Space } from '../../src/audio/space';
import type { SimWorld, Vehicle } from '../../src/contracts';

/** Just enough of an audio context to count what is started and stopped, and when. */
function stand(): { rig: Rig; clock: { t: number }; started: { name: string; at: number; from: number; stop?: number }[] } {
  const clock = { t: 0 }, started: { name: string; at: number; from: number; stop?: number }[] = [], param = () => ({ value: 0, maxValue: 24000, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} });
  const node = (): Record<string, unknown> => ({ connect: (n: unknown) => n, disconnect() {}, gain: param(), frequency: param(), Q: param(), pan: param() });
  const ctx = { get currentTime() { return clock.t; }, createGain: node, createBiquadFilter: node, createStereoPanner: node, createBufferSource: () => { let row: (typeof started)[number]; return { ...node(), playbackRate: param(), start(at: number, from: number) { row = { name: (this as unknown as { buffer: { name: string } }).buffer.name, at, from }; started.push(row); }, stop(at?: number) { row.stop = at ?? clock.t; } }; } };
  const rig = { ctx, get now() { return clock.t; }, random: () => 0.5, bank: { get: (name: string) => ({ name, sampleRate: 48000, length: 48000 * 60 }), pin() {} } };
  return { rig: rig as unknown as Rig, clock, started };
}

describe('a sound that goes on', () => {
  it('lets the old one out while the next comes in, instead of cutting it off', () => {
    const { rig, clock, started } = stand(), l = new LoopVoice(rig, 'siren/wail', {} as AudioNode); l.set(-20); clock.t = 3; l.name = 'siren/yelp'; l.set(-20);
    expect(started.map((s) => s.name)).toEqual(['siren/wail', 'siren/yelp']); expect(started[0].stop).toBeGreaterThan(3.05); expect(started[1].stop).toBeUndefined();
  });
  it('never lets a crowd go all the way round', () => {
    const { rig, clock, started } = stand(), l = new LoopVoice(rig, 'crowd/few', {} as AudioNode), long = SFX['crowd/few'].d; for (; clock.t < 120; clock.t += 1 / 30) l.set(-40);
    expect(started.length).toBeGreaterThan(8); for (let i = 1; i < started.length; i++) expect(started[i].at - started[i - 1].at).toBeLessThan(long * 0.8);
  });
  it('leaves an engine alone', () => { const { rig, clock, started } = stand(), l = new LoopVoice(rig, 'traffic/diesel', {} as AudioNode); for (; clock.t < 60; clock.t += 1 / 30) l.set(-30); expect(started).toHaveLength(1); });
});

describe('more traffic than can be heard at once', () => {
  it('does not swap one car behind a house for another behind the same house all the time', () => {
    const { rig, clock, started } = stand(), node = rig.ctx.createGain(), desk = { out: { city: node }, echo: { input: node } } as unknown as Desk, sim = { on: () => () => {}, time: 0, map: { busStops: [] }, weather: { wet: 0, snowCover: 0 } } as unknown as SimWorld;
    const cars = Array.from({ length: 6 }, (_, i) => ({ id: 20 + i, kind: 'van', x: 20 + 0.1 * i, z: 0, y: 0, heading: 0, speed: 8, length: 5, width: 2, siren: false, braking: false })) as unknown as Vehicle[]; Object.assign(sim, { vehicles: cars }); Object.assign(rig, { shot: () => null, hold: () => null });
    const sound = new TrafficSound(rig, desk, () => ({ blocked: () => 1 }) as unknown as Space, 3); sound.attach(sim);
    for (; clock.t < 20; clock.t += 1 / 30) sound.update(1 / 30, sim, { x: 0, y: 1, z: 0, heading: 0, vx: 0, vz: 0, inside: 0.1 }, 0);
    // Three vans, each with an engine and its tyres, and nobody else for as long as nothing changes.
    expect(started.length).toBeGreaterThanOrEqual(6); expect(started.length).toBeLessThan(12);
  });
});
