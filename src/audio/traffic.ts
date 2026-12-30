import { byTheFleet } from './river';
import { wrapAngle, type SimEvents, type SimWorld, type Vehicle, type VehicleKind } from '../contracts';
import type { Desk } from './mix';
import { Glide, LoopVoice, SILENT, clamp, ease, gainOf, smooth, type Rig } from './rig';
import type { Space } from './space';

export interface Ears { x: number; y: number; z: number; heading: number; vx: number; vz: number; /** 0 outside to 1 inside the cab. */ inside: number }
const SOUND = 343;

/** Loudness in LUFS five metres away: tyres at 30 mph, engine pulling, engine idling. */
interface Voicing { tyres: number; drive: string; pull: number; idle: string; still: number; gears: readonly number[]; low: number; high: number; ref: number; air: boolean; horn: string }
const PETROL: Voicing = { tyres: -24, drive: 'traffic/petrol', pull: -30, idle: 'traffic/petrol-idle', still: -42, gears: [5.5, 10, 15.5, 22, 40], low: 1050, high: 2500, ref: 1800, air: false, horn: 'horn/car-1' };
const DIESEL: Voicing = { ...PETROL, drive: 'traffic/diesel', pull: -26, idle: 'traffic/diesel-idle', still: -36, low: 1100, high: 2350, ref: 1900 };
const ELECTRIC: Voicing = { ...PETROL, drive: 'traffic/electric', pull: -36, idle: '', still: SILENT, gears: [], horn: 'horn/car-3' };
const BIG: Voicing = { ...DIESEL, tyres: -20, drive: 'traffic/lorry', pull: -20, idle: 'traffic/bus-idle', still: -29, gears: [3.6, 6.5, 10, 14.5, 26], low: 800, high: 1650, ref: 1250, air: true, horn: 'horn/lorry' };
const VOICES: Record<string, Voicing> = {
  petrol: PETROL, diesel: DIESEL, electric: ELECTRIC, van: { ...DIESEL, tyres: -23, horn: 'horn/van' }, lorry: BIG, bus: { ...BIG, tyres: -21, drive: 'traffic/bus', pull: -20, still: -30, low: 750, high: 1650, ref: 1300, horn: 'horn/bus' },
  'electric-bus': { ...ELECTRIC, tyres: -21, pull: -29, air: true, horn: 'horn/bus' }, 'old-cab': { ...DIESEL, idle: 'traffic/old-cab', still: -31, pull: -25, horn: 'horn/car-3' },
  moped: { ...PETROL, tyres: -36, drive: 'traffic/moped', pull: -21, idle: 'traffic/moped-idle', still: -35, gears: [], low: 4700, high: 7300, ref: 6600, horn: 'horn/moped' }, 'electric-moped': { ...ELECTRIC, tyres: -34, pull: -34, horn: 'horn/moped' },
  cycle: { ...ELECTRIC, drive: 'traffic/pedal', pull: -40, tyres: SILENT }, ebike: { ...ELECTRIC, drive: 'traffic/ebike', pull: -37, tyres: SILENT },
};
/** Which engine is under it: by kind, and by the number it was born with, so the same car always sounds the same. */
export function voicing(v: Pick<Vehicle, 'id' | 'kind' | 'variant'>): string {
  const n = (Math.imul(v.id + 13, 2654435761) >>> 16) % 100;
  switch (v.kind) {
    case 'car': return n < 52 ? 'petrol' : n < 68 ? 'diesel' : 'electric';
    case 'suv': case 'police': return n < 40 ? 'petrol' : n < 68 ? 'diesel' : 'electric';
    case 'van': case 'luton': case 'ambulance': return n < 82 || v.kind !== 'van' ? 'van' : 'electric';
    case 'cab': return n < 42 ? 'old-cab' : 'electric';
    case 'bus': return n < 60 ? 'bus' : 'electric-bus';
    case 'lorry': case 'fire': case 'bin-lorry': return 'lorry';
    case 'moped': return n < 72 ? 'moped' : 'electric-moped';
    default: return v.kind;
  }
}
const loudest = (v: Vehicle, k: Voicing): number => Math.max(k.tyres + 33 * Math.log10(Math.max(0.3, v.speed) / 13.4), v.speed > 0.6 ? k.pull - 3 : k.still, v.siren ? -17 : -99);

