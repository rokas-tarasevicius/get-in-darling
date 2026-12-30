/** World metres. x = OSGB easting - 530000, z = 180000 - OSGB northing (+z is south), y = metres above Ordnance Datum. */
export const ORIGIN_E = 530000;
export const ORIGIN_N = 180000;
export const TILE = 256;

export interface P2 { x: number; z: number }
export interface P3 extends P2 { y: number }
/** Heading in radians: 0 = north (-z), clockwise positive. */
export type Heading = number;

export const forwardX = (h: Heading): number => Math.sin(h);
export const forwardZ = (h: Heading): number => -Math.cos(h);
export const headingOf = (dx: number, dz: number): Heading => Math.atan2(dx, -dz);
export const wrapAngle = (a: number): number => {
  a = (a + Math.PI) % (2 * Math.PI);
  return a < 0 ? a + Math.PI : a - Math.PI;
};
export const tileOf = (v: number): number => Math.floor(v / TILE);
export const tileKey = (i: number, j: number): string => `${i}_${j}`;
