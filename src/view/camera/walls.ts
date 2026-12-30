import { readCabKit, type CabState, Surface, type GroundHit, type P3, type SimMap, type Solid } from '../../contracts';
import { CAB } from '../../sim/vehicle/spec';
import { clamp, mix } from './spring';

/** The camera never comes closer than this to anything opaque. The near plane always fits inside it. */
export const CLEAR = 0.25;
/** Solids count as this much taller and deeper than they are, so the picture never skims an edge. */
const BRIM = 0.3;
/** From the road surface of a bridge down to its underside: 1.3 m for roads and 1.5 m for railways in tools/map/bake. Underpasses have a flat roof this high above the road, however deep they are. */
const DECK = 1.5, LID = 4.6;
/** A bridge deck at least this far above the road is something to go under. Any lower and it is a ramp: solid ground. */
const HEADROOM = 2.6;
/** Duck this far before the edge of something overhead. */
const EAVES = 0.4;

const isOpaque = (s: Solid): boolean => s.kind === 'building' || s.kind === 'wall';
const inside = (r: Float32Array, x: number, z: number): boolean => {
  let c = false;
  for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1] > z !== r[k + 1] > z && x < ((r[k] - r[i]) * (z - r[i + 1])) / (r[k + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
};
/** Shortest way from an outline to a point, left in `off`. Returns its length. */
const off = { x: 0, z: 0 };
const fromRing = (r: Float32Array, x: number, z: number): number => {
  let near = Infinity;
  for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) {
    const ex = r[i] - r[k], ez = r[i + 1] - r[k + 1], u = clamp(((x - r[k]) * ex + (z - r[k + 1]) * ez) / (ex * ex + ez * ez || 1), 0, 1), qx = x - r[k] - ex * u, qz = z - r[k + 1] - ez * u, d = Math.hypot(qx, qz);
    if (d < near) { near = d; off.x = qx; off.z = qz; }
  }
  return near;
};

/**
 * When a disc of radius r that sets off from the origin first touches the line from (x0, z0) to (x1, z1), as a share of the way to (dx, dz).
 * 2 means never. A disc that already overlaps the line may leave it, or come a little closer, but not cross it.
 */
const touch = (x0: number, z0: number, x1: number, z1: number, dx: number, dz: number, r: number): number => {
  const ex = x1 - x0, ez = z1 - z0, ll = ex * ex + ez * ez, u = ll > 0 ? clamp(-(x0 * ex + z0 * ez) / ll, 0, 1) : 0, qx = x0 + ex * u, qz = z0 + ez * u, near = Math.hypot(qx, qz);
  if (near < r) { if (qx * dx + qz * dz <= 0) return 2; r = near * 0.8; }
  let first = 2;
  if (ll > 1e-9) { // its flat side
    const l = Math.sqrt(ll), nx = -ez / l, nz = ex / l, far = -(x0 * nx + z0 * nz), t = (Math.sign(far) * r - far) / (dx * nx + dz * nz);
    if (Math.abs(far) >= r && t >= 0 && t < first) { const a = (dx * t - x0) * ex + (dz * t - z0) * ez; if (a >= 0 && a <= ll) first = t; }
  }
  const dd = dx * dx + dz * dz;
  for (let i = 0; i < 2; i++) { // its ends
    const px = i ? x1 : x0, pz = i ? z1 : z0, b = px * dx + pz * dz, d = b * b - dd * (px * px + pz * pz - r * r);
    if (b > 0 && d >= 0) { const t = (b - Math.sqrt(d)) / dd; if (t >= 0 && t < first) first = t; }
  }
  return first;
};

/**
 * What the camera can bump into or be hidden by: buildings, walls, the ground and bridge decks. Whatever stands on the ground makes the
 * camera come in (`reach`, `bank`). Whatever hangs over the road, such as a bridge or an arch, makes it duck (`ceiling`, `under`).
 * Which of the two the side of a building is depends on whether the cab would fit under it, measured from the ground right there: streets
 * are steep enough for the cab to be above the lintel of an arch that the camera is still under.
 */
