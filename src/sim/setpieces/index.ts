import { inPassage } from '../../contracts/setpieces';
import { readCabKit, type StreetBlast } from '../../contracts';
import { Lift, type Mechanism } from './lift';
import type { CabState, GroundHit } from '../../contracts';
import cues from '../../../content/setpieces.json';
import type { Clock, RoadGraph, Route, SimMap, Solid, StreetPiece, StreetProgramme, StreetRules, Vehicle } from '../../contracts';
import { along, project } from '../../map/line';
import { boxGap } from '../traffic/geom';

interface Cue {
  model?: StreetPiece['model']; variant?: number;
  hours?: number[]; weekdays?: number[]; vehicle?: string; green?: { from?: string; to?: string; hours: number[] }[];
  seconds?: number; radius?: number;
  count?: number; spacing?: number; rows?: number; turn?: number;
  offDuty?: string[]; flow?: number; settle?: number;
  id: string; kind: string; street: string; x: number; z: number;
  y?: number; bearing?: number; lift?: Mechanism;
  start?: string; end?: string; road?: string; wholeStreet?: boolean;
  width?: number; depth?: number; offset?: number; label?: string;
}
interface Site extends StreetPiece { weekdays?: number[]; start: number; end: number; edges: number[]; solid: Solid }
const time = (m: number, d: number, minutes: number) => (m * 32 + d) * 1440 + Math.floor(minutes);
const date = (s: string) => { const [m, d, h, min] = s.split(/[- :]/).map(Number); return time(m, d, h * 60 + min); };
const cache = new WeakMap<SimMap, Site[]>();

/** A freshly baked graph can have different edge ids, directions and even lane counts. */
function locate(base: SimMap): Site[] {
  const { graph } = base;
  const cached = cache.get(base); if (cached) return cached;
  const out: Site[] = [];
  const streets = new Map<number, RoadGraph['edges']>();
  for (const row of cues as Cue[]) {
    const name = graph.names.indexOf(row.street); if (name < 0) continue;
    let street = streets.get(name);
    if (!street) {
      street = graph.edges.filter(e => e.name === name);
      streets.set(name, street);
    }
    let best = row.bearing == null ? 32 : 140, edge, at = 0;
    for (const e of street) {
      const q = project(e.line ?? e.pts, row.x, row.z);
      if (q.dist < best) { best = q.dist; edge = e; at = q.t; }
    }
    if (!edge) continue; // local fixtures can cover only part of town
    const road = edge, on = at, p = along(road.line ?? road.pts, on), lane = row.road === 'one-lane' ? edge.width / Math.max(1, edge.lanesFwd) : 0;
    const width = row.width ?? edge.width - lane, depth = row.depth ?? 1.1, offset = row.offset ?? lane / 2;
    const x = row.bearing == null ? p.x - p.dz * offset : row.x;
    const z = row.bearing == null ? p.z + p.dx * offset : row.z;
    // Fixed pitches may lie well down a pedestrian street beyond its last graph edge.
    // How high it stands is looked up when somebody comes near: these are all over town, and the ground may still be on its way.
    let height = row.y; const high = (): number => { if (height === undefined) { const y = along(road.pts, on).y; height = row.model === 'market-stall' ? base.ground(x, z, y).y : y; } return height; };
    let reach = 0; if (row.y === undefined) for (let q = road.line ?? road.pts, k = 0; k < q.length; k += 3) reach = Math.max(reach, Math.hypot(q[k] - x, q[k + 2] - z));
    const heading = row.bearing == null ? Math.atan2(p.dx, -p.dz) : row.bearing * Math.PI / 180;
    const sin = Math.sin(heading), cos = Math.cos(heading);
    const ring = new Float32Array(8), xs = [], zs = [];
    for (let k = 0; k < 4; k++) {
      const across = (k === 0 || k === 3 ? 1 : -1) * width / 2, on = (k < 2 ? 1 : -1) * depth / 2;
      xs.push(ring[2*k] = x + cos * across + sin * on);
      zs.push(ring[2*k+1] = z + sin * across - cos * on);
    }
    const solid: Solid = { id: -1000 - out.length, kind: 'railing', temporary: true, ring, minX: Math.min(...xs), minZ: Math.min(...zs), maxX: Math.max(...xs), maxZ: Math.max(...zs), get minY() { return high() - .5; }, get maxY() { return high() + 1.3; } };
    out.push({ ...row, vehicle: row.vehicle as StreetPiece['vehicle'], x, get y() { return high(); }, z, reach, heading, width, depth, offset, label: row.label ?? '',
      start: row.start ? date(row.start) : 0, end: row.end ? date(row.end) : Infinity,
      road: row.road as StreetPiece['road'], edge: edge.id, edges: row.wholeStreet ? street.map(e => e.id) : [edge.id], solid });
  }
  cache.set(base, out); return out;
}

