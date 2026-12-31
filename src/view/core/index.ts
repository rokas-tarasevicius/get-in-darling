import type { TileSource } from '../city/source';
import type { CityView, Quality } from '../contracts';
import { City } from './city-view';
export { LOOKS, fineCanvas, shortSighted } from './quality';

export type { TileSource };
let waiting: { canvas: HTMLCanvasElement; quality: Quality; city: City; give(s: TileSource): void } | null = null;
/**
 * Starts on everything that does not depend on where we are: pictures, shaders, the workers and the furniture of a London street. Call it as early as there is a
 * canvas; `createCityView` with the same canvas and level then takes over what has been made meanwhile. Nothing else needs it.
 */
export function wakeCity(canvas: HTMLCanvasElement, quality: Quality): void {
  if (waiting) return; let give!: (s: TileSource) => void; const source = new Promise<TileSource>((got) => { give = got; }); waiting = { canvas, quality, city: new City(canvas, source, quality, false), give };
}
/**
 * The city, its light and the picture. Ready to be added to at once; streets and pictures arrive behind it, and `preload` says when a place can be shown.
 * `adaptive` lets it give up resolution by itself when frames get late. Whoever has a governor of their own says no.
 */
export function createCityView(canvas: HTMLCanvasElement, source: TileSource, quality: Quality = 'high', adaptive = true): CityView {
  const w = waiting; waiting = null; if (w && w.canvas === canvas && w.quality === quality) { w.give(source); w.city.auto = adaptive; return w.city; } w?.city.dispose(); return new City(canvas, source, quality, adaptive);
}
