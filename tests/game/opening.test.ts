/** The first minutes of a new game, on the real map: a dry morning on Westminster Bridge, somebody ahead with an arm out, and then the evening. */
import { describe, expect, it } from 'vitest';
import { NO_INPUT } from '../../src/contracts';
import { GameController, FRONT, atOpening, page } from '../../src/game';
import { chapter, forecast } from '../../src/game/calendar';
import { FIRST_FARE } from '../../src/game/hails';
import { loadSimMap } from '../../src/map';
import { createSimWorld } from '../../src/sim/world';
import { fileSource } from '../../src/map/node';
import { libraryOf, readContent } from '../../tools/story/files';

const map = await loadSimMap(fileSource('public/map')), library = libraryOf(readContent());
const make = (m = new Map<string, string>()): GameController => new GameController({ world: createSimWorld({ map, seed: 5 }), library, seed: 5, storage: { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) } });

describe('the first day', () => {
  it('shows the cab in front of Big Ben and starts across the road, in the sun', () => {
    const g = make(); g.rehearse(); expect(atOpening(g.world.cab, FRONT)).toBe(true); expect(g.world.weather).toMatchObject({ preset: 'clear', rain: 0, wet: 0 });
    g.newGame(5); expect(atOpening(g.world.cab)).toBe(true); expect(g.view.state.clock).toMatchObject({ month: 1, day: 8, text: '10:05' }); expect(g.world.weather.preset).toBe('clear');
  });
  it.each([1, 2, 3, 4, 5, 6])('has the first fare ahead, on our side of the road, with somewhere to go (%i)', (seed) => {
    const g = make(); g.newGame(seed); const o = g.inside.stand.early!, { cab } = g.world, from = o.plan.from; expect(o.plan.script!.ride.id).toBe(FIRST_FARE); expect(o.plan.to).toBe('embankment-tube');
    expect(cab.x - from.x).toBeGreaterThan(100); expect(cab.x - from.x).toBeLessThan(200); expect(Math.cos(from.heading - cab.heading)).toBeGreaterThan(0.95); expect(g.view.state.nav.route).toBeNull();
  });
  it('goes on to the evening after it, and to the way there if nobody stops for him', () => {
    const g = make(); g.newGame(5); g.inside.stand.drop(g.inside.stand.early!); for (let i = 0; i < 30; i++) g.tick(NO_INPUT); expect(g.view.state.nav).toMatchObject({ purpose: 'pickup' }); expect(g.view.state.nav.metres).toBeGreaterThan(1500);
    g.later(); expect(g.view.state.clock).toMatchObject({ day: 8 }); expect(g.view.state.clock.minutes).toBeGreaterThan(19 * 60); expect(g.world.weather.rain).toBe(0);
  });
  it('is saved and carried on where it was', () => { const m = new Map<string, string>(), g = make(m); g.newGame(5); g.save(); const b = make(m); b.resume(); expect(b.view.state.clock.text).toBe('10:05'); expect(b.inside.stand.early).not.toBeNull(); expect(b.world.weather.preset).toBe('clear'); });
  it('is called a day while it is one, on the front page and in a pause, and a night after that', () => {
    const g = make(); g.newGame(5); g.save(); expect(page.shiftOf(g.view.state).shift).toBe('day'); expect(page.savesOf(g)[0].shift).toBe('day');
    g.inside.stand.drop(g.inside.stand.early!); for (let i = 0; i < 30; i++) g.tick(NO_INPUT); g.later(); g.save(); expect(page.shiftOf(g.view.state).shift).toBe('night'); expect(page.savesOf(g)[0].shift).toBe('night');
  });
  it('starts a cruise from there facing the tower', () => { const g = make(); g.startCruise({ month: 6, minutes: 1050, weather: 'clear', at: 'westminster-bridge' }); expect(atOpening(g.world.cab)).toBe(true); });
});
it('rains in January when Mr Prewitt says so, and not before', () => {
  const c = chapter(1, 'night'), at = (h: number, m: number): string => forecast(c, h * 60 + m); expect([at(10, 5), at(19, 20), at(21, 0), at(23, 40), at(25, 52)]).toEqual(['clear', 'clear', 'clear', 'rain', 'drizzle']);
  const april = chapter(4, 'day'); expect([forecast(april, 660), forecast(april, 880), forecast(april, 1000)]).toEqual(['clear', 'drizzle', 'clear']);
});
