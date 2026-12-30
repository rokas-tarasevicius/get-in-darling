import type { LandmarkSite } from '../landmarks';

/** Monuments that belong to a station. They stand beside the walls of the map and replace none of them; what the cab can hit of them is in `src/map/stations.ts`. */
const sites: LandmarkSite[] = [
  { id: 'waterloo-victory-arch', tiles: { '3_-1': [], '4_-1': [], '3_0': [], '4_0': [] } },
  { id: 'eleanor-cross', tiles: { '0_-2': [] } },
];
export default sites;
