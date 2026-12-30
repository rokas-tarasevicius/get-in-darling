/** Believable stand-in data for every screen: for `dev/ui.html`, the tests, and anyone wiring the interface up. Not used by the game. */
import type { Choice, Line } from '../contracts';
import type { Arch, CruiseSet, Hut, Job, Lesson, LedgerRow, Live, Loading, Meter, Person, Receipt, Save, ShiftInfo, SimLike, Slip, Spot, Street, Talk, TimeCard, TonightRun, UiState, Year } from './state';
import { atHatch } from './hatch';
import { QUIET } from './state';

export const PEOPLE = {
  prewitt: { id: 'prewitt', name: 'Mr Prewitt', colour: '#d9c58b' }, crystal: { id: 'crystal', name: 'Crystal Pallas', colour: '#f2a7c8' }, dad: { id: 'crystal-dad', name: 'Dad', colour: '#b9c4a7' },
  jonty: { id: 'jonty', name: 'Jonty', colour: '#f3b27a' }, bex: { id: 'bex', name: 'Bex', colour: '#a5dcd0' }, gerald: { id: 'gerald', name: 'The Rt Hon. Gerald Fanshawe-Pike MP', colour: '#9fc3ea' }, reet: { id: 'reet', name: 'Big Reet', colour: '#f0b36a' },
} satisfies Record<string, Person>;

const line = (speaker: Person | 'radio' | 'narrator', text: string, more: Partial<Line> = {}): Line => ({ id: `sample.${text.length}.${text.slice(0, 12)}`, speaker: typeof speaker === 'string' ? speaker : speaker.id, text, emotion: 'neutral', duration: 30, ...more });
const says = (who: Person, text: string, more: Partial<Line> = {}, choices: string[] = [], time: number | null = null): Talk => ({ line: line(who, text, more), speaker: who, time, choices: choices.map((c, index): Choice => ({ index, text: c, ...(c === '...' ? { silence: true } : {}) })) });

const terry = { id: 'terry', name: 'Terry', colour: '#dfce93' };
export const CHANGEOVER = [
  says(terry, 'First one said the Ritz. Meant the crackers.'),
  says(terry, 'One to Marchmont Street. Made me pass the shop twice.'),
  says(terry, 'And your last one’s left a wet umbrella on my seat. My seat.'),
];
export const TALKS: Record<string, Talk> = {
  quiet: QUIET,
  where: says({ id: 'yusuf', name: 'Yusuf', colour: '#e5bb82' }, 'Where to?', {}, ['Home.', 'Just drive.', 'Go round again.', '...']),
  turn: says(PEOPLE.prewitt, 'And at the end of Bernard Street, driver?', {}, ['Right, Grenville Street.', 'Left, Brunswick Square.', 'Forward, Russell Square.', '...'], 20),
  voice: says(PEOPLE.prewitt, 'It’s you.', { emotion: 'whisper' }),
  short: says(PEOPLE.crystal, 'Lower Marsh, darling. And drive like there\'s a baby in the boot.'),
  choices: says(PEOPLE.crystal, 'Oh, here he is. "Dad, do not answer".', { emotion: 'tired' }, ['You get that, I don\'t mind.', 'Bit late for him, isn\'t it?', '...'], 6),
  four: says(PEOPLE.prewitt, 'Run three hundred and twenty-one. Leave on the left. Call it.', {}, ['There are only three hundred and twenty, sir.', 'Leave on left Savoy Court. Right Strand.', 'You failed me nine times, Mr Prewitt.', '...'], 10),
  // The longest the writers' rules allow: 26 words, and four answers of 60 letters.
  longest: says(PEOPLE.gerald, 'I have represented the people of North West Hampshire for twenty-two years, driver, and never once, not once, been late for a vote that actually mattered.', { emotion: 'smug' }, ['Then you\'d better hope this one doesn\'t matter, sir. Eh?', 'Bridge is shut. It\'s Horseferry Road, sir, or it\'s nothing.', 'Twenty-two years and you still say "driver". Out you get.', '...'], 8),
  action: { ...says(PEOPLE.crystal, 'Did he say anything?', { emotion: 'whisper' }, ['He said, "Night, Chris."', 'Hand her the phone', '...'], 12), choices: [{ index: 0, text: 'He said, "Night, Chris."' }, { index: 1, text: 'Hand her the phone', action: true }, { index: 2, text: '...', silence: true }] },
  shout: says(PEOPLE.crystal, 'That\'s my ear. You\'ve had me draw on my ear.', { emotion: 'shout' }),
  phone: says(PEOPLE.dad, 'Shift over, Duchess. That\'s my side.', { via: 'phone' }),
  whisper: says(PEOPLE.crystal, 'Duchess is the dog. He couldn\'t look at me in a frock, then he goes and gets a Duchess.', { emotion: 'whisper' }),
  swear: says(PEOPLE.crystal, 'Nine years we\'ve not spoken. But his arse keeps in touch.', { emotion: 'laugh' }),
  radio: { line: line('radio', 'And if you are stuck on the Embankment tonight, so is everybody else, so be nice to each other.', { via: 'radio' }), speaker: { id: 'radio', name: 'Radio', colour: '#e8d9a8' }, choices: [], time: null },
  hut: says(PEOPLE.reet, 'Sit down, you look like a wet Sunday. Tea\'s stewed. So am I.', {}, ['Has Terry been in?', 'What do you know about a run three-two-one?', '...'], null),
};

