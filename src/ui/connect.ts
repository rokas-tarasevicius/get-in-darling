/**
 * The game on one side and the interface on the other.
 *
 *   const ui = mountUi(host, { actions: { ...gameActions(game), photo, snap, noise, tune } });
 *   const link = connect(ui, game, library);
 *   // every drawn frame
 *   ui.frame(dt, world, { answerIn: game.view.state.story?.timer ?? null, markers });
 *
 * `connect` copies what the game knows into the signals, and only what has changed. `gameActions` is every button the game can
 * answer by itself. Whoever starts the game adds the ones that need the picture or the sound.
 */
import { batch, type Signal } from '@preact/signals';
import type { SimMap } from '../contracts';
import { page, soundWords, type GameController, type GameView, type Receipt } from '../game';
import type { Library } from '../story';
import type { Ui } from './index';
import { atHatch } from './hatch';
import { Heard } from './heard';
import type { Destination, Goal, Hut, Job, MapInfo, ShiftInfo, Spot, Street, Talk, UiActions, Way } from './state';

export interface Link { /** Reads everything again, for when something changed that the game does not announce. */ refresh(): void; stop(): void }

/** What is said when the log book is in trouble. */
export const SAVE_WORDS = {
  older: 'Tea on the last page of the log book. Carrying on from the page before.',
  lost: 'The log book is ruined, all of it. Never mind: new book, same cab.',
  full: 'No room left to write anything down. Tonight still counts, but only until you close the page.',
  blocked: 'This browser will not let us write anything down. Tonight counts until you close the page.',
} as const;

