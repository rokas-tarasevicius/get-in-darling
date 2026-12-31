/**
 * The game in the shapes the interface wants (`UiState` and `UiActions` in src/ui/state.ts), so wiring the two together is copying fields.
 * This file must not import the interface; tests/game/page.test.ts checks that the shapes still fit.
 */
import type { Choice, Line, RideGoal, WeatherPreset } from '../contracts';
import type { Library } from '../story';
import type { GameController } from './controller';
import { DAY_NAMES, MONTH_NAMES, clockText, type Half } from './calendar';
import type { Receipt } from './fare';
import type { GoalView } from './goals';
import type { GameView } from './view';

const PLAIN: Record<string, { name: string; colour: string }> = { narrator: { name: '', colour: '#d8d8d8' }, radio: { name: 'Radio', colour: '#e8d9a8' }, phone: { name: 'Phone', colour: '#c9d3e6' }, you: { name: 'You', colour: '#ffffff' } };
export interface Person { id: string; name: string; colour: string }
export const person = (lib: Library, id: string): Person => { const c = lib.characters[id] ?? PLAIN[id]; return { id, name: c?.name ?? '', colour: c?.colour ?? '#e6e0d4' }; };
const STATE: Record<GoalView['state'], 'open' | 'risk' | 'done' | 'missed'> = { going: 'open', risk: 'risk', done: 'done', failed: 'missed' };
/** Roads called out one after the other are to be kept in the head. */
const called = (action: string): boolean => /^(street|signal)-/.test(action);
const doodle = ({ kind: k, action = '' }: Pick<GoalView, 'kind' | 'action'>) => {
  switch (k) {
    case 'meter': case 'at': return 'arrive-by';
    case 'rough': case 'quiet': return 'smooth';
    case 'avoid': return 'never';
    case 'do': return action === 'savoy' ? 'turn' : called(action) || action === 'left' || action === 'right' ? 'way' : 'do';
    default: return k;
  }
};
const goalOf = (g: GoalView): { kind: ReturnType<typeof doodle>; text: string; state: 'open' | 'risk' | 'done' | 'missed'; note?: string; level?: number; keep?: boolean } => ({ kind: doodle(g), text: g.text, state: STATE[g.state], ...(g.kind === 'do' && !called(g.action ?? '') && g.state !== 'done' && g.state !== 'failed' ? { keep: true } : {}), ...(g.note ? { note: g.note } : {}), ...(g.level === undefined ? {} : { level: g.level }) });
const miles = (metres: number): number => Math.round((metres / 1609.34) * 10) / 10;
const dateOf = (c: { month: number; day: number; weekday: number }): string => `${DAY_NAMES[c.weekday].slice(0, 3)} ${c.day} ${MONTH_NAMES[c.month - 1].slice(0, 3)}`;

/** What the player calls the shift they are in. The very first one belongs to a night, and begins in the morning. */
const halfBy = (half: Half, minutes: number): Half => (half === 'night' && minutes >= 7 * 60 && minutes < 16 * 60 ? 'day' : half);

