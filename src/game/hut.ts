/** The green shelter: what is on the board, what is on the hatch, and what the rent man wants. */
import type { Flags } from '../story';
import type { ChapterRecord } from './life';

export interface Food { id: string; name: string; note: string; price: number; section: 'Rolls' | 'Hot' | 'Sweet' }
export const FOODS: Food[] = [
  { id: 'tea', name: 'Tea', note: 'Since five o’clock. You could stand a spoon in it', price: 120, section: 'Hot' },
  { id: 'coffee', name: 'Coffee', note: 'It is brown and it is hot. Do not ask', price: 150, section: 'Hot' },
  { id: 'soup', name: 'Soup', note: 'Of the day. Reet has not said which day', price: 380, section: 'Hot' },
  { id: 'pie', name: 'Pie, mash and liquor', note: 'Fridays, if she feels like it', price: 750, section: 'Hot' },
  { id: 'bacon-roll', name: 'Bacon roll', note: 'Red, brown, or you can leave', price: 420, section: 'Rolls' },
  { id: 'egg-roll', name: 'Egg roll', note: 'Goes down your arm', price: 380, section: 'Rolls' },
  { id: 'sausage-roll', name: 'Sausage in a roll', note: 'Two sausages, no questions', price: 450, section: 'Rolls' },
  { id: 'bread-pudding', name: 'Bread pudding', note: 'Counts as ballast', price: 260, section: 'Sweet' },
  { id: 'biscuit', name: 'A biscuit', note: 'From the tin. One', price: 50, section: 'Sweet' },
];
/** Chalked under the board, by month. */
export const BOARD = [
  'Kipper season. Nobody has two pennies to rub.', 'No flowers in the hut. I sneeze.', 'Whoever parked across the hatch, I know your mother.', 'If you ran it, you can sit. If you drove it, wipe your feet.',
  'Hay fever is not a reason.', 'Glitter does NOT come out of the fryer.', 'Hut is 41 degrees. I am 42. Think on.', 'Closed Monday. Open really.',
  'New menu. Same food.', 'The noise is the fridge.', 'No bangers in the hut. That includes you, Terry.', 'Mince pies. Do not ask what year.',
] as const;
/** Shelley, under the arch, by how much you have spent with her. */
export const MECHANIC = ['I can make it quicker. I can make it stop. I cannot make it both by Tuesday.', 'She is starting to like me. Do not tell the manufacturer.', 'You drive it like you stole it. Did you steal it?', 'There is nothing left in here that came with it.'] as const;
export const mechanicSays = (fitted: number): string => MECHANIC[Math.min(MECHANIC.length - 1, Math.ceil(fitted / 2.5))];
/** The night in one line. */
export function wordOn(r: ChapterRecord | null, month: number): string { if (!r) return BOARD[(month - 1) % 12]; if (r.fares === 0) return 'Did you go out at all?'; if (r.kept < 0) return 'You paid them to sit in it, by the look of that.'; return BOARD[(r.month - 1) % 12]; }
export const LATE = 500;

/** What can be seen through the hatch. An empty string means the sign is blank. */
export const SIGNS = [
  '£26,500 ONO', '£26,500 NO TIMEWASTERS', '£25,000 (SOME LOBSTER)', '£24,000',
  '£11,000 (SMELL)', '£10,500', 'WILL SWAP', '£9,000 NO BRIDGES',
  '£400', 'NOT FOR SALE', '', 'SOLD, TO BUTTER',
] as const;
const DRESSING: [from: number, until: number, items: string[]][] = [
  [1, 12, ['wall', 'standard-lamp', 'colins-mug', 'raffle', 'swear-jar', 'ledger']],
  [2, 2, ['hospital-letter']],
  [2, 8, ['dachshund', 'daves-mug']],
  [3, 3, ['museum-letter']],
  [3, 11, ['raymond']],
  [3, 12, ['cab-drawing']],
  [4, 4, ['dominoes']],
  [5, 5, ['tape-measure']],
  [5, 12, ['seven-dials-postcard']],
  [5, 12, ['umbrella', 'imogens-mug']],
  [7, 7, ['desk-fan']],
  [7, 12, ['binoculars']],
  [9, 10, ['red-string', 'printouts']],
  [9, 12, ['dachshund-on-chair', 'daves-mug-turned', 'notebooks', 'map']],
  [11, 11, ['laptop', 'lobster-shell']],
  [12, 12, ['toothbrush', 'hamper', 'raymond-bow-tie', 'calendar-page', 'moped-with-map', 'cab-under-tarpaulin']],
];
export function dressing(month: number, flags: Flags): { sign: string; contents: string[] } {
  const contents = DRESSING.flatMap(([first, last, things]) => month >= first && month <= last ? things : []);
  if (month >= 10 && flags.dervla_knows !== false) contents.push('badger');
  if (month === 12 && flags.helen_safe !== false) contents.push('postcard');
  return { sign: SIGNS[month - 1] ?? '', contents };
}
