/**
 * Building cards: whole buildings put right one by one, their size, their parts, their roof and their face. `public/map/cards/i_j.json`, one file for each tile
 * that has any, written by `tools/buildings` (never by hand), read by `src/view/city/build/card.ts`.
 *
 * A front (`front.ts`) is one wall as photographs show it; a card is the building behind it. Where a wall has both, the front is drawn as high as it was
 * measured and the card goes on above it. Heights are metres above the pavement, outlines are world metres. Colours are '#rrggbb' as they look on a dull, dry day.
 */
import type { WallMaterial } from './front';
import type { FacadeStyle } from './tile';

export interface CardFile { v: 1; tile: string; cards: Card[] }
export interface Card {
  /** The biggest piece's number on the map: the name of the card. */ id: number;
  /** All the map's pieces it takes the place of. */ of: number[];
  name?: string;
  /** Which way the building lies: degrees from north to the outward direction of the side called 'n', -45 to 45. */ axis?: number;
  /** Height above datum of the pavement its metres count from; without it the biggest piece's own. */ y?: number;
  /** What stands there, as upright blocks side by side or one on another. None: the building is gone. */ parts: CardPart[];
  /** Gone, and the plot is fenced off for building works: a hoarding along its open sides. */ fenced?: boolean;
  /** The faces, by letter. */ looks: Record<string, Look>;
  /** Measured fronts (`front.ts`) that are wrong, as 'building/first edge': there the face of the card is drawn and not the front. */ over?: string[];
  /** Month of the newest picture. */ seen?: string; /** 0 to 1. */ sure: number;
}
export type Side = 'n' | 'e' | 's' | 'w';
export interface CardPart {
  /** One of the map's own pieces, outline, shops and all; or */ piece?: number;
  /** an outline: x, z pairs, counter-clockwise seen from above. */ ring?: number[];
  /** Where it starts, for a part that stands on another or hangs over a street. */ base?: number;
  /** Top of its walls. */ top: number;
  /** Storeys from `base` to `top`, the ground floor counted. */ floors?: number; /** Height of the ground floor. */ first?: number;
  roof?: CardRoof;
  /** Its face, and other ones on single sides. */ look?: string; sides?: Partial<Record<Side, string>>;
}
export interface CardRoof {
  kind: 'flat' | 'gable' | 'hip' | 'mansard' | 'pyramid' | 'dome' | 'slope'; /** Metres above `top`. */ rise?: number; /** 'slope': the side it is highest on. */ to?: Side;
  /** A block for lifts and machines set back on a flat roof: how high. */ plant?: number; /** A screen that carries the walls on above the roof: how high, and what of. */ screen?: number; colour?: string;
  /** Light along its edge after dark. */ lit?: string;
}
export interface Stuff { material: WallMaterial; colour: string; dirt?: number }
/** The face of a part: one pattern that repeats by bays and floors. Leave out what is not known. */
export interface Look {
  /** An older building: the city's own style draws it, with these walls and colours. */ style?: FacadeStyle; /** Great columns or pilasters over several floors. */ order?: boolean;
  /**
   * 'windows': single windows in a wall. 'frame': a grid of piers and floor edges with glass behind it. 'bands': windows in ribbons right across.
   * 'curtain': all glass. 'decks': open galleries with a parapet. 'blank': nothing. 'louvres': slats.
   */
  kind?: 'windows' | 'frame' | 'bands' | 'curtain' | 'decks' | 'blank' | 'louvres';
  wall?: Stuff; /** Panels between or beside the windows. */ panel?: Stuff; /** Window frames, mullions. */ frame?: string; /** The glass as it looks from the street by day. */ glass?: string;
  /** From the middle of one window to the next; for 'curtain' from one upright bar to the next. */ bay?: number;
  /** Width, height, and how high above the floor it begins. */ win?: [number, number, number]; /** Panes across and up. */ panes?: [number, number];
  /** 'frame': how wide the uprights and how high the floor edges are, and how far back the glass stands. */ pier?: number; slab?: number; deep?: number;
  /** 'blank': a windowless wall with blind arches or sunk panels, one to a `bay`; with `order` or `fins` pilasters stand between them. */ blind?: 'arches' | 'panels';
  /** Floors that make one cell of the grid. */ cell?: number; /** Every other floor moves sideways by this share of a bay. */ shift?: number;
  /** Height of the closed panel at each floor of a glass wall. */ spandrel?: number;
  /** Upright blades in front of the glass: metres out, and one to so many bays. */ fins?: { out: number; every?: number; colour?: string };
  balcony?: { kind: 'glass' | 'bars' | 'solid' | 'inset'; /** One to so many bays, the first at `at` (0 is the left end). */ every?: number; at?: number; wide?: number; out?: number; colour?: string };
  /** Balconies that fill the outer corners of the building, so far along each wall. */ corners?: { kind: 'glass' | 'bars' | 'solid'; wide: number; colour?: string };
  /** The wall is several strips side by side, left to right, each with a face of its own and its share of the width. Whatever else is said here holds for the ground floor. */ split?: { look: string; w: number }[];
  /** Panels in these colours, scattered. */ accents?: string[];
  ground?: { kind: 'glass' | 'shops' | 'wall' | 'columns' | 'same'; wall?: Stuff };
}
/** `public/map/cards/index.json` */
export interface CardIndex { tiles: string[] }
