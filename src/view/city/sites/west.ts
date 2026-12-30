import type { LandmarkSite } from '../landmarks';

/** IDs are the buildings in the baked tiles. A site can span several of them. */
export default [
  { id: 'palace-theatre', tiles: { '-1_-4': [149173471] } },
  // The surveyed building 375924830 stays below the tower.
  { id: 'london-coliseum', tiles: { '0_-3': [151297132, 151297139, 375924834, 375924835, 375924836, 375924837, 376127805] } },
  { id: 'piccadilly-circus', tiles: { '-2_-3': [583928480, 153661809, 369245408], '-3_-3': [290406000, 290413919] } },
] satisfies LandmarkSite[];
