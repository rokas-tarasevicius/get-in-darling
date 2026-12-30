/** What somebody who has never played meets in the first hour. */
import { describe, expect, it } from 'vitest';
import { NO_INPUT } from '../../src/contracts';
import { GameController, page, type GameView } from '../../src/game';
import { FIRST_FARE, spotAt } from '../../src/game/hails';
import { COURSE } from '../../src/game/life';
import { Lessons, type Now } from '../../src/game/lessons';
import { createSimWorld } from '../../src/sim/world';
import { libraryOf, readContent } from '../../tools/story/files';
import { gridMap } from '../fixtures/gridMap';

const library = libraryOf(readContent()), map = gridMap();
const game = (world = createSimWorld({ map, seed: 3 })) => { const m = new Map<string, string>(); return new GameController({ world, library, storage: { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) }, seed: 3 }); };
const until = (g: GameController, seconds: number, ok: (v: GameView) => boolean) => { for (let i = 0; i < seconds * 60; i++) { g.tick(NO_INPUT); if (ok(g.view.state)) return true; } return false; };
const road = { speed: 0, steer: 0, light: true, fare: false, riding: false, toPickup: Infinity, toDrop: Infinity, turn: false, asked: false, boarded: false, arrived: false, fares: 0, seconds: 10, satnav: true } satisfies Now;

describe('the first passenger', () => {
  const night = { month: 1, half: 'night' as const, minutes: 1140, weekday: 5, weather: 'rain', flags: {} };
  it.each([['near', 1], ['far', -1]])('is the one with something to say, whoever you stop for (%s)', (_how, way) => {
    const g = game(); g.startCruise({ month: 1, minutes: 1140, weather: 'rain', at: 'theatre' });
    const s = map.place('station').stop, from = spotAt(map.place('theatre')), first = g.inside.stand.plant(from, g.inside.life, night, FIRST_FARE)!;
    expect(first.plan.script?.ride.id).toBe(FIRST_FARE);
    // Either just up the road from him, or at the other end of the map.
    const at = way > 0 ? { x: map.place('theatre').stop.x - Math.sin(from.heading) * 22, z: map.place('theatre').stop.z + Math.cos(from.heading) * 22, h: from.heading } : { x: s.x, z: s.z, h: s.heading };
    g.world.placeCab(at.x, at.z, at.h);
    const other = g.world.spawnPed({ x: at.x - Math.cos(at.h) * 2.4, z: at.z - Math.sin(at.h) * 2.4, heading: 0, anim: 'hail', hailing: true });
    expect(until(g, 16, (v) => v.fare?.phase === 'riding')).toBe(true);
    expect(g.view.state.fare!.people).toEqual(['aj']);
    expect(g.world.peds.some((p) => p.id === other)).toBe(true);
    expect(until(g, 6, (v) => /Uber for AJ/.test(v.story?.line?.text ?? ''))).toBe(true);
  });
  it('comes running to a cab that has stopped well short of him', () => {
    const g = game(); g.startCruise({ month: 1, minutes: 1140, weather: 'rain', at: 'theatre' }); const from = spotAt(map.place('theatre')), s = map.place('theatre').stop;
    g.inside.stand.plant(from, g.inside.life, night, FIRST_FARE); g.world.placeCab(s.x - Math.sin(s.heading) * 30, s.z + Math.cos(s.heading) * 30, s.heading);
    expect(until(g, 20, (v) => v.fare?.phase === 'riding')).toBe(true); expect(g.view.state.fare!.people).toEqual(['aj']);
  });
  it('gets in: nobody with an arm up is ever turned away for want of somewhere to go', () => {
    const g = game(), life = g.inside.life; life.stats.fares = 3; let silent = 0;
    for (const id of ['station', 'museum', 'theatre', 'hospital']) {
      g.startCruise({ month: 6, minutes: 1300, weather: 'clear', at: id }); const s = map.place(id).stop;
      g.world.spawnPed({ x: s.x - Math.cos(s.heading) * 2, z: s.z - Math.sin(s.heading) * 2, heading: 0, anim: 'hail', hailing: true });
      expect(until(g, 12, (v) => v.fare?.phase === 'riding')).toBe(true); if (g.view.state.fare!.title === 'A quiet one') silent++;
    }
    expect(silent).toBe(0);
  });
});

