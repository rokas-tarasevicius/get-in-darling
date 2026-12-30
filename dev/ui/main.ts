// Every screen and state of the interface over real pictures of the game. ?s=<state>&bg=night|day|grey|fog|snow&text=s|m|l|xl&bare=1&touch=1&run=1
import { readCabKit } from '../../src/contracts';
import { mountUi, type Ui } from '../../src/ui/index';
import { atHatch } from '../../src/ui/hatch';
import { DEFAULTS, readSettings } from '../../src/ui/settings';
import * as S from '../../src/ui/sample';
import type { Live, SimLike, UiActions } from '../../src/ui/state';
import { loadSimMap, httpSource } from '../../src/map';
import { atlasFor } from '../../src/ui/map/shared';
import { Fingers } from '../../src/ui/input/touch';
import { TouchView } from '../../src/ui/input/touchView';

const q = new URLSearchParams(location.search), at = (id: string): HTMLElement => document.getElementById(id)!;
let handover = 0;
const log: string[] = [], act = new Proxy({} as UiActions, { get: (_t, name: string) => (...a: unknown[]) => { if (name !== 'noise') log.push(`${name}(${a.map((x) => JSON.stringify(x)).join(', ').slice(0, 80)})`); if (name === 'hurry' && handover) ui.state.talk.value = S.CHANGEOVER[handover++] ?? S.TALKS.quiet; if (name === 'snap') return fetch(bgUrl()).then((r) => r.blob()); if (name === 'choose') { ui.state.talk.value = { ...ui.state.talk.peek(), choices: [], time: null }; answer = null; } return undefined; } });
const bg = (): string => q.get('bg') ?? 'night', bgUrl = (): string => new URL(bg() === 'snow' ? '../docs/looks/snow.jpg' : `./ui/bg/${bg()}.webp`, location.href).href;
const ui: Ui = mountUi(at('ui'), { actions: act, settings: q.has('saved') ? readSettings() : { ...structuredClone(DEFAULTS), textSize: (q.get('text') as 'm') ?? 'm', view: (q.get('view') as 'chase') ?? 'chase' } });
const s = ui.state; S.fillSample(s);
// The real map, so the map book has something to print.
const map = await loadSimMap(httpSource('/map/')); ui.setMap(map);
const placed = (id: string): { x: number; z: number; heading: number } => { const p = map.places.find((x) => x.id === id) ?? map.places[0]; return p.stop; };
const plan = (from: string, to: string, along = 0): void => { const a = placed(from), b = map.places.find((x) => x.id === to) ?? map.places[1], r = map.graph.route({ x: a.x, z: a.z }, { x: b.stop.x, z: b.stop.z }, 'cab'); s.way.value = { mode: 'satnav', route: r?.pts ?? null, along, pin: { x: b.stop.x, z: b.stop.z, name: b.name }, area: null, metres: r?.length ?? 0 }; };
let answer: number | null = null, mirror = '', sim: SimLike = S.simLike(), live: Live = S.live();

