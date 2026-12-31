import type { Heading, P3 } from './geo';
import type { SimMap, Surface } from './map';

/** The arch and story set cabKit(world.cab).fittings before the tick.
 * The vehicle sim owns take-off, flight, road clearance and landing. The bridge owns deck motion.
 * A missing switch is inert. The ordinary horn and orange TAXI lamp are independent. */
export interface CabFittings { mirror?: boolean; lights?: boolean; brassHorn?: boolean; jump?: boolean }
export interface CabInput {
  /** Single-key driving, cancelled by either pedal. */ cruise?: boolean;
  /** Press once to flip the mirror or switch between automatic lamps and darkness. */
  toggleMirror?: boolean; toggleHeadlights?: boolean; brassHorn?: boolean; jump?: boolean;
  heat?: boolean;
  throttle: number; brake: number; /** -1 left to 1 right. */ steer: number; handbrake: boolean; /** Hold at low speed for the Savoy turn. */ savoy: boolean; reverse: boolean; horn: boolean; boost: boolean; indicator: -1 | 0 | 1 | null; toggleLight: boolean }
export const NO_INPUT: CabInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, savoy: false, reverse: false, horn: false, boost: false, indicator: null, toggleLight: false };

/** State lives on the cab so the stepper carries it to the cameras. Story-only cabs may have no equipment. */
export interface CabKit {
  /** In story play the saved seal opens only on the count of three. Without a story the street programme decides. */
  brassSeal?: 'sealed' | 'open' | 'spent';
  mirrorBlocked?: boolean; heat?: boolean;
  /** For the cabin artist. Replaced, never mutated, on a change of luggage. */
  props?: readonly import('./story').CabProp[]; scarf?: string; hiddenPassenger?: string; darkRequested?: boolean;
  /** For the street and fittings. Active fare and optional # setpiece. */
  rideId?: string; setpiece?: string; redButton?: boolean;
  /** Set by the street simulation when an event is in view. */
  storySignals?: readonly string[];

  fittings?: CabFittings; mirrorUp?: boolean; lightsOff?: boolean; brassHorn?: boolean;
  /** True from release of the springs until touchdown. Mute road and motor sound during flight. */
  jumping?: boolean;
  /** Set by the final ride inside the tunnel. With mirror up and lamps off, frame the tail lights. */
  darkTunnel?: boolean;
  /** Nearby traffic for camera clearance, on the same tick as the position. */
  cameraTraffic?: readonly Vehicle[];
  /** Game can mark the passenger to stop beside. Position in the road or on the kerb. */
  passenger?: { x: number; z: number; y?: number } | null;
  /** People on or near the landing, if supplied by the story. */
  people?: readonly Ped[];
}
export function cabKit(cab: CabState): CabKit {
  const c = cab as CabState & { kit?: CabKit };
  return c.kit ??= {};
}

/** Read-only views and input also handle older saves and the lightweight story cab. */
export const readCabKit = (cab: Pick<CabState, 'speed'>): Readonly<CabKit> | undefined => (cab as CabState & { kit?: CabKit }).kit;

export interface CabState extends P3 {
  /** x, y, z is the ground-level middle of the cab, the origin of its model. Pitch is nose up, roll is right side down: `rotation.set(pitch, -heading, -roll, 'YXZ')`. */
  heading: Heading; pitch: number; roll: number; /** Suspension travel per wheel, FL FR RL RR, metres. Add it to the wheel's height in the model: positive is up into the arch. */ susp: [number, number, number, number];
  vx: number; vy: number; vz: number; /** Signed forward speed, m/s. */ speed: number; yawRate: number;
  /** Front wheels, radians, right positive. */ steerAngle: number; /** How far each wheel has turned, radians, rolling forwards positive. */ wheelSpin: [number, number, number, number]; /** 0 none to 1 full slide. */ slip: number;
  throttle: number; brake: number; handbrake: boolean; gear: 'P' | 'R' | 'N' | 'D';
  surface: Surface; airborne: boolean; edge: number;
  /** Orange TAXI light: available for hire. */ forHire: boolean; indicator: -1 | 0 | 1; hazards: boolean; headlights: boolean; horn: boolean; savoy: boolean; /** Charge left behind the button you should not press, 0 to 1. */ boost: number;
  battery: number; damage: number; dirt: number; doorsOpen: number;
  /** Rolling comfort score 0 to 1; hard braking, swerving and bumps lower it. Starts again at 1 when the doors shut on a new passenger. */ comfort: number;
  /** Longitudinal and lateral acceleration in g, for cameras, passengers and audio. */ gLong: number; gLat: number;
}
/** Driving help, each 0 (off) to 1 (full). The defaults suit most people; the settings menu may write to them at any time. */
export interface CabAssists {
  /** Keeps steering inside what the tyres can do and catches slides. */ steering: number;
  /** Stops wheelspin and spins. */ stability: number;
  /** Brakes for the player when they are about to hit something ahead. Off by default. */ braking: number;
  /** Nudges the cab along its lane when the player is not steering. Off by default. */ lane: number;
}
/** Multipliers bought at the arch or caused by weather. 1 is stock. */
export interface CabTuning { power: number; grip: number; brakes: number; suspension: number; boost: number }

