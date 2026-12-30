/** What the slip on the dash, the meter and the receipt say about a ride, and who can be thrown out of one. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NO_INPUT } from '../../src/contracts';
import { GameController, TICK, page, type GameView } from '../../src/game';
import { Pilot, TEMPERS } from '../../src/game/pilot';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { emptyLibrary, type Library } from '../../src/story';
import { createGhostWorld } from '../../tools/bot/ghost';
import { compileRide } from '../../tools/story/compile';
import { libraryOf, readContent } from '../../tools/story/files';
import { gridMap } from '../fixtures/gridMap';

const prelude = readFileSync('content/drive.ink', 'utf8'), map = gridMap();
class Memory { m = new Map<string, string>(); get(k: string): string | null { return this.m.get(k) ?? null; } set(k: string, v: string): void { this.m.set(k, v); } remove(k: string): void { this.m.delete(k); } }
const beside = (g: GameController): void => { const f = g.inside.waiting!.plan.from; g.world.placeCab(f.x + Math.cos(f.heading) * 2.1, f.z + Math.sin(f.heading) * 2.1, f.heading); };
const TAIL = '\n-> arriving\n=== arriving ===\nCrystal: Just here, by the bins.\n-> kerb\n=== kerb ===\nCrystal: Bye now.\n-> END\n=== gives_up ===\nCrystal: Let me out.\n-> DONE\n';
function play(body: string, more = '') {
  const c = compileRide('t', `# title: T\n# month: 1\n# shift: night\n# order: 1\n# time: 22:00\n# passengers: crystal\n# pickup: station\n# dropoff: hospital\n# minutes: 3\n${more}${body}${TAIL}`, prelude); expect(c.problems.filter((p) => p.level === 'error')).toEqual([]);
  const library: Library = { ...emptyLibrary(), rides: [c.script!] }, world = createGhostWorld({ map, seed: 3, rough: 0 }), g = new GameController({ world, library, storage: new Memory(), seed: 3 }), pilot = new Pilot(world, TEMPERS.brisk, false); let going = '';
  g.newGame(1); beside(g);
  const run = (seconds: number, until: (v: GameView) => boolean, drive = true): boolean => { for (let i = 0; i < seconds * 60; i++) { const leg = drive && g.inside.fare?.phase === 'riding' ? g.inside.fare.trip!.leg : null; if (leg && leg.place !== going) { going = leg.place; pilot.go(leg.pos, leg); } g.tick(leg ? pilot.drive(TICK) : NO_INPUT); if (until(g.view.state)) return true; } return false; };
  return { g, run, job: () => page.jobOf(g.view.state, library)!, meter: () => page.meterOf(g.view.state) };
}

describe('the slip on the dash', () => {
  it('keeps their address and their wishes to itself until they have had time to say them', () => {
    const p = play('Crystal: Evening.\nCrystal: Budge up, handbag.\nCrystal: What a night.\nCrystal: The hospital, please.\nCrystal: No hurry.\n... 60', '# goal: smooth 0.5 Mind the cake\n');
    expect(p.run(20, (v) => v.fare?.phase === 'riding', false)).toBe(true); expect(p.job()).toMatchObject({ to: '', goals: [] }); expect(p.g.view.state.nav.route).not.toBeNull();
    expect(p.run(30, (v) => v.story?.line?.text === 'What a night.', false)).toBe(true); expect(p.job().to).toBe('');
    expect(p.run(30, (v) => v.story?.line?.text === 'The hospital, please.', false)).toBe(true); p.run(0.3, () => false, false); expect(p.job().to).toMatch(/^St Anselm's/); expect(p.job().goals).toHaveLength(1);
  });
  it('has it all as soon as the cab is on its way', () => {
    const p = play('Crystal: Evening.\n... 60'); expect(p.run(30, (v) => !!v.fare?.to)).toBe(true); expect(p.g.inside.fare!.trip!.driven).toBeLessThan(15);
  });
  it('names the stop the pin and the line lead to, with the way to it, and only then where they get out', () => {
    const p = play('Crystal: By the museum, please.\n... at museum\nCrystal: Lovely. Now home.', '# via: museum\n'), name = map.place('museum').name;
    expect(p.run(30, (v) => !!v.fare?.to)).toBe(true); const { nav } = p.g.view.state, trip = p.g.inside.fare!.trip!;
    expect(nav.purpose).toBe('stop'); expect(p.job()).toMatchObject({ first: true }); expect(p.job().to).toContain(name); expect(nav.name).toBe(name); expect(Math.abs(nav.metres - trip.legMetres())).toBeLessThan(2); expect(nav.metres).toBeLessThan(trip.metresLeft() - 50);
    expect(p.run(200, (v) => v.nav.purpose === 'dropoff')).toBe(true); expect(p.job().to).toMatch(/^St Anselm's/); expect(p.job().first).toBeUndefined();
  });
  it('says where they get out when the places before that are only driven by', () => {
    const p = play('Crystal: Go by the museum, please.\n... 60', '# via: museum\n'); expect(p.run(30, (v) => !!v.fare?.to)).toBe(true); expect(p.job().to).toMatch(/^St Anselm's/); expect(p.job().first).toBeUndefined();
    expect(Math.abs(p.g.view.state.nav.metres - p.g.inside.fare!.trip!.metresLeft())).toBeLessThan(2);
  });
});

it('the meter says so when a ride is free, to the end of it', () => {
  const p = play('~ no_charge("it is tradition")\nCrystal: Is it broken?\n... 20'); expect(p.run(20, (v) => !!v.story?.line, false)).toBe(true); p.run(0.3, () => false, false); expect(p.meter()).toMatchObject({ state: 'free', fare: 0 });
  expect(p.run(300, (v) => v.fare?.phase === 'leaving')).toBe(true); expect(p.meter()).toMatchObject({ state: 'free', fare: 0 });
});

describe('the wishes on the receipt', () => {
  const GOALS = '# goal: arrive-by 200 On stage at eleven\n# goal: smooth 0.1 Mind the cake\n';
  it('ticks nothing for somebody who was thrown out', () => {
    const p = play('Crystal: Evening.\n... 90', GOALS); expect(p.run(20, (v) => !!v.story?.line, false)).toBe(true); p.g.throwOut(); expect(p.run(20, (v) => v.reading, false)).toBe(true);
    expect(p.g.view.state.receipt).toMatchObject({ outcome: 'thrown-out' }); expect(p.g.view.state.receipt!.goals.map((x) => x.state)).toEqual(['failed', 'failed']);
  });
  it('does not say that somebody who walked the rest was there in time', () => {
    const p = play('Crystal: Evening.\n... 90', GOALS); expect(p.run(20, (v) => !!v.story?.line, false)).toBe(true); (p.g.inside.fare as unknown as { patient: number }).patient = 0; expect(p.run(60, (v) => v.reading, false)).toBe(true);
    expect(p.g.view.state.receipt).toMatchObject({ outcome: 'gave-up' }); expect(p.g.view.state.receipt!.goals.map((x) => x.state)).toEqual(['failed', 'done']);
  });
  it('ticks what was done for everybody else', () => { const p = play('Crystal: Evening.', GOALS); expect(p.run(300, (v) => v.reading)).toBe(true); expect(p.g.view.state.receipt!.goals.map((x) => x.state)).toEqual(['done', 'done']); });
});

describe('the last ride of the year', async () => {
  const real = await loadSimMap(fileSource()), library = libraryOf(readContent());
  const aboard = (id: string): GameController => { const g = new GameController({ world: createGhostWorld({ map: real, seed: 3, rough: 0 }), library, storage: new Memory(), seed: 3 }); expect(g.startRide(id)).toBe(true); beside(g); for (let i = 0; i < 60 * 20 && g.view.state.fare?.phase !== 'riding'; i++) g.tick(NO_INPUT); expect(g.view.state.fare?.phase).toBe('riding'); return g; };
  it.each(['run-321', 'run-321-by-night'])('cannot be ended half way: %s', (id) => {
    const g = aboard(id), f = g.inside.fare!, before = f.trip!.leg.place, still = (): void => { expect(f).toMatchObject({ phase: 'riding', anywhere: false, arrived: false }); expect(f.trip!.leg.place).toBe(before); expect(g.view.state.fare!.to).not.toBe('Anywhere here'); };
    for (let i = 0; i < 180; i++) g.tick(NO_INPUT); expect(g.view.state).toMatchObject({ canThrowOut: false, stopFirst: false });
    // Not even as something to stop for first.
    for (let i = 0; i < 90; i++) g.tick({ ...NO_INPUT, throttle: 1 }); expect(g.world.cab.speed).toBeGreaterThan(1); expect(g.view.state).toMatchObject({ canThrowOut: false, stopFirst: false }); for (let i = 0; i < 240; i++) g.tick({ ...NO_INPUT, brake: 1 });
    g.throwOut(); f.throwOut('for the test'); for (let i = 0; i < 180; i++) g.tick(NO_INPUT); still(); expect(f.story!.hadEnough).toBe(false);
    // Nor do they give up by themselves, however long it takes.
    (f as unknown as { patient: number }).patient = 0; f.senses!.s.lostFor = 500; for (let i = 0; i < 600; i++) g.tick(NO_INPUT); still(); expect(f.story!.hadEnough).toBe(false);
  });
  it('drives on from a save in which they had been thrown out', () => {
    const m = new Memory(), g = new GameController({ world: createGhostWorld({ map: real, seed: 3, rough: 0 }), library, storage: m, seed: 3 }); g.startRide('run-321-by-night'); beside(g); for (let i = 0; i < 60 * 25; i++) g.tick(NO_INPUT); const f = g.inside.fare!;
    expect(f.phase).toBe('riding'); f.story!.giveUp(); Object.assign(f, { anywhere: true, there: true, outcome: 'gave-up' }); g.save();
    const back = new GameController({ world: createGhostWorld({ map: real, seed: 3, rough: 0 }), library, storage: m, seed: 3 }); back.resume(); const b = back.inside.fare!; expect(b).toMatchObject({ anywhere: false, arrived: false }); expect(b.story!.hadEnough).toBe(false); expect(back.view.state.nav.purpose).toBe('stop');
  });
});
