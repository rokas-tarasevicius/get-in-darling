/** Everything that stays with you between shifts: the tin, the badge, the cab and what you owe on it. Money is in pence. */
import type { CabTuning } from '../contracts';
import type { Flags } from '../story';
import type { Half } from './calendar';
import { pounds } from './tariff';

export type LedgerKind = 'fare' | 'tip' | 'rent' | 'food' | 'charge' | 'clean' | 'repair' | 'fine' | 'arch' | 'reward' | 'other';
export interface LedgerEntry { month: number; half: Half; minutes: number; kind: LedgerKind; text: string; pence: number }
export interface LostItem { id: string; thing: string; /** The ride it came from. */ from: string; name: string; month: number; story: boolean }
export interface RideRecord { month: number; half: Half; outcome: FareOutcome; fare: number; tip: number; seconds: number; /** What the sat-nav said. */ satnavSeconds: number | null; goals: boolean[] }
export type FareOutcome = 'paid' | 'runner' | 'free' | 'gave-up' | 'thrown-out';
export interface ChapterRecord { month: number; half: Half; takings: number; kept: number; fares: number; satnavBeaten: number }
export interface RunRecord { date: string; seconds: number; satnavSeconds: number; tries: number }
export interface Life {
  /** Balance still to be billed. Missing until Terry hands the cab over. */
  cabBalance?: number;
  /** One seal per year. */ brassUsed?: boolean;
  money: number; ledger: LedgerEntry[]; points: number; /** Points given this year, for the examiner's face. */ offences: number; upgrades: string[];
  battery: number; dirt: number; damage: number; lost: LostItem[]; flags: Flags; rides: Record<string, RideRecord>; chapters: ChapterRecord[]; runs: RunRecord[];
  /** Street fares heard, by id, with a count: the ones heard least come round first. */ heard: Record<string, number>; seenScenes: string[];
  navigation: 'satnav' | 'knowledge'; /** Rent owing, and for how many shifts. */ rent: { due: number; shifts: number }; /** What you have had off the hatch, and how often. */ eaten: Record<string, number>; /** Lessons done. */ learned: string[]; stats: { /** Real seconds at the wheel. */ seconds: number; fares: number; runners: number; satnavBeaten: number; metres: number; savoys: number; best: number; /** Questions there have been, answered or not. */ answers: number };
}
export const newLife = (): Life => ({
  money: 4000, ledger: [], points: 0, offences: 0, upgrades: [], battery: 0.9, dirt: 0.1, damage: 0, lost: [], flags: {}, rides: {}, chapters: [], runs: [], heard: {}, seenScenes: [],
  navigation: 'satnav', rent: { due: 0, shifts: 0 }, eaten: {}, learned: [], stats: { seconds: 0, fares: 0, runners: 0, satnavBeaten: 0, metres: 0, savoys: 0, best: 0, answers: 0 },
});

/** One night's share of the week's rent on an electric cab: about a quarter of what a decent night brings in, as it is for real ones. */
export const RENT = 2000;
export const SALE = { month: 11, price: 40000, instalment: RENT };
/** Half of what it is in the street: a wild night has to be something the next one can pay for. */
export const FINE = 5000, FINE_POINTS = 3, POINTS_LIMIT = 12;
const LEDGER_KEEPS = 240;

export function post(life: Life, e: LedgerEntry): void { life.money += e.pence; life.ledger.push(e); if (life.ledger.length > LEDGER_KEEPS) life.ledger.splice(0, life.ledger.length - LEDGER_KEEPS); }

export interface Upgrade { id: string; part: 'motor' | 'tyres' | 'brakes' | 'springs' | 'button'; name: string; price: number; about: string; tuning: Partial<CabTuning>; /** Only once this many chapters are behind you. */ after: number; needs?: string }
/** What the arch can do to a cab. Prices in pence. */
export const UPGRADES: Upgrade[] = [
  { id: 'pads', part: 'brakes', name: 'Proper brake pads', price: 4000, about: 'The old ones were mostly rust and optimism.', tuning: { brakes: 1.2 }, after: 0 },
  { id: 'tyres', part: 'tyres', name: 'Winter tyres', price: 6000, about: 'Off a hearse. Hardly used in anger.', tuning: { grip: 1.12 }, after: 0 },
  { id: 'springs', part: 'springs', name: 'Bus springs', price: 5500, about: 'She will not lean so much. Your spine may notice.', tuning: { suspension: 1.25 }, after: 1 },
  { id: 'chip', part: 'motor', name: 'A word with the motor', price: 9000, about: 'She plugs in a laptop, says "don’t ask", and does not blink for ten minutes.', tuning: { power: 1.18 }, after: 2 },
  { id: 'discs', part: 'brakes', name: 'Discs off a police Volvo', price: 10000, about: 'Fell off the back of a constabulary.', tuning: { brakes: 1.42 }, after: 3, needs: 'pads' },
  { id: 'slicks', part: 'tyres', name: 'Rally rubber', price: 12000, about: 'Sticks to anything. Also picks up most of it.', tuning: { grip: 1.24 }, after: 4, needs: 'tyres' },
  { id: 'button', part: 'button', name: 'The button', price: 15000, about: 'It is red, it is under the dash, and you are not to press it in front of a passenger.', tuning: { boost: 1.5 }, after: 5 },
  { id: 'motor', part: 'motor', name: 'Second motor', price: 20000, about: 'From a milk float that had dreams.', tuning: { power: 1.4 }, after: 6, needs: 'chip' },
];
/** What the cab is now: the best of each thing fitted. */
export function tuningOf(life: Life): CabTuning {
  const t: CabTuning = { power: 1, grip: 1, brakes: 1, suspension: 1, boost: 1 };
  for (const u of UPGRADES) if (life.upgrades.includes(u.id)) for (const k of Object.keys(u.tuning) as (keyof CabTuning)[]) t[k] = Math.max(t[k], u.tuning[k]!);
  return t;
}
export const hasButton = (life: Life): boolean => life.upgrades.includes('button');
export function upgradeState(life: Life, u: Upgrade): 'fitted' | 'later' | 'first' | 'dear' | 'ready' { return life.upgrades.includes(u.id) ? 'fitted' : life.chapters.length < u.after ? 'later' : u.needs && !life.upgrades.includes(u.needs) ? 'first' : life.money < u.price ? 'dear' : 'ready'; }