export type VehicleKind = 'car' | 'suv' | 'van' | 'luton' | 'lorry' | 'bus' | 'cab' | 'cycle' | 'ebike' | 'moped' | 'police' | 'ambulance' | 'fire' | 'bin-lorry';
export interface Vehicle extends P3 { id: number; kind: VehicleKind; heading: Heading; pitch: number; speed: number; steer: number; length: number; width: number; colour: number; variant: number; braking: boolean; indicator: -1 | 0 | 1 | 2; siren: boolean; /** Bus route number or livery text. */ label: string; edge: number; lane: number; /** Cabs: somebody is in the back, or the driver has had enough for tonight. The light on the roof is off. */ occupied: boolean }

export interface Vehicle { /** Leaning over, radians, the same way round as `CabState.roll`: rocking after a knock, or a rider hopping aside. */ roll?: number }

export type PedAnim = 'idle' | 'walk' | 'run' | 'hail' | 'phone' | 'talk' | 'drunk' | 'sit' | 'smoke' | 'dance' | 'wait' | 'enter' | 'exit' | 'fall' | 'umbrella'
  /** Jumping clear of a vehicle, then telling the driver about it. */ | 'dive' | 'fist'
  /** Holding up a telephone in both hands to take a picture of something. */ | 'photo';
export interface Ped extends P3 { underTen?: boolean; /** A child on a school trip: in the same bright vest as all the others. */ school?: boolean; id: number; heading: Heading; speed: number; anim: PedAnim; /** Seed for a random look, or a character id. */ look: number; character: string; phase: number; hailing: boolean; }

export type SignalColour = 'red' | 'red-amber' | 'green' | 'amber';
export type WeatherPreset = 'clear' | 'cloudy' | 'drizzle' | 'rain' | 'storm' | 'fog' | 'snow' | 'heat' | 'windy';
/** All 0 to 1 except temperature (C) and wind (m/s). Values move smoothly when the preset changes. */
export interface WeatherState {
  /** Fraction of exposed road covered in ice. Omit to derive from rain and temperature. */ ice?: number;
 preset: WeatherPreset; cloud: number; rain: number; snow: number; fog: number; wet: number; puddles: number; snowCover: number; leaves: number; haze: number; wind: number; /** Heading the wind blows towards. */ windDir: number; temperature: number; lightning: number }
/** `minutes` is minutes since midnight, 0 to 1440, fractional. */
export interface Clock {
  /** The second 01:00 on the last Sunday in October has started. */ folded?: boolean;
  month: number; day: number; /** 0 Sunday to 6 Saturday. */ weekday: number; minutes: number; /** Game seconds per real second. */ rate: number }

export interface SimEvents {
  cabAction: { action: keyof CabFittings; active: boolean };

  unlit: Record<string, never>;
  collision: { impulse: number; with: 'solid' | 'vehicle' | 'ped' | 'kerb'; id: number; x: number; z: number };
  nearMiss: { kind: 'vehicle' | 'ped'; distance: number; speed: number };
  redLight: { signal: number }; speedCamera: { mph: number; limitMph: number }; wrongWay: { edge: number }; busLane: { edge: number };
  street: { name: string; borough: string; postcode: string; edge: number };
  hardBrake: { g: number }; hardCorner: { g: number }; bump: { g: number }; savoyTurn: { seconds: number }; airborne: { seconds: number };
  /** The cab was held fast for four seconds of trying and has been put back on the road at this point. */ rescued: { x: number; z: number };
  hail: { ped: number }; pedScared: { ped: number };
  /** Raised at the flash. `distance` is in metres: the sound follows after distance / 343 seconds. */ thunder: { distance: number };
  /** Someone else's horn. `why` picks the length and temper: a warning is a blip, anger leans on it. */
  horn: { vehicle: number; x: number; z: number; seconds: number; why: 'warning' | 'hurry' | 'anger' | 'thanks' };
}
export interface SimWorld {
  readonly map: SimMap; readonly tick: number; readonly time: number; readonly clock: Clock; readonly weather: WeatherState;
  readonly cab: CabState; readonly tuning: CabTuning; /** Always present on worlds from `createSimWorld`. */ readonly assists?: CabAssists; readonly vehicles: readonly Vehicle[]; readonly peds: readonly Ped[];
  signal(group: number, phase: number): SignalColour;
  /** One fixed tick of 1/60 s. */ step(input: CabInput): void;
  on<K extends keyof SimEvents>(k: K, fn: (e: SimEvents[K]) => void): () => void;
  setWeather(p: WeatherPreset, seconds?: number): void; setClock(c: Partial<Clock>): void;
  /** `y` picks the level where one road runs below another; without it, the nearest lane does. */ placeCab(x: number, z: number, heading: Heading, y?: number): void;
  /** Kerb-side people the game controls: story passengers, hails. */
  spawnPed(p: { x: number; z: number; heading: Heading; character?: string; anim: PedAnim; hailing?: boolean }): number;
  setPed(id: number, p: Partial<Pick<Ped, 'anim' | 'heading' | 'hailing' | 'x' | 'z'>>): void; removePed(id: number): void;
  /** Vehicles the game controls. Drives the route by the rules of the road, then pulls up with its hazard lights on and stays until it is removed. */
  spawnVehicle(v: { kind: VehicleKind; x: number; z: number; heading: Heading; route?: Float32Array; pace?: number;
    /** To be followed by the player: it keeps an eye on the mirror, eases off when the cab drops behind and waits at the kerb when it is out of sight. A cab has its light off. */ lead?: boolean;
    /** Another word for `lead`. */ waits?: number;
    /** On the blind of a bus: "N11  Fulham Broadway". One to be followed takes that route's own streets and stops, if it runs from here to there. */ label?: string;
    /** A cab with its light on. */ vacant?: boolean }): number; removeVehicle(id: number): void;
  /** Gives a vehicle from `spawnVehicle` a new way on from where it stands, so that it stays the same one. False if `route` does not start there. */
  sendVehicle?(id: number, route: Float32Array): boolean;
  /** The line one of them is going to drive, as x, y, z triples from the start of its street, or null. A bus takes its own way, which need not be the one it was given. */
  vehicleRoute?(id: number): Float32Array | null;
  density: { traffic: number; people: number };
  /** What the green and red man show at `map.crossings[id]`. `clear` is the green man flashing: finish, do not start. */
  pedSignal?(crossing: number): PedSignalColour;
}
export type PedSignalColour = 'stop' | 'walk' | 'clear';

