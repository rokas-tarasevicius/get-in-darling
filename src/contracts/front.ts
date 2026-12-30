/**
 * Real fronts, measured from street photographs, one by one. Written by `tools/streets`, drawn by `src/view/city/build`.
 *
 * Everything is what somebody standing opposite sees: `x` runs along the wall from its left end to its right, in metres; `y` is metres above the
 * pavement at the foot of the wall. Colours are '#rrggbb' as they look on a dull, dry day: no sun, no shadow, no lamp.
 *
 * Leave out what cannot be seen. A missing field means "not known", and the generator fills it in from the building's style, as it does for a
 * building nobody has a photograph of. Never guess here: a wrong measurement is worse than none.
 *
 * `x` alone is always the middle of a thing and `y` alone its foot; `x0`, `x1`, `y0` and `y1` are its edges. Measure what you see and do not fit it to the
 * map: if a front turns out a little longer or shorter than the outline, the generator stretches it on.
 */
import type { FacadeStyle, ShopKind } from './tile';

/** `public/map/fronts/i_j.json`, one for each tile that has any. */
export interface FrontFile { v: 1; tile: string; fronts: Front[] }

export interface Front {
  /** The building in the tile, and the edges of its outer ring this front covers, left to right as seen from the street. */ building: number; edges: number[];
  /** Metres, end to end, as measured. */ length: number;
  /** The real houses along it, left to right, without gaps. One outline on the map is often two or three of them. */ houses: House[];
  /** Month of the newest photograph: '2026-06'. */ seen: string;
  /** 0 to 1: how much of it could really be seen and how well the photographs fit the wall. Below 0.4 only colours, storeys and names are used. */ sure: number;
}

export interface House {
  x0: number; x1: number; /** Top of the wall that stands on the street line: parapet or eaves. */ top: number;
  style?: FacadeStyle; wall: Wall;
  /** Floors above the ground floor, from the bottom up. */ storeys: Storey[];
  ground: Ground; roof?: SeenRoof;
  /** Cornices, string courses, parapets, plinths: everything that runs across. */ bands?: Band[];
  /** Columns, pilasters, piers, quoins, pipes: everything that runs up. */ uprights?: Upright[];
  /** Whatever hangs on it or sticks out of it. */ things?: Thing[];
  /** Where the wall stands back behind the street line: a loggia, an arcade, a deep porch. Every window, door and shop whose middle lies inside is in the wall at the back; columns, piers and bands stay in front. */ recesses?: Recess[];
}
/** `deep` is metres from the street line to the wall behind. */
export interface Recess { x0: number; x1: number; y0: number; /** Its highest point. */ y1: number; deep: number; /** Its head is an arch that rises this much from where it springs to `y1`. */ rise?: number; /** The wall behind, when it is not like the rest. */ wall?: Wall }

export type WallMaterial =
  | 'stock-brick' | 'red-brick' | 'brown-brick' | 'dark-brick' | 'glazed-brick' | 'painted-brick' | 'stucco' | 'render' | 'portland-stone' | 'bath-stone' | 'red-sandstone'
  | 'granite' | 'marble' | 'terracotta' | 'faience' | 'tile' | 'concrete' | 'glass' | 'metal' | 'timber' | 'cladding';
export interface Wall { material: WallMaterial; colour: string; /** Stripes of another stone or brick, arches, corners. */ second?: { material: WallMaterial; colour: string }; /** 0 clean to 1 black with soot. */ dirt?: number; /** Metres: `second` runs right across in courses this high, as on striped faience. */ stripes?: number;
  /** Channelled or rusticated stone: metres from one deep joint to the next one up. The joints are cut into the wall, so do not draw them as bands. */ rustic?: number; /** Its upright joints are cut as deep: single blocks instead of long courses. */ blocks?: boolean }

export interface Storey { y0: number; y1: number; windows: Opening[]; /** When this floor is not made of the same thing as the house. */ wall?: Wall; balcony?: { x0: number; x1: number; kind: 'iron' | 'stone' | 'glass' | 'planter'; colour?: string; /** Metres it stands out. */ out?: number } }
export interface Opening {
  /** Middle of it. */ x: number; w: number; y0: number; y1: number;
  kind: 'sash' | 'casement' | 'fixed' | 'strip' | 'curtain-wall' | 'bay' | 'oriel' | 'louvre' | 'blind' | 'door' | 'garage' | 'passage';
  /** Panes across and up, counting both sashes. */ panes?: [number, number]; head?: 'flat' | 'segment' | 'round' | 'point'; frame?: string;
  around?: { kind: 'plain' | 'architrave' | 'pediment' | 'round-pediment' | 'keystone' | 'brick-arch' | 'hood'; colour?: string };
  /** Metres a bay or an oriel stands out. `y0` and `y1` are its glass; its body fills the whole storey, and storeys with a bay at the same `x` join up. */ out?: number; flowers?: boolean; /** Door or blind. */ colour?: string;
}
export interface Band { kind: 'cornice' | 'string' | 'parapet' | 'balustrade' | 'plinth' | 'frieze' | 'modillion' | 'dentil'; y: number; h: number; /** Metres it stands out. */ out?: number; colour?: string; x0?: number; x1?: number }
export interface Upright { kind: 'pilaster' | 'column' | 'pier' | 'quoins' | 'pipe' | 'fin'; x: number; w: number; y0: number; y1: number; /** Metres it stands out: 0.03 for the posts of a timber frame. A column as thick as it stands out is free of the wall. */ out?: number; colour?: string;
  /** The head and foot of a column or a pilaster. 'plain' has neither. */ order?: 'plain' | 'tuscan' | 'ionic' | 'corinthian'; /** Grooves up the shaft. */ fluted?: boolean; /** Square blocks round the shaft, one above the other, up to this height. */ blocks?: number }
