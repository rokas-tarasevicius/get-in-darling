import { wrapAngle, type Clock, type SimWorld } from '../contracts';
import type { Desk } from './mix';
import { byTheFleet } from './river';
import { LoopVoice, SILENT, clamp, smooth, type Rig } from './rig';
import { hourOf } from './rhythm';
import type { Ears } from './traffic';

export interface Tower { id: string; x: number; z: number; /** Metres above the street. */ up: number; kind: 'great' | 'tom' | 'ring' | 'clock'; /** Pitch of the peal against the recording, or of the clock bell. */ rate: number; /** Practice night, 0 Sunday to 6 Saturday, or -1. */ practice: number }
/** Real towers with bells you can hear from the road, where they stand. */
export const TOWERS: readonly Tower[] = [
  { id: 'big-ben', x: 268, z: 356, up: 55, kind: 'great', rate: 1, practice: -1 }, { id: 'st-pauls', x: 2054, z: -1149, up: 50, kind: 'tom', rate: 1, practice: 2 },
  { id: 'westminster-abbey', x: 87, z: 513, up: 50, kind: 'ring', rate: 0.86, practice: -1 }, { id: 'st-martin-in-the-fields', x: 100, z: -545, up: 35, kind: 'ring', rate: 0.9, practice: 3 }, { id: 'st-mary-le-bow', x: 2390, z: -1144, up: 45, kind: 'ring', rate: 0.84, practice: 4 },
  { id: 'st-clement-danes', x: 975, z: -1040, up: 30, kind: 'clock', rate: 0.98, practice: -1 }, { id: 'southwark-cathedral', x: 2678, z: -305, up: 35, kind: 'ring', rate: 0.88, practice: 1 }, { id: 'st-giles-cripplegate', x: 2345, z: -1691, up: 28, kind: 'ring', rate: 1, practice: 5 },
  { id: 'st-james-piccadilly', x: -604, z: -485, up: 28, kind: 'clock', rate: 1.12, practice: -1 }, { id: 'st-sepulchre', x: 1765, z: -1460, up: 35, kind: 'ring', rate: 0.94, practice: 2 }, { id: 'st-michael-cornhill', x: 2948, z: -1079, up: 38, kind: 'ring', rate: 0.87, practice: 1 },
  { id: 'st-magnus', x: 2903, z: -655, up: 36, kind: 'ring', rate: 0.96, practice: 4 }, { id: 'st-marylebone', x: -1700, z: -2016, up: 30, kind: 'clock', rate: 1.06, practice: -1 }, { id: 'st-pancras-new', x: -180, z: -2578, up: 32, kind: 'clock', rate: 0.93, practice: -1 },
  { id: 'christ-church-spitalfields', x: 3727, z: -1800, up: 45, kind: 'ring', rate: 0.92, practice: 3 }, { id: 'st-mary-abbots', x: -4348, z: 271, up: 45, kind: 'ring', rate: 0.93, practice: 4 }, { id: 'st-george-bloomsbury', x: 215, z: -1520, up: 32, kind: 'clock', rate: 1.18, practice: -1 },
  { id: 'st-peter-eaton-square', x: -1340, z: 667, up: 28, kind: 'clock', rate: 1.02, practice: -1 }, { id: 'st-luke-chelsea', x: -2862, z: 1752, up: 40, kind: 'ring', rate: 1.04, practice: 3 }, { id: 'st-anne-soho', x: -290, z: -917, up: 26, kind: 'clock', rate: 1.24, practice: -1 }, { id: 'st-john-waterloo', x: 1150, z: 3, up: 30, kind: 'clock', rate: 1.09, practice: -1 },
];

