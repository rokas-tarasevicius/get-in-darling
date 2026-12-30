/**
 * Every way in to a station, as it stands in the street: `content/stations.json`, written by `tools/streets/stations`, drawn by `src/view/city/stations`,
 * used by the crowds (`src/sim/people`) and by the map (`src/ui/map`).
 *
 * The mouth is where one steps in. `a` and `b` are its left and right foot as somebody sees them who stands before it and looks in, in world metres. Everything
 * else hangs on that line: `x` runs along it from `a`, `y` is metres above the pavement there, and the station lies behind it.
 */
export type StationMark = 'underground' | 'elizabeth' | 'overground' | 'dlr' | 'rail';
export interface Station { id: string; name: string; marks: StationMark[]; /** Middle of the station on the map. */ x: number; z: number }

/** stair: steps down from the pavement. front: a doorway in the wall of a building. box: a building of its own, or a pavilion. lift: a lift in the street. none: nothing to be seen from the road. */
export type EntranceKind = 'stair' | 'front' | 'box' | 'lift' | 'none';
export type WellWall = 'rail' | 'stone' | 'brick' | 'tile' | 'concrete' | 'glass' | 'steel' | 'panel';
export interface NameBoard {
  /** `Charing Cross | PUBLIC SUBWAY`: the roundel on the beam stands between the two. */ text: string; /** Foot and top. */ y0: number; y1: number; /** Ends along the mouth; the whole width if left out. */ x0?: number; x1?: number;
  colour: string; ink: string; /** Which side of the thing it is on; the front if left out. */ on?: 'front' | 'left' | 'right' | 'back'; /** Shines after dark. */ lit?: boolean;
  /** Letters straight on the wall, no board behind them. */ bare?: boolean;
}
/** pole: a roundel on a post of its own. flag: sticks out from the wall. disc: flat on a wall or a beam. cube: a lit box with one on every side. */
export type SignKind = 'pole' | 'flag' | 'disc' | 'cube';
export interface StationSign { kind: SignKind; mark: StationMark; /** Along the mouth, metres from `a`. */ x: number; /** Metres towards the viewer, for a pole. */ z?: number; /** Its highest point. */ top: number; /** Width of the mark. */ size: number; /** Degrees it is turned to the right from facing the viewer. */ turn?: number }

export interface Entrance {
  id: string; station: string; kind: EntranceKind; a: [number, number]; b: [number, number];
  /** Metres from the mouth to the far end: of the well, or of the building. */ deep: number;
  /** A flight that does not run straight away from its mouth: metres its far end lies beside it, towards `b`. */ skew?: number;
  /** The building of the map that this pavilion is: it stands in its place. */ over?: number;
  /** Round the well of a stair, or the walls of a box. */ wall?: { kind: WellWall; colour?: string; /** Height of a parapet or a railing. */ high?: number };
  /** The frame over the mouth of a stair: a beam with the board on two posts, the old wrought arch with a globe at each end, or the pair of iron posts with six-sided lanterns and a black beam between them. */ head?: 'none' | 'beam' | 'arch' | 'lanterns';
  roof?: { kind: 'glass' | 'flat' | 'gable' | 'canopy'; /** Its top. */ top: number; colour?: string; /** Metres it stands out before the mouth. */ out?: number };
  /** Openings of a front or a box: how many side by side, how high, colour of the frame between them. */ open?: { bays: number; top: number; frame?: string; /** Doors of glass; open or behind a gate if left out. */ glass?: boolean; /** Arched heads. */ round?: boolean };
  boards?: NameBoard[]; signs?: StationSign[];
  /** With kind `none`: the door is part of a model and not ours to draw, but people go in and out there and the map marks it. */ model?: boolean;
  /** Month of the newest photograph. */ seen?: string; /** 0 to 1; 0 is the map's word only, nobody has looked yet. */ sure: number; /** Who took the photographs it was read from. */ by?: string[];
}
export interface StationFile { v: 1; stations: Station[]; entrances: Entrance[]; /** What the walls of a station's own building are made of, by building, where no front has been measured. */ houses: Record<string, 'green' | 'stone' | 'brick' | 'glass' | 'concrete'> }
