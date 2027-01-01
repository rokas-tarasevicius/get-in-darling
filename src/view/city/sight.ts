import { TILE, tileOf } from '../../contracts';

/** Whether any of a tile can be in a picture taken at this point the way `look` says (a heading): 52 degrees to either side, from ten metres behind the cab, where the camera stands. */
export function inSight(i: number, j: number, x: number, z: number, look: number): boolean {
  if (tileOf(x) === i && tileOf(z) === j) return true; const fx = Math.sin(look), fz = -Math.cos(look), ex = x - fx * 10, ez = z - fz * 10, n = 8;
  for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) { const dx = (i + a / n) * TILE - ex, dz = (j + b / n) * TILE - ez, on = dx * fx + dz * fz; if (on > 0 && Math.abs(dx * fz - dz * fx) < on * 1.28) return true; } return false;
}