const TIME: Record<string, Parameters<typeof S.simLike>[0]> = { snow: { minutes: 23 * 60 + 55, month: 12, day: 31, weather: 'snow', c: -1 }, night: { minutes: 22 * 60 + 47, weather: 'rain', c: 4 }, day: { minutes: 15 * 60, month: 5, day: 14, weather: 'clear', c: 17 }, grey: { minutes: 11 * 60, month: 3, day: 10, weather: 'cloudy', c: 9 }, fog: { minutes: 6 * 60 + 30 + 60, month: 2, day: 12, weather: 'fog', c: 3 } };
const ride = (job: string, talk = 'quiet', o: { left?: number; mph?: number } = {}): void => { s.screen.value = 'drive'; s.job.value = S.JOBS[job]; s.meter.value = S.HIRED; mirror = job; s.talk.value = S.TALKS[talk]; answer = s.talk.value.time === null ? null : (o.left ?? s.talk.value.time * 0.6); const c = placed('old-compton-street'); sim = S.simLike({ ...TIME[bg()], mph: o.mph ?? 24, x: c.x, z: c.z, heading: c.heading }); plan('old-compton-street', job === 'crystal' ? 'lower-marsh' : 'trafalgar-square'); };
const looking = (o: { mph?: number } = {}): void => { s.screen.value = 'drive'; s.job.value = null; mirror = ''; s.meter.value = { state: 'for-hire', fare: 0, tariff: 1, extras: 0 }; const c = placed('old-compton-street'); sim = S.simLike({ ...TIME[bg()], mph: o.mph ?? 18, x: c.x, z: c.z, heading: c.heading }); };
const near = (id: string): [number, number] => { const p = placed(id); return [p.x, p.z]; };
s.map.value = { ...s.map.value, cotton: ([['old-compton-street', 'trafalgar-square'], ['piccadilly-circus', 'covent-garden'], ['soho-square', 'ritz'], ['seven-dials', 'savile-row'], ['charing-cross', 'liberty']] as const).map(([a, b]) => [...near(a), ...near(b)] as const) };
const flat = (p?: Float32Array): Float32Array => { const o = new Float32Array(((p?.length ?? 0) / 3) * 2); for (let i = 0; i < o.length / 2; i++) { o[2 * i] = p![3 * i]; o[2 * i + 1] = p![3 * i + 2]; } return o; };
const result = (seconds: number) => { const a = placed('liberty'), b = placed('royal-opera-house'); return { run: { ...S.TONIGHT, from: 'Liberty', fromCode: 'W1', to: 'Royal Opera House', toCode: 'WC2' }, seconds, miles: 1.4, tries: 2, streak: 4, streets: [], fines: 0, yours: flat(map.graph.route({ x: a.x, z: a.z }, { x: b.x, z: b.z }, 'cab')?.pts), said: flat(map.graph.route({ x: a.x, z: a.z }, { x: b.x, z: b.z }, 'car')?.pts) }; };
const later = (f: () => void): void => void setTimeout(f, 120);
const mid = (): { x: number; y: number } => ({ x: innerWidth * 0.33, y: innerHeight * 0.56 });

const equip = (prompt: string): void => {
  ride('prewitt'); s.shift.value = { ...S.SHIFT, month: 12 }; s.prompt.value = prompt;
  s.way.value = { mode: 'knowledge', unmarked: true, route: null, along: 0, pin: null, area: null, metres: 0 };
  s.job.value = { ...S.JOBS.prewitt, goals: [], to: 'Run 321' };
  sim.cab.kit = { fittings: { mirror: true, lights: true, brassHorn: true, jump: true } };
};