/** One vehicle being heard. */
class Heard {
  vehicle: Vehicle | null = null; kind = ''; private readonly put: GainNode; private readonly filter: BiquadFilterNode; private readonly panner: StereoPannerNode; private readonly send: GainNode; private readonly gain: Glide; private readonly cut: Glide; private readonly pan: Glide; private readonly echo: Glide;
  private readonly loops: LoopVoice[]; private readonly tyres: LoopVoice; private readonly wet: LoopVoice; private readonly drive: LoopVoice; private readonly idle: LoopVoice; private readonly extra: LoopVoice; private gear = 0; private rev = 1; private was = 0; private pull = 0; private shut = 0; private stopped = 0; private asleep = false; private hissed = true; private sang = true; private doors = 0; private mode = 0; private modeFor = 0; /** Seconds of siren in our ears, and whose. */ private wailing = 0; private wailer = -1; private coast = 0; /** Seconds it has been heard. */ born = 0; /** When it has faded and may be given to somebody else. */ private free = 0; blocked = 0; private raw = 0; private lookIn = 0;
  constructor(private readonly rig: Rig, private readonly desk: Desk) {
    const { ctx } = rig; this.put = ctx.createGain(); this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.Q.value = 0.4; this.panner = ctx.createStereoPanner(); const g = ctx.createGain(); this.send = ctx.createGain(); g.gain.value = 0; this.send.gain.value = 0;
    this.put.connect(this.filter); this.filter.connect(g); g.connect(this.panner); this.panner.connect(desk.out.city); this.panner.connect(this.send); this.send.connect(desk.echo.input); this.gain = new Glide(g.gain, 0.05); this.cut = new Glide(this.filter.frequency, 0.07); this.pan = new Glide(this.panner.pan, 0.05, 0.02); this.echo = new Glide(this.send.gain, 0.1);
    this.tyres = new LoopVoice(rig, 'traffic/tyres', this.put); this.wet = new LoopVoice(rig, 'traffic/tyres-wet', this.put); this.drive = new LoopVoice(rig, 'traffic/petrol', this.put, { filter: 'lowpass' }); this.idle = new LoopVoice(rig, 'traffic/petrol-idle', this.put, { filter: 'lowpass' }); this.extra = new LoopVoice(rig, 'siren/wail', this.put);
    this.loops = [this.tyres, this.wet, this.drive, this.idle, this.extra];
  }
  take(v: Vehicle | null): void { this.vehicle = v; if (!v) return; this.kind = voicing(v); this.was = v.speed; this.pull = 0; this.stopped = v.speed < 0.3 ? 9 : 0; this.hissed = true; this.sang = true; this.doors = 0; this.gear = 0; this.born = 0; this.lookIn = 0; this.mode = v.id % 3; this.modeFor = 4; this.shut = 0; }
  get spare(): boolean { return !this.vehicle && this.rig.now >= this.free; }
  /** Fades out before it is given to something else. */
  quiet(): void { this.gain.to(0, this.rig.now, 0.03); if (this.vehicle) this.free = this.rig.now + 0.15; this.vehicle = null; for (const l of this.loops) l.set(SILENT); }

