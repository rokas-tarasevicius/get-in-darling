import type { Signal } from '@preact/signals';
import { describe, expect, it } from 'vitest';
import { NO_INPUT } from '../../src/contracts';
import { GameController, page, type GameView, type Notice, type Receipt } from '../../src/game';
import { createSimWorld } from '../../src/sim/world';
import type { Slip, UiActions, UiState } from '../../src/ui/state';
import type { Settings } from '../../src/ui/settings';
import { withStandIns } from '../../tools/bot/standins';
import { libraryOf, readContent } from '../../tools/story/files';
import { gridMap } from '../fixtures/gridMap';

// These lines are the test: they stop compiling when the game and the interface drift apart.
type Values = { [K in keyof UiState]: UiState[K] extends Signal<infer T> ? T : never };
type Offered = Omit<ReturnType<typeof page.pageState>, 'more'>;
const fits = <T extends Offered>(x: T): T & Pick<Values, keyof Offered> => x;
const slips = (n: Notice): Slip => n;
const acts = (g: GameController): Omit<UiActions, 'photo' | 'snap' | 'noise' | 'settings'> & { settings(s: Settings): void } => page.pageActions(g);

class Memory { m = new Map<string, string>(); get(k: string): string | null { return this.m.get(k) ?? null; } set(k: string, v: string): void { this.m.set(k, v); } remove(k: string): void { this.m.delete(k); } }
const library = withStandIns(libraryOf(readContent()), true), make = (m = new Memory()) => new GameController({ world: createSimWorld({ map: gridMap(), seed: 3 }), library, storage: m, seed: 3, today: () => '2026-12-27' });
const run = (g: GameController, seconds: number, until: (v: GameView) => boolean): boolean => { for (let i = 0; i < seconds * 60; i++) { g.tick(NO_INPUT); if (until(g.view.state)) return true; } return false; };
const getIn = (g: GameController): void => { const f = g.inside.waiting!.plan.from; g.world.placeCab(f.x + Math.cos(f.heading) * 2.1, f.z + Math.sin(f.heading) * 2.1, f.heading); };