describe('driving past', () => {
  const put = (g: GameController, p: { x: number; z: number; heading: number }, on: number) => g.world.placeCab(p.x + Math.sin(p.heading) * on, p.z - Math.cos(p.heading) * on, p.heading);
  const ride = () => { const g = game(); g.startCruise({ month: 6, minutes: 1300, weather: 'clear', at: 'theatre' }); g.inside.life.stats.fares = 3; const s = map.place('theatre').stop; g.world.spawnPed({ x: s.x - Math.cos(s.heading) * 2, z: s.z - Math.sin(s.heading) * 2, heading: 0, anim: 'hail', hailing: true }); expect(until(g, 12, (v) => v.fare?.phase === 'riding')).toBe(true); return g; };
  it('the door by fifty yards is near enough, once it has been passed', () => {
    const g = ride(), to = map.places.find((p) => p.id === g.inside.fare!.dropoff)!.stop;
    put(g, to, 45); expect(until(g, 4, (v) => !!v.fare?.arrived)).toBe(false);
    put(g, to, -45); until(g, 0.3, () => false); const on = () => (g.world.cab.x - to.x) * Math.sin(to.heading) - (g.world.cab.z - to.z) * Math.cos(to.heading);
    for (let i = 0; i < 900 && on() < 32; i++) g.tick({ ...NO_INPUT, throttle: 0.6 }); for (let i = 0; i < 300 && Math.abs(g.world.cab.speed) > 0.3; i++) g.tick({ ...NO_INPUT, brake: 1 });
    expect(on()).toBeGreaterThan(30); expect(on()).toBeLessThan(60); expect(g.inside.fare!.past).toBe(true); expect(until(g, 1, (v) => v.prompt === 'Here will do. Pull in')).toBe(true);
    expect(until(g, 5, (v) => !!v.fare?.arrived)).toBe(true);
    // And it ends like any other: out they get, and they pay, with a word about the walk back.
    expect(until(g, 150, (v) => v.receipt !== null)).toBe(true); expect(g.view.state.receipt!.outcome).toBe('paid'); expect(g.view.state.receipt!.reasons.map((r) => r.text)).toContain('went past the door');
  });
  it('whoever has booked runs after the cab once it has clearly stopped for them', () => {
    const g = game(); g.newGame(1); const from = g.inside.waiting!.plan.from; put(g, { ...from, x: from.x + Math.cos(from.heading) * 2.1, z: from.z + Math.sin(from.heading) * 2.1 }, 30);
    expect(until(g, 3, (v) => v.fare?.phase === 'boarding')).toBe(false); expect(until(g, 6, (v) => v.fare?.phase === 'boarding')).toBe(true); expect(until(g, 20, (v) => v.fare?.phase === 'riding')).toBe(true);
  });
});

it('the door opens for whoever has reached it, and the meter waits until they sit', () => {
  const g = game(); g.startCruise({ month: 1, minutes: 1140, weather: 'clear', at: 'theatre' }); g.inside.stand.clear();
  const from = spotAt(map.place('theatre')), s = Math.sin(from.heading), k = Math.cos(from.heading), first = g.inside.stand.plant(from, g.inside.life, { month: 1, half: 'night', minutes: 1140, weekday: 5, weather: 'clear', flags: {} }, FIRST_FARE)!;
  // Across the road from him, facing the other way: he has to come round the nose.
  g.world.placeCab(from.x + k * 6.5 + s * 5, from.z + s * 6.5 - k * 5, from.heading + Math.PI); const { cab } = g.world;
  let began = -1, opened = -1, sat = -1, i = 0; const got = until(g, 20, (v) => {
    i++; const f = v.fare; if (!f) return false; if (began < 0) began = i;
    const p = g.world.peds.find((q) => q.id === first.ped), away = p ? Math.hypot(p.x - cab.x, p.z - cab.z) : 0;
    if (cab.doorsOpen > 0 && opened < 0) { opened = i; expect(away).toBeLessThan(4.5); expect(p!.anim).toBe('run'); }
    if (p?.anim === 'enter' && sat < 0) expect(cab.doorsOpen).toBe(1);
    // What the page shows changes ten times a second.
    if (p) { expect(f.seated).toBe(false); expect(page.meterOf(v).fare).toBe(0); expect(page.jobOf(v, library)?.coming).toBe(true); } else if (f.seated && sat < 0) { sat = i; expect(f.phase).toBe('boarding'); expect(page.meterOf(v)).toMatchObject({ state: 'hired', fare: f.meter }); }
    return f.phase === 'riding';
  });
  expect(got).toBe(true); expect(opened - began).toBeGreaterThan(60); expect(sat).toBeGreaterThan(opened); expect((i - began) / 60).toBeLessThan(6);
});