  update(dt: number, sim: SimWorld, ears: Ears, space: Space, soft: number): void {
    const v = this.vehicle;
    // Keep advancing a fade until the loop releases its pin, even on a road that stays empty.
    if (!v) { for (const loop of this.loops) if (loop.on) loop.set(SILENT); return; }
    const k = VOICES[this.kind], { rig } = this, now = rig.now, s = Math.abs(v.speed); this.born += dt;
    // Nearest point of it, not its middle: a bus is eleven metres of noise.
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), rx = ears.x - v.x, rz = ears.z - v.z, t = clamp(rx * fx + rz * fz, -v.length * 0.42, v.length * 0.42), px = v.x + fx * t, pz = v.z + fz * t, dx = px - ears.x, dz = pz - ears.z, flat = Math.hypot(dx, dz), d = Math.max(2.2, Math.hypot(flat, v.y + 0.6 - ears.y) - v.width * 0.4);
    if ((this.lookIn -= dt) <= 0) { this.lookIn = 0.22; this.raw = flat > 9 ? space.blocked(ears.x, ears.z, v.x, v.z, v.y) : 0; } this.blocked = ease(this.blocked, this.raw, dt, 0.12); if (this.born < dt * 1.5) this.blocked = this.raw;
    // Doppler: how fast it and we close on each other along the line between us.
    const ux = dx / (flat || 1), uz = dz / (flat || 1), fromUs = ears.vx * ux + ears.vz * uz, fromIt = (fx * ux + fz * uz) * v.speed, bend = clamp((SOUND + clamp(fromUs, -60, 60)) / (SOUND + clamp(fromIt, -60, 60)), 0.7, 1.4);
    const a = dt > 0 ? (v.speed - this.was) / dt : 0; this.was = v.speed; this.pull = ease(this.pull, clamp(a / 1.6, -1, 1), dt, 0.25); const pull = Math.max(0, this.pull);
    const rel = wrapAngle(Math.atan2(dx, -dz) - ears.heading), behind = 0.5 - 0.5 * Math.cos(rel), level = 20 * Math.log10(5 / d) - 10 * this.blocked - 1.5 * behind * smooth(flat, 2, 8);
    this.gain.to(gainOf(Math.max(-71, level)), now); this.cut.to((17000 / (1 + d / 55)) * (1 - 0.86 * this.blocked) * (1 - 0.18 * behind) * (1 - 0.55 * soft), now); this.pan.to(Math.sin(rel) * smooth(flat, 0.8, 5) * 0.92, now); this.echo.to(gainOf(-13 + 5 * this.blocked + Math.min(6, d / 14)), now);

