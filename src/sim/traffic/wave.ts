import type { Lane, LaneLink } from '../../contracts';
import { createRng, type Rng } from '../rng';
import { Car } from './car';
import { leads, type Driver, type Scene } from './drive';
import { GREEN } from './signals';

/** A stop line on the player's way: which light, the phases that let them go, and metres to it from the front bumper. `queue` is how many stand before it. */
interface Line { signal: number; phases: number[]; gap: number; queue: number; x: number; z: number }
/** How the player's visit to a set of lights is going. */
interface Visit { /** This one has noticed them. */ kind: boolean; /** Seconds this green has been kept going for them. */ held: number; lit: boolean; /** When it was last green and nobody could go. */ vain: number; seen: number; x: number; z: number }

/** Lights are looked at this far ahead, metres. */ const AHEAD = 190;
/** Share of lights that turn in the player's favour, by day and by night. The rest run as usual until the player has had to stop. */ const KIND = 0.93, KIND_AT_NIGHT = 1;
/** A light is asked for this many seconds before the player gets there. It takes most of them to change, and the player should not have to lift off for it. */ const SOON = 14;
/** Seconds of standing still before even an unkind light takes pity. */ const PITY = 2;
/** Seconds of not going on green before the player counts as parked. */ const PARKED = 5;
/** Ticks after passing a stop line before the lights look after everybody else again: time to be out of the junction. */ const THROUGH = 150;
/** Ticks before a light that moved nobody is asked for again: long enough for everybody else to have a turn. */ const TURN = 1080;

/**
 * The player's luck with the lights. London's lights notice a bus coming and hold the green for it, or cut a red short. Here
 * they do it for the cab: this is a game about driving across town, not about looking at red lights. Nothing about it is
 * against the rules of the road, everybody still gets their amber, and by day one light in fourteen does not care until they have stopped at it.
 */
export class Wave {
  /** Nearest first. */ readonly lines: Line[] = []; private readonly asked: number[] = []; private readonly visits = new Map<number, Visit>(); private readonly rng: Rng; private still = 0; /** Seconds in which they could have gone and did not. */ private idle = 0; private stuck: LaneLink | null = null; private head: Car | null = null; /** The last light given to somebody at the front of the queue, to whom, and when. */ private gift = { signal: -1, phase: -1, to: 0, at: -1e9 };
  constructor(private readonly sc: Scene, private readonly driver: Driver) { this.rng = createRng(sc.host.seed).fork('wave'); }