function clearance(p: Site, x: number, z: number, h: number, half: number): number {
  const sin = Math.sin(p.heading), cos = Math.cos(p.heading), dx = x - p.x, dz = z - p.z;
  const side = dx * cos + dz * sin, distance = Math.abs(dx * sin - dz * cos) - p.depth / 2;
  const reach = p.width / 2 + half + .52;
  if (distance > 18 || Math.abs(side) >= reach) return 0;
  const dir = Math.cos(h - p.heading);
  if (Math.abs(dir) < .72) return 0;
  const sign = p.offset ? -Math.sign(p.offset) : Math.sign(side || -dir);
  const t = Math.min(1, (18 - distance) / 12);
  return (sign * reach - side) * Math.sign(dir) * t * t * (3 - 2 * t);
}

/** Keep route instructions in metres along the adjusted line, even on very sparsely sampled lanes. */
function divert(route: Route, sites: Site[]) {
  const pts = route.pts, out: number[] = [], changes = [...route.turns.map(t => ({ at: t.at, set: (x: number) => t.at = x })),
    ...route.streets.flatMap(s => [{ at: s.from, set: (x: number) => s.from = x }, { at: s.to, set: (x: number) => s.to = x }])].sort((a,b) => a.at - b.at);
  let before = 0, after = 0, next = 0;
  for (let i = 3; i < pts.length; i += 3) {
    const dx = pts[i] - pts[i-3], dz = pts[i+2] - pts[i-1], d = Math.hypot(dx, dz) || .001;
    const steps = Math.ceil(d / 2), h = Math.atan2(dx, -dz);
    for (let k = i === 3 ? 0 : 1; k <= steps; k++) {
      const t = k / steps, a = pts[i-3] + dx*t, b = pts[i-1] + dz*t;
      // Consecutive stalls share an approach. Rebuild the route once and leave
      // room for the widest obstruction, without adding the same offset twice.
      let push = 0;
      for (const p of sites) {
        const shift = clearance(p, a, b, h, 1.15);
        if (Math.abs(shift) > Math.abs(push)) push = shift;
      }
      const x = a - dz/d*push, z = b + dx/d*push;
      if (out.length) after += Math.hypot(x - out[out.length-3], z - out[out.length-1]);
      out.push(x, pts[i-2] + (pts[i+1] - pts[i-2])*t, z);
      while (next < changes.length && changes[next].at <= before + t*d + .001) changes[next++].set(after);
    }
    before += d;
  }
  route.length = after; route.pts = Float32Array.from(out);
}

/** Each world owns a light overlay. The original map, its shared graph, route options and static rasters never change. */
export class Programme implements StreetProgramme, StreetRules {
  blast?: StreetBlast;
  stoppedAt?: number;
  sight?: StreetPiece;
  private readonly seal?:Site;
  private pressed=false;
  private sounding=false;
  private spent=false;
  private openRow=false;
  private seconds=0;
  private waved?: {id:number; until:number};
  private remaining=0;
  private missed?: Site;
  readonly map: SimMap;
  readonly lift?: Lift;
  active: Site[] = []; revision = 0;
  flow=1; readonly offDuty=new Set<string>();
  readonly closed = new Set<number>();
  private readonly avoid = new Set<number>();
  private readonly overrides = new Map<string, boolean>();
  private readonly sites: Site[];
  private barriers: Site[] = [];
  private readonly works = new Map<number, Site[]>();
  private minute = -1;
  private weekday = -1;

