import { SLUG } from '../../src/contracts/name';
import { describe, expect, it } from 'vitest';
import { NO_INPUT } from '../../src/contracts';
import { GameController, TICK, type GameView } from '../../src/game';
import { RENT } from '../../src/game/life';
import { Pilot, TEMPERS } from '../../src/game/pilot';
import { createSimWorld } from '../../src/sim/world';
import { Stopwatch } from '../../tools/bot/timing';
import { playShift } from '../../tools/bot/play';
import { withStandIns } from '../../tools/bot/standins';
import { libraryOf, readContent } from '../../tools/story/files';
import { gridMap } from '../fixtures/gridMap';

const library = withStandIns(libraryOf(readContent()), true), map = gridMap();
class Memory { m = new Map<string, string>(); get(k: string): string | null { return this.m.get(k) ?? null; } set(k: string, v: string): void { this.m.set(k, v); } remove(k: string): void { this.m.delete(k); } }
const game = (storage = new Memory(), today = '2026-12-27') => new GameController({ world: createSimWorld({ map, seed: 3 }), library, storage, seed: 3, today: () => today });
const run = (g: GameController, seconds: number, until: (v: GameView) => boolean = () => false, pilot?: Pilot): boolean => { for (let i = 0; i < seconds * 60; i++) { g.tick(pilot?.drive(TICK) ?? NO_INPUT); if (until(g.view.state)) return true; } return false; };

describe('a whole shift', () => {
  it('goes from the first arm in the air to the hut, with real physics', () => { const r = playShift({ library, map, style: 'reckless', seed: 5, month: 1, half: 'night', saves: false, hails: 1 }); expect(r.problems).toEqual([]); expect(r.receipts.filter((x) => x.kind === 'story')).toHaveLength(3); expect(r.year).toBe(1); });
  it('keeps a separate clock for each story across saves', () => {
    const watch = new Stopwatch();
    const r = playShift({ library, map, style: 'perfect', seed: 4, month: 1, half: 'day', real: false, saves: true, hails: 0, observe: watch.observe.bind(watch) });
    const timing = watch.finish();
    expect(timing.seconds).toBe(r.seconds);
    expect(timing.rides.map((j) => j.id)).toEqual(r.receipts.map((f) => f.id));
    expect(timing.rides.every((j) => j.seconds > 0 && j.overrun <= j.seconds)).toBe(true);
    expect(timing.skipped).toEqual(timing.rides.flatMap((j) => j.skipped));
  });
  it('counts a street fare without a script as one quiet journey', () => {
    const watch = new Stopwatch();
    const r = playShift({ library: { ...library, hails: [] }, map, style: 'perfect', seed: 4, month: 1, half: 'day', real: false, hails: 1, observe: watch.observe.bind(watch) });
    const rides = watch.finish().rides;
    expect(rides.map((j) => j.id)).toEqual(r.receipts.map((f) => f.id));
    const quiet = rides.find((j) => j.id === '')!;
    expect(quiet.seconds).toBeGreaterThan(40);
    expect(quiet.quiet).toHaveLength(1);
    expect(quiet.quiet[0]).toBeCloseTo(quiet.seconds);
  });
  it('can pull the plug once in every booking without taking extra street fares', () => {
    const seen = new Set<string>();
    const r = playShift({ library, map, style: 'perfect', seed: 4, month: 1, half: 'day', real: false, hails: 0, reloadAt(g) {
      const f = g.inside.fare;
      if (!f?.story || f.phase !== 'riding' || seen.has(f.id) || !f.story.frame.line) return false;
      seen.add(f.id); return true;
    } });
    expect(r.problems).toEqual([]);
    expect(r.receipts.every((f) => f.kind === 'story')).toBe(true);
    expect(r.saves).toBeGreaterThan(0);
    expect(r.saves).toBe(r.receipts.length);
  });
  it('survives a reckless driver and saves in the middle of everything', () => { const r = playShift({ library, map, style: 'reckless', seed: 2, month: 3, half: 'day', saves: true, real: false }); expect(r.problems).toEqual([]); expect(r.saves).toBeGreaterThan(5); });
});

