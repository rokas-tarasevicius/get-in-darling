export type Row = [at: number, count: number, width: number, stride: number, scale: number];
/** Whole numbers the way `tools/map/bake/blt.py` packs them: differences, folded, low bytes first. */
export function pack(v: readonly number[], stride: number): { bytes: Buffer; width: number } {
  const z = v.map((x, i) => { const d = i < stride || !stride ? x : x - v[i - stride]; return d < 0 ? -2 * d - 1 : 2 * d; }), most = z.reduce((a, b) => Math.max(a, b), 0), width = most < 256 ? 1 : most < 65536 ? 2 : most < 1 << 24 ? 3 : 4, bytes = Buffer.alloc(v.length * width);
  z.forEach((x, i) => { for (let k = 0; k < width; k++) bytes[k * v.length + i] = Math.floor(x / 256 ** k) & 255; }); return { bytes, width };
}
