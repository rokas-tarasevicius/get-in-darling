import type { SimWorld } from '../contracts';
import type { Desk } from './mix';
import { LoopVoice, SILENT, clamp, ease, line, smooth, type Rig } from './rig';
import type { SpaceView } from './space';

/** Trees in leaf, by month. Bare branches only hiss when it really blows. */
const LEAF = [0.05, 0.05, 0.1, 0.45, 0.9, 1, 1, 1, 0.95, 0.7, 0.3, 0.08];
const mix = (level: number, share: number): number => (share < 0.015 ? SILENT : level + 20 * Math.log10(share));

/** Rain on the roof and the glass, gutters and drips, thunder that comes after its flash, wind, and the hush of snow and fog. */
export class WeatherSound {
  private readonly loops: Record<string, LoopVoice> = {}; private readonly claps: { at: number; distance: number }[] = []; private readonly off: (() => void)[] = []; private dripWait = 1; private shakeWait = 4; private gust = 0; private gustTo = 0; private gustWait = 0; private squall = 0; private squallTo = 0; private squallWait = 0; private along = 0; private cover = 0;
  /** 0 to 1: how much the snow or fog swallows. The city and the echo read it. */ hush = 0;
  constructor(private readonly rig: Rig, private readonly desk: Desk) {
    const { in: inn, out } = desk, L = (k: string, name: string, to: AudioNode, o: ConstructorParameters<typeof LoopVoice>[3] = {}): void => { this.loops[k] = new LoopVoice(rig, name, to, o); };
    L('roofLight', 'rain/roof-light', inn.weather, { tau: 0.06 }); L('roofMid', 'rain/roof-mid', inn.weather, { tau: 0.06 }); L('roofHeavy', 'rain/roof-heavy', inn.weather, { tau: 0.06 }); L('glass', 'rain/glass', inn.weather, { tau: 0.06 });
    L('streetLight', 'rain/street-light', out.weather, { filter: 'lowpass' }); L('streetHeavy', 'rain/street-heavy', out.weather, { filter: 'lowpass' }); L('gutter', 'rain/gutter', out.weather, { pan: true, tau: 0.3 });
    L('wind', 'wind/street', out.weather, { filter: 'lowpass', tau: 0.4 }); L('leaves', 'wind/leaves', out.weather, { filter: 'lowpass', tau: 0.4 }); L('snow', 'snow/hush', out.weather, { tau: 0.8 });
  }
  attach(sim: SimWorld): void { this.detach(); this.off.push(sim.on('thunder', (e) => void this.claps.push({ at: sim.time + e.distance / 343, distance: e.distance }))); }
  detach(): void { for (const f of this.off.splice(0)) f(); this.claps.length = 0; }