describe('the controller', () => {
  it('tells every story, even where the map is missing the place', () => { const g = game(); const real = new GameController({ world: createSimWorld({ map, seed: 3 }), library: libraryOf(readContent()), storage: new Memory(), seed: 3 }); expect(real.places.missing).toContain('lower-marsh'); expect(real.places.get('lower-marsh')!.name).toBe('Lower Marsh'); });
  it('starts on the first night, just short of the first fare, with a line to follow', () => { const g = game(); expect(g.view.state.phase).toBe('title'); g.newGame(1); const v = g.view.state; expect(v).toMatchObject({ mode: 'story', phase: 'driving', light: true }); expect(v.shift).toMatchObject({ month: 1, half: 'night', done: 0, of: 3 }); expect(v.nav.purpose).toBe('pickup'); expect(v.nav.route!.length).toBeGreaterThan(6); expect(v.nav.metres).toBeLessThan(400); expect(v.hails.some((h) => h.kind === 'story')).toBe(true); });
  it('stops when paused, and does nothing on the title page', () => { const g = game(); g.update(1); expect(g.world.tick).toBe(0); g.newGame(1); g.pause(true); g.update(0.5); expect(g.world.tick).toBe(0); g.pause(false); g.update(0.1); expect(g.world.tick).toBeGreaterThan(4); });
  it('holds the cab while people get in, and turns the light off', () => {
    const g = game(); g.newGame(1); const w = g.inside.waiting!, f = w.plan.from; g.world.placeCab(f.x + Math.cos(f.heading) * 2.1, f.z + Math.sin(f.heading) * 2.1, f.heading); expect(run(g, 3, (v) => v.fare?.phase === 'boarding')).toBe(true);
    const x = g.world.cab.x; for (let i = 0; i < 90; i++) g.tick({ ...NO_INPUT, throttle: 1 }); expect(Math.abs(g.world.cab.x - x)).toBeLessThan(0.3); expect(run(g, 6, (v) => v.fare?.phase === 'riding')).toBe(true); g.tick(); expect(g.view.state.light).toBe(false); expect(run(g, 8, (v) => !!v.story?.line)).toBe(true);
  });
  it('makes people walk to a cab that stops short, and that takes longer', () => {
    const wait = (short: number): number => { const g = game(); g.startCruise({ month: 6, minutes: 1300, weather: 'clear', at: 'theatre' }); const s = map.place('station').stop, id = g.world.spawnPed({ x: s.x - Math.cos(s.heading) * 2, z: s.z - Math.sin(s.heading) * 2, heading: 0, anim: 'hail', hailing: true }); g.world.placeCab(s.x - Math.sin(s.heading) * short, s.z + Math.cos(s.heading) * short, s.heading); let t = 0; expect(run(g, 20, (v) => { t++; return v.fare?.phase === 'riding'; })).toBe(true); expect(g.world.peds.some((p) => p.id === id)).toBe(false); return t / 60; };
    const near = wait(0), far = wait(12); expect(near).toBeLessThan(5); expect(far).toBeGreaterThan(near + 4);
  });
  it('brings them across the widest street to a cab that has stopped opposite, but not to one further along', () => {
    const boards = (along: number): boolean => { const g = game(); g.newGame(1); const f = g.inside.waiting!.plan.from, c = Math.cos(f.heading), s = Math.sin(f.heading), at = { x: f.x + c * 2.1 + s * along, z: f.z + s * 2.1 - c * along }; f.x -= c * 16; f.z -= s * 16; g.world.placeCab(at.x, at.z, f.heading); expect(g.inside.waiting!.distance()).toBeGreaterThan(17); return run(g, 4, (v) => v.fare?.phase === 'boarding'); };
    expect(boards(1)).toBe(true); expect(boards(-14)).toBe(false);
  });
  it('sends people off down the pavement afterwards, and then forgets them', () => {
    const g = game(); g.newGame(1); const f = g.inside.waiting!.plan.from; g.world.placeCab(f.x + Math.cos(f.heading) * 2.1, f.z + Math.sin(f.heading) * 2.1, f.heading); run(g, 8, (v) => v.fare?.phase === 'riding'); g.inside.fare!.throwOut('for the test'); run(g, 16, (v) => v.reading); g.tearReceipt();
    const who = g.world.peds.find((p) => p.character === 'crystal' && Math.hypot(p.x - g.world.cab.x, p.z - g.world.cab.z) < 6)!, from = { x: who.x, z: who.z }; run(g, 8, () => false); expect(Math.hypot(who.x - from.x, who.z - from.z)).toBeGreaterThan(10); run(g, 25, () => false); expect(g.world.peds.some((p) => p.id === who.id)).toBe(false);
  });
  it('hides the line, and tips more, when you do it from memory', () => { const g = game(); g.newGame(1); g.setNavigation('knowledge'); expect(g.view.state.nav.route).toBeNull(); expect(g.view.state.nav.mode).toBe('knowledge'); g.setNavigation('satnav'); expect(g.view.state.nav.route).not.toBeNull(); });
  it('skips the empty road, but not once you are nearly there', () => { const g = game(); g.newGame(1); const far = g.world.map.places.map((p) => p.stop).sort((a, b) => Math.hypot(b.x - g.inside.waiting!.plan.from.x, b.z - g.inside.waiting!.plan.from.z) - Math.hypot(a.x - g.inside.waiting!.plan.from.x, a.z - g.inside.waiting!.plan.from.z))[0]; g.world.placeCab(far.x, far.z, far.heading); run(g, 0.3); expect(g.view.state.canSkip).toBe(true); g.later(); expect(g.inside.waiting!.distance()).toBeLessThan(260); run(g, 0.3); expect(g.view.state.canSkip).toBe(false); });
  it('opens the hut, takes the rent when you hand it over, sells tea and brake pads, and goes on to next month', () => {
    const g = game(); g.newGame(1); (g.inside.shift as { slot: number }).slot = 3; (g.inside.shift as { stage: string }).stage = 'home'; g.later(); const v = g.view.state; expect(v.phase).toBe('hut'); expect(v.hut!.rent).toMatchObject({ due: RENT, paid: false }); expect(v.year).toMatchObject({ month: 2, over: false }); expect(v.year!.months.slice(0, 3)).toEqual([{ month: 1, day: 'shut', night: 'done' }, { month: 2, day: 'open', night: 'open' }, { month: 3, day: 'shut', night: 'shut' }]); run(g, 60, () => !g.inside.scene);
    g.inside.life.money = 10000; expect(g.buy('pads')).toBe(true); expect(g.buy('pads')).toBe(false); expect(g.world.tuning.brakes).toBe(1.2); expect(g.view.state.arch!.upgrades.find((u) => u.id === 'pads')!.state).toBe('fitted'); g.inside.life.money = RENT - 1; expect(g.payRent()).toBe(false); g.inside.life.money = 9000; expect(g.payRent()).toBe(true); expect(g.view.state.hut!.rent.paid).toBe(true); expect(g.order('tea')).toBe(true); expect(g.order('tea')).toBe(false); expect(g.view.state.money).toBe(9000 - RENT - 120); g.go('arch'); expect(g.view.state.corner).toBe('arch'); g.startShift('day'); expect(g.view.state.shift).toMatchObject({ month: 2, half: 'day' });
  });
  it('comes back to the same moment after being closed, and by pasted text', () => {
    const m = new Memory(), g = game(m); g.newGame(1); const f = g.inside.waiting!.plan.from; g.world.placeCab(f.x + Math.cos(f.heading) * 2.1, f.z + Math.sin(f.heading) * 2.1, f.heading); run(g, 12, (v) => !!v.story?.line); g.quit(); expect(g.view.state.canResume).toBe(true); const text = g.exportSave();
    const again = game(m); again.resume(); expect(again.view.state.fare).toMatchObject({ phase: 'riding', title: 'Stand-in talk' }); expect(run(again, 6, (v) => !!v.story?.line)).toBe(true);
    const other = game(); expect(other.importSave('nonsense')).toBe(false); expect(other.importSave(text)).toBe(true); other.resume(); expect(other.view.state.fare?.title).toBe('Stand-in talk');
  });
  it('takes anybody in the crowd who puts an arm up, not only its own people', () => {
    const world = createSimWorld({ map, seed: 3 }), g = new GameController({ world, library, storage: new Memory(), seed: 3 }); g.startCruise({ month: 6, minutes: 1300, weather: 'clear', at: 'theatre' });
    const s = map.place('station').stop, id = world.spawnPed({ x: s.x - Math.cos(s.heading) * 2, z: s.z - Math.sin(s.heading) * 2, heading: 0, anim: 'hail', hailing: true }); world.placeCab(s.x, s.z, s.heading);
    expect(run(g, 0.3, (v) => v.hails.some((h) => h.id === id))).toBe(true); expect(run(g, 4, (v) => v.fare?.phase === 'boarding')).toBe(true); expect(run(g, 4, (v) => v.fare?.phase === 'riding')).toBe(true); expect(world.peds.some((p) => p.id === id)).toBe(false); expect(run(g, 26, (v) => !!v.fare?.to)).toBe(true);
  });
  it('keeps a lesson back until the receipt has been read', () => { const g = game(); g.newGame(1); for (const id of ['go', 'steer', 'hail', 'drop', 'answer', 'light', 'map', 'view'] as const) g.did(id); const f = g.inside.waiting!.plan.from; g.world.placeCab(f.x + Math.cos(f.heading) * 2.1, f.z + Math.sin(f.heading) * 2.1, f.heading); run(g, 8, (v) => v.fare?.phase === 'riding'); g.inside.life.stats.seconds = 100; g.inside.fare!.throwOut('for the test'); expect(run(g, 16, (v) => v.reading)).toBe(true); run(g, 20); expect(g.inside.life.learned).not.toContain('savoy'); g.tearReceipt(); expect(run(g, 2, (v) => v.lesson?.id === 'savoy')).toBe(true); });
  it('runs a cruise with street fares and no story', () => { const g = game(); g.startCruise({ month: 7, minutes: 1380, weather: 'storm' }); expect(g.view.state).toMatchObject({ mode: 'cruise', phase: 'driving' }); expect(g.view.state.clock.text).toBe('23:00'); expect(run(g, 60, (v) => v.hails.length > 0)).toBe(true); const money = g.view.state.money; g.quit(); expect(g.view.state.phase).toBe('cruise-end'); expect(g.view.state.money).toBe(money); });
  it("runs tonight's run against the sat-nav's time, and remembers the best", () => {
    const m = new Memory(), g = game(m); g.startRun(); expect(g.view.state.run!.state).toBe('ready'); run(g, 2); expect(g.view.state.run!.seconds).toBe(0); expect(g.view.state.nav.route).toBeNull();
    const to = map.places.find((p) => p.name === g.view.state.run!.to)!.stop, pilot = new Pilot(g.world, TEMPERS.brisk); pilot.go({ edge: to.edge, t: to.t }, to); expect(run(g, 400, (v) => v.phase === 'run-end', pilot)).toBe(true);
    const r = g.view.state.run!; expect(r.seconds).toBeGreaterThan(10); expect(r.share).toContain(r.to); expect(r).toMatchObject({ tries: 1, streak: 1 }); expect(game(m).inside.life.runs).toHaveLength(1);
  });
  it('never crashes on a save full of nonsense', () => { for (const text of ['', '{', 'x'.repeat(500), '0000000{"version":1}']) { const m = new Memory(); m.set(`${SLUG}-auto-a`, text); const g = game(m); expect(['', 'lost']).toContain(g.view.state.saveNotice); g.resume(); expect(g.view.state.phase).toBe('driving'); } });
});
