import type { Heading, P2 } from './geo';

/** What a wheel or foot is standing on. */
export enum Surface { None = 0, Road = 1, BusLane = 2, CycleLane = 3, Crossing = 4, Pavement = 5, Plaza = 6, Grass = 7, Water = 8, Gravel = 9, /** Granite setts and cobbles: mews, markets, old yards. */ Setts = 10 }

/** Kerb upstand in metres. `SimMap.ground` includes it: pavement, plaza and grass sit this far above the road beside them; `Crossing` is flush with the road. `SimMap.terrain` does not include it. */
export const KERB = 0.12;

export interface GroundHit { y: number; nx: number; ny: number; nz: number; surface: Surface; /** Road edge under this point, or -1. */ edge: number }

export type SolidKind = 'building' | 'wall' | 'railing' | 'bollard' | 'tree' | 'post' | /** A parked car or van, always clear of the lanes. */ 'parked';
/** A static outline the cab can hit. `ring` is x,z pairs, closed implicitly, counter-clockwise seen from above. */
export interface Solid { id: number; kind: SolidKind; ring: Float32Array; minY: number; maxY: number; minX: number; minZ: number; maxX: number; maxZ: number }

export type RoadClass = 'motorway' | 'trunk' | 'primary' | 'secondary' | 'tertiary' | 'unclassified' | 'residential' | 'living_street' | 'service' | 'pedestrian';
/** Who may use a lane or make a turn. A black cab may use most bus lanes and many restricted turns; an ordinary car may not. */
export type Profile = 'cab' | 'car';

export interface RoadNode { id: number; x: number; y: number; z: number; edges: number[]; /** Signal group, or -1. */ signal: number }
export interface RoadEdge {
  id: number; a: number; b: number;
  /** Index into `RoadGraph.names`; 0 is unnamed. */ name: number;
  cls: RoadClass; /** Travel a to b only. */ oneway: boolean;
  lanesFwd: number; lanesBack: number; width: number; limitMph: number;
  /** 0 at street level, above for bridges and flyovers, below for underpasses. */ layer: number;
  bridge: boolean; tunnel: boolean;
  /** Centre line as x,y,z triples from a to b. */ pts: Float32Array; length: number;
  cab: boolean; car: boolean; cabBack: boolean; carBack: boolean;
  lanes: number[]; /** Index into `RoadGraph.boroughs`. */ borough: number; /** e.g. "W1", "EC2". */ postcode: string;
  /** Traffic calming, `t` metres from node a. Not part of `ground`: whoever drives over it adds the bump (`src/sim/vehicle/relief.ts`). */
  humps?: { t: number; kind: 'hump' | 'table' | 'cushion' }[];
}
/** Lane points run in the direction of travel. `index` 0 is the kerb (left) lane. */
export interface Lane { id: number; edge: number; dir: 1 | -1; index: number; kind: 'all' | 'bus'; pts: Float32Array; length: number; links: LaneLink[]; /** Neighbouring lane in the same direction, or -1. */ left: number; right: number }
export interface LaneLink { id: number; from: number; to: number; pts: Float32Array; length: number; turn: 'straight' | 'left' | 'right' | 'uturn'; /** Signal group, or -1. */ signal: number; /** Phase index within the group in which this is green. */ phases: number[]; /** Links that have priority over this one. */ yieldTo: number[]; cab: boolean; car: boolean }
export interface SignalGroup { id: number; x: number; z: number; phases: { green: number; amber: number; allRed: number; /** Every link is held: this stage is for people crossing. */ people?: boolean }[]; offset: number }
/** A place on a road: `t` metres from node a along the edge centre line. */
export interface EdgePos { edge: number; t: number }
export interface Route {
  profile: Profile; steps: { edge: number; dir: 1 | -1 }[];
  /** Drivable line as x,y,z triples, on the correct side of the road. */ pts: Float32Array;
  length: number; /** Free-flow estimate including typical signal delay. */ seconds: number;
  streets: { name: string; from: number; to: number }[];
  turns: { at: number; turn: 'left' | 'right' | 'straight' | 'uturn'; onto: string }[];
}
export interface RouteOptions { /** Extra cost multipliers by edge id, e.g. live traffic or roadworks. */ edgeCost?: (edge: number) => number; /** Heading at the start, to avoid beginning with a U-turn. */ heading?: Heading; /** Heading wanted at the end, because the kerb has to be on our left there. Coming the other way costs `wrongSide` seconds, 40 unless given. */ arrive?: Heading; wrongSide?: number; avoid?: Set<number> }

export interface RoadGraph {
  nodes: RoadNode[]; edges: RoadEdge[]; lanes: Lane[]; links: LaneLink[]; signals: SignalGroup[]; names: string[]; boroughs: string[];
  nearestEdge(x: number, z: number, opts?: { maxDist?: number; hintY?: number; profile?: Profile }): { edge: number; t: number; dist: number; side: 'left' | 'right' } | null;
  /** Give `y` with a point wherever roads cross over one another, or the way may start in the tunnel below. */
  route(from: (P2 & { y?: number }) | EdgePos, to: (P2 & { y?: number }) | EdgePos, profile: Profile, opts?: RouteOptions): Route | null;
}

