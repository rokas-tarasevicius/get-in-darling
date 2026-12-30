/** Regions of the print atlas by name. Filled once at start (main thread and workers) from `print.json`. */
type UV = [u0: number, v0: number, u1: number, v1: number];
let regions: Record<string, [number, number, number, number]> = {}, size = 2048;
export interface PrintIndex { size: number; regions: Record<string, [number, number, number, number]> }
/** Parts of a print that carry no name: nobody trades in our streets who does not trade in London. */ const PARTS: Record<string, [of: string, top: number, bottom: number]> = { 'menu-plain': ['menu-2', .15, 1], 'let-1': ['estate-1', .04, .5], 'let-2': ['estate-2', .02, .3], 'let-3': ['estate-3', .6, 1] };
export const setPrint = (p: PrintIndex): void => { regions = { ...p.regions }; size = p.size; for (const [k, [of, a, b]] of Object.entries(PARTS)) { const r = p.regions[of]; if (r) regions[k] = [r[0], r[1] + Math.round(r[3] * a), r[2], Math.round(r[3] * (b - a))]; } };
/** Atlas uvs (bottom left, top right) for `Geo.print`. An unknown name gives an empty, invisible region. */
export const pr = (name: string): UV => { const r = regions[name]; return r ? [r[0] / size, 1 - (r[1] + r[3]) / size, (r[0] + r[2]) / size, 1 - r[1] / size] : [0, 0, 0, 0]; };
/** Width over height of a region. */
export const prAspect = (name: string): number => { const r = regions[name]; return r ? r[2] / r[3] : 1; };