    const wetness = smooth(sim.weather.wet, 0.2, 0.9) * (1 - smooth(sim.weather.snowCover, 0.15, 0.6)), roll = s < 0.25 || k.tyres <= SILENT ? SILENT : k.tyres + 33 * Math.log10(Math.max(0.3, s) / 13.4); this.tyres.set(roll > SILENT ? roll - 2 * wetness - 7 * soft : SILENT, bend * (0.94 + s * 0.005)); this.wet.set(wetness > 0.08 && roll > SILENT ? roll + 0.5 + 20 * Math.log10(wetness) : SILENT, bend * (0.9 + s * 0.008));
    this.engine(dt, k, v, s, pull, bend); this.happenings(dt, k, v, s, sim); this.sides(dt, k, v, s, bend);
  }
  private engine(dt: number, k: Voicing, v: Vehicle, s: number, pull: number, bend: number): void {
    const moving = smooth(s, 0.25, 2.2); let rate = 1, drive = k.pull + 4.5 * pull - 5 * (1 - Math.max(pull, 0.35)); this.drive.name = k.drive;
    if (v.kind === 'cycle') { // Pedalling, then not.
      if ((this.coast -= dt) < -3 - (v.id % 5)) this.coast = 2 + (v.id % 4); const free = this.coast > 0 || v.braking || this.pull < -0.05; this.drive.name = free ? 'traffic/freewheel' : 'traffic/pedal';
      // The pawls still tick at wheel speed. Take the hard edge off each tooth as it passes the cab.
      this.drive.set(s > 1.2 ? (free ? -37 : -43) : SILENT, bend * clamp(s / 5, 0.35, 2), 5400); this.idle.set(SILENT); return;
    }
    if (k.gears.length) { // Up through the gears; it hangs on longer when it is pulling hard.
      while (this.gear < k.gears.length - 1 && s > k.gears[this.gear] * (0.92 + 0.2 * pull)) this.gear++; while (this.gear > 0 && s < k.gears[this.gear - 1] * 0.72) this.gear--;
      const rpm = k.low + (k.high - k.low) * clamp(s / k.gears[this.gear], 0.12, 1.15) + 260 * pull * (k.ref / 1800); this.rev = ease(this.rev, rpm / k.ref, dt, 0.13); rate = this.rev;
    } else if (k.idle) { this.rev = ease(this.rev, (pull > 0.12 ? k.high * (0.9 + 0.1 * pull) : k.low + 85 * s) / k.ref, dt, 0.22); rate = this.rev; } // A belt drive: flat out, or not.
    else { rate = clamp(s / 10, 0.18, 2.6); drive = k.pull + 5 * pull + 10 * Math.log10(clamp(s / 9, 0.15, 2.2)); }
    // A bonnet dulls the sharp firing pulses. Let the tyre hiss arrive separately.
    this.drive.set(moving > 0.02 ? drive + 20 * Math.log10(Math.max(0.03, moving)) : SILENT, rate * bend, 6200); if (k.idle) this.idle.name = k.idle;
    // Most cars made since 2015 switch themselves off at the lights. Vans, buses and the old cabs sit and shake.
    const saves = (this.kind === 'petrol' || this.kind === 'diesel') && v.kind !== 'van' && (v.id * 7) % 10 < 7, sleep = saves && this.stopped > 1.1 && !v.siren; if (this.asleep && !sleep && s < 1) this.rig.shot('traffic/starter', { level: k.still + 5, to: this.put, rate: 0.95 + 0.012 * (v.id % 9) }); this.asleep = sleep;
    this.idle.set(k.idle && !sleep && moving < 0.97 ? k.still + 20 * Math.log10(1.001 - moving) : SILENT, bend * (1 + 0.06 * pull), 6200);
  }
  /** Air, brakes and doors. */
  private happenings(dt: number, k: Voicing, v: Vehicle, s: number, sim: SimWorld): void {
    const { rig } = this, say = (name: string, level: number, wait = 0, rate = 1): void => void rig.shot(name, { level, to: this.put, when: rig.now + wait, rate }); if (s > 2.5) { this.hissed = false; if (s > 4.5) this.sang = false; } this.stopped = s < 0.25 ? this.stopped + dt : 0; if (!k.air) return;
    if (!this.sang && s < 3.4 && s > 0.8 && v.braking) { this.sang = true; if (rig.random() < 0.42) say('traffic/squeal', -30, 0, 0.9 + 0.2 * rig.random()); }
    if (!this.hissed && this.stopped > 0.15) { this.hissed = true; say('traffic/air', -25, 0.15 + 0.5 * rig.random(), 0.9 + 0.2 * rig.random()); this.doors = v.kind === 'bus' && this.atStop(v, sim) ? 1 : 0; }
    if (this.doors === 1 && this.stopped > 1.1) { this.doors = 2; say('traffic/doors', -27); } if (this.doors === 2 && s > 0.4) { this.doors = 0; say('traffic/air', -30, 0, 1.2); }
  }
  private atStop(v: Vehicle, sim: SimWorld): boolean { const b = sim.map.busStops; return !b || b.some((q) => Math.abs(q.x - v.x) < 16 && Math.abs(q.z - v.z) < 16); }
  /** Sirens change their tune at junctions; bin lorries eat; some hire bikes clack. */
  private sides(dt: number, k: Voicing, v: Vehicle, s: number, bend: number): void {
    if (v.siren) {
      // After a quarter of a minute of it nobody hears a siren as loud as it is, and an ambulance stuck in the same queue would be all there is.
      if (this.wailer !== v.id) { this.wailer = v.id; this.wailing = 0; } this.wailing += dt;
      if ((this.modeFor -= dt) <= 0) { this.modeFor = 3.5 + 6 * this.rig.random(); this.mode++; if (v.kind === 'fire' && this.rig.random() < 0.5) this.rig.shot('siren/bull', { level: -17, to: this.put }); } this.extra.name = v.kind === 'fire' ? (this.mode % 2 ? 'siren/two-tone' : 'siren/wail') : v.kind === 'ambulance' ? ['siren/wail', 'siren/two-tone', 'siren/yelp'][this.mode % 3] : this.mode % 2 ? 'siren/yelp' : 'siren/wail'; this.extra.set(-17 - 10 * smooth(this.wailing, 9, 28), bend * (v.kind === 'police' ? 1.04 : 1)); return;
    }
    if (v.kind === 'bin-lorry' && s < 0.4 && this.stopped > 1.5) { this.extra.name = 'traffic/crusher'; this.extra.set(-27, bend); return; }
    if (v.kind === 'ebike' && v.id % 5 === 0 && s > 1.5) { this.extra.name = 'traffic/clacker'; this.extra.set(-29, bend * clamp(s / 5, 0.5, 1.8)); return; }
    this.extra.set(SILENT);
  }
  dispose(): void { for (const l of this.loops) l.dispose(); for (const n of [this.put, this.filter, this.panner, this.send]) n.disconnect(); }
}