export const STREETS: Record<string, Street> = {
  fresh: { name: 'Meard Street', borough: 'City of Westminster', postcode: 'W1', fresh: true, known: 214 }, soho: { name: 'Old Compton Street', borough: 'City of Westminster', postcode: 'W1' }, long: { name: 'Whitechapel High Street', borough: 'London Borough of Tower Hamlets', postcode: 'E1' },
  kensington: { name: 'Exhibition Road', borough: 'Royal Borough of Kensington and Chelsea', postcode: 'SW7' }, short: { name: 'Strand', borough: 'City of Westminster', postcode: 'WC2' }, longest: { name: 'Lancaster Gate, St Mary Magdalene Gardens', borough: 'City of Westminster', postcode: 'W2' },
};

export const JOBS: Record<string, Job> = {
  crystal: { people: [PEOPLE.crystal], from: 'Old Compton Street, W1', to: 'Lower Marsh, SE1', nav: 'satnav', goals: [{ kind: 'smooth', text: 'She is holding a brush to her eye', state: 'open', note: 'Steady', level: 0.82 }] },
  turning: { people: [PEOPLE.crystal], from: 'Euston Road, NW1', to: 'Lower Marsh, SE1', nav: 'satnav', goals: [{ kind: 'turn', text: 'Turn round. No. Turn round', state: 'open', note: '2 of 6', keep: true }, { kind: 'never', text: 'Not a sound. He’s listening', state: 'open' }] },
  prewitt: { people: [PEOPLE.prewitt], from: 'Savoy Court, WC2', to: 'It is a street with a church in the middle of the road. You ought to know it.', vague: true, nav: 'knowledge', goals: [{ kind: 'beat-satnav', text: 'He says you will never beat the sat-nav', state: 'open', note: '40 seconds up on it' }] },
  gerald: { people: [PEOPLE.gerald], from: 'Great Peter Street, SW1', to: 'St Stephen\'s Entrance, SW1', nav: 'satnav', goals: [{ kind: 'arrive-by', text: 'Eight minutes to vote', state: 'risk', note: 'By 18:52. A minute late as it stands' }, { kind: 'smooth', text: 'He is holding a coffee over somebody else\'s amendment', state: 'open', note: 'Some has gone', level: 0.44 }] },
  couple: { people: [PEOPLE.jonty, PEOPLE.bex], from: 'Fabric Street, EC1', to: 'Columbia Road, E2', nav: 'satnav', goals: [{ kind: 'wait', text: 'Wait outside the kebab shop', state: 'done', note: 'Chilli sauce on the seat' }] },
};
export const SHIFT: ShiftInfo = { mode: 'story', month: 1, shift: 'night', job: 2, jobs: 3, takings: 8420, next: { who: 'Crystal Pallas', place: 'Savoy Court', time: '23:20' }, home: false };
export const HIRED: Meter = { state: 'hired', fare: 1460, tariff: 3, extras: 0 };
export const LOADING: Loading = { done: 0.63, label: 'Soho, street by street', megabytes: { done: 19.4, total: 30.8 }, ready: false };

