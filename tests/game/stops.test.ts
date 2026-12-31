import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NO_INPUT } from '../../src/contracts';
import { GameController, TICK, type GameView } from '../../src/game';
import { Pilot, TEMPERS } from '../../src/game/pilot';
import { emptyLibrary, type Library } from '../../src/story';
import { createGhostWorld } from '../../tools/bot/ghost';
import { compileRide } from '../../tools/story/compile';
import { gridMap } from '../fixtures/gridMap';

const prelude = readFileSync('content/drive.ink', 'utf8'), map = gridMap();
class Memory { m = new Map<string, string>(); get(k: string): string | null { return this.m.get(k) ?? null; } set(k: string, v: string): void { this.m.set(k, v); } remove(k: string): void { this.m.delete(k); } }
const HEAD = (more = ''): string => `# title: T\n# month: 1\n# shift: night\n# order: 1\n# time: 22:00\n# passengers: crystal\n# pickup: station\n# dropoff: hospital\n# minutes: 3\n${more}`;
const TAIL = '\n-> arriving\n=== arriving ===\nCrystal: Just here, by the bins.\n-> kerb\n=== kerb ===\nCrystal: Bye now.\n-> END\n';
function play(body: string, more = '') {
  const c = compileRide('t', HEAD(more) + body, prelude); expect(c.problems.filter((p) => p.level === 'error')).toEqual([]);
  const library: Library = { ...emptyLibrary(), rides: [c.script!] }, world = createGhostWorld({ map, seed: 3, rough: 0 }), g = new GameController({ world, library, storage: new Memory(), seed: 3 }), pilot = new Pilot(world, TEMPERS.brisk, false), log: { at: string; leg: string; text: string }[] = []; let last = '', going = '';
  g.newGame(1); const f = g.inside.waiting!.plan.from; world.placeCab(f.x + Math.cos(f.heading) * 2.1, f.z + Math.sin(f.heading) * 2.1, f.heading);
  const run = (seconds: number, until: (v: GameView) => boolean): boolean => { for (let i = 0; i < seconds * 60; i++) { const leg = g.inside.fare?.phase === 'riding' ? g.inside.fare.trip!.leg : null; if (leg && leg.place !== going) { going = leg.place; pilot.go(leg.pos, leg); } g.tick(leg ? pilot.drive(TICK) : NO_INPUT); const l = g.view.state.story?.line; if (l && l.id !== last) { last = l.id; const c = world.cab, near = map.places.filter((p) => Math.hypot(p.stop.x - c.x, p.stop.z - c.z) < 60).map((p) => p.id).join(); log.push({ at: near, leg: leg?.place ?? '', text: l.text }); } if (until(g.view.state)) return true; } return false; };
  return { g, world, log, run, said: (t: string) => log.find((l) => l.text.includes(t)) };
}

