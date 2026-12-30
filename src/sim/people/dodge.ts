import { Surface, wrapAngle, type GroundHit } from '../../contracts';
import { clamp } from '../traffic/geom';
import { FOOT, type Level } from './feet';
import { Do, Job, type Person } from './person';
import type { Scene, Walk } from './walk';

/** Half length and half width of the player's cab, bumpers and mirrors included. */ export const CAB_HL = 2.5, CAB_HW = 0.98;
/** Moments ahead that people imagine, and seconds between them. */ const LOOKS = 20, STEP = 0.08;
/** Someone whose middle is closer to a moving vehicle than the first at the end of a tick is moved off to the second. */ const TOUCH = 0.05, SKIN = 0.07;
/** Ways to jump, as angles off straight sideways, best first. */ const ANGLES = [0, 0.4, -0.4, 0.85, -0.85, 1.3, -1.3];
/** How far through a leap at `u`, both 0 to 1: the push is at the start, and it is half as fast again as the average. */ export const leap = (u: number): number => (u >= 1 ? 1 : 1 - (1 - u) * Math.sqrt(1 - u));
/** Top speeds of a leap, m/s: as easy as there is time for. */ const EFFORT = [4.4, 6, 8.5];
const MAX_NEAR = 512;

/**
 * Nobody is ever run over. People work out where a vehicle is going, get clear in time, pick themselves up and tell the driver
 * about it. If a vehicle does something nobody could foresee, `settle` moves them out from under it before the tick ends.
 */
