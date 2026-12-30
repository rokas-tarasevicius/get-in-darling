/** Everything the view needs to draw one 256 m tile. Positions are world metres. */
export enum GroundMat { Asphalt = 0, BusLane = 1, CycleLane = 2, Paving = 3, Setts = 4, Plaza = 5, Grass = 6, Gravel = 7, Water = 8, Concrete = 9, Yard = 10 }
export interface MeshData { position: Float32Array; index: Uint32Array; normal?: Float32Array; uv?: Float32Array; /** GroundMat per vertex. */ mat?: Uint8Array }

export type RoofKind = 'flat' | 'gable' | 'hip' | 'mansard' | 'butterfly' | 'dome' | 'pyramid' | 'sawtooth';
/** Chosen by the pipeline from tags, age, height, footprint and area. */
export type FacadeStyle =
  | 'georgian-brick' | 'georgian-stucco' | 'victorian-brick' | 'victorian-stucco' | 'mansion-block' | 'portland-commercial'
  | 'edwardian-baroque' | 'warehouse' | 'interwar-stone' | 'estate-brick' | 'postwar-concrete' | 'postwar-office'
  | 'glass-tower' | 'modern-glass' | 'modern-brick' | 'mews' | 'pub' | 'church' | 'station' | 'industrial' | 'landmark';
export enum EdgeKind { Front = 0, Party = 1, Rear = 2, Side = 3, /** Raised over a passage or another building, with no pavement at its foot. */ Upper = 4 }
export type ShopKind = 'shop' | 'cafe' | 'restaurant' | 'pub' | 'bar' | 'club' | 'takeaway' | 'supermarket' | 'pharmacy' | 'bank' | 'hotel' | 'theatre' | 'cinema' | 'office' | 'station' | 'salon' | 'bookshop' | 'fashion' | 'offlicence' | 'betting' | 'empty';

export interface Building {
  id: number;
  /** Outer ring then holes, x,z pairs, outer counter-clockwise seen from above. */ rings: Float32Array[];
  /** One EdgeKind per outer ring edge. */ edges: Uint8Array;
  /** The lowest pavement along the walls that face a street; higher for anything raised, such as the rooms over an archway. */ base: number;
  /** Pavement height at each corner of the outer ring. Walls reach down to it, so a terrace steps with its hill. */ foot?: Float32Array;
  /** Set by the view: how far this house of a longer building stands above `base` of the whole, on a hill. Its walls reach that much further down. */ down?: number;
  eaves: number; ridge: number; roof: RoofKind; /** 0 for an open canopy: a thin sheet from `base` to `eaves` with air under it. */ levels: number; style: FacadeStyle; seed: number;
  /** Frontage units, by outer ring edge. `name` is the real name on the map, or '' . */
  shops: { edge: number; from: number; to: number; kind: ShopKind; name: string }[];
  /** Hero model that replaces this building, or ''. */ hero: string;
}
export type PropKind =
  | 'lamp' | 'lamp-ornate' | 'signal' | 'signal-ped' | 'belisha' | 'bollard' | 'phonebox' | 'pillarbox' | 'bin' | 'bench' | 'bus-stop' | 'bus-shelter'
  | 'cycle-dock' | 'cycle-rack' | 'cab-shelter' | 'cab-rank' | 'speed-camera' | 'railing' | 'sign-post' | 'tube-entrance' | 'statue' | 'fountain'
  | 'scaffold' | 'hoarding' | 'roadworks' | 'skip' | 'binbags' | 'aboard' | 'planter' | 'parked-car' | 'parked-van' | 'kiosk' | 'clock' | 'flagpole' | /** A big one, as they stand behind the railings of the squares; `src/map/mends.ts`. */ 'shrub'
  | 'market-stall';