export const SLIPS: Record<string, Slip[]> = {
  tip: [{ kind: 'tip', amount: 600, why: 'two matching eyes' }], fine: [{ kind: 'fine', amount: 13000, what: 'Stopped in a box junction', where: 'Charing Cross Road' }], points: [{ kind: 'fine', amount: 10000, what: '31 in a 20', where: 'Park Lane camera', points: 3 }],
  radio: [{ kind: 'radio', station: 'Thames Night 98.4', what: 'Songs for people who are still up' }],
  fare: [{ kind: 'fare', amount: 960, tip: 150, what: 'Frith Street to Euston' }], left: [{ kind: 'left', what: 'One false eyelash' }], note: [{ kind: 'note', text: 'Somebody else had their arm up first', tone: 'good' }], sound: [{ kind: 'sound', text: 'phone buzzes' }],
  many: [{ kind: 'left', what: 'One false eyelash' }, { kind: 'fine', amount: 13000, what: 'Stopped in a box junction', where: 'Charing Cross Road' }, { kind: 'tip', amount: -200, why: 'speed hump, Dean Street' }],
};
export const LESSON: Lesson = { id: 'go', text: '', done: 0 };

export const RECEIPTS: Record<string, Receipt> = {
  crystal: {
    number: '000217', date: 'Fri 8 Jan 2027', time: '22:58', people: 'Crystal Pallas', from: 'Old Compton Street, W1', to: 'Lower Marsh, SE1', miles: 2.4, minutes: 13, tariff: 3, fare: 1460, extras: [],
    tip: 700, reasons: [{ why: 'Two matching eyes', amount: 800 }, { why: 'Waterloo Bridge, slowly', amount: 100 }, { why: 'Speed hump, Dean Street', amount: -200 }], costs: [],
    goals: [{ text: 'She is holding a brush to her eye', done: true }], satnav: { minutes: 16, note: 'By Victoria Embankment. It never saw the eyelash.' }, left: 'One false eyelash',
  },
  gerald: {
    number: '000218', date: 'Wed 10 Mar 2027', time: '18:55', people: 'The Rt Hon. Gerald Fanshawe-Pike MP', from: 'Great Peter Street, SW1', to: 'St Stephen\'s Entrance, SW1', miles: 0.7, minutes: 9, tariff: 1, fare: 780, extras: [{ what: 'Card, he insisted', amount: 0 }],
    tip: 20, reasons: [{ why: 'Three minutes late', amount: -200 }, { why: 'Told him what you thought', amount: -300 }, { why: 'He found it in his other coat', amount: 20 }], costs: [{ what: 'Box junction, Parliament Square', amount: 13000 }, { what: 'Coffee, back seat', amount: 1500 }],
    goals: [{ text: 'Eight minutes to vote', done: false }, { text: 'He is holding a coffee over somebody else\'s amendment', done: false }], satnav: { minutes: 8, note: 'It did say.' },
  },
};

