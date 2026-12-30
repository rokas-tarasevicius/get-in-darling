import { describe, expect, it } from 'vitest';
import { NO_INPUT } from '../../src/contracts';
import { GameController, type GameView } from '../../src/game';
import { createSimWorld } from '../../src/sim/world';
import { connect, gameActions, goalWords, same, spotsOf } from '../../src/ui/connect';
import { DEFAULTS } from '../../src/ui/settings';
import { createUiState, type Goal, type Slip } from '../../src/ui/state';
import { withStandIns } from '../../tools/bot/standins';
import { libraryOf, readContent } from '../../tools/story/files';
import { gridMap } from '../fixtures/gridMap';

const library = withStandIns(libraryOf(readContent()), true), map = gridMap();
class Memory { m = new Map<string, string>(); get(k: string): string | null { return this.m.get(k) ?? null; } set(k: string, v: string): void { this.m.set(k, v); } remove(k: string): void { this.m.delete(k); } }
function setUp() {
  const game = new GameController({ world: createSimWorld({ map, seed: 3 }), library, storage: new Memory(), seed: 3, today: () => '2026-12-27' }), state = createUiState(structuredClone(DEFAULTS)), slips: Slip[] = []; state.simMap.value = map;
  const link = connect({ state, slip: (s) => void slips.push(s) }, game, library), a = gameActions(game), run = (seconds: number, until: (v: GameView) => boolean): boolean => { for (let i = 0; i < seconds * 60; i++) { game.tick(NO_INPUT); if (until(game.view.state)) return true; } return false; };
  const getIn = (): void => { const f = game.inside.waiting!.plan.from; game.world.placeCab(f.x + Math.cos(f.heading) * 2.1, f.z + Math.sin(f.heading) * 2.1, f.heading); };
  return { game, state, slips, link, a, run, getIn };
}

describe('the interface joined to the game', () => {
  it('follows a night from the front page to the hut and the next month', () => {
    const { game, state: s, a, run, getIn, slips } = setUp();
    expect(s.screen.value).toBe('title'); expect(s.tonight.value!.number).toBe(3); expect(s.spots.value.length).toBeGreaterThan(3);
    a.start({ kind: 'story' }); expect(s.screen.value).toBe('drive'); expect(s.shift.value.next!.time).toMatch(/^\d\d:\d\d$/); expect(s.meter.value.state).toBe('for-hire');
    getIn(); expect(run(8, (v) => v.fare?.phase === 'riding')).toBe(true); run(0.3, () => false); expect(s.job.value!.people[0].name).toBe('Crystal Pallas'); expect(s.way.value).toMatchObject({ mode: 'satnav' }); expect(s.way.value.route).toBe(game.view.state.nav.route);
    expect(run(60, (v) => !!v.story?.choices.length)).toBe(true); expect(s.talk.value.choices.length).toBeGreaterThan(1); const line = s.talk.value; run(0.4, () => false); if (s.talk.value.line?.id === line.line?.id) expect(s.talk.value).toBe(line);
    game.inside.fare!.throwOut('for the test'); expect(run(16, (v) => v.reading)).toBe(true); expect(s.screen.value).toBe('receipt'); expect(s.receipt.value!.unpaid).toBe('Not paid: for the test'); a.tearReceipt(); expect(s.screen.value).toBe('drive');
    (game.inside.shift as { stage: string }).stage = 'home'; run(0.2, () => false); expect(s.shift.value.home).toBe(true); expect(s.can.value.skip).toBe(true); a.skip!(); expect(s.screen.value).toBe('hut'); expect(s.hut.value).toMatchObject({ points: 0, record: { fares: 1 } }); expect(s.map.value.cotton!.length).toBe(1);
    a.go('year'); expect(s.year.value!.over).toBe(false); a.startShift(2, 'night'); expect(s.screen.value).toBe('drive'); expect(slips.some((x) => x.kind === 'tip')).toBe(false);
  });
  it('says what a street fare paid in one slip, tip and all', () => {
    const { game, slips } = setUp(), r = { kind: 'street', fare: 900, extras: 0, tip: 150, from: 'Frith Street', to: 'Euston', left: ['a glove'], outcome: 'paid' };
    (game as unknown as { events: { emit(k: string, e: unknown): void } }).events.emit('receipt', r); expect(slips).toEqual([{ kind: 'fare', amount: 900, tip: 150, what: 'Frith Street to Euston' }, { kind: 'left', what: 'a glove' }]);
  });
  it('comes back from a cruise with what it came to', () => { const { state: s, a, run } = setUp(); a.start({ kind: 'cruise', set: { month: 11, minutes: 1400, weather: 'rain', place: s.spots.value[0].id, radio: true } }); expect(s.shift.value.mode).toBe('cruise'); run(1, () => false); a.quit(); expect(s.screen.value).toBe('cruise'); expect(s.cruiseEnd.value).toEqual({ fares: 0, takings: 0, streets: expect.any(Number), best: 0 }); a.quit(); expect(s.screen.value).toBe('title'); });
  it('lets go of the game', () => { const { game, state: s, link, a } = setUp(); link.stop(); a.start({ kind: 'story' }); expect(game.view.state.phase).toBe('driving'); expect(s.screen.value).toBe('title'); });
});

it('puts the numbers of the game into words', () => {
  const g = (kind: Goal['kind'], note: string, state: Goal['state'] = 'open'): string | undefined => goalWords({ kind, text: '', note, state }).note;
  expect([g('smooth', '82%'), g('smooth', '61%', 'risk'), g('smooth', '40%', 'missed'), g('arrive-by', '4 min'), g('arrive-by', '3 min late', 'risk'), g('beat-satnav', '-40s'), g('beat-satnav', '+12s', 'risk'), g('beat-satnav', '-2s'), g('wait', '12 of 60s'), g('lose-tail', 'still there', 'risk')])
    .toEqual(['Steady', 'Easy does it', undefined, '4 min left', '3 min late', '40 seconds up on it', '12 seconds behind it', 'Neck and neck', '0:48 to go', 'still there']);
});
it('knows the same thing when it sees it', () => { const r = new Float32Array(3); expect(same({ a: [1, { b: r }] }, { a: [1, { b: r }] })).toBe(true); expect(same({ a: r }, { a: new Float32Array(3) })).toBe(false); expect(same({ a: 1 }, { a: 1, b: undefined })).toBe(false); expect(same([], {})).toBe(false); });
it('offers places all over town to start a cruise', () => { const all = spotsOf(map); expect(new Set(all.map((x) => x.id)).size).toBe(all.length); expect(all.length).toBeLessThanOrEqual(40); });
