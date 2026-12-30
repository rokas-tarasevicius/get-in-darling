import { CatmullRomCurve3, Object3D, Vector3 } from 'three';
import type { CabState, Ped } from '../../contracts/sim';
import type { Look } from './cast';
import { seatOrder, sit } from './seats';

type Anchor = (name: string) => Object3D;
/** Seconds between the first foot on the sill and the tick that hands over to the seated figure (see `Fare`). */
const IN = 1.44,
  /** The door swings before anybody gets up, and is still open when the last of them is through it. */
  WAIT = 0.24,
  OUT = 1.02;
/** Through the nearside rear door, under its frame, over the floor. Cab space: +x is the driver's side, +z the back. */
const sill = new Vector3(-0.93, 0.33, 0.7),
  floor = new Vector3(-0.44, 0.35, 0.92);
interface Trip {
  id: number;
  since: number;
  out: boolean;
  delay: number;
  length: number;
  end: Object3D;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

/** Where somebody is between the pavement and the bench. The sim only knows that they are at the door or that they are in. */
export class Doorway {
  private trips = new WeakMap<Ped, Trip>();
  private roster: readonly string[] = [];
  private path = new CatmullRomCurve3([new Vector3(), sill, floor, new Vector3()], false, 'centripetal');
  private at = new Object3D();
  /** The seats of our own cab, once its model is there. */
  anchor?: Anchor;

  /** Everybody who is sitting in the back, in the order they sit in. */
  seat(ids: readonly string[]) {
    this.roster = ids;
  }

  /** Call before the roster changes: whoever gets out has to come from the seat they were in. */
  observe(peds: readonly Ped[], time: number, cab: Pick<CabState, 'x' | 'z' | 'heading' | 'doorsOpen'>) {
    if (!this.anchor || !cab) return;
    const near = (p: Ped, reach: number) => Math.hypot(p.x - cab.x, p.z - cab.z) < reach;
    let boarding: Ped[] | undefined, leaving: Ped[] | undefined;
    for (const p of peds) {
      if (p.underTen || (p.anim !== 'enter' && p.anim !== 'exit') || this.trips.get(p)?.id === p.id) continue;
      if (p.anim === 'exit') {
        if (this.roster.includes(p.character) && near(p, 5)) (leaving ??= []).push(p);
      } else if (cab.doorsOpen > 0.5 && this.nearside(p, cab)) (boarding ??= []).push(p);
    }
    if (boarding && boarding.length <= 5) {
      const ids = boarding.map((p) => p.character || 'street');
      const order = seatOrder(ids);
      this.start(boarding, order, time, false);
    }
    if (leaving) this.start(leaving, this.roster, time, true);
  }

  private nearside(p: Ped, cab: Pick<CabState, 'x' | 'z' | 'heading'>) {
    const c = Math.cos(cab.heading),
      s = Math.sin(cab.heading),
      dx = p.x - cab.x,
      dz = p.z - cab.z,
      x = dx * c + dz * s,
      z = dz * c - dx * s;
    return x < -0.6 && Math.hypot(x + 1.5, z - 0.5) < 3.4;
  }

  private start(peds: Ped[], order: readonly string[], time: number, out: boolean) {
    for (const [i, p] of peds.entries()) {
      const seat = order.indexOf(p.character || 'street');
      if (seat < 0) continue;
      const end = new Object3D();
      sit(end, order, seat, this.anchor!);
      const gap = Math.min(0.2, 0.5 / Math.max(1, peds.length - 1)) * i;
      this.trips.set(p, {
        id: p.id,
        since: time,
        out,
        delay: out ? WAIT + gap : gap,
        length: out ? OUT : IN - gap,
        end,
      });
    }
  }

  /** Somebody between the door and a seat may be well away from where the sim has them. */
  busy(p: Ped) {
    return this.trips.get(p)?.id === p.id;
  }

  /** Moves `root` (feet at y = 0) and returns how far down they are sitting, or undefined for somebody who is not at our door.
   * Below zero they are still walking over the pavement. */
  place(p: Ped, look: Look, time: number, cab: CabState | undefined, root: Object3D): number | undefined {
    const trip = this.trips.get(p);
    if (!cab || trip?.id !== p.id) return;
    const t = (time - trip.since - trip.delay) / trip.length;
    if (trip.out && t >= 1) {
      this.trips.delete(p);
      return;
    }
    const pace = (smooth(0, 1, t) + Math.min(1, Math.max(0, t))) / 2;
    const k = trip.out ? 1 - pace : pace;
    const c = Math.cos(cab.heading),
      s = Math.sin(cab.heading),
      dx = p.x - cab.x,
      dz = p.z - cab.z;
    const [from, , , to] = this.path.points;
    from.set(dx * c + dz * s, p.y - cab.y, dz * c - dx * s);
    to.copy(trip.end.position);
    if (!look.animal) {
      // The standing rig keeps its hips 0.54 m up when it sits, the seated one 0.105 m over the cushion, and tall people sink into it.
      const tall = look.body.includes('m');
      to.y += 0.105 - (0.54 * look.height) / (tall ? 1.82 : 1.73) - Math.max(0, (look.height - (tall ? 1.72 : 1.8)) * 0.54);
    }
    this.path.updateArcLengths();
    this.path.getPointAt(k, this.at.position);
    const { x, y, z } = this.at.position;
    // Feet stay on the pavement up to the sill, step up beside it, and the head goes down before it meets the door frame.
    const up = smooth(-1.24, -0.76, x);
    const height = from.y + (Math.max(y, from.y) - from.y) * up;
    root.position.set(cab.x + x * c - z * s, cab.y + (k > 0.8 ? y + (height - y) * (1 - smooth(0.8, 1, k)) : height), cab.z + x * s + z * c);
    root.rotation.y = turn(Math.PI - p.heading, trip.end.rotation.y - cab.heading, smooth(0.45, 0.92, k));
    if (x < -1.32) return t > 0 && t < 1 ? -1 : 0;
    return Math.max(smooth(-1.32, -0.52, x), smooth(0.8, 1, k));
  }
}

const doorways = new WeakMap<object, Doorway>();
/** One door per city, shared by the pavement and the back seat. */
export function doorway(city: object): Doorway {
  let d = doorways.get(city);
  if (!d) doorways.set(city, (d = new Doorway()));
  return d;
}
