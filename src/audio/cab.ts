import { readCabKit, Surface, type CabState, type SimEvents, type SimWorld } from '../contracts';
import type { Desk } from './mix';
import { Glide, LoopVoice, SILENT, clamp, ease, gainOf, line, smooth, type Playing, type Rig } from './rig';
import type { SpaceView } from './space';
import { Wipers, blinkOn } from './sync';

/** Turns of the motor for one metre of road: a 0.355 m wheel behind a 10.5 to 1 box. */
const TURNS = 10.5 / (2 * Math.PI * 0.355);
/**
 * What an electric back axle sings: `order` tones for every turn of the motor. The magnets pull at 8 and its multiples, the two
 * pairs of gears mesh at 6.07 and 25. Close pairs beat against each other, which is most of what makes it sound like metal.
 */
const ORDERS: readonly { order: number; db: number; pull: number; shape: number }[] = [
  { order: 6.07, db: -1, pull: 9, shape: 0 }, { order: 8, db: 0, pull: 12, shape: 1 }, { order: 24, db: -9, pull: 13, shape: 1 }, { order: 25, db: -8, pull: 8, shape: 0 }, { order: 48, db: -20, pull: 12, shape: 0 },
];
/** Bits of the body that ring as the notes sweep past them, so the whine swells and thins instead of sliding like a synthesiser. */
const PANELS = [[185, 3, 5], [340, 5, 7], [610, 6, -6], [905, 5, 6], [1420, 6, 5], [2150, 5, -7]] as const;

const isLoose = (s: Surface): boolean => s === Surface.Gravel, isSoft = (s: Surface): boolean => s === Surface.Grass || s === Surface.Water;

/** Everything the player's own cab does. Reads the sim, never changes it. */
export class CabSound {
  private readonly tones: { osc: OscillatorNode; pitch: Glide; gain: Glide; order: number; db: number; pull: number }[] = []; private readonly motorIn: Glide; private readonly motorOut: Glide; private readonly motorTop: Glide; private readonly echo: Glide; private readonly nodes: AudioNode[] = [];
  private readonly loops: Record<string, LoopVoice> = {}; private horn: [Playing | null, Playing | null] = [null, null];
  private nextDrop = 0; private tunnel = false; private load = 0; private speed = 0; private skid = 0; private scraping = 0; private last: CabState | null = null; private prev = { handbrake: false, forHire: true, doors: 0, gear: 'D', lights: false, blink: false, locked: false, horn: false, boost: 0, fast: 0 };
  private readonly susp = [0, 0, 0, 0]; private bumpWait = 0; private crashWait = 0; private puddleRun = 0; private jointRun = 0; private creakWait = 3; private slowFor = 0; private readonly later: { at: number; go: () => void }[] = []; private readonly off: (() => void)[] = []; private readonly wipers = new Wipers(); private wipeCount = 0;

