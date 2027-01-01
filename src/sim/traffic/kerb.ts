import type { Lane, Ped, VehicleKind } from '../../contracts';
import { createRng } from '../rng';
import type { KerbCall } from './api';
import type { Car, Halt } from './car';
import { leads, trails, type Driver, type Scene } from './drive';
import { along, clamp } from './geom';
import type { Seg } from './net';
import { EASE, PATIENCE, PULL_IN, STAND } from './kinds';
import { hash01 } from './rng';

class Call implements KerbCall {
  open = false; done = false; rank = false; x = 0; z = 0; constructor(readonly vehicle: number, readonly kind: VehicleKind, readonly ped: number, readonly stop: number, public out: number) {}
}
/** Real numbers and where they really go. */
const BUSES = [['38', 'Clapton Pond'], ['19', 'Finsbury Park'], ['14', 'Putney Heath'], ['9', 'Hammersmith'], ['12', 'Dulwich Library'], ['159', 'Streatham'], ['73', 'Stoke Newington'], ['24', 'Pimlico'], ['29', 'Wood Green'], ['176', 'Penge'], ['94', 'Acton Green'], ['88', 'Parliament Hill'], ['55', 'Leyton'], ['139', 'Golders Green'], ['453', 'Deptford Bridge'], ['22', 'Putney Common']];
/** Numbers that run all night. The rest hand over to the N routes. */
const ALL_NIGHT = new Set(['6', '12', '14', '24', '27', '43', '47', '52', '88', '94', '134', '139', '148', '149', '159', '176', '188', '189', '214', '242', '243', '274', '341', '344', '345', '390', '453']);
/** London's own buses. The map also has the coaches, which are not red. */
const LONDON = /^(N?[1-9]\d{0,2}|C\d{1,2}|P\d|SL\d+|BL1)$/;
/** What only coach companies call a place in London, or the end of the line. A number that goes there, and to no ordinary station either, is the coach to Bath. */
const COACH = /^London,? Victoria|Eurotunnel|Coach Station \(|Green Line/;
/** One direction of a bus route as directed edges, with its stops. */
export interface BusLine { ref: string; to: string; night: boolean; way: number[]; stops: { at: number; lane: number; s: number; id: number }[] }

/** Everything that stops at the kerb: buses at their stops, cabs with their fares, vans that will only be a minute. */
export class Kerb {
  readonly calls: Call[] = []; readonly lines: BusLine[] = [];
  /** Which bus lines run over a directed edge, and how far along the line that is. */ readonly served = new Map<number, [number, number][]>();
  /** People someone is already on the way to. */ private readonly claimed = new Map<number, number>();

  constructor(private readonly sc: Scene, private readonly driver: Driver) {
    const { net } = sc, stops = sc.host.map.busStops ?? [], kerbs = new Map<number, typeof stops>(); for (const s of stops) { const d = s.edge * 2 + (s.dir === 1 ? 0 : 1), l = kerbs.get(d); if (l) l.push(s); else kerbs.set(d, [s]); }
    const routes = sc.host.map.busRoutes ?? [], coaches = new Set(routes.filter((r) => COACH.test(r.to) && !routes.some((q) => q.ref === r.ref && !COACH.test(q.to) && q.to.includes('Station'))).map((r) => r.ref));
    for (const r of routes) {
      if (!LONDON.test(r.ref) || coaches.has(r.ref) || COACH.test(r.to)) continue;
      // Real route data has holes. Keep each unbroken run of three edges or more.
      let run: number[] = []; const end = (): void => { while (run.length && !net.lanesOf(run[run.length - 1]).some((l) => l.links.some((k) => k.cab && k.turn !== 'uturn'))) run.pop(); /* not into a stub with no way out of it */ if (run.length >= 3) this.addLine(r.ref, r.to, r.night, run, this.callsAt(r.ref, run, new Set(r.stops), kerbs)); run = []; };
      for (const s of r.steps) { const d = s.edge * 2 + (s.dir === 1 ? 0 : 1); if (run.length && !this.joined(run[run.length - 1], d)) end(); if (net.allows(d, true)) run.push(d); }
      end();
    }
  }
  /** Where a bus stops: everywhere its timetable says, and otherwise every few hundred metres, not every route at the same post. */
  private callsAt<T extends { id: number; edge: number; t: number }>(ref: string, way: number[], listed: Set<number>, kerbs: Map<number, T[]>): T[] {
    const { edges } = this.sc.net.graph, salt = [...ref].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7), all: { stop: T; m: number; order: number }[] = []; let m = 0;
    for (const d of way) { const e = edges[d >> 1]; for (const s of kerbs.get(d) ?? []) all.push({ stop: s, m: m + (d & 1 ? e.length - s.t : s.t), order: listed.has(s.id) ? -1 : hash01(s.id, salt) }); m += e.length; }
    const out: typeof all = []; for (const q of all.sort((a, b) => a.order - b.order)) if (q.order < 0 || out.every((o) => Math.abs(o.m - q.m) > 190)) out.push(q); return out.map((q) => q.stop);
  }
  /** Is this one out at this time of day? */
  running(line: BusLine, minutes: number): boolean { return line.ref[0] === 'N' ? minutes > 1425 || minutes < 330 : ALL_NIGHT.has(line.ref) || !line.night && (minutes > 300 || minutes < 45) || (line.night && line.ref[0] !== 'N'); }
  /** London without its bus routes is not London: real numbers on plausible ways down the main roads, for maps that only have the stops. */
  invent(): void {
    if (this.lines.length || !this.sc.host.map.busStops?.length) return;
    const { net, router } = this.sc, g = net.graph, rng = createRng(4711), stops = this.sc.host.map.busStops, ends: number[] = [];
    g.edges.forEach((e, i) => { if ((e.cls === 'primary' || e.cls === 'trunk' || e.cls === 'secondary') && e.length > 30 && e.width > 6) for (const d of [i * 2, i * 2 + 1]) if (net.allows(d, true) && !net.deadEnd(d, true) && net.lanesOf(d).length) ends.push(d); });
    if (ends.length < 4) return;
    const at = (l: number): number[] => { const p = g.lanes[l].line ?? g.lanes[l].pts; return [p[0], p[2]]; }, size = Math.max(this.sc.host.map.bounds.maxX - this.sc.host.map.bounds.minX, 600), used = new Map<number, number>();
    for (const [ref, to] of BUSES) for (let tries = 0; tries < 3; tries++) {
      const a = net.lanesOf(rng.pick(ends))[0].id, [ax, az] = at(a); router.find(a, -1, 'big', true, 9000);
      // The far end that takes it past the most stops on roads the other lines have not had yet.
      let best: number[] | null = null, score = 2.5;
      for (let k = 0; k < 24; k++) {
        const l = net.lanesOf(rng.pick(ends))[0].id, [bx, bz] = at(l), far = Math.hypot(ax - bx, az - bz); if (far < Math.min(1200, size * 0.4)) continue; const r = router.found(l); if (!r) continue;
        const on = new Set(r.map((q) => net.dirId(g.lanes[q]))), n = stops.reduce((c, q) => { const d = q.edge * 2 + (q.dir === 1 ? 0 : 1); return on.has(d) ? c + 1 / (1 + (used.get(d) ?? 0)) : c; }, 0);
        if (n > score && !r.some((q) => net.narrow(q))) { score = n; best = r; }
      }
      if (!best) continue; const way: number[] = []; for (const l of best) { const d = net.dirId(g.lanes[l]); if (way[way.length - 1] !== d) way.push(d); } if (way.length < 6) continue;
      const on = new Set(way), calls = stops.filter((q) => on.has(q.edge * 2 + (q.dir === 1 ? 0 : 1))); for (const q of calls) { const d = q.edge * 2 + (q.dir === 1 ? 0 : 1); used.set(d, (used.get(d) ?? 0) + 1); }
      this.addLine(ref, to, true, way, calls); break;
    }
  }
  /** The part of a real route that a bus to be followed can take from here to the end of the line it was given: which one, and its directed edges. Null if none goes there. */
  runs(label: string, from: { x: number; z: number }, to: Float32Array): { line: number; way: number[] } | null {
    const { net } = this.sc, ref = label.split(' ')[0], n = to.length, mid = (d: number, x: number, z: number): number => { const e = net.edgeOf(d), p = e.line ?? e.pts; let best = Infinity; for (let i = 0; i + 3 < p.length; i += 3) { const dx = p[i + 3] - p[i], dz = p[i + 5] - p[i + 2], u = clamp(((x - p[i]) * dx + (z - p[i + 2]) * dz) / Math.max(1e-6, dx * dx + dz * dz), 0, 1); best = Math.min(best, Math.hypot(p[i] + dx * u - x, p[i + 2] + dz * u - z)); } return best; };
    for (let k = 0; k < this.lines.length; k++) {
      const { way } = this.lines[k]; if (this.lines[k].ref !== ref) continue; let a = -1, b = -1, near = 60, far = 45;
      way.forEach((d, i) => { const e = mid(d, from.x, from.z); if (e < near) { near = e; a = i; } }); if (a < 0) continue;
      way.forEach((d, i) => { const e = i < a ? Infinity : mid(d, to[n - 3], to[n - 1]); if (e < far) { far = e; b = i; } }); if (b > a) return { line: k, way: way.slice(a, b + 1) };
    }
    return null;
  }
  private joined(a: number, b: number): boolean { const { net } = this.sc; for (let k = net.hopAt[a]; k < net.hopAt[a + 1]; k++) if (net.hopTo[k] === b && net.hopFlags[k] & 1) return true; return false; }
  addLine(ref: string, to: string, night: boolean, way: number[], stops: { id: number; edge: number; dir: 1 | -1; x: number; z: number }[]): void {
    const { net } = this.sc, line: BusLine = { ref, to, night, way: [...way], stops: [] }, i = this.lines.length;
    for (const s of stops) { const d = s.edge * 2 + (s.dir === 1 ? 0 : 1), at = way.indexOf(d), l = net.lanesOf(d)[0]; if (at < 0 || !l) continue; const on = along(l.line ?? l.pts, s.x, s.z); if (on > 14 && on < l.length - 2) line.stops.push({ at, lane: l.id, s: on + 0.8, id: s.id }); }
    line.stops.sort((a, b) => a.at - b.at || a.s - b.s); this.lines.push(line);
    way.forEach((d, at) => { const l = this.served.get(d); if (l) l.push([i, at]); else this.served.set(d, [[i, at]]); });
  }

  /** Called when a driver has thought. Decides whether to stop somewhere ahead. */
  plan(c: Car): void {
    if (c.script?.lead !== undefined && !c.script.done && !c.halt) { if (c.busRoute >= 0) this.busStop(c); if (!c.halt) this.lookBack(c); return; }
    if (c.halt || c.script || c.want || c.passing) return;
    if (c.busRoute >= 0) this.busStop(c);
    else if (c.rest <= 0 && !c.siren && !leads(c, this.sc.host.cab, 110)) { // not right in front of the player, if it can wait
      if (c.kind === 'cab') this.fare(c);
      else if ((c.kind === 'van' || c.kind === 'luton' || c.kind === 'lorry') && this.sc.rng.chance(0.0011)) this.pullIn(c, 'delivery', 18 + this.sc.rng() * 70, 0, 20);
    }
  }

  /** Somebody the player is following has lost sight of them: it pulls in where there is room, hazard lights on. Where there is none it stands in the road for a while, but it has less patience for that, with everybody else behind it. */
  private lookBack(c: Car): void {
    const me = c.script!, far = trails(c, this.sc.host.cab); if (far < EASE) me.lead = Math.min(PATIENCE, me.lead! + 0.1); if (me.lead! <= 0 || c.passing || c.want || far < PULL_IN || this.pullIn(c, 'delivery', me.lead!, 0, 5)) return;
    if (far > STAND && c.plan[0].lane && !this.driver.heldUp(c)) { me.lead! -= 0.4; c.slow = 0; c.slowFor = 0.3; }
  }

  private busStop(c: Car): void {
    const { net } = this.sc, line = this.lines[c.busRoute], next = line.stops[c.busStop]; if (!next) return;
    const here = c.plan[0].lane, at = here ? line.way.indexOf(net.dirId(here)) : -1;
    if (at > next.at || (at === next.at && c.s + c.nose > next.s + 1)) { c.busStop++; return; }
    if (at === next.at && here!.id !== next.lane) { if (here!.left >= 0 && c.s < next.s - 12) { c.want = net.lane(here!.left); c.wantFor = 0; c.wantWhy = 'turn'; } return; }
    const seg = c.plan.find((p) => p.lane?.id === next.lane); if (!seg || this.driver.distTo(c, seg, next.s) > 75) return;
    this.halt(c, { seg, s: next.s, stay: leads(c, this.sc.host.cab, 90) ? 4 + this.sc.rng() * 4 : 7 + this.sc.rng() * 11, kind: 'bus', ref: next.id, stopped: false }, 0, next.id, this.sc.rng.int(0, 5)); c.busStop++;
  }

  private halt(c: Car, h: Halt, ped: number, stop: number, out: number): void { c.halt = h; if (h.kind !== 'delivery' && h.kind !== 'think' && h.kind !== 'rank') this.calls.push(new Call(c.id, c.kind, ped, stop, out)); }

  /** A place to stop on the lane it is on now, at least `from` metres on, clear of junctions, crossings and bus stops. */
  private spot(c: Car, from: number, upto = 45): { seg: Seg; s: number } | null {
    const seg = c.plan[0], l = seg.lane; if (!l || l.left >= 0 || l.kind === 'bus') return null;
    const s = c.s + c.nose + Math.max(from, (c.speed * c.speed) / 2.4 + 4); if (s > c.s + c.nose + upto || s > seg.len - 14 || s < c.length + 9) return null;
    for (const k of seg.cuts) if (s > k.s - 6 && s - c.length < k.s + 4) return null;
    for (const line of this.served.get(this.sc.net.dirId(l)) ?? []) for (const q of this.lines[line[0]].stops) if (q.lane === l.id && Math.abs(q.s - s + 5) < 16) return null;
    // Not behind or into something that is standing there already.
    const p = seg.path.at(s, { x: 0, y: 0, z: 0, h: 0, i: 0 }), cab = this.sc.host.cab; if (Math.hypot(cab.x - p.x, cab.z - p.z) < 16 || this.sc.cars.some((o) => o !== c && o.speed < 0.5 && Math.hypot(o.x - p.x, o.z - p.z) < 13)) return null;
    // Someone has to be able to get by.
    return seg.free(-1, s - c.length - 1, s + 1) + seg.free(1, s - c.length - 1, s + 1) - c.width - 0.3 > 2.35 ? { seg, s } : null;
  }
  private pullIn(c: Car, kind: Halt['kind'], stay: number, out: number, from: number): boolean { const p = this.spot(c, from); if (!p) return false; this.halt(c, { ...p, stay, kind, ref: 0, stopped: false }, 0, -1, out); return true; }

  /** The first cab of a rank gets the first of the people waiting for one. */
  collect(c: Car): void { this.halt(c, { ...c.halt!, stay: 28, kind: 'pickup', ref: 0, stopped: true }, 0, -1, 0); this.calls[this.calls.length - 1].rank = true; }

  /** Let the passenger out right here, at the end of the road. */
  letOut(c: Car): void { const seg = c.plan[0]; this.halt(c, { seg, s: c.s + c.nose, stay: 8, kind: 'dropoff', ref: 0, stopped: true }, 0, -1, 1); }

  // ---- Fares ----

  private fare(c: Car): void {
    if (c.occupied) { if (c.trip <= 0 && this.pullIn(c, 'dropoff', 9, this.sc.rng.int(1, 2), 14)) c.trip = 0; return; }
    const wants = (p: Ped): boolean => p.hailing && !this.claimed.has(p.id);
    const seg = c.plan[0]; if (!seg.lane || seg.lane.left >= 0) return;
    let best: Ped | null = null, at = 0;
    for (const p of this.sc.peds) {
      if (!wants(p) || Math.abs(p.x - c.x) > 60 || Math.abs(p.z - c.z) > 60 || Math.abs(p.y - c.y) > 3) continue;
      const s = seg.path.project(p.x, p.z, c.s + 20, 20, 40), lat = seg.path.lateral(p.x, p.z, s); if (lat > -seg.leftRoom + 1 || lat < -seg.leftRoom - 4.5 || s <= c.s + 6 || (best && s > at)) continue;
      best = p; at = s;
    }
    if (!best) return;
    const stop = at + c.hl * 0.6; if (stop > seg.len - 7 || stop < c.length || (c.speed * c.speed) / (2 * Math.max(0.5, stop - c.s - c.nose)) > 2.2) return;
    if (seg.cuts.some((k) => stop > k.s - 5 && stop - c.length < k.s + 3)) return;
    this.claimed.set(best.id, c.id); this.halt(c, { seg, s: stop, stay: 16, kind: 'pickup', ref: best.id, stopped: false }, best.id, -1, 0);
  }

  /** Runs the clock on a stop: arrive, doors, leave. Every tick for whoever has one. */
  stand(c: Car, dt: number): void {
    const h = c.halt!, call = this.calls.find((k) => k.vehicle === c.id);
    if (!h.stopped) {
      const d = this.driver.distTo(c, h.seg, h.s);
      if (d === Infinity || d < -3) { this.leave(c); return; }
      const behindBus = h.kind === 'bus' && d < 26 && c.wait > 2.5 && c.lead !== null && c.leadGap < 4 && (c.lead as Car).halt?.stopped;
      if (d < 12 && c.speed < 2) h.tried = (h.tried ?? 0) + dt;
      if (c.speed < 0.15 && (d < 1.3 || behindBus)) { h.stopped = true; c.wait = 0; }
      // Something stands at the kerb just there, and it has been at it for a while, back and forth: this will do.
      else if ((h.tried ?? 0) > 9 && (h.kind === 'bus' || h.stay === Infinity) && Math.abs(c.speed) < 0.15) { h.stopped = true; c.wait = c.back = 0; }
      // Held up a few metres short of it, for good by the look of it: a bus opens its doors here, everybody else gives it up. Waiting for it kept a street shut for half an hour.
      else if (c.wait > 12) { if (h.kind === 'bus' && d < 12) { h.stopped = true; c.wait = 0; } else if (h.kind !== 'rank') this.leave(c); }
      return;
    }
    if (call) {
      const f = c.kind === 'bus' ? c.hl - 1.3 : -0.5, side = c.hw + 0.35, sin = Math.sin(c.heading), cos = Math.cos(c.heading);
      call.x = c.x + sin * f - cos * side; call.z = c.z - cos * f - sin * side; call.open = true; h.stood = (h.stood ?? 0) + dt; if (call.done && call.out <= 0) h.stay = Math.min(h.stay, c.kind === 'bus' ? Math.max(1.2, 6 - h.stood) : 1.2); // doors open, doors shut
    }
    // There they are again.
    if (c.script?.lead !== undefined && Number.isFinite(h.stay)) { c.script.lead -= dt; if (h.kind !== 'bus' && trails(c, this.sc.host.cab) < EASE - 2) h.stay = Math.min(h.stay, 0.8); }
    if ((h.stay -= dt) > 0) return;
    if (h.kind === 'pickup' && call?.done) { c.occupied = true; c.trip = 25 + this.sc.rng() * 90; c.goal = -1; }
    if (h.kind === 'dropoff') { c.occupied = false; c.rest = 4; }
    this.leave(c);
  }

  /** Forget the stop, and whoever it was for. */
  leave(c: Car): void {
    if (c.halt?.kind === 'pickup') this.claimed.delete(c.halt.ref); if (c.halt && c.halt.kind !== 'bus') c.rest = Math.max(c.rest, c.halt.kind === 'delivery' ? 60 : 6);
    c.halt = null; const i = this.calls.findIndex((k) => k.vehicle === c.id); if (i >= 0) this.calls.splice(i, 1);
  }
  lanesFor(d: number): Lane[] { return this.sc.net.lanesOf(d); }
}
