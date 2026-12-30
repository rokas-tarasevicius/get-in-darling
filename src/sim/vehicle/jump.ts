import { Surface, type CabKit, type CabState, type Ped, type SimMap, type Vehicle } from '../../contracts';
import { crossesBox, insideRing } from './collide';
import { CAB } from './spec';

const roadway = (s: Surface): boolean => (s >= Surface.Road && s <= Surface.Crossing) || s === Surface.Setts;
const axles = [CAB.front, CAB.rear], sides = [-CAB.track / 2, CAB.track / 2];

/** An impulse, with a little more push at the front than the back. The regular wheel and spring
 * solver takes over from here. Allow for the wheels hanging 12 cm below ride height. */
const RELEASE = Math.sqrt(2 * 9.81 * 1.12);
const DURATION = 2 * RELEASE / 9.81;

/** The far leaf falls away under a cab crossing the joint. Keep the arc from doubling in
 * height and length. A steady incline needs the same kick as level ground. */
export function launchSpeed(map: SimMap, c: CabState): number {
  const g = map.ground(c.x, c.z, c.y), climb = -(g.nx * c.vx + g.nz * c.vz) / g.ny;
  if (!g.moving) return RELEASE + climb;
  const ahead = map.ground(c.x + c.vx, c.z + c.vz, c.y).y - c.y;
  return RELEASE + climb - Math.min(1.45, Math.max(0, climb - ahead) * 0.33);
}

/** Check the swept box, including the roof, and an extra tenth of a second of run-out.
 * No "find a nearby street" teleport. A bad line leaves the springs latched. */
export function clearToJump(map: SimMap, c: CabState, kit: CabKit, fence: Float64Array, people?: readonly Ped[]): boolean {
  const sh = Math.sin(c.heading), ch = Math.cos(c.heading), pace = Math.hypot(c.vx, c.vz);
  if (c.airborne || c.savoy || c.doorsOpen > 0 || Math.abs(c.roll) > 0.14 || Math.abs(c.yawRate) > 0.55 || Math.abs(c.vx * ch + c.vz * sh) > 1.2) return false;
  const bridge = map.ground(c.x, c.z, c.y).moving;
  const dt = bridge ? 2.2 : DURATION + 0.12, n = Math.ceil(Math.max(10, pace * dt / 0.45));
  const occupied = (x: number, z: number, y: number, t: number, p: Ped | Vehicle): boolean => {
    if (Math.abs(p.y - y) > 2.6) return false;
    const dx = p.x + Math.sin(p.heading) * p.speed * t - x, dz = p.z - Math.cos(p.heading) * p.speed * t - z;
    let l = 0.65, w = 0.65;
    if ('length' in p) {
      const a = Math.abs(Math.cos(p.heading - c.heading)), b = Math.abs(Math.sin(p.heading - c.heading));
      l = (p.length * a + p.width * b) / 2 + 0.5; w = (p.width * a + p.length * b) / 2 + 0.25;
    }
    return Math.abs(dx * sh - dz * ch) < CAB.length / 2 + l && Math.abs(dx * ch + dz * sh) < CAB.width / 2 + w;
  };
  let last = c.y;
  for (let i = 0; i <= n; i++) {
    const t = i * dt / n, x = c.x + c.vx * t, z = c.z + c.vz * t;
    const g = map.ground(x, z, last), y = g.y;
    if (!roadway(g.surface) || Math.abs(y - last) > 0.38) return false;
    last = y;
    if (fence.length && (!insideRing(fence, x, z) || crossesBox(fence, x, z, sh, ch, 0.15))) return false;
    const roof = y + CAB.height + 0.42 + Math.max(0, t * (RELEASE - 4.905 * t));
    const deck = map.ground(x, z, y + 5).y;
    if (deck > y + 1 && deck - 1.5 < roof) return false;
    for (const o of map.solidsNear(x, z, 3)) {
      if (o.minY > roof || o.maxY < y + 0.15) continue;
      if (insideRing(o.ring, x, z) || crossesBox(o.ring, x, z, sh, ch, 0.18)) return false;
    }
    for (const a of axles) for (const b of sides) {
      const wheel = map.ground(x + sh * a + ch * b, z - ch * a + sh * b, y);
      if (!roadway(wheel.surface) || Math.abs(wheel.y - y) > 0.34) return false;
    }
    for (const v of kit.cameraTraffic ?? []) if (occupied(x, z, y, t, v)) return false;
    for (const p of people ?? []) if (occupied(x, z, y, t, p)) return false;
    if (kit.passenger && Math.hypot(x - kit.passenger.x, z - kit.passenger.z) < 3) return false;
  }
  return true;
}
