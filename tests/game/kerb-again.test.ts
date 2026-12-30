/** What a player finds again after closing the page at the wrong moment, and when the next booking is. */
import { describe, expect, it } from 'vitest';
import { GameController } from '../../src/game';
import { addsUp } from '../../src/game/fare';
import { FIRST_FARE, spotAt } from '../../src/game/hails';
import { createGhostWorld } from '../../tools/bot/ghost';
import { libraryOf, readContent } from '../../tools/story/files';
import { gridMap } from '../fixtures/gridMap';

const map = gridMap(), library = libraryOf(readContent());
class Memory { m = new Map<string, string>(); get(k: string): string | null { return this.m.get(k) ?? null; } set(k: string, v: string): void { this.m.set(k, v); } remove(k: string): void { this.m.delete(k); } }
const make = (m: Memory): GameController => new GameController({ world: createGhostWorld({ map, seed: 3, rough: 0 }), library, storage: m, seed: 3 });
const night = { month: 1, half: 'night' as const, minutes: 1140, weekday: 5, weather: 'rain', flags: {} };
const beside = (g: GameController, s: { x: number; z: number; heading: number }): void => g.world.placeCab(s.x + Math.cos(s.heading) * 2.1, s.z + Math.sin(s.heading) * 2.1, s.heading);
const until = (g: GameController, seconds: number, ok: () => boolean): boolean => { for (let i = 0; i < seconds * 60; i++) { g.tick(); if (ok()) return true; } return false; };

describe('closing the page while somebody gets in', () => {
  it('finds a street fare at the same kerb, and they get in again', () => {
    const m = new Memory(), g = make(m); g.newGame(1); g.inside.stand.clear(); const o = g.inside.stand.plant(spotAt(map.place('theatre')), g.inside.life, night, FIRST_FARE)!; beside(g, o.plan.from);
    expect(until(g, 6, () => g.view.state.fare?.phase === 'boarding')).toBe(true); for (let i = 0; i < 40; i++) g.tick(); expect(g.view.state.prompt).toBe('Hold it there'); g.pause(true);
    const back = make(m); back.resume(); expect(back.view.state.fare).toBeNull(); expect(back.inside.stand.offers.map((x) => x.plan.people)).toEqual([['aj']]); expect(back.world.peds.some((p) => p.character === 'aj' && p.hailing)).toBe(true); expect(back.inside.waiting).not.toBeNull();
    expect(until(back, 20, () => back.view.state.fare?.phase === 'riding')).toBe(true); expect(back.view.state.fare).toMatchObject({ kind: 'street', people: ['aj'] });
  });
  it('and one that was still waving', () => {
    const m = new Memory(), g = make(m); g.newGame(1); g.inside.stand.clear(); const o = g.inside.stand.plant(spotAt(map.place('theatre')), g.inside.life, night, FIRST_FARE)!; g.save();
    const back = make(m); back.resume(); expect(back.inside.stand.offers).toHaveLength(1); expect(back.inside.stand.offers[0].plan).toMatchObject({ to: o.plan.to, people: ['aj'] });
  });
  it('finds a booking at its own kerb', () => {
    const m = new Memory(), g = make(m); g.newGame(1); g.inside.stand.clear(); const id = g.inside.waiting!.id; beside(g, g.inside.waiting!.plan.from); expect(until(g, 6, () => g.view.state.fare?.phase === 'boarding')).toBe(true); g.save();
    const back = make(m); back.resume(); expect(back.inside.waiting!.id).toBe(id); expect(until(back, 20, () => back.view.state.fare?.phase === 'riding')).toBe(true); expect(back.view.state.fare!.kind).toBe('story');
  });
});

describe('the next booking', () => {
  const clock = (t: string): number => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  it.each(['19:05', '19:18', '19:23', '19:29', '20:10'])('is never over already when the empty road has been skipped at %s', (now) => {
    const m = new Memory(), g = make(m); g.newGame(1); g.inside.stand.clear(); const f = g.inside.waiting!, from = f.plan.from, far = [...map.places].sort((a, b) => Math.hypot(b.stop.x - from.x, b.stop.z - from.z) - Math.hypot(a.stop.x - from.x, a.stop.z - from.z))[0]; g.world.placeCab(far.stop.x, far.stop.z, far.stop.heading); g.world.setClock({ minutes: clock(now) }); for (let i = 0; i < 8; i++) g.tick();
    expect(g.view.state.shift!.next).toMatchObject({ who: 'Fergal Dunne', late: clock(now) >= 1160 }); expect(g.view.state.canSkip).toBe(true); g.later();
    const at = g.view.state.clock.minutes, next = g.view.state.shift!.next!; expect(clock(next.time) - at).toBeGreaterThanOrEqual(2); expect(clock(next.time) - at).toBeLessThan(25); expect(next.late).toBe(false); expect(at).toBeGreaterThan(clock(now));
    const back = make(m); back.resume(); expect(back.view.state.shift!.next!.time).toBe(next.time);
    for (let i = 0; i < 60 * 60 * 6 && !g.view.state.shift!.next!.late; i++) g.tick(); expect(g.view.state.shift!.next!.late).toBe(true);
  });
});

it('prints a sum under the tip that can be followed', () => {
  expect(addsUp(350, 350)).toEqual([]); expect(addsUp(-450, 0)).toEqual([{ text: 'comes to -4.50, so no tip for that', pence: 0 }]); expect(addsUp(2290, 2300)).toEqual([{ text: 'rounded up', pence: 10 }]); expect(addsUp(20, 0)).toEqual([{ text: 'rounded down', pence: -20 }]);
});