/** How long what stands between us and somebody is remembered, and how many are looked at in one go, seconds. */
const REMEMBERED = 1.5, LOOKS = 4;

/** Everybody else on the road. Only the loudest few are played; which ones is worked out several times a second. */
export class TrafficSound {
  private readonly voices: Heard[] = []; private wait = 0; private readonly off: (() => void)[] = []; private sim: SimWorld | null = null; private ears: Ears | null = null; private belled = 0;
  /** Sound energy of everyone too far or too many to play one by one, in dB: the city turns it into a murmur. */ rest = -60;
  constructor(private readonly rig: Rig, private readonly desk: Desk, private readonly space: () => Space | null, private readonly count: number) { /* Two more than are ever heard at once, for those still fading. */ for (let i = 0; i < count + 2; i++) this.voices.push(new Heard(rig, desk)); }
  /** Who is behind a building, and when that was seen. */ private readonly hidden = new Map<number, { by: number; at: number }>();
  private replies: { at: number; horn: SimEvents['horn'] }[] = [];
  attach(sim: SimWorld): void {
    this.detach(); this.sim = sim;
    this.off.push(sim.on('horn', (e) => {
      // The forty cabs really do toot, in distance order. Let the boat answer first.
      if (e.why === 'thanks' && sim.streets?.blast && byTheFleet(sim) && sim.vehicles.some((v) => v.id === e.vehicle && v.kind === 'cab')) {
        this.replies.push({ at: sim.time + 3, horn: e });
      } else this.hoot(e);
    }), sim.on('nearMiss', (e) => this.miss(e)));
  }
  detach(): void { for (const f of this.off.splice(0)) f(); for (const v of this.voices) v.quiet(); this.hidden.clear(); this.replies.length = 0; this.sim = null; }

