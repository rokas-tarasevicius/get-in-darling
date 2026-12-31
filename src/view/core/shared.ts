import { Color, Matrix4, Vector2, Vector3, Vector4, type Texture } from 'three';
import { ROOMS } from '../city/build/stuff';
import { LAYERS } from '../city/kit/mats';

/** Sizes the shaders and the CPU side agree on. The world maps wrap round (toroidal), so a tile always writes to the same place and nothing is ever moved. */
export const GRID = {
  /** Metres covered by every wrapped world map: 4 x 4 tiles. */ span: 1024,
  /** Light list cells. */ cell: 8, cells: 128, perCell: 8,
  /** Lamp records. */ lamps: 4096, /** Angles in the occlusion table. */ angles: 256, /** Metres a lamp reaches. */ reach: 30,
  /** Spill and kerb map: texels per tile. */ spill: 512,
  /** Sky visibility: texels per tile across, levels, metres per level. */ vis: 64, visY: 16, visStep: 4,
} as const;
export const DYN = 14;
/** Squares of the map that says which of them reach where: metres, and how many across before it wraps. */
export const DYN_MAP = { cell: 4, cells: 64 } as const;
/** Metres that the two halves of a packed place in `tCell` stand for: across from the middle of the cell, and up from Ordnance Datum. */
export const LAMP_SPAN = 48, LAMP_TALL = 128;
/** The picture of which ground lies in the sun: metres it covers before it repeats, and texels across. */
export const SUNNY = { span: 256, size: 128 } as const;
/** Metres of snow round the cab that keep the prints of wheels. */
export const SNOWY = 96;

const u = <T>(value: T): { value: T } => ({ value });
/** One object, shared by reference by every material in the city. Change a value once and everything follows. */
export const U = {
  uTime: u(0), /** 0 the picture, 1 the wet-road mirror, 2 shadows, 3 a cheap look from another camera. */ uPass: u(0), uCam: u(new Vector3()), /** The middle of the player's cab: a crown between it and the camera makes way. */ uCab: u(new Vector3()), /** 1: people do the same. */ uWay: u(0), uRes: u(new Vector2(1, 1)), uJit: u(0),
  uSunDir: u(new Vector3(0, 1, 0)), uSun: u(new Color(0, 0, 0)), uAmbUp: u(new Color(.5, .5, .5)), uAmbSide: u(new Color(.25, .25, .25)), uAmbSun: u(new Color(0, 0, 0)), uHaze: u(new Color(.3, .3, .3)),
  /** Exposed strength of: street lamps, light sources, lit rooms, shop spill, floodlights. */ uLampK: u(0), uEmitK: u(1), uRoomK: u(1), uSpillK: u(0), uFloodK: u(0), uLampsOn: u(0), /** Colour that the film turns into plain white: for signs, screens and shop light, which keep their own colours whatever the street lamps are. */ uWhite: u(new Color(1, 1, 1)),
  uHour: u(12), uWet: u(0), uPuddle: u(0), uRain: u(0), uSnow: u(0), uLeaf: u(1), uMonth: u(6), uFallen: u(0), uWind: u(2), /** 1: nothing flashes or flickers. */ uCalm: u(0),
  /** The street lamps of every cell of 8 m, strongest first, each packed into one place. */ tCell: u<Texture | null>(null), tPolar: u<Texture | null>(null), tWorld: u<Texture | null>(null), tVis: u<Texture | null>(null),
  /** Which of the lamps of vehicles reach a square of 4 m, a bit each, and up to what height: (64 x 64, wraps round) good for 124 m about `uDynAt`. */ tDyn: u<Texture | null>(null), uDynAt: u(new Vector2()),
  uDynN: u(0), uDyn: u(Array.from({ length: DYN * 3 }, () => new Vector4())),
  /** The streaks they leave in a wet road, for this camera (`LightWorld.trail`). */ uTrailN: u(0), uTrail: u(Array.from({ length: DYN * 2 }, () => new Vector4())),
  /** How much of the ground round a spot lies in the sun (`core/sunny.ts`). */ tSunny: u<Texture | null>(null),
  tShadow: u<Texture | null>(null), uShMat: u([new Matrix4(), new Matrix4(), new Matrix4()]), uShOn: u(0), uShTexel: u(new Vector3(.02, .06, .2)),
  /** The street mirrored in the road, sharp, and three smears of it on one sheet: `uSmear` says where. */ tRefl: u<Texture | null>(null), tSmear: u<Texture | null>(null), uSmear: u([new Vector4(), new Vector4(), new Vector4()]), uReflM: u(new Matrix4()), uReflOn: u(0), /** 1: there is no mirror, and `tRefl` and `uReflM` are the last picture, small, and where it was taken from. */ uEcho: u(0), uPlane: u(new Vector4(0, 1, 0, 0)),
  tAlb: u<Texture | null>(null), tNrh: u<Texture | null>(null), tRooms: u<Texture | null>(null), tPrint: u<Texture | null>(null), tText: u<Texture | null>(null), tMacro: u<Texture | null>(null), tScreen: u<Texture | null>(null), tLeaf: u<Texture | null>(null),
  /** Photographs that measured walls wear, all pages in one stack, and the table that says which wall wears what (`city/wear.ts`). */ tSkin: u<Texture | null>(null), tWorn: u<Texture | null>(null),
  /** The photographed road: its pages in one stack, the map of how much of it there is with the table of blocks below, and the metres to which it shows, 0 for nowhere (`city/floor.ts`). */ tFloor: u<Texture | null>(null), tLaid: u<Texture | null>(null), uLaid: u(0),
  tEnv: u<Texture | null>(null), uEnvOn: u(0),
  /** Level of a wall's picture at which it is 32 pixels wide: its average colour round about. */ uAvg: u(5), /** How much finer a level walls and ground may look at than their size on the screen asks for, as a number of levels below 0 and as a factor: the temporal pass puts together more pixels than are drawn. */ uBias: u(0), uKeen: u(1),
  /** By material: pictures to the metre; the smallest step across its picture that finds anything there, as a share of its width (`held` in `glsl.ts`); roughness low and high. The second for rooms: */ uLayer: u(Array.from({ length: LAYERS.length }, () => new Vector4(.5, 1, .8, .8))), uRoomLeast: u(new Float32Array(ROOMS).fill(1)),
  /** 1: the Thames is drawn by `view/river` at the height of the tide, and the flat water of the map stays away. */ uRiver: u(0),
  uFog: u(0), uTiles: u(new Vector4(0, 0, 0, 0)),
};
export type Shared = typeof U;
