import type { SimMap } from '../../contracts';
import { Atlas } from './atlas';

let last: Atlas | null = null;
/** One book for the whole interface, so the little map and the big one share what has been printed. */
export function atlasFor(map: SimMap): Atlas { if (last?.map !== map) { last?.dispose(); last = new Atlas(map); } return last; }
