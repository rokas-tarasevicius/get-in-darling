import type { Clock, Ped, PedAnim, SimMap, SimWorld, Vehicle, VehicleKind, WeatherState } from '../../contracts';
import { httpSource, loadSimMap } from '../../map';
import { Rng } from '../city/kit/rng';
import type { CityView, FrameInput, SimView } from '../contracts';

/**
 * Stand-in life for the test pictures: vehicles on the real lanes and people on the real pavements round the camera, drawn by the traffic
 * and people modules. No sim: they roll forward at a steady pace. The game replaces all of this with `SimWorld`.
 */
const SIZE: Partial<Record<VehicleKind, [number, number]>> = { bus: [11.2, 2.5], van: [5.5, 2], luton: [6.6, 2.1], cab: [4.86, 1.87], suv: [4.7, 1.9], cycle: [1.8, .6], moped: [2, .7], lorry: [8, 2.4] };
interface Roller { v: Vehicle; pts: Float32Array; at: number; len: number; pace: number }
interface Walker { p: Ped; pts: Float32Array; at: number; len: number; off: number; dir: 1 | -1 }
const along = (p: Float32Array, d: number): [number, number, number, number, number] => { let i = 0; for (; i + 6 < p.length; i += 3) { const l = Math.hypot(p[i + 3] - p[i], p[i + 5] - p[i + 2]); if (d <= l) break; d -= l; } const dx = p[i + 3] - p[i], dz = p[i + 5] - p[i + 2], l = Math.hypot(dx, dz) || 1, u = Math.min(1, Math.max(0, d / l)); return [p[i] + dx * u, p[i + 1] + (p[i + 4] - p[i + 1]) * u, p[i + 2] + dz * u, dx / l, dz / l]; };

