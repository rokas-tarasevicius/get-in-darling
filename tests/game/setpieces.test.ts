import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cabKit, NO_INPUT } from '../../src/contracts';
import { PassengerRequests } from '../../src/game/pilot';
import { HailStand, spotAt } from '../../src/game/hails';
import { createRng } from '../../src/sim/rng';
import { legTo, Trip } from '../../src/game/trip';
import { GameController, Pilot, TEMPERS } from '../../src/game';
import { bookings, hutScenes, missed, otherHalf } from '../../src/game/roster';
import { createSimWorld } from '../../src/sim/world';
import { emptyLibrary, parseGoal, parseHeader, parsePause, type Flags, type Library, type ScriptKind } from '../../src/story';
import { compileRide } from '../../tools/story/compile';
import { clashes } from '../../tools/story/check';
import { playRide } from '../../tools/story/drive';
import { Directions } from '../../tools/bot/directions';
import { gridMap } from '../fixtures/gridMap';

const prelude = readFileSync('content/drive.ink', 'utf8');
const header = (more: string, from = 'station', to = 'museum') => `# title: Late one
# month: 12
# shift: both
# order: 3
# time: 23:10
# minutes: 2
# passengers: crystal
# pickup: ${from}
# dropoff: ${to}
${more}
`;
const end = '\n-> arriving\n=== arriving ===\nCrystal: Just here.\n-> kerb\n=== kerb ===\n';
function compile(id: string, text: string, kind: ScriptKind = 'ride') {
  const c = compileRide(id, text, prelude, kind);
  if (!c.script || c.problems.some((p) => p.level === 'error')) throw Error(JSON.stringify(c.problems));
  return c;
}
const first = compile('first', header(`# next: second
# taxi: on
# nav: off
# props: snowman
# mirror: blocked
# keeps: answer
# goal: meter 10.60 Mind the meter`) + `VAR answer = false
Crystal: Up please.
... mirror-up 4
~ props("snowman-small")
... junction rope-walk 1
* Left. #call
  ~ answer = true
* Right.
  Crystal: Try the other one.
* ... #2s
  Crystal: It's left.
- ... turn rope-walk 1
${end}
Crystal: Half way there.
-> END`);
const second = compile('second', header('# keeps: happy, rang', 'museum', 'hospital') + `VAR answer = false
VAR happy = false
VAR rang = false
~ happy = answer && called() == 1
~ tunnel(true)
... exactly 2
~ tunnel(false)
... brass 3
~ rang = did("brass")
${end}
Crystal: Home.
-> END`);
const map = gridMap();
const game = (lib: Partial<Library>, streets = map) => {
  const saves = new Map<string, string>();
  return new GameController({ world: createSimWorld({ map: streets, seed: 4 }), library: { ...emptyLibrary(), ...lib }, storage: { get: (k) => saves.get(k) ?? null, set: (k, s) => saves.set(k, s), remove: (k) => saves.delete(k) } });
};
function until(g: GameController, done: () => boolean, seconds = 30): void {
  for (let i = 0; i < seconds * 60 && !done(); i++) g.tick({ ...NO_INPUT, brake: 1 });
  if (!done()) throw Error(g.inside.fare?.debug() ?? g.describe());
}