/** What fills the screen. */
export function screenOf(v: GameView): 'title' | 'drive' | 'receipt' | 'hut' | 'arch' | 'year' | 'cruise' | 'tonight-result' {
  switch (v.phase) { case 'title': return 'title'; case 'hut': return v.corner; case 'year-end': return 'year'; case 'cruise-end': return 'cruise'; case 'run-end': return 'tonight-result'; case 'driving': return v.reading ? 'receipt' : 'drive'; }
}
export const shiftOf = (v: GameView) => ({ mode: v.mode === 'cruise' ? 'cruise' as const : v.mode === 'run' ? 'tonight' as const : 'story' as const, month: v.shift?.month ?? v.hut?.month ?? v.year?.month ?? v.clock.month, shift: v.shift ? halfBy(v.shift.half, v.clock.minutes) : 'night' as Half, job: Math.min((v.shift?.done ?? 0) + 1, Math.max(1, v.shift?.of ?? 1)), jobs: Math.max(1, v.shift?.of ?? 1), takings: (v.shift?.takings ?? 0) + (v.shift?.tips ?? 0) });
export function jobOf(v: GameView, lib: Library) { const f = v.fare; return !f || f.phase === 'waiting' || f.phase === 'over' ? null : { people: f.people.map((p) => person(lib, p)), from: f.from, to: f.to, ...(f.kind === 'street' ? { street: true } : {}), ...(f.seated ? {} : { coming: true }), ...(f.vague ? { vague: true } : {}), ...(f.onTheWay ? { first: true } : {}), goals: f.goals.map(goalOf), nav: v.nav.mode, ...(f.race ? { race: f.race } : {}) }; }
export function meterOf(v: GameView) { const f = v.fare; return { state: f ? (f.free ? 'free' as const : f.meterRunning || (f.phase === 'boarding' && f.seated) ? 'hired' as const : 'stopped' as const) : /* nobody is being told off for a dark light in a race */ v.mode === 'run' ? 'stopped' as const : v.light ? 'for-hire' as const : 'off' as const, fare: f?.seated && !f.free ? f.meter : 0, tariff: f?.tariff ?? (1 as const), extras: f?.extras ?? 0 }; }
export function talkOf(v: GameView, lib: Library): { line: Line | null; speaker: Person | null; choices: Choice[]; time: number | null } { const s = v.story; return { line: s?.line ?? null, speaker: s?.line ? person(lib, s.line.speaker) : null, choices: s?.choices ?? [], time: s?.choices.length ? s.timerFull ?? null : null }; }
export const streetOf = (v: GameView) => (v.nav.street ? { name: v.nav.street, borough: v.nav.borough, postcode: v.nav.postcode } : null);
export const lessonOf = (v: GameView) => (v.lesson ? { id: v.lesson.id as string, text: '', done: v.lesson.done } : null);
export function receiptOf(r: Receipt | null, lib: Library) {
  if (!r) return null;
  return {
    number: r.number, date: r.at.month === 6 ? DAY_NAMES[r.at.weekday] : dateOf(r.at), time: clockText(r.at.minutes), people: r.people.map((p) => person(lib, p).name).filter(Boolean).join(' & ') || r.title, from: r.from, to: r.to || 'Somewhere along the way', miles: miles(r.metres), minutes: r.minutes, tariff: r.tariff,
    fare: r.fare, extras: r.extras ? [{ what: 'Christmas and New Year', amount: r.extras }] : [], tip: r.tip, reasons: r.reasons.map((x) => ({ why: x.text, amount: x.pence })), costs: r.costs.map((x) => ({ what: x.text, amount: x.pence })),
    goals: r.goals.map((g) => ({ text: g.text, done: g.state === 'done' })), satnav: r.satnav && r.satnav.seconds !== null ? { minutes: Math.max(1, Math.round((r.satnav.seconds * 4) / 60)), note: r.satnav.note } : null,
    ...(r.left.length ? { left: r.left.join(', ') } : {}), ...(r.outcome === 'thrown-out' ? { out: true } : {}), ...(r.outcome === 'paid' || r.outcome === 'gave-up' ? {} : { unpaid: r.outcome === 'runner' ? 'Did a runner' : r.outcome === 'free' ? `No charge: ${r.why}` : `Not paid: ${r.why}` }),
  };
}
export function hutOf(v: GameView) {
  const h = v.hut; if (!h) return null; const street = { name: v.nav.street || 'The hut', borough: v.nav.borough, postcode: v.nav.postcode };
  return { place: street, month: h.month, sign: h.sign, contents: h.contents, cabBalance: h.cabBalance, word: h.word, regulars: h.regulars.map((r) => ({ id: r.id, name: r.name, doing: r.doing, state: r.state })), food: h.food.map((f) => ({ id: f.id, name: f.name, note: f.note, price: f.price, state: f.state, section: f.section })), ledger: h.ledger.map((e) => ({ when: clockText(e.minutes), what: e.text, amount: e.pence })), cash: h.money, rent: { due: h.rent.due, by: 'tonight', paid: h.rent.paid }, /** Left on the back seat. `handIn(id)` gives it to Reet, for a reward. */ lost: h.lost.map((x) => ({ id: x.id, thing: x.thing, from: x.name })) };
}
export function archOf(v: GameView) { const a = v.arch; return a && { mechanic: a.mechanic, word: a.word, cash: a.money, upgrades: a.upgrades.map((u) => ({ id: u.id, part: u.part, name: u.name, note: u.about, price: u.price, state: u.state === 'fitted' ? 'fitted' as const : u.state === 'ready' || u.state === 'dear' ? 'on-offer' as const : 'locked' as const, ...(u.when ? { when: u.when } : {}) })) }; }
export function yearOf(v: GameView) { const y = v.year; return y && { month: y.month, months: y.months, run321: y.run321, day: y.day, night: y.night, weather: y.weather, happening: y.happening }; }
type RunCard = Pick<NonNullable<GameView['run']>, 'number' | 'day' | 'from' | 'fromCode' | 'to' | 'toCode' | 'satnav' | 'best' | 'miles' | 'weather' | 'time'>;
export const runCard = (r: RunCard) => ({ number: r.number, date: r.day, from: r.from, fromCode: r.fromCode, to: r.to, toCode: r.toCode, satnavSeconds: r.satnav, best: r.best, miles: r.miles, weather: r.weather, time: r.time, closes: 'midnight' });
export function resultOf(v: GameView) { const r = v.run; return r?.state === 'done' ? { run: runCard(r), seconds: r.seconds, miles: r.driven, yours: r.yours ?? new Float32Array(0), said: r.said ?? new Float32Array(0), streets: r.streets, fines: r.fines } : null; }
export const savesOf = (g: GameController) => g.saves().map((s) => ({ slot: s.slot, plate: s.plate, month: s.month, shift: halfBy(s.half, s.minutes), job: s.job, cash: s.money, hours: s.hours, when: s.when, auto: s.auto }));
/** The pins and the line for the map screen. */
export const mapOf = (g: GameController) => { const n = g.view.state.nav, f = g.inside.fare?.plan.from; return { route: g.route, to: n.pin ? { x: n.pin.x, z: n.pin.z, name: n.name } : null, from: f ? { x: f.x, z: f.z, name: f.name } : null }; };
/** What the player should see and the interface has no field for yet: what to do now, the clock of a run, what `later()` and `throwOut()` would do, and news about a damaged save. */
export const moreOf = (v: GameView) => ({ prompt: v.prompt, race: v.run && v.mode === 'run' && v.phase === 'driving' ? { to: v.run.to, seconds: v.run.seconds, satnav: v.run.satnav, going: v.run.state === 'going' } : null, can: { skip: v.canSkip, throwOut: v.canThrowOut }, saveNotice: v.saveNotice, yearOver: v.year?.over ?? false });

