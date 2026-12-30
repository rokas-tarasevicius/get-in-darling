/** Plays a whole shift through the real game, and says what went wrong. */
import type { SimMap } from '../../src/contracts';
import { GameController, TICK, type GameView, type Half, type Receipt } from '../../src/game';
import { createRng } from '../../src/sim/rng';
import { createPeople } from '../../src/sim/people';
import { createTraffic } from '../../src/sim/traffic';
import { createSimWorld } from '../../src/sim/world';
import type { Library } from '../../src/story';
import { PassengerRequests, Pilot, TEMPERS } from '../../src/game/pilot';
import { bookings } from '../../src/game/roster';
import { wants } from '../../src/game/hails';
import { Directions } from './directions';
import { createGhostWorld } from './ghost';

export const STYLES = ['perfect', 'reckless', 'lost', 'silent', 'abandons'] as const;
export type Style = (typeof STYLES)[number];
export interface Entry { at: number; clock: string; kind: 'line' | 'you' | 'event' | 'receipt'; who: string; text: string }
export interface ShiftResult { log: Entry[]; problems: string[]; receipts: Receipt[]; seconds: number; money: number; lifted: number; /** Where no cab can get through. */ blocked: string[]; saves: number; lines: Set<string>; flags: Record<string, string | number | boolean>; year: number }
export interface PlayOptions {
  /** In addition to random saves, pull the plug at a particular beat. */
  reloadAt?: (game: GameController, seconds: number) => boolean;
  observe?: (game: GameController, seconds: number, target: string) => void; library: Library; map: SimMap; style: Style; seed: number; month: number; half: Half; /** Save, throw everything away and load, at random moments. */ saves?: boolean; /** Street fares to take between stories. */ hails?: number; /** Starting flags, as if earlier chapters had set them. */ flags?: Record<string, string | number | boolean>; limitMinutes?: number; /** Real physics, or the cab with no body. */ real?: boolean; /** Traffic and people in the streets as well. */ busy?: boolean; /** Carries on from this save instead of starting a new one. */ storage?: Memory; /** What to do at the hut afterwards. */ atHut?: (g: GameController) => void }

export class Memory { private readonly m = new Map<string, string>(); get(k: string): string | null { return this.m.get(k) ?? null; } set(k: string, v: string): void { this.m.set(k, v); } remove(k: string): void { this.m.delete(k); } }

