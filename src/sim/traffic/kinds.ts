import type { VehicleKind } from '../../contracts';
import type { Rng } from '../rng';
import { around } from './rng';
import { clamp } from './geom';

/** Sizes match the models in `public/models/vehicles`. Width is the body without mirrors. */
export interface Body { length: number; width: number; /** Front axle ahead of the middle. */ axle: number; wheelbase: number; /** Tightest front wheel angle. */ lock: number; mass: number; /** Pull-away and comfortable braking, m/s2. */ acc: number; dec: number }
const b = (length: number, width: number, axle: number, wheelbase: number, lock: number, mass: number, acc: number, dec: number): Body => ({ length, width, axle, wheelbase, lock, mass, acc, dec });
/** `car` comes in six shapes, chosen by `variant % 6` in the order the view uses: hatch, saloon, estate, compact, crossover and small electric. */
export const CARS: Body[] = [b(4.02, 1.76, 1.25, 2.5, 0.64, 1250, 2.2, 2.4), b(4.82, 1.84, 1.41, 2.82, 0.62, 1550, 2.3, 2.4), b(4.92, 1.86, 1.45, 2.9, 0.62, 1650, 2.2, 2.4), b(3.66, 1.66, 1.17, 2.34, 0.64, 1050, 2.2, 2.4), b(4.3, 1.8, 1.32, 2.67, 0.62, 1500, 2.3, 2.4), b(3.94, 1.72, 1.25, 2.51, 0.66, 1550, 2.6, 2.4)];
export const BODIES: Record<VehicleKind, Body> = {
  car: CARS[0], suv: b(4.94, 1.95, 1.47, 2.94, 0.62, 2100, 2.3, 2.4), van: b(4.86, 1.95, 1.39, 2.89, 0.62, 2300, 1.9, 2.3), luton: b(6.93, 2.15, 2.43, 4.39, 0.7, 3300, 1.5, 2.1),
  lorry: b(9.64, 2.5, 3.31, 6.22, 0.85, 14000, 1.1, 1.9), bus: b(11.23, 2.55, 2.75, 5.82, 0.88, 12500, 1.25, 1.7), cab: b(4.93, 1.88, 1.49, 2.99, 1, 2350, 2.4, 2.5),
  cycle: b(1.79, 0.6, 0.53, 1.06, 0.8, 0, 1, 1.8), ebike: b(1.79, 0.6, 0.53, 1.06, 0.8, 0, 1.6, 2), moped: b(1.94, 0.75, 0.67, 1.34, 0.8, 0, 2.6, 3),
  police: b(4.88, 1.85, 1.45, 2.9, 0.64, 1700, 3, 3), ambulance: b(6.59, 2.1, 2.25, 4.03, 0.72, 4600, 2, 2.4), fire: b(8.6, 2.5, 2.79, 5.19, 0.82, 13000, 1.6, 2.2), 'bin-lorry': b(9.35, 2.5, 3.14, 5.6, 0.86, 18000, 1, 1.9),
};
export const bodyOf = (kind: VehicleKind, variant: number): Body => (kind === 'car' ? CARS[variant % CARS.length] : BODIES[kind]);

export const TWO_WHEELS = new Set<VehicleKind>(['cycle', 'ebike', 'moped']);
/** May use bus lanes and bus-and-taxi turns. */
export const PRIVILEGED = new Set<VehicleKind>(['bus', 'cab', 'cycle', 'ebike', 'police', 'ambulance', 'fire']);
/** Too big for mews and back streets. */
export const BIG = new Set<VehicleKind>(['bus', 'lorry', 'fire', 'bin-lorry']);

/** Who is at the wheel. Everything is 0 to 1 except where a unit is given. */
export interface Temper {
  /** Leans on the horn, closes gaps. */ hurry: number; /** Lets people out, keeps box junctions clear. */ courtesy: number; /** Does things you tell people about later. */ cheek: number;
  /** Times the speed limit. */ pace: number; /** Seconds behind the one in front. */ headway: number; /** Metres left when stopped. */ space: number; /** Spare seconds wanted when pulling out. */ gap: number;
}
/** Somebody who knows they are being followed and does not mind: by the book, so that whoever is behind can keep up. */
/** Seconds they will wait for whoever is behind, given back while they are close, and how many metres behind makes them ease off, look for a place at the kerb, and stand still in the road. */ export const PATIENCE = 240, EASE = 50, PULL_IN = 80, STAND = 116;
export const LEADING: Temper = { hurry: 0.3, courtesy: 0.7, cheek: 0, pace: 1, headway: 1.5, space: 1.6, gap: 1.6 };
export const temperFor = (kind: VehicleKind, rng: Rng): Temper => {
  const base: Partial<Record<VehicleKind, [number, number, number]>> = { cab: [0.62, 0.55, 0.3], van: [0.68, 0.4, 0.35], moped: [0.85, 0.2, 0.8], bus: [0.35, 0.55, 0.04], lorry: [0.35, 0.6, 0.05], 'bin-lorry': [0.1, 0.6, 0.02], cycle: [0.55, 0.5, 0.45], ebike: [0.75, 0.3, 0.7], police: [0.4, 0.7, 0], ambulance: [0.4, 0.8, 0], fire: [0.4, 0.8, 0] };
  const [h, c, k] = base[kind] ?? [0.5, 0.6, 0.18];
  const hurry = clamp(around(rng, h, 0.2), 0, 1), courtesy = clamp(around(rng, c, 0.25), 0, 1), cheek = clamp(around(rng, k, 0.18), 0, 1);
  return { hurry, courtesy, cheek, pace: 1 + 0.27 * hurry + 0.1 * cheek, headway: 1.55 - 0.7 * hurry, space: 1.9 - 0.9 * hurry, gap: 1.9 - 1.2 * hurry - 0.35 * cheek };
};