  tick(dt: number): void {
    const { host: { cab, clock }, signals, tick } = this.sc, v = Math.abs(cab.speed), night = clock.minutes > 1170 || clock.minutes < 360; this.still = v < 1 ? this.still + dt : v > 3 ? 0 : this.still;
    if (tick % 10 === 0) { this.look(); this.stuck = this.still > 1.5 ? this.first() : null; if (this.still <= 1.5) this.head = null; if (tick % 120 === 0) this.forget(); if (tick % 40 === 0) this.thin(); }
    // A green light, nobody in front, doors shut or not, and still here: that is not waiting, that is parked. Then the lights are everybody else's.
    const near = this.lines[0]; if (v > 1.5) this.idle = 0; else if (this.still > 1 && (cab.doorsOpen || (near && !this.head && signals.shows(near.signal, near.phases) === GREEN))) this.idle += dt;
    // Unless it has gone red by now, and they are at the line with the doors shut: that is waiting again. The others keep the turn they have just been given.
    else if (this.still > 1 && !cab.doorsOpen && near && near.gap < 14 && this.idle > 0) { if (this.idle > PARKED) { const n = this.visits.get(near.signal); if (n) n.vain = tick - TURN / 2; } this.idle = 0; }
    const parked = this.idle > PARKED; if (parked) this.stuck = null;
    // Whatever our own light says, it is the one the first in the queue is looking at that keeps everybody here.
    if (this.stuck && this.still > PITY && signals.hurry(this.stuck.signal, this.stuck.phases)) { this.gift = { signal: this.stuck.signal, phase: this.stuck.phases[0], to: this.head?.id ?? 0, at: tick }; this.stuck = null; } const busy = this.stuck?.signal ?? -1;
    let open = true; const asked = this.asked; asked.length = 0; // nothing between here and the light in question is shut
    for (let i = 0; i < this.lines.length && !parked; i++) {
      const l = this.lines[i]; l.gap -= v * dt; let n = this.visits.get(l.signal); if (!n) this.visits.set(l.signal, (n = { kind: this.rng() < (night ? KIND_AT_NIGHT : KIND), held: 0, lit: false, vain: -1e9, seen: 0, x: l.x, z: l.z })); n.seen = tick;
      // Lights that work together know what comes next. Asking for the second would shut the first, and holding it would stop the clock for both.
      const team = signals.team(l.signal); if (asked.includes(team)) continue; asked.push(team);
      const eta = l.gap / Math.max(v, 5), waiting = this.still > PITY && open && l.gap < 170, lit = signals.shows(l.signal, l.phases) === GREEN; if (busy >= 0 && team === signals.team(busy)) { open &&= lit; continue; }
      if (lit && !n.lit) n.held = 0; n.lit = lit;
      if (lit) {
        // There is no point in keeping it for a queue that cannot move: it is somebody else's turn that will free it.
        if (this.head && this.head.wait > 5 && this.head.why !== 'person' && this.head.why !== 'crossing') { n.vain = tick; open &&= lit; continue; }
        // About to change just as they get there, or with them still in its queue.
        if (signals.left(l.signal, l.phases) < 1 && ((n.kind && eta < SOON && n.held < 16) || (open && l.gap < 70 && this.still > 0 && n.held < 16) || (l.gap < 22 && v > 4 && n.held < 3))) { signals.hold(l.signal, dt); n.held += dt; }
      } else if ((waiting || (n.kind && eta < SOON + 2.2 * l.queue)) && tick - n.vain > TURN) signals.hurry(l.signal, l.phases);
      open &&= lit;
    }
    if (tick % 20 === 0) for (const [id, n] of this.visits) { signals.tally(id); signals.repay(id, tick - n.seen > THROUGH && !asked.includes(signals.team(id))); }
  }

  /** Goes down the queue in front of the player to the first in it, and finds the light that one is waiting for. */
  private first(): LaneLink | null { this.head = null;
    const { cars, host: { cab }, signals } = this.sc, sx = Math.sin(cab.heading), sz = -Math.cos(cab.heading); let o: Car | null = null, near = 14;
    for (const c of cars) { const dx = c.x - cab.x, dz = c.z - cab.z, on = dx * sx + dz * sz - c.hl; if (on > 0 && on < near && Math.abs(-dx * sz + dz * sx) < 1.9 && Math.abs(c.y - cab.y) < 3 && Math.cos(c.heading - cab.heading) > 0.2) { near = on; o = c; } }
    for (let i = 0; o && i < 20 && o.why !== 'red'; i++) { const n: unknown = o.lead; if (!(n instanceof Car) || Math.abs(n.speed) > 1.5) break; o = n; }
    if (!o) return null; this.head = o; let d = -o.s - o.nose; for (const p of o.plan) { if (d > 45) break; if (p.link && p.link.signal >= 0 && d > -1.2 && signals.link(p.link) !== GREEN) { const { gift, sc } = this, k = p.link; return gift.to === o.id && gift.signal === k.signal && gift.phase === k.phases[0] && sc.tick - gift.at < TURN + 400 ? null : k; } d += p.len; } return null; // they had their green and did not go, so it is not the light: let the others have a turn
  }

  /**
   * Nobody should have to follow the same van across town. Whoever has the cab on their tail gets a move on, and when there are
   * more than a couple of vehicles in front of the player some of them turn off at the next corner.
   */
  private thin(): void {
    const { driver } = this, { cars, host: { cab } } = this.sc; let n = 0;
    for (const c of cars) {
      if (c.two || !leads(c, cab, 150)) continue; n++; const on = Math.hypot(c.x - cab.x, c.z - cab.z);
      if (on < 70) c.urged = 1.2; if (on < 45 && c.lead !== cab && Math.abs((c.x - cab.x) * Math.cos(cab.heading) + (c.z - cab.z) * Math.sin(cab.heading)) < 2.6) c.chased = 1.2; if (n > 1 && this.rng() < 0.35 && !driver.turning(c, 90)) driver.turnOff(c);
      else if (on < 25 && this.rng() < 0.12 && !driver.turning(c, 90)) driver.turnOff(c);
    }
  }

