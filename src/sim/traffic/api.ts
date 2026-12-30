import type { TrafficSystem, VehicleKind } from '../../contracts';
import type { CrossingInfo, Net } from './net';
import type { Skyline } from './raster';

/** A vehicle at the kerb for people: a cab that came for someone or is letting someone out, or a bus at its stop. */
export interface KerbCall {
  readonly vehicle: number; readonly kind: VehicleKind;
  /** The person it came for, or 0. */ readonly ped: number; /** Bus stop id, or -1. */ readonly stop: number;
  /** Where the door is, on the pavement side. */ readonly x: number; readonly z: number;
  /** Waiting at a taxi rank, for whoever is first in the queue there. */ readonly rank?: boolean;
  /** Stopped with the doors open. Nobody gets in or out before this. */ readonly open: boolean;
  /** How many people still have to get out. The people system counts it down as they step onto the pavement. */ out: number;
  /** The people system sets this once `ped` is in, or, at a bus stop, once everyone who wants the bus is on it. The vehicle leaves by itself if nobody does. */ done: boolean;
}

/** What the people system may ask of the traffic, on top of the public contract. `createTraffic` returns one of these. */
export interface Streets extends TrafficSystem {
  readonly net: Net; /** Buildings, for lines of sight. */ readonly sight: Skyline;
  readonly calls: readonly KerbCall[];
  /** Writes indexes into `vehicles` whose middle is within `r` metres to `out`, and returns how many. */
  vehiclesNear(x: number, z: number, r: number, out: Int32Array): number;
  /**
   * Is it safe to walk over this line now, from kerb a (`dir` 1) or kerb b (-1)? Looks at everything on the way, the player's
   * cab included, and at who will stop. `nerve` 0 waits for an empty road, 1 squeezes through a gap that makes you wince. For half a
   * road, say where they are standing and how far they mean to go, both as shares of the way over from their own kerb.
   */
  clearToCross(c: CrossingInfo, dir: 1 | -1, speed: number, nerve: number, at?: number, upTo?: number): boolean;
}
/** The full traffic system when that is what the world has plugged in, or null for the quiet stand-in used by some tests. */
export const asStreets = (t: TrafficSystem): Streets | null => ('net' in t && 'calls' in t ? (t as Streets) : null);
