import type { SimWorld } from '../contracts';
import type { Chance } from './chance';
import { clamp } from './rig';
import * as when from './rhythm';
import type { SpaceView } from './space';

/** Everything in London that is not people. */
export class Wild {
  /** Pigeons to be scattered, 0 to 1. They come back. */ private flock = 1;
  constructor(private readonly chance: Chance) {}
  /** `still` 0 to 1: no snow, not too wet. `calm` 0 to 1: how little traffic there is. */
  update(dt: number, sim: SimWorld, v: SpaceView, still: number, calm: number): void {
    const { chance: q } = this, { clock: c, cab, weather: w } = sim; if (still < 0.08) return;
    const b = when.songbirds(c), trees = clamp(0.18 + v.green * 1.9) * still, far = (): number => q.between(25, 95), h = when.hourOf(c), awake = h > 5.5 && h < 21;
    if (b.blackbird * trees > 0.03 && q.due('blackbird', dt, 5 / (b.blackbird * trees))) q.say('bird/blackbird', q.between(-44, -36), { d: far(), rate: q.between(0.93, 1.07) });
    if (b.thrush * trees > 0.03 && q.due('thrush', dt, 8.5 / (b.thrush * trees))) q.say('bird/thrush', q.between(-45, -38), { d: far(), rate: q.between(0.95, 1.09) });
    if (b.robin * trees > 0.03 && q.due('robin', dt, 9 / (b.robin * trees))) q.say('bird/robin', q.between(-45, -39), { d: far(), rate: q.between(0.86, 0.98) });
    if (v.green > 0.25 && when.owls(c) > 0.2 && q.due('owl', dt, 45)) q.say('bird/owl', q.between(-44, -40), { d: 110 });
    // The green parrots of Hyde Park and Kensington Gardens, on their way home in a gang.
    if (cab.x < -1700 && v.green > 0.3 && awake && w.rain < 0.3 && q.due('parakeet', dt, h > 15 ? 14 : 24)) { const pan = q.between(-0.8, 0.8); for (let i = 0, n = 2 + Math.floor(q.between(0, 4)); i < n; i++) q.say('bird/parakeet', q.between(-45, -38), { d: 60, pan: pan + 0.12 * i, after: i * q.between(0.12, 0.45), rate: q.between(0.92, 1.1) }); }
    if (awake && q.due('coo', dt, 24 / still)) q.say('bird/coo', q.between(-46, -40), { d: q.between(20, 50), rate: q.between(0.94, 1.06) });
    this.pigeons(dt, sim, v, awake); this.foxes(dt, sim, v, still, calm);
  }
  /** They only move at the last moment. */
  private pigeons(dt: number, sim: SimWorld, v: SpaceView, awake: boolean): void {
    const { chance: q } = this; this.flock = Math.min(1, this.flock + dt / 25);
    if (awake && (v.open > 0.45 || v.narrow < 0.35) && this.flock > 0.9 && Math.abs(sim.cab.speed) > 4 && q.due('wings', dt, 50)) { this.flock = 0; q.say('bird/wings', q.between(-35, -30), { d: 6, pan: q.between(0, 1) < 0.7 ? -0.55 : 0.5 }); }
  }
  private foxes(dt: number, sim: SimWorld, v: SpaceView, still: number, calm: number): void {
    const f = when.foxes(sim.clock), likely = f.about * still * (0.35 + 0.65 * calm) * (0.45 + 0.55 * Math.max(v.narrow, v.green)); if (likely > 0.05 && this.chance.due('fox', dt, 36 / likely)) this.fox(this.chance.between(0, 1) < f.scream * 0.65);
  }
  /** One of them, somewhere behind the bins. */
  fox(shriek: boolean): void { const { chance: q } = this, pan = q.between(-0.8, 0.8), d = q.between(35, 110); let at = 0; for (let i = 0, n = 2 + Math.floor(q.between(0, 3)); i < n; i++) { q.say(shriek ? 'fox/scream' : 'fox/yowl', -31 - 11 * Math.log10(d / 35) + q.between(0, 2), { d, pan, rate: q.between(0.93, 1.07), top: 9000 / (1 + d / 90), send: -3, after: at }); at += (shriek ? 3.2 : 1.7) + q.between(0, 1.4); } }
}