describe('the year in the other seat', () => {
  it('applies each missed choice before the right changeover for all 4096 rosters', () => {
    const lib = emptyLibrary();
    for (let month = 1; month <= 12; month++) for (const shift of ['day', 'night'] as const) {
      const id = month + shift, off = { [id]: shift, ['shared' + month]: false };
      lib.rides.push({ ...first.script!, ride: { ...first.header.ride, next: undefined, id, month, both: false, shift, off } });
      lib.scenes.push({ ...second.script!, kind: 'scene', scene: { changeover: shift, half: null, months: [month], doing: '', order: 9 } });
    }
    lib.scenes.push({ ...second.script!, kind: 'scene', scene: { half: null, months: [], doing: '', order: 1 } });
    for (let bits = 0; bits < 4096; bits++) {
      const flags: Flags = {};
      for (let m = 1; m <= 12; m++) {
        const half = bits & (1 << (m - 1)) ? 'day' : 'night', off = otherHalf(half);
        flags['shared' + m] = true;
        Object.assign(flags, missed(lib, m, half, flags));
        const scenes = hutScenes(lib, m, half, flags);
        if (scenes.length !== 2 || scenes[0].scene?.changeover !== off || flags[m + off] !== off || m + half in flags || !flags['shared' + m]) throw Error('Bad changeover ' + bits + '/' + m);
      }
    }
  });
  it('covers a missed hail even on our shift without changing an actual answer', () => {
    const hail = compile('plant', '# title: Plant\n# passengers: crystal\n# when: may, day\n# to: station\n# keeps: plant\n# off: plant = true\nVAR plant = false\n-> kerb\n=== kerb ===\n-> END', 'hail').script!;
    const lib = { ...emptyLibrary(), hails: [hail] };
    expect(missed(lib, 5, 'day', {})).toEqual({ plant: true });
    expect(missed(lib, 5, 'night', {})).toEqual({ plant: true });
    expect(missed(lib, 5, 'day', { plant: false })).toEqual({});
  });
  it('lets the passenger find actual lost property and keeps it across a save', () => {
    const ride = compile('things', header('') + 'Crystal: Have they left a blanket?\n... 5\n' + end + '-> END').script!;
    const g = game({ rides: [ride] });
    g.inside.life.lost.push({ from: 'flower', id: 'wool', name: 'Flower', thing: 'A grey blanket, folded', month: 5, story: true });
    g.startChapter(12, 'day');
    const f = g.inside.waiting!.plan.from; g.world.placeCab(f.x, f.z, f.heading);
    until(g, () => !!g.inside.fare?.senses);
    expect(g.save('a') && g.load('a')).toBe(true);
    const q = g.inside.fare!.senses!;
    expect(q.did('item-grey-blanket')).toBe(true);
    expect(q.did('item-blank')).toBe(false);
    g.inside.life.lost.pop();
    expect(q.did('item-blanket')).toBe(false);
  });
  it('understands literal defaults, controls, return trips and limits', () => {
    const h = parseHeader('test', header('# keeps: bill, home\n# off: bill = "on terms"\n# off: home = false').replace('both', 'day'));
    expect(h.problems).toEqual([]); expect(h.header.ride.off).toEqual({ bill: 'on terms', home: false });
    expect(parseHeader('x', header('# off: bill = nil')).header.ok).toBe(false);
    for (const g of ['slow 2.5 Steady', 'at 23:10 On the dot', 'meter 10.60 Pennies', 'rough 3 Again', 'do savoy 6 Turn', 'avoid seen Hide', 'quiet 70 Hush']) expect(typeof parseGoal(g)).toBe('object');
    expect(typeof parseGoal('do hron Typo')).toBe('string'); expect(parsePause('... junction rope-walk 45')?.max).toBe(45);
    expect(clashes([first, second])).toEqual([]); expect(clashes([first])).toHaveLength(1);
  });
  it('takes the help on silence, and carries the answer across both files on a paper drive', () => {
    for (const answers of ['first', 'nothing'] as const) {
      const p = playRide(first.script!, { next: second.script!, style: 'smooth', seed: 42, saves: true, answers });
      expect(p.problems).toEqual([]); expect(p.called).toBe(answers === 'first' ? 1 : 0); expect(p.flags.happy).toBe(answers === 'first');
    }
  });
  it.each(['day', 'night'] as const)('one fare, no second boarding, save right at the split on %s', (half) => {
    const lib = { ...emptyLibrary(), rides: [first.script!, second.script!] }, g = game(lib), w = g.world;
    expect(bookings(lib, 12, half)).toHaveLength(1);
    let receipts = 0, boards = 0;
    g.on('receipt', () => receipts++); g.on('aboard', () => boards++);
    g.startChapter(12, half);
    const f = g.inside.waiting!.plan.from; w.placeCab(f.x, f.z, f.heading);
    until(g, () => g.inside.fare?.story?.waitingFor?.kind === 'action');
    expect(cabKit(w.cab).mirrorBlocked).toBe(true); expect(g.view.state.nav.route).toBeNull();
    g.tick({ ...NO_INPUT, toggleMirror: true, brassHorn: true });
    expect(g.inside.fare!.senses!.times('sealed')).toBe(1);
    expect(g.inside.fare!.senses!.times('brass')).toBe(0);
    // Nobody comes to a corner standing at the kerb: he does not ask for it until the cab has moved.
    for (let i = 0; i < 300; i++) g.tick(NO_INPUT); expect(g.inside.fare!.story!.waitingFor?.kind).toBe('junction');
    for (let i = 0; i < 600 && !g.inside.fare?.story?.frame.choices.length; i++) g.tick({ ...NO_INPUT, throttle: 0.4 });
    until(g, () => !!g.inside.fare?.story?.frame.choices.length);
    const call = g.inside.fare!.story!.correctCall;
    expect(call).toBe(0); g.choose(call!);
    const to = map.place('museum').stop; w.placeCab(to.x, to.z, to.heading);
    const meter = g.inside.fare!.meter;
    until(g, () => g.inside.fare?.story?.ride.id === 'second');
    expect(receipts).toBe(0); expect(g.inside.fare!.meter).toBe(meter);
    expect(g.load('auto')).toBe(true);
    expect(g.inside.fare!.story!.ride.id).toBe('second');
    expect(w.cab.forHire).toBe(true);
    expect(cabKit(w.cab)).toMatchObject({ mirrorUp: true, props: ['snowman-small'], mirrorBlocked: false });
    until(g, () => g.inside.fare?.story?.waitingFor?.kind === 'action');
    expect(g.inside.fare!.senses!.gentle()).toBe(true);
    if (half === 'day') g.tick({ ...NO_INPUT, brassHorn: true });
    const door = map.place('hospital').stop; w.placeCab(door.x, door.z, door.heading);
    until(g, () => g.view.state.reading);
    expect(boards).toBe(1); expect(receipts).toBe(1);
    expect(g.inside.life.flags).toMatchObject({ happy: true, rang: half === 'day' });
    expect(g.view.state.receipt?.id).toBe('first');
    expect(g.view.state.receipt?.tip === 0).toBe(half === 'day');
  });
  it('freezes the last ride snapshot before hands change and the door opens', () => {
    const ride = compile('bag', header('') + 'Crystal: Have you got change?' + end + 'Crystal: Here you go.\n~ leaves("a bag")\n~ tip(1, "change")\n-> END').script!;
    const g = game({ rides: [ride] }), w = g.world;
    g.startChapter(12, 'day');
    const f = g.inside.waiting!.plan.from; w.placeCab(f.x, f.z, f.heading);
    until(g, () => g.inside.fare?.phase === 'riding');
    const to = map.place('museum').stop; w.placeCab(to.x, to.z, to.heading);
    until(g, () => !!g.inside.fare?.arrived); g.save();
    for (let i = 0; i < 2; i++) {
      until(g, () => g.inside.fare?.phase === 'leaving');
      g.save(); expect(g.load('auto')).toBe(true);
    }
    until(g, () => g.view.state.reading);
    const r = g.view.state.receipt!;
    expect(r.left).toEqual(['a bag']);
    expect(r.reasons.filter((x) => x.text === 'change')).toHaveLength(1);
    expect(r.reasons.filter((x) => x.text === 'the usual')).toHaveLength(1);
  });
  it.each(['night', 'day'] as const)('takes tea before the December %s shift, even after a save', (half) => {
    const hut = (id: string, tags: string, body: string) => compile(id, '# title: Breakfast\n# passengers: crystal\n# months: dec\n' + tags + '\n' + body + '\n-> END', 'scene').script!;
    const tea = hut('tea', '# keeps: ready', 'VAR ready = false\n... 3\n~ ready = clock() == 480 and month() == 12');
    const later = hut('later', '# time: 00:15', 'Crystal: A quarter past already.');
    const change = hut('change', '# changeover: ' + otherHalf(half), 'Crystal: Back again.');
    const g = game({ scenes: [tea, later, change], rides: [first.script!, second.script!] });
    g.startChapter(12, half);
    expect(g.world.clock).toMatchObject({ month: 12, day: 31, minutes: 480 });
    expect(g.view.state.hut?.month).toBe(12);
    until(g, () => g.inside.scene?.waitingFor?.kind === 'seconds');
    expect(g.save('a') && g.load('a')).toBe(true);
    until(g, () => !!g.inside.shift);
    expect(g.inside.shift!.chapter.half).toBe(half);
    expect(g.inside.life.seenScenes).toEqual(['tea']);
    expect(g.inside.life.flags.ready).toBe(true);
    expect(g.inside.life.chapters).toHaveLength(0);
    expect(g.inside.waiting?.id).toBe('first');
    g.inside.shift!.stage = 'home'; g.later();
    until(g, () => !g.inside.scene);
    expect(g.inside.life.seenScenes).toEqual(['tea', 'change', 'later']);
    expect(g.world.clock).toMatchObject({ month: 1, day: 1 });
    expect(Math.floor(g.world.clock.minutes)).toBe(15);
  });
  it('tells the December night driver about the day last thing before the shift, and nobody after midnight', () => {
    const hut = (id: string, tags: string, body: string) => compile(id, '# title: Hut\n# passengers: crystal\n# months: dec\n' + tags + '\n' + body + '\n-> END', 'scene').script!;
    const change = hut('change', '# changeover: day\n# time: 18:30\n# keeps: at', 'VAR at = 0\n~ at = clock()\n... 3'), tea = hut('tea', '# order: 4', 'Crystal: Hello.'), end = hut('end', '# finale: yes', 'Crystal: Bye.');
    const g = game({ scenes: [change, tea, end], rides: [first.script!, second.script!] });
    g.startChapter(12, 'night');
    until(g, () => !!g.inside.shift);
    expect(g.inside.life.seenScenes).toEqual(['tea', 'change']);
    expect(g.inside.life.flags.at).toBe(18 * 60 + 30);
    expect(g.world.clock).toMatchObject({ month: 12, day: 31 });
    g.inside.shift!.stage = 'home'; g.later();
    until(g, () => !g.inside.scene);
    expect(g.inside.life.seenScenes).toEqual(['tea', 'change', 'end']);
  });
  it('loads in a silent changeover and never pays for the same scene twice', () => {
    const scene = (id: string, when: string, body: string) => compile(id, '# title: Tea\n# passengers: crystal\n# months: nov\n' + when + '\n' + body + '\n-> END', 'scene').script!;
    const g = game({ scenes: [scene('later', '# order: 1', 'Crystal: Hello.'), scene('tea', '# changeover: day', '~ sound("kettle")\n~ tip(1, "tea")\n... 3')] });
    g.startChapter(11, 'night'); g.inside.shift!.stage = 'home'; g.later();
    until(g, () => g.inside.scene?.waitingFor?.kind === 'seconds');
    const money = g.inside.life.money;
    expect(g.save('a')).toBe(true); expect(g.load('a')).toBe(true);
    until(g, () => !g.inside.scene); expect(g.inside.life.seenScenes).toEqual(['tea']); g.talk('later');
    until(g, () => !g.inside.scene);
    expect(g.inside.life.seenScenes).toEqual(['tea', 'later']); expect(g.inside.life.money).toBe(money);
    g.talk('tea'); expect(g.inside.scene).toBeNull();
  });
});

