// Run the game clock across the break between the last spoken syllable and the answer.
// Sample screens alone cannot reproduce that break.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { gridMap } from '../../tests/fixtures/gridMap';
import { compileRide } from '../../tools/story/compile';
import { NO_INPUT } from '../contracts';
import { GameController } from '../game';
import { createSimWorld } from '../sim/world';
import { emptyLibrary } from '../story';
import { connect } from './connect';
import { atHatch, shelf } from './hatch';
import { DEFAULTS } from './settings';
import { createUiState } from './state';

it('tears the paper on cue, holds the question and carries the chosen destination to the credits', () => {
  const library = emptyLibrary();
  const common = readFileSync('content/drive.ink', 'utf8');
  const script = compileRide('last-page', readFileSync('src/story/hut/last-page.ink', 'utf8'), common, 'scene');
  const january = compileRide('visiting-hours', readFileSync('src/story/rides/visiting-hours.ink', 'utf8'), common);
  expect(january.script).toBeDefined();
  library.rides.push(january.script!);
  expect(script.script).toBeDefined();
  library.scenes.push(script.script!);
  const saved = new Map<string, string>();
  const storage = { get: (key: string) => saved.get(key) ?? null, set: (key: string, value: string) => saved.set(key, value), remove: (key: string) => saved.delete(key) };
  const game = new GameController({ world: createSimWorld({ map: gridMap(), seed: 1 }), library, storage });
  const state = createUiState(structuredClone(DEFAULTS));
  const link = connect({ state, slip: () => {} }, game, library);
  const until = (done: () => boolean): void => {
    for (let i = 0; i < 60 * 80 && !done(); i++) game.tick({ ...NO_INPUT, brake: 1 });
    expect(done()).toBe(true);
  };
  try {
    game.startChapter(12, 'night');
    game.inside.shift!.stage = 'home';
    game.later();
    until(() => !!state.talk.value.tearPage);
    expect(state.screen.value).toBe('hut');
    expect(state.talk.value.choices).toHaveLength(0);
    until(() => !game.view.state.story?.line && state.talk.value.choices.length === 4);
    // The first answer decides who keeps the run. The second is the destination.
    expect(state.talk.value.line?.text).toContain('remember the run');
    game.choose(1);
    until(() => state.talk.value.choices.length === 0);
    until(() => !game.view.state.story?.line && state.talk.value.choices.length === 4);
    expect(state.talk.value.line?.text).toBe('Where to?');
    game.choose(1);
    until(() => state.year.value?.ending === 'drive');
    expect(state.screen.value).toBe('year');
    expect(state.talk.value.tearPage).toBe(false);
    game.afterCredits();
    expect(state.screen.value).toBe('drive');
    expect(game.view.state.clock).toMatchObject({ month: 1, day: 2, text: '20:05' });
    until(() => !!state.talk.value.line);
    expect(game.inside.fare?.id).toBe('visiting-hours');
    expect(state.talk.value.line?.speaker).toBe('laurie');
  } finally { link.stop(); }
});

it('does not put a missing postcard or badger back on the shelf', () => {
  const { item } = shelf({ month: 12, contents: ['calendar-page'] });
  expect(item).toBe('calendar-page');
  expect(shelf({ month: 10, contents: ['printouts'] }).item).toBe('printouts');
});
it('has the same run on the wall as the one Terry calls, and keeps the last turn back until he has', () => {
  const called = readFileSync('content/hut/the-whole-way.ink', 'utf8'), wall = (month: number) => atHatch(month).wall!.map((r) => r.street);
  let from = 0;
  for (const turn of wall(1).join(', ').replace(', L …', '').split(/, (?=[LRF] |Left )/)) {
    const words = turn.replace(/^L /, 'Left ').replace(/^R /, 'Right ').replace(/^F /, 'Forward ').replace('’', "'"), at = called.indexOf(words, from);
    expect(at, `"${words}" is not the next turn of the run`).toBeGreaterThan(from); from = at;
  }
  expect(called.slice(from)).toContain('Temple Place. Set down on right.');
  expect([wall(11).at(-1), wall(12).at(-1)]).toEqual(['L Savoy Place, L Embankment, L …', 'L Savoy Place, L Embankment, L Temple Place']);
});
