import { CAB } from './spec';

const G = 9.81, clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** What the Savoy turn asks of the cab. */
export interface SavoyOrders {
  active: boolean; /** Just let go: unwind the wheel quickly. */ releasing: boolean;
  /** Where the front wheels should point. */ steer: number; /** What the back axle should do, negative for backwards. */ speed: number;
  /** With the tail out: it swings about a point this far ahead of the back axle, at this many radians a second. 0 and 0 for the circle its front wheels point along. */ ahead: number; spin: number;
}
export interface Push { /** m/s² */ along: number; across: number; /** rad/s² */ swing: number }

/** How the cab is held to a Savoy turn: like a train on rails, but never with more force than the tyres could find on this road. */
export function rails(u: number, v: number, w: number, steer: number, o: Readonly<SavoyOrders>, mu: number, out: Push): Push {
  const most = 1.05 * mu * G, spin = Math.sqrt((0.75 * most) / 2.02), axis = CAB.rear + o.ahead, turn = o.spin || clamp((u * Math.tan(steer)) / CAB.wheelbase, -spin, spin); // any faster would leave no grip to slow down with
  out.swing = clamp((turn - w) * 14, -16 * mu, 16 * mu);
  let f: number, r: number;
  if (o.spin) { f = (o.speed - u) * 12 - w * v; r = -(v + w * axis) * 12 - out.swing * axis + w * u; } // sliding: the road drags straight against the way it is going, so it does not wander across the street
  else { f = clamp((o.speed - u) * 8, -most, 0.75 * most) - w * v; r = clamp(-(v + w * axis) * 16 - out.swing * axis, -2 * most, 2 * most) + w * u; }
  const all = Math.hypot(f, r); if (all > most) { f *= most / all; r *= most / all; }
  out.along = f; out.across = r; return out;
}

/** A cab in somebody's head: flat road, no springs. */
export interface Ghost { x: number; z: number; heading: number; u: number; v: number; yaw: number; steer: number }
/** How fast the front wheels are thrown over, radians a second. */
export const THROW = 7.5;
const push: Push = { along: 0, across: 0, swing: 0 };
/** Moves it on by one tick, just as `Cab` would. */
export function imagine(g: Ghost, o: Readonly<SavoyOrders>, mu: number, dt: number): void {
  g.steer += clamp((o.steer - g.steer) * (1 - Math.exp(-dt / 0.028)), -THROW * dt, THROW * dt);
  const p = rails(g.u, g.v, g.yaw, g.steer, o, mu, push), sh = Math.sin(g.heading), ch = Math.cos(g.heading), du = (p.along + g.yaw * g.v) * dt, dv = (p.across - g.yaw * g.u) * dt;
  g.u += du; g.v += dv; g.yaw += p.swing * dt; g.heading += g.yaw * dt; g.x += (g.u * sh + g.v * ch) * dt; g.z += (-g.u * ch + g.v * sh) * dt;
}
