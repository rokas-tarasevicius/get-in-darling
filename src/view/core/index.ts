import type { Object3D } from 'three';
import type { TileSource } from '../city/source';
import type { CityView, Quality } from '../contracts';
import { City } from './city-view';
import { LOOKS } from './quality';
export { LOOKS, fineCanvas, shortSighted } from './quality';

export type { TileSource };
let waiting: { canvas: HTMLCanvasElement; quality: Quality; city: City; give(s: TileSource): void } | null = null;
/**
 * Starts on everything that does not depend on where we are: pictures, shaders, the workers and the furniture of a London street. Call it as early as there is a
 * canvas; `createCityView` with the same canvas and level then takes over what has been made meanwhile. Nothing else needs it.
 * With `streets`, and `first` for where the first picture will most likely be taken, houses go up at once as well. Should the cab stand somewhere else in the end, `preload` there takes over.
 */
export function wakeCity(canvas: HTMLCanvasElement, quality: Quality, streets?: Promise<TileSource>, first?: { x: number; z: number; radius: number; /** The one way every picture looks until somebody has driven a while, when that is known. */ look?: number } | null, /** A little of everything that will be in the first picture, to have its shaders made before any of it is here. */ cast?: (city: CityView) => Object3D[]): void {
  if (waiting) return; let give!: (s: TileSource) => void; const source = new Promise<TileSource>((got) => { give = got; }), city = new City(canvas, source, quality, false); waiting = { canvas, quality, city, give }; if (cast) city.expects(cast(city)); if (!streets) return;
  void streets.then(give, () => undefined); if (first) { if (first.look !== undefined) city.tiles.landmarks.first = { x: first.x, z: first.z, look: first.look }; city.resize(Math.max(1, innerWidth), Math.max(1, innerHeight), Math.min(devicePixelRatio || 1, LOOKS[quality].maxRatio)); void city.preload(first.x, first.z, first.radius).catch(() => undefined); }
}
/**
 * The city, its light and the picture. Ready to be added to at once; streets and pictures arrive behind it, and `preload` says when a place can be shown.
 * `adaptive` lets it give up resolution by itself when frames get late. Whoever has a governor of their own says no.
 */
export function createCityView(canvas: HTMLCanvasElement, source: TileSource, quality: Quality = 'high', adaptive = true): CityView {
  const w = waiting; waiting = null; if (w && w.canvas === canvas && w.quality === quality) { w.give(source); w.city.auto = adaptive; return w.city; } w?.city.dispose(); return new City(canvas, source, quality, adaptive);
}
