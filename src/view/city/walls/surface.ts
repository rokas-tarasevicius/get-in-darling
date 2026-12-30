import { GroundMat } from '../../../contracts/tile';
import type { RGB } from '../kit/mats';

/**
 * What the ground is painted here and now, where the map only knows what it is for. Read off street photographs of 2022 to 2026: cycle tracks are plain tarmac
 * but for the old blue superhighways, nobody has painted the bus lanes red again, and the Thames is brown.
 */
type Box = readonly [x0: number, z0: number, x1: number, z1: number];
/** Superhighways that are still blue: 7 over Southwark Bridge, 8 along Millbank and Grosvenor Road, 2 to Whitechapel, 3 on Cable Street. */
const BLUE: readonly Box[] = [[1900, -760, 2460, 900], [-1700, 1250, 262, 2160], [3560, -1420, 5200, -1080], [3700, -930, 5200, -780]];
/** Red tarmac: The Mall, which the map has as a bus lane. Bus lanes themselves are plain grey, as 19 of 21 were that reviewers held against photographs of 2024 to 2026. */
const RED: readonly Box[] = [[-960, -420, -20, 480]];
/** The square in the Strand by St Mary le Strand: buff ground with bands of brown tarmac (photographs of April 2024). */
const STRAND: readonly Box[] = [[630, -970, 870, -830]];
const within = (l: readonly Box[], x: number, z: number): boolean => l.some(([a, b, c, d]) => x > a && x < c && z > b && z < d);

/** Which of the looks below a triangle has: 0 is the usual one for its material. */
export function lookOf(mat: number, x: number, y: number, z: number): number {
  if (mat === GroundMat.CycleLane) return within(BLUE, x, z) ? 1 : 0; if (mat === GroundMat.BusLane) return within(RED, x, z) ? 0 : 1; if (mat === GroundMat.Gravel || mat === GroundMat.Yard) return within(STRAND, x, z) ? 1 : 0; return mat === GroundMat.Water && y < 2.6 ? 1 : 0;
}
const TINT: Partial<Record<number, readonly [RGB, RGB]>> = {
  [GroundMat.CycleLane]: [[.93, .93, .92], [.72, .98, 1.22]], [GroundMat.BusLane]: [[1.35, .72, .62], [.97, .97, .97]],
  /* bound gravel, on the texture of render: concrete has the marks of its boards */ [GroundMat.Gravel]: [[1, 1, 1], [.56, .455, .315]], [GroundMat.Yard]: [[.9, .9, .9], [1.5, 1.36, 1.2]],
  /* ponds and canals, and the river full of silt */ [GroundMat.Water]: [[.022, .027, .017], [.062, .049, .029]],
};
export const tintOf = (mat: number, look: number): RGB | null => TINT[mat]?.[look] ?? null;
