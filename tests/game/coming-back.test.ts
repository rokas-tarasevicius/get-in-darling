import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NO_INPUT } from '../../src/contracts';
import { GameController, TICK, type GameView } from '../../src/game';
import { Pilot, TEMPERS } from '../../src/game/pilot';
import { exportText, importText } from '../../src/game/save';
import { emptyLibrary, type Library } from '../../src/story';
import { createSimWorld } from '../../src/sim/world';
import { createGhostWorld } from '../../tools/bot/ghost';
import { withStandIns } from '../../tools/bot/standins';
import { compileRide } from '../../tools/story/compile';
import { libraryOf, readContent } from '../../tools/story/files';
import { gridMap } from '../fixtures/gridMap';

const map = gridMap(), prelude = readFileSync('content/drive.ink', 'utf8'), library = withStandIns(libraryOf(readContent()), true);
class Memory { m = new Map<string, string>(); get(k: string): string | null { return this.m.get(k) ?? null; } set(k: string, v: string): void { this.m.set(k, v); } remove(k: string): void { this.m.delete(k); } }
const ghost = (storage: Memory, lib: Library = library): GameController => new GameController({ world: createGhostWorld({ map, seed: 3, rough: 0 }), library: lib, storage, seed: 3 });
const inside = (g: GameController) => g as unknown as { data: { month: number; at: string } };
const kerb = (g: GameController): void => { const f = g.inside.waiting!.plan.from; g.world.placeCab(f.x + Math.cos(f.heading) * 2.1, f.z + Math.sin(f.heading) * 2.1, f.heading); };
/** Drives where the fare wants to go. */
function drive(g: GameController, seconds: number, until: (v: GameView) => boolean): boolean {
  const pilot = new Pilot(g.world, TEMPERS.brisk, false); let going = '';
  for (let i = 0; i < seconds * 60; i++) { const t = g.inside.fare?.phase === 'riding' ? g.inside.fare.trip! : null, leg = t?.leg; if (leg && `${t.at} ${leg.place}` !== going) { going = `${t.at} ${leg.place}`; pilot.go(leg.pos, leg); } g.tick(leg ? pilot.drive(TICK) : NO_INPUT); if (until(g.view.state)) return true; }
  return false;
}
const ride = (body: string, more = ''): Library => { const c = compileRide('t', `# title: T\n# month: 1\n# shift: night\n# order: 1\n# time: 22:00\n# passengers: crystal\n# pickup: station\n# dropoff: hospital\n# minutes: 3\n${more}${body}\n-> arriving\n=== arriving ===\nCrystal: Just here, by the bins.\n-> kerb\n=== kerb ===\nCrystal: Bye now.\n-> END\n`, prelude); expect(c.problems.filter((p) => p.level === 'error')).toEqual([]); return { ...emptyLibrary(), rides: [c.script!] }; };