export const STATES: Record<string, () => void> = {
  title: () => { s.screen.value = 'title'; }, 'title-new': () => { s.saves.value = []; s.screen.value = 'title'; }, 'title-loading': () => { s.saves.value = []; s.loading.value = S.LOADING; s.screen.value = 'title'; }, 'title-broken': () => { s.saves.value = []; s.loading.value = { ...S.LOADING, error: 'The line went dead at Soho. Check your connection and reload the page.' }; s.screen.value = 'title'; }, 'title-live': () => { s.screen.value = 'title'; setTimeout(() => { s.cityReady.value = true; }, 900); },
  map: () => { ride('crystal'); later(() => ui.open('map')); }, 'map-knowledge': () => { ride('prewitt'); s.way.value = { ...s.way.value, mode: 'knowledge', route: null }; later(() => ui.open('map')); }, 'map-area': () => { ride('prewitt'); s.way.value = { ...s.way.value, mode: 'knowledge', route: null, pin: null, area: { x: -400, z: -700, r: 140 } }; later(() => ui.open('map')); },
  'map-cruise': () => { looking(); s.shift.value = { ...S.SHIFT, mode: 'cruise' }; later(() => ui.open('map')); }, 'map-pinned': () => { looking(); s.shift.value = { ...S.SHIFT, mode: 'cruise' }; plan('old-compton-street', 'savile-row'); later(() => ui.open('map')); }, 'map-tonight': () => { s.tonight.value = { ...S.TONIGHT, from: 'Liberty', to: 'Royal Opera House' }; s.screen.value = 'tonight'; later(() => ui.open('map')); }, 'map-hut': () => { s.screen.value = 'hut'; later(() => ui.open('map')); },
  photo: () => { ride('crystal'); s.street.value = S.STREETS.soho; later(() => ui.open('photo')); }, 'photo-film': () => { ride('crystal'); s.street.value = S.STREETS.soho; later(() => { ui.open('photo'); setTimeout(() => (document.querySelectorAll('.neg')[2] as HTMLElement).click(), 250); setTimeout(() => (document.querySelectorAll('.photo-tick')[1] as HTMLElement).click(), 300); }); }, 'photo-print': () => { ride('crystal'); s.street.value = S.STREETS.soho; later(() => { ui.open('photo'); setTimeout(() => (document.querySelectorAll('.neg')[1] as HTMLElement).click(), 150); setTimeout(() => (document.querySelector('.shutter') as HTMLElement).click(), 400); }); },
  'receipt-last': () => { s.shift.value = { ...S.SHIFT, next: null, home: true }; s.screen.value = 'receipt'; },
  receipt: () => { s.screen.value = 'receipt'; }, 'receipt-long': () => { s.receipt.value = S.RECEIPTS.gerald; s.screen.value = 'receipt'; }, 'receipt-runner': () => { s.receipt.value = S.RECEIPTS.runner; s.screen.value = 'receipt'; },
  'pause-rolling': () => { ride('crystal'); s.can.value = { skip: false, throwOut: false, stopFirst: true }; ui.open('pause'); },
  pause: () => { ride('crystal'); s.can.value = { skip: false, throwOut: true }; ui.open('pause'); }, 'pause-looking': () => { looking(); s.can.value = { skip: true, throwOut: false }; ui.open('pause'); }, 'on-air': () => { looking(); s.caption.value = { name: 'Perpetua Lyle-Hatherley', colour: '#cfd8f0', seconds: 60, text: 'And that was the slow movement, which I am told is what you are all in at the moment on the Euston Road.' }; ui.slip(S.SLIPS.radio[0]); }, settings: () => { ride('crystal'); ui.open('settings'); }, 'settings-driving': () => { ride('crystal'); ui.open('settings'); setTimeout(() => (document.querySelectorAll('.form-tabs button')[1] as HTMLElement).click(), 200); }, 'settings-picture': () => { ride('crystal'); ui.open('settings'); setTimeout(() => (document.querySelectorAll('.form-tabs button')[2] as HTMLElement).click(), 200); }, 'settings-sound': () => { ride('crystal'); ui.open('settings'); setTimeout(() => (document.querySelectorAll('.form-tabs button')[3] as HTMLElement).click(), 200); }, 'settings-controls': () => { ride('crystal'); ui.open('settings'); setTimeout(() => (document.querySelectorAll('.form-tabs button')[4] as HTMLElement).click(), 200); }, saves: () => { ride('crystal'); ui.open('saves'); }, credits: () => { ride('crystal'); ui.open('credits'); },
  wall: () => { s.screen.value = 'hut'; ui.open('wall'); },
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`hut-${i+1}`, () => {
    const month = i + 1;
    s.year.value = { ...S.YEAR, month: Math.min(month + 1, 12), over: month === 12 };
    s.hut.value = { ...S.HUT, month, ...atHatch(month), ...(month >= 11 ? { rent: { due: 0, by: '', paid: true }, cabBalance: 40000 - (month - 11) * 2000 } : {}) };
    s.screen.value = 'hut';
  }])),
  'hut-changeover': () => { handover = 1; s.screen.value = 'hut'; s.talk.value = S.CHANGEOVER[0]; },
  hut: () => { s.screen.value = 'hut'; }, 'hut-paid': () => { s.hut.value = { ...S.HUT, rent: { ...S.HUT.rent, paid: true }, lost: [] }; s.screen.value = 'hut'; }, 'hut-talk': () => { s.screen.value = 'hut'; s.talk.value = { ...S.TALKS.hut, leave: true }; }, 'talk-action': () => ride('crystal', 'action'), 'talk-shout': () => ride('crystal', 'shout'), 'looking-fresh': () => { looking(); s.street.value = S.STREETS.fresh; ui.slip(S.SLIPS.fare[0]); s.can.value = { skip: true, throwOut: false }; }, 'ride-prompt': () => { ride('crystal'); s.prompt.value = 'A bit closer to the kerb'; s.can.value = { skip: false, throwOut: true }; },
  'arch-fitted': () => { s.screen.value = 'arch'; s.hut.value = { ...S.HUT, month: 12 }; s.arch.value = { ...S.ARCH, upgrades: S.ARCH.upgrades.map(u => u.id === 'button' ? { ...u, state: 'fitted' } : u) }; },
  arch: () => { s.screen.value = 'arch'; },
  year: () => { s.screen.value = 'year'; }, 'year-over': () => { s.year.value = { ...S.YEAR, over: true, months: S.YEAR.months.map((m) => ({ ...m, night: 'done' })) }; s.screen.value = 'year'; }, ...Object.fromEntries((['rain', 'fog', 'windy', 'drizzle', 'clear', 'clear', 'heat', 'cloudy', 'clear', 'fog', 'rain', 'snow'] as const).map((weather, i) => [`year-${i + 1}`, () => { s.year.value = { ...S.YEAR, month: i + 1, weather }; s.screen.value = 'year'; }])),
  cruise: () => { s.screen.value = 'cruise'; }, 'cruise-end': () => { s.cruiseEnd.value = { fares: 7, takings: 8420, streets: 12 }; s.screen.value = 'cruise'; }, tonight: () => { s.screen.value = 'tonight'; }, 'tonight-again': () => { s.tonight.value = { ...S.TONIGHT, best: 902 }; s.screen.value = 'tonight'; }, 'tonight-won': () => { s.result.value = result(731); s.screen.value = 'tonight-result'; }, 'tonight-lost': () => { s.result.value = result(1002); s.screen.value = 'tonight-result'; }, 'time-card': () => { looking(); s.timeCard.value = S.TIME_CARD; },
  looking: () => looking(),
  'looking-hails': () => { looking(); s.street.value = S.STREETS.soho; live = S.live({ markers: [{ id: 1, kind: 'hail', ...mid(), edge: false, distance: 46 }, { id: 2, kind: 'story', x: innerWidth - 40, y: innerHeight * 0.5, edge: true, distance: 212 }] }); },
  'looking-rim': () => { looking(); s.lesson.value = { id: 'hail', text: '', done: 0 }; live = S.live({ markers: [[1, 'hail', 46, 82], [2, 'hail', 46, 64], [3, 'story', 46, 1760], [4, 'hail', innerWidth - 46, 120]].map(([id, kind, x, distance]) => ({ id: +id, kind: kind as 'hail', x: +x, y: 150, edge: true, distance: +distance })) }); },
  'ride-rim': () => { ride('crystal', 'choices'); s.lesson.value = null; live = S.live({ markers: [{ id: 4, kind: 'drop', x: innerWidth - 46, y: 150, edge: true, distance: 640 }] }); }, 'ride-rim-left': () => { ride('crystal'); live = S.live({ markers: [{ id: 4, kind: 'drop', x: 46, y: 150, edge: true, distance: 640 }] }); },
  'looking-plate': () => { looking(); s.street.value = S.STREETS.long; s.can.value = { skip: true, throwOut: false }; }, 'looking-notes': () => { looking(); s.caption.value = { name: 'LBC', text: 'And if you are thinking of driving into town tonight, the advice is to think of something else.', colour: '#e8d9a8', seconds: 30 }; ui.slip({ kind: 'note', text: 'They would rather wait. Try the next one' }); },
  'looking-off': () => { looking(); s.meter.value = { ...s.meter.value, state: 'off' }; },
  'looking-radio': () => { looking(); s.talk.value = S.TALKS.radio; ui.slip(S.SLIPS.radio[0]); },
  'lesson-mirror': () => { ride('crystal'); s.lesson.value = { id: 'mirror', text: '', done: 0 }; }, 'ride-dad': () => { ride('crystal'); later(() => { s.talk.value = { ...s.talk.value, choices: [], speaker: { id: 'dad', name: 'Dad, on the phone', colour: '#e8d8b0' }, line: { ...s.talk.value.line!, id: 'dad-1', text: 'Shift over, Duchess. That\'s my side.' } }; ui.slip({ kind: 'sound', text: 'kettle down the phone' }); ui.slip({ kind: 'note', text: 'Mirror up' }); ui.slip({ kind: 'cost', amount: 400, what: 'Bacon roll' }); }); },
  'lesson-go': () => { looking({ mph: 0 }); s.lesson.value = S.LESSON; }, 'lesson-answer': () => { ride('crystal', 'choices'); s.lesson.value = { id: 'answer', text: '', done: 0 }; }, 'lesson-satnav': () => { looking({ mph: 12 }); s.lesson.value = { id: 'satnav', text: '', done: 0 }; }, 'lesson-savoy': () => { looking({ mph: 4 }); s.lesson.value = { id: 'savoy', text: '', done: 1 }; }, 'lesson-light': () => { looking(); s.meter.value = { ...s.meter.value, state: 'off' }; s.lesson.value = { id: 'light', text: '', done: 0 }; },
  'ride-turns': () => ride('turning'), 'ride-turned': () => { ride('turning'); s.job.value = { ...S.JOBS.turning, goals: [{ ...S.JOBS.turning.goals[0], state: 'done', note: '6 of 6', keep: undefined }] }; },
  'ride-out': () => { ride('turning'); s.can.value = { skip: false, throwOut: true }; }, 'ride-out-asked': () => { ride('crystal', 'choices'); s.can.value = { skip: false, throwOut: true }; },
  'receipt-short': () => { s.receipt.value = { ...S.RECEIPTS.gerald, goals: [], satnav: null, left: undefined, tip: 0, reasons: [{ why: 'the usual', amount: 50 }, { why: 'made them walk to the cab', amount: -50 }, { why: 'threw them about', amount: -50 }, { why: 'hit things, 7 times', amount: -400 }, { why: 'comes to -4.50, so no tip for that', amount: 0 }] }; s.screen.value = 'receipt'; },
  'ride-kit': () => equip('U · Mirror up'),
  'ride-flipped': () => { equip('O · Lights off'); sim.cab.kit!.mirrorUp = true; },
  'ride-heat': () => equip('J · HEAT on'),
  'ride-brass': () => equip('Y · Brass horn'),
  'last-page': () => { s.screen.value = 'year'; s.year.value = { ...S.YEAR, over: true }; },
  'last-where': () => { s.screen.value = 'hut'; s.talk.value = S.TALKS.where; },
  'last-scene': () => { s.screen.value = 'hut'; s.talk.value = { ...S.TALKS.where, tearPage: true }; },
  'last-sheet': () => { STATES['last-credits'](); ui.open('credits'); },
  'last-credits': () => { s.screen.value = 'year'; s.year.value = { ...S.YEAR, over: true, ending: 'drive', months: S.YEAR.months.map((m,i) => ({ ...m, night: i % 2 ? 'done' : 'shut', day: i % 2 ? 'shut' : 'done' })) }; },
  'looking-june': () => { looking(); sim = S.simLike({ month: 6, day: 18 }); },
  'last-january': () => { looking(); s.shift.value = { ...S.SHIFT, mode: 'cruise' }; sim = S.simLike({ ...TIME.night, ...placed('saffron-hill'), month: 1, day: 2, minutes: 1205, mph: 0 }); sim.clock.weekday = 0; s.street.value = { name: 'Saffron Hill', borough: 'London Borough of Camden', postcode: 'EC1' }; },
  'last-turn': () => { equip(''); s.talk.value = S.TALKS.turn; answer = 11; },
  'last-map': () => { equip(''); later(() => ui.open('map')); },
  'last-dark': () => { equip(''); Object.assign(sim.cab.kit!, { darkTunnel: true, mirrorUp: true, lightsOff: true }); },
  'last-voice': () => { STATES['last-dark'](); s.talk.value = S.TALKS.voice; },
  'ride-start': () => { ride('crystal', 'short'); s.street.value = S.STREETS.soho; }, 'ride-quiet': () => ride('crystal'),
  'talk-choices': () => ride('crystal', 'choices'), 'talk-four': () => ride('prewitt', 'four'), 'talk-longest': () => ride('gerald', 'longest', { left: 2 }), 'talk-phone': () => ride('crystal', 'phone'), 'talk-whisper': () => ride('crystal', 'whisper'), 'talk-couple': () => ride('couple', 'swear'),
  'ride-everything': () => { ride('gerald', 'longest', { mph: 34 }); s.street.value = S.STREETS.long; for (const x of S.SLIPS.many) ui.slip(x); live = S.live({ markers: [{ id: 4, kind: 'drop', x: innerWidth * 0.62, y: innerHeight * 0.5, edge: false, distance: 88 }] }); },
  'slip-tip': () => { ride('crystal'); ui.slip(S.SLIPS.tip[0]); }, 'slip-fine': () => { ride('crystal'); ui.slip(S.SLIPS.fine[0]); }, 'slip-points': () => { ride('crystal', 'quiet', { mph: 31 }); ui.slip(S.SLIPS.points[0]); },
  'plate-long': () => { ride('crystal'); s.street.value = S.STREETS.long; }, 'plate-longest': () => { ride('crystal'); s.street.value = S.STREETS.longest; }, 'plate-kensington': () => { ride('crystal'); s.street.value = S.STREETS.kensington; },
};

