/** Which pieces of the map a landmark's model takes the place of. A card must hold all pieces of its building that a model claims and no others besides, or none: `replacedToo` (`src/view/city/build/card.ts`) takes every part of a card away as soon as one of its pieces is claimed, and what the model does not cover becomes a hole in the ground. */
import type { Card } from '../../src/contracts/card';
import city from '../../src/view/city/sites/city';
import elephant from '../../src/view/city/sites/elephant';
import southwest from '../../src/view/city/sites/southwest';
import stations from '../../src/view/city/sites/stations';
import west from '../../src/view/city/sites/west';
import westminster from '../../src/view/city/sites/westminster';

const by = new Map<number, string>(); for (const s of [...city, ...elephant, ...southwest, ...stations, ...west, ...westminster]) for (const l of Object.values(s.tiles)) for (const id of l) by.set(id, s.id);
/** What is wrong with a card that shares only some of its pieces with a model, or nothing. */
export const torn = (c: Card): string | null => { const hit = c.of.filter((i) => by.has(i)); return hit.length && hit.length < c.of.length ? `card ${c.id} (${c.name ?? 'no name'}): the model ${by.get(hit[0]!)} takes ${hit.length} of its ${c.of.length} pieces, the rest would be a hole: leave ${hit.slice(0, 6).join(' ')} out of it` : null; };