/** The Westminster Quarters. The four quarter bells, highest first, and what they play. */
const LOW = 'bell/quarter-low', HIGH = 'bell/quarter-high', QUARTER = [[HIGH, 869.6 / 678.3], [HIGH, 770.5 / 678.3], [HIGH, 1], [LOW, 1]] as const;
const CHANGES = [[0, 1, 2, 3], [2, 0, 1, 3], [2, 1, 0, 2], [0, 2, 1, 3], [3, 1, 0, 2]] as const, AT_QUARTER = [[1, 2, 3, 4], [0], [1, 2], [3, 4, 0]] as const;
/** Measured from the 1945 broadcast: seconds between notes, between changes, from the last change to the first stroke, and between strokes. */
export const TIMES = { note: 0.64, change: 3.2, before: 20.9, stroke: 4.05 };

export interface Stroke { at: number; sound: string; rate: number; level: number }
/** Everything the clock of `kind` plays for a quarter (0 is the hour), in seconds. The hour is the first stroke, so the tune before it starts at a negative time. */
export function strokes(kind: Tower['kind'], quarter: number, hour: number): Stroke[] {
  const out: Stroke[] = [], count = ((hour + 11) % 12) + 1;
  if (kind === 'great') {
    const from = quarter ? 0 : -TIMES.before; AT_QUARTER[quarter].forEach((c, i) => CHANGES[c].forEach((b, k) => out.push({ at: from + i * TIMES.change + k * TIMES.note, sound: QUARTER[b][0], rate: QUARTER[b][1], level: -3 })));
    if (!quarter) for (let i = 0; i < count; i++) out.push({ at: i * TIMES.stroke, sound: 'bell/great', rate: 1, level: 0 });
  } else if (!quarter) for (let i = 0; i < count; i++) out.push({ at: i * (kind === 'tom' ? 3.6 : 2.3), sound: kind === 'tom' ? 'bell/tom' : 'bell/clock', rate: 1, level: 0 });
  else if (kind === 'tom') for (let i = 0; i < quarter; i++) { out.push({ at: i * 2.6, sound: 'bell/clock', rate: 0.82, level: -5 }, { at: i * 2.6 + 1.1, sound: 'bell/clock', rate: 0.66, level: -5 }); }
  return out;
}
/** Is this tower ringing its changes now? Sunday mornings and evenings, one practice night, summer weddings, and midnight at New Year. */
export function ringing(t: Tower, c: Clock): boolean {
  if (t.kind !== 'ring') return false; const h = hourOf(c); if (c.month === 1 && c.day === 1 && h < 0.5) return true;
  if (c.weekday === 0) return (h > 9.4 && h < 10.5) || (h > 17.4 && h < 18.4); if (c.weekday === t.practice) return h > 18.6 && h < 20.3;
  return c.weekday === 6 && c.month >= 5 && c.month <= 9 && t.rate > 0.9 && h > 13.8 && h < 14.7;
}