  constructor(private readonly rig: Rig, private readonly desk: Desk) {
    const { ctx } = rig, make = (type: BiquadFilterType, f: number, q: number, g: number): BiquadFilterNode => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = g; this.nodes.push(n); return n; };
    // The motor: a few slightly rough tones, through the body panels, then to both sides of the glass.
    const rough = [[0, 1, 0.22, 0.1, 0.04], [0, 1, 0.34, 0.2, 0.1, 0.05]].map((h) => ctx.createPeriodicWave(new Float32Array(h.length), Float32Array.from(h)));
    const sum = ctx.createGain(); let body: AudioNode = sum; for (const [f, q, g] of PANELS) { const n = make('peaking', f, q, g); body.connect(n); body = n; }
    const top = make('lowpass', 3000, 0.4, 0); body.connect(top); this.motorTop = new Glide(top.frequency, 0.1);
    const wob = this.flutter(); for (const o of ORDERS) {
      const osc = ctx.createOscillator(), g = ctx.createGain(), am = ctx.createGain(); osc.setPeriodicWave(rough[o.shape]); osc.frequency.value = 1; g.gain.value = 0; am.gain.value = 1; osc.connect(am); am.connect(g); g.connect(sum); osc.start(); wob[this.tones.length % wob.length].connect(am.gain);
      this.tones.push({ osc, pitch: new Glide(osc.frequency, 0.035, 0.0008), gain: new Glide(g.gain, 0.07), order: o.order, db: o.db, pull: o.pull }); this.nodes.push(osc, g, am);
    }
    const inside = ctx.createGain(), outside = ctx.createGain(), low = make('highshelf', 1500, 0.7, -7), high = make('highpass', 140, 0.7, 0); top.connect(low); low.connect(inside); inside.connect(desk.in.cab); top.connect(high); high.connect(outside); outside.connect(desk.out.cab); outside.connect(desk.walls.input); this.motorIn = new Glide(inside.gain); this.motorOut = new Glide(outside.gain); this.nodes.push(sum, inside, outside);
    const L = (key: string, name: string, to: AudioNode, o: ConstructorParameters<typeof LoopVoice>[3] = {}): void => { this.loops[key] = new LoopVoice(rig, name, to, o); };
    // Its own tyres go to the open air and to the walls, so the street answers.
    const outBus = ctx.createGain(), tunnel = ctx.createGain(); outBus.connect(desk.out.cab); outBus.connect(desk.walls.input); this.nodes.push(outBus, tunnel);
    // Under a bridge it fills the place, and a narrow street gives a little of it back.
    tunnel.gain.value = 0; outBus.connect(tunnel); outside.connect(tunnel); tunnel.connect(desk.echo.input); this.echo = new Glide(tunnel.gain, 0.12);
    L('road', 'tyre/road-out', outBus, { filter: 'lowpass' }); L('roadIn', 'tyre/road-in', desk.in.cab, { filter: 'lowpass' }); L('wet', 'tyre/wet', outBus, { filter: 'lowpass' }); L('wetIn', 'tyre/wet', desk.in.cab, { filter: 'lowpass' });
    L('setts', 'tyre/setts-out', outBus); L('settsIn', 'tyre/setts-in', desk.in.cab, { filter: 'lowpass' }); L('snow', 'tyre/snow', outBus, { filter: 'lowpass' }); L('snowIn', 'tyre/snow', desk.in.cab, { filter: 'lowpass' }); L('loose', 'tyre/loose', outBus); L('soft', 'tyre/soft', outBus); L('leaves', 'tyre/leaves', outBus);
    L('skid', 'skid/dry', outBus, { filter: 'lowpass' }); L('skidIn', 'skid/dry', desk.in.cab, { filter: 'lowpass' }); L('skidWet', 'skid/wet', outBus, { filter: 'lowpass' }); L('scrape', 'crash/scrape', outBus, { filter: 'lowpass' }); L('scrapeIn', 'crash/scrape', desk.in.cab, { filter: 'lowpass' });
    L('wind', 'wind/rush', desk.in.cab, { filter: 'lowpass' }); L('windOut', 'wind/rush', desk.out.cab, { filter: 'lowpass' }); L('rub', 'cab/brake-rub', desk.in.cab); L('rubOut', 'cab/brake-rub', outBus); L('hum', 'cab/hum-out', outBus, { filter: 'lowpass' }); L('extender', 'traffic/petrol', desk.in.cab, { filter: 'lowpass' }); L('extenderOut', 'traffic/petrol', desk.out.cab, { filter: 'lowpass' });
  }
  /** Three slow random wobbles, a decibel or so: no real gear is perfectly even. */
  private flutter(): GainNode[] {
    const { ctx } = this.rig, sr = Math.min(8000, ctx.sampleRate), n = sr * 7, b = ctx.createBuffer(1, n, ctx.sampleRate < 8000 ? ctx.sampleRate : 8000), d = b.getChannelData(0);
    for (let k = 1; k < 90; k++) { const p = this.rig.random() * 6.283, a = 1 / Math.sqrt(k); for (let i = 0; i < n; i++) d[i] += a * Math.sin((6.283185 * k * i) / n + p); }
    let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] /= peak;
    return [0, 2.3, 4.7].map((at) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0.3; s.connect(g); s.start(0, at); this.nodes.push(s, g); return g; });
  }

  attach(sim: SimWorld): void {
    this.detach(); this.last = null; const c = sim.cab; Object.assign(this.prev, { handbrake: c.handbrake, forHire: c.forHire, doors: c.doorsOpen, gear: c.gear, lights: c.headlights, horn: false, boost: c.boost, fast: 0, locked: false });
    this.off.push(sim.on('cabAction', (e) => {
      if (e.action === 'jump' && e.active) this.rig.shot('cab/breath', { to: this.desk.in.cab, level: -30, pan: -0.16 });
    }));
    this.off.push(sim.on('collision', (e) => this.collide(e, sim.cab)), sim.on('bump', (e) => {
      // Releasing the springs also produces suspension impulses. Only the real landing hits the road.
      if (!readCabKit(sim.cab)?.jumping && !sim.cab.airborne) this.bump(e.g, sim.cab);
    }), sim.on('airborne', (e) => { this.bump(1 + e.seconds, sim.cab); }));
  }
  detach(): void { for (const f of this.off.splice(0)) f(); this.later.length = 0; this.tunnel = false; for (const h of this.horn) h?.stop(); this.horn = [null, null]; }
  private both(name: string, inside: number, outside: number, o: { rate?: number; pan?: number; lowpass?: number } = {}): void {
    const { rig, desk } = this; rig.shot(name, { level: inside, to: desk.in.cab, lowpass: 5200, ...o }); if (outside > SILENT) rig.shot(name, { level: outside, to: desk.out.cab, send: -10, sendTo: desk.echo.input, ...o });
  }

  /** `away`: the driver is indoors, so nobody hears the wipers. */
  update(dt: number, sim: SimWorld, space: SpaceView, time: number, away = false, quiet = false): void {
    const c = sim.cab, w = sim.weather, { loops, rig, desk, prev } = this, now = rig.now, v = Math.abs(c.speed), jumped = !!this.last && Math.abs(v - this.speed) > 12; this.last = c; if (jumped) this.load = 0;
    const kit = readCabKit(c), air = !!kit?.jumping || c.airborne, brick = !!kit?.darkTunnel;
    // On a phone a preload can have been evicted long before the button is pressed.
    rig.bank.get('horn/cab');
    if (kit?.fittings?.jump) rig.bank.get('cab/breath');
    if (brick && !this.tunnel) { this.nextDrop = 1.1; void rig.bank.load('rain/tunnel'); }
    this.tunnel = brick;
    if (brick && (this.nextDrop -= dt) <= 0) {
      this.nextDrop = 1.4 + 4.8 * rig.random() ** 2;
      rig.shot('rain/tunnel', { to: desk.in.cab, level: -31 + 4 * rig.random(), pan: rig.random() - 0.5,
        rate: 0.9 + 0.2 * rig.random(), sendTo: desk.echo.input, send: -8 });
    }
    this.speed = v; const kmh = v * 3.6, wet = brick ? 1 : Math.max(w.wet, w.rain * 0.8), snow = brick ? 0 : smooth(w.snowCover, 0.12, 0.5), s = c.surface;
    for (let i = this.later.length - 1; i >= 0; i--) if (sim.time >= this.later[i].at) this.later.splice(i, 1)[0].go();

    // --- Motor: how hard it is pulling, or being pulled when it slows the cab and charges the battery.
    const top = clamp(1.35 - v / 38, 0.25, 1), pull = c.throttle > 0.03 ? c.throttle * top : 0, held = v > 0.8 ? Math.max(c.throttle < 0.03 ? 0.2 : 0, 0.5 * c.brake) * smooth(v, 0.8, 5) : 0;
    this.load = ease(this.load, Math.max(pull, held), dt, pull > this.load ? 0.05 : 0.14); const load = this.load, turn = Math.max(v, 0.02) * TURNS * (1 + 0.5 * c.slip * (c.throttle > 0.5 ? 1 : 0)), boosting = c.boost < prev.boost - 1e-4; prev.boost = c.boost;
    const level = -43 + 11 * Math.sqrt(load) + 7 * smooth(v, 1, 24) - 14 * (1 - smooth(v, 0.15, 2.2)) + (c.gear === 'R' ? 3 : 0) + (boosting ? 6 : 0);
    for (const t of this.tones) { const f = turn * t.order, ear = f < 90 ? -((90 - f) / 9) : f > 2600 ? -(f - 2600) / 160 : 0; t.pitch.to(clamp(f, 1, 9000), now); t.gain.to(gainOf(level + t.db + t.pull * (Math.sqrt(load) - 0.75) + Math.max(-60, ear)), now); }
    this.motorTop.to(1500 + 2600 * load + 60 * v, now); this.motorIn.to(air || away ? 0 : gainOf(brick ? -10 : 1.5), now, 0.035); this.motorOut.to(air || away ? 0 : gainOf(brick ? -16 : -3), now, 0.035);
    // The hum the law asks for below 12 mph. Standing still it makes no noise at all, which is why you have to hum for it.
    loops.hum.set(!air && !away && !brick && kmh < 26 && v > 0.12 && c.gear !== 'P' ? -46 + 5 * smooth(v, 0.2, 5) - 34 * smooth(kmh, 17, 26) - 14 * (1 - smooth(v, 0.12, 0.9)) : SILENT, 0.86 * (1 + 0.008 * kmh) * (c.gear === 'R' ? 0.94 : 1), 1800);
    this.echo.to(0.5 * space.roof + 0.07 * space.narrow, now);
    // A flat battery starts the little petrol engine under the bonnet, as the real one does.
    const flat = !air && !away && c.battery < 0.22, rev = 1.02 + 0.12 * load; loops.extender.set(flat ? -35 : SILENT, rev, 340); loops.extenderOut.set(flat ? -39 : SILENT, rev, 900);

    // --- Tyres.
    const roll = v < 0.15 || air || away ? SILENT : 33 * Math.log10(Math.max(v, 0.3) / 13.4), kerbside = s === Surface.Pavement || s === Surface.Plaza, setts = brick || s === Surface.Setts ? 1 : kerbside ? 0.35 : 0, hard = !brick && (isLoose(s) || isSoft(s)) ? 0 : 1, bare = 1 - 0.85 * snow, open = 700 + 330 * v;
    const at = (level: number, share: number): number => (share < 0.02 || roll <= SILENT ? SILENT : level + roll + 20 * Math.log10(share));
    loops.road.set(at(-28, hard * bare * (1 - 0.4 * setts)), 0.93 + v * 0.006, open); loops.roadIn.set(at(-25, hard * (1 - 0.35 * snow)), 0.9 + v * 0.008, 260 + 60 * v);
    loops.wet.set(at(-27, hard * bare * smooth(wet, 0.15, 0.9)) + 3 * w.puddles, 0.9 + v * 0.008, 2500 + 520 * v); loops.wetIn.set(at(brick ? -26 : -37, hard * bare * smooth(wet, 0.15, 0.9)), 0.9 + v * 0.008, 1600 + 160 * v);
    const sr = clamp(v / 6, 0.45, 2.2), sl = roll <= SILENT ? SILENT : -3.5 + 15 * Math.log10(Math.max(v, 0.3) / 6); loops.setts.set(setts && sl > SILENT ? -25 + sl + 20 * Math.log10(setts) : SILENT, sr); loops.settsIn.set(setts && sl > SILENT ? -23 + sl + 20 * Math.log10(setts) : SILENT, sr, 4200);
    const crunch = roll <= SILENT ? SILENT : 14 * Math.log10(Math.max(v, 0.3) / 6); loops.snow.set(snow > 0.03 && crunch > SILENT ? -31 + crunch + 20 * Math.log10(snow) : SILENT, clamp(0.72 + v * 0.05, 0.7, 1.5), 1400 + 300 * v); loops.snowIn.set(snow > 0.03 && crunch > SILENT ? -34 + crunch + 20 * Math.log10(snow) : SILENT, clamp(0.7 + v * 0.05, 0.7, 1.5), 900);
    loops.loose.set(isLoose(s) && crunch > SILENT ? -24 + crunch : SILENT, clamp(0.7 + v * 0.05, 0.7, 1.5)); loops.soft.set(isSoft(s) && crunch > SILENT ? -26 + crunch : SILENT, clamp(0.8 + v * 0.02, 0.8, 1.3));
    const litter = w.leaves * (1 - snow) * (space.green > 0.12 || space.narrow > 0.35 ? 1 : 0.5) * (hard ? 1 : 0); loops.leaves.set(at(-37, litter), clamp(0.8 + v * 0.02, 0.8, 1.4));
    if (roll > SILENT) this.underWheels(v, dt, c, w.puddles * (1 - snow), space);

    // --- Sliding.
    const sliding = hard && !air ? smooth(c.slip, 0.16, 0.75) * smooth(v, 1.2, 6) : 0; this.skid = ease(this.skid, sliding, dt, sliding > this.skid ? 0.04 : 0.09); const k = this.skid, slick = Math.max(smooth(wet, 0.25, 0.7), snow), dry = k * (1 - slick), slide = k > 0.03 ? 20 * Math.log10(k) : SILENT;
    const sing = clamp(0.8 + 0.2 * c.slip + 0.012 * v - (c.handbrake ? 0.1 : 0), 0.72, 1.35);
    loops.skid.set(dry > 0.03 ? -22 + 20 * Math.log10(dry) : SILENT, sing, 3600); loops.skidIn.set(dry > 0.03 ? -30 + 20 * Math.log10(dry) : SILENT, sing, 1700); loops.skidWet.set(k * slick > 0.03 ? -26 + slide + 20 * Math.log10(slick) : SILENT, 0.9 + 0.01 * v, 2200 + 200 * v);
    this.scraping = Math.max(0, this.scraping - dt * 4.5); const rasp = air ? 0 : this.scraping * smooth(v, 0.4, 5); loops.scrape.set(rasp > 0.03 ? -24 + 20 * Math.log10(rasp) : SILENT, clamp(0.75 + v * 0.03, 0.75, 1.4), 1500 + 300 * v); loops.scrapeIn.set(rasp > 0.03 ? -27 + 20 * Math.log10(rasp) : SILENT, clamp(0.72 + v * 0.03, 0.7, 1.3), 900);

    // --- Air. Wind on the nose counts, wind from behind does not.
    const ax = c.vx - Math.sin(w.windDir) * w.wind * 0.6, az = c.vz + Math.cos(w.windDir) * w.wind * 0.6, rush = v < 2 ? 0 : Math.hypot(ax, az), blow = air ? clamp(10 * Math.log10(Math.max(1, rush)), 4, 13) : rush > 5 ? 52 * Math.log10(rush / 13.4) : SILENT;
    loops.wind.set(blow > SILENT ? -41 + blow : SILENT, 0.9 + rush * 0.006, 260 + 34 * rush); loops.windOut.set(blow > SILENT ? -44 + blow : SILENT, 0.95 + rush * 0.006, 300 + 42 * rush);

    // --- Stopping.
    const rub = !air && c.brake > 0.05 && v > 0.12 && v < 7 ? c.brake * (1 - v / 7) * smooth(v, 0.12, 0.7) : 0; loops.rub.set(rub > 0.02 ? -37 + 14 * Math.log10(rub) : SILENT, clamp(0.7 + v * 0.09, 0.7, 1.4)); loops.rubOut.set(rub > 0.02 ? -39 + 14 * Math.log10(rub) : SILENT, clamp(0.75 + v * 0.09, 0.7, 1.4));
    if (v > 5) prev.fast = 1; else if (!air && prev.fast && v < 0.9 && c.brake > 0.1) { prev.fast = 0; if (rig.random() < 0.16 && !snow) this.both('cab/brake-sing', -44, -42, { rate: 0.94 + 0.12 * rig.random() }); this.later.push({ at: sim.time + 0.25, go: () => this.both('bump/soft', -43, SILENT, { rate: 0.8 }) }); }
    this.slowFor = v < 0.3 ? this.slowFor + dt : 0;

    // --- Controls. Each happens once, when the sim changes its mind.
    if (c.handbrake !== prev.handbrake) { prev.handbrake = c.handbrake; this.both(c.handbrake ? 'cab/handbrake-on' : 'cab/handbrake-off', -31, SILENT, { pan: -0.15 }); }
    if (c.forHire !== prev.forHire) { prev.forHire = c.forHire; this.both(c.forHire ? 'cab/switch-on' : 'cab/switch-off', -30, SILENT, { pan: 0.2 }); }
    if (c.gear !== prev.gear) { prev.gear = c.gear; this.both('cab/button', -37, SILENT, { pan: 0.1 }); } if (c.headlights !== prev.lights) { prev.lights = c.headlights; this.both('cab/button', -39, SILENT, { pan: 0.35 }); }
    this.doors(c, v, sim.time);
    const flashing = c.indicator !== 0 || c.hazards, lit = flashing && blinkOn(time); if (lit !== prev.blink) { if (flashing || prev.blink) this.both(lit ? 'cab/tick' : 'cab/tock', -36, SILENT, { pan: 0.22, rate: c.hazards ? 1.03 : 1 }); prev.blink = lit; }
    // Keep the next swish resident even in a downpour with the small cache.
    if (w.rain || w.snow) for (const name of ['wiper/back-1', 'wiper/back-2', 'wiper/out-1', 'wiper/out-2']) rig.bank.get(name);
    const stroke = this.wipers.step(dt, w); if (stroke && !away && !brick && !air && !(quiet && v < 0.3)) this.wipe(stroke, w.wet, w.rain + w.snow, space.roof);
    const ordinary = c.horn && !kit?.brassHorn;
    if (ordinary !== prev.horn) { prev.horn = ordinary; if (ordinary) this.horn = [rig.hold('horn/cab', { level: -22, to: desk.in.cab, lowpass: 1900 }), rig.hold('horn/cab', { level: -20, to: desk.out.cab, lowpass: 7500, send: -5, sendTo: desk.echo.input })]; else for (const h of this.horn) h?.stop(0.06); }

    // --- Springs. The physics reports the big knocks; this adds the small ones it feels in each wheel.
    this.bumpWait -= dt; this.crashWait -= dt; let most = 0, wheel = 0; for (let i = 0; i < 4; i++) { const r = dt > 0 ? (c.susp[i] - this.susp[i]) / dt : 0; this.susp[i] = c.susp[i]; if (r > most) { most = r; wheel = i; } }
    if (!air && most > 0.42 && this.bumpWait <= 0 && v > 0.6 && !jumped) { this.bumpWait = 0.12; const l = clamp(-46 + 13 * most, -44, -27); this.both('bump/soft', l, l - 6, { rate: 0.92 + 0.16 * rig.random(), pan: wheel % 2 ? 0.35 : -0.35 }); }
    if (!air && (this.creakWait -= dt) <= 0) { this.creakWait = 1.5 + 5 * rig.random(); if (Math.abs(c.gLat) > 0.28 || (v < 2 && v > 0.3 && space.narrow < 2 && Math.abs(c.roll) > 0.012)) this.both('cab/creak', -46, SILENT, { rate: 0.85 + 0.3 * rig.random(), pan: rig.random() - 0.5 }); }
  }

  /** Splashes and joints come by the metre, not by the second. */
  private underWheels(v: number, dt: number, c: CabState, puddles: number, space: SpaceView): void {
    const { rig } = this, d = v * dt; this.puddleRun -= d * puddles * (0.55 + 0.9 * space.narrow); this.jointRun -= d;
    if (this.puddleRun <= 0) { this.puddleRun = 26 + 60 * rig.random(); if (puddles > 0.12 && v > 2.5 && c.surface !== Surface.Grass) { const l = clamp(-41 + 1.1 * v + 5 * puddles, -40, -22), pan = rig.random() < 0.75 ? -0.5 : 0.45; rig.shot('splash', { level: l, to: this.desk.out.cab, pan, rate: 0.85 + 0.35 * rig.random(), send: -12, sendTo: this.desk.echo.input }); rig.shot('splash', { level: l - 7, to: this.desk.in.cab, pan, lowpass: 900, rate: 0.9 }); } }
    if (this.jointRun <= 0) { this.jointRun = space.deck > 0.5 ? 24 : 45 + 120 * rig.random(); if (v > 3) this.both('bump/soft', -46 + 0.45 * v, -50 + 0.4 * v, { rate: 0.95 + 0.25 * rig.random(), pan: rig.random() < 0.5 ? -0.4 : 0.4 }); }
  }
  private bump(g: number, c: CabState): void {
    if (this.bumpWait > 0) return; this.bumpWait = 0.22; const v = Math.abs(c.speed), big = g > 0.95, l = clamp(-37 + 9 * g, -34, -19), name = big ? 'bump/hard' : 'bump/soft';
    this.both(name, l, l - 5, { rate: 0.92 + 0.14 * this.rig.random() }); if (v > 0.8) this.again(name, l - 2.5, 2.98 / v);
  }
  /** The back axle meets it a moment later. */
  private again(name: string, l: number, wait: number): void { if (wait > 1.2) return; const { rig, desk } = this, when = rig.now + wait; rig.shot(name, { level: l, to: desk.in.cab, when, rate: 0.9, lowpass: 5200 }); rig.shot(name, { level: l - 6, to: desk.out.cab, when, rate: 0.9 }); }
  private collide(e: SimEvents['collision'], c: CabState): void {
    const hit = e.impulse / 2350, dx = e.x - c.x, dz = e.z - c.z, side = clamp((dx * Math.cos(c.heading) + dz * Math.sin(c.heading)) / 1.2, -0.7, 0.7), { rig } = this;
    if (e.with === 'kerb') { this.bump(clamp(0.7 + hit * 0.5, 0.7, 1.8), c); return; }
    // Many small touches in a row are one long scrape.
    if (this.crashWait > 0 && hit < 1.6) { this.scraping = Math.min(1, this.scraping + 0.5); return; }
    this.crashWait = 0.16; if (hit < 0.12) { this.scraping = Math.min(1, this.scraping + 0.35); return; }
    const name = e.with === 'ped' ? 'crash/tap' : hit < 0.75 ? 'crash/tap' : hit < 3.2 ? 'crash/mid' : 'crash/hard', l = clamp(-31 + 6.5 * Math.log2(1 + hit * 1.6), -31, -17);
    this.both(name, l, l - 1, { pan: side, rate: 0.93 + 0.14 * rig.random(), lowpass: undefined }); if (hit > 1.2) this.both('bump/hard', l - 4, SILENT, { rate: 0.85 }); this.scraping = Math.min(1, this.scraping + 0.3 * Math.min(1, hit));
  }
  private doors(c: CabState, v: number, time: number): void {
    const { prev } = this, o = { pan: -0.35 };
    if (c.doorsOpen > 0.02 && prev.doors <= 0.02) this.both('door/open', -31, -34, o);
    if (c.doorsOpen <= 0.02 && prev.doors > 0.02) { this.both('door/shut', -24, -27, o); if (!c.forHire) this.later.push({ at: time + 1.4, go: () => this.both('cab/belt', -40, SILENT, { pan: -0.3 }) }); }
    prev.doors = c.doorsOpen;
    // The back doors lock themselves above walking pace with somebody aboard, and let go at a standstill.
    const lock = !c.forHire && (prev.locked ? this.slowFor < 0.5 : v > 2.4); if (lock !== prev.locked) { prev.locked = lock; this.both(lock ? 'door/lock' : 'door/unlock', -35, SILENT, o); }
  }
  private wipe(stroke: 'out' | 'back', wet: number, falling: number, roof: number): void {
    const { rig, desk } = this, seconds = 0.5 / Math.max(0.3, this.wipers.rate), level = -39 + 3 * falling, pan = stroke === 'out' ? -0.12 : 0.12; this.wipeCount++;
    rig.shot(`wiper/${stroke}`, { level, to: desk.in.cab, rate: clamp(0.66 / seconds, 0.75, 1.45), pan }); if (stroke === 'back' && falling < 0.3 && roof < 0.5 && wet < 0.75 && this.wipeCount % 7 === 0) rig.shot('wiper/squeak', { level: -50, to: desk.in.cab, rate: 0.9 + 0.2 * rig.random() });
  }
  dispose(): void { this.detach(); for (const h of this.horn) h?.stop(0.02); for (const l of Object.values(this.loops)) l.dispose(); for (const t of this.tones) { try { t.osc.stop(); } catch { /* Already. */ } } for (const n of this.nodes) n.disconnect(); }
}