export class Walls {
  private solids: Solid[] = []; private hanging: Solid[] = []; private edges = new Float64Array(6 * 128); private count = 0; /** So many of them belong to things that stay where they are, and come first. */ private fixed = 0;
  private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.None, edge: -1 };
  private readonly traffic: Solid[] = [];
  private readonly eaves: boolean[] = [];
  private streetY = 0;
  constructor(readonly map: SimMap) {}

  /** The boom can see over most cars. Buses and high-sided vans can swallow it whole.
   * Cache their boxes once per frame, including when the lens is being swung to the side. */
  moving(cab: CabState): void {
    let n = 0;
    for (const v of readCabKit(cab)?.cameraTraffic ?? []) {
      if (Math.abs(v.x-cab.x) > 48 || Math.abs(v.z-cab.z) > 48 || Math.abs(v.y-cab.y) > 5) continue;
      const height = v.kind === 'bus' ? 4.5 : v.length > 6 ? 3.8 : v.kind === 'van' ? 2.6 : 0;
      if (!height) continue;
      const box = this.traffic[n] ??= { id: -1, kind: 'wall', ring: new Float32Array(8), minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 };
      const sh = Math.sin(v.heading), ch = Math.cos(v.heading);
      box.minY = v.y; box.maxY = v.y + height;
      box.minX = box.minZ = Infinity; box.maxX = box.maxZ = -Infinity;
      for (let i = 0; i < 4; i++) {
        const along = (i < 2 ? 0.5 : -0.5) * v.length, side = (i === 0 || i === 3 ? 0.5 : -0.5) * v.width;
        const x = box.ring[2*i] = v.x + sh * along + ch * side, z = box.ring[2*i+1] = v.z - ch * along + sh * side;
        box.minX = Math.min(x, box.minX); box.maxX = Math.max(x, box.maxX);
        box.minZ = Math.min(z, box.minZ); box.maxZ = Math.max(z, box.maxZ);
      }
      n++;
    }
    this.traffic.length = n;
  }
  private near(x: number, z: number, r: number): readonly Solid[] {
    const fixed = this.map.solidsNear(x,z,r);
    if (!this.traffic.length) return fixed;
    return [...fixed, ...this.traffic.filter(o => o.minX < x+r && o.maxX > x-r && o.minZ < z+r && o.maxZ > z-r)];
  }

  /**
   * Learn what is within `r` metres of a point. All other questions are only about that. Without the cab everything counts as standing.
   * There are places where the ground rises into a building over an arch: with the cab in there, that building no longer pushes the camera
   * about, but its walls still keep the camera inside, or they would hide the cab. On a bridge a tower
   * reaching well below the deck is still solid even where its outline overlaps the lane.
   */
  gather(x: number, z: number, r: number, cab?: P3, parked = false): void {
    this.solids = []; this.hanging = []; let n = 0; this.fixed = -1;
    this.streetY = cab?.y ?? Infinity;
    for (const s of this.near(x, z, r)) {
      if (s.id === -1 && this.fixed < 0) this.fixed = n;
      if (!isOpaque(s) && !(parked && s.kind === 'parked')) continue;
      const g = s.ring, home = cab !== undefined && inside(g, cab.x, cab.z); let over = home && s.minY > cab!.y + CAB.height; const swallowed = home && !over;
      if (!swallowed || s.minY < this.streetY - 2) this.solids.push(s);
      for (let i = 0, k = g.length - 2; i < g.length; k = i, i += 2) {
        const x0 = g[k], z0 = g[k + 1], x1 = g[i], z1 = g[i + 1];
        if ((x0 < x - r && x1 < x - r) || (x0 > x + r && x1 > x + r) || (z0 < z - r && z1 < z - r) || (z0 > z + r && z1 > z + r)) continue;
        if (cab && !swallowed && s.minY > cab.y) { // everything else starts below the road, so there is no need to look
          const ex = x1 - x0, ez = z1 - z0, u = clamp(((cab.x - x0) * ex + (cab.z - z0) * ez) / (ex * ex + ez * ez || 1), 0, 1);
          if (s.minY > this.floor(x0 + ex * u, z0 + ez * u, cab.y) + CAB.height) { over = true; continue; }
        }
        if (n + 6 > this.edges.length) { const more = new Float64Array(this.edges.length * 2); more.set(this.edges); this.edges = more; }
        // Shop shades project up to 1.35 m beyond a facade. They are absent from the collision bake.
        this.eaves[n / 6] = s.kind === 'building' && s.maxY > this.streetY + 5 && s.minY < this.streetY + 0.6;
        const e = this.edges; e[n] = x0; e[n + 1] = z0; e[n + 2] = x1; e[n + 3] = z1; e[n + 4] = s.minY - BRIM; e[n + 5] = s.maxY + BRIM; n += 6;
      }
      if (over) this.hanging.push(s);
    }
    this.count = n; if (this.fixed < 0) this.fixed = n;
  }

  /** How far a ball of radius r gets from a towards b before it touches something standing in the way, as a share of the way. `still` leaves out buses and vans. */
  reach(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, still = false): number {
    const e = this.edges, dx = bx - ax, dy = by - ay, dz = bz - az; let first = 1;
    if (dx * dx + dz * dz < 1e-9) return 1;
    for (let i = 0, n = still ? this.fixed : this.count; i < n; i += 6) {
      const t = touch(e[i] - ax, e[i + 1] - az, e[i + 2] - ax, e[i + 3] - az, dx, dz, r), y = ay + dy * t;
      if (this.eaves[i / 6] && r >= 0.35) {
        const shade = touch(e[i] - ax, e[i+1] - az, e[i+2] - ax, e[i+3] - az, dx, dz, 1.35 + CLEAR);
        const up = ay + dy * shade - this.streetY;
        if (shade < first && up > 1.85 && up < 4.6) first = shade;
      }
      if (t < first && y > e[i + 4] && y < e[i + 5]) first = t;
    }
    return first;
  }

  /** Metres from a point to the nearest opaque outline at its height, negative inside one. `push` receives the way out and the underside of whatever it is. */
  clear(x: number, y: number, z: number, push?: { x: number; z: number; low: number }): number {
    let best = Infinity;
    for (const s of this.solids) {
      if (y < s.minY - BRIM || y > s.maxY + BRIM) continue;
      const d = fromRing(s.ring, x, z) * (inside(s.ring, x, z) ? -1 : 1);
      if (d < best) { best = d; if (push) { const l = Math.sign(d) * Math.max(1e-6, Math.abs(d)); push.x = off.x / l; push.z = off.z / l; push.low = s.minY; } }
    }
    return best;
  }

  ground(x: number, z: number, hintY: number): GroundHit { return this.map.ground(x, z, hintY, this.hit); }

  /** Height of the ground to stay above, for somebody on the road at height `road`. */
  floor(x: number, z: number, road: number): number {
    const y = this.ground(x, z, road).y, ramp = this.ground(x, z, y + 1.6).y;
    return ramp > y && ramp < y + HEADROOM ? ramp : y;
  }
  /** Underside of whatever hangs over that ground: a bridge, or a building with an arch through it. */
  ceiling(x: number, z: number, road: number): number {
    const floor = this.floor(x, z, road), deck = this.ground(x, z, floor + 6.5).y; let y = deck > floor + HEADROOM ? Math.min(deck - DECK, floor + LID) : Infinity;
    for (const s of this.hanging) if (s.minY < y && s.minY > floor + CAB.height && (inside(s.ring, x, z) || fromRing(s.ring, x, z) < EAVES)) y = s.minY;
    return y;
  }

  /** Whether a lens fits: nothing of any kind, not even a lamp post, within `r` metres between two heights. */
  roomFor(x: number, z: number, from: number, to: number, r: number): boolean {
    return this.near(x, z, r).every((s) => s.minY > to + BRIM || s.maxY < from || (!inside(s.ring, x, z) && fromRing(s.ring, x, z) >= r));
  }

  /** How high the far end of a line may be and still see the near end under every bridge on the way. The near end is a point `up` metres above the road, or lower if a bridge is barely higher than that, and the line goes (dx, dz) from there. */
  under(from: P3, up: number, dx: number, dz: number): number {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 1.2)), low = from.y + up, at = (t: number): number => this.ceiling(from.x + dx * t, from.z + dz * t, from.y) - CLEAR - 0.1; let most = Infinity, open = 1;
    for (let i = n; i > 0; i--) {
      let t = i / n; const y = at(t); if (y === Infinity) { open = t; continue; }
      for (let k = 0; k < 8 && open > t; k++) { const m = (t + open) / 2; if (at(m) < Infinity) t = m; else open = m; } // the edge of the bridge counts, not where we happened to look
      const near = Math.min(low, y - 0.25); most = Math.min(most, near + (y - near) / Math.max(t, open)); open = 0;
    }
    return most;
  }

  /** The same as `reach`, for the ground: beside a road in a cutting the bank is as solid as a wall, and so is the place where the ground meets a building over an arch. From a point `up` metres above the road to one (dx, dz) away at height y. */
  bank(from: P3, up: number, dx: number, y: number, dz: number, r: number): number {
    const l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, n = Math.ceil((l + r) / 1.2);
    const clear = (d: number): boolean => { const x = from.x + ux * d, z = from.z + uz * d, low = mix(from.y + up, y, Math.min(1, d / l)) - 0.3; return [0, r, -r].every((side) => { const px = x - uz * side, pz = z + ux * side, y = this.floor(px, pz, from.y); return y < low && !this.hanging.some((s) => s.minY < y + CAB.height && inside(s.ring, px, pz)); }); };
    let open = 0; if (!clear(0)) return 1; // the cab itself is in the ground, so no bank can be told from any other
    for (let i = 1; i <= n; i++) {
      let shut = ((l + r) * i) / n; if (clear(shut)) { open = shut; continue; }
      for (let k = 0; k < 8; k++) { const m = (open + shut) / 2; if (clear(m)) open = m; else shut = m; }
      return Math.max(0, open - r) / l;
    }
    return 1;
  }

  /** Last word on every position: out of the ground and out of anything opaque, sideways or down, whichever is nearer. Walled in, it goes back towards `home`, a place in the open. Hardly ever has anything to do. */
  free(p: P3, road: number, above: number, home: P3): void {
    const out = { x: 0, z: 0, low: 0 }, { x, y, z } = p; let d = this.clear(x, y, z, out);
    for (let i = 0; i < 6 && d < CLEAR; i++, d = this.clear(p.x, p.y, p.z, out)) {
      const way = CLEAR + 0.01 - d, down = p.y - out.low + BRIM + 0.01;
      if (down < way && p.y - down > this.floor(p.x, p.z, road) + above) p.y -= down; else { p.x += out.x * way; p.z += out.z * way; }
    }
    for (let t = 0.95; t > 0 && d < CLEAR; t -= 0.05, d = this.clear(p.x, p.y, p.z)) { p.x = mix(home.x, x, t); p.y = mix(home.y, y, t); p.z = mix(home.z, z, t); }
    p.y = Math.max(p.y, this.floor(p.x, p.z, road) + above);
  }

  /** Whether nothing opaque stands between two points, however far apart, and no parked car either if those matter. Forgets what was gathered. */
  sees(a: P3, b: P3, parked = false): boolean {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dz);
    this.gather((a.x + b.x) / 2, (a.z + b.z) / 2, l / 2 + 1, undefined, parked);
    if (this.reach(a.x, a.y, a.z, b.x, b.y, b.z, 0.05) < 1) return false;
    // Bridge decks are ground, not solids: the line must not go through one, nor under the road.
    const n = Math.max(2, Math.ceil(l / 1.5)); let was = 0, side = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n, y = a.y + dy * t, g = this.ground(a.x + dx * t, a.z + dz * t, y).y, over = y - g;
      if ((over < 0.05 && over > -DECK) || (i && Math.abs(g - was) < 1.5 && over > 0 !== side > 0)) return false;
      was = g; side = over;
    }
    return true;
  }
}