  /** `away`: out of the cab, where its roof and its glass are not over you. */
  update(dt: number, sim: SimWorld, space: SpaceView, inside: number, away = false): void {
    const { weather: w, cab } = sim, { loops, rig, desk } = this, v = Math.abs(cab.speed); this.blow(dt);
    // Rain comes in sheets: it thins out, thinks about it, and comes back harder.
    const r = clamp(w.rain * (1 + 0.34 * this.squall + 0.12 * this.gust)), sway = 1.8 * this.gust * smooth(w.wind, 2, 11); this.hush = ease(this.hush, Math.max(smooth(w.snowCover, 0.1, 0.7), 0.7 * w.snow, 0.45 * w.fog), dt, 1.5);
    // Under a bridge the drumming stops at once, and you hear the curtain of it behind you.
    this.cover = ease(this.cover, space.roof, dt, 0.07); const roof = away ? 0 : 1 - this.cover, drive = 1 + clamp(v / 26) * 0.5;
    const light = r < 0.03 ? 0 : line(r, [[0.03, 0.25], [0.2, 1], [0.42, 0.75], [0.7, 0]]), mid = line(r, [[0.2, 0], [0.5, 1], [0.72, 0.85], [1, 0.3]]), heavy = line(r, [[0.6, 0], [1, 1]]);
    loops.roofLight.set(mix(-35 + 3 * r, light * roof)); loops.roofMid.set(mix(-28.5 + sway, mid * roof)); loops.roofHeavy.set(mix(-26 + sway, heavy * roof)); loops.glass.set(mix(-39 + 11 * r, r > 0.03 ? roof * drive * Math.min(1, r * 2.2) : 0), 0.95 + 0.004 * v);
    const outside = 1 - 0.55 * this.cover, cut = 15000 - 7000 * this.cover; loops.streetLight.set(mix(-37 + 5 * r, (r < 0.03 ? 0 : line(r, [[0.03, 0.4], [0.3, 1], [0.75, 0.35]])) * outside), 1, cut); loops.streetHeavy.set(mix(-27 + sway, line(r, [[0.25, 0], [0.65, 0.55], [1, 1]]) * outside), 1, cut);
    // Downpipes go by every dozen metres. Parked beside one, it is all you hear.
    this.along += v * dt; const running = Math.max(smooth(r, 0.25, 0.7), smooth(w.puddles, 0.25, 0.8) * 0.5), pipe = Math.sin(this.along / 5.2 + 1) ** 6, near = Math.min(space.left, space.right), left = space.left < space.right;
    loops.gutter.set(mix(-33 - 0.45 * Math.min(30, near), running * (0.16 + 0.84 * pipe) * (space.narrow > 0.15 ? 1 : 0)), 0.95 + 0.1 * Math.sin(this.along / 31), 19000, (left ? -0.7 : 0.7) * (1 - 0.3 * inside));
    // Then it stops, and the awnings carry on for a while.
    if ((this.dripWait -= dt) <= 0) { const after = smooth(w.wet, 0.35, 0.9) * (1 - smooth(r, 0.08, 0.35)) * (space.narrow > 0.12 || space.green > 0.2 ? 1 : 0.2) * (1 - this.hush); this.dripWait = after > 0.05 ? (0.12 + 0.9 * rig.random() ** 2) / after : 0.8; if (after > 0.05 && v < 9) rig.shot('rain/drip', { level: -46 + 9 * rig.random(), to: desk.out.weather, rate: 0.7 + 0.7 * rig.random(), pan: 1.6 * rig.random() - 0.8, send: -8, sendTo: desk.echo.input, lowpass: 5000 + 8000 * rig.random() }); }

    // --- Wind comes in gusts of its own on top of what the sim says.
    const bare = Math.max(space.open, space.deck) * 0.35 + 0.65, blow = w.wind * bare * (1 + 0.3 * this.gust), hiss = LEAF[sim.clock.month - 1] * Math.min(1, space.green * 2.6 + 0.12) * smooth(blow, 1.5, 11);
    loops.wind.set(blow < 2.2 ? SILENT : clamp(-50 + 25 * Math.log10(blow / 3) * 1.45, -52, -27) + 2.5 * this.gust - 7 * space.roof, 0.88 + 0.02 * blow, 500 + 260 * blow); loops.leaves.set(mix(-33 + 3 * this.gust, hiss), 0.95 + 0.01 * blow, 2500 + 900 * blow);
    if ((this.shakeWait -= dt) <= 0) { this.shakeWait = 3 + 9 * rig.random(); if (space.green > 0.12 && w.wet > 0.5 && blow > 5 && roof > 0.6) rig.shot('rain/blow', { level: -33, to: desk.in.weather, rate: 0.9 + 0.2 * rig.random() }); }
    loops.snow.set(this.hush > 0.05 && w.snowCover + w.snow > 0.1 ? -47 + 5 * this.hush : SILENT);

    // --- Thunder, when it gets here.
    for (let i = this.claps.length - 1; i >= 0; i--) if (sim.time >= this.claps[i].at) { const [c] = this.claps.splice(i, 1); this.clap(c.distance); }
  }
  private blow(dt: number): void {
    const { rig } = this; if ((this.gustWait -= dt) <= 0) { this.gustWait = 1.2 + 3.5 * rig.random(); this.gustTo = rig.random() * 2 - 1; } this.gust = ease(this.gust, this.gustTo, dt, 1.1);
    if ((this.squallWait -= dt) <= 0) { this.squallWait = 7 + 14 * rig.random(); this.squallTo = rig.random() * 2.2 - 1.5; } this.squall = ease(this.squall, this.squallTo, dt, 3);
  }
  /** Level falls with distance, and so does everything above a rumble. */
  clap(distance: number): void {
    const { rig, desk } = this, name = distance < 900 ? 'thunder/near' : distance < 2700 ? 'thunder/mid' : 'thunder/far', level = clamp(-13 - 9.5 * Math.log10(Math.max(1, distance / 320)), -29, -12.5), pan = 0.7 * rig.random() - 0.35;
    rig.shot(name, { level, to: desk.out.weather, pan, rate: 0.92 + 0.14 * rig.random(), send: -14, sendTo: desk.echo.input }); // A car keeps out the crack, not the roll.
    rig.shot(name, { level: level - 4, to: desk.in.weather, lowpass: 380, pan, rate: 0.95 });
  }
  dispose(): void { this.detach(); for (const l of Object.values(this.loops)) l.dispose(); }
}
