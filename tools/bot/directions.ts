import { NO_INPUT, type CabInput, type SimWorld } from '../../src/contracts';
import type { Fare } from '../../src/game/fare';
import { along, project } from '../../src/map/line';

/** A few passengers ask the driver to wait for directions. The route planner
 * can't hear the gatekeeper or take a closed tram tunnel backwards. */
export class Directions {
  replan = false;
  steering = false;
  private crossed = false;
  private tried = false;
  private half = '';
  private fare: Fare | null = null;
  private waiting = '';
  private until = 0;
  private tunnel?: (seconds: number) => CabInput | null;

  drive(world: SimWorld, f: Fare | null, input: CabInput): CabInput {
    this.steering = false;
    if (this.fare !== f) { this.crossed = this.tried = false; this.fare = f; this.half = ''; this.waiting = ''; this.tunnel = undefined; }
    // The last night is one fare in two halves.
    const part = f?.plan.script?.ride.id ?? '';
    if (f && this.half !== part) { this.half = part; this.crossed = this.tried = false; this.until = 0; this.waiting = ''; }
    if (!f?.story || !f.senses || f.phase !== 'riding' || f.anywhere || f.arrived) return input;
    const wait = f.story.waitingFor, q = f.senses, now = q.s.time;
    const hold = (where: string): void => { if (this.waiting !== where) { this.waiting = where; this.until = now + 75; } };
    // "On the dot": if we are early, wait round the corner. Leave the
    // last few seconds for pulling in. Don't wait during a detour.
    const clock = f.goals?.goals.find((g) => g.kind === 'at');
    if (clock?.kind === 'at' && world.clock.rate > 0 && f.trip && f.dropoff === f.plan.to && f.trip.leg === f.trip.last_) {
      const left = f.trip.metresLeft(), time = (clock.limit - world.clock.minutes + 2160) % 1440 - 720;
      if (left < 60 && left > 31 && time > 0 && time * 60 / world.clock.rate > 6 && !this.tried) {
        this.tried = true; hold('early'); this.until = now + Math.min(150, time * 60 / world.clock.rate - 6);
      }
    }
    if (f.id === 'the-back-end-has-asked-for-a-line') {
      if (q.at('horseferry-road') && !this.tried) { this.tried = true; hold('barrier'); this.until = now + 105; }
      if (wait?.kind === 'action' && wait.action === 'savoy') this.waiting = '';
    }
    if (f.id === 'the-slowest-cab-in-london') {
      if (wait?.kind === 'pull-over') hold('gate');
      if (f.goals?.goals.some((g) => g.kind === 'slow')) this.waiting = '';
    }
    if (f.id === 'two-santas') {
      if (wait?.kind === 'pull-over' && f.people.length > 1) hold('window');
      if (this.waiting === 'window' && !f.goals?.goals.some((g) => g.kind === 'avoid' && g.action === 'seen')) this.waiting = '';
    }
    if (f.id === 'i-put-my-mirror-up' || f.id === 'twenty-seven-appearances') {
      // Both passengers ask us to stay in the dark with the engine running.
      // Keep accepting switch requests until they ask for the lights back.
      if (q.at('lower-robert-street') && !this.tried) {
        this.tried = true;
        hold('parked'); this.until = now + 150;
      }
      if (this.waiting === 'parked' && now < this.until) {
        if (wait?.kind === 'action' && wait.action === 'lights-on') this.waiting = '';
        else {
          this.steering = true;
          return { ...input, throttle: 0, brake: 1, reverse: false, steer: 0 };
        }
      }
    }
    if (part === 'after-the-bollards') {
      // Nigel has taken the posts out. Fifty yards of paving are not on the planner's map, so this one is ours: in between the posts and out at the other end.
      const c = world.cab, along = (c.x - POSTS.x) * POSTS.s - (c.z - POSTS.z) * POSTS.c;
      // A game that has been loaded knows nothing of this: we have been through if the cab is not there any more.
      if (!this.crossed && (q.times('street-sutton-row') > 0 || Math.hypot(c.x - POSTS.x, c.z - POSTS.z) > 90)) { this.crossed = true; }
      if (!this.crossed && now < (this.until ||= now + 60)) {
        const side = (c.x - POSTS.x) * POSTS.c + (c.z - POSTS.z) * POSTS.s, h = Math.atan2(-POSTS.s, -POSTS.c);
        if (along < -30 && Math.abs(side) < 6) { this.crossed = true; this.replan = true; }
        else {
          this.steering = true;
          // From the kerb of Charing Cross Road first to the middle of the opening, a little way short of it, and then straight along.
          const aim = along > 30 || Math.abs(side) > 2.5 ? Math.atan2(POSTS.x + 24 * POSTS.s - c.x, c.z - (POSTS.z - 24 * POSTS.c)) : h + Math.atan2(side, 7), off = Math.sin(aim - c.heading), behind = Math.cos(aim - c.heading) < -0.2;
          return { ...NO_INPUT, throttle: c.speed < (Math.abs(off) > 0.4 ? 2.5 : 5) ? 0.5 : 0, steer: Math.max(-1, Math.min(1, behind ? Math.sign(off || 1) : off * 2)) };
        }
      }
      // Every barrier tonight has somebody standing at it, with something to say. Anybody pulls up in front of one and stays there until it has gone: at the gate
      // under the building that is after the cough. Backing up a bit is only for those who like to. This one does not.
      if (this.crossed && c.speed < 9 && world.streets?.active.some((p) => p.road === 'closed' && (p.x - c.x) * Math.sin(c.heading) - (p.z - c.z) * Math.cos(c.heading) > 0 && Math.hypot(p.x - c.x, p.z - c.z) < 11 + c.speed)) { this.steering = true; return { ...input, throttle: 0, brake: 1, reverse: false, steer: 0 }; }
    }
    if (f.id === 'nine-minutes') {
      // After turning on the spot we are on the southbound carriageway
      // facing north. The planner would send us all the way over the bridge.
      // Join the northbound lanes before asking it for the next turn.
      const c = world.cab;
      if (!this.crossed && this.waiting === 'about-turn' && f.trip?.leg.place !== 'tunnel-mouth' && now < this.until) {
        if (wait?.kind === 'action' && wait.action === 'savoy') return input;
        return { ...NO_INPUT, brake: 1 };
      }
      if (!this.crossed && f.trip?.leg.place === 'tunnel-mouth') {
        this.waiting = '';
        if (c.z > -792 && c.z < -695 && Math.abs(c.x - 646) < 60) {
          const aim = Math.atan2(626 - c.x, c.z + 795);
          this.steering = true;
          return { ...NO_INPUT, steer: Math.max(-1, Math.min(1, 1.9 * Math.sin(aim - c.heading))), throttle: c.speed < 5 ? 0.43 : 0 };
        }
        this.crossed = true; this.replan = true;
      }
      if (!this.crossed && q.at('lancaster-place-cone')) hold('lancaster-place-cone');
      if (!this.tried && q.at('tunnel-mouth')) hold('tunnel-mouth');
      if (this.waiting === 'lancaster-place-cone' && wait?.kind === 'action' && wait.action === 'savoy') {
        hold('about-turn'); this.until = now + 24;
        return input;
      }
      if (!this.tried && wait?.kind === 'action' && wait.action === 'tunnel') {
        this.tried = true; this.waiting = '';
        this.tunnel = underpass(world, now);
      }
      const steer = this.tunnel?.(now);
      if (steer) { this.steering = true; return steer; }
      if (this.tunnel) { this.tunnel = undefined; this.replan = true; }
    }
    if (this.waiting && now < this.until) {
      this.steering = true;
      return { ...NO_INPUT, brake: 1 };
    }
    return input;
  }
}