describe('leaving the table', () => {
  const scene = (id: string, when: string, body: string) => compile(id, '# title: Tea\n# passengers: crystal\n# months: nov\n' + when + '\n' + body + '\n-> END', 'scene').script!;
  const talk = (flag: string) => `# keeps: ${flag}\nVAR ${flag} = ""\nCrystal: What was in it?\n* [Ham]\n  ~ ${flag} = "ham"\n* ... #12s\n  ~ ${flag} = "nothing"\n- Crystal: Suit yourself.\n... 5\nCrystal: Anyway.`;
  const many = () => game({ scenes: [scene('change', '# changeover: day', talk('one')), scene('tea', '# order: 1', talk('two')), scene('cake', '# order: 2', talk('three'))], rides: [first.script!, second.script!] });
  it('ends the talk as if we had said nothing, and lets the next one wait until somebody sits down', () => {
    const g = many(); g.startChapter(11, 'night'); g.inside.shift!.stage = 'home'; g.later(); until(g, () => !!g.view.state.story?.line); expect(g.view.state.canLeave).toBe(true);
    g.leaveScene(); expect(g.inside.scene).toBeNull(); expect(g.view.state).toMatchObject({ canLeave: false, story: null }); expect(g.inside.life.flags).toMatchObject({ one: 'nothing' }); expect(g.inside.life.flags.two).toBeUndefined();
    // One line on the board for somebody with two things to say.
    expect(g.view.state.hut!.regulars.map((r) => [r.id, r.state])).toEqual([['tea', 'new']]); g.save(); expect(g.load('auto')).toBe(true); expect(g.inside.scene).toBeNull();
    g.talk('tea'); until(g, () => !!g.view.state.story?.choices.length); g.choose(0); until(g, () => !g.inside.scene); expect(g.inside.life.flags.two).toBe('ham'); expect(g.view.state.hut!.regulars.map((r) => [r.id, r.state])).toEqual([['cake', 'new']]);
  });
  it('puts whoever was written first at the top, although somebody else has spoken already tonight', () => {
    const said = (id: string, who: string, when: string) => compile(id, `# title: Tea\n# passengers: ${who}\n# months: nov\n${when}\nCrystal: Hello.\n-> END`.replace('Crystal:', who === 'crystal' ? 'Crystal:' : 'Terry:'), 'scene').script!;
    const g = game({ scenes: [said('change', 'terry', '# changeover: day'), said('rent', 'terry', '# order: 2'), said('hello', 'crystal', '# order: 1')], rides: [first.script!, second.script!] });
    g.startChapter(11, 'night'); g.inside.shift!.stage = 'home'; g.later(); until(g, () => !!g.inside.scene); until(g, () => !g.inside.scene);
    expect(g.inside.life.seenScenes).toEqual(['change']); expect(g.view.state.hut!.regulars.map((r) => r.id)).toEqual(['hello', 'rent']);
  });
  it('and nothing is missing from the year when we go out without having sat with everybody', () => {
    const g = many(); g.startChapter(11, 'night'); g.inside.shift!.stage = 'home'; g.later(); until(g, () => !!g.view.state.story?.line); g.startShift('night');
    expect(g.inside.life.seenScenes).toEqual(['change', 'tea', 'cake']); expect(g.inside.life.flags).toMatchObject({ one: 'nothing', two: 'nothing', three: 'nothing' }); expect(g.view.state).toMatchObject({ phase: 'driving', story: null }); expect(g.inside.life.chapters).toHaveLength(1);
  });
});