const LEDGER: LedgerRow[] = [
  { when: 'Fri 8', what: 'Carried over', amount: 31240 }, { when: '', what: 'Three story fares, five off the street', amount: 11860 }, { when: '', what: 'Tips', amount: 2350 }, { when: '', what: 'Box junction, Charing X Rd', amount: -13000 }, { when: '', what: 'Charge, Southwark St rank', amount: -1420 }, { when: '', what: 'Cleaning the back (don\'t ask)', amount: -1500 },
];
export const HUT: Hut = {
  ...atHatch(1),
  place: { name: 'Temple Place', borough: 'City of Westminster', postcode: 'WC2' }, month: 1, word: 'Kipper season. Nobody has two pennies to rub.', cash: 29530, rent: { due: 4800, by: 'tonight', paid: false }, ledger: LEDGER, points: 3, streets: { count: 214, share: 0.034 }, record: { takings: 14210, kept: 7940, fares: 7, beaten: 2 },
  lost: [{ id: 'l1', thing: 'one false eyelash', from: 'Pocket dial' }, { id: 'l2', thing: 'a veil', from: 'The hens' }, { id: 'l3', thing: 'half a sandwich, expensive', from: 'A quiet one' }],
  regulars: [
    { id: 'reet', name: 'Reet', doing: 'on the hatch. Knows already.', state: 'new' }, { id: 'terry', name: 'Terry', doing: 'selling his cab. Again.', state: 'new' }, { id: 'yusuf', name: 'Yusuf', doing: 'wants calling over on Run 47', state: 'talked' }, { id: 'dave', name: 'Dave', doing: 'has worked out who owns the fog', state: 'new' }, { id: 'mr-prewitt', name: 'Mr P', doing: 'by the window. Leave him be', state: 'out' },
  ],
  food: [
    { id: 'bacon-roll', name: 'Bacon roll', note: 'Red, brown, or you can leave', price: 420, state: 'on', section: 'Rolls' }, { id: 'egg-roll', name: 'Egg roll', note: 'Goes down your arm', price: 380, state: 'on', section: 'Rolls' }, { id: 'sausage-roll', name: 'Sausage & egg', note: 'Two sausages. Reet is not a monster', price: 480, state: 'off', section: 'Rolls' },
    { id: 'tea', name: 'Tea', note: 'Since 5 o\'clock. You can stand a spoon in it', price: 120, state: 'had', section: 'Hot' }, { id: 'pie', name: 'Pie, mash, liquor', note: 'Fridays, if Reet feels like it', price: 750, state: 'on', section: 'Hot' }, { id: 'spotted-dick', name: 'Spotted dick & custard', note: 'Say it nicely', price: 390, state: 'on', section: 'Afters' },
  ],
};
export const ARCH: Arch = {
  mechanic: 'Shelley', word: 'I can make it quicker. I can make it stop. I cannot make it both by Tuesday.', cash: 29530, upgrades: [
    { id: 'motor-2', part: 'motor', name: 'Motor out of a milk float', note: 'It was a very angry milk float.', price: 24000, state: 'on-offer' }, { id: 'tyres-1', part: 'tyres', name: 'Remoulds that grip', note: 'Off a hearse. Low miles, good corners.', price: 9000, state: 'fitted' }, { id: 'brakes-1', part: 'brakes', name: 'Bus discs', note: 'Tell them in the back before you use them.', price: 16000, state: 'on-offer' },
    { id: 'springs-1', part: 'springs', name: 'Springs, new', note: 'Your speed humps are over.', price: 12000, state: 'on-offer' }, { id: 'light-1', part: 'light', name: 'Brighter roof light', note: 'They will see you from Lewisham.', price: 4500, state: 'fitted' }, { id: 'button', part: 'button', name: 'The button', note: 'Do not press it.', price: 66600, state: 'locked', when: 'Ask again when it\'s warmer' },
  ],
};
export const YEAR: Year = {
  month: 3, weather: 'windy', happening: 'Mother\'s Day. Two openings on the Avenue.', months: Array.from({ length: 12 }, (_, i) => ({ month: i + 1, day: i === 0 ? 'done' : i < 3 ? 'open' : 'shut', night: i < 2 ? 'done' : i === 2 ? 'open' : 'shut' })),
  day: { hours: '7 till 3', about: 'Flowers, a skull in a carrier bag, and an MP with eight minutes.' }, night: { hours: '9 till late', about: 'First-night nerves, a couple on a comedown, and somebody\'s mum.' },
  run321: [{ name: 'Savoy Court', x: 330, z: -480 }, { name: 'Aldwych', x: 720, z: -940 }, { name: 'Lincoln\'s Inn Fields', x: 760, z: -1330 }],
};
export const SPOTS: Spot[] = [
  { id: 'soho', name: 'Soho', area: 'Old Compton Street', kind: 'street', postcode: 'W1' }, { id: 'piccadilly-circus', name: 'Piccadilly Circus', area: 'St James\'s', kind: 'landmark', postcode: 'W1' }, { id: 'temple-place', name: 'The hut', area: 'Temple Place', kind: 'shelter', postcode: 'WC2' }, { id: 'tower-bridge', name: 'Tower Bridge', area: 'Wapping end', kind: 'bridge', postcode: 'E1' },
  { id: 'kings-cross', name: 'King\'s Cross', area: 'Euston Road rank', kind: 'station', postcode: 'N1' }, { id: 'notting-hill', name: 'Portobello Road', area: 'Notting Hill', kind: 'market', postcode: 'W11' }, { id: 'columbia-road', name: 'Columbia Road', area: 'Shoreditch', kind: 'market', postcode: 'E2' }, { id: 'st-thomas', name: 'St Thomas\' Hospital', area: 'Lambeth Palace Road', kind: 'hospital', postcode: 'SE1' },
];
export const CRUISE: CruiseSet = { month: 11, minutes: 23 * 60 + 40, weather: 'rain', place: 'soho', radio: true };
export const TONIGHT: TonightRun = { number: 87, date: 'Thursday 24 December', from: 'The Savoy', fromCode: 'WC2', to: 'Columbia Road', toCode: 'E2', satnavSeconds: 874, best: null, miles: 2.6, weather: 'snow', time: '23:10', closes: 'midnight' };
export const SAVES: Save[] = [
  { slot: 'auto', plate: 'LV73 GUV', month: 3, shift: 'night', job: 2, cash: 29530, hours: 4.2, when: '2027-03-09', auto: true }, { slot: 'a', plate: 'LV73 GUV', month: 2, shift: 'night', job: 0, cash: 31240, hours: 3.1, when: '2026-12-26', auto: false }, { slot: 'b', plate: 'LA24 OWL', month: 7, shift: 'day', job: 0, cash: 112800, hours: 9.6, when: '2026-12-12', auto: false },
];
export const TIME_CARD: TimeCard = { from: '22:58', to: '00:20', line: 'Four off the street. One asked if you were an Uber.' };