/** The middle of the paved end of Sutton Row, and which way it runs. */
const POSTS = { x: -194, z: -1299, s: 0.914, c: 0.406 };

/** The two open ramps and the cleared single lane between them. The street
 * programme leaves a gap to one side of the board. Give up if we miss it. */
function underpass(world: SimWorld, start: number): (seconds: number) => CabInput | null {
  const sites = world.streets?.active, cab = world.cab, graph = world.map.graph;
  const board = sites?.find((p) => p.id === 'marathon'), clear = sites?.find((p) => p.id === 'tram');
  if (!board || !clear || Math.hypot(cab.x - board.x, cab.z - board.z) > 32) return () => null;
  const lane = graph.edges[clear.edge], ramp = graph.nodes[lane.a].edges.map((i) => graph.edges[i]).find((e) => e !== lane && e.name === lane.name);
  if (!ramp) return () => null;
  const line = Float32Array.from([...ramp.pts, ...lane.pts, ...graph.edges[board.edge].pts]);
  const mouth = project(line, board.x, board.z).t;
  let turning = Math.cos(cab.heading - board.heading) > 0, finished = false, was = start, still = 0, back = 0, aside = 0, lean = 0;
  // The way down lies beside a lane that comes up it: stop for whoever is there, and if they stay, back off and go round them.
  const inFront = () => world.vehicles.find((o) => {
    const dx = o.x - cab.x, dz = o.z - cab.z, on = dx * Math.sin(cab.heading) - dz * Math.cos(cab.heading), off = dx * Math.cos(cab.heading) + dz * Math.sin(cab.heading);
    return Math.abs(o.y - cab.y) < 2.5 && on > 0 && on < 3.6 + o.length / 2 + cab.speed * cab.speed / 7 && Math.abs(off) < 1.2 + o.width / 2;
  });
  return (now) => {
    // A queue at the mouth may consume most of the passenger's 120 s
    // to get in. Once inside, give the cab time to clear both ramps.
    if (finished || now > start + 230) return null;
    if (turning) {
      if (now < start + 10 && Math.cos(cab.heading - board.heading) > -0.98) return { ...NO_INPUT, savoy: true };
      turning = false;
    }
    const { t, dist } = project(line, cab.x, cab.z);
    // Carry on past the end of the ramp. A route requested while the
    // nearest lane is still the tunnel will turn back into it.
    if (t < 7) {
      if (cab.z > -660) { finished = true; return null; }
      const aim = Math.atan2(717 - cab.x, cab.z + 652);
      return { ...NO_INPUT, steer: Math.max(-1, Math.min(1, 1.7 * Math.sin(aim - cab.heading))), throttle: cab.speed < 7 ? 0.53 : 0 };
    }
    if (dist > 18) { finished = true; return null; }
    const dt = now - was, o = inFront(); was = now; aside = Math.max(0, aside - dt); still = cab.speed < 0.3 ? still + dt : 0;
    if (back > 0) { back -= dt; return { ...NO_INPUT, reverse: true, throttle: 0.45 }; }
    if (o && still > 5) { back = 1.8; still = 0; aside = 9; lean = (o.x - cab.x) * Math.cos(cab.heading) + (o.z - cab.z) * Math.sin(cab.heading) > 0 ? -2.4 : 2.4; }
    if (o && !aside) return { ...NO_INPUT, brake: 0.7 };
    const target = along(line, t - 5), side = (aside ? -lean : 0) + (3.1 + board.offset) * Math.min(1, Math.max(0, (t - mouth + 17) / 14));
    const aim = Math.atan2(target.x + Math.cos(board.heading) * side - cab.x, cab.z - target.z - Math.sin(board.heading) * side);
    const steer = Math.max(-1, Math.min(1, 1.6 * Math.sin(aim - cab.heading)));
    return { ...NO_INPUT, steer, throttle: cab.speed < 7 ? 0.62 : 0, brake: cab.speed > 7.5 ? 0.27 : 0 };
  };
}
