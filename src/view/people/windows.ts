import { readCabKit, type Ped, type SimWorld } from '../../contracts/sim';

/** Window figures are visual only. Never offer them to the fare dispatcher,
 * send them into the crowd solver or put them aboard the cab. */
export function windowFigure(sim: Pick<SimWorld, 'cab' | 'streets' | 'peds'>, month: number): Ped | undefined {
  if (month !== 12 || !sim.cab) return;
  const cab = sim.cab,
    kit = readCabKit(cab);
  let x, y, z, heading, character, id;
  if (kit?.rideId === 'two-santas' && kit.storySignals?.includes('window')) {
    // Pavement side, level with the rear passengers.
    const s = Math.sin(cab.heading),
      c = Math.cos(cab.heading);
    x = cab.x - 1.34 * c - 0.94 * s;
    z = cab.z - 1.34 * s + 0.94 * c;
    y = cab.y + 0.1;
    heading = cab.heading + Math.PI / 2;
    character = 'window-child';
    id = -3202;
  } else if (
    kit?.rideId === 'dont-you-dare-put-the-heater-on' ||
    (!kit?.rideId && sim.streets?.active.some((p) => p.id === 'snowman'))
  ) {
    const ward = sim.streets?.active.find((p) => p.id === 'door-gosh-front-door');
    if (!ward) return;
    // Two bays along, above the pavement snowman. The street programme
    // supplies the surveyed doorway, facing out along its local +Z.
    const c = Math.cos(ward.heading),
      s = Math.sin(ward.heading);
    x = ward.x - 3.38 * c - 0.215 * s;
    z = ward.z - 3.38 * s + 0.215 * c;
    y = ward.y + 7.06;
    heading = ward.heading + Math.PI;
    character = 'erin';
    id = -3201;
  } else return;
  if (sim.peds.some((p) => p.character === character)) return;
  return {
    id,
    x,
    y,
    z,
    heading,
    character,
    anim: 'idle',
    speed: 0,
    look: 0,
    phase: 0,
    hailing: false,
  };
}