export function connect(ui: Pick<Ui, 'state' | 'slip'>, game: GameController, library: Library): Link {
  const s = ui.state, off: (() => void)[] = []; let paper = false, screen = '', warned = '', knew = 0, sheet: Receipt | null = null, tonight = '', said: Pick<Talk, 'line' | 'speaker'> | null = null, asked: Pick<Talk, 'line' | 'speaker' | 'choices'> | null = null;
  const put = <T>(to: Signal<T>, v: T): void => { if (!same(to.peek(), v)) to.value = v; };
  const saves = (): void => put(s.saves, page.savesOf(game));
  /** The big map: slow to read and only looked at now and then. */
  const chart = (): void => { if (s.simMap.peek()) put(s.map, mapOf(game, library, s.simMap.peek()!)); };
  const run = (): void => { const v = game.view.state; if (v.phase !== 'title') return; const t = game.tonight(); if (tonight !== `${t.date} ${t.best}`) { tonight = `${t.date} ${t.best}`; put(s.tonight, page.runCard(t)); } };

  const copy = (v: GameView): void => batch(() => {
    // The interface opens some screens by itself (cruise, tonight's run), so only a change on the game's side counts.
    const scene = v.phase === 'hut' ? game.inside.scene : null;
    const finale = !!scene && !!library.scenes.find((x) => x.ride.id === scene.ride.id)?.scene?.finale;
    if (!finale) paper = false;
    const choice = v.year?.over && !scene && (v.phase === 'hut' || v.phase === 'year-end') ? game.inside.life.flags.where_to_answer : null;
    const ending: Destination | undefined = choice === 'again' || choice === 'drive' || choice === 'home' || choice === 'silence' ? choice : undefined;
    const now = ending ? 'year' : page.screenOf(v); if (now !== screen) { screen = now; s.screen.value = now; saves(); chart(); }
    // Ink opens the answers just before the speaker finishes. Keep that question on
    // the glass until the answer, even when the last syllable has finished playing.
    // The same when the line was skipped, or there was a silence after it.
    const talk = page.talkOf(v, library);
    if (!v.story) said = asked = null; else if (talk.line) said = talk.line.speaker === 'you' ? null : { line: talk.line, speaker: talk.speaker };
    if (talk.choices.length) {
      if (!asked || !same(asked.choices, talk.choices)) asked = { choices: talk.choices, line: said?.line ?? null, speaker: said?.speaker ?? null };
      if (!talk.line) { talk.line = asked.line; talk.speaker = asked.speaker; }
    }
    put(s.shift, shiftOf(v)); put(s.job, jobOf(v, library)); put(s.meter, page.meterOf(v)); put<Talk>(s.talk, { ...talk, ...(scene ? { room: scene.ride.passengers } : {}), tearPage: paper, active: !!v.story && !v.story.done, ...(v.canLeave ? { leave: true } : {}), cut: v.story?.cut ?? false }); put(s.street, streetOf(v)); put(s.way, wayOf(v, !!game.inside.fare?.noNav)); put(s.prompt, v.prompt); put(s.can, { skip: v.canSkip, throwOut: v.canThrowOut, stopFirst: v.stopFirst }); put(s.lesson, page.lessonOf(v));
    if (v.receipt !== sheet) { sheet = v.receipt; s.receipt.value = page.receiptOf(v.receipt, library); }
    put(s.hut, hutOf(v)); put(s.arch, page.archOf(v)); put(s.year, yearOf(v, ending)); if (v.run) put(s.tonight, page.runCard(v.run)); const done = page.resultOf(v); if (done && v.run) put(s.result, { ...done, won: v.run.won, tries: v.run.tries, streak: v.run.streak, share: v.run.share });
    if (v.phase === 'cruise-end' && v.shift && !s.cruiseEnd.peek()) {
      const takings = v.shift.takings + v.shift.tips, best = Math.max(takings, Number(game.recall('best_cruise') ?? 0) || 0);
      game.remember('best_cruise', best); game.save(); s.cruiseEnd.value = { fares: v.shift.fares, takings, streets: Math.max(0, v.streets.count - knew), best };
    }
    if (v.saveNotice) put(s.notice, SAVE_WORDS[v.saveNotice]); if (v.saveNotice && v.saveNotice !== warned && v.phase === 'driving') { warned = v.saveNotice; ui.slip({ kind: 'note', text: SAVE_WORDS[v.saveNotice], tone: 'bad' }); }
  });

  const heard = new Heard(game.world, (text) => ui.slip({ kind: 'sound', text }));
  off.push(
    game.view.subscribe(copy), game.view.subscribe((v) => { if (v.phase === 'driving' && !v.paused) heard.listen(); }), game.world.on('horn', (e) => { if (game.view.state.phase === 'driving') heard.horn(e); }),
    // The tip comes with the fare it belongs to, so the notice about it would only say it twice.
    game.on('notice', (n) => { if (n.kind !== 'tip') ui.slip(n); }),
    game.on('receipt', (r) => { if (r.kind === 'street' && !r.printed) { if (r.fare + r.extras + r.tip > 0) ui.slip({ kind: 'fare', amount: r.fare + r.extras, tip: r.tip, what: r.to ? `${r.from} to ${r.to}` : r.from }); else ui.slip({ kind: 'note', text: r.outcome === 'runner' ? 'Did a runner' : r.outcome === 'free' ? 'No charge' : 'Nobody paid for that one', tone: 'bad' }); for (const what of r.left) ui.slip({ kind: 'left', what }); } }),
    game.on('sound', (e) => { if (e.name === 'paper-tears' && e.on !== false) paper = true; else if (e.on !== false) ui.slip({ kind: 'sound', text: soundWords(e.name) }); }),
    game.on('jump', (j) => { s.timeCard.value = j; }),
    game.on('phase', (e) => { if (e.phase === 'driving') knew = game.view.state.streets.count; if (e.phase === 'title') run(); }),
    game.on('saved', () => { if (game.view.state.phase !== 'driving') saves(); }),
    s.sheets.subscribe((all) => { if (all.includes('map')) chart(); if (all.includes('saves') || all.includes('pause') /* the number of the cab stands there */) saves(); }),
    s.simMap.subscribe((map) => { if (map) { put(s.spots, spotsOf(map)); chart(); } }),
  );
  const refresh = (): void => { copy(game.view.state); saves(); chart(); run(); };
  refresh(); return { refresh, stop: () => off.splice(0).forEach((f) => f()) };
}