describe('closing the page and coming back', () => {
  it('finds the hut as it was: the night, the weather, the bills and the empty mug', () => {
    const m = new Memory(), g = ghost(m); g.newGame(1); inside(g).data.month = 6; inside(g).data.at = 'hut'; g.quit(); inside(g).data.at = 'hut'; g.resume(); g.startShift('day'); g.inside.life.battery = 0.5; (g.inside.shift as { stage: string }).stage = 'home'; g.later(); for (let i = 0; i < 1200; i++) g.tick(); expect(g.order('tea')).toBe(true);
    const was = g.view.state; expect(was.hut!.bills.some((b) => b.kind === 'charge')).toBe(true); g.save();
    const back = ghost(m); back.resume(); back.tick(); for (let i = 0; i < 12; i++) back.tick(); const now = back.view.state; expect(now.clock).toMatchObject({ month: 6, day: was.clock.day, weekday: was.clock.weekday }); expect(Math.abs(now.clock.minutes - was.clock.minutes)).toBeLessThan(2); expect(back.world.weather.preset).toBe(g.world.weather.preset); expect(now.hut!.bills).toEqual(was.hut!.bills); expect(now.hut!.food.find((f) => f.id === 'tea')!.state).toBe('had'); expect(now.hut!.month).toBe(6);
    back.inside.life.money = 20000; expect(back.payRent()).toBe(true); expect(back.inside.life.ledger.at(-1)).toMatchObject({ month: 6, half: 'day', kind: 'rent' });
  });
  it('does not mix up two cabs', () => {
    const m = new Memory(), g = ghost(m); g.newGame(1); g.save('a'); g.inside.life.battery = 0.3; (g.inside.shift as { stage: string }).stage = 'home'; g.later(); g.order('tea'); g.save('b'); expect(g.view.state.hut!.bills.length).toBeGreaterThan(0);
    g.load('a'); (g.inside.shift as { stage: string }).stage = 'home'; g.later(); expect(g.view.state.hut!.food.find((f) => f.id === 'tea')!.state).toBe('on'); g.load('b'); expect(g.view.state.hut!.food.find((f) => f.id === 'tea')!.state).toBe('had');
  });
  it('keeps a ride that is just ending, and is paid for it once', () => {
    const m = new Memory(), lib = ride('Crystal: Hello.'), g = ghost(m, lib); g.newGame(1); kerb(g); const money = g.inside.life.money; expect(drive(g, 300, (v) => v.fare?.phase === 'leaving')).toBe(true); for (let i = 0; i < 30; i++) g.tick(); g.save(); expect(g.inside.life.money).toBe(money);
    const back = ghost(m, lib); back.resume(); expect(back.view.state.fare).toMatchObject({ phase: 'riding', title: 'T' }); expect(drive(back, 200, (v) => v.reading)).toBe(true); expect(back.inside.life.money).toBeGreaterThan(money + 400); expect(back.inside.life.ledger.filter((e) => e.kind === 'fare')).toHaveLength(1); expect(back.inside.shift!.slot).toBe(1);
  });
  it('gives somebody who is told to get out the last word, and nothing else', () => {
    const c = compileRide('t', `# title: T\n# month: 1\n# shift: night\n# order: 1\n# time: 22:00\n# passengers: crystal\n# pickup: station\n# dropoff: hospital\n# minutes: 3\nCrystal: Hello.\n... 60\n-> arriving\n=== arriving ===\nCrystal: Just here, by the bins.\n-> kerb\n=== kerb ===\nCrystal: Bye now.\n-> END\n=== gives_up ===\nCrystal: I have been thrown out of better.\n-> DONE\n`, prelude), g = ghost(new Memory(), { ...emptyLibrary(), rides: [c.script!] }), heard: string[] = [];
    g.newGame(1); kerb(g); for (let i = 0; i < 60 * 12 && !g.view.state.story?.line; i++) g.tick(); for (let i = 0; i < 60; i++) g.tick(); expect(g.view.state.canThrowOut).toBe(true); g.throwOut();
    for (let i = 0; i < 60 * 12 && !g.view.state.reading; i++) { g.tick({ ...NO_INPUT, throttle: 1 }); const l = g.view.state.story?.line?.text; if (l && l !== heard.at(-1)) heard.push(l); }
    expect(heard.at(-1)).toBe('I have been thrown out of better.'); expect(heard.join()).not.toMatch(/bins|Bye/); expect(g.view.state.receipt).toMatchObject({ outcome: 'thrown-out', fare: 0, tip: 0, why: 'you threw them out' }); expect(Math.abs(g.world.cab.speed)).toBeLessThan(0.2);
  });
  it('remembers whether the cab stood in the street or in the underpass below it, and older saves still open', () => {
    const m = new Memory(), g = ghost(m); g.newGame(1); g.tick(); g.world.cab.y = 6.5; g.save(); const at = g.world.cab, back = ghost(m), told: (number | undefined)[] = [], put = back.world.placeCab; back.world.placeCab = (x, z, h, y) => { told.push(y); put(x, z, h, y); };
    back.rehearse(); back.resume(); expect(told).toEqual([6.5, 6.5]); const d = importText(g.exportSave())!; delete d.shift!.cab.y; expect(back.importSave(exportText(d))).toBe(true); told.length = 0; back.resume(); expect(told).toEqual([undefined]); expect(Math.hypot(back.world.cab.x - at.x, back.world.cab.z - at.z)).toBeLessThan(0.1);
  });
  it('says that the cab has to stand before anybody can be put out of it', () => {
    const g = ghost(new Memory(), ride('Crystal: Hello.\n... 60')), can = () => { const { canThrowOut: now, stopFirst } = g.view.state; return { now, stopFirst }; }; g.newGame(1); expect(can()).toEqual({ now: false, stopFirst: false });
    kerb(g); expect(drive(g, 60, (v) => !!v.story?.line)).toBe(true); for (let i = 0; i < 60 * 4; i++) g.tick({ ...NO_INPUT, throttle: 1 }); expect(can()).toEqual({ now: false, stopFirst: true });
    for (let i = 0; i < 60 * 6; i++) g.tick({ ...NO_INPUT, brake: 1 }); expect(can()).toEqual({ now: true, stopFirst: false });
  });
  it('still finds the way when the map has been made again', () => {
    const m = new Memory(), lib = ride('Crystal: Hello.\n... 60'), g = ghost(m, lib); g.newGame(1); kerb(g); expect(drive(g, 60, (v) => !!v.story?.line)).toBe(true); const d = importText(g.exportSave())!; for (const l of d.shift!.fare!.trip!.legs) l.pos = { edge: 0, t: 1 }; d.shift!.fare!.plan.from.edge = 99999; d.streets.map = 'another';
    const back = ghost(new Memory(), lib); expect(back.importSave(exportText(d))).toBe(true); back.resume(); const h = map.place('hospital').stop, r = back.route!.pts; expect(Math.hypot(r[r.length - 3] - h.x, r[r.length - 1] - h.z)).toBeLessThan(8); expect(drive(back, 300, (v) => v.reading)).toBe(true); expect(back.view.state.receipt!.outcome).toBe('paid');
  });
  it('remembers a tail that has been lost, and a deadline given on the way', () => {
    const lib = ride('~ goal("lose-tail Lose him")\n~ goal("arrive-by 9 Before he does")\nCrystal: Drive!\n... 80'), m = new Memory(), g = ghost(m, lib); g.newGame(1); kerb(g); expect(drive(g, 40, (v) => g.inside.fare?.goals?.goals.length === 2 && !!v.story?.line)).toBe(true); const goals = g.inside.fare!.goals!; goals.s.lost = true; const due = goals.info.deadline; expect(drive(g, 6, () => false)).toBe(false); g.save();
    const back = ghost(m, lib); back.resume(); const f = back.inside.fare!; expect(f.goals!.info.deadline).toBe(due); expect(f.goalViews().map((x) => x.state)[0]).toBe('done'); expect(drive(back, 8, () => false)).toBe(false); expect(back.world.vehicles).toHaveLength(0); expect(f.goalViews()).toHaveLength(2);
  });
});

