/**
 * Skins: a measured front wears the photograph of itself, without the people, the cars and the weather that stood before it. Baked by `tools/streets/skins`,
 * worn by `src/view/city`. How and why: `docs/SKINS.md`.
 *
 * A skin is laid flat: every pixel shows what somebody standing far away straight opposite would see at `x` and `y` of the front, in the front's own measured
 * metres (`Front` in `front.ts`, before the generator stretches it on to the outline). Things that stand out or back are put where they belong, so the drawn
 * window, sill and board lie exactly on the photographed ones.
 *
 * Its colours are those of a dull, dry day, like every colour in `front.ts`: the game's own sun, lamps and rain do the rest.
 */

/** Pixels along each side of a page. */
export const SKIN_PAGE = 2048;
/** `public/textures/skins/index.json`: the tiles that have any, so that nobody asks for files that do not exist. */
export interface SkinIndex { v: 1; tiles: string[] }

/**
 * `public/textures/skins/i_j.json`, one for each tile that has any. Neighbours share a page: pages are filled street by street, one side at a time, in the order
 * the fronts stand, so that only the pages round the cab have to be sharp.
 */
export interface SkinFile {
  v: 1; tile: string;
  /** The pictures, beside this file: every page exactly `SKIN_PAGE` pixels square and every `half` exactly half of that, because the graphics chip keeps them all in one stack. A `half` has mipmaps down to 64 pixels. A `file` made since 25 December 2026 holds its sharpest level alone and the rest is taken from its `half`; older ones brought theirs along. */ pages: { file: string; half: string }[];
  fronts: SkinnedFront[];
  /** Whose photographs these were: names as Mapillary shows them. They go on the credits page. */ by: string[];
}
export interface SkinnedFront {
  /** Which front: the building and the first of its `edges`. */ building: number; edge: number;
  /** `skinKey` of the front it was baked for. Measured again since then: the skin no longer fits and stays off until it is baked again. */ of: string;
  /** One for the ground floor, sharper, and one or more for the floors above. They overlap by half a metre or more. A front wider than a page is several side by side, and so is a long one of which some sections stay drawn. At most ten lie on one stretch of wall. */ patches: SkinPatch[];
  /** 0 to 1: how much of it is photograph. The rest was filled in from the measured colours. */ real: number;
  /** Months of the photographs used, newest first: '2026-06'. */ seen: string[];
}
export interface SkinPatch {
  /** What it covers, in metres along and up the front. How many pixels it has for them is up to the baker: as many as the photograph has detail. */ x0: number; x1: number; y0: number; y1: number;
  /** Where it is: the page, and its rectangle there in pixels from the top left. Its top row is `y1`. */ page: number; u: number; v: number; w: number; h: number;
  /** 0 to 1: how much of this patch is photograph. A badly hidden ground floor stays drawn while the floors above wear theirs. */ real: number;
}

/** Tells one measuring of a front from the next: length, houses and windows, to the centimetre. The baker and the game must both use this one. (In Python `Math.round(n)` is `floor(n + 0.5)`.) */
export function skinKey(front: { length: number; houses: { x0: number; x1: number; top: number; ground: { top: number }; storeys: { windows: { x: number; w: number; y0: number; y1: number }[] }[] }[] }): string {
  const cm = (n: number): number => Math.round(n * 100), seen: number[] = [cm(front.length)];
  for (const h of front.houses) { seen.push(cm(h.x0), cm(h.x1), cm(h.top), cm(h.ground.top)); for (const s of h.storeys) for (const w of s.windows) seen.push(cm(w.x), cm(w.w), cm(w.y0), cm(w.y1)); }
  let a = 0x811c9dc5; for (const n of seen) for (let i = 0; i < 4; i++) a = Math.imul(a ^ ((n >> (8 * i)) & 255), 0x01000193) >>> 0;
  return a.toString(16).padStart(8, '0');
}