  update(dt: number, sim: SimWorld, ears: Ears, soft: number): void {
    const space = this.space(); this.ears = ears; if (!space) return;
    while (this.replies.length && sim.time >= this.replies[0].at) this.hoot(this.replies.shift()!.horn, true);
    if ((this.wait -= dt) <= 0) { this.wait = 0.15; this.choose(sim.vehicles, ears); } this.belled = Math.max(0, this.belled - dt);
    for (const v of this.voices) v.update(dt, sim, ears, space, soft);
  }
  private choose(all: readonly Vehicle[], ears: Ears): void {
    const rank: { v: Vehicle; l: number; known: boolean }[] = [], now = this.rig.now, space = this.space(), order = (): void => void rank.sort((a, b) => b.l - a.l); let rest = 1e-6;
    for (const [id, h] of this.hidden) if (now - h.at > REMEMBERED) this.hidden.delete(id);
    for (const v of all) { const d = Math.hypot(v.x - ears.x, v.z - ears.z); if (d > 420 || (d > 170 && !v.siren)) continue; const held = this.voices.find((h) => h.vehicle?.id === v.id), by = held?.blocked ?? this.hidden.get(v.id)?.by; rank.push({ v, known: by !== undefined, l: loudest(v, VOICES[voicing(v)]) - 20 * Math.log10(Math.max(2.5, d) / 5) - 9 * (by ?? 0) + (held ? (held.born < 1.5 ? 6 : 3) : 0) }); if (held) this.hidden.set(v.id, { by: held.blocked, at: now }); }
    // Whoever is new is looked at before they are heard. Taken on trust, a car behind a house would push out another behind the same house, and be pushed out by it, six times a second.
    order(); let looks = 0; for (const r of rank.slice(0, this.count + LOOKS)) if (!r.known && looks < LOOKS && space) { looks++; const by = Math.hypot(r.v.x - ears.x, r.v.z - ears.z) > 9 ? space.blocked(ears.x, ears.z, r.v.x, r.v.z, r.v.y) : 0; this.hidden.set(r.v.id, { by, at: now }); r.l -= 9 * by; } order();
    const want = rank.filter((r) => r.l > -58).slice(0, this.count); for (const r of rank.slice(want.length)) rest += 10 ** (r.l / 10); this.rest = 10 * Math.log10(rest);
    for (const h of this.voices) if (h.vehicle && !want.some((r) => r.v.id === h.vehicle!.id)) h.quiet();
    for (const h of this.voices) if (h.vehicle) h.vehicle = want.find((r) => r.v.id === h.vehicle!.id)!.v;
    for (const r of want) if (!this.voices.some((h) => h.vehicle?.id === r.v.id)) this.voices.find((h) => h.spare)?.take(r.v);
  }
  /** Where something is for the ears: pan, level and top end. */
  place(x: number, z: number, ears: Ears): { level: number; pan: number; lowpass: number; d: number; rate: number } {
    const dx = x - ears.x, dz = z - ears.z, d = Math.hypot(dx, dz), rel = wrapAngle(Math.atan2(dx, -dz) - ears.heading), shut = d > 9 ? this.space()?.blocked(ears.x, ears.z, x, z, ears.y) ?? 0 : 0;
    return { level: 20 * Math.log10(5 / Math.max(2.5, d)) - 10 * shut, pan: Math.sin(rel) * smooth(d, 0.8, 5) * 0.92, lowpass: (17000 / (1 + d / 55)) * (1 - 0.8 * shut), d, rate: 1 };
  }
  private hoot(e: SimEvents['horn'], reply = false): void {
    const { rig, desk, ears, sim } = this; if (!ears || !sim) return; const v = sim.vehicles.find((q) => q.id === e.vehicle), kind: VehicleKind = v?.kind ?? 'car', p = this.place(e.x, e.z, ears); if (p.d > 260) return;
    if (reply) {
      rig.hold('horn/cab', { to: desk.story, length: e.seconds, rate: 0.94 + 0.012 * (e.vehicle % 11),
        level: -24 + clamp(p.level * 0.44, -12, 1), pan: p.pan, lowpass: Math.min(5500, p.lowpass), send: -9, sendTo: desk.echo.input });
      return;
    }
    if (kind === 'cycle' || kind === 'ebike') { if (this.belled <= 0) { this.belled = 2; for (let i = 0; i < (e.why === 'anger' ? 3 : 1); i++) rig.shot('traffic/bell', { level: -26 + p.level, to: desk.out.city, pan: p.pan, lowpass: p.lowpass, send: -8, sendTo: desk.echo.input, when: rig.now + 0.34 * i }); } return; }
    const sort = v ? VOICES[voicing(v)].horn : 'horn/car-1', n = (e.vehicle * 7) % 3, name = sort === 'horn/car-1' ? `horn/car-${n + 1}` : sort, o = { level: -20 + p.level, to: desk.out.city, pan: p.pan, lowpass: Math.min(p.lowpass, 7000), send: -4, sendTo: desk.echo.input, rate: 0.95 + 0.012 * (e.vehicle % 9) };
    if (e.why === 'thanks') { rig.hold(name, { ...o, level: o.level - 4, length: 0.09 }); rig.hold(name, { ...o, level: o.level - 4, when: rig.now + 0.2, length: 0.11 }); } else rig.hold(name, { ...o, level: o.level + (e.why === 'anger' ? 1 : e.why === 'warning' ? -2 : 0), length: clamp(e.seconds, 0.08, 4) });
  }
  private miss(e: SimEvents['nearMiss']): void { if (e.speed < 5) return; const l = clamp(-40 + 0.5 * e.speed - 3 * e.distance, -42, -26); this.rig.shot('traffic/whoosh', { level: l, to: this.desk.out.city, rate: 0.85 + 0.03 * Math.min(20, e.speed), pan: this.rig.random() < 0.5 ? -0.5 : 0.5 }); }
  dispose(): void { this.detach(); for (const v of this.voices) v.dispose(); }
}