export class Dodge {
  /** Where the threat will be at each moment: middle, and direction as sine and minus cosine. */
  private readonly px = new Float64Array(LOOKS); private readonly pz = new Float64Array(LOOKS); private readonly ps = new Float64Array(LOOKS); private readonly pc = new Float64Array(LOOKS); private hl = CAB_HL; private hw = CAB_HW; private looks = LOOKS; /** Half of what it covers between two of those moments, so nothing slips through between them, and the room to leave beside it: more when it is out of control. */ private gap = 0; private wide = 0.32;
  private readonly list = new Int32Array(MAX_NEAR); private lastV = 0; private brakes = 0; private lastA = 0; private bend = 0; private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 };
  /** Vehicles last tick by index: id, place, heading and speed, to see how each is really moving. */
  private readonly vid = new Int32Array(512).fill(-1); private readonly vx = new Float64Array(512); private readonly vz = new Float64Array(512); private readonly vh = new Float64Array(512); private readonly vv = new Float64Array(512);
  /** Boxes near someone being moved: x, z, sine, minus cosine, half length, half width. */ private readonly boxes = new Float64Array(6 * 24); private nb = 0;
  /** The best leap found: direction, distance, seconds, and whether it is safe. */ private ex = 0; private ez = 0; private ed = 0; private et = 0; private safe = false;
  /** For the tests and the report: times someone had to be moved by hand, and the furthest. */ shoves = 0; furthest = 0; private now = 0;

  constructor(private readonly sc: Scene, private readonly walk: Walk) {}

  // ---- Seeing it coming ----

  /** `bend` is how fast its path is turning and `spin` how fast its body is: not the same thing in a slide. */
  private foresee(x: number, z: number, h: number, vx: number, vz: number, bend: number, spin: number, slow: number, hl: number, hw: number, looks: number): void {
    const v = Math.hypot(vx, vz), most = 9 / Math.max(1, v), side = Math.abs(vx * Math.cos(h) + vz * Math.sin(h)) / Math.max(0.5, v); bend = clamp(bend, -most, most);
    this.hl = hl; this.hw = hw; this.looks = looks; this.gap = v * STEP * 0.5; this.wide = 0.32 + Math.min(0.6, Math.abs(spin) * 0.25 + (v > 3 ? side * 0.3 : 0)); let a = Math.atan2(vx, -vz), u = v;
    for (let k = 0; k < looks; k++) { this.px[k] = x; this.pz[k] = z; this.ps[k] = Math.sin(h); this.pc[k] = -Math.cos(h); a += bend * STEP; h += spin * STEP; u = Math.max(0, u - slow * STEP); x += Math.sin(a) * u * STEP; z -= Math.cos(a) * u * STEP; }
  }

  /** First of those moments at which someone here, walking like this, is within `air` of it, or -1. */
  private meets(x: number, z: number, vx: number, vz: number, air: number): number {
    const { px, pz, ps, pc } = this, l = this.hl + air + this.gap, w = this.hw + air;
    for (let k = 0; k < this.looks; k++) { const dx = x + vx * k * STEP - px[k], dz = z + vz * k * STEP - pz[k], a = dx * ps[k] + dz * pc[k]; if (a > l || a < -l) continue; const b = dz * ps[k] - dx * pc[k]; if (b < w && b > -w) return k; }
    return -1;
  }

  /** Looks for the nearest place to leap to that is free, stays free, and can be reached in time. */
  private escape(p: Person, first: number, foe: number): void {
    const { feet, grid, people, road, vbuf } = this.sc, { px, pz, ps, pc } = this, k0 = Math.min(first, this.looks - 1), dx = p.x - px[k0], dz = p.z - pz[k0];
    // Sideways to the way it is going, starting with the side they are already on.
    const kn = Math.min(this.looks - 1, k0 + 2), kb = Math.max(0, kn - 3); let mx = px[kn] - px[kb], mz = pz[kn] - pz[kb], l = Math.hypot(mx, mz); if (l < 0.05) { mx = ps[k0]; mz = pc[k0]; l = 1; } mx /= l; mz /= l;
    const across = -dx * mz + dz * mx, near = across > 0 || (across === 0 && p.id & 1) ? 1 : -1, luck = ((p.id * 7919) % 97) / 97; let best = Infinity; this.safe = false; this.ed = 0;
    this.nb = 0; for (let i = 0, n = road.near(p.x, p.z, 9, vbuf); i < n; i++) { const o = road.vehicles[vbuf[i]]; if (o.id !== foe && Math.abs(o.y - p.y) < 2.3) this.box(o.x, o.z, o.heading, o.length / 2, o.width / 2); }
    for (const side of [near, -near]) for (let n = 0; n < ANGLES.length; n++) {
      const t = ANGLES[n] * (luck > 0.5 ? 1 : -1), c = Math.cos(t), s = Math.sin(t), ax = side * (-mz * c) + mx * s, az = side * (mx * c) + mz * s;
      let cost = Math.abs(ANGLES[n]) * 0.35 + (side === near ? 0 : 0.35), over = false; if (cost >= best && this.safe) continue;
      for (let d = 0.25; d <= 6.5; d += 0.25) {
        const x = p.x + ax * d, z = p.z + az * d; if (feet.at(x, z, p.level)) break; if (this.inside(x, z, 0.1) >= 0) { if (!over) cost += 2.5; over = true; continue; } if (d < 0.5) continue; // over a bonnet if it has to be
        let T = 0, hit = 0;
        for (const top of EFFORT) { T = clamp((1.5 * d) / top, 0.28, 1.15); hit = this.looks; for (let k = 1; k < this.looks; k++) { const e = leap((k * STEP) / T) * d, air = k * STEP < T ? 0.12 : this.wide, ox = p.x + ax * e - px[k], oz = p.z + az * e - pz[k], a = ox * ps[k] + oz * pc[k], b = oz * ps[k] - ox * pc[k]; if (a < this.hl + air + this.gap && a > -this.hl - air - this.gap && b < this.hw + air && b > -this.hw - air) { hit = k; break; } } if (hit === this.looks) break; }
        const ok = hit === this.looks; if (!ok && this.safe) continue;
        let total = cost + d + (1.5 * d) / T * 0.1 + (ok ? 0 : 20 - hit); if (total >= best && ok === this.safe) { if (ok) break; continue; }
        if (ok) { // room there, and nothing else about to be?
          if (feet.under(x, z, p.level) !== FOOT) total += p.doing === Do.Cross || p.was === Do.Cross ? 0.2 : 0.7;
          const m = grid.near(x, z, 0.6, this.sc.buf); for (let i = 0; i < m; i++) if (people[this.sc.buf[i]] !== p) { total += 0.4; break; }
          if (this.inTraffic(x, z, p.y)) total += 3;
        }
        if (total < best || (ok && !this.safe)) { best = total; this.safe = ok; this.ex = ax; this.ez = az; this.ed = d; this.et = T; }
        if (ok) break;
      }
    }
  }

  /** Is this spot in another vehicle, or just in front of one? */
  private inTraffic(x: number, z: number, y: number): boolean {
    const { road, vbuf } = this.sc, n = road.near(x, z, 9, vbuf);
    for (let i = 0; i < n; i++) { const o = road.vehicles[vbuf[i]]; if (Math.abs(o.y - y) > 2.5) continue; const s = Math.sin(o.heading), c = -Math.cos(o.heading), dx = x - o.x, dz = z - o.z, a = dx * s + dz * c, b = dz * s - dx * c; if (Math.abs(b) < o.width / 2 + 0.35 && a > -o.length / 2 - 0.35 && a < o.length / 2 + 0.35 + o.speed * 0.9) return true; }
    return false;
  }

  // ---- Jumping ----

  /** Whoever is in the path of the threat laid out in `foresee` gets clear of it. `late` is how many seconds' warning they need. */
  private warn(p: Person, foe: number, v: number, late: number, ashore: boolean): void {
    if (p.doing === Do.Dive || p.doing === Do.Flinch) { // on the move already: is the landing still good?
      if (p.t < 0.08) return; const { px, pz, ps, pc } = this; let k = Math.max(1, Math.ceil((p.jumpFor - p.t) / STEP));
      for (; k < this.looks; k++) { const dx = p.lx - px[k], dz = p.lz - pz[k], a = dx * ps[k] + dz * pc[k], b = dz * ps[k] - dx * pc[k]; if (a < this.hl + 0.12 + this.gap && a > -this.hl - 0.12 - this.gap && b < this.hw + 0.12 && b > -this.hw - 0.12) break; }
      if (k < this.looks) { this.escape(p, k, foe); if (this.ed) this.start(p, foe, v >= 4 || p.doing === Do.Dive, v); } return;
    }
    const still = p.speed < 0.3, k = this.meets(p.x, p.z, p.vx, p.vz, 0.14); let t = k * STEP;
    if (k < 0 || t > late) {
      // Not going to hit, but close enough to feel the draught.
      if (!still || p.scared || v < 1.6 || p.job === Job.Game && v < 4) return; const j = this.meets(p.x, p.z, 0, 0, 0.4); if (j < 0 || j * STEP > Math.min(0.6, late)) return; t = j * STEP;
      this.escape(p, j, foe); if (!this.safe || this.ed > 0.9) return; this.start(p, foe, false, v); return;
    }
    this.escape(p, k, foe); if (!this.ed) return; // nowhere at all: `settle` deals with it
    this.start(p, foe, !((v < 4 && this.ed < 2.6 && t > this.ed / 2.4 - 0.1) || (this.ed < 0.6 && t > 0.2 && !ashore)), v);
  }

  private start(p: Person, foe: number, dive: boolean, v: number): void {
    if (!p.scared) { p.was = p.doing === Do.Go ? p.then : p.doing; const back = p.doing === Do.Go; p.bx = back ? p.tx : p.x; p.bz = back ? p.tz : p.z; p.bh = back ? p.th : p.face; p.flags = p.hailing ? 1 : 0; p.angry = false; }
    p.hailing = false; p.begin(dive ? Do.Dive : Do.Flinch); p.jx = this.ex; p.jz = this.ez; p.jump = this.ed; p.jumped = 0; p.jumpFor = dive ? this.et : Math.max(0.3, this.ed / 2.4); p.lx = p.x + this.ex * this.ed; p.lz = p.z + this.ez * this.ed;
    p.wx = p.wz = 0; p.foe = foe; p.angry ||= dive || (v > 2.4 && p.temper > 0.3 && (p.was !== Do.Walk || p.temper > 0.7));
    if (dive) { p.face = Math.atan2(this.ex, -this.ez); p.show('dive', true); } else { this.faceFoe(p); if (p.anim !== 'umbrella' && p.anim !== 'drunk') p.show('walk', true); }
    if (foe === 0 && p.calm <= 0) this.sc.host.emit('pedScared', { ped: p.id }); p.calm = 5;
  }

  private faceFoe(p: Person): void { let x = this.sc.host.cab.x, z = this.sc.host.cab.z; if (p.foe) { const o = this.sc.road.vehicles.find((q) => q.id === p.foe); if (!o) return; x = o.x; z = o.z; } p.face = Math.atan2(x - p.x, p.z - z); }

  /** Moves a fright on: up in the air, on the ground, up again, a word with the driver, and back to whatever it was. */
  recover(p: Person): void {
    if (p.doing === Do.Dive) { if (p.t < Math.max(p.jumpFor, 0.5)) return; p.begin(Do.Down); p.left = p.jump > 1.2 ? 0.55 + 0.6 * p.temper : 0.15; if (p.jump > 1.2) p.show('fall', true); this.sc.host.map.ground(p.x, p.z, p.y, this.hit); p.ground = this.hit.y; return; }
    if (p.doing === Do.Down) { if (p.t > p.left) p.show(p.up ? 'umbrella' : 'idle'); if (p.t > p.left * 0.5) this.faceFoe(p); if (p.t > p.left + 0.5) this.fist(p); return; }
    if (p.doing === Do.Flinch) { if (p.t >= p.jumpFor) { if (p.angry) this.fist(p); else this.resume(p); } return; }
    if (p.doing === Do.Fist) { this.faceFoe(p); if (p.shown >= 0.5) p.show('fist'); if (p.t > p.left) this.resume(p); }
  }
  private fist(p: Person): void { p.begin(Do.Fist); p.left = 1.3 + 1.6 * p.temper; p.show('fist', true); this.faceFoe(p); }

  private resume(p: Person): void {
    const { cab } = this.sc.host; p.hailing = (p.flags & 1) !== 0; p.flags = 0; p.stuck = 0; const was = p.was; p.was = Do.Walk;
    if (was === Do.Walk || was === Do.Door) { p.begin(Do.Walk); p.planned = false; p.exit = null; p.door = -1; if (p.over) this.walk.leaveRoad(p); if (!p.way || p.way.kind === 'over') p.way = null; }
    else if (was === Do.Cross) { const o = p.over; if (o) this.walk.setOut(p, o, p.dir > 0 ? 0 : 1); else { p.begin(Do.Walk); p.way = null; } }
    else if (was === Do.Kerb) p.begin(Do.Kerb);
    else if (Math.abs(p.bx - cab.x) + Math.abs(p.bz - cab.z) < 4.5 && this.covered(p.bx, p.bz)) { p.begin(Do.Stand); p.wx = p.wz = 0; } // the cab is standing on their spot
    else { p.begin(Do.Go); p.tx = p.bx; p.tz = p.bz; p.th = p.bh; p.then = Do.Stand; }
  }
  /** Would someone appearing here be in the way of the player? */
  inPath(x: number, z: number): boolean { const { cab } = this.sc.host, v = Math.hypot(cab.vx, cab.vz); if (v < 1) return this.covered(x, z); const dx = x - cab.x, dz = z - cab.z, on = (dx * cab.vx + dz * cab.vz) / v; return on > -4 && on < 6 + v * 1.8 && Math.abs(dz * cab.vx - dx * cab.vz) / v < 2.6 + on * 0.06; }
  /** Is the player's cab on or against this spot? */
  covered(x: number, z: number): boolean { const { cab } = this.sc.host, s = Math.sin(cab.heading), c = -Math.cos(cab.heading), dx = x - cab.x, dz = z - cab.z; return Math.abs(dx * s + dz * c) < CAB_HL + 0.35 && Math.abs(dz * s - dx * c) < CAB_HW + 0.35; }

  // ---- Every tick ----

  /** Before anyone moves: who needs to jump? */
  look(dt: number): void {
    const { host, grid, people, road } = this.sc, { cab } = host, v = Math.hypot(cab.vx, cab.vz), { list } = this;
    this.brakes += (clamp((this.lastV - v) / dt, 0, 11) - this.brakes) * 0.2; this.lastV = v;
    const a = Math.atan2(cab.vx, -cab.vz); if (v > 1) this.bend += (clamp(wrapAngle(a - this.lastA) / dt, -3, 3) - this.bend) * 0.3; else this.bend = cab.yawRate; this.lastA = a;
    if (v > 0.35 || Math.abs(cab.yawRate) > 0.08) {
      const n = grid.near(cab.x + cab.vx * 0.6, cab.z + cab.vz * 0.6, v * 0.62 + 4.5, list), g = cab.surface, ashore = g === Surface.Pavement || g === Surface.Plaza || g === Surface.Grass || g === Surface.Gravel;
      if (n) {
        this.foresee(cab.x, cab.z, cab.heading, cab.vx, cab.vz, this.bend, cab.yawRate, this.brakes * 0.85, CAB_HL, CAB_HW, LOOKS);
        const side = Math.abs(cab.vx * Math.cos(cab.heading) + cab.vz * Math.sin(cab.heading)), wild = cab.slip > 0.45 || side > 2.5 || Math.abs(cab.yawRate) * v > 11, base = v < 4 ? 0.5 : ashore || wild ? 1.12 + 0.35 * Math.min(1, side / v) : 0.62;
        for (let i = 0; i < n; i++) { const p = people[list[i]]; if (Math.abs(p.y - cab.y) > 2.3) continue; this.warn(p, 0, v, base + (p.doing === Do.Cross ? 0.25 : 0) + (p.temper - 0.5) * 0.12 - (p.drunk ? 0.14 : 0), ashore); }
      }
    }
    // The rest of the traffic: drivers stop for people, so this is for when one has been hit, or has nowhere to go.
    const all = road.vehicles, m = Math.min(all.length, this.vid.length);
    for (let i = 0; i < m; i++) {
      const o = all[i], known = this.vid[i] === o.id, vx = known ? (o.x - this.vx[i]) / dt : Math.sin(o.heading) * o.speed, vz = known ? (o.z - this.vz[i]) / dt : -Math.cos(o.heading) * o.speed; let turn = known ? o.heading - this.vh[i] : 0; if (turn > Math.PI) turn -= 2 * Math.PI; else if (turn < -Math.PI) turn += 2 * Math.PI;
      const u = Math.min(45, Math.hypot(vx, vz)), slow = known ? clamp((this.vv[i] - u) / dt, 0, 9) : 0; this.vid[i] = o.id; this.vx[i] = o.x; this.vz[i] = o.z; this.vh[i] = o.heading; this.vv[i] = u;
      if (u < 0.6) continue; const n = grid.near(o.x + vx * 0.25, o.z + vz * 0.25, u * 0.27 + o.length / 2 + 0.8, list); if (!n) continue;
      let ready = false; const s = Math.sin(o.heading), c = -Math.cos(o.heading), wide = o.width / 2 + 0.5 + Math.abs(turn / dt) * 1.2 + Math.abs(vz * s - vx * c) * 0.5;
      for (let k = 0; k < n; k++) { const p = people[list[k]]; if (Math.abs(p.y - o.y) > 2.3 || Math.abs((p.z - o.z) * s - (p.x - o.x) * c) > wide + Math.hypot(p.vx, p.vz) * 0.4) continue; if (!ready) { ready = true; this.foresee(o.x, o.z, o.heading, vx, vz, turn / dt, turn / dt, slow, o.length / 2, o.width / 2, 7); } this.warn(p, o.id, u, 0.44, false); }
    }
  }

  private box(x: number, z: number, h: number, hl: number, hw: number): void { const b = this.boxes, k = this.nb * 6; if (k + 6 > b.length) return; b[k] = x; b[k + 1] = z; b[k + 2] = Math.sin(h); b[k + 3] = -Math.cos(h); b[k + 4] = hl; b[k + 5] = hw; this.nb++; }
  private inside(x: number, z: number, air: number): number { const b = this.boxes; for (let i = 0; i < this.nb; i++) { const k = i * 6, dx = x - b[k], dz = z - b[k + 1]; if (Math.abs(dx * b[k + 2] + dz * b[k + 3]) < b[k + 4] + air && Math.abs(dz * b[k + 2] - dx * b[k + 3]) < b[k + 5] + air) return i; } return -1; }

  /** Moves someone to the nearest place that is not in a vehicle and not in anything solid. */
  private shove(p: Person): void {
    const { host: { cab }, road, feet, vbuf } = this.sc; this.nb = 0; if (Math.abs(cab.y - p.y) < 2.3) this.box(cab.x, cab.z, cab.heading, CAB_HL, CAB_HW);
    const m = road.near(p.x, p.z, 16, vbuf); for (let i = 0; i < m; i++) { const o = road.vehicles[vbuf[i]]; if (Math.abs(o.y - p.y) < 2.3) this.box(o.x, o.z, o.heading, o.length / 2, o.width / 2); }
    const j = this.inside(p.x, p.z, TOUCH); if (j < 0) return; const b = this.boxes, k = j * 6, s = b[k + 2], c = b[k + 3], dx = p.x - b[k], dz = p.z - b[k + 1], a = dx * s + dz * c, w = dz * s - dx * c, level: Level = p.level;
    let best = Infinity, bx = p.x, bz = p.z; const speed = j === 0 ? Math.hypot(cab.vx, cab.vz) : 0;
    const test = (x: number, z: number, extra: number): void => { const d = Math.hypot(x - p.x, z - p.z) + extra; if (d < best && this.inside(x, z, SKIN * 0.9) < 0 && !feet.at(x, z, level)) { best = d; bx = x; bz = z; } };
    for (const e of [b[k + 5] + SKIN, b[k + 5] + 0.3]) for (const g of [1, -1]) test(b[k] + s * a - c * e * g, b[k + 1] + c * a + s * e * g, 0); // out of either side
    for (const g of [1, -1]) { const e = (b[k + 4] + SKIN) * g; test(b[k] + s * e - c * w, b[k + 1] + c * e + s * w, speed * 0.08); }
    if (best > 1.5) for (let r = 0.3; r < 9 && r < best; r += 0.3) for (let q = 0; q < 16; q++) test(p.x + Math.sin((q * Math.PI) / 8) * r, p.z + Math.cos((q * Math.PI) / 8) * r, 0);
    if (best === Infinity) return; const d = Math.hypot(bx - p.x, bz - p.z); this.shoves++; this.furthest = Math.max(this.furthest, d); p.x = bx; p.z = bz; p.jumped = p.jump; // the rest of the leap is off
    if (p.doing === Do.Dive || p.doing === Do.Flinch) { p.jump = 0; p.jumped = 0; p.lx = bx; p.lz = bz; }
  }

  /** After everyone has moved: whatever happened, nobody is inside a vehicle. */
  settle(): void {
    this.now++; const { host: { cab }, grid, people, road } = this.sc, { list } = this, s = Math.sin(cab.heading), c = -Math.cos(cab.heading), n = grid.near(cab.x, cab.z, 3.6, list);
    for (let i = 0; i < n; i++) { const p = people[list[i]], dx = p.x - cab.x, dz = p.z - cab.z; if (Math.abs(dx * s + dz * c) < CAB_HL + TOUCH && Math.abs(dz * s - dx * c) < CAB_HW + TOUCH && Math.abs(p.y - cab.y) < 2.3) this.shove(p); }
    const all = road.vehicles;
    for (let i = 0; i < all.length; i++) {
      const o = all[i], still = Math.abs(o.speed) < 0.01 && (i >= this.vid.length || this.vv[i] < 0.01), l = o.length / 2, w = o.width / 2, m = grid.near(o.x, o.z, l + w + 0.5, list); if (!m) continue; const os = Math.sin(o.heading), oc = -Math.cos(o.heading);
      for (let k = 0; k < m; k++) { const p = people[list[k]], dx = p.x - o.x, dz = p.z - o.z; if (Math.abs(dx * os + dz * oc) < l + TOUCH && Math.abs(dz * os - dx * oc) < w + TOUCH && Math.abs(p.y - o.y) < 2.3) { if (still) this.bump(p, o.x, o.z, os, oc, l + TOUCH, w + TOUCH); else this.shove(p); } }
    }
  }

  /** Someone who has walked up against a vehicle that is standing still goes along it, not through it. */
  private bump(p: Person, x: number, z: number, s: number, c: number, l: number, w: number): void {
    if (p.doing === Do.Door || p.doing === Do.Dive || p.doing === Do.Flinch || (p.ride && Math.hypot(p.ride.x - p.x, p.ride.z - p.z) < 0.8)) return; const ox = p.ox - x, oz = p.oz - z, a0 = ox * s + oz * c, b0 = oz * s - ox * c, side = Math.abs(b0) > w - 0.02; if (!side && Math.abs(a0) < l - 0.02) return; // it stopped on top of them: they are on their way out
    const a = side ? (p.x - x) * s + (p.z - z) * c : Math.sign(a0) * l, b = side ? Math.sign(b0) * w : (p.z - z) * s - (p.x - x) * c, X = x + s * a - c * b, Z = z + c * a + s * b;
    if (p.held === this.now || this.sc.feet.at(X, Z, p.level)) { p.x = p.ox; p.z = p.oz; p.vx = p.vz = 0; return; } // in a corner between two of them
    p.held = this.now; p.x = X; p.z = Z; const into = side ? p.vz * s - p.vx * c : p.vx * s + p.vz * c; if (side) { p.vx += c * into; p.vz -= s * into; } else { p.vx -= s * into; p.vz -= c * into; }
  }
}
