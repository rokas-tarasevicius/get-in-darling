import { readCabKit, type Boat, type SimEvents, type SimWorld } from '../contracts';
import { LoopVoice, SILENT, clamp, type Playing, type Rig } from './rig';
import type { Desk } from './mix';

/** Only the cabs lined up beside the shelter on the last night answer the tug. */
export function byTheFleet(sim: SimWorld): boolean {
  const { cab, streets } = sim;
  return !!streets?.active.some((p) => p.id === 'river' && p.kind === 'taxis' && Math.hypot(p.x - cab.x, p.z - cab.z) < 175);
}

/** The old tug on the dash, the river answering it, and the bascules. */
export class River {
  private horn: Playing | null = null;
  private tapped = false;
  private answered = false;
  /** Horns on their way over the water. */
  private calls: { due: number; e: SimEvents['boatHorn'] }[] = [];
  private readonly engines: LoopVoice[]; private readonly music: LoopVoice; private quietUntil = 0; private fog = 20;
  private angle = 0;
  private moving = false;
  private readonly drive: LoopVoice;
  private readonly off: (() => void)[] = [];
  private warm = false;

  constructor(private readonly rig: Rig, private readonly desk: Desk) {
    this.drive = new LoopVoice(rig, 'street/bridge-lift', desk.out.city, { tau: 0.14, filter: 'lowpass' });
    this.engines = [0, 1, 2].map(() => new LoopVoice(rig, 'river/boat', desk.out.city, { tau: 0.4, filter: 'lowpass', pan: true })); this.music = new LoopVoice(rig, 'club/house', desk.out.city, { tau: 0.6, filter: 'lowpass', pan: true });
  }
  attach(sim: SimWorld, ring: () => void): void {
    this.off.push(sim.on('bridgeBell', ring), sim.on('boatHorn', (e) => { if (this.calls.length < 40) { this.calls.push({ due: sim.time + Math.min(4, Math.hypot(e.x - sim.cab.x, e.z - sim.cab.z) / 343), e }); this.calls.sort((p, q) => p.due - q.due); } }));
    // Even a single tick between pictures must get the valve open.
    this.off.push(sim.on('cabAction', (e) => { if (e.action === 'brassHorn' && e.active) this.tapped = true; }));
  }
  detach(): void {
    for (const f of this.off.splice(0)) f();
    this.horn?.stop(); this.horn = null; this.calls = []; this.answered = this.tapped = this.warm = this.moving = false;
    this.angle = 0; this.drive.set(SILENT); for (const v of [...this.engines, this.music]) v.set(SILENT);
  }
  dispose(): void { this.detach(); this.drive.dispose(); for (const v of [...this.engines, this.music]) v.dispose(); }

  update(dt: number, sim: SimWorld, fleet: boolean): void {
    const { rig, desk } = this, now = rig.now, pressed = this.tapped || readCabKit(sim.cab)?.brassHorn;
    if (!fleet) this.warm = false;
    if (fleet) { rig.bank.get('horn/tug'); rig.bank.get('river/horn'); }
    if (fleet && !this.warm) { this.warm = true; void rig.bank.load('bell/great', 'street/bottles'); }
    if (pressed && !this.horn) {
      this.horn = rig.hold('horn/tug', { to: desk.out.cab, level: -17 + 8 * desk.earsInside, lowpass: 7800, send: -9, sendTo: desk.echo.input });
      if (this.horn && fleet && !this.answered) {
        this.answered = true;
      }
    }
    if (this.horn) {
      this.tapped = false;
      if (!pressed && now - this.horn.startedAt > 0.8) { this.horn.stop(0.23); this.horn = null; }
    }
    this.hulls(dt, sim, fleet);
    // The taxis have their own positioned horn events. The boats send theirs from where they are.
    while (this.calls.length && this.calls[0].due <= sim.time) this.sound(this.calls.shift()!.e, sim, fleet);

    const lift = sim.streets?.lift;
    const velocity = lift?.running ? (lift.angle - this.angle) / dt : 0;
    this.angle = lift?.angle ?? 0;
    const moving = Math.abs(velocity) > 0.0001;
    const distance = lift ? Math.hypot(lift.site.x - sim.cab.x, lift.site.z - sim.cab.z) : Infinity;
    const loss = clamp((distance - 45) / 7, 0, 60);
    if (distance < 175) {
      rig.bank.get('street/bridge-lock'); rig.bank.get('street/bridge-lift'); rig.bank.get('street/bridge-bell');
    }
    if (moving !== this.moving) {
      rig.shot('street/bridge-lock', { level: -26 - loss, rate: moving ? 1 : 0.76, to: desk.out.city, send: -9, sendTo: desk.echo.input });
      this.moving = moving;
    }
    const load = clamp(Math.abs(velocity) * 13);
    this.drive.set(moving ? -32 - loss + load * 7 : SILENT, 0.64 + 0.4 * load, 2400 + 3200 * load);
  }