/** Every button the game answers by itself. */
export const gameActions = (game: GameController): Omit<UiActions, 'photo' | 'snap' | 'noise' | 'tune'> => ({
  ...page.pageActions(game), leaveTalk: () => game.leaveScene(), skip: () => game.later(), throwOut: () => game.throwOut(), handIn: (id) => void game.handIn(id), exportSave: () => game.exportSave(), importSave: (text) => game.importSave(text),
  hurry: () => { const l = game.view.state.story?.line; if (l) game.lineDone(l.id); }, anotherYear: () => game.anotherYear(),
});

type Radio = Awaited<ReturnType<typeof import('../audio/radio').createRadio>>;
/** The set on the dash: what it is tuned to and what is being said on it. `radio` is what `createRadio` gives back. */
export function connectRadio(ui: Pick<Ui, 'state' | 'slip'>, radio: Pick<Radio, 'on' | 'display'>): () => void {
  const s = ui.state; let was = ''; const show = (d: ReturnType<Radio['display']>): void => {
    const now = { on: d.on, name: d.name, mhz: d.mhz, text: d.text }; if (!same(s.radio.peek(), now)) s.radio.value = now; if (!d.on) { was = ''; s.caption.value = null; return; }
    if (d.tuning || d.name === was) return; was = d.name; s.caption.value = null; ui.slip({ kind: 'radio', station: `${d.name} ${d.mhz}`, what: d.text });
  };
  const off = [
    radio.on('station', show), radio.on('caption', (c) => { s.caption.value = { name: c.name, text: c.text, colour: c.colour, seconds: c.seconds }; }),
    radio.on('remark', (r) => { if (r.line) s.caption.value = { name: 'In the back', text: r.line.text, colour: '#e6e0d4', seconds: Math.max(1.6, r.line.text.length * 0.06) }; }), // somebody has a view on the music
  ];
  show(radio.display()); return () => { off.forEach((f) => f()); s.radio.value = null; s.caption.value = null; };
}

// ---- One thing at a time

/** The slip needs the road ahead to the nearest that anybody would say out loud. */
const about = (metres: number): number => (metres < 200 ? Math.round(metres / 20) * 20 : metres < 800 ? Math.round(metres / 50) * 50 : Math.round(metres / 161) * 161);
/** Ten yards at a time, and only when it is coming up. */
const bend = (n: GameView['nav']): Way['next'] => (n.next && n.next.turn !== 'straight' && !n.offRoute && n.next.metres < 170 ? { turn: n.next.turn, onto: n.next.onto, metres: Math.round(n.next.metres / 9.144) * 9.144 } : null);
export const wayOf = (v: GameView, called = false): Way => {
  const n = v.nav;
  if (called) return { unmarked: true, mode: 'knowledge', route: null, pin: null, area: null, along: 0, metres: 0 };
  return { mode: n.mode, route: n.route, along: Math.floor(n.along / 8) * 8, pin: n.pin ? { x: n.pin.x, z: n.pin.z, name: n.name } : null, area: n.area, metres: about(n.metres), next: bend(n) }; };
const shiftOf = (v: GameView): ShiftInfo => ({ ...page.shiftOf(v), next: v.shift?.next ? { who: v.shift.next.who, place: v.shift.next.place, time: v.shift.next.time, late: v.shift.next.late } : null, home: v.shift?.heading === 'home' });
const streetOf = (v: GameView): Street | null => { const s = page.streetOf(v); return s && { ...s, fresh: v.nav.newStreet, known: v.streets.count }; };
const yearOf = (v: GameView, ending?: Destination) => { const y = page.yearOf(v); return y && { ...y, ending, over: v.year?.over ?? false }; };
function jobOf(v: GameView, library: Library): Job | null { const j = page.jobOf(v, library); return j && { ...j, goals: j.goals.map(goalWords) }; }