/** What the world gives the traffic and people systems. The same object lives as long as they do; its fields change every tick. */
export interface SystemHost {
  readonly map: SimMap; readonly seed: number; readonly tick: number; readonly time: number; readonly clock: Clock; readonly weather: WeatherState; readonly cab: CabState;
  readonly density: { traffic: number; people: number };
  emit<K extends keyof SimEvents>(k: K, e: SimEvents[K]): void;
}
/** Everything on wheels that is not the player, plus the signals. Lives in `src/sim/traffic`. */
export interface TrafficSystem {
  /** The live crowd the traffic last stepped with. Quiet test streets may omit it. */
  readonly peds?: readonly Ped[];
  readonly vehicles: readonly Vehicle[];
  /** One tick. Call after the cab has moved. */ step(dt: number, peds: readonly Ped[]): void;
  signal(group: number, phase: number): SignalColour; pedSignal(crossing: number): PedSignalColour;
  spawn(v: Parameters<SimWorld['spawnVehicle']>[0]): number; remove(id: number): void; /** See `SimWorld.sendVehicle` and `vehicleRoute`. */ send?(id: number, route: Float32Array): boolean; routeOf?(id: number): Float32Array | null;
  /** The cab hit this vehicle: impulse on the vehicle in N s, at a world point. It slides, stops, hoots, then drives back to its lane. */
  knock(id: number, jx: number, jz: number, px: number, pz: number): void;
  /** Kilograms, for the collision. Riders on two wheels weigh 0: they always dodge, so the cab never has to collide with them. */ mass(id: number): number;
  /** The cab was moved (`placeCab`): clear the old streets and fill the new ones. */ reset(): void;
}
/** Everyone on foot. Lives in `src/sim/people`. People always get clear of the cab, so the world never has to collide with them. */
export interface PeopleSystem {
  readonly peds: readonly Ped[];
  /** One tick. Call after traffic. */ step(dt: number, traffic: TrafficSystem): void;
  spawn(p: Parameters<SimWorld['spawnPed']>[0]): number; set(id: number, p: Parameters<SimWorld['setPed']>[1]): void; remove(id: number): void;
  reset(): void;
}

export interface SimWorld { readonly streets?: import('./setpieces').StreetProgramme }
export interface SystemHost { readonly streetRules?: import('./setpieces').StreetRules }

export interface SimEvents { brassSealed: { spent: boolean } }
export interface SimEvents { bridgeBell: { id: string } }
export interface SimEvents { /** The cab has come to where the map ends, and will not go on: braked for it in a street, or ran into it. Once each time it gets there. */ mapEdge: { x: number; z: number } }

/** What a passer-by's `look` comes out as, near enough to tell twins: which of the dozen street bodies, and which of the dozen dyes. The view decides the rest (`lookFor` in `src/view/people/cast.ts`), and a test holds the two together. */
export const streetLook = (look: number): { body: number; dye: number } => { let n = look >>> 0; for (let i = 0; i < 2; i++) n = Math.imul(n ^ (n >>> 16), 0x45d9f3b) >>> 0; return { body: n % 12, dye: (n >>> 7) % 12 }; };
export interface SimWorld { /** The Thames: height of the water and the boats on it. */ readonly river?: import('./river').RiverState }
export interface SimEvents {
  /** A boat sounds her horn: one long blast when she leaves a pier, all of them at midnight on New Year's Eve, or the old tug at Temple answering the cab. */
  boatHorn: { boat: number; kind: import('./river').BoatKind; x: number; z: number; why: 'leaving' | 'midnight' | 'answer' };
}