describe('the game in the shapes of the interface', () => {
  it('goes from the title to a fare to a torn receipt to the hut, by its buttons alone', () => {
    const g = make(), a = acts(g), at = () => fits(page.pageState(g, library)), seen: Slip[] = []; g.on('notice', (n) => seen.push(slips(n)));
    expect(at().screen).toBe('title'); a.start({ kind: 'story' }); expect(at()).toMatchObject({ screen: 'drive', job: null, shift: { mode: 'story', month: 1, shift: 'night', job: 1, jobs: 3 } }); expect(at().meter.state).toBe('for-hire');
    getIn(g); expect(run(g, 8, (v) => v.fare?.phase === 'riding')).toBe(true); const j = at().job!; expect(j.people[0].name).toBe('Crystal Pallas'); expect(j.people[0].colour).toMatch(/^#/); expect(j).toMatchObject({ to: '', goals: [] }); expect(at().meter.state).toBe('hired');
    expect(run(g, 12, (v) => !!v.story?.line)).toBe(true); expect(at().talk.speaker!.name).toBeTruthy(); expect(run(g, 40, (v) => !!v.story?.choices.length)).toBe(true); expect(at().talk.time).toBeGreaterThan(4); a.choose(at().talk.choices[0].index); expect(run(g, 26, (v) => !!v.fare?.to)).toBe(true); expect(at().job!.to).toMatch(/^St Anselm's, (W1|SE1)$/);
    g.inside.fare!.throwOut('for the test'); expect(run(g, 16, (v) => v.reading)).toBe(true); expect(at().screen).toBe('receipt'); const r = at().receipt!; expect(r).toMatchObject({ number: '000217', date: 'Fri 8 Jan', unpaid: 'Not paid: for the test' });
    const tick = g.inside.shift!.seconds; run(g, 1, () => false); expect(g.inside.shift!.seconds).toBe(tick); a.tearReceipt(); expect(at().screen).toBe('drive');
    (g.inside.shift as { stage: string }).stage = 'home'; g.later(); expect(at().screen).toBe('hut'); const h = at().hut!; expect(h.regulars.map((x) => x.name)).toContain('Big Reet'); expect(h.food.length).toBeGreaterThan(5); a.go('arch'); expect(at().screen).toBe('arch'); expect(at().arch!.upgrades.length).toBeGreaterThan(5); a.go('year'); expect(at().screen).toBe('year'); expect(at().year!.months[1]).toMatchObject({ day: 'open' }); a.startShift(5, 'day'); expect(at().screen).toBe('year'); a.startShift(2, 'day'); expect(at()).toMatchObject({ screen: 'drive', shift: { month: 2, shift: 'day' } });
  });
  it('keeps several cabs apart', () => { const m = new Memory(), g = make(m), a = acts(g); a.start({ kind: 'story' }); a.save('a'); g.inside.life.money = 777; a.save('b'); expect(page.savesOf(g).map((s) => [s.slot, s.cash])).toEqual([['auto', 777], ['a', 4000], ['b', 777]]); expect(page.savesOf(g)[0].plate).toMatch(/^L[A-Z]\d\d [A-Z]{3}$/); a.start({ kind: 'save', slot: 'a' }); expect(g.view.state.money).toBe(4000); a.erase('a'); expect(page.savesOf(g).map((s) => s.slot)).toEqual(['auto', 'b']); });
  it('teaches going, steering and stopping for people, once', () => { const m = new Memory(), g = make(m); g.newGame(2); g.world.setWeather('rain', 0); /* on a dry road it is too soon beside somebody with an arm up, and that comes before steering */ expect(run(g, 3, (v) => v.lesson?.id === 'go')).toBe(true); for (let i = 0; i < 240; i++) g.tick({ ...NO_INPUT, throttle: 1 }); expect(g.inside.life.learned).toContain('go'); expect(run(g, 12, (v) => v.lesson?.id === 'steer')).toBe(true); /* this start is in the bus lane, and the tip about that comes first */ g.save(); expect(make(m).inside.life.learned).toContain('go'); });
  it('passes settings on', () => { const g = make(), a = acts(g); a.settings({ answerTime: 'forever', nav: 'knowledge', steering: 0.2, stability: 0.3, braking: 1, lane: 0 } as Settings); expect(g.settings).toMatchObject({ patient: true }); expect(g.view.state.nav.mode).toBe('knowledge'); expect(g.world.assists).toMatchObject({ steering: 0.2, braking: 1 }); });
  it('leaves nobody’s words on the screen', () => {
    const g = make(), a = acts(g), at = () => fits(page.pageState(g, library)); a.start({ kind: 'story' }); getIn(g); expect(run(g, 60, (v) => !!v.story?.choices.length)).toBe(true); a.quit(); expect(at().talk).toMatchObject({ line: null, choices: [] }); a.start({ kind: 'tonight' }); run(g, 2, () => false); expect(at().talk).toMatchObject({ line: null, choices: [] });
    a.quit(); a.start({ kind: 'story' }); expect(run(g, 60, (v) => !!v.story?.line)).toBe(true); g.world.placeCab(g.world.cab.x, g.world.cab.z, 0); page.pageActions(g).throwOut(); expect(run(g, 16, (v) => v.reading)).toBe(true); expect(at().talk.line).toBeNull();
    const c = make(), b = acts(c), s = c.world.map.places.find((p) => p.id === 'station')!.stop; b.start({ kind: 'cruise', set: { month: 6, minutes: 1300, weather: 'clear', place: 'theatre', radio: true } }); c.world.spawnPed({ x: s.x - Math.cos(s.heading) * 2, z: s.z - Math.sin(s.heading) * 2, heading: 0, anim: 'hail', hailing: true }); c.world.placeCab(s.x, s.z, s.heading); expect(run(c, 20, (v) => v.fare?.phase === 'riding')).toBe(true); b.quit(); const over = page.pageState(c, library); expect(over).toMatchObject({ screen: 'cruise', job: null }); expect(over.talk.line).toBeNull(); expect(over.meter.state).not.toBe('hired');
  });
  it('goes round again after December, and starts over when asked', () => {
    const g = make(), a = acts(g), at = () => fits(page.pageState(g, library)); a.start({ kind: 'story' }); (g as unknown as { data: { month: number } }).data.month = 12; a.quit(); (g as unknown as { data: { at: string } }).data.at = 'hut'; a.start({ kind: 'story' }); a.startShift(12, 'night');
    expect(at().screen).toBe('hut');
    expect(run(g, 60, (v) => v.phase === 'driving')).toBe(true);
    expect(at().shift).toMatchObject({ month: 12, shift: 'night' });
    g.inside.life.chapters.push({ month: 1, half: 'night', takings: 0, kept: 0, fares: 0, satnavBeaten: 0 }); (g.inside.shift as { stage: string }).stage = 'home'; g.later(); expect(at().screen).toBe('hut'); a.go('title'); a.start({ kind: 'story' }); expect(at().screen).toBe('hut'); expect(at().more.yearOver).toBe(true); a.go('year'); expect(at().year).toMatchObject({ month: 1 }); expect(at().year!.months[0]).toMatchObject({ day: 'open', night: 'done' }); expect(at().year!.months[11]).toMatchObject({ night: 'done' });
    a.startShift(1, 'day'); expect(at()).toMatchObject({ screen: 'drive', shift: { month: 1, shift: 'day' } }); page.pageActions(g).start({ kind: 'new' }); expect(at()).toMatchObject({ screen: 'drive', shift: { month: 1, shift: 'night' } }); expect(g.inside.life.chapters).toHaveLength(0);
  });
  it('leaves the year off receipts and prints only the weekday in June', () => {
    const r: Receipt = {
      kind: 'story', id: 'one', number: '1', at: { month: 1, day: 1, weekday: 6, minutes: 20 }, people: [], title: 'T', from: 'A', to: 'B',
      metres: 0, seconds: 15, minutes: 1, tariff: 3, fare: 440, extras: 0, tip: 0, reasons: [], costs: [], goals: [], satnav: null, left: [],
      outcome: 'paid', why: '', mess: 0, comfort: 1, wrongTurns: 0,
    };
    expect(page.receiptOf(r, library)!.date).toBe('Sat 1 Jan');
    expect(page.receiptOf({ ...r, at: { ...r.at, month: 6, day: 26 } }, library)!.date).toBe('Saturday');
  });
  it('tells a racing driver where to go and how they are doing', () => { const g = make(), a = acts(g), at = () => page.pageState(g, library); a.start({ kind: 'tonight' }); run(g, 1, () => false); expect(at().more.race).toMatchObject({ going: false, seconds: 0 }); expect(at().more.prompt).toContain(at().more.race!.to); expect(at().meter.state).toBe('stopped'); expect(at().lesson?.id).not.toBe('light'); const [day] = at().tonight!.date.split(' '); expect(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][g.world.clock.weekday]).toBe(day); });
  it('puts lost property in the hut, and takes it off your hands', () => { const g = make(), a = page.pageActions(g); a.start({ kind: 'story' }); g.inside.life.lost.push({ id: 'x', thing: 'A trombone', from: 'pocket-dial', name: 'Pocket dial', month: 1, story: true }); (g.inside.shift as { stage: string }).stage = 'home'; a.later(); expect(page.pageState(g, library).hut!.lost).toEqual([{ id: 'x', thing: 'A trombone', from: 'Pocket dial' }]); a.handIn('x'); expect(page.pageState(g, library).hut!.lost).toEqual([]); expect(g.inside.life.flags.returned_pocket_dial).toBe(true); });
  it('says when saved cabs change, without reading them all again', () => {
    const m = new Memory(), g = make(m), a = acts(g); let told = 0, reads = 0; const get = m.get.bind(m); m.get = (k) => { reads++; return get(k); }; a.start({ kind: 'story' }); a.pause(true); g.view.subscribe(() => void told++); a.save('a'); expect(told).toBeGreaterThan(0); expect(page.savesOf(g).map((s) => s.slot)).toEqual(['auto', 'a']); a.quit(); reads = 0; for (let i = 0; i < 20; i++) page.pageState(g, library); expect(reads).toBe(0); told = 0; a.erase('a'); expect(told).toBeGreaterThan(0); expect(page.savesOf(g).map((s) => s.slot)).toEqual(['auto']);
    a.start({ kind: 'story' }); (g.inside.shift as { slot: number }).slot = 3; (g.inside.shift as { stage: string }).stage = 'home'; g.save(); expect(page.savesOf(g)[0].job).toBe(3); g.later(); expect(page.savesOf(g)[0].job).toBe(0); const set = m.set.bind(m); m.set = () => { throw new Error('full'); }; g.save(); expect(g.view.state.saveNotice).toBe('full'); m.set = set; g.save(); expect(g.view.state.saveNotice).toBe('');
  });
  it("prints a card for tonight's run without starting it", () => { const g = make(), c: Values['tonight'] = page.runCard(g.tonight()); expect(c!.number).toBe(3); expect(g.view.state.phase).toBe('title'); expect(g.view.state.run).toBeNull(); });
});

it('draws a task as what it is, and keeps the words of one that is counted until it is done', () => {
  const goals = [{ kind: 'do', action: 'savoy', text: 'Turn round. No. Turn round', state: 'going', note: '2 of 6' }, { kind: 'do', action: 'savoy', text: 'Turn round', state: 'done', note: '6 of 6' }, { kind: 'do', action: 'street-strand', text: 'Left Strand', state: 'going', note: '' }, { kind: 'avoid', action: 'horn', text: 'Not a sound', state: 'going', note: '' }, { kind: 'scenic', text: 'Go by the river', state: 'going', note: '' }];
  const v = { fare: { phase: 'riding', people: [], from: '', to: '', goals, race: null }, nav: { mode: 'satnav' } } as unknown as GameView;
  expect(page.jobOf(v, library)!.goals.map((g) => [g.kind, g.keep ?? false, g.note])).toEqual([['turn', true, '2 of 6'], ['turn', false, '6 of 6'], ['way', false, undefined], ['never', false, undefined], ['scenic', false, undefined]]);
});