it('somebody from across the road goes round the cab and not through it', () => {
  const g = game(); g.startCruise({ month: 6, minutes: 1300, weather: 'clear', at: 'theatre' }); g.inside.life.stats.fares = 3;
  const { cab } = g.world, s = Math.sin(cab.heading), k = Math.cos(cab.heading), id = g.world.spawnPed({ x: cab.x + k * 7 + s, z: cab.z + s * 7 - k, heading: 0, anim: 'hail', hailing: true });
  let through = false; const got = until(g, 18, (v) => { const p = g.world.peds.find((q) => q.id === id); if (p) { const dx = p.x - cab.x, dz = p.z - cab.z; if (Math.abs(dx * s - dz * k) < 2.3 && Math.abs(dx * k + dz * s) < 0.9) through = true; } return v.fare?.phase === 'riding'; });
  expect(got).toBe(true); expect(through).toBe(false);
});

describe('the lessons', () => {
  const after = (l: Lessons, n: Partial<Now>, seconds = 0.2) => { for (let t = 0; t < seconds; t += 0.1) l.step(0.1, { ...road, ...n }); return l.now?.id ?? null; };
  it('say what an arm in the air means before they say how to steer', () => {
    const l = new Lessons([]); expect(after(l, {})).toBe('go'); after(l, { speed: 8 }, 2); expect(after(l, { speed: 8 })).toBe('steer');
    expect(after(l, { speed: 8, toPickup: 60 })).toBe('hail'); after(l, { boarded: true }, 0.2); expect(after(l, { fare: true, riding: true }, 2)).toBe('steer');
    // A question comes before the steering too, and so does the kerb where they want to get out.
    expect(after(l, { fare: true, riding: true, asked: true })).toBe('answer'); expect(after(l, { fare: true, riding: true }, 2)).toBe('steer'); expect(after(l, { fare: true, riding: true, toDrop: 90 })).toBe('drop');
  });
  it('explain the Savoy turn when a passenger asks for it, for as long as it takes', () => {
    const l = new Lessons(['go', 'steer', 'hail', 'savoy']); const asked = { fare: true, riding: true, turn: true };
    expect(after(l, asked)).toBe('savoy'); expect(after(l, asked, 40)).toBe('savoy'); l.did('savoy'); expect(after(l, { ...asked, turn: false }, 2)).toBe(null);
  });
  it('leave the switches alone until somebody has sat in the back for a while, on the second ride at the earliest', () => {
    const all = ['go', 'steer', 'light', 'hail', 'answer', 'savoy', 'map', 'drop', 'view'], fittings = { mirror: true, lights: true, jump: false, brassHorn: false }, ride = { fare: true, riding: true, fittings };
    const l = new Lessons([]); expect(after(l, { fittings })).toBe('go');
    const m = new Lessons([...all]); expect(after(m, { fittings }, 90)).toBe(null); expect(after(m, ride, 200)).toBe(null); after(m, { fittings, fares: 1 }, 1);
    expect(after(m, { ...ride, fares: 1 }, 30)).toBe(null); expect(after(m, { ...ride, fares: 1 }, 20)).toBe('mirror');
    // A question comes first. The switch waits, and once it has been used there is no second one on the same ride.
    expect(after(m, { ...ride, fares: 1, asked: true })).toBe(null); expect(after(m, { ...ride, fares: 1 })).toBe('mirror');
    m.did('mirror'); expect(after(m, { ...ride, fares: 1 }, 200)).toBe(null); after(m, { fittings, fares: 2 }, 1); expect(after(m, { ...ride, fares: 2 }, 50)).toBe('lights');
  });
});

