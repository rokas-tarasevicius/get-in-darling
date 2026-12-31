/** Somebody to play while nobody is playing: it drives, picks people up, answers back, tears receipts, pays the rent and goes out again. For tests, long runs and films. */
import { NO_INPUT, type CabInput } from '../contracts';
import { Pilot, TEMPERS, TICK, type GameController } from '../game';
import { PassengerRequests } from '../game/pilot';
import { createRng, type Rng } from '../sim/rng';

export interface BotOptions { /** `calm`, `brisk` or `wild`. */ temper?: keyof typeof TEMPERS; seed?: number; /** Street fares to take over a whole shift. */ hails?: number }
/** Seconds a receipt stays up, and how long it thinks before it answers. */
const READS = 5.5, THINKS = [1.2, 4.2] as const;

export class Bot {
  on = false; /** Times it had to be put back on its line, because the street was blocked. */ lifted = 0;
  private readonly requests = new PassengerRequests();
  private readonly pilot: Pilot; private readonly rng: Rng; private target = ''; private pick = -1; private due = 0; private wait = 0; private empty = 0; private hails: number; private aboard = false; private time = 0;
  constructor(private readonly game: GameController, private readonly o: BotOptions = {}) { this.pilot = new Pilot(game.world, TEMPERS[o.temper ?? 'brisk']); this.rng = createRng(o.seed ?? 7); this.hails = o.hails ?? 1; }

  /** Where it thinks it is going, for logs. */
  get plan(): string { return this.target; }
  /** What it would do with the pedals and the wheel, whether or not it is on. Works out where to go as well. */
  drive(): CabInput {
    const { game, pilot } = this, v = game.view.state; if (v.phase !== 'driving') return NO_INPUT; this.time += TICK;
    const go = this.where(); if (go.name !== this.target) { this.target = go.name; if (go.start) go.start(); else pilot.stop(); }
    const input = pilot.drive(TICK); if (pilot.stalled > 30 && !game.inside.fare?.held) { pilot.lift(); this.lifted++; }
    return this.requests.drive(game.inside.fare, input, this.o.temper === 'wild' ? 'early' : 'oblige');
  }
  private where(): { name: string; start?: () => void } {
    const { game, pilot } = this, { fare, waiting, stand, shift } = game.inside, v = game.view.state;
    if (fare) {
      if (!this.aboard && fare.plan.kind === 'street') this.hails--; this.aboard = true; this.empty = 0;
      if (fare.phase !== 'riding' || !fare.trip) return { name: 'waiting at the kerb' };
      if (fare.anywhere) return { name: 'pulling over' }; // they have had enough: stop wherever we are
      const { leg, at } = fare.trip; return { name: `to ${leg.name} (${fare.id || 'street'} ${at})`, start: () => pilot.go(leg.pos, leg, leg.stop ? leg.heading : undefined) };
    }
    this.aboard = false; this.empty += TICK;
    const hail = stand.early ?? (this.hails > 0 && (shift?.slot || (shift?.slots.length ?? 0) <= 1) && shift?.stage !== 'home' ? stand.offers[0] : undefined);
    if (hail) return { name: `for the hand at ${hail.plan.from.name}`, start: () => pilot.go(hail.plan.from, off(hail.plan.from), hail.plan.from.heading) };
    if (shift?.stage === 'home') { const h = game.hutPlace(); return { name: 'back to the hut', start: () => pilot.go({ edge: h.stop.edge, t: h.stop.t }, h.stop, h.stop.heading) }; }
    if (waiting) { const f = waiting.plan.from; if (v.canSkip && this.empty > 15) { this.empty = 0; game.later(); return { name: '' }; } return { name: `for ${waiting.title}`, start: () => pilot.go(f, off(f), f.heading) }; }
    if (v.nav.pin) { const p = v.nav.pin; return { name: `to ${v.nav.name}`, start: () => pilot.go(p, p) }; }
    // Nobody and nowhere to go: drive about until somebody puts an arm up.
    const places = game.places.all, p = places[Math.floor(this.time / 40) % places.length]; return { name: `round by ${p.name}`, start: () => pilot.go({ edge: p.stop.edge, t: p.stop.t }, p.stop, p.stop.heading) };
  }

  /** Everything that is done with a finger instead of a foot. Once a frame, with real seconds. */
  think(dt: number): void {
    const { game } = this, v = game.view.state, s = v.story; if (!this.on || v.paused) return;
    if (s?.choices.length) {
      if (this.pick < 0) { this.pick = Math.floor(this.rng() * s.choices.length); this.due = THINKS[0] + this.rng() * (THINKS[1] - THINKS[0]); }
      if ((this.due -= dt) <= 0) { game.choose(game.inside.fare?.story?.correctCall ?? s.choices[Math.min(this.pick, s.choices.length - 1)].index); this.pick = -1; }
    } else this.pick = -1;
    const idle = v.reading || v.phase === 'hut' || v.phase === 'cruise-end' || v.phase === 'run-end' || v.phase === 'year-end'; this.wait = idle && !s?.line ? this.wait + dt : 0; if (this.wait < READS) return;
    this.wait = 0; if (v.phase === 'hut') this.hails = this.o.hails ?? 1;
    if (v.reading) game.tearReceipt();
    else if (v.phase === 'hut') { const talk = v.hut?.regulars.find((r) => r.state === 'new'); if (talk) game.talk(talk.id); else if (v.hut && !v.hut.rent.paid && v.hut.money >= v.hut.rent.due) game.payRent(); else game.startShift(v.year?.months[v.year.month - 1]?.night === 'done' ? 'day' : 'night'); }
    else if (v.phase === 'year-end') game.anotherYear(); else game.quit();
  }
}
/** Just off the kerb from somebody standing on it. */
const off = (s: { x: number; z: number; heading: number }): { x: number; z: number } => ({ x: s.x + Math.cos(s.heading) * 2.1, z: s.z + Math.sin(s.heading) * 2.1 });
