import type { SimWorld } from '../contracts';
import type { Chance } from './chance';
import { LoopVoice, SILENT, clamp } from './rig';
import * as when from './rhythm';

/** Over the roofs: planes, the police helicopter, sirens three streets away, fireworks. */
export class Sky {
  private readonly chopper: LoopVoice; private readonly siren: LoopVoice; private readonly tail: GainNode;
  private flight: { t: number; seconds: number; from: number; near: number } | null = null; private job: { t: number; seconds: number; from: number; tune: string } | null = null;
  constructor(private readonly chance: Chance) {
    const { rig, desk } = chance; this.chopper = new LoopVoice(rig, 'sky/helicopter', desk.out.city, { tau: 0.4, pan: true, filter: 'lowpass' });
    // Nobody hears a distant siren without the whole city between: it goes through the echo as much as straight.
    const put = rig.ctx.createGain(); this.tail = rig.ctx.createGain(); this.tail.gain.value = 0.8; put.connect(desk.out.city); put.connect(this.tail); this.tail.connect(desk.echo.input); this.siren = new LoopVoice(rig, 'siren/wail', put, { tau: 0.7, pan: true, filter: 'lowpass' });
  }
  update(dt: number, sim: SimWorld, hum: number, soft: number, under: number): void {
    const { chance: q } = this, { clock: c, weather: w } = sim, shut = 5 * under + 3 * soft, still = 3 * (1 - hum);
    const planes = when.planes(c); if (planes && w.wind < 11 && under < 0.5 && q.due('plane', dt, 170 / planes)) q.say('sky/jet', -40 - shut + still, { d: 900, top: 2400, pan: q.between(-0.3, 0.3), send: -40 });
    const trouble = when.trouble(c); if (!this.flight && w.fog < 0.5 && w.preset !== 'storm' && q.due('chopper', dt, 620 / trouble)) this.flight = { t: 0, seconds: q.between(50, 85), from: q.between(0, 6.28), near: q.between(170, 430) };
    const f = this.flight; if (f) {
      f.t += dt; const u = f.t / f.seconds, away = f.near + 900 * Math.abs(1 - 2 * u) ** 1.6; if (u >= 1) this.flight = null;
      this.chopper.set(u >= 1 ? SILENT : -24 - 20 * Math.log10(away / 120) - away / 260 - shut, 1 + 0.035 * Math.cos(Math.PI * u), 5200 / (1 + away / 320), 0.7 * Math.sin(f.from + 2.4 * Math.sin(u * 5)));
    }
    if (!this.job && q.due('siren', dt, 80 / trouble)) this.job = { t: 0, seconds: q.between(16, 32), from: q.between(-1, 1), tune: q.between(0, 1) < 0.6 ? 'siren/wail' : q.between(0, 1) < 0.7 ? 'siren/yelp' : 'siren/two-tone' };
    const j = this.job; if (j) {
      j.t += dt; const u = j.t / j.seconds, near = Math.sin(Math.PI * clamp(u)); this.siren.name = j.tune; if (u >= 1) this.job = null;
      // It comes and goes behind buildings as it crosses the streets.
      const gaps = 2.5 * Math.sin(j.t * 1.9 + j.from * 9) * Math.sin(j.t * 0.83); this.siren.set(u >= 1 ? SILENT : -47 + 9 * near + gaps - shut + still, 1.015 - 0.03 * u, 1500 + 1500 * near, clamp(j.from + (u - 0.5) * 0.8, -0.8, 0.8));
    }
    const b = when.fireworks(c), wet = 1 - 0.35 * clamp(w.rain); if (b.far > 0.02 && q.due('bang', dt, 1.6 / (b.far * wet))) q.say('firework/far', q.between(-37, -27) - shut, { d: 500, top: 2600, rate: q.between(0.8, 1.2), send: -2 });
    if (b.near > 0.02 && q.due('rocket', dt, 1.4 / (b.near * wet))) { const l = q.between(-25, -17) - shut, pan = q.between(-0.8, 0.8); q.say(q.between(0, 1) < 0.2 ? 'firework/crackle' : 'firework/near', l, { d: 90, pan, rate: q.between(0.85, 1.15), send: -3 }); if (l > -21) q.say('firework/far', l - 3, { d: 60, pan, rate: 0.7, top: 700, send: -3 }); }
  }
  reset(): void { this.flight = null; this.job = null; this.chopper.set(SILENT); this.siren.set(SILENT); }
  dispose(): void { this.chopper.dispose(); this.siren.dispose(); this.tail.disconnect(); }
}
