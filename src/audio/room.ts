import type { SimWorld } from '../contracts';
import type { Chance } from './chance';
import type { Desk } from './mix';
import { LoopVoice, SILENT, clamp, ease, type Rig } from './rig';

/** Where you are when you are not in the cab: the cabmen's shelter by the river, or Vincent's railway arch. */
export type RoomName = 'hut' | 'arch';

/** Indoors. The street goes on outside, through a wooden wall or a roller door; in here there is tea, or a compressor. */
export class RoomSound {
  private readonly talk: LoopVoice; private readonly roof: LoopVoice; private readonly hum: LoopVoice; private readonly fan: LoopVoice; private tick = 0; /** How far in we are, 0 to 1. */ inside = 0; private was: RoomName | null = null;
  constructor(private readonly rig: Rig, private readonly desk: Desk, private readonly chance: Chance) {
    const L = (name: string, o: ConstructorParameters<typeof LoopVoice>[3]): LoopVoice => new LoopVoice(rig, name, desk.in.weather, { tau: 0.5, ...o });
    this.talk = L('crowd/few', { filter: 'lowpass', pan: true }); this.roof = L('rain/roof-mid', { filter: 'lowpass' }); this.hum = L('street/generator', { filter: 'lowpass' }); this.fan = L('station/tube', { filter: 'lowpass' });
  }
  update(dt: number, sim: SimWorld, room: RoomName | null): void {
    this.inside = ease(this.inside, room ? 1 : 0, dt, 0.25); if (room) this.was = room; const { chance: q, rig, desk } = this, k = this.inside, hut = this.was === 'hut', rain = clamp(sim.weather.rain * 1.4);
    if (k < 0.03) { for (const l of [this.talk, this.roof, this.hum, this.fan]) l.set(SILENT); return; }
    const fade = 20 * Math.log10(k); this.roof.set(rain > 0.05 ? -33 + 6 * rain + fade : SILENT, hut ? 1.12 : 0.82, hut ? 2200 : 1100);
    this.talk.set(hut ? -40 + fade : SILENT, 1, 2600, 0.25); this.fan.set(-41 + fade, hut ? 1.3 : 1, 700); this.hum.set(hut ? SILENT : -45 + fade, 0.8, 420); if (!room) return;
    const say = (name: string, level: number, pan: number, rate = 1, top = 9000): void => void rig.shot(name, { level: level + q.between(-2, 2), to: desk.in.weather, pan, rate: rate * q.between(0.96, 1.05), lowpass: top });
    if (hut) { // Reet's side is on the right. The clock is on the left, and slow.
      if ((this.tick += dt) > 1) { this.tick -= 1; say('cab/tock', -47, -0.5, 0.72, 3200); } if (q.due('hut-cup', dt, 6)) say('street/cutlery', -37, 0.45, 0.9, 6500); if (q.due('hut-tea', dt, 38)) say('story/tea', -35, 0.5, 1, 7000); if (q.due('hut-kettle', dt, 70)) say('story/kettle', -36, 0.55, 0.95, 6000); if (q.due('hut-laugh', dt, 45)) say('crowd/laugh', -39, -0.2, 0.92, 3500); if (q.due('hut-page', dt, 26)) say('story/page', -40, -0.35);
    } else {
      if (q.due('arch-train', dt, 42)) say('station/train', -30, 0, 0.92, 1500); if (q.due('arch-drip', dt, 3.4)) say('rain/drip', -43, q.between(-0.7, 0.7), 0.8); if (q.due('arch-steel', dt, 9)) say('street/poles', -42, q.between(-0.6, 0.6), 1.7, 7000); if (q.due('arch-ratchet', dt, 14)) say('cab/handbrake-on', -38, 0.4, 1.25); if (q.due('arch-air', dt, 24)) say('traffic/air', -40, -0.4, 1.3);
    }
  }
  dispose(): void { for (const l of [this.talk, this.roof, this.hum, this.fan]) l.dispose(); }
}