/** Bells over the rooftops, by the game's clock, at the speed sound travels. */
export class Bells {
  private stopped = false; private last = -1; private readonly due: { at: number; tower: Tower; s: Stroke }[] = []; private readonly peal: LoopVoice[] = []; private readonly pealOf: (Tower | null)[] = [null, null];
  constructor(private readonly rig: Rig, private readonly desk: Desk, private readonly towers: readonly Tower[] = TOWERS) { for (let i = 0; i < 2; i++) this.peal.push(new LoopVoice(rig, 'bell/ring', desk.out.city, { filter: 'lowpass', pan: true, tau: 0.6 })); }
  /** How loud a tower is here, and how much of its top survives. Quiet nights carry further. */
  private hear(t: Tower, ears: Ears, soft: number): { d: number; level: number; pan: number; lowpass: number } {
    const dx = t.x - ears.x, dz = t.z - ears.z, d = Math.hypot(dx, dz, t.up), rel = wrapAngle(Math.atan2(dx, -dz) - ears.heading);
    return { d, level: 20 * Math.log10(90 / Math.max(60, d)) - d / 300 - 4 * soft, pan: 0.75 * Math.sin(rel) * smooth(Math.hypot(dx, dz), 10, 120), lowpass: clamp(12000 / (1 + d / 260), 900, 12000) };
  }
  update(sim: SimWorld, ears: Ears, soft: number): void {
    const c = sim.clock, now = sim.time, rate = Math.max(0.01, c.rate); let step = c.minutes - this.last; if (step < -720) step += 1440;
    // The clock was moved, or this is the first look: say nothing about the hours that were skipped.
    const jumped = this.last < 0 || step < 0 || step > 1.5, stopped = sim.streets?.stoppedAt !== undefined;
    if (jumped) this.due.length = 0;
    else if (!stopped) {
      this.announce(c, now, rate, step, ears);
      // Snow has held the hands since 23:51. At 00:09 they move again and the twelve strokes begin.
      if (this.stopped && c.month === 1 && c.day === 1 && c.minutes < 15) {
        const tower = this.towers.find((t) => t.kind === 'great');
        if (tower && this.hear(tower, ears, soft).d < 1500) {
          for (const s of strokes('great', 0, 0)) if (s.at >= 0) this.due.push({ at: now + s.at, tower, s });
        }
      }
    }
    this.last = c.minutes; this.stopped = stopped;
    if (stopped && c.minutes < 10 && !this.rig.bank.ready('bell/great')) this.rig.bank.get('bell/great');
    for (let i = this.due.length - 1; i >= 0; i--) {
      if (now < this.due[i].at) continue;
      const [{ tower, s }] = this.due.splice(i, 1), h = this.hear(tower, ears, soft);
      if (stopped) continue;
      const great = tower.kind === 'great' || tower.kind === 'tom';
      const finale = tower.kind === 'great' && c.minutes < 15 && byTheFleet(sim);
      this.rig.shot(s.sound, {
        level: finale ? -21 : (great ? -20 : -27) + s.level + h.level,
        to: finale ? this.desk.story : this.desk.out.city, rate: s.rate * (tower.kind === 'clock' ? tower.rate : 1),
        pan: h.pan, lowpass: finale ? 2100 : h.lowpass, send: -9, sendTo: this.desk.echo.input,
      });
    }
    const near = stopped ? [] : this.towers.filter((t) => ringing(t, c)).map((t) => ({ t, h: this.hear(t, ears, soft) })).filter((q) => q.h.d < 900).sort((a, b) => a.h.d - b.h.d).slice(0, 2);
    this.peal.forEach((p, i) => { const q = near[i]; if (!q) { p.set(SILENT); this.pealOf[i] = null; return; } if (this.pealOf[i] && this.pealOf[i] !== q.t) { p.set(SILENT); this.pealOf[i] = p.on ? this.pealOf[i] : null; return; } this.pealOf[i] = q.t; p.set(-26 + q.h.level, q.t.rate, q.h.lowpass, q.h.pan); });
  }
  /** Lines up what every clock in earshot is about to play. The tune before the hour has to start early, whatever speed the game's clock runs at. */
  private announce(c: Clock, now: number, rate: number, step: number, ears: Ears): void {
    for (const t of this.towers) {
      if (t.kind === 'ring') continue; const flat = Math.hypot(t.x - ears.x, t.z - ears.z), reach = t.kind === 'great' ? 1500 : t.kind === 'tom' ? 900 : 420; if (flat > reach) continue;
      const lead = t.kind === 'great' ? (TIMES.before * rate) / 60 : 0, late = flat / 343;
      for (let q = 0; q < 4; q++) {
        const lag = q ? 0 : lead, mark = (c.minutes + lag) % 60, before = (c.minutes + lag - step + 60) % 60, at = q * 15; if (!(q ? before < at && mark >= at : mark < before)) continue;
        const hour = Math.floor((c.minutes + lag) / 60) % 24, zero = now + (q ? 0 : (lag * 60) / rate); for (const s of strokes(t.kind, q, hour)) this.due.push({ at: zero + s.at + late, tower: t, s });
      }
    }
  }
  reset(): void { this.last = -1; this.stopped = false; this.due.length = 0; }
  dispose(): void { for (const p of this.peal) p.dispose(); }
}
