/** Notes beside the map. The driver can bring a street back early, before the hut agrees about it. */
import { dressing } from '../game/hut';
import type { Hut, Year } from './state';

// First choice in each month is the new arrival. The game can leave out the postcard or the badger.
const arrivals = ['colins-mug', 'hospital-letter', 'museum-letter', 'dominoes', 'tape-measure', 'umbrella',
  'desk-fan', 'binoculars', 'notebooks', 'badger', 'toothbrush', 'postcard'];
const descriptions: Record<string, string> = {
  'colins-mug': 'Colin’s mug.', 'hospital-letter': 'A hospital letter.', 'museum-letter': 'Museum envelope.',
  dominoes: 'A box of dominoes.', 'tape-measure': 'A tape measure.', umbrella: 'One leaky brolly.',
  'desk-fan': 'A little fan.', binoculars: 'Binoculars.', notebooks: 'New notebooks.', badger: 'A badger.',
  toothbrush: 'A toothbrush.', postcard: 'A postcard.', printouts: 'A stack of printouts.', 'calendar-page': 'A calendar page.',
};
export function shelf(h: Pick<Hut, 'month' | 'contents'>): { item: string; title: string } {
  const item = [arrivals[h.month - 1], 'calendar-page', 'printouts', 'colins-mug'].find(x => h.contents?.includes(x)) ?? 'colins-mug';
  return { item, title: descriptions[item] };
}

// Street, clue, the objection in red and the month the last witness comes in. The hut reads these out all year, word for word, and the last night is the exam:
// they have to be the words in content/hut/red-ink.ink and content/rides/go-round.ink, and the turns have to be right.
const notes: [string, string, string, number][] = [
  ['Leave on left Caledonian Road', 'Ten past eleven. The telephone box', 'Which one', 9],
  ['R Marchmont Street', 'There is a shop. One does not stop at the shop', 'Then why go', 2],
  ['L Bernard Street', 'Not the Square. Never the Square', 'It’s quicker', 3],
  ['F Lamb’s Conduit Street', 'The little windows were shut', 'What windows', 3],
  ['L Queen Square', 'Nobody', 'That’s run two', 3],
  ['L Theobalds Road, and turn round', 'One umbrella. It was not raining', 'There’s a hole in it', 12],
  ['R High Holborn, R Arthur Street', 'It has my name on it', 'That’s by the Monument', 4],
  ['L Charing Cross Road', 'It is a Monday. Kittens', 'Buses only', 12],
  ['R Sutton Row', 'There was a sandwich. Cheese and pickle', 'Get him one', 6],
  ['F Greek Street', 'Shake hands with the door', 'Hands what', 7],
  ['F St Martin’s Lane', 'Fagin has gone home without his scarf', 'Poor old sod', 8],
  ['Left at the nurse', 'My lodger', 'What nurse', 10],
  ['L York Buildings, L Lower Robert Street', 'And then it goes dark', 'He’s said it himself', 10],
  ['L Savoy Place, L Embankment, L', 'And then a noise. A very big noise', 'Left where', 11],
];
/** He never says the last turn. Terry does, in November, and crosses out "Rubbish". From then on it is all up there, for whoever has to call it on New Year's Eve. */
export const calledThrough = (month: number): boolean => month > 11;

export function atHatch(month: number, found: Year['run321'] = []): Pick<Hut, 'contents' | 'sign' | 'wall'> {
  const wall = notes.map(([turn, memory, note, when], i) => [turn + (i < notes.length - 1 ? '' : calledThrough(month) ? ' Temple Place' : ' …'), memory, note, when] as const).map(([street, memory, note, when]) => ({
    street, memory, note, proved: month >= when || found.some(({ name }) => !!name && street.toLowerCase().includes(name.toLowerCase())),
  }));
  return { wall, ...dressing(month, {}) };
}
