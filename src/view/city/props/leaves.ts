/**
 * Where everything lies in `leaves.webp`, in units of 256 px from the top left: the same table as tools/assets/trees/cells.py. The picture has 8 x 6 of them. Under the cells
 * themselves lie the same cells at half size with which way each leaf faces and a number for each leaf, and beside those two pieces of bark. Bare twigs hold no colour: grey is how much of
 * a texel is wood, alpha how far the edge of the nearest twig is (tools/assets/trees/twigs.py). Pure data: the workers and the shader read it.
 */
export const LEAF_CELLS = {
  planeA: [0, 0, 2, 2], planeB: [2, 0, 2, 2], longA: [4, 0, 1, 2], longB: [5, 0, 1, 2], limeA: [6, 0, 1, 1], limeB: [7, 0, 1, 1], planeS: [6, 1, 1, 1], limeS: [7, 1, 1, 1],
  oak: [0, 2, 1, 1], birch: [1, 2, 1, 1], ash: [2, 2, 1, 1], cherry: [3, 2, 1, 1], blossom: [4, 2, 1, 1], clump: [5, 2, 1, 1], needles: [6, 2, 1, 1], pine: [7, 2, 1, 1],
  balls: [0, 3, 1, 1], crown: [1, 3, 1, 1], shortA: [2, 3, 1, 1], fine: [3, 3, 1, 1], whips: [4, 3, 1, 1], carpet: [5, 3, 1, 1], clumpB: [6, 3, 1, 1], buds: [7, 3, 1, 1], shortB: [2, 4, 1, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;
export type LeafCell = keyof typeof LEAF_CELLS;
export const CELL_NAMES = Object.keys(LEAF_CELLS) as LeafCell[];
/** Number of a cell, as cards carry it in `aMat.w`. */
export const cellId = (c: LeafCell): number => CELL_NAMES.indexOf(c);
/** Left, bottom, right, top as texture coordinates. */
export const cellRect = (c: LeafCell): readonly [number, number, number, number] => { const [x, y, w, h] = LEAF_CELLS[c]; return [x / 8, 1 - (y + h) / 6, (x + w) / 8, 1 - y / 6]; };
/** How long one leaf is in the picture, in texels: tells the shader when single leaves can no longer be seen. */
export const LEAF_TEXELS: Partial<Record<LeafCell, number>> = { planeA: 48, planeB: 27, planeS: 50, limeA: 18, limeB: 10, limeS: 36, oak: 40, birch: 26, ash: 34, cherry: 42, blossom: 14, clump: 11, clumpB: 9, buds: 10, carpet: 24 };
/** What a card is, in `aExt.y`. */
export const CARD = { /** Hidden and coloured by the season, leaf by leaf. */ leaf: 0, /** Twigs: always there. */ wood: 1, /** Needles: always there, never turn. */ evergreen: 2, /** Leaves on the ground from October. */ litter: 3, /** Seed balls of planes. */ ball: 4, /** Set by the vertex shader: in flower. */ blossom: 5, /** Drops that fall while it is wet; `aMat.z` is the height they fall from in steps of 3 cm. */ drip: 6 } as const;