describe('the last page', () => {
  const scene = compile('last-page', readFileSync('src/story/hut/last-page.ink', 'utf8'), 'scene').script!;
  const ride = compile('visiting-hours', readFileSync('src/story/rides/visiting-hours.ink', 'utf8')).script!;
  it.each(['home', 'drive', 'again', 'silence'])('goes through the credits on %s and remembers what came before them', (answer) => {
    const g = game({ scenes: [scene], rides: [ride] });
    const life = g.inside.life;
    life.flags = { lodge_door: true, reet_room: "the lodger's room", hut_saved: false, walter_stays: false };
    life.chapters.push({ month: 1, half: 'night', takings: 0, kept: 0, fares: 0, satnavBeaten: 0 });
    life.upgrades.push('pads');
    g.startChapter(12, 'day'); g.inside.shift!.stage = 'home'; g.later();
    expect(g.world.clock).toMatchObject({ month: 1, day: 1 });
    const choice = () => !!g.view.state.story?.choices.length;
    until(g, choice, 80); g.choose(1);
    until(g, choice, 80);
    expect(g.save('a')).toBe(true); expect(g.load('a')).toBe(true);
    until(g, choice);
    let shown = '';
    g.on('credits', (e) => { shown = e.answer; });
    if (answer !== 'silence') g.choose(['home', 'drive', 'again'].indexOf(answer));
    until(g, () => shown !== '');
    expect(shown).toBe(answer); expect(g.inside.life.flags.run_kept_by).toBe('imogen');
    shown = ''; expect(g.load('auto')).toBe(true); expect(shown).toBe(answer);
    g.afterCredits(); g.afterCredits();
    expect(g.inside.life.upgrades).toContain('pads');
    if (answer === 'again') {
      expect(g.view.state.shift).toMatchObject({ month: 1, half: 'day' });
      expect(g.inside.life.seenScenes).toEqual([]); expect(g.inside.life.flags.lodge_door).toBeUndefined();
      return;
    }
    expect(g.view.state.mode).toBe('cruise');
    expect(g.view.state.clock).toMatchObject({ month: 1, day: 2, weekday: 0, text: '20:05' });
    expect(g.load('auto')).toBe(true);
    until(g, () => !!g.inside.fare?.story);
    expect(g.inside.fare?.id).toBe(ride.ride.id);
    const seen = new Set<string>(), to = g.places.get(ride.ride.dropoff)!.stop;
    g.world.placeCab(to.x, to.z, to.heading);
    until(g, () => { seen.add(g.view.state.story?.line?.text ?? ''); return !g.inside.fare; }, 180);
    expect([...seen].join(' ')).toContain("They've put family.");
    expect(g.view.state.mode).toBe('cruise'); expect(g.view.state.reading).toBe(false);
    expect(g.inside.waiting).toBeNull();
  });
});

