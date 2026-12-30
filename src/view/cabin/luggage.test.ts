import { Scene } from 'three';
import { expect, test } from 'vitest';
import { Luggage, meltStage } from './luggage';
import { animal } from '../people/animals';
import { discard } from '../people/pieces';
import { scarfChoice } from '../people/details';
import { cast } from '../people/cast';

test('the examiner and the dancer have distinct silhouettes and the chosen scarf starts in June', () => {
  expect(cast.prewitt.height).toBe(1.83);
  expect(cast.prewitt.props).toContain('felt');
  expect(cast.laurie.height).toBe(1.66);
  expect(cast.laurie.props).toContain('wool');
  for (const choice of ['heart', 'rainbow', 'grey', 'corgi']) {
    expect(scarfChoice(5, choice)).toBe('yellow');
    expect(scarfChoice(6, choice)).toBe(choice);
    expect(scarfChoice(12, choice)).toBe(choice);
  }
  expect(scarfChoice(1)).toBe('yellow');
});

test('luggage changes without changing seats and is removed on disposal', () => {
  const scene = new Scene(),
    cargo = new Luggage(scene);
  const seats = [{ id: 'dougie' }];
  expect(cargo.arrange([], seats, 0.1, 0)).toBeUndefined();
  expect(cargo.arrange(['lamp', 'mattress'], seats, 0.1, -0.6)).toBeDefined();
  const loaded = scene.children[0];
  cargo.arrange(['lamp', 'mattress'], seats, 0.1, 0);
  expect(scene.children[0]).toBe(loaded);
  expect(cargo.arrange([], seats, 0.1, 0)).toBeUndefined();
  expect(loaded.parent).toBeNull();
  cargo.dispose();
  expect(scene.children).toHaveLength(0);
});

test('three story markers give five distinct snowmen and respect cleared props', () => {
  expect([
    meltStage(['snowman'], 0),
    meltStage(['snowman'], 30),
    meltStage(['snowman-small'], 0),
    meltStage(['snowman-small'], 50),
    meltStage(['snowman-melted'], 0),
  ]).toEqual([0, 1, 2, 3, 4]);
  const scene = new Scene(),
    kit = new Luggage(scene),
    seats = [{ id: 'crystal-dad' }];
  for (const id of [
    'snowman',
    'snowman-small',
    'snowman-melted',
    'bearskin',
    'covered-flower',
    'corpse-flower',
    'foil-blanket',
    'grey-kilt',
    'horse',
    'dinosaur',
  ] as const) {
    const shot = kit.arrange([id], seats, 1, 0.6, true, 0.8);
    expect(shot?.fov, id).toBeGreaterThan(12);
    expect(scene.children).toHaveLength(1);
    expect(scene.children[0].children.length, id).toBeGreaterThan(0);
  }
  expect(kit.arrange([], seats, 1, 0)).toBeUndefined();
  kit.dispose();
});
test('animal roles have no human skinned meshes', () => {
  for (const id of ['duchess', 'asset', 'gladys', 'raymond']) {
    const actor = animal(cast[id].animal!);
    actor.pose(3, true);
    actor.root.updateMatrixWorld();
    actor.root.traverse((o) => {
      expect(o.type).not.toBe('SkinnedMesh');
      expect(o.matrixWorld.elements.every(Number.isFinite)).toBe(true);
    });
    discard(actor.root);
  }
});
