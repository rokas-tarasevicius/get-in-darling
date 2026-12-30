/** Every word in the game, in one chunk. Import it through `loadLibrary`, not directly, so it downloads on its own. */
import type { Character } from '../contracts';
import places from '../../content/places.json';
import type { Library, RideScript } from './script';

const of = (files: Record<string, RideScript | null>): RideScript[] => Object.values(files).filter((s): s is RideScript => s !== null);
const people = import.meta.glob<Character>('/content/characters/*.json', { eager: true, import: 'default' });
export const library: Library = {
  rides: of(import.meta.glob<RideScript | null>('/content/rides/*.ink', { eager: true, import: 'default' })), hails: of(import.meta.glob<RideScript | null>('/content/hails/*.ink', { eager: true, import: 'default' })), scenes: of(import.meta.glob<RideScript | null>('/content/hut/*.ink', { eager: true, import: 'default' })),
  characters: Object.fromEntries(Object.values(people).map((c) => [c.id, c])), places: places as Library['places'],
};

/** A full ending even in a partial collection. Each part gives way to the writer's file. */
if (!library.scenes.some((s) => s.scene?.finale)) library.scenes.push(...of(import.meta.glob<RideScript | null>('/src/story/hut/*.ink', { eager: true, import: 'default' })));
if (!library.rides.some((s) => s.ride.epilogue)) library.rides.push(...of(import.meta.glob<RideScript | null>('/src/story/rides/*.ink', { eager: true, import: 'default' })));
