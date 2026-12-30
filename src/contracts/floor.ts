/**
 * The real road: the carriageway wears a photograph of itself, laid flat from street panoramas, without the traffic, the people and the weather. Baked by
 * `tools/streets/floor`, worn by the ground of `src/view/city`. How and why: `docs/FLOOR.md`.
 *
 * London is cut into blocks of 32 by 32 metres on the world's own grid. A block is a picture of 1008 by 1008 pixels, seen from straight above: right is east (+x),
 * down is south (+z). Four blocks lie on one page, in the same container as the skins (`skins.ts`), so that one loader serves both.
 *
 * Its colours are those of a dull, dry day: the game's own sun, lamps, rain and snow do the rest.
 */

/** Metres along each side of a block. A tile of 256 m has eight by eight. */
export const FLOOR_BLOCK = 32;
/** Pixels along each side of a block's picture, without its gutter: 31.5 a metre. */
export const FLOOR_PIXELS = 1008;
/** Pixels of true picture that go on around each block, against bleeding: the first ones of its neighbours. */
export const FLOOR_GUTTER = 8;
/** Pixels along each side of a page: two by two blocks with their gutters. */
export const FLOOR_PAGE = 2048;
/** Metres a pixel of the trust picture stands for, and its pixels along each side: one picture for each tile. */
export const FLOOR_TRUST_CELL = 0.5, FLOOR_TRUST = 512;
/** From here on (0 to 255) the photograph's own markings count and the drawn ones are left out. No marking, drawn or photographed, is ever cut by this line. */
export const FLOOR_MARKS = 128;

/** `public/textures/floor/index.json`: the tiles that have any, so that nobody asks for files that do not exist. */
export interface FloorIndex { v: 1; tiles: string[] }

/** `public/textures/floor/i_j.json`, one for each tile that has any. */
export interface FloorFile {
  v: 1; tile: string;
  /** The pictures, beside this file: KTX2 in ETC1S, sRGB, `FLOOR_PAGE` pixels square and `half` half of that, mipmaps down to 64 pixels. Blocks that lie together in the street share a page. */ pages: { file: string; half: string }[];
  /** How far the photograph can be trusted, beside this file: WebP, one byte in grey, north up, `FLOOR_TRUST` pixels square, to be read smoothly (linear). It is the opacity of the photograph over the drawn road:
   *  0 where the drawn road stays, with soft edges already in it. It is meant for the carriageway alone and runs on past the kerb, so that it does not fade there: pavements stay drawn whatever it says. */ trust: string;
  blocks: FloorBlock[];
  /** Drawn words, arrows, cycle signs, stop and give-way lines to leave out altogether, wherever trust is: the photograph shows the same ones a metre or two further on. Each is the x and z of the mark's first point (`Mark.pts`), rounded to a tenth of a metre. */ gone?: [number, number][];
  /** Whose photographs these were: names as Mapillary shows them. They go on the credits page. */ by: string[];
  /** Months of the photographs used, newest first: '2026-06'. */ seen: string[];
}
export interface FloorBlock {
  /** World metres of its north-west corner: the smallest x and z, both multiples of `FLOOR_BLOCK`. */ x: number; z: number;
  /** Where it is: the page, and the pixel there of that corner, from the top left. The gutter lies outside: `u` and `v` are 8 or 1032. */ page: number; u: number; v: number;
  /** 0 to 1: how much of the carriageway in it is photograph. */ real: number;
}

/** Where on its page (0 to 1, from the top left) a block shows the world's x and z. */
export function floorUv(b: FloorBlock, x: number, z: number): [number, number] {
  const k = FLOOR_PIXELS / FLOOR_BLOCK; return [(b.u + (x - b.x) * k) / FLOOR_PAGE, (b.v + (z - b.z) * k) / FLOOR_PAGE];
}