describe('between stories', () => {
  it('moves a cut when the first point snaps to a road with a three-kilometre detour', () => {
    let skip = false, blocked: { x: number; z: number } | undefined;
    const graph: typeof map.graph = { ...map.graph, route(from, to, profile, opts) {
      const r = map.graph.route(from, to, profile, opts);
      if (skip && r && 'x' in from) {
        blocked ??= from;
        if (Math.hypot(from.x - blocked.x, from.z - blocked.z) < 6) return { ...r, length: 3000 };
      }
      return r;
    } };
    const g = game({ rides: [first.script!, second.script!] }, { ...map, graph });
    g.startChapter(12, 'day');
    const far = map.place('museum').stop; g.world.placeCab(far.x, far.z, far.heading);
    skip = true; g.later();
    expect(blocked).toBeDefined();
    expect(g.view.state.nav.metres).toBeLessThan(235);
    expect(Math.hypot(g.world.cab.x - blocked!.x, g.world.cab.z - blocked!.z)).toBeGreaterThan(6);
  });
  const hail = compile('opening', '# title: Opening\n# passengers: crystal\n# to: station\nCrystal: Station, please.\n-> kerb\n=== kerb ===\nCrystal: Cheers.\n-> END', 'hail').script!;
  it('measures a street fare by road from the pickup kerb to the drop-off side', () => {
    const w = createSimWorld({ map, seed: 4 }), from = spotAt(map.place('theatre')), to = map.place('station').stop;
    const route = map.graph.route(from, to, 'cab')!;
    const life = game({}).inside.life;
    for (const length of [599, 600, 1000, 1001]) {
      const graph: typeof map.graph = { ...map.graph, route: (_from, _to, _profile, opts) => {
        expect(opts).toMatchObject({ heading: from.heading, arrive: to.heading });
        return { ...route, length };
      } };
      const stand = new HailStand({ ...w, map: { ...map, graph, playable: [] } }, [hail], createRng(4));
      const o = stand.plant(from, life, { month: 12, half: 'night', minutes: 1200, weekday: 5, weather: 'rain', flags: {} }, 'opening');
      expect(!!o).toBe(length >= 600 && length <= 1000);
      stand.clear();
    }
  });
  it('waits for the driver to tear the first street receipt before cutting to the booking', () => {
    const ride = compile('booking', header('', 'museum', 'station') + 'Crystal: Right.' + end + 'Crystal: Thanks.\n-> END').script!;
    const g = game({ rides: [ride], hails: [hail] }), w = g.world;
    g.startChapter(12, 'night');
    const from = map.place('theatre'), to = map.place('station').stop;
    const offer = g.inside.stand.plant(spotAt(from), g.inside.life, { month: 12, half: 'night', minutes: 1200, weekday: 5, weather: 'rain', flags: {} }, 'opening');
    expect(offer?.plan.to).toBe('station');
    let cuts = 0; g.on('jump', () => cuts++);
    w.placeCab(from.stop.x, from.stop.z, from.stop.heading);
    until(g, () => g.inside.fare?.phase === 'riding');
    w.placeCab(to.x, to.z, to.heading);
    until(g, () => g.view.state.receipt !== null || cuts > 0);
    expect(cuts).toBe(0); expect(g.view.state.reading).toBe(true);
    expect(g.view.state.receipt).toMatchObject({ id: 'opening', printed: true });
    g.tearReceipt();
    expect(cuts).toBe(1); expect(g.inside.waiting!.distance()).toBeLessThan(205);
  });
  it('replans around a change in the streets without blaming the driver', () => {
    const g = game({ rides: [first.script!, second.script!] }), w = g.world;
    g.startChapter(12, 'day');
    const streets = { revision: 0, active: [], set() {}, clear() {} };
    const world = { ...w, streets };
    const stop = map.place('station'), trip = new Trip(world, [legTo(stop, true)]), pilot = new Pilot(world, TEMPERS.brisk, false);
    pilot.go(stop.stop, stop.stop);
    const road = trip.route, chosen = pilot.route;
    expect(road).toBeTruthy(); expect(chosen).toBeTruthy();
    streets.revision++;
    trip.update(0.1); pilot.drive(1 / 60);
    expect(trip.route).not.toBe(road); expect(pilot.route).not.toBe(chosen); expect(trip.wrongTurns).toBe(0);
    g.tick(); expect(cabKit(w.cab).passenger).toMatchObject({ place: 'station' });
  });
  it.each([false, true])('offers a cut to the next passenger unless we drive from here (%s)', (longWay) => {
    const a = compile('short', header('').replace('order: 3', 'order: 1') + 'Crystal: Right.' + end + 'Crystal: Thanks.\n-> END').script!;
    const b = compile('back', header('', 'theatre', 'station').replace('order: 3', 'order: 2') + 'Crystal: Right.' + end + 'Crystal: Thanks.\n-> END').script!;
    const g = game({ rides: [a, b] }), w = g.world; g.startChapter(12, 'night');
    const f = g.inside.waiting!.plan.from; w.placeCab(f.x, f.z, f.heading);
    until(g, () => g.inside.fare?.phase === 'riding');
    const to = map.place('museum').stop; w.placeCab(to.x, to.z, to.heading);
    until(g, () => g.view.state.reading);
    const destination = g.inside.waiting!.plan.from;
    const far = map.places.map((p) => p.stop).sort((p, q) => Math.hypot(q.x - destination.x, q.z - destination.z) - Math.hypot(p.x - destination.x, p.z - destination.z))[0];
    w.placeCab(far.x, far.z, far.heading); expect(g.inside.waiting!.distance()).toBeGreaterThan(235);
    const before = g.inside.waiting!.distance(); let cuts = 0; g.on('jump', () => cuts++);
    g.tearReceipt(longWay);
    expect(cuts).toBe(longWay ? 0 : 1);
    if (longWay) expect(g.inside.waiting!.distance()).toBe(before);
    else {
      expect(g.inside.waiting!.distance()).toBeLessThan(205);
      until(g, () => !!g.inside.stand.offers.length, 3);
      const o = g.inside.stand.offers[0];
      expect(w.peds.find((p) => p.id === o.ped)?.hailing).toBe(true);
      expect(Math.hypot(w.cab.x - o.plan.from.x, w.cab.z - o.plan.from.z)).toBeLessThan(115);
    }
    expect(g.inside.fare).toBeNull();
  });
});

