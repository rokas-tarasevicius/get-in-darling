import type { Ped, PedAnim } from '../../contracts';
import type { KerbCall } from '../traffic/api';
import type { Walker } from '../traffic/net';
import type { Level } from './feet';
import type { Exit, Over, Way } from './way';

/** What someone is doing with their feet. */
export enum Do {
  /** Along a pavement. */ Walk, /** Over the road. */ Cross, /** At the kerb, waiting for a chance to cross. */ Kerb,
  /** Straight to a spot nearby. */ Go, /** Staying put. */ Stand, /** Coming out of, or going into, a door or a vehicle. */ Door,
  /** Leaping clear. */ Dive, /** On the ground, then getting up. */ Down, /** Telling the driver. */ Fist, /** Quick steps out of the way. */ Flinch,
}
/** Why someone is where they are. */
export enum Job { /** On the way somewhere. */ Pass, /** With the crowd at a site. */ Site, /** After a cab. */ Hail, /** Waiting for a bus. */ Bus, /** Told what to do by the game. */ Game }

/** One person: what the rest of the game sees, and what is going on in their head. */
export class Person implements Ped {
  x = 0; y = 0; z = 0; heading = 0; speed = 0; anim: PedAnim = 'idle'; character = ''; phase = 0; hailing = false; /** A child, always at somebody's side. */ underTen = false; /** On a school trip. */ school = false;

  /** Where they were a tick ago. */ ox = 0; oz = 0; /** Velocity, and the velocity they are working towards. */ vx = 0; vz = 0; wx = 0; wz = 0; /** Share of the difference made up each tick. */ quick = 0.09;
  /** Height of the ground here, and the way they want to face. */ ground = 0; face = 0; level: Level = 0; /** Seconds since `anim` changed. */ shown = 9;

  // Nature.
  /** Usual walking speed. */ pace = 1.35; /** 0 waits for an empty road, 1 squeezes through. */ nerve = 0.4; temper = 0.5; /** Place across the pavement, 0 kerb to 1 wall. */ habit = 0.5;
  /** Puts an umbrella up once the share of people with one passes this. */ brolly = 1; up = false; drunk = false; /** Runs in the rain when below the share in a hurry. */ dash = 1; late = false; /** Seconds left of hurrying because somebody hooted. */ hustle = 0;

  // What they are up to.
  doing = Do.Walk; job = Job.Pass; /** Seconds at it, and seconds to go. */ t = 0; left = 0; /** What they do while standing. */ act: PedAnim = 'idle';
  way: Way | null = null; dir: 1 | -1 = 1; s = 0; v = 0; /** Roughly where they are heading, as a unit vector. */ gx = 0; gz = -1;
  /** Decided how to leave this strip: by a crossing, by a door at `door`, or off the end. */ planned = false; exit: Exit | null = null; door = -1; /** The last crossing used. */ past: Over | null = null;
  over: Over | null = null; /** Going only as far as the middle of the road for now: where that is, or -1, and seconds spent there. */ half = -1; paused = 0; readonly walker: Walker; /** Place in the queue at the kerb, or -1. */ slot = -1; /** Going round the end of something standing in the way. */ squeeze = false; /** Where they last were half a metre from, and when: walking for all they are worth and still there is walking on the spot. Then, for this many seconds, the corner of a house does not count. */ sx = 0; sz = 0; since = 0; through = 0; /** Seconds without getting anywhere. */ stuck = 0; /** Seconds of getting on much more slowly than they would like, and until when they walk in the gutter to get past. */ crawl = 0; gutter = 0; /** Times they have had to give up on a way since they last got across a road: after the first any way out will do. */ fed = 0; /** Where they were at the last look at how they are getting on, and when that was. */ mx = 0; mz = 0; mt = -1; /** Side they last stepped to. */ lean = 0; /** Seconds left of going round something they walked into, and the velocity for it. */ nudge = 0; nx = 0; nz = 0;
  /** Whom they are walking with, and how far to that person's wall side they keep. */ lead: Person | null = null; beside = 0; /** How many are walking with them, and their place in the line when there is no room side by side. */ led = 0; rank = 0;
  /** Where they are going or staying, which way to face there, and what to do on arrival. */ tx = 0; tz = 0; th = 0; then = Do.Walk; /** Coming out of a door with a spot to go to. */ bound = false;
  /** Group they stand in, by the number of its site. */ site = -1; seat = -1; /** The vehicle they are getting into. */ ride: KerbCall | null = null; /** Has already put an arm up for a cab once. */ asked = false;

  // Frights.
  /** What they were doing, to go back to it. */ was = Do.Walk; bx = 0; bz = 0; bh = 0; flags = 0;
  /** The leap: direction, distance, seconds, and metres done. */ jx = 0; jz = 0; jump = 0; jumpFor = 0.4; jumped = 0; /** Where it ends. */ lx = 0; lz = 0; /** Whom they are cross with: a vehicle id, or 0 for the player. */ foe = 0; /** Last tick they came up against a standing vehicle. */ held = 0; calm = 0; angry = false;

  /** In the arrays: false once removed. */ live = true; /** Turn to think. */ readonly turn: number;
  constructor(readonly id: number, readonly look: number) { this.turn = id; this.walker = { ped: id, u: 0, dir: 1, speed: 1.35, on: false }; }

  get scared(): boolean { return this.doing >= Do.Dive; }
  /** Changes what they are seen doing, but not more than about twice a second unless it cannot wait. */
  show(a: PedAnim, now = false): void { if (a !== this.anim && (now || this.shown >= 0.5)) { this.anim = a; this.shown = 0; } }
  begin(d: Do): void { this.doing = d; this.t = 0; }
}