export function playShift(o: PlayOptions): ShiftResult {
  const rng = createRng(o.seed * 977 + o.month * 31 + (o.half === 'day' ? 7 : 0)), storage = o.storage ?? new Memory(), log: Entry[] = [], problems: string[] = [], receipts: Receipt[] = [], lines = new Set<string>(), blocked: string[] = [];
  const bad = (t: string): void => { const p = `${game?.view.state.clock.text ?? ''} ${t}`; if (!problems.some((x) => x.slice(6) === t)) problems.push(p); };
  const make = (): GameController => new GameController({ world: o.real === false ? createGhostWorld({ map: o.map, seed: o.seed, rough: o.style === 'reckless' ? 5 : 0.6 }) : createSimWorld({ map: o.map, seed: o.seed, ...(o.busy ? { traffic: createTraffic, people: createPeople } : {}) }), library: o.library, storage, seed: o.seed });
  let game = make(), driver: Pilot, time = 0, saves = 0, lifted = 0, lastLine = '', lineAt = 0, target = '', detour = 0, sulk = 0, hailsLeft = Math.max(o.hails ?? 1, bookings(o.library, o.month, o.half).length ? 0 : 4), pick = -1, pickAt = 0, checked = false, wanted = 0, frozen = 0, idle = 0; const said = new Map<string, number>();
  const add = (kind: Entry['kind'], who: string, text: string): void => void log.push({ at: time, clock: game.view.state.clock.text, kind, who, text });
  const requests = new PassengerRequests(), directions = new Directions();
  const temper = o.style === 'reckless' ? TEMPERS.wild : TEMPERS.brisk;
  const hook = (): void => {
    driver = new Pilot(game.world, temper, o.real !== false); game.world.on('rescued', () => void lifted++); target = '';
    game.on('notice', (n) => { if (n.kind !== 'tip') add('event', '', n.kind === 'fine' ? `${n.what}${n.where ? `, ${n.where}` : ''}: £${n.amount / 100}${n.points ? `, ${n.points} points` : ''}` : n.kind === 'cost' ? `${n.what}: £${n.amount / 100}` : n.text); }); game.on('trouble', (t) => bad(`A script broke: ${t.what}`)); game.on('sound', (s) => add('event', '', `[${s.name}]`)); game.on('jump', (j) => add('event', '', `-- ${j.line}: ${j.from} to ${j.to} --`)); game.on('aboard', (a) => { add('event', '', `${a.people.join(', ')} get${a.people.length > 1 ? '' : 's'} in: ${a.title}`); said.clear(); });
    game.on('receipt', (r) => { receipts.push(r); add('receipt', '', receiptText(r)); audit(r); });
  };
  const audit = (r: Receipt): void => {
    if (r.reasons.filter((x) => x.text === 'the usual').length > 1) bad('Paid two tips for one ride');
    if (r.outcome === 'paid' && r.fare < 440) bad(`Unpaid: "${r.title}" says paid, but only ${r.fare}p`);
    if ((r.outcome === 'runner' || r.outcome === 'free' || r.outcome === 'thrown-out') && r.fare + r.tip !== 0) bad(`Contradiction: "${r.title}" was ${r.outcome} and still paid`);
    if (!Number.isFinite(r.fare + r.tip + r.seconds + r.metres)) bad(`"${r.title}" has a number that is not a number`);
    if (r.kind === 'story' && r.outcome !== 'thrown-out') { const f = game.inside.fare; if (f?.story && f.story.part !== 'done') bad(`Unsaid: "${r.title}" was paid for before the story ended`); }
    if (r.kind === 'story' && receipts.filter((x) => x.id === r.id).length > 1) bad(`"${r.title}" happened twice`);
  };
  hook();
  if (o.storage && game.view.state.canResume) game.resume(); else (game as unknown as { data: { month: number } }).data.month = o.month;
  Object.assign(game.inside.life.flags, o.flags); const earned0 = game.inside.life.ledger.length ? null : 0, life0 = game.inside.life.money; if (game.view.state.phase === 'year-end') game.anotherYear(o.half); else game.startShift(o.half);
  // The limit is for one scene. A busy month may have several people
  // waiting after the changeover, followed by the last page of the year.
  const sitting = (): void => {
    let scene = '', elapsed = 0;
    const finished = new Set<string>();
    // Sits down with everybody who is in, one after the other.
    const next = (): void => { if (!game.inside.scene && game.view.state.phase === 'hut') { const r = game.view.state.hut?.regulars.find((x) => x.state === 'new'); if (r) game.talk(r.id); } };
    for (next(); game.inside.scene && game.view.state.phase === 'hut'; next()) {
      const id = game.inside.scene.ride.id;
      if (id !== scene) {
        if (finished.has(id)) { bad(`The hut repeated ${id}`); return; }
        finished.add(id); scene = id; elapsed = 0;
      }
      elapsed += TICK;
      if (elapsed > 900) { bad(`The hut never stops talking in ${id}`); return; }
      if (o.reloadAt?.(game, time)) {
        game.save(); game = make(); game.resume(); hook(); saves++; lastLine = '';
        if (game.inside.scene?.ride.id !== id) bad(`Loading lost the scene ${id}`);
        continue;
      }
      game.tick();
      const frame = game.view.state.story;
      if (frame?.line && frame.line.id !== lastLine) {
        lastLine = frame.line.id; lines.add(lastLine);
        add(frame.line.speaker === 'you' ? 'you' : 'line', o.library.characters[frame.line.speaker]?.name ?? frame.line.speaker, frame.line.text);
      }
      if (frame?.choices.length && o.style !== 'silent') game.choose(frame.choices[Math.floor(rng() * frame.choices.length)].index);
    }
  };
  sitting();
  if (game.view.state.shift?.month !== o.month) bad(`Meant to drive month ${o.month}, but it is month ${game.view.state.shift?.month}`);
  const limit = (o.limitMinutes ?? 200) * 60, DULL = 28 * 60;
  /** Anything that shows the evening is moving on: somebody in or out, a line, another story done. */ let sign = '', signAt = 0;

  while (game.view.state.phase === 'driving') {
    { const i = game.inside, now = `${receipts.length} ${i.fare?.id} ${i.fare?.phase} ${i.fare?.arrived} ${log.length} ${i.shift?.slot} ${i.shift?.stage}`; if (now !== sign) { sign = now; signAt = time; } }
    if (time > limit || time - signAt > DULL) { bad(`Stuck: ${time > limit ? `still out after ${limit / 60} minutes` : `nothing has happened for ${DULL / 60} minutes`} (${game.describe()}; bot wants "${target}", ${driver!.far.toFixed(1)} m off, at ${game.world.cab.speed.toFixed(1)} m/s, ${driver!.route ? 'on a route' : 'no route'}; ${game.view.state.prompt}; ${game.inside.fare?.debug() ?? 'no fare'})`); break; }
    time += TICK; let v: GameView = game.view.state; const { fare, waiting, stand, shift } = game.inside;
    // Now and then, pull the plug. While people are getting out that means going back a few seconds, to them still talking.
    const ending = fare?.phase === 'leaving';
    if (o.reloadAt?.(game, time) || (o.saves && rng() < TICK / (ending ? 4 : 25))) {
      const before = snap(game); game.save(); const n = game.inside.life.money; game = make(); game.resume(); hook(); saves++; const after = snap(game); if (before !== after && !ending) bad(`Loading changed things: ${before} became ${after}`); if (game.inside.life.money !== n) bad('Loading changed the money'); said.clear(); lastLine = ''; continue;
    }
    if (game.view.state.reading) { game.tearReceipt(); target = ''; wanted = 0; }
    // Where to?
    const riding = fare?.phase === 'riding' ? fare : null; let want = '', go: (() => void) | null = null;
    if (riding?.trip) {
      const leg = riding.trip.leg; want = `fare ${riding.id} ${riding.trip.at} ${leg.place}`; go = () => {
        driver.go(leg.pos, leg);
        // Follow the passenger's directions through Aldwych even when the
        // automatic driver would rather double back across Waterloo Bridge.
        if (leg.place === 'tunnel-mouth' && o.style === 'perfect') driver.followLocally();
      };
      // The run as it is called, not as the planner likes it: a van stands across Great Newport Street, and somebody is waiting there to be asked.
      const van = o.style === 'perfect' && riding.goals?.goals.some((g) => g.kind === 'do' && g.action === 'signal-alan') ? game.world.streets?.active.find((p) => p.id === 'alan' && p.road === 'closed') : undefined;
      if (van) { const corner = game.world.map.graph.nodes[game.world.map.graph.edges[van.edge].a]; want = 'called alan'; const at = { x: corner.x, z: corner.z }; go = () => driver.go(at, at); }
      if (o.style === 'lost' && !riding.arrived) { if (detour <= 0 && rng() < TICK / 40) detour = 10 + rng() * 25; if (detour > 0) { detour -= TICK; const p = o.map.places[(Math.floor(time / 45) * 7 + o.seed) % o.map.places.length]; want = `lost ${p.id}`; go = () => driver.go({ edge: p.stop.edge, t: p.stop.t }, p.stop); } }
      if (o.style === 'abandons' && !riding.arrived && !riding.stays) { if (sulk === 0 && rng() < TICK / 70) sulk = rng() < 0.5 ? -1 : 1; if (sulk === -1) { want = ''; if (Math.abs(game.world.cab.speed) < 0.5) { game.throwOut(); sulk = 0; } } else if (sulk === 1) want = 'nowhere'; }
      if (o.style !== 'abandons' || riding.arrived || riding.stays) sulk = 0;
      // They have given up on us: pull over wherever we are.
      if (riding.anywhere) want = 'nowhere';
    } else if (!fare) {
      sulk = 0; const hail = hailsLeft > 0 && (shift?.slot || (shift?.slots.length ?? 0) <= 1) ? stand.offers[0] : undefined;
      if (hail && shift?.stage !== 'home') { want = `hail ${hail.id}`; go = () => driver.go({ edge: hail.plan.from.edge, t: hail.plan.from.t }, near(hail.plan.from)); }
      else if (shift?.stage === 'home') { const h = game.hutPlace(); want = 'home'; go = () => driver.go({ edge: h.stop.edge, t: h.stop.t }, h.stop); }
      else if (waiting) { const f = waiting.plan.from; want = `story ${waiting.id}`; go = () => driver.go({ edge: f.edge, t: f.t }, near(f)); }
      wanted += TICK; if (v.canSkip && !hail && wanted > 9 && rng() < TICK / 5) { game.later(); wanted = 0; target = ''; }
    }
    if (fare && fare.phase === 'boarding' && fare.plan.kind === 'street' && !checked) { hailsLeft--; checked = true; } if (!fare) checked = false;
    if (want !== target) { target = want; if (go && want) go(); else driver!.stop(); }
    const input = requests.drive(fare, driver!.drive(TICK), o.style === 'perfect' ? 'oblige' : o.style === 'reckless' ? 'early' : 'ignore');
    // A driver with a booking turns off the light after the agreed number
    // of hails. Otherwise a red light can put a fifth fare in the sample.
    const booked = !fare && hailsLeft <= 0 && !!waiting && game.world.cab.forHire;
    game.tick(booked ? { ...input, toggleLight: true } : o.style === 'perfect' ? directions.drive(game.world, fare, input) : input);
    if (directions.replan) { target = ''; directions.replan = false; }
    // The previous route may have been stalled for the entire manual
    // manoeuvre. Never lift the cab back onto it as we resume driving.
    else if (!directions.steering && !game.inside.fare?.held && driver!.stalled > 40) { const at = driver!.lift(); lifted++; blocked.push(`${at.x.toFixed(0)},${at.z.toFixed(0)}`); }
    if (process.env.BOT_DEBUG && Math.floor(time / 20) !== Math.floor((time - TICK) / 20)) { const c = game.world.cab; console.log(`${time.toFixed(0)}s ${want} at ${c.x.toFixed(0)},${c.z.toFixed(0)} ${c.speed.toFixed(1)} m/s far ${driver!.far.toFixed(0)} ${driver!.debug()}`); }
    if (process.env.BOT_DEBUG) { const c = game.world.cab; idle = Math.abs(c.speed) < 0.3 && !game.inside.fare?.held && want ? idle + TICK : 0; if (idle > 12 && idle - TICK <= 12) console.log(`idle ${time.toFixed(0)}s want ${want} at ${c.x.toFixed(1)},${c.z.toFixed(1)} heading ${(c.heading * 57.3).toFixed(0)} far ${driver!.far.toFixed(0)} edge ${c.edge} ${driver!.debug()}`); }
    v = game.view.state;
    o.observe?.(game, time, want);
    // Talk.
    const s = v.story;
    if (s?.line && s.line.id !== lastLine) {
      if (lastLine && time - lineAt < 0.3 && !s.cut) bad(`Talks over itself at "${s.line.text}"`);
      lastLine = s.line.id; lineAt = time; lines.add(s.line.id); const n = (said.get(s.line.id) ?? 0) + 1; said.set(s.line.id, n);
      if (n > 1 && s.line.speaker !== 'you' && s.line.text.split(' ').length > 3 && !log.slice(-14).some((e) => e.text.endsWith('—'))) bad(`Says it twice: "${s.line.text}"`);
      add(s.line.speaker === 'you' ? 'you' : 'line', o.library.characters[s.line.speaker]?.name ?? s.line.speaker, s.line.text);
    } else if (s?.cut) { const l = log.findLast((e) => e.kind === 'line'); if (l && !l.text.endsWith('—')) l.text = s.line!.text; } else if (!s?.line) lastLine = '';
    if (s?.choices.length) {
      if (!s.choices.some((c) => c.silence)) bad('A question with no silent answer');
      const call = game.inside.fare?.story?.correctCall;
      if (pick < 0) {
        pick = Math.floor(rng() * s.choices.length); pickAt = time + 0.5 + rng() * 5;
        if (call !== undefined && o.style === 'perfect') { pick = s.choices.findIndex((c) => c.index === call); pickAt = time + 0.25; }
        if (call !== undefined && o.style === 'reckless') pick = Math.max(0, s.choices.findIndex((c) => c.index !== call && !c.silence));
      }
      if (o.style !== 'silent' && time > pickAt) { game.choose(s.choices[Math.min(pick, s.choices.length - 1)].index); pick = -1; }
    } else pick = -1;
    // Things that must always be true.
    if (game.world.cab.forHire && game.inside.fare && game.inside.fare.phase === 'riding' && !game.inside.fare.taxiAllowed) bad('The light is on with somebody in the back');
    frozen = game.inside.fare?.held && !s?.line && !s?.choices.length && Math.abs(game.world.cab.speed) < 0.1 ? frozen + TICK : 0; if (frozen > 130) { bad(`Stuck at the kerb with the doors open (${game.describe()})`); break; }
    if (!Number.isFinite(game.world.cab.x + game.world.cab.z)) { bad('The cab has left the universe'); break; }
  }
  if (game.view.state.phase === 'hut') {
    const life = game.inside.life, sum = life.ledger.reduce((n, e) => n + e.pence, 0); if (!o.saves && earned0 === 0 && Math.abs(life.money - life0 - sum) > 1) bad(`The ledger adds up to ${sum}p but the tin moved ${life.money - life0}p`);
    // Every story that was due has been told.
    const due = bookings(o.library, o.month, o.half); for (const order of new Set(due.map((x) => x.ride.order))) { const here = due.filter((x) => x.ride.order === order); if (!here.some((x) => receipts.some((q) => q.id === x.ride.id)) && here.some((x) => wants(x.ride.needs, life.flags))) bad(`Unsaid: nobody told story ${order} (${here.map((x) => x.ride.id).join(' or ')})`); }
    for (const r of bookings(o.library, o.month, o.half)) if (life.rides[r.ride.id]) for (const k of r.keeps) if (life.flags[k] === undefined) bad(`"${r.ride.title}" keeps ${k}, but it was not kept`);
    sitting();
    if (!game.view.state.hut && !game.view.state.year?.over) bad('No hut to go back to');
    o.atHut?.(game); game.save();
  }
  return { log, problems, receipts, seconds: time, money: game.inside.life.money - life0, lifted, blocked, saves, lines, flags: { ...game.inside.life.flags }, year: game.inside.life.chapters.length };
}
/** Just off the kerb from someone waiting on it. */
const near = (s: { x: number; z: number; heading: number }): { x: number; z: number } => ({ x: s.x + Math.cos(s.heading) * 2.1, z: s.z + Math.sin(s.heading) * 2.1 });
const snap = (g: GameController): string => { const v = g.view.state, i = g.inside; return JSON.stringify({ phase: v.phase, slot: i.shift?.slot, clock: Math.round(g.world.clock.minutes * 2), fare: i.fare?.phase === 'riding' ? [i.fare.id, i.fare.trip?.at, Math.round((i.fare.meter?.pence ?? 0) / 40), i.fare.arrived, i.fare.story?.part, i.fare.people] : null, x: Math.round(g.world.cab.x), z: Math.round(g.world.cab.z), weather: g.world.weather.preset, light: i.fare?.phase === 'riding' ? g.world.cab.forHire : true }); };
const p2 = (p: number): string => `£${(p / 100).toFixed(2)}`;
export const receiptText = (r: Receipt): string => `${r.title}: ${r.from} to ${r.to || 'nowhere much'}, ${(r.metres / 1000).toFixed(1)} km in ${Math.floor(r.seconds / 60)}:${String(Math.round(r.seconds % 60)).padStart(2, '0')}. ${r.outcome === 'paid' || r.outcome === 'gave-up' ? `${p2(r.fare + r.extras)} on tariff ${r.tariff}, tip ${p2(r.tip)}${r.reasons.length ? ` (${r.reasons.map((x) => `${x.text} ${x.pence < 0 ? '-' : '+'}${p2(Math.abs(x.pence)).slice(1)}`).join('; ')})` : ''}` : r.outcome === 'runner' ? 'DID A RUNNER' : r.outcome === 'free' ? `no charge: ${r.why}` : r.why}${r.left.length ? `. Left behind: ${r.left.join(', ')}` : ''}${r.satnav ? `. The sat-nav said ${r.satnav.seconds === null ? 'nothing' : `${Math.floor(r.satnav.seconds / 60)}:${String(Math.round(r.satnav.seconds % 60)).padStart(2, '0')}`}. ${r.satnav.note}` : ''}`;