describe('requests from the back seat', () => {
  it.each([false, true])('allows time for a passenger asking for walking pace (on the way: %s)', (later) => {
    const aim = 'slow 2.5 Beside the runner';
    const ride = compile('marathon', header(later ? '' : '# goal: ' + aim) +
      (later ? '... exactly 2\n~ goal("' + aim + '")\n' : '') + 'Crystal: With him, please.' + end + '-> END').script!;
    const g = game({ rides: [ride] }), w = g.world;
    g.startChapter(12, 'night');
    const f = g.inside.waiting!.plan.from; w.placeCab(f.x, f.z, f.heading);
    until(g, () => !!g.inside.fare?.goals?.goals.length);
    const fare = g.inside.fare!, time = fare.trip!.metresLeft() * 2.237 / 2.5;
    expect(fare.save().expected).toBeGreaterThanOrEqual(time - 0.01);
    fare.senses!.s.time = time;
    expect(g.save('a') && g.load('a')).toBe(true);
    for (let i = 0; i < 30; i++) g.tick();
    expect(g.inside.fare!.senses!.late()).toBe(false);
    expect(g.inside.fare!.anywhere).toBe(false);
  });
  it('prints the peak during a speed request even after stopping and resuming', () => {
    const ride = compile('pace', header('') + '... exactly 2\n~ goal("slow 2.5 Walk")\nCrystal: With him.' + end + '-> END').script!;
    const g = game({ rides: [ride] }), w = g.world;
    g.startChapter(12, 'night');
    const from = g.inside.waiting!.plan.from; w.placeCab(from.x, from.z, from.heading);
    until(g, () => !!g.inside.fare?.goals?.goals.length);
    const f = g.inside.fare!;
    f.senses!.s.topMph = 24; // before the request
    w.cab.speed = 1.2; f.goals!.step(0.1, false);
    w.cab.speed = 0; f.goals!.step(0.1, false);
    expect(f.goalViews()[0]).toMatchObject({ state: 'failed', note: '0 mph' });
    expect(g.save('a') && g.load('a')).toBe(true);
    expect(g.inside.fare!.goals!.view(true)[0]).toMatchObject({ state: 'failed', note: '2.7 mph' });
  });
  it('restores the darkness of a mapped underpass before the next road sample', () => {
    const ride = compile('underpass', header('') + '... exactly 12\nCrystal: Out the other end.' + end + '-> END').script!;
    const entrance = map.place('station')!.stop, outside = map.place('museum')!.stop;
    const edges = map.graph.edges.map((e) => e.id === entrance.edge ? { ...e, tunnel: true } : e);
    const g = game({ rides: [ride] }, { ...map, graph: { ...map.graph, edges } }), w = g.world;
    g.startChapter(12, 'day');
    w.placeCab(entrance.x, entrance.z, entrance.heading);
    until(g, () => !!cabKit(w.cab).darkTunnel);
    expect(g.inside.fare!.senses!.s.inside).toBeUndefined();
    expect(g.save('a') && g.load('a')).toBe(true);
    expect(cabKit(w.cab).darkTunnel).toBe(true);
    w.placeCab(outside.x, outside.z, outside.heading);
    until(g, () => !cabKit(w.cab).darkTunnel, 2);
  });
  it('fills a blocked mirror with the door until it is tipped up, including after a save', () => {
    const ride = compile('delivery', header('# mirror: blocked\n# props: door') + '... exactly 4\n~ props("")\n' + end + '-> END').script!;
    const g = game({ rides: [ride] }), w = g.world;
    g.startChapter(12, 'day');
    const f = g.inside.waiting!.plan.from; w.placeCab(f.x, f.z, f.heading);
    until(g, () => g.inside.fare?.phase === 'riding');
    expect(cabKit(w.cab)).toMatchObject({ props: ['door'], mirrorBlocked: false });
    g.tick({ ...NO_INPUT, toggleMirror: true });
    expect(g.save('a') && g.load('a')).toBe(true);
    expect(cabKit(w.cab)).toMatchObject({ props: ['door'], mirrorBlocked: false, mirrorUp: true });
    until(g, () => !!cabKit(w.cab).mirrorBlocked);
    expect(cabKit(w.cab).props).toEqual([]);
  });
  it('only lets the cab run without headlights while somebody has asked for darkness', () => {
    const g = game({}), w = g.world, kit = cabKit(w.cab);
    g.startChapter(2, 'night');
    const s = map.place('station').stop;
    w.placeCab(s.x, s.z, s.heading);
    w.spawnVehicle({ kind: 'police', x: s.x - 14, z: s.z, heading: s.heading });
    let hoots = 0, stops = 0;
    w.on('horn', () => hoots++); w.on('unlit', () => stops++);
    kit.darkRequested = true;
    const gas = { ...NO_INPUT, throttle: 1 };
    g.tick({ ...gas, toggleHeadlights: true });
    for (let i = 0; i < 60; i++) g.tick(gas);
    expect(w.cab.speed).toBeGreaterThan(1);
    expect(kit.lightsOff).toBe(true); expect(stops).toBe(0); expect(hoots).toBe(0);
    kit.darkRequested = false;
    for (let i = 0; i < 120; i++) g.tick(gas);
    expect(stops).toBe(1); expect(hoots).toBe(1);
    expect(kit.lightsOff).toBe(false); expect(Math.abs(w.cab.speed)).toBeLessThan(0.5);
  });
  it('only counts both passengers at the window while both are in sight', () => {
    const ride = compile('hide', header('# goal: avoid seen Out of sight').replace('passengers: crystal', 'passengers: crystal, terry') + 'Crystal: Down!\n~ looks("terry", "hide")\n... exactly 2\n~ looks("terry", "neutral")\n' + end + 'Crystal: Cheers.\n-> END').script!;
    const g = game({ rides: [ride] }), w = g.world;
    g.startChapter(12, 'night');
    const f = g.inside.waiting!.plan.from; w.placeCab(f.x, f.z, f.heading);
    until(g, () => cabKit(w.cab).hiddenPassenger === 'terry');
    g.save(); expect(g.load('auto')).toBe(true);
    expect(cabKit(w.cab).hiddenPassenger).toBe('terry');
    cabKit(w.cab).storySignals = ['children', 'window'];
    until(g, () => !!g.inside.fare?.senses?.did('children'));
    expect(g.inside.fare!.goals!.winning('seen')).toBe(true);
    until(g, () => !!g.inside.fare?.senses?.did('seen'));
    expect(g.inside.fare!.goals!.winning('seen')).toBe(false);
  });
  it('brings the child to the window, remembers a reload, and clears just that signal', () => {
    const ride = compile('two-santas', header('# cast: Child = window-child\n# goal: avoid seen Out of sight').replace('passengers: crystal', 'passengers: crystal, terry')
      + 'Child: Who is that? #outside\n... exactly 4\n~ no_goal("seen")\n' + end + 'Crystal: Gone.\n-> END').script!;
    const g = game({ rides: [ride] }), w = g.world;
    g.startChapter(12, 'night');
    const f = g.inside.waiting!.plan.from; w.placeCab(f.x, f.z, f.heading);
    until(g, () => !!g.inside.fare?.senses?.did('seen'));
    expect(cabKit(w.cab).storySignals).toContain('window');
    g.save(); expect(g.load('auto')).toBe(true);
    expect(cabKit(w.cab).storySignals).toContain('window');
    cabKit(w.cab).storySignals = ['window', 'rain'];
    until(g, () => !cabKit(w.cab).storySignals?.includes('window'));
    expect(cabKit(w.cab).storySignals).toEqual(['rain']);
  });
  it('keeps just one blast for December, even after a reload at the last kerb', () => {
    const ride = compile('farewell', header('# keeps: at_kerb') + 'VAR at_kerb = false\nCrystal: Try the brass.\n... brass 2\n' + end + 'Crystal: Once more.\n... brass 2\n~ at_kerb = did("brass")\n-> END').script!;
    const g = game({ rides: [ride] }), w = g.world, pilot = new PassengerRequests();
    g.startChapter(12, 'night');
    const f = g.inside.waiting!.plan.from; w.placeCab(f.x, f.z, f.heading);
    const drive = () => g.tick(pilot.drive(g.inside.fare, { ...NO_INPUT, brake: 1 }));
    let horns = 0; g.on('sound', (s) => { if (s.name === 'ships-horn') horns++; });
    for (let i = 0; i < 15 * 60 && horns === 0; i++) drive();
    expect(horns).toBe(1);
    expect(g.save('a') && g.load('a')).toBe(true);
    const to = map.place('museum').stop; w.placeCab(to.x, to.z, to.heading);
    for (let i = 0; i < 20 * 60 && !g.view.state.reading; i++) drive();
    expect(horns).toBe(1); expect(g.inside.life.flags.at_kerb).toBe(false);
    expect(g.view.state.receipt?.tip).toBe(0);
  });
  it('waits round the corner when early for an appointment across midnight', () => {
    const ride = compile('appointment', header('# goal: at 00:01 Just after midnight') + 'Crystal: Take your time.' + end + '-> END').script!;
    const g = game({ rides: [ride] }), pilot = new Directions();
    g.startChapter(12, 'night');
    const from = g.inside.waiting!.plan.from;
    g.world.placeCab(from.x, from.z, from.heading);
    until(g, () => !!g.inside.fare?.story);
    const f = g.inside.fare!;
    g.world.setClock({ minutes: 1439, rate: 4 });
    f.trip!.metresLeft = () => 55;
    const go = { ...NO_INPUT, throttle: 0.4 };
    expect(pilot.drive(g.world, f, go).brake).toBe(1);
    expect(pilot.steering).toBe(true);
    f.senses!.s.time += 25;
    expect(pilot.drive(g.world, f, go)).toBe(go);
  });
  it('waits for the passenger to call a turn even when the goal is already up', () => {
    const ride = compile('wait-for-me', header('# goal: do savoy 1 Turn round') + 'Crystal: Not yet.\n... exactly 8\nCrystal: Now.\n... savoy 15\n' + end + '-> END').script!;
    const g = game({ rides: [ride] }), pilot = new PassengerRequests();
    g.startChapter(12, 'night');
    const from = g.inside.waiting!.plan.from;
    g.world.placeCab(from.x, from.z, from.heading);
    until(g, () => !!g.inside.fare?.story);
    expect(pilot.drive(g.inside.fare, NO_INPUT).savoy).toBe(false);
    until(g, () => g.inside.fare?.story?.waitingFor?.kind === 'action');
    expect(pilot.drive(g.inside.fare, NO_INPUT).savoy).toBe(true);
  });
  it('keeps the brass sealed during the year, even on a request, and counts six separate turns', () => {
    const ride = compile('round', header('# goal: do savoy 6 Turn round').replace('month: 12', 'month: 8') + 'Crystal: Round again.\n... brass 2\n... exactly 50\n' + end + '-> END').script!;
    const g = game({ rides: [ride] }), w = g.world, pilot = new PassengerRequests();
    g.startChapter(8, 'night');
    const from = g.inside.waiting!.plan.from; w.placeCab(from.x, from.z, from.heading);
    for (let tick = 0; tick < 45 * 60 && !g.inside.fare?.goals?.winning('savoy'); tick++) g.tick(pilot.drive(g.inside.fare, NO_INPUT));
    const f = g.inside.fare!;
    expect(f.senses!.times('sealed')).toBeGreaterThan(0);
    expect(f.senses!.times('brass')).toBe(0);
    expect(f.goals!.view()[0]).toMatchObject({ state: 'done', note: '6 of 6' });
  });
  const switches = compile('requests', header('# keeps: rang, flew, lights_out, warm, private_mirror') + `
VAR rang = false
VAR flew = false
VAR lights_out = false
VAR warm = false
VAR private_mirror = false
Crystal: Turn it up.
... mirror-up 2
~ private_mirror = did("mirror-up")
... lights-off 2
~ lights_out = did("lights-off")
... heat-on 2
~ warm = did("heat-on")
... button 2
~ flew = did("button")
... brass 2
~ rang = did("brass")
... lights-on 2
... mirror-down 2
... heat-off 2
${end}Crystal: Cheers.
-> END
=== on_crash ===
Crystal: Ow!
-> DONE`).script!;
  it.each(['oblige', 'ignore', 'early'] as const)('drives through all five controls, a save and an interruption (%s)', (style) => {
    const g = game({ rides: [switches] }), w = g.world, requests = new PassengerRequests();
    g.startChapter(12, 'night');
    const f = g.inside.waiting!.plan.from; w.placeCab(f.x, f.z, f.heading);
    let broke = false;
    const drive = () => g.tick(requests.drive(g.inside.fare, { ...NO_INPUT, brake: 1 }, style));
    for (let i = 0; i < 35 * 60; i++) {
      drive();
      const story = g.inside.fare?.story;
      if (!broke && story?.waitingFor?.kind === 'action' && story.waitingFor.action === 'brass') {
        story.trigger({ kind: 'crash' }); g.save(); expect(g.load('auto')).toBe(true); broke = true;
      }
      if (story?.waitingFor?.kind === 'gate') break;
    }
    expect(broke).toBe(true);
    const to = map.place('museum').stop; w.placeCab(to.x, to.z, to.heading);
    until(g, () => g.view.state.reading);
    const ok = style === 'oblige';
    expect(g.inside.life.flags).toMatchObject({ rang: ok, flew: ok, lights_out: style !== 'ignore', warm: style !== 'ignore', private_mirror: style !== 'ignore' });
    if (ok) expect(cabKit(w.cab)).toMatchObject({ mirrorUp: false, lightsOff: false, heat: false });
  });
});