export const simLike = (o: { minutes?: number; month?: number; day?: number; weather?: SimLike['weather']['preset']; c?: number; mph?: number; x?: number; z?: number; heading?: number; edge?: number } = {}): SimLike => ({
  cab: { x: o.x ?? -370, z: o.z ?? -1010, heading: o.heading ?? 1.05, speed: (o.mph ?? 24) / 2.23694, edge: o.edge ?? -1 }, clock: { month: o.month ?? 1, day: o.day ?? 8, weekday: 5, minutes: o.minutes ?? 22 * 60 + 47, rate: 4 }, weather: { preset: o.weather ?? 'rain', temperature: o.c ?? 4 },
});
export const live = (o: Partial<Live> = {}): Live => ({ answerIn: null, markers: [], ...o });

/** Fills everything that does not depend on which screen is up. */
export function fillSample(s: UiState): void {
  s.loading.value = { done: 1, label: 'Ready', ready: true }; s.shift.value = SHIFT; s.hut.value = HUT; s.arch.value = ARCH; s.year.value = YEAR; s.spots.value = SPOTS; s.cruise.value = CRUISE; s.tonight.value = TONIGHT; s.saves.value = SAVES; s.receipt.value = RECEIPTS.crystal; s.radio.value = { on: true, name: 'Full Beam', mhz: '101.4', text: 'Dreamy Baby Breakdown · Hollis Vane' };
}