  constructor(base: SimMap, private readonly clock: Clock) {
    this.sites = locate(base);
    this.seal=this.sites.find(p=>p.kind==='seal');
    const span=this.sites.find(p=>p.kind==='lift');
    if(span) this.lift = new Lift(span, cues.find(c=>c.id===span.id)!.lift!);
    const approach=this.lift?.approaches(base);
    const graph: RoadGraph = Object.create(base.graph);
    graph.route = (from, to, profile, opts) => {
      const ban = profile === 'car' ? this.closed : this.avoid;
      const route = base.graph.route(from, to, profile, !ban.size && !this.works.size ? opts : {
        ...opts, avoid: opts?.avoid ? new Set([...opts.avoid, ...ban]) : ban,
        edgeCost: e => this.cost(e) * (opts?.edgeCost?.(e) ?? 1),
      });
      if (route && this.works.size) {
        const sites = route.steps.flatMap(s => this.works.get(s.edge) ?? []);
        if (sites.length) divert(route, sites);
      }
      return route;
    };
    this.map = Object.assign(Object.create(base), { graph, streetRules: this,
      playable: approach?.playable ?? base.playable,
      ground: (x: number,z: number,hint: number,out?: GroundHit) => {
        const g=base.ground(x,z,hint,out);
        return this.lift ? this.lift.surface(x,z,g) : g;
      },
      solidsNear: (x: number, z: number, r: number) => {
        let list = base.solidsNear(x, z, r), own = false;
        if (approach && Math.abs(x-this.lift!.site.x)<r+170 && Math.abs(z-this.lift!.site.z)<r+170) {
          list=list.filter(s=>!approach.obstructs(s)); own=true;
        }
        if(Math.abs(x+194)<r+24 && Math.abs(z+1299)<r+17) {
          list=list.filter(s=>{
            if(s.kind!=='bollard') return true;
            const a=(s.minX+s.maxX)/2,b=(s.minZ+s.maxZ)/2;
            return !inPassage(a,b) || (!this.openRow && inPassage(a,b,1.3));
          });
          own=true;
        }
        for (const p of this.active) if(p.kind==='standing' || p.kind==='bay') {
          const space=p.radius??2.2;
          if(Math.abs(x-p.x)>r+space+3 || Math.abs(z-p.z)>r+space+3) continue;
          list=list.filter(s=>s.kind!=='parked' || Math.abs((s.minX+s.maxX)/2-p.x)>space || Math.abs((s.minZ+s.maxZ)/2-p.z)>space);
          own=true;
        }
        for (const { solid: s, kind } of this.barriers) if (kind!=='hat' && x+r >= s.minX && z+r >= s.minZ && x-r <= s.maxX && z-r <= s.maxZ) {
          if (!own) { own = true; list = list.slice(); }
          list.push(s);
        }
        return list;
      },
    });
    this.update();
  }
  /** Keep the physical switch, audio and street reaction together. Disarm an early
   * held press until release. A story can explicitly give the cue at the end of its countdown. */
  brass(down:boolean,cab:CabState,reject:(spent:boolean)=>void) {
    const p=this.seal, story=readCabKit(cab)?.brassSeal;
    if(!p && !story) return down;
    if(!down) { this.pressed=this.sounding=false; return false; }
    if(!this.pressed) {
      this.pressed=true;
      if(story) {
        this.sounding=story==='open';
        if(!this.sounding) reject(story==='spent');
      } else if(p) {
        const permitted=this.active.includes(p) && (this.overrides.get(p.id) || Math.hypot(cab.x-p.x,cab.z-p.z)<(p.radius??75));
        if(this.spent || !permitted) reject(this.spent);
        else this.spent=this.sounding=true;
      }
    }
    return this.sounding;
  }
  step(dt: number,cab: CabState) {
    this.update();
    this.seconds+=dt;
    const hat=this.active.find(p=>p.kind==='hat');
    if(hat) {
      const d=Math.hypot(cab.x-hat.x,cab.z-hat.z);
      if (!this.sight && d<(hat.radius??30)) { this.sight=hat; this.remaining=hat.seconds??2; }
      if(this.sight && (d<3.9+Math.abs(cab.speed)*dt || (this.remaining-=dt)<-1e-6)) {
        this.sight=undefined; this.missed=hat; this.minute=-1; this.update();
      }
    } else this.sight=undefined;
    const l=this.lift;
    return l && l.tick(dt,cab,this.active.includes(l.site as Site)) ? l.site.id : undefined;
  }
  set(id: string, active: boolean | undefined) {
    if (this.missed?.id===id) this.missed=undefined;
    if (this.lift?.site.id===id && !this.lift.running) this.lift.reset();
    if (active === undefined) this.overrides.delete(id); else this.overrides.set(id, active);
    this.minute = -1; this.update();
  }
  clear() { this.overrides.clear(); this.minute = -1; this.update(); }
  update() {
    const { month, day, minutes, weekday } = this.clock, now = time(month, day, minutes);
    if (now === this.minute && weekday === this.weekday) return;
    this.minute = now;
    this.weekday = weekday;
    const next = this.sites.filter(p => {
      const forced = this.overrides.get(p.id);
      if (forced !== undefined) return forced;
      if (p.weekdays && !p.weekdays.includes(weekday)) return false;
      if (p.hours && (minutes < p.hours[0] || minutes >= p.hours[1])) return false;
      return p.start < p.end ? now >= p.start && now < p.end : now >= p.start || now < p.end;
    });
    if(this.missed) {
      const i=next.indexOf(this.missed);
      if(i>=0) next.splice(i,1); else this.missed=undefined;
    }
    if (next.length === this.active.length && next.every((p,i) => p === this.active[i])) return;
    this.revision++; this.active = next;
    if(this.seal && !next.includes(this.seal)) this.spent=this.sounding=false;
    this.openRow=next.some(p=>p.kind==='open');
    const stop=next.find(p=>p.kind==='clock-stop');
    this.stoppedAt=stop ? stop.start%1440 : undefined;
    this.flow=1; this.offDuty.clear();
    for(const p of next) {
      this.flow=Math.min(this.flow,p.flow??1);
      for(const kind of p.offDuty??[]) this.offDuty.add(kind);
    }
    this.closed.clear(); this.avoid.clear();
    // A pitch on pedestrian paving is solid without narrowing the nearest road.
    this.barriers = next.filter(p => p.model === 'market-stall' || p.kind === 'stoplight' || (p.road && p.road !== 'empty'));
    this.works.clear();
    for (const p of this.barriers) {
      if (!p.road || p.road === 'closed') continue;
      const sites = this.works.get(p.edge);
      if (sites) sites.push(p);
      else this.works.set(p.edge, [p]);
    }
    for (const p of next) for (const edge of p.edges) {
      if (p.road === 'closed') this.avoid.add(edge);
      if (p.road === 'closed' || p.road === 'empty') this.closed.add(edge);
    }
  }
  cost(edge: number) { return this.works.has(edge) ? 1.8 : 1; }
  blocked(x: number, y: number, z: number, h: number, hl: number, hw: number): boolean {
    if (this.lift?.running) {
      const d=this.lift.approach(x,z,h);
      if(d>0 && d<hl+.15) return true;
    }
    for (const p of this.barriers) {
      if (Math.abs(p.x-x) > hl+hw+p.width+p.depth || Math.abs(p.z-z) > hl+hw+p.width+p.depth || Math.abs(y-p.y) > 3) continue;
      if (boxGap(x,z,h,hl,hw,p.x,p.z,p.heading,p.depth/2,p.width/2) < .04) return true;
    }
    return false;
  }
  guide(c: Vehicle, lateral: number, aim: number, slow: (speed: number, metres: number) => void, stop: (metres: number) => void) {
    for(const p of this.active) if(p.kind==='marshal' && p.seconds && Math.abs(p.y-c.y)<2.5) {
      const dx=p.x-c.x, dz=p.z-c.z;
      const d=dx*Math.sin(p.heading)-dz*Math.cos(p.heading)-c.length/2;
      if(d<0 || d>42 || Math.cos(p.heading-c.heading)<.87 || Math.abs(dx*Math.cos(p.heading)+dz*Math.sin(p.heading)-p.offset)>2.4) continue;
      // Grant one vehicle the mouth of the bridge. Nobody behind it shares the grant.
      if(d<5 && (!this.waved || this.waved.until<=this.seconds)) this.waved={id:c.id,until:this.seconds+p.seconds};
      if(this.waved?.id!==c.id) stop(Math.max(0,d-1.6));
      else slow(3,Math.max(0,d-3));
    }
    if (this.lift?.running) {
      const d=this.lift.approach(c.x,c.z,c.heading);
      if (d>0 && d<70) stop(Math.max(0,d-c.length/2-1.6));
    }
    for (const p of this.barriers) {
      if (!p.road) continue;
      const dx = p.x-c.x, dz = p.z-c.z;
      if (Math.abs(dx)>65 || Math.abs(dz)>65 || Math.abs(p.y-c.y)>3) continue;
      const on = dx*Math.sin(c.heading)-dz*Math.cos(c.heading), off = dx*Math.cos(c.heading)+dz*Math.sin(c.heading);
      if (Math.abs(off) > (p.width+c.width)/2+1 || on < -c.length/2 || Math.abs(Math.cos(c.heading-p.heading)) < .7) continue;
      const gap = on - (p.depth+c.length)/2;
      if (p.road === 'closed') stop(Math.max(0,gap-1));
      else {
        slow(4.5, Math.max(0,gap-4));
        const push = clearance(p,c.x,c.z,c.heading,c.width/2);
        if (push) aim = lateral + push;
      }
    }
    return aim;
  }
}