describe('getting away again', () => {
  const l = (): Lessons => new Lessons(['go', 'steer', 'hail', 'light']), step = (x: Lessons, n: Partial<Now>, seconds: number) => { for (let t = 0; t < seconds; t += 0.1) x.step(0.1, { ...road, ...n }); return x.now?.id ?? null; };
  it('says how to back out for as long as the cab is stuck, and again the next time', () => {
    const x = l(); for (let i = 0; i < 2; i++) { expect(step(x, { stuck: true }, 30)).toBe('back'); expect(x.now!.done).toBe(0); expect(step(x, {}, 2)).toBe('back'); step(x, { speed: 2 }, 0.2); expect(x.now?.done).toBe(1); expect(step(x, { speed: 2 }, 2)).toBe(null); }
    x.turnBack(); expect(step(x, { stuck: true }, 1)).toBe('edge');
  });
  it('sees that the cab stands in front of a wall with the pedal down, as it does for a thumb with the braking help on', () => {
    const g = game(), { stop } = map.place('theatre'); g.startCruise({ month: 6, minutes: 720, weather: 'clear', at: 'theatre' }); g.inside.life.learned.push('go', 'steer', 'hail', 'light', 'savoy', 'map', 'view'); g.world.cab.forHire = false; g.world.placeCab(stop.x, stop.z, stop.heading - Math.PI / 2);
    const push = (seconds: number, way: object) => { let first = -1; for (let i = 0; i < seconds * 60; i++) { g.tick({ ...NO_INPUT, throttle: 0.6, cruise: true, ...way }); if (first < 0 && g.view.state.lesson?.id === 'back') first = i / 60; } return first; };
    const at = push(12, {}); expect(at).toBeGreaterThan(3); expect(at).toBeLessThan(9); push(3, { cruise: false, reverse: true }); expect(Math.abs(g.world.cab.speed)).toBeGreaterThan(0.5); expect(g.view.state.lesson).toBe(null); expect(g.inside.life.learned).not.toContain('back');
  });
  it('says that the cab has been put back on the road', () => {
    const world = createSimWorld({ map, seed: 3 }), on = world.on.bind(world); let rescued: ((e: { x: number; z: number }) => void) | undefined; world.on = (k, fn) => { if (k === 'rescued') rescued = fn as unknown as typeof rescued; return on(k, fn); };
    const g = game(world), said: string[] = []; g.on('notice', (n) => { if (n.kind === 'note') said.push(n.text); }); rescued!({ x: 0, z: 0 }); expect(said).toEqual([]); g.newGame(1); rescued!({ x: 0, z: 0 }); expect(said).toEqual(['Back on the road']);
  });
  it('tells a thumb that has only tapped the bent arrow to hold it', () => {
    const tap = (ticks: number, thumbs: boolean) => { const g = game(); g.startCruise({ month: 6, minutes: 720, weather: 'clear', at: 'theatre' }); g.inside.life.learned.push('go', 'steer', 'hail', 'light', 'savoy', 'map', 'view'); g.thumbs = thumbs; for (let i = 0; i < ticks; i++) g.tick({ ...NO_INPUT, savoy: true }); until(g, 0.3, () => false); return g.view.state.lesson?.id ?? null; };
    expect(tap(12, true)).toBe('edge'); expect(tap(12, false)).toBe(null); expect(tap(150, true)).toBe(null);
  });
});

it('the tip about the mirror comes on a later ride, and is done with once the mirror has been up', () => {
  const g = game(); g.newGame(1); const { life } = g.inside; life.learned.push('go', 'steer', 'hail', 'light', 'answer', 'drop', 'savoy', 'map', 'view', 'buslane'); const from = g.inside.waiting!.plan.from; g.world.placeCab(from.x + Math.cos(from.heading) * 2.1, from.z + Math.sin(from.heading) * 2.1, from.heading);
  expect(until(g, 30, (v) => v.fare?.phase === 'riding')).toBe(true); expect(until(g, 60, (v) => !!v.lesson)).toBe(false); life.stats.fares = 1; expect(until(g, 60, (v) => v.lesson?.id === 'mirror')).toBe(true);
  g.tick({ ...NO_INPUT, toggleMirror: true }); expect(until(g, 1, (v) => v.lesson?.done === 1)).toBe(true); expect(life.learned).toContain('mirror');
});

it('the first letter from the police is a warning, and the second is not', () => {
  const world = createSimWorld({ map, seed: 3 }), on = world.on.bind(world); let camera: ((e: { mph: number; limitMph: number }) => void) | undefined;
  world.on = (k, fn) => { if (k === 'speedCamera') camera = fn as unknown as typeof camera; return on(k, fn); };
  const g = game(world), said: string[] = []; g.on('notice', (n) => said.push(n.kind === 'note' ? n.text : n.kind)); g.newGame(1);
  const { money } = g.inside.life, flash = () => { until(g, 7, () => false); camera!({ mph: 41, limitMph: 20 }); };
  flash(); expect(g.inside.life.money).toBe(money); expect(said.at(-1)).toMatch(/41 in a 20.*warning/);
  flash(); expect(g.inside.life.money).toBe(money - COURSE); expect(said).toContain('fine');
  // 28 in a 20 is only a flash.
  until(g, 7, () => false); camera!({ mph: 28, limitMph: 20 }); expect(g.inside.life.money).toBe(money - COURSE);
});