export interface YearResult { problems: string[]; months: { month: number; half: Half; minutes: number; takings: number; kept: number; money: number; points: number; upgrades: number; streets: number; fares: number }[]; flags: ShiftResult['flags']; rides: number; again: boolean }
/** One long life: twelve shifts in one save, rent, repairs and Shelley's bill, New Year's Eve, and round again. */
export function playYear(o: Omit<PlayOptions, 'month' | 'half' | 'storage' | 'atHut'> & { halves?: Half[] }): YearResult {
  const storage = new Memory(), out: YearResult = { problems: [], months: [], flags: {}, rides: 0, again: false };
  for (let month = 1; month <= 12; month++) {
    const half = o.halves?.[month - 1] ?? 'night'; let row: YearResult['months'][number] | null = null;
    const r = playShift({ ...o, month, half, storage, atHut: (g) => {
      const life = g.inside.life, record = life.chapters.at(-1)!; g.payRent(); if (life.money > 5000) g.order('tea');
      // Spends what is spare, and keeps enough for next month's rent.
      for (let bought = true; bought; ) { bought = false; for (const u of g.view.state.arch?.upgrades ?? []) if (u.state === 'ready' && life.money - u.price > 6000) { g.go('arch'); if (g.buy(u.id)) bought = true; g.go('hut'); break; } }
      row = { month, half, minutes: 0, takings: record.takings, kept: record.kept, money: life.money, points: life.points, upgrades: life.upgrades.length, streets: g.view.state.streets.count, fares: record.fares }; out.flags = { ...life.flags }; out.rides = Object.keys(life.rides).length;
      if (month === 12) { g.endYear(); if (g.view.state.phase !== 'year-end') out.problems.push('The year does not end'); g.save(); }
    } });
    for (const p of r.problems) out.problems.push(`${month} ${half}: ${p}`); if (!row) { out.problems.push(`Month ${month} never got to the hut`); return out; }
    out.months.push({ ...(row as YearResult['months'][number]), minutes: Math.round(r.seconds / 60) });
  }
  // The other half of January, in the same cab.
  const other: Half = out.months[0].half === 'night' ? 'day' : 'night', again = playShift({ ...o, month: 1, half: other, storage }); out.again = again.year === 13; for (const p of again.problems) out.problems.push(`second year: ${p}`); if (!out.again) out.problems.push('A second year does not start');
  return out;
}
