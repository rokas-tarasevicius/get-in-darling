/** The five stations: what they are called, what they play in what order, and how well you can hear them from here. */
import type { P2 } from '../../contracts';
import { groundNoise } from '../../sim/rng';
import type { StationId, TalkKind } from './format';

/** One turn of a station's hour: a record, or something said, of one of these kinds. */
export type Slot = 'record' | TalkKind[];
export interface Station {
  id: StationId; name: string; /** What the set shows: eight characters, like the real thing. */ rds: string; mhz: number; about: string; presenter: string;
  /** `turns`: records and talk follow each other, overlapping at the edges. `mix`: the records never stop and people talk over them. */
  style: 'turns' | 'mix'; clock: Slot[];
  /** Whether people talk over the end of a record, or let it finish first. */ talksOverEndings: boolean;
  /** Seconds between voices when the records never stop. */ every?: [number, number];
  /** Under the talk when no record is playing. */ bed?: 'river' | 'room';
  mast?: P2 & { /** Metres of clean signal, and metres to where it has gone as far as it goes. */ clean: number; far: number; /** What is left out there, 0 to 1. */ floor: number; river?: boolean };
}

/** Rough spots on the ground, world metres. Enough for "somewhere near". */
export const PLACES: Record<string, P2> = { elephant: { x: 1930, z: 1010 }, 'theobalds-road': { x: 720, z: -1790 }, 'trig-lane': { x: 2010, z: -790 }, 'horseferry-road': { x: 180, z: 1060 } };
/** The Thames from Chelsea to Wapping, for the station that lives beside it. */
const RIVER: readonly P2[] = [[-1400, 2100], [200, 1700], [420, 1000], [460, 350], [620, -300], [880, -560], [1600, -700], [2050, -680], [2350, -600], [2800, -500], [3650, -250], [4800, 0]].map(([x, z]) => ({ x, z }));
export function metresToRiver(p: P2): number {
  let best = Infinity;
  for (let i = 1; i < RIVER.length; i++) {
    const a = RIVER[i - 1], b = RIVER[i], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz));
  }
  return best;
}

export const STATION: Record<StationId, Station> = {
  foreshore: {
    id: 'foreshore', name: 'Foreshore', rds: 'FORESHOR', mhz: 87.9, presenter: 'Joss Tully', about: 'Radio for mudlarks, from a folding table under Trig Lane stairs',
    style: 'turns', talksOverEndings: false, bed: 'river',
    clock: [['jingle'], ['find', 'link'], 'record', ['tide', 'weather'], ['link', 'letter'], 'record', ['find', 'link'], 'record', ['letter', 'advert', 'weather'], 'record'],
    mast: { ...PLACES['trig-lane'], clean: 900, far: 3200, floor: 0.62, river: true },
  },
  minuet: {
    id: 'minuet', name: 'Minuet', rds: ' MINUET ', mhz: 90.7, presenter: 'Perpetua Lyle-Hatherley', about: 'Classical music and very posh adverts',
    style: 'turns', talksOverEndings: false, bed: 'room',
    clock: [['jingle'], ['link'], 'record', ['advert'], ['advert'], ['weather', 'traffic'], 'record', ['link', 'advert'], 'record', ['traffic', 'weather', 'advert'], ['advert'], 'record'],
  },
  flat94: {
    id: 'flat94', name: 'Flat 94', rds: 'FLAT 94 ', mhz: 94.2, presenter: 'DJ Dexterity and Nan', about: 'Garage and jungle from the twenty-first floor',
    style: 'mix', talksOverEndings: true, every: [14, 30], clock: [['jingle'], ['link'], ['advert', 'weather'], ['link'], ['link', 'weather'], ['advert', 'link']],
    mast: { ...PLACES.elephant, clean: 1500, far: 5200, floor: 0.42 },
  },
  fullbeam: {
    id: 'fullbeam', name: 'Full Beam', rds: 'FULLBEAM', mhz: 97.7, presenter: 'Bernie Coyle', about: 'A phone-in about roadworks, run by an infants’ teacher',
    style: 'turns', talksOverEndings: true, bed: 'room',
    clock: [['jingle'], ['call', 'answerphone'], ['advert'], ['call', 'answerphone'], ['traffic', 'weather', 'news'], 'record', ['call', 'answerphone'], ['advert', 'jingle'], ['weather', 'traffic', 'news', 'call'], ['call', 'answerphone'], 'record'],
  },
  smallhours: {
    id: 'smallhours', name: 'The Small Hours', rds: 'SM HOURS', mhz: 102.9, presenter: 'Leonard Vane', about: 'Soul and jazz with a man who has given up',
    style: 'turns', talksOverEndings: true, bed: 'room',
    clock: [['jingle'], ['link'], 'record', ['time', 'weather', 'news'], 'record', ['link', 'letter', 'advert'], 'record', ['weather', 'traffic', 'time'], ['advert'], 'record'],
  },
};
/** Left to right along the dial. */
export const DIAL: readonly Station[] = Object.values(STATION).sort((a, b) => a.mhz - b.mhz);

/** 0 nothing but hiss, 1 perfect. The two little stations fade as you leave them, a bit more behind some corners than others. */
export function reception(s: Station, at: P2): number {
  if (!s.mast) return 1;
  const { clean, far, floor, river } = s.mast, d = Math.min(Math.hypot(at.x - s.mast.x, at.z - s.mast.z), river ? metresToRiver(at) * 1.6 : Infinity);
  const t = Math.max(0, Math.min(1, (d - clean) / (far - clean))), shadow = (groundNoise(at.x / 70, at.z / 70) - 0.5) * 0.3 * Math.min(1, t * 2.5);
  return Math.max(0.2, Math.min(1, 1 - (1 - floor) * t * t * (3 - 2 * t) - Math.max(0, shadow)));
}