export class Life {
  private rollers: Roller[] = []; private walkers: Walker[] = []; private views: SimView[] = []; private sim!: SimWorld & { time: number; tick: number }; private map!: SimMap; count = { vehicles: 0, people: 0 };
  constructor(private city: CityView & { tiles: { height(x: number, z: number): number | null } }) {}
  async load(base: string, clock: Clock, weather: WeatherState, what: { traffic: number; people: number }, at: { x: number; z: number; look: number }): Promise<void> {
    this.map = await loadSimMap(httpSource(`${base}map/`)); this.place(at.x, at.z, at.look, clock, weather, what);
    this.sim = { map: this.map, tick: 0, time: 0, clock, weather, vehicles: this.rollers.map((r) => r.v), peds: this.walkers.map((w) => w.p), density: { traffic: 1, people: 1 }, signal: () => 'green', on: () => () => {} } as unknown as SimWorld & { time: number; tick: number };
    const jobs: Promise<void>[] = []; if (what.traffic) { const { TrafficView } = await import('../traffic'); const t = new TrafficView(this.city); this.views.push(t); jobs.push(t.load()); } if (what.people) { const { PeopleView } = await import('../people'); const p = new PeopleView(this.city); this.views.push(p); jobs.push(p.load()); } await Promise.all(jobs);
  }
  private place(cx: number, cz: number, look: number, clock: Clock, w: WeatherState, what: { traffic: number; people: number }): void {
    const r = new Rng(Math.round(cx * 7 + cz * 13) + 5), g = this.map.graph, fx = Math.sin(look), fz = -Math.cos(look), hour = clock.minutes / 60, quiet = hour < 6.5 || hour > 23 ? .7 : 1; let id = 1; const taken: [number, number, number][] = [[cx, cz, 5]];
    for (const l of g.lanes) {
      const e = g.edges[l.edge]; if (!e || e.tunnel || Math.hypot(l.pts[0] - cx, l.pts[2] - cz) > 260 + l.length) continue; const big = e.cls === 'primary' || e.cls === 'secondary' || e.cls === 'trunk' || e.cls === 'tertiary';
      for (let s = r.r(2, 16); s < l.length - 2; s += r.r(8.5, big ? 24 : 38) / (quiet * Math.max(.2, what.traffic))) {
        const [x, y, z, dx, dz] = along(l.pts, s), d = Math.hypot(x - cx, z - cz), ahead = (x - cx) * fx + (z - cz) * fz; if (d > 190) continue; const kind: VehicleKind = l.kind === 'bus' ? r.w([['bus', 4], ['cab', 3], ['cycle', 1]]) : r.w([['cab', 3.2], ['car', 4.2], ['suv', 1.6], ['van', 1.2], ['bus', big && d > 16 ? 1.5 : 0], ['moped', .7], ['cycle', .8], ['luton', .3]]), [L, W] = SIZE[kind] ?? [4.4, 1.82];
        if (taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + L * .55 + .8) || (ahead > -4 && ahead < 9 + L * .5 && d < 14 + L)) continue; taken.push([x, z, L * .55]);
        const heading = Math.atan2(dx, -dz), same = dx * fx + dz * fz > .3; this.rollers.push({ pts: l.pts, at: s, len: l.length, pace: 0, v: { id: id++, kind, x, y, z, heading, pitch: 0, speed: 0, steer: 0, length: L, width: W, colour: kind === 'cab' ? r.w([[0x0b0b0d, 8], [0x16233a, 1], [0x5a1218, .6]]) : r.w([[0x0d0e10, 4], [0x3a3d42, 4], [0x7d8289, 3], [0xd9dbdc, 4], [0x1b2a40, 2], [0x6d1015, .8], [0x22352b, .4]]), variant: r.i(0, 97), braking: same ? r.chance(.62) : r.chance(.15), indicator: r.w([[0, 9], [-1, 1], [1, 1]]), siren: false, label: kind === 'bus' ? r.pick(['19  Battersea Bridge', '38  Clapton Pond', '14  Putney Heath', '176  Penge', '24  Pimlico', 'N29  Trafalgar Square']) : '', edge: l.edge, lane: l.id, occupied: r.chance(.5) } });
      }
    }
    for (const e of g.edges) {
      if (e.tunnel || e.layer > 0 || Math.hypot(e.pts[0] - cx, e.pts[2] - cz) > 150 + e.length) continue; for (const side of [-1, 1] as const) for (let s = r.r(1, 9); s < e.length; s += r.r(2.6, 11) / Math.max(.15, what.people * quiet)) {
        const off = side * (e.width / 2 + r.r(.75, 1.9)), [x0, , z0, dx, dz] = along(e.pts, s), x = x0 - dz * off, z = z0 + dx * off, d = Math.hypot(x - cx, z - cz); const front = (x - cx) * fx + (z - cz) * fz, aside = Math.abs((x - cx) * -fz + (z - cz) * fx); if (d > 95 || d < 6.5 || (front > 0 && front < 16 && aside < 1.6 + front * .16)) continue; const surf = this.map.surface(x, z); if (surf !== 5 && surf !== 6) continue; const wet = w.rain > .15, anim: PedAnim = r.w([['walk', wet ? 2.4 : 5], ['umbrella', wet ? 5 : 0], ['talk', 1.4], ['phone', 1.2], ['smoke', .6], ['wait', .5], ['idle', .5], ['hail', .12]]), dir = r.chance(.5) ? 1 : -1, moves = anim === 'walk' || anim === 'umbrella', group = anim === 'talk' ? r.i(2, 3) : 1;
        for (let k = 0; k < group; k++) { const a = (k / group) * 6.283 + s, px = x + (group > 1 ? Math.sin(a) * .48 : 0), pz = z + (group > 1 ? Math.cos(a) * .48 : 0), h = moves ? Math.atan2(dx * dir, -dz * dir) : group > 1 ? Math.atan2(-Math.sin(a), Math.cos(a)) : Math.atan2(dz * side, dx * side) + r.r(-.7, .7); this.walkers.push({ pts: e.pts, at: s, len: e.length, off, dir, p: { id: id++, x: px, y: this.map.ground(px, pz, e.pts[1]).y, z: pz, heading: h, speed: moves ? r.r(1.05, 1.6) : 0, anim, look: r.i(1, 1e6), character: '', phase: r.f() * 6.28, hailing: anim === 'hail' } }); }
      }
    }
    this.walkers.sort((a, b) => Math.hypot(a.p.x - cx, a.p.z - cz) - Math.hypot(b.p.x - cx, b.p.z - cz)); this.walkers.length = Math.min(this.walkers.length, 180); this.count = { vehicles: this.rollers.length, people: this.walkers.length };
  }
  update(f: FrameInput): void {
    if (!this.sim) return; this.sim.time = f.time; this.sim.tick = Math.floor(f.time * 60); const hit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 };
    for (const w of this.walkers) if (w.p.speed > 0) { w.at += w.p.speed * f.dt * w.dir; if (w.at < 0 || w.at > w.len) { w.dir = w.dir > 0 ? -1 : 1; w.p.heading += Math.PI; } const [x0, y0, z0, dx, dz] = along(w.pts, w.at); w.p.x = x0 - dz * w.off; w.p.z = z0 + dx * w.off; w.p.y = this.map.ground(w.p.x, w.p.z, y0, hit).y; }
    for (const v of this.views) v.update(this.sim, 1, f);
  }
}
