import type { PropLib } from '../kit/prop';
import { aboard, bin, kiosk, phonebox, pillarbox } from './furniture-b-boxes';
import { cabShelter, eros, fountain, statue, tubeEntrance } from './furniture-b-heroes';
import { bench, binbags, cycleDock, cycleRack, planter, shrub } from './furniture-b-soft';
import { hoarding, roadworks, scaffold, skip } from './furniture-b-works';

/** Street furniture, part B. */
export const PROPS: PropLib = {
  phonebox: { variants: 3, far: [16, 55, 420], build: phonebox },
  pillarbox: { variants: 2, far: [13, 45, 320], build: pillarbox },
  bin: { variants: 3, far: [11, 38, 240], build: bin },
  bench: { variants: 3, far: [11, 38, 240], build: bench },
  planter: { variants: 4, far: [13, 40, 260], build: planter },
  shrub: { variants: 5, far: [9, 30, 170], build: shrub },
  binbags: { variants: 5, far: [12, 40, 220], build: binbags },
  aboard: { variants: 4, far: [11, 38, 220], build: aboard },
  kiosk: { variants: 3, far: [16, 55, 420], build: kiosk },
  'cycle-rack': { variants: 2, far: [12, 40, 220], build: cycleRack },
  'cycle-dock': { variants: 2, far: [12, 42, 260], build: cycleDock, module: .75 },
  'cab-shelter': { variants: 1, far: [24, 80, 600], build: cabShelter },
  'tube-entrance': { variants: 2, far: [20, 65, 500], build: tubeEntrance },
  statue: { variants: 3, far: [22, 75, 600], build: statue },
  fountain: { variants: 1, far: [22, 75, 500], build: fountain },
  eros: { variants: 1, far: [45, 150, 1200], build: eros },
  scaffold: { variants: 2, far: [18, 60, 450], build: scaffold, module: 2.4 },
  hoarding: { variants: 2, far: [16, 55, 400], build: hoarding, module: 2.4 },
  roadworks: { variants: 3, far: [14, 50, 350], build: roadworks },
  skip: { variants: 1, far: [16, 55, 350], build: skip },
};
