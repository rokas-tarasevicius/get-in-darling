/** Bookings with a time on them, and the way to the next one. */
import { describe, expect, it } from 'vitest';
import { NO_INPUT } from '../../src/contracts';
import { GameController, type GameView } from '../../src/game';
import { atMinute, bookingMinute, chapterMinute } from '../../src/game/calendar';
import { Goals } from '../../src/game/goals';
import { waitAt } from '../../src/game/hails';
import type { Senses } from '../../src/game/senses';
import { Trip, legTo, pointAt } from '../../src/game/trip';
import { elapsedMinute } from '../../src/sim/clock';
import { createSimWorld } from '../../src/sim/world';
import { libraryOf, readContent } from '../../tools/story/files';
import { gridMap } from '../fixtures/gridMap';

const library = libraryOf(readContent()), map = gridMap();
const game = () => { const m = new Map<string, string>(); return new GameController({ world: createSimWorld({ map, seed: 3 }), library, storage: { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) }, seed: 3 }); };
const until = (g: GameController, seconds: number, ok: (v: GameView) => boolean) => { for (let i = 0; i < seconds * 60; i++) { g.tick({ ...NO_INPUT, brake: 1 }); if (ok(g.view.state)) return true; } return false; };

describe('just before a booking with a time on it', () => {
  const set = (early: number) => {
    const g = game(); expect(g.startRide('dead-end')).toBe(true); const s = g.inside.shift!, at = bookingMinute(s.chapter, g.inside.waiting!.plan.script!.ride.time);
    const from = g.inside.waiting!.plan.from, far = [...map.places].sort((a, b) => Math.hypot(b.stop.x - from.x, b.stop.z - from.z) - Math.hypot(a.stop.x - from.x, a.stop.z - from.z))[0]; g.world.placeCab(far.stop.x, far.stop.z, far.stop.heading);
    g.world.setClock(atMinute(s.chapter, at - early)); expect(chapterMinute(s.chapter, g.world.clock)).toBeCloseTo(at - early); return { g, far, at };
  };
  const arm = (g: GameController, p: { x: number; z: number; heading: number }) => g.world.spawnPed({ x: p.x - Math.cos(p.heading) * 2, z: p.z - Math.sin(p.heading) * 2, heading: 0, anim: 'hail', hailing: true });
  it('nobody else gets in, and nobody is pointed out', () => {
    const { g, far } = set(5); arm(g, far.stop); until(g, 1, () => false); expect(g.view.state.hails.map((h) => h.kind)).toEqual(['story']); expect(g.view.state.prompt).not.toMatch(/Someone wants you/);
    expect(until(g, 12, (v) => !!v.fare)).toBe(false); expect(g.inside.waiting?.plan.script?.ride.id).toBe('dead-end');
  });
  it('a street fare is still welcome while there is time for one', () => { const { g, far } = set(18); arm(g, far.stop); expect(until(g, 12, (v) => v.fare?.kind === 'street')).toBe(true); });
  it('whoever was waiting with an arm up walks on when it gets late', () => {
    const { g, at } = set(18), s = g.inside.shift!, kerb = map.places.find((p) => p.id === 'museum')!, o = g.inside.stand.plant(waitAt(map, kerb, 1), g.inside.life, { month: 1, half: 'night', minutes: 95, weekday: 5, weather: 'rain', flags: {} })!;
    expect(o).toBeTruthy(); g.world.setClock(atMinute(s.chapter, at - 7)); until(g, 1.5, () => false); expect(g.inside.stand.offers).toEqual([]); expect(g.view.state.hails.map((h) => h.kind)).toEqual(['story']);
    expect(g.world.peds.find((p) => p.id === o.ped)?.hailing ?? false).toBe(false); until(g, 70, () => false); expect(g.world.peds.some((p) => p.id === o.ped)).toBe(false);
  });
});

it('the sign says to turn round when the way is behind the cab, and names the turning once it faces the right way', () => {
  const world = createSimWorld({ map, seed: 3 }), a = map.place('theatre').stop; world.placeCab(a.x, a.z, a.heading);
  const trip = new Trip(world, [legTo(map.place('hospital'), true)]), on = pointAt(trip.route!.pts, 3), heading = Math.atan2(on.dx, -on.dz);
  world.placeCab(a.x, a.z, heading); expect(trip.nextTurn()?.turn).not.toBe('uturn'); expect(trip.nextTurn()!.metres).toBeGreaterThan(0);
  world.placeCab(a.x, a.z, heading + Math.PI); expect(trip.nextTurn()).toEqual({ metres: 0, turn: 'uturn', onto: '' });
  // Across the road is not backwards yet.
  world.placeCab(a.x, a.z, heading + Math.PI / 2); expect(trip.nextTurn()?.turn).not.toBe('uturn');
});

it('standing still for a while is not being late', () => {
  const world = createSimWorld({ map, seed: 3 }), a = map.place('station').stop; world.placeCab(a.x, a.z, a.heading); world.clock.rate = 4;
  const legs = ['hospital', 'station', 'museum', 'theatre', 'hospital', 'station', 'museum', 'theatre'].map((id) => legTo(map.place(id), true)), trip = new Trip(world, legs); while (trip.metresLeft() > 2100 && legs.length > 1) { legs.pop(); trip.redirect([...legs]); }
  expect(trip.metresLeft()).toBeGreaterThan(1300); for (let i = 0; i < 1800; i++) trip.update(0.1);
  const minutes = (trip.secondsLeft() * 4) / 60, state = (left: number) => new Goals(world, [{ kind: 'arrive-by', minutes: 40, text: 'x' }], trip, {} as Senses, { deadline: elapsedMinute(world.clock) + left, satnav: null, expected: 0 }).view()[0].state;
  expect(minutes).toBeGreaterThan(25); expect(state(minutes - 1)).toBe('going'); expect(state(3)).toBe('risk'); expect(state(-1)).toBe('risk');
});