export type PlaceKind = 'landmark' | 'station' | 'hotel' | 'pub' | 'club' | 'theatre' | 'restaurant' | 'hospital' | 'market' | 'park' | 'shelter' | 'rank' | 'garage' | 'street' | 'bridge' | 'museum' | 'court' | 'shop' | 'other';
export interface Place {
  id: string; name: string; kind: PlaceKind; x: number; z: number; area: string;
  /** Where a cab pulls in, kerb side, facing with the traffic. */ stop: { x: number; y: number; z: number; heading: Heading; edge: number; t: number };
  /** False when the name is invented. */ real: boolean;
}

/** Where people cross an edge on foot. */
export interface Crossing {
  id: number; kind: 'zebra' | 'signal' | 'informal';
  /** Metres from node a along the edge centre line. */ edge: number; t: number;
  /** Kerb to kerb line people walk: `a` is on the left kerb looking from node a to node b, `b` on the right. */ ax: number; az: number; bx: number; bz: number;
  /** Signal group that stops the traffic for it, or -1. */ signal: number; /** A refuge in the middle. */ island: boolean;
}
/** Kerb-side bus stop. `dir` is the travel direction it serves, `t` metres from node a. */
export interface BusStop { id: number; name: string; x: number; z: number; edge: number; dir: 1 | -1; t: number }
/** One direction of a real bus route where it crosses the map, in travel order. `stops` are `BusStop` ids. */
export interface BusRoute { ref: string; to: string; night: boolean; steps: { edge: number; dir: 1 | -1 }[]; stops: number[] }

/** A car or van left at the kerb. The same ones are in the tiles as `parked-car` and `parked-van` props, and in `solidsNear` as `parked`. */
export interface ParkedCar { x: number; z: number; heading: Heading; length: number; van: boolean; variant: number }

export interface SimMap {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Outline of the drivable world. */ playable: P2[];
  graph: RoadGraph; places: Place[]; place(id: string): Place;
  terrain(x: number, z: number): number;
  surface(x: number, z: number): Surface;
  /** Ground under a point. `hintY` picks the right deck where roads cross over one another. */
  ground(x: number, z: number, hintY: number, out?: GroundHit): GroundHit;
  /** Solids whose bounds touch the circle. */
  solidsNear(x: number, z: number, r: number): Solid[];
  speedCameras: { x: number; z: number; heading: Heading; limitMph: number }[];
  /** Absent on small test maps; traffic and people then invent plausible ones. */
  crossings?: Crossing[]; busStops?: BusStop[]; busRoutes?: BusRoute[]; parked?: ParkedCar[];
}

/** Streets and squares for walking only (Oxford Street, Leicester Square), a line each. Not part of the graph: no lanes, nothing drives there. Ids follow on from `graph.edges`, and so do the two ends, each a node of its own, from `graph.nodes`. */
export interface SimMap { walks?: RoadEdge[] }
/** Where a landmark stands on the pavement with its steps or its plinth, and the map does not know: half-metre squares nobody can walk on, three numbers for each row of them: `z` and the first and last `x`, in half metres. */
export interface SimMap { plinths?: ArrayLike<number> }
export interface SimMap { readonly streetRules?: import('./setpieces').StreetRules }
export interface Solid { /** Movable street furniture. Never cache in a static raster. */ temporary?: boolean }

export interface GroundHit { /** A deck moving under the tyre, even at rest. */ moving?: boolean }

/**
 * The same points as `pts`, for whoever goes over the whole city and looks at x and z alone. The heights in it may be missing (NaN): in the game the ground arrives square by square,
 * and asking a road at the other end of town for `pts` fetches the ground under it on the spot. Read `e.line ?? e.pts`; small test maps have only `pts`.
 */
export interface RoadEdge { readonly line?: Float32Array }
export interface Lane { readonly line?: Float32Array }
export interface LaneLink { readonly line?: Float32Array; /** The square of 32 m its middle is in: (column + 32768) * 65536 + row + 32768. */ readonly cell?: number }
export interface RoadGraph { /** Lanes that lie on one coming the other way, worked out beforehand (`layered` in `src/sim/traffic/net.ts`). */ readonly pinched?: ArrayLike<number> & Iterable<number> }
export interface RouteOptions { /** Only where the way goes and how long it takes: the heights in it then mean nothing. (Without this they are right as far as the ground has arrived, about right beyond, and put right in the same list when it is here.) */ flat?: boolean }
/** What has arrived of the ground, the outlines and the things one can hit. Absent where the whole map is there from the start. */
export interface SimMap { arrived?: MapArrival }
export interface MapArrival { readonly whole: boolean; /** Is the ground under this line of x,y,z triples here? */ under(line: ArrayLike<number>, /** And this far to each side. */ r?: number): boolean; /** Is everything in this circle here? */ here(x: number, z: number, r: number): boolean; /** Resolves when it is; without a radius, when all of it is. */ near(x: number, z: number, r?: number): Promise<void> }
