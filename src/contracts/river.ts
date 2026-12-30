import type { Heading, P3 } from './geo';

/** Everything that sails or drifts. Barges in tow are boats of their own. */
export type BoatKind = 'clipper' | 'cruiser' | 'launch' | 'rib' | 'tug' | 'bargebox' | 'bargesand' | 'lighter' | 'police' | 'fireboat' | 'lifeboat' | 'eight' | 'sailing' | 'firework';
export interface Boat extends P3 {
  /** The same for as long as the boat is on the river. */ id: number; kind: BoatKind;
  /** Where the bow points. `y` is the water she floats on. */ heading: Heading; /** Bow up and right side down, radians. */ pitch: number; roll: number;
  /** Metres per second over the ground, along the heading. */ speed: number; /** Radians per second, clockwise. */ turn: number; length: number; width: number;
  /** Picks the colours. */ variant: number; /** Share of the seats and the rail that is taken, 0 to 1. */ load: number;
  /** Alongside a pier, with people getting on and off. */ berthed: boolean; /** Music and coloured light. */ party: boolean; /** Blue lights going. */ blue: boolean;
}
/** The Thames between Battersea and Wapping. A function of the clock and the seed, so it costs the simulation next to nothing. */
export interface RiverState {
  /** Height of the water, metres above datum. */ readonly level: number; /** Metres per second: above 0 the tide runs out, to the east. */ readonly stream: number;
  readonly boats: readonly Boat[];
  /** Where a boat has been: x, z every `step` metres back from her stern, newest first. Returns how many points. */ trail(id: number, step: number, out: Float32Array): number;
}