// Reset between pictures and input tests without unpacking the whole of London again.
const reset = Object.values(s).map((field) => { const saved = field.peek(); return () => { field.value = saved; }; });
async function show(next: string, sky = bg(), text = 'm'): Promise<void> {
  ui.close(); s.screen.value = 'card'; s.timeCard.value = null;
  await new Promise(requestAnimationFrame);
  log.length = 0; handover = 0; answer = null; mirror = ''; sim = S.simLike(); live = S.live();
  for (const restore of reset) restore();
  q.set('bg', sky); at('city').style.backgroundImage = `url(${bgUrl()})`;
  s.settings.value = { ...s.settings.peek(), textSize: text as 'm' };
  STATES[next]();
  await new Promise(requestAnimationFrame);
}
const name = q.get('s') ?? 'ride-start'; at('city').style.backgroundImage = `url(${bgUrl()})`;
if (q.get('touch') === '1') dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }));
(STATES[name] ?? STATES['ride-start'])();

// The thumb controls belong to src/ui/input; here they only stand where they stand in the game.
const thumbs = q.get('touch') === '1' ? new TouchView(document.body, at('ui')) : null, fingers = new Fingers(); if (q.get('hand') === 'left' || q.get('hand') === 'right') fingers.hand = q.get('hand') as 'left';
// ?go=1 drives along the line, with everything on the glass moving, to see what a frame costs. dev/ui/perf.mjs asks for it.
const drive = { at: 0, ms: [] as number[] }, going = q.get('go') === '1';
// A cab looking for work moves too. Keep this test route off the passenger’s map.
const road = going && !s.way.peek().route ? map.graph.route(placed('old-compton-street'), placed('trafalgar-square'), 'cab')?.pts : null;
const roll = (dt: number): void => {
  const p = s.way.value.route ?? road; if (!p) return; drive.at += dt * 11; let left = drive.at, i = 3; while (i < p.length - 3) { const l = Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]); if (left <= l) break; left -= l; i += 3; } if (i >= p.length - 3) { drive.at = 0; return; }
  const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz) || 1, t = performance.now() / 1000, want = Math.atan2(dx, -dz), was = sim.cab.heading, turn = Math.atan2(Math.sin(want - was), Math.cos(want - was));
  sim = { ...sim, cab: { ...sim.cab, x: p[i - 3] + (dx / l) * left, z: p[i - 1] + (dz / l) * left, heading: was + turn * Math.min(1, dt * 5), speed: 10 + Math.sin(t) * 3 }, clock: { ...sim.clock, minutes: sim.clock.minutes + dt / 15 } };
  live = { ...live, markers: [0, 1, 2].map((n) => ({ id: n + 1, kind: n ? 'hail' as const : 'drop' as const, x: innerWidth * (0.5 + 0.2 * Math.sin(t + n * 2)), y: innerHeight * (0.45 + 0.05 * Math.cos(t * 1.3 + n)), edge: false, distance: 90 + 40 * Math.sin(t + n) })) }; if (answer !== null) { answer -= dt; if (answer < 0) answer = s.talk.value.time ?? 6; }
};
let then = performance.now(), behind = '';
const loop = (t: number): void => {
  requestAnimationFrame(loop); const dt = Math.max(0, Math.min(0.1, (t - then) / 1000)); then = t;
  if (q.get('run') === '1' && !s.sheets.peek().length && answer !== null) { answer = Math.max(0, answer - dt); if (!answer) { s.talk.value = { ...s.talk.peek(), choices: [], time: null }; answer = null; } }
  if (going) roll(dt); const began = performance.now(); ui.frame(dt, sim, { ...live, answerIn: answer }); if (going) drive.ms.push(performance.now() - began); const upright = innerHeight > innerWidth, hands = q.get('hands') === 'one' || (upright && innerWidth < 600) ? 'one-handed' : 'two-handed';
  thumbs?.draw(fingers, !ui.busy, hands, upright, q.get('boost') === '1', readCabKit(sim.cab)?.fittings);
  const m = ui.mirror(), look = m ? `left:${m.x}px;top:${m.y}px;width:${m.width}px;height:${m.height}px;background-image:url(${new URL(`./ui/bg/mirror-${mirror || 'prewitt'}.webp`, location.href).href})` : 'display:none'; if (look !== behind) { behind = look; at('back').style.cssText = look; }
};
requestAnimationFrame(loop);

if (q.get('bare') !== '1') {
  const tools = document.createElement('div'); tools.id = 'tools';
  const pick = (key: string, all: string[], now: string): void => { const e = document.createElement('select'); for (const v of all) e.add(new Option(`${key}: ${v}`, v, false, v === now)); e.onchange = () => { q.set(key, e.value); location.search = q.toString(); }; tools.append(e); };
  pick('s', Object.keys(STATES), name); pick('bg', ['night', 'day', 'grey', 'fog', 'snow'], bg()); pick('text', ['s', 'm', 'l', 'xl'], q.get('text') ?? 'm'); pick('touch', ['0', '1'], q.get('touch') ?? '0'); pick('run', ['0', '1'], q.get('run') ?? '0');
  document.body.append(tools);
}
Object.assign(window, { show, drive, ui, atlas: atlasFor(map), STATES, uiLog: log, __bl: { ready: true, gpu: 'none', states: Object.keys(STATES) } });