/**
 * `heading` is the way the front faces. `variant` for 'signal' and 'signal-ped' is signal group * 8 + phase. 'phonebox': 0 K6, 1 K2, 2 modern.
 * 'pillarbox': 0 pillar, 1 lamp box, 2 wall box. 'railing': 0 area railings, 1 fence, 2 guard rail. 'lamp': 0 on a post, 1 on a wall bracket.
 * 'sign-post': `text` is the sign, such as NO ENTRY, ONE WAY or 20. 'scaffold': `variant` is its height in metres, `length` its width.
 * 'market-stall': 0 fruit, 1 vegetables, 2 flowers, 3 hot food. Centred on a 2.8 m frontage by 1.8 m footprint.
 * The counter faces heading. The street programme supplies this prop and its temporary solid together.
 */
export interface Prop { kind: PropKind; x: number; y: number; z: number; heading: number; variant: number; /** e.g. railing length. */ length?: number; text?: string }
export interface Tree { x: number; y: number; z: number; height: number; radius: number; species: 'plane' | 'lime' | 'cherry' | 'birch' | 'oak' | 'conifer' | 'generic' }
export interface Lamp { x: number; y: number; z: number; height: number; /** Kelvin. */ kelvin: number; power: number; /** Linear colour instead, for the few that are not white: brightest channel 1. */ colour?: readonly [number, number, number] }
export type MarkKind = 'centre' | 'lane' | 'edge' | 'double-yellow' | 'single-yellow' | 'double-red' | 'single-red' | 'stop' | 'giveway' | 'zebra' | 'zigzag' | 'box' | 'bus-edge' | 'cycle' | 'arrow' | 'text' | 'studs' | 'parking';
/**
 * Painted lines, lying on the road surface. 'arrow': two points, tail to head; `text` holds any of L, S, R. 'text': two points along the line of travel
 * through the middle of the words, read from the first point; `width` is the letter height across. 'zebra' and 'stop': one line across the road, `width` along it.
 * 'parking' with text BUS STOP is a yellow bus cage.
 */
export interface Mark { kind: MarkKind; /** x,y,z triples. */ pts: Float32Array; width: number; text?: string }
/** Street name plate fixed to a wall. */
export interface NamePlate { x: number; y: number; z: number; heading: number; name: string; borough: string; postcode: string }

export interface TileData {
  i: number; j: number;
  ground: MeshData; /** Kerb lines, x,y,z triples; road is on the left of the direction of the line. */ kerbs: Float32Array[];
  marks: Mark[]; buildings: Building[]; props: Prop[]; trees: Tree[]; lamps: Lamp[]; plates: NamePlate[];
  /** The ground as it looks from half a kilometre, in the files that only the skyline is drawn from (`tools/map/plain.ts`). They have buildings and this, and nothing else. */ earth?: Earth;
  /** The houses as the map has them, before building cards change them or take them away: the bake leaves the ground out under each of these. */ plots?: Building[];
  /** Measured fronts instead of those in `public/map/fronts`: the workshop shows a card with the walls of its neighbours and its own as they are in the street. */ fronts?: import('./front').FrontFile;
  /** Ways in to stations instead of those in `content/stations.json`: the workshop shows an answer before it has landed. */ stations?: import('./stations').Entrance[];
}
/** 32 by 32 squares of 8 m, row by row from the north-west: what covers most of each (-1 a building, 0 road, 1 grass, 2 paving, 3 water), and the heights of their 33 by 33 corners. */
export interface Earth { cells: Int8Array; heights: Float32Array }
/** The whole skyline as plain flat-topped blocks, for everything beyond the loaded tiles. */
export interface FarData {
  /** World metres. No normals: walls and roofs share no corners, so flat shading is right. */ position: Float32Array; index: Uint32Array;
  /** The triangles of each tile. Hide a chunk while its full tile is on screen. `first` and `count` are in triangles. */ chunks: { i: number; j: number; first: number; count: number }[];
  /** Coarse ground heights, row by row from the north-west corner. */ ground: { x0: number; z0: number; nx: number; nz: number; step: number; height: Float32Array };
  /** The Thames, flat. */ river: { position: Float32Array; index: Uint32Array };
}
export interface MapManifest { version: string; tiles: { i: number; j: number; bytes: number; buildings: number }[]; heroes: { id: string; name: string; x: number; y: number; z: number; heading: number; radius: number; /** '' until someone has made the model. */ file: string; /** Ids of the buildings it stands in for: draw them as usual while there is no model. */ buildings?: number[] }[] }