  /** Finds the stop lines on the road ahead: straight on, unless the player is indicating. */
  private look(): void {
    const { net, host: { cab } } = this.sc, { lanes, edges } = net.graph, near = net.graph.nearestEdge(cab.x, cab.z, { maxDist: 10, hintY: cab.y }); if (!near) return;
    const sx = Math.sin(cab.heading), sz = -Math.cos(cab.heading); let lane: Lane | null = null, off = 5, gap = 0;
    for (const id of edges[near.edge].lanes) { const s = net.lane(id), at = s.path.project(cab.x, cab.z, s.len / 2, s.len, s.len), k = s.path.seg(at); if (s.path.dx[k] * sx + s.path.dz[k] * sz < 0.5) continue; const d = Math.abs(s.path.lateral(cab.x, cab.z, at, k)); if (d < off) { off = d; lane = s.lane; gap = s.len - at - 2.5; } }
    if (!lane) return; // across the road, or half way round a corner: what was true a moment ago will do
    this.lines.length = 0; let turn: LaneLink['turn'] | null = cab.indicator < 0 ? 'left' : cab.indicator > 0 ? 'right' : null, start = -gap;
    for (let hops = 0; hops < 16 && gap < AHEAD && this.lines.length < 4; hops++) {
      const all: LaneLink[] = net.lanesOf(net.dirId(lane)).flatMap((l) => l.links).filter((k) => k.cab && k.turn !== 'uturn'), going: LaneLink[] = turn ? all.filter((k) => k.turn === turn) : [], mine: LaneLink[] = going.length ? going : lane.links.filter((k) => k.cab && k.turn !== 'uturn'), lit = mine.find((k) => k.signal >= 0);
      if (lit && !this.lines.some((l) => l.signal === lit.signal)) { const p = lane.line ?? lane.pts, n = p.length; this.lines.push({ signal: lit.signal, phases: [...new Set(mine.filter((k) => k.signal === lit.signal).flatMap((k) => k.phases))], gap, queue: this.queue(lane, gap, start), x: p[n - 3], z: p[n - 1] }); start = gap; }
      const on: LaneLink | undefined = going[0] ?? lane.links.find((k) => k.cab && k.turn === 'straight') ?? all.find((k) => k.turn === 'straight') ?? mine[0]; if (!on) return; if (going.length || on.turn !== 'straight') turn = null;
      lane = lanes[on.to]; gap += on.length + lane.length;
    }
  }

  /** Vehicles standing or crawling before a stop line, between the player and it, in the lane they are most likely in. */
  private queue(lane: Lane, gap: number, from: number): number {
    const { cars, host: { cab }, net } = this.sc, dir = net.dirId(lane); let n = 0; for (const c of cars) { const l = c.plan[0].lane; if (!l || c.two || c.speed > 3 || net.dirId(l) !== dir) continue; const left = c.plan[0].len - c.s; if (left < gap - from && Math.hypot(c.x - cab.x, c.z - cab.z) < gap + 8) n++; }
    return Math.min(7, n / Math.max(1, net.lanesOf(dir).length));
  }

  /** Lights left behind go back to their own rhythm once they are far out of sight, and will make up their minds afresh next time. */
  private forget(): void {
    const { cab } = this.sc.host; for (const [id, n] of this.visits) if (this.sc.tick - n.seen > 480 && Math.hypot(n.x - cab.x, n.z - cab.z) > 360) { this.sc.signals.settle(id); this.visits.delete(id); } else if (this.sc.tick - n.seen > 900) { n.kind = this.rng() < KIND; n.held = 0; }
  }
}
