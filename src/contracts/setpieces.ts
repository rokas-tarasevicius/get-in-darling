import type { P3 } from './geo';
import type { Vehicle } from './sim';

/** One placement, snapped to the named street. Forward is from node a to b.
 * Positive offset is to the right. Sizes and coordinates are metres. */
export interface StreetPiece extends P3 {
  id: string; kind: string; heading: number; edge: number; width: number; depth: number;
  offset: number; label: string; road?: 'closed' | 'narrow' | 'one-lane' | 'empty';
}

/** The clock runs the default programme. A ride can override a cue by id.
 * Release overrides on leaving the ride (including abort). */
export interface StreetProgramme {
  readonly active: readonly StreetPiece[];
  readonly revision: number;
  set(id: string, active: boolean | undefined): void;
  /** Return to the calendar for all cues. */
  clear(): void;
}

/** Shared by traffic's route search, lane following and population. */
export interface StreetRules {
  readonly closed: ReadonlySet<number>;
  cost(edge: number): number;
  guide(car: Vehicle, lateral: number, aim: number, slow: (speed: number, metres: number) => void, stop: (metres: number) => void): number;
  blocked(x: number, y: number, z: number, heading: number, halfLength: number, halfWidth: number): boolean;
}

export interface BridgeLift {
  readonly site: StreetPiece;
  readonly spec: { gate: number };
  /** Radians at the hinge and fraction of gate travel down. */
  readonly angle: number; readonly gate: number;
  readonly running: boolean; readonly seconds: number;
}
export interface StreetProgramme { readonly lift?: BridgeLift; readonly sight?: StreetPiece }

export interface StreetPiece {
  /** Optional built-in city furniture, for a 'prop' cue or beside another scene. */
  model?: import('./tile').PropKind; variant?: number;
  hours?: number[]; /** What is standing there with its hazard lights on, for the kind `standing`. */ vehicle?: import('./sim').VehicleKind;
  seconds?: number; radius?: number;
  count?: number; spacing?: number; rows?: number; turn?: number;
  offDuty?: readonly string[]; flow?: number; settle?: number; /** Metres from here to the far end of its stretch of road: the ground has to be here that far before anybody can say how high it stands. */ reach?: number;
  /** A temporary traffic light is red, except in these minutes of the day, between two dates (MM-DD, both included) if they are given. A cue called `<id>-red` keeps it red. */ green?: readonly { from?: string; to?: string; hours: readonly number[] }[];
}
export interface StreetRules {
  /** Everything standing in the streets at the moment, for those who mind it more than others. */
  readonly active?: readonly StreetPiece[];
  /** Traffic remaining as a fraction of normal demand. */
  readonly flow?: number;
  readonly offDuty?: ReadonlySet<string>;
}

/** A single fitted horn press, even when the renderer missed its first tick. */
export interface StreetBlast extends P3 { time:number; heading:number }
export interface StreetProgramme { readonly blast?: StreetBlast }
/** Minute shown by the stopped clock. The world clock still runs. */
export interface StreetProgramme { readonly stoppedAt?: number }

/** The survey has six posts across the paving. Sutton Row has two removable
 * pairs on the run. The outer fixed posts are outside both strips. */
export function inPassage(x:number,z:number,halfWidth=2.1) {
  x+=194; z+=1299;
  return Math.abs(x*.914-z*.407)<23 && Math.abs(x*.407+z*.914)<halfWidth;
}

/** What a temporary traffic light shows. It goes back to red by way of amber, like all of them. */
export function stoplight(p: StreetPiece, clock: { month: number; day: number; minutes: number }, active: readonly StreetPiece[] = []): 'red' | 'amber' | 'green' {
  const day = clock.month * 32 + clock.day, on = (s: string) => { const [m, d] = s.split('-').map(Number); return m * 32 + d; };
  const now = p.green?.find(g => (!g.from || day >= on(g.from)) && (!g.to || day <= on(g.to)) && clock.minutes >= g.hours[0] && clock.minutes < g.hours[1]);
  if (!now || active.some(q => q.id === p.id + '-red')) return 'red';
  return now.hours[1] - clock.minutes < .2 && now.hours[1] < 1440 ? 'amber' : 'green';
}
