/** Where the roof of the cab with its sign stands on the front page, as shares of the screen: the camera puts it there. */
export interface Place { /** Middle of the sign, from the left and from the top. */ x: number; y: number; /** How wide a metre and a bit of roof is. */ width: number }
/** A phone held upright, or anything else that is higher than it is wide. */
export const upright = (w: number, h: number): boolean => h > w * 1.05;
/** `tall`: something high stands behind the cab, so the cab makes room for it. */
export function signPlace(w: number, h: number, tall = false): Place {
  if (tall) return upright(w, h) ? { x: 0.56, y: 0.36, width: Math.min(0.5, (0.356 * h) / w) } : { x: 0.68, y: 0.3, width: Math.min(0.24, (0.356 * h) / w) };
  if (upright(w, h)) return { x: 0.5, y: 0.2, width: Math.min(0.72, (0.42 * h) / w) };
  if (h < 520) return { x: 0.68, y: 0.17, width: 0.26 };
  return { x: 0.655, y: 0.15, width: Math.min(0.27, (0.45 * h) / w) };
}