/** The game counts; a passenger would put it another way. */
export function goalWords(g: Goal): Goal {
  const n = g.note ?? '', m = /^([+-])(\d+)s$/.exec(n), w = /^(\d+) of (\d+)s$/.exec(n), say = (note: string): Goal => ({ ...g, note });
  if (g.state === 'done' || g.state === 'missed') return /^\d+%$/.test(n) || m || w ? { ...g, note: undefined } : g;
  if (g.kind === 'smooth') return say(g.state === 'risk' ? 'Easy does it' : 'Steady');
  if (g.kind === 'arrive-by' && /^\d+ min$/.test(n)) return say(g.state === 'risk' ? `${n} left, and you need more` : `${n} left`);
  if (m) return say(+m[2] < 5 ? 'Neck and neck' : m[1] === '-' ? `${m[2]} seconds up on it` : `${m[2]} seconds behind it`);
  if (w) { const left = +w[2] - +w[1]; return say(left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} to go` : 'That will do'); }
  return g;
}

function hutOf(v: GameView): Hut | null {
  const h = page.hutOf(v), x = v.hut; if (!h || !x) return null;
  return { ...atHatch(h.month, v.year?.run321), ...h, rent: { ...h.rent, by: x.rent.shifts > 1 ? `${x.rent.shifts} shifts` : 'tonight' }, lost: x.lost.map((l) => ({ id: l.id, thing: l.thing, from: l.name })), points: x.points, streets: { ...x.streets }, record: x.record && { takings: x.record.takings, kept: x.record.kept, fares: x.record.fares, beaten: x.record.satnavBeaten } };
}

function mapOf(game: GameController, library: Library, map: SimMap): MapInfo {
  const v = game.view.state, known: number[] = [], cotton: [number, number, number, number][] = []; for (const e of map.graph.edges) if (game.driven.has(e.id)) known.push(e.id);
  for (const id of Object.keys(game.inside.life.rides)) { const r = library.rides.find((x) => x.ride.id === id)?.ride, a = r && game.places.get(r.pickup)?.stop, b = r && game.places.get(r.dropoff)?.stop; if (a && b) cotton.push([Math.round(a.x), Math.round(a.z), Math.round(b.x), Math.round(b.z)]); }
  return { route: null, to: v.nav.pin ? { x: v.nav.pin.x, z: v.nav.pin.z, name: v.nav.name } : null, from: null, known, cotton };
}

/** Where a cruise can start: the places people would say if you asked them for one. */
const WANTED: readonly Spot['kind'][] = ['landmark', 'station', 'bridge', 'market', 'park', 'museum', 'theatre', 'street', 'hospital', 'hotel'], ENOUGH = 40;
export function spotsOf(map: Pick<SimMap, 'places' | 'graph'>): Spot[] {
  const named = map.places.filter((p) => WANTED.includes(p.kind)), real = named.filter((p) => p.real), good = (real.length > 5 ? real : named).sort((a, b) => WANTED.indexOf(a.kind) - WANTED.indexOf(b.kind) || (a.name < b.name ? -1 : 1)), out: typeof good = [];
  // Where the knobs stand to begin with. Then spread out: nobody needs four ways of starting in the same square.
  good.sort((a, b) => Number(b.id === 'westminster-bridge') - Number(a.id === 'westminster-bridge'));
  for (const far of [420, 220, 0]) for (const p of good) if (out.length < ENOUGH && !out.includes(p) && out.every((q) => Math.hypot(q.x - p.x, q.z - p.z) >= far)) out.push(p);
  return out.sort((a, b) => (a.name.replace(/^The /, '') < b.name.replace(/^The /, '') ? -1 : 1)).map((p) => ({ id: p.id, name: p.name, area: p.area, kind: p.kind, postcode: map.graph.edges[p.stop.edge]?.postcode || undefined }));
}

/** Whether two pieces of plain data say the same thing. The game makes new objects ten times a second; the screen should only hear about real changes. */
export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true; if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || ArrayBuffer.isView(a) || ArrayBuffer.isView(b)) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false; const x = a as Record<string, unknown>, y = b as Record<string, unknown>, keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((k) => k in y && same(x[k], y[k]));
}