  /** Which way something on the water is, -1 to 1, and how far. */
  private bearing(x: number, z: number, sim: SimWorld): { d: number; pan: number } { const dx = x - sim.cab.x, dz = z - sim.cab.z; return { d: Math.hypot(dx, dz), pan: 0.75 * Math.sin(Math.atan2(dx, -dz) - sim.cab.heading) }; }
  /** Engines of the nearest three boats, and the bass of a party going by. */
  private hulls(dt: number, sim: SimWorld, fleet: boolean): void {
    const near = (sim.river?.boats ?? []).filter((b) => b.kind !== 'eight' && b.kind !== 'sailing' && !b.kind.startsWith('barge') && b.kind !== 'lighter' && b.kind !== 'firework').map((b) => ({ b, ...this.bearing(b.x, b.z, sim) })).filter((o) => o.d < 330).sort((p, q) => p.d - q.d), party = near.find((o) => o.b.party);
    this.engines.forEach((v, i) => { const o = near[i]; if (!o || fleet) { v.set(SILENT); return; } const { b, d, pan } = o, [loud, pitch] = VOICE[b.kind] ?? [0, 1], work = clamp(b.speed / 6); v.set(-31 + loud + 5 * work - (b.berthed ? 3 : 0) - 15 * Math.log10(Math.max(18, d) / 18), pitch * (0.8 + 0.3 * work), 2600 - 5 * d, pan); });
    this.music.set(party && !fleet ? -27 - 16 * Math.log10(Math.max(20, party.d) / 20) : SILENT, 1, 420, party?.pan ?? 0);
    // In fog everything under way sounds her horn every minute or so.
    if (sim.weather.fog > 0.45 && !fleet && (this.fog -= dt) < 0) { const o = near.find((q) => q.b.speed > 1); this.fog = 35 + 40 * this.rig.random(); if (o) this.sound({ boat: o.b.id, kind: o.b.kind, x: o.b.x, z: o.b.z, why: 'leaving' }, sim, false, true); }
  }
  private sound(e: SimEvents['boatHorn'], sim: SimWorld, fleet: boolean, fog = false): void {
    const { rig, desk } = this, { d, pan } = this.bearing(e.x, e.z, sim), own = (((e.boat * 0.618) % 1) + 1) % 1, away = 14 * Math.log10(Math.max(40, d) / 40), small = e.kind === 'rib' || e.kind === 'police' || e.kind === 'lifeboat', rate = (small ? 1.25 : e.kind === 'tug' ? 0.95 : 0.8) + 0.3 * own; if (d > 900 || (e.why === 'leaving' && !fog && (d > 420 || sim.time < this.quietUntil))) return;
    if (e.why === 'leaving') this.quietUntil = sim.time + 14; const old = e.why === 'answer' && e.boat === 0, level = old ? -17 - 0.6 * away : e.why === 'answer' ? -20 - 0.7 * away : e.why === 'midnight' ? -23 - away : -25 - away, o = { level, pan, rate: old ? 1.06 : rate, length: old ? 6.5 : e.why === 'leaving' ? 2.2 : 1.8 + 1.9 * own, to: fleet || e.why === 'answer' ? desk.story : desk.out.city, lowpass: Math.max(1100, 4400 - 6 * d), send: -10, sendTo: desk.echo.input };
    if (old || own > 0.62 || !rig.hold('horn/tug', o)) rig.shot('river/horn', o);
  }
}
/** How loud each engine is against the others, and how fast it turns. */
const VOICE: Partial<Record<Boat['kind'], readonly [number, number]>> = { clipper: [2, 1.15], cruiser: [-1, 0.95], launch: [-2, 1.05], rib: [3, 1.7], lifeboat: [4, 1.6], police: [1, 1.45], fireboat: [1, 1.3], tug: [4, 0.72] };
