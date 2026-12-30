import type { Prop } from './tile';

/** Optional receiver for a tile's parked cars and vans. Keyed by renderer, so
 * stand-alone city views can continue to draw their own street furniture.
 * A true return means this prop's geometry is supplied by the traffic view. */
export const parkedFleet = new WeakMap<object, (prop: Prop) => boolean>();