describe('what belongs to the player and what to the cab', () => {
  it('keeps driving from memory when a new game starts, or another cab is taken out', () => { const m = new Memory(), g = ghost(m); g.setNavigation('knowledge'); g.newGame(1); expect(g.view.state.nav).toMatchObject({ mode: 'knowledge', route: null }); g.setNavigation('satnav'); g.save('a'); g.setNavigation('knowledge'); g.load('a'); expect(g.view.state.nav.mode).toBe('knowledge'); });
  it('does not send the bill for a rough cruise to the story', () => { const g = ghost(new Memory()); g.newGame(1); g.tick(); g.startCruise({ month: 6 }); g.world.cab.damage = 1; g.world.cab.dirt = 1; for (let i = 0; i < 60; i++) g.tick(); g.quit(); g.quit(); g.resume(); expect(g.world.cab.damage).toBeLessThan(0.05); for (let i = 0; i < 30; i++) g.tick(); expect(g.inside.life.damage).toBeLessThan(0.05); (g.inside.shift as { stage: string }).stage = 'home'; g.later(); expect(g.view.state.hut!.bills.filter((b) => b.kind === 'repair')).toEqual([]); });
  it('starts a new game in a cab without dents', () => { const g = ghost(new Memory()); g.newGame(1); g.world.cab.damage = 0.9; for (let i = 0; i < 12; i++) g.tick(); g.newGame(2); expect(g.world.cab.damage).toBe(0); });
});

describe('drawing', () => {
  it('moves the cab evenly at any frame rate', () => {
    for (const fps of [30, 45, 60, 144]) {
      const g = new GameController({ world: createSimWorld({ map, seed: 3 }), library, storage: new Memory(), seed: 3 }), s = map.place('station').stop; g.startCruise({ month: 6, at: 'station' }); g.world.placeCab(s.x, s.z, s.heading); const steps: number[] = []; let x = 0, z = 0;
      for (let i = 0; i < fps * 3; i++) { g.update(1 / fps, { ...NO_INPUT, throttle: 0.25 }); const c = g.cab; if (i > fps * 2) steps.push(Math.hypot(c.x - x, c.z - z) * fps); x = c.x; z = c.z; }
      const mean = steps.reduce((a, b) => a + b, 0) / steps.length; expect(mean).toBeGreaterThan(1); expect(Math.max(...steps.map((v) => Math.abs(v - mean))) / mean).toBeLessThan(0.35);
    }
  });
  it('does not jump when the game is paused', () => { const g = new GameController({ world: createSimWorld({ map, seed: 3 }), library, storage: new Memory(), seed: 3 }); g.startCruise({ month: 6, at: 'station' }); for (let i = 0; i < 100; i++) g.update(1 / 47, { ...NO_INPUT, throttle: 1 }); const { x, z } = g.cab; g.pause(true); g.update(1 / 47); expect(g.cab).toMatchObject({ x, z }); });
});