export interface SeenRoof {
  kind: 'parapet' | 'mansard' | 'pitched' | 'gable' | 'dutch-gable' | 'hip' | 'set-back' | 'glass' | 'turret'; colour?: string; /** Its highest point. */ ridge?: number;
  dormers?: { x: number; w: number; y0: number; y1: number }[]; chimneys?: { x: number; w: number; top: number }[];
}

export interface Ground { /** Where the ground floor ends: the top of the fascia, if there is one. */ top: number; wall?: Wall; shops: Shopfront[]; /** Doors, passages and windows that belong to no shop. */ openings?: Opening[]; /** Railings and a basement in front of it. */ area?: boolean }
export interface Shopfront {
  x0: number; x1: number; /** The name over the door, as it is written there. '' for an empty shop. */ name: string; kind: ShopKind; /** It trades under a name no photograph shows: its board stays bare. */ unread?: boolean;
  /** A chain, by its id in `content/brands.json`. Its real sign and colours come from there, and what is measured here wins. */ brand?: string;
  /** The board over the window. */ fascia?: { y0: number; y1: number; colour: string; material?: 'painted' | 'metal' | 'timber' | 'tile' | 'stone' | 'glass'; signs: Lettering[] };
  /** Pilasters, mullions and door frame. */ frame?: string; frameMaterial?: 'timber' | 'metal' | 'stone' | 'tile' | 'brick';
  glass?: 'full' | 'bays' | 'small-panes' | 'open' | 'shutter' | 'solid'; /** Where the glass is divided, x of each bar. */ bars?: number[];
  /** The wall under the window. */ stall?: { h: number; colour: string; material?: WallMaterial }; doors?: { x: number; w: number; h?: number; colour?: string; kind?: 'glass' | 'timber' | 'double' | 'recessed' | 'revolving' }[];
  awning?: { x0: number; x1: number; /** Where it is fixed to the wall: its highest edge. */ y: number; /** Metres it comes out. */ out: number; /** Metres it falls on the way. */ drop?: number; /** Height of the hanging edge. */ edge?: number; colour: string; stripe?: string; kind?: 'sloped' | 'dutch' | 'canopy'; signs?: Lettering[] };
  /** Letters anywhere else: on the glass, on a bare wall where there is no board. */ signs?: Lettering[];
  /** Tables, chairs, planters, boards on the pavement. */ outside?: ('tables' | 'planters' | 'a-board' | 'heaters' | 'queue-rope' | 'fruit' | 'racks')[];
  /** Colour and strength of the light inside after dark, if a photograph shows it. */ inside?: { colour: string; bright: number };
}
export interface Lettering {
  /** The box is the ink itself, from the edge of the first letter to the edge of the last. */ text: string; x0: number; x1: number; y0: number; y1: number; colour: string;
  kind?: 'painted' | 'raised' | 'box' | 'neon' | 'halo' | 'vinyl' | 'mosaic';
  face?: 'serif' | 'sans' | 'slab' | 'script' | 'condensed' | 'wide' | 'gothic' | 'deco' | 'hand'; weight?: 'light' | 'regular' | 'bold' | 'black'; /** All capitals. Otherwise it is set exactly as written, a line break for every new line. */ caps?: boolean; /** The letters themselves shine after dark. */ lit?: boolean;
  /** The real sign as a picture, when letters are not enough: a rectangle in `public/textures/signs/i_j.webp`, by its id in `i_j.json`. */ picture?: string;
}
export interface Thing {
  kind: 'blade' | 'flag' | 'banner' | 'lantern' | 'plaque' | 'clock' | 'basket' | 'camera' | 'alarm' | 'aircon' | 'neon' | 'mural' | 'statue' | 'canopy' | 'scaffold' | 'screen' | 'street-plate' | 'crest' | 'vent' | 'satellite' | /** A swan-neck or a spotlight over a sign. */ 'lamp'
    | /** A string of bare bulbs, `w` long. */ 'bulbs' | /** A wire on the wall, `w` across or, when `h` is the longer, `h` up. */ 'cable' | /** A framed menu or notice, lit from within if `lit`. */ 'menu' | /** A black box on a bracket. */ 'floodlight'
    | /** Leaves on a ledge, down a wall or over a whole front; `colour` is the colour of the flowers in them. */ 'plants' | /** An arch over an opening or on a bare wall: its ring springs at `y` and rises `h`. */ 'arch'
    | /** A string across the street to the houses opposite, tied on here at `y`, `out` long, hanging through by `h`: paper lanterns in their `colour`, `w` wide, or bare bulbs if `w` is under 0.15. Leave `out` away and it ends at the first wall it meets. */ 'garland'
    | /** Glass folded like a paper screen in front of the wall, from `x - w / 2` to `x + w / 2` and `h` high: `folds` points, each standing `out` metres out. */ 'folded-glass';
  /** `w` is its width as you read it: for a blade, a flag or a banner that is the way out from the wall. */ x: number; y: number; w: number; h: number; /** Metres its far edge stands out. */ out?: number; colour?: string; text?: string; ink?: string; face?: Lettering['face']; picture?: string; lit?: boolean; /** A flag's stripes, top to bottom. */ stripes?: string[]; /** They run up and down instead, from the pole outwards: France, Italy, Ireland. */ upright?: boolean; /** A flag that is more than stripes. */ flag?: 'union' | 'england' | 'scotland';
  /** An arch: how wide its ring is, of how many wedge stones it is made, and whether the middle one stands out. */ ring?: number; wedges?: number; keystone?: boolean; /** Folded glass: points across. */ folds?: number; /** A garland: how many hang on it. Folded glass: rows, one above the other, each shifted by half a fold. */ n?: number;
}