/** Everything at once, for a page that would rather not think about it. */
export const pageState = (g: GameController, lib: Library) => { const v = g.view.state; return { screen: screenOf(v), shift: shiftOf(v), job: jobOf(v, lib), meter: meterOf(v), talk: talkOf(v, lib), street: streetOf(v), lesson: lessonOf(v), receipt: receiptOf(v.receipt, lib), hut: hutOf(v), arch: archOf(v), year: yearOf(v), result: resultOf(v), saves: savesOf(g), map: mapOf(g), tonight: v.run ? runCard(v.run) : null, more: moreOf(v) }; };

export interface PageSettings { answerTime: 'normal' | 'long' | 'forever'; nav: 'satnav' | 'knowledge'; steering: number; stability: number; braking: number; lane: number }
/** The buttons. The page adds the ones that are its own business: photos, noises, the settings file. */
export const pageActions = (g: GameController) => ({
  start(what: { kind: 'story' } | { kind: 'save'; slot: string } | { kind: 'cruise'; set: { month: number; minutes: number; weather: WeatherPreset; place: string } } | { kind: 'tonight' } | /** January again, with a new cab. The automatic save is written over. */ { kind: 'new' }): void {
    if (what.kind === 'new') g.newGame(); else if (what.kind === 'story') { if (g.view.state.canResume) g.resume(); else g.newGame(); } else if (what.kind === 'save') g.load(what.slot); else if (what.kind === 'cruise') g.startCruise({ month: what.set.month, minutes: what.set.minutes, weather: what.set.weather, at: what.set.place }); else g.startRun();
  },
  /** Skip an empty road; put somebody out; hand something in at the hut. Worth a key or a button: see `more.can` and `hut.lost`. */
  later: (): void => g.later(), throwOut: (): void => g.throwOut(), handIn: (id: string): void => void g.handIn(id),
  choose: (index: number): void => g.choose(index), pause: (on: boolean): void => g.pause(on), tearReceipt: (driveFromHere = false): void => g.tearReceipt(driveFromHere), sitWith: (id: string): void => g.talk(id), order: (id: string): void => void g.order(id), payRent: (): void => void g.payRent(),
  go: (to: 'arch' | 'hut' | 'year' | 'title'): void => { if (to === 'title') g.quit(); else g.go(to); }, fit: (id: string): void => void g.buy(id), startShift: (month: number, shift: Half): void => { if (month === g.view.state.year?.month) g.startShift(shift); },
  save: (slot: string): void => void g.save(slot), erase: (slot: string): void => g.erase(slot), quit: (): void => g.quit(), pin: (at: { x: number; z: number } | null): void => g.setPin(at),
  settings(s: PageSettings): void { g.set({ talk: s.answerTime === 'normal' ? 1 : 1.4, patient: s.answerTime === 'forever' }); g.setNavigation(s.nav); if (g.world.assists) Object.assign(g.world.assists, { steering: s.steering, stability: s.stability, braking: s.braking, lane: s.lane }); },
});
