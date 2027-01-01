import { type BridgeLift, type CabState, type GroundHit, type SimMap, type Solid, type StreetPiece, type Vehicle } from '../../contracts';
import { insideRing } from '../vehicle/collide';

const ease = (a: number) => { const t=Math.min(1,Math.max(0,a)); return t*t*(3-2*t); };
export interface Mechanism {
  degrees: number; gate: number; trigger: number; warning: number; rise: number; hold: number; lower: number;
}

/** Elapsed simulation seconds, independent of the speed of the calendar and of rendering.
 * Only the incoming half of each carriageway is gated. Anyone caught inside can always drive out. */
export class Lift implements BridgeLift {
  angle = 0; gate = 0; seconds = 0; running = false; private spent = false;
  readonly sin: number; readonly cos: number;
  constructor(readonly site: StreetPiece, readonly spec: Mechanism) {
    this.sin=Math.sin(site.heading); this.cos=Math.cos(site.heading);
  }
  along(x: number,z: number) { return (x-this.site.x)*this.sin-(z-this.site.z)*this.cos; }
  across(x: number,z: number) { return (x-this.site.x)*this.cos+(z-this.site.z)*this.sin; }
  reset() { this.spent=this.running=false; this.seconds=this.gate=this.angle=0; }

  tick(dt: number,cab: CabState,armed: boolean) {
    const c=this.spec;
    if (!this.running) {
      if (!armed) this.spent=false;
      if (!armed || this.spent || Math.abs(cab.x-this.site.x)>c.trigger || Math.abs(cab.z-this.site.z)>c.trigger ||
        Math.abs(this.along(cab.x,cab.z))>c.trigger || Math.abs(this.across(cab.x,cab.z))>7 || cab.y<this.site.y-3) return false;
      this.running=this.spent=true; this.seconds=0;
    }
    const before=this.seconds,t=this.seconds+=dt, up=c.warning+c.rise, down=up+c.hold, closed=down+c.lower;
    this.angle=c.degrees*Math.PI/180 * (ease((t-c.warning)/c.rise)-ease((t-down)/c.lower));
    this.gate=ease((t-.28)/1.12)-ease((t-closed)/1.3);
    if (t>closed+1.3) this.running=false;
    return !before || (before<down && t>=down);
  }
  /** Positive on the approach to either barrier. Traffic beyond it must clear the span. */
  approach(x: number,z: number,h: number) {
    if (!this.running || Math.abs(x-this.site.x)>150 || Math.abs(z-this.site.z)>150 || Math.abs(this.across(x,z))>6) return Infinity;
    const facing=Math.cos(h-this.site.heading);
    return Math.abs(facing)<.8 ? Infinity : -Math.sign(facing)*this.along(x,z)-this.spec.gate;
  }
  /** The open joint is narrower than the wheelbase. Round the contact envelope over the
   * last metre so a stopped axle can straddle the joint and descend with either leaf. */
  surface(x: number,z: number,g: GroundHit) {
    g.moving=false;
    if (!this.angle || Math.abs(x-this.site.x)>40 || Math.abs(z-this.site.z)>40 || g.y<this.site.y-2) return g;
    const d=this.along(x,z), r=Math.abs(d), l=this.site.depth/2;
    if(r>l || Math.abs(this.across(x,z))>this.site.width/2) return g;
    const slope=Math.tan(this.angle), end=Math.max(.95,l*(1-Math.cos(this.angle)));
    g.y+=(l-(r<end ? .5*(end+r*r/end) : r))*slope;
    const a=slope*Math.max(-1,Math.min(1,d/end));
    g.ny=1/Math.sqrt(1+a*a); g.nx=this.sin*a*g.ny; g.nz=-this.cos*a*g.ny;
    g.moving=true;
    return g;
  }
  carry(v: Vehicle,map: SimMap) {
    if (!this.angle || Math.abs(v.x-this.site.x)>40 || Math.abs(v.z-this.site.z)>40) return;
    const g=map.ground(v.x,v.z,v.y);
    if (g.moving) { v.y=g.y; v.pitch=Math.atan((g.nz*Math.cos(v.heading)-g.nx*Math.sin(v.heading))/g.ny); }
  }

  /** Old tiles contain solid building outlines instead of the tower arches and the old
   * Zone 1 diagonal clips both approaches. Only supply those repairs for the affected bake. */
  approaches(base: SimMap) {
    const {x,z}=this.site, ring=base.playable.flatMap(q=>[q.x,q.z]);
    // Found when somebody drives up to it, and not while the game starts at the other end of town.
    let found: Set<number> | undefined;
    const old = () => {
      if (found) return found; const bad=new Set<number>();
    for (const s of base.solidsNear(x,z,168)) {
      if(s.kind!=='building' || s.maxY<10 || s.minY>15) continue;
      const u=(s.minX+s.maxX)/2,v=(s.minZ+s.maxZ)/2,d=Math.abs(this.along(u,v));
      if (Math.abs(this.across(u,v))<10 && (Math.abs(d-41)<9 || Math.abs(d-139)<9 || d<1)) bad.add(s.id);
    }
      return found=bad;
    };
    const playable=base.playable.slice(), i=playable.findIndex(q=>q.x===3772.8 && q.z===-601.3);
    if (i>0 && !insideRing(ring,x,z)) playable.splice(i,0,{x:3140,z:185},{x:3595,z:84},{x:3800,z:-472});
    return { playable, obstructs:(s: Solid)=>old().has(s.id) };
  }
}
