import { describe, expect, it } from 'vitest';
import type { SolidKind, WeatherPreset } from '../../src/contracts';
import { airfield } from '../fixtures/airfield';
import { DEG, MPH, overlapping, testDrive, turnCounter } from '../fixtures/proving';

/** A street with a wall down each side, `left` and `right` metres from the middle of the cab. */
const street = (left: number, right: number, more: [SolidKind, number[]][] = []) => airfield({ solids: [['building', [-left - 1, 300, -left, 300, -left, -300, -left - 1, -300]], ['building', [right, 300, right + 1, 300, right + 1, -300, right, -300]], ...more] });
/** Presses the button at some speed and holds it until the cab is round. */
function press(map: ReturnType<typeof airfield>, mph = 0, weather: WeatherPreset = 'cloudy') {
  const d = testDrive({ map, weather }), r = { seconds: Infinity, bangs: 0, turned: 0, soon: 0, sideways: 0, along: 0, inside: '' }; if (mph) d.reach(mph * MPH);
  const t = turnCounter(d.s), x = d.s.x, z = d.s.z; let round = 0; d.world.on('collision', (e) => { if (e.impulse > 700) r.bangs++; }); d.world.on('savoyTurn', (e) => { r.seconds = e.seconds; });
  for (let i = 0; i < 900 && r.seconds === Infinity; i++) { d.run(1 / 60, { savoy: true }); round = Math.abs(t()) * DEG; if (i === 35) r.soon = round; r.sideways = Math.max(r.sideways, Math.abs(d.s.x - x)); r.along = Math.max(r.along, z - d.s.z); r.inside ||= overlapping(map, d.s) ?? ''; }
  r.turned = round; return r;
}

describe('the Savoy turn, wherever it is asked for', () => {
  it('is the real one, round on its wheels, where there is 7.6 m of road', () => { const r = press(street(2.6, 7)); expect(r).toMatchObject({ bangs: 0, inside: '' }); expect(r.seconds).toBeLessThan(2.5); expect(r.sideways).toBeGreaterThan(2.3); expect(r.turned).toBeGreaterThan(172); });
  it('lets the tail out and still goes round in one between walls 6.4 m apart', () => {
    for (const w of ['cloudy', 'rain', 'snow'] as WeatherPreset[]) { const r = press(street(3.2, 3.2), 0, w); expect(r, w).toMatchObject({ bangs: 0, inside: '' }); expect(r.seconds, w).toBeLessThan(w === 'snow' ? 3.1 : 2.3); expect(r.turned, w).toBeGreaterThan(172); expect(r.sideways, w).toBeLessThan(1); }
  });
  it('answers at once at speed, in a narrow street, and touches nothing', () => {
    for (const mph of [10, 20, 28]) { const r = press(street(3.3, 3.3), mph); expect(r, `${mph} mph`).toMatchObject({ bangs: 0, inside: '' }); expect(r.soon, `${mph} mph`).toBeGreaterThan(35); expect(r.seconds, `${mph} mph`).toBeLessThan(2.4); expect(r.along, `${mph} mph`).toBeLessThan(12); }
  });
  it('goes round between a wall and a parked car', () => { const r = press(street(3.4, 4.6, [['parked', [2.4, -6, 4.3, -6, 4.3, -10.4, 2.4, -10.4]]]), 9); expect(r).toMatchObject({ bangs: 0, inside: '' }); expect(r.seconds).toBeLessThan(2.4); });
  it('rolls on out of an alley too narrow for anything, and turns in the first wide place', () => {
    const map = airfield({ solids: [['building', [-3, 30, -1.8, 30, -1.8, -16, -3, -16]], ['building', [1.8, 30, 3, 30, 3, -16, 1.8, -16]], ['building', [-12, -30, 12, -30, 12, -31, -12, -31]]] }), r = press(map); expect(r).toMatchObject({ bangs: 0, inside: '' }); expect(r.along).toBeGreaterThan(14); expect(r.seconds).toBeLessThan(8); expect(r.turned).toBeGreaterThan(165);
  });
});

describe('a Savoy turn in several goes', () => {
  /** Holds the button until the cab has turned `deg` in all, or for three seconds, and lets go. */
  const setup = (map = airfield({ road: 12 }), steering = 0.7) => { const d = testDrive({ map, assists: { steering } }), t = turnCounter(d.s), r = { count: 0 }; let sum = 0; d.world.on('savoyTurn', () => { r.count++; }); const deg = (): number => Math.abs(sum) * DEG, tick = (): void => { sum = t(); };
    return { d, r, deg, go: (to: number): void => { for (let i = 0; i < 300 && deg() < to; i++) { d.run(1 / 60, { savoy: true }); tick(); } }, pause: (s: number, input: Parameters<typeof d.run>[1] = { brake: 0.3 }): void => { for (let i = 0; i < s * 60; i++) { d.run(1 / 60, typeof input === 'function' ? input(i / 60, d.s) : input); tick(); } } }; };
  it('counts once when the cab faces back, however long one waits in between', () => { for (const s of [0.5, 3, 10]) { const a = setup(); a.go(100); a.pause(s); expect(a.r.count, `${s} s`).toBe(0); a.go(168); a.pause(1); expect(a.r.count, `${s} s`).toBe(1); expect(a.deg()).toBeGreaterThan(160); expect(a.deg()).toBeLessThan(200); a.pause(15); expect(a.r.count).toBe(1); } });
  it('finishes facing back the way it came when it is held to the end the second time', () => { const a = setup(); a.go(100); a.pause(8); a.pause(5, { savoy: true }); expect(a.r.count).toBe(1); expect(a.deg()).toBeGreaterThan(172); expect(a.deg()).toBeLessThan(188); });
  it('counts in three goes, and with the steering help off', () => { const a = setup(); a.go(55); a.pause(4); a.go(110); a.pause(4); a.go(165); a.pause(1); expect(a.r.count).toBe(1); const b = setup(undefined, 0); b.go(100); b.pause(3); b.go(165); b.pause(1); expect(b.r.count).toBe(1); });
  it('counts when the rest is steered by hand', () => { const a = setup(airfield()); a.go(110); a.pause(4, (_t, s) => ({ throttle: s.speed < 3 ? 0.4 : 0, steer: 1 })); expect(a.r.count).toBe(1); });
  it('is forgotten once the cab has driven off', () => { const a = setup(airfield()); a.go(100); a.pause(5, { throttle: 0.6 }); a.pause(3, { brake: 1 }); a.go(150); a.pause(1); expect(a.r.count).toBe(0); });
  it('counts once when the last bit is finished straight after', () => { for (const deg of [115, 125, 130]) { const a = setup(); a.go(deg); a.pause(0.25); a.pause(4, { savoy: true }); a.pause(1); expect(a.r.count, `${deg}`).toBe(1); expect(a.deg(), `${deg}`).toBeGreaterThan(172); expect(a.deg(), `${deg}`).toBeLessThan(188); } });
  it('is over when it is done: the next press is a new turn', () => { const a = setup(); a.pause(4, { savoy: true }); a.pause(1); expect(a.r.count).toBe(1); a.pause(4, { savoy: true }); a.pause(1); expect(a.r.count).toBe(2); });
});