export interface Bill { kind: LedgerKind; text: string; pence: number }
/** What has to be put right before the cab goes out again. The rent is separate: you hand that over yourself. */
export function billsFor(life: Life): Bill[] {
  const out: Bill[] = [];
  const charge = Math.round((1 - life.battery) * 1600 / 50) * 50; if (charge >= 50) out.push({ kind: 'charge', text: `Charging, ${Math.round((1 - life.battery) * 100)}% of a battery`, pence: -charge });
  if (life.dirt > 0.55) out.push({ kind: 'clean', text: 'Jet wash', pence: -900 });
  if (life.damage > 0.12) out.push({ kind: 'repair', text: life.damage > 0.6 ? 'Panel beating. He sucked his teeth for a full minute' : 'Knocking out a dent', pence: -Math.round(life.damage * 4500 / 100) * 100 });
  return out;
}
export function settle(life: Life, when: { month: number; half: Half; minutes: number }): Bill[] { const bills = billsFor(life); for (const b of bills) post(life, { ...when, ...b }); life.battery = 1; life.dirt = 0; life.damage = 0;
  if (life.cabBalance === undefined) { life.rent.due += RENT; life.rent.shifts++; }
  else if (life.cabBalance > 0) {
    const amount = Math.min(life.cabBalance, SALE.instalment);
    life.cabBalance -= amount;
    const payment: Bill = { kind: 'rent', text: life.cabBalance ? 'Cab instalment' : 'Last cab instalment', pence: -amount };
    bills.push(payment); post(life, { ...when, ...payment });
  }
  if (when.month === SALE.month && life.cabBalance === undefined) {
    const cash = life.money >= SALE.price + life.rent.due;
    life.cabBalance = cash ? 0 : SALE.price;
    life.flags.cab_bought = cash ? 'cash' : 'terms';
    const sale: Bill = { kind: 'other', text: cash ? 'Bought the cab outright' : 'Bought the cab on terms', pence: cash ? -SALE.price : 0 };
    bills.push(sale); post(life, { ...when, ...sale });
  }
  life.points = Math.max(0, life.points - 1); return bills; }

/** What it costs to get out of the back seat: crumbs, mud, or gloves. */
export const MESS = [0, 300, 900, 2000] as const;
/** After three shifts he stops waiting for the hatch and takes it, slate or no slate. */
export function rentMan(life: Life, when: { month: number; half: Half; minutes: number }): number { if (life.rent.shifts < 3) return 0; const due = life.rent.due; post(life, { ...when, kind: 'rent', text: `Terry came round in a tie, ${life.rent.shifts} shifts`, pence: -due }); life.rent = { due: 0, shifts: 0 }; return due; }
export function payRent(life: Life, when: { month: number; half: Half; minutes: number }): boolean { if (life.rent.due <= 0 || life.money < life.rent.due) return false; post(life, { ...when, kind: 'rent', text: life.rent.shifts > 1 ? `Cab rent, ${life.rent.shifts} shifts` : 'Cab rent, tonight’s share', pence: -life.rent.due }); life.rent = { due: 0, shifts: 0 }; return true; }

export interface Offence { text: string; pence: number; /** Points given for this one. */ points: number }
/** The first in a shift is a morning on a course; after two they have run out of envelopes. */
export const COURSE = 2000, LETTERS = 2;
/**
 * The letter that comes afterwards. `nth` is how many there have been this shift already. Null when nothing comes of it.
 * At twelve points the Public Carriage Office wants a word, and the word costs a day.
 */
export function offend(life: Life, what: string, when: { month: number; half: Half; minutes: number }, nth = 1): Offence | null {
  if (nth >= LETTERS) return null;
  life.offences++;
  let text = `${what}: a morning on the awareness course`, pence = -COURSE, points = 0;
  if (nth > 0) { points = FINE_POINTS; life.points += points; text = `${what}: ${pounds(FINE)} and ${points} points`; pence = -FINE; }
  if (life.points >= POINTS_LIMIT) { life.points = 6; text = `${what}: twelve points, and a day in front of the Public Carriage Office`; pence = -FINE * 2; }
  post(life, { ...when, kind: 'fine', text, pence });
  return { text, pence, points };
}
/** As far down as the hut will let anybody go. */
export const SLATE = -10000;
/** Nobody says who put in, or how much. Returns what was in the mug. */
export function whipRound(life: Life, when: { month: number; half: Half; minutes: number }): number { if (life.money >= SLATE) return 0; const pence = SLATE - life.money; post(life, { ...when, kind: 'other', text: 'The hut had a whip-round. Nobody will say who', pence }); return pence; }
/** Handing something in is worth a little money and a lot of conversation. */
export const rewardFor = (item: LostItem): number => (item.story ? 1000 : 300 + (item.thing.length * 37) % 500);