describe('stops on the way', () => {
  it('a detour picks somebody up and then goes where it was going', () => { const p = play(`Crystal: Pick up Terry, would you?\n~ reroute("museum")\n... at museum\n~ gets_in("terry")\nTerry: Shove up.${TAIL}`); expect(p.run(400, (v) => v.reading)).toBe(true); expect(p.said('Shove up')!.at).toContain('museum'); expect(p.said('Bye now')!.at).toContain('hospital'); expect(p.g.view.state.receipt).toMatchObject({ outcome: 'paid' }); });
  it('a stop nobody wants after all is left out, and "just here" is said in the right place', () => { const p = play(`Crystal: We could pick up Terry. Shall we?\n* Yes.\n  ... at museum\n  Crystal: Where is he?\n* ... #2s\n  Crystal: No. Straight there.\n- ${TAIL}`, '# via: museum\n'); expect(p.run(400, (v) => v.reading)).toBe(true); expect(p.said('Just here')?.leg).toBe('hospital'); expect(p.said('Bye now')!.at).toContain('hospital'); });
  it('"just here is fine" ends it wherever the cab next stops, and they still pay', () => { const p = play(`Crystal: You know what?\n~ reroute("here")\nCrystal: Anywhere here is fine.${TAIL}`); expect(p.run(30, (v) => !!v.story?.line?.text.startsWith('Anywhere'))).toBe(true); p.world.placeCab(p.world.cab.x, p.world.cab.z, p.world.cab.heading); for (let i = 0; i < 1800 && !p.g.view.state.reading; i++) p.g.tick({ ...NO_INPUT, brake: 1 }); expect(p.g.view.state.receipt).toMatchObject({ outcome: 'paid' }); expect(p.g.view.state.receipt!.fare).toBeGreaterThan(400); });
});
describe('the driver knows better', () => {
  it('a road of your own past a `via` still ends at their door', () => {
    const p = play(`Crystal: Over the bridge, please.\n... 90${TAIL}`, '# via: museum\n'); expect(p.run(30, (v) => v.fare?.phase === 'riding' && !!v.story?.line)).toBe(true); expect(p.g.inside.fare!.trip!.leg.place).toBe('museum');
    const to = map.place('hospital').stop; p.world.placeCab(to.x, to.z, to.heading); for (let i = 0; i < 600 && !p.g.view.state.fare?.arrived; i++) p.g.tick({ ...NO_INPUT, brake: 1 }); expect(p.g.view.state.fare!.arrived).toBe(true); for (let i = 0; i < 7200 && !p.g.view.state.reading; i++) p.g.tick({ ...NO_INPUT, brake: 1 }); expect(p.g.view.state.receipt).toMatchObject({ outcome: 'paid' });
  });
  it('but not at a stop the story needs', () => { const p = play(`Crystal: Pick up Terry first.\n... at museum\nCrystal: Hello Terry.${TAIL}`, '# via: museum\n'); expect(p.run(30, (v) => v.fare?.phase === 'riding' && !!v.story?.line)).toBe(true); const to = map.place('hospital').stop; p.world.placeCab(to.x, to.z, to.heading); for (let i = 0; i < 900; i++) p.g.tick({ ...NO_INPUT, brake: 1 }); expect(p.g.view.state.fare!.arrived).toBe(false); expect(p.g.inside.fare!.trip!.leg.place).toBe('museum'); });
  it('"never mind the pub" turns the line to where they are going', () => { const p = play(`Crystal: Stop at the pub.\n... at museum 4\nCrystal: Never mind the pub.\n... 30${TAIL}`, '# via: museum\n'); expect(p.run(30, (v) => v.fare?.phase === 'riding' && !!v.story?.line)).toBe(true); for (let i = 0; i < 1500 && !p.said('Never mind'); i++) { p.g.tick(NO_INPUT); const l = p.g.view.state.story?.line; if (l) p.log.push({ at: '', leg: '', text: l.text }); } for (let i = 0; i < 60; i++) p.g.tick(NO_INPUT); expect(p.g.inside.fare!.trip!.leg.place).toBe('hospital'); });
  it('puts people who get out at a stop on the pavement, and takes them off it again', () => {
    const p = play(`Crystal: Wait here.\n... at museum\n~ gets_out("crystal")\n... 8\n~ gets_in("crystal")\nCrystal: Drive!\n... 20${TAIL}`, '# via: museum\n'), here = () => p.world.peds.filter((x) => x.character === 'crystal'); expect(p.run(200, (v) => v.fare?.phase === 'riding' && !v.fare.people.length)).toBe(true); p.run(0.3, () => false); expect(here()).toHaveLength(1); expect(p.world.cab.doorsOpen).toBeGreaterThan(0); const from = { x: here()[0].x, z: here()[0].z };
    p.run(4, () => false); expect(Math.hypot(here()[0].x - from.x, here()[0].z - from.z)).toBeGreaterThan(3); expect(p.run(30, (v) => v.fare!.people.length === 1)).toBe(true); p.run(0.2, () => false); expect(here()).toHaveLength(0);
  });
  it('the car behind can be another cab', () => { const p = play(`Crystal: Lose him!\n... 90${TAIL}`, '# goal: lose-tail cab There is a cab behind us\n'); expect(p.run(40, () => p.world.vehicles.length === 1)).toBe(true); expect(p.world.vehicles[0].kind).toBe('cab'); });
  it('the van to follow leads on past a `via`', () => { const p = play(`Crystal: Follow that van!\n... 90${TAIL}`, '# via: museum\n# goal: follow van Follow that van\n'); expect(p.run(40, () => p.world.vehicles.length === 1)).toBe(true); let far = 0, end = Infinity; const h = map.place('hospital').stop; expect(p.run(400, (v) => { const t = p.world.vehicles[0]; if (t) { far = Math.max(far, Math.hypot(t.x - p.world.cab.x, t.z - p.world.cab.z)); end = Math.min(end, Math.hypot(t.x - h.x, t.z - h.z)); } return v.reading; })).toBe(true); expect(end).toBeLessThan(40); expect(p.g.view.state.receipt!.goals[0].state).toBe('done'); });
  it('stops leading the way once they have had enough', () => { const p = play(`Crystal: Off we go.\n... 60${TAIL}`); expect(p.run(30, (v) => v.nav.purpose === 'dropoff' && v.nav.pin !== null)).toBe(true); p.g.inside.fare!.anywhere = true; (p.g.inside.fare as unknown as { forced: number }).forced = 999; p.world.cab.speed = 5; p.g.tick({ ...NO_INPUT, throttle: 1 }); p.run(0.2, () => false); expect(p.g.view.state.nav).toMatchObject({ pin: null, route: null, next: null, name: 'Anywhere here' }); expect(p.g.view.state.fare!.to).toBe('Anywhere here'); });
});
describe('fair play', () => {
  it('"wait here" means the cab waits: it cannot leave while everybody is out', () => {
    const p = play(`Crystal: Wait here.\n... at museum\n~ gets_out("crystal")\n... 12\n~ gets_in("crystal")\nCrystal: Drive!${TAIL}`, '# via: museum\n'); expect(p.run(200, (v) => v.fare?.phase === 'riding' && !v.fare.people.length)).toBe(true);
    const x = p.world.cab.x, z = p.world.cab.z; for (let i = 0; i < 600; i++) p.g.tick({ ...NO_INPUT, throttle: 1 }); expect(p.g.inside.fare!.people).toEqual([]); expect(Math.hypot(p.world.cab.x - x, p.world.cab.z - z)).toBeLessThan(0.5); expect(p.g.inside.fare!.trip!.leg.place).toBe('museum'); expect(p.run(200, (v) => v.reading)).toBe(true); expect(p.said('Drive!')!.at).toContain('museum');
  });
  it('and it waits from the moment it pulls up, while they are still talking about it', () => {
    const p = play(`Crystal: The museum.\n... at museum\nCrystal: Wait here, engine running.\n* It is electric.\n  Crystal: Then hum.\n* ... #4s\n  Crystal: Good.\n- ~ gets_out("crystal")\n... 10\n~ gets_in("crystal")\nCrystal: Drive!\n... 15${TAIL}`, '# via: museum\n# goal: wait 12 Engine running\n'); expect(p.run(200, () => p.g.inside.fare?.waitingAt === true)).toBe(true); expect(p.g.view.state.fare!.people).toEqual(['crystal']); const x = p.world.cab.x, z = p.world.cab.z;
    for (let i = 0; i < 3000 && !p.said('Drive!'); i++) { p.g.tick({ ...NO_INPUT, throttle: 1 }); const l = p.g.view.state.story?.line; if (l) p.log.push({ at: '', leg: '', text: l.text }); if (!p.said('Drive!')) expect(Math.hypot(p.world.cab.x - x, p.world.cab.z - z)).toBeLessThan(0.5); if (i === 60) expect(p.g.view.state.prompt).toBe('Hold it there'); if (!p.g.view.state.fare!.people.length && p.g.view.state.prompt) expect(p.g.view.state.prompt).toBe('Wait for them'); }
    expect(p.said('Drive!')).toBeTruthy(); expect(p.run(200, (v) => v.reading)).toBe(true); expect(p.g.view.state.receipt!.goals[0].state).toBe('done');
  });
  it('holds through exact pauses before they get out, and settles at the very same door', () => {
    const p = play(`Crystal: Outside the hospital.
... at hospital
Crystal: Give me a minute.
... exactly 50
~ gets_out("crystal")
... exactly 12
~ gets_in("crystal")
Crystal: I am back.${TAIL}`, '# via: hospital\n# goal: wait 60 Sixty seconds\n');
    expect(p.run(300, () => p.g.inside.fare?.waitingAt === true)).toBe(true);
    const { x, z } = p.world.cab;
    expect(p.run(150, (v) => v.reading)).toBe(true);
    expect(Math.hypot(p.world.cab.x - x, p.world.cab.z - z)).toBeLessThan(1);
    expect(p.g.view.state.receipt!.goals[0].state).toBe('done');
  });
  it('but a stop where nobody gets in or out does not hold it', () => { const p = play(`Crystal: Stop by the museum.\n... at museum\nCrystal: Look at that. Lovely.\nCrystal: Right. On we go.\n... 15${TAIL}`, '# via: museum\n'); expect(p.run(200, () => !!p.said('Look at that'))).toBe(true); expect(p.g.inside.fare!.waitingAt).toBe(false); p.run(1, () => false); expect(p.g.inside.fare!.trip!.leg.place).toBe('hospital'); });
  it('a deadline is about pulling up, not about how long they take to say goodbye', () => {
    const p = play(`Crystal: Quick as you like.${TAIL.replace('Crystal: Bye now.', '... 50\nCrystal: Bye now.')}`, '# goal: arrive-by 8 Before eight minutes are up\n'); expect(p.run(300, (v) => !!v.fare?.arrived)).toBe(true); p.world.setClock({ minutes: p.world.clock.minutes }); const left = p.g.view.state.fare!.goals[0]; expect(left.state).toBe('going'); expect(p.run(120, (v) => v.reading)).toBe(true); expect(p.g.view.state.receipt!.goals[0].state).toBe('done'); expect(p.g.view.state.receipt!.reasons.some((r) => r.text.startsWith('not:'))).toBe(false);
  });
  it('a car behind you stays behind you when you change your mind', () => {
    const p = play(`Crystal: Lose him!\n... 6\n~ reroute("museum")\nCrystal: Not there. There.\n... 60${TAIL}`, '# goal: lose-tail Lose him\n'); const near: number[] = []; expect(p.run(60, () => { const t = p.world.vehicles[0]; if (t) near.push(Math.hypot(t.x - p.world.cab.x, t.z - p.world.cab.z)); return near.length > 1800; })).toBe(true); expect(Math.max(...near.slice(600))).toBeLessThan(145); expect(p.g.view.state.fare!.goals[0].state).not.toBe('done');
  });
  it('shows a card when the clock jumps', () => { const jumps: string[] = [], c = compileRide('t', HEAD() + `Crystal: Hello.${TAIL}`, prelude).script!, world = createGhostWorld({ map, seed: 3, rough: 0 }), g = new GameController({ world, library: { ...emptyLibrary(), rides: [c] }, storage: new Memory(), seed: 3 }); g.on('jump', (j) => jumps.push(`${j.from} ${j.to}`)); g.newGame(1); world.setClock({ minutes: 20 * 60 }); const f = g.inside.waiting!.plan.from; world.placeCab(f.x + Math.cos(f.heading) * 2.1, f.z + Math.sin(f.heading) * 2.1, f.heading); for (let i = 0; i < 90; i++) g.tick(); expect(jumps).toEqual(['20:00 22:00']); });
});
it('nobody gets out because of a traffic jam, but they do when you just sit there', () => {
  const sit = (jam: boolean, minutes: number): string | undefined => { const p = play(`Crystal: Off we go.${TAIL}`); expect(p.run(30, (v) => v.fare?.phase === 'riding')).toBe(true); const c = p.world.cab, s = map.place('museum').stop; p.world.placeCab(s.x, s.z, s.heading); if (jam) p.world.spawnVehicle({ kind: 'bus', x: c.x + Math.sin(c.heading) * 9, z: c.z - Math.cos(c.heading) * 9, heading: c.heading }); for (let i = 0; i < 60 * 60 * minutes && !p.g.view.state.fare?.anywhere; i++) p.g.tick({ ...NO_INPUT, brake: 1 }); return p.g.view.state.fare?.anywhere ? 'gave up' : 'still there'; };
  expect(sit(false, 5.5)).toBe('gave up'); expect(sit(true, 8)).toBe('still there'); expect(sit(true, 13)).toBe('gave up');
});
it('nobody gets out in the middle of a silence that is being held, but not for ever', () => {
  const sit = (words: string, minutes: number): string => { const p = play(`${words}${TAIL}`); expect(p.run(30, (v) => v.fare?.phase === 'riding')).toBe(true); for (let i = 0; i < 60 * 60 * minutes && !p.g.view.state.fare?.anywhere; i++) p.g.tick({ ...NO_INPUT, brake: 1 }); return p.g.view.state.fare?.anywhere ? 'gave up' : 'still there'; };
  const dark = 'Crystal: Switch it off a minute. #hold\n' + '... exactly 50 #hold\nCrystal: Again. #hold #again\n'.repeat(3);
  expect(sit(dark, 5)).toBe('still there'); expect(sit(dark, 8)).toBe('gave up'); expect(sit('... exactly 5000 #hold\n', 14)).toBe('gave up');
});
it('takes settings from the menu in the middle of a question', () => {
  const p = play(`Crystal: Well?\n* Yes.\n* ...\n- Crystal: Right.${TAIL}`); expect(p.run(30, (v) => !!v.story?.choices.length && !v.story.line)).toBe(true); p.g.set({ patient: true, talk: 1.4 }); for (let i = 0; i < 1500; i++) p.g.tick({ ...NO_INPUT, brake: 1 }); expect(p.g.view.state.story!.choices).toHaveLength(2); expect(p.g.view.state.story!.timer).toBeNull();
});
it('somebody parked with a passenger hears about it more than once', () => {
  const p = play(`Crystal: Off we go.${TAIL}=== on_stuck ===\n{ once:\n- Crystal: First.\n- Crystal: Second.\n- Crystal: Third.\n}\n-> DONE\n`); expect(p.run(30, (v) => v.fare?.phase === 'riding')).toBe(true);
  const said: { t: number; text: string }[] = []; for (let i = 0; i < 60 * 150; i++) { p.g.tick({ ...NO_INPUT, brake: 1 }); const text = p.g.view.state.story?.line?.text; if (text && text !== said.at(-1)?.text) said.push({ t: i / 60, text }); }
  expect(said.map((x) => x.text).filter((x) => x !== 'Off we go.')).toEqual(['First.', 'Second.', 'Third.']); expect(said.at(-1)!.t - said.at(-2)!.t).toBeGreaterThan(40);
});
