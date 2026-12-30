import type { Boat, BoatKind } from '../../contracts/river';
import type { Clock } from '../../contracts';
import { SIZE } from './places';

/** Boats that hold their place for an occasion, on local dates `MM-DD HH:MM`, start included, end not. Heading in degrees. */
interface Occasion { id: string; from: string; to: string; boats: readonly { kind: BoatKind; x: number; z: number; h: number; variant?: number; load?: number; party?: true }[] }
const occasions: readonly Occasion[] = [
  // Tower Bridge lifts for her on the last bank holiday of the summer. She waits below the bridge, sails brailed up, stemming the tide.
  { id: 'tall-ship', from: '08-30 12:30', to: '08-30 18:30', boats: [{ kind: 'sailing', x: 3778, z: -217, h: 292, load: 1 }] },
  // New Year's Eve: three barges of fireworks off the Eye, police and fire boats at both ends of the closed river, and the party boats that have a ticket for the view.
  { id: 'fireworks', from: '12-31 17:00', to: '01-01 02:00', boats: [{ kind: 'firework', x: 497, z: -60, h: 14 }, { kind: 'firework', x: 486, z: 20, h: 6 }, { kind: 'firework', x: 480, z: 100, h: 0 }] },
  { id: 'river-closed', from: '12-31 18:00', to: '01-01 02:00', boats: [
    { kind: 'police', x: 585, z: -322, h: 210 }, { kind: 'police', x: 470, z: 262, h: 0 }, { kind: 'fireboat', x: 548, z: -205, h: 200 }, { kind: 'lifeboat', x: 700, z: -520, h: 230 },
    { kind: 'cruiser', x: 722, z: -548, h: 236, variant: 4, load: 1, party: true }, { kind: 'launch', x: 800, z: -610, h: 240, variant: 7, load: 1, party: true }, { kind: 'launch', x: 846, z: -560, h: 242, variant: 6, load: 1, party: true }, { kind: 'cruiser', x: 905, z: -640, h: 250, variant: 3, load: 1, party: true },
    { kind: 'launch', x: 985, z: -672, h: 256, variant: 5, load: 1, party: true }, { kind: 'clipper', x: 1010, z: -622, h: 254, variant: 1, load: 1 }, { kind: 'launch', x: 1078, z: -694, h: 262, variant: 2, load: 1, party: true }, { kind: 'cruiser', x: 1150, z: -650, h: 266, variant: 0, load: 1, party: true },
    { kind: 'launch', x: 1235, z: -705, h: 270, variant: 7, load: 1, party: true }, { kind: 'clipper', x: 1330, z: -672, h: 270, variant: 4, load: 1 }, { kind: 'launch', x: 402, z: 560, h: 2, variant: 6, load: 1, party: true }, { kind: 'cruiser', x: 446, z: 640, h: 4, variant: 4, load: 1, party: true }, { kind: 'launch', x: 398, z: 720, h: 5, variant: 0, load: 1, party: true }] },
];
const point = (s: string): number => { const [d, t] = s.split(' '), [m, q] = d.split('-').map(Number), [h, i] = t.split(':').map(Number); return ((m * 32 + q) * 24 + h) * 60 + i; };
const rows = occasions.map((o) => ({ ...o, a: point(o.from), b: point(o.to) }));
const at = (c: Pick<Clock, 'month' | 'day' | 'minutes'>): number => (c.month * 32 + c.day) * 1440 + c.minutes;
/** Who lies there now. Keeps the boats it is given for as long as they stay. */
export function standing(c: Pick<Clock, 'month' | 'day' | 'minutes'>, now: Boat[]): Boat[] {
  const t = at(c), on = rows.filter((o) => (o.a < o.b ? t >= o.a && t < o.b : t >= o.a || t < o.b)); if (!on.length) return now.length ? [] : now;
  const want = on.flatMap((o) => o.boats.map((b, i) => ({ b, id: 1e9 + rows.indexOf(o) * 64 + i }))); if (want.length === now.length && want.every((w, i) => w.id === now[i].id)) return now;
  return want.map(({ b, id }) => ({ id, kind: b.kind, x: b.x, y: 0, z: b.z, heading: (b.h * Math.PI) / 180, pitch: 0, roll: 0, speed: 0, turn: 0, length: SIZE[b.kind][0], width: SIZE[b.kind][1], variant: b.variant ?? 0, load: b.load ?? 0.6, berthed: false, party: !!b.party, blue: b.kind === 'police' || b.kind === 'fireboat' }));
}
