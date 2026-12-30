import type { PeopleSystem, StreetPiece, SystemHost, TrafficSystem, Vehicle, VehicleKind, WeatherPreset } from '../../contracts';
import { readCabKit } from '../../contracts';
import { along, project } from '../../map/line';
import type { Weather } from '../weather';
import type { Programme } from './index';

interface Group { cars: Vehicle[]; people: number[]; since: number; turn?: {time:number; headings:number[]} }
const placements = new Set(['standing','taxis','cortege','crowd','leaving','wall','rush','salute']);
const at=(p:StreetPiece,d:number,r:number)=>{
  const s=Math.sin(p.heading),c=Math.cos(p.heading);
  return {x:p.x+s*d+c*r,z:p.z-c*d+s*r,heading:p.heading+(p.turn??0)*Math.PI/180};
};

/** Scripted road users go through the same grid, poses, lamps and clearance checks as ordinary traffic. */
export class StreetCast {
  private readonly groups=new Map<StreetPiece,Group>();
  private readonly parked=new Map<number,Vehicle>();
  private held=false;
  private reply?: {since:number; cars:Vehicle[]; next:number};
  private answered=false;
  private previous?: WeatherPreset;
  private lastX=Infinity; private lastZ=Infinity;
  private revision=-1;
  constructor(private host:SystemHost,private streets:Programme,private weather:Weather) {}

  sky() {
    const {clock,weather}=this.host, p=this.streets.active.find(q=>q.kind==='snow');
    if(p) {
      this.previous ??= weather.preset;
      if(weather.preset!=='snow') this.weather.set('snow',0);
      const m=(clock.month*32+clock.day)*1440+clock.minutes-p.start;
      weather.snowCover=.94*Math.min(1,(m<0?Infinity:m)/(p.settle??1));
    } else if(this.streets.active.some(p=>p.kind==='hat' || p.id==='hat-car')) {
      this.previous ??= weather.preset;
      if(weather.preset!=='fog') this.weather.set('fog',0);
    } else if(this.previous) {
      if(weather.preset==='snow' || weather.preset==='fog') this.weather.set(this.previous,0);
      this.previous=undefined;
    }
  }
  /** A cab with its light on is for hire. Nobody else has a light. */
  private car(traffic:TrafficSystem,kind:VehicleKind,pose:{x:number;z:number;heading:number},hire=false,label='') {
    const id=traffic.spawn({kind,...pose,...(label?{label}:{})}), v=traffic.vehicles.find(v=>v.id===id)!;
    v.occupied=!hire; if(kind==='cab') v.colour=0; else if(kind==='van') v.colour=1;
    return v;
  }
  private kerb(p:StreetPiece,d:number,r:number) {
    // A crossing or stop can split a single taxi rank over two road edges.
    const {edges,nodes}=this.host.map.graph;
    let e=edges[p.edge], t=project(e.pts,p.x,p.z).t+d, dir=1;
    for(let i=0;i<8 && (t<0 || t>e.length);i++) {
      const node=t<0?e.a:e.b;
      const next=nodes[node].edges.map(id=>edges[id]).find(a=>a.id!==e.id && a.name===e.name);
      if(!next) break;
      const left=t<0?-t:t-e.length, forward=next.a===node;
      if(forward===(t<0)) dir*=-1;
      e=next; t=forward?left:e.length-left;
    }
    const q=along(e.pts,t); q.dx*=dir; q.dz*=dir;
    return {x:q.x-q.dz*(p.offset+r),z:q.z+q.dx*(p.offset+r),heading:Math.atan2(q.dx,-q.dz)+(p.turn??0)*Math.PI/180};
  }
  private add(p:StreetPiece,traffic:TrafficSystem,people:PeopleSystem) {
    const g:Group={cars:[],people:[],since:this.host.time};
    const n=p.count??1, rows=p.rows??1, spacing=p.spacing??1, cols=Math.ceil(n/rows);
    for(let i=0;i<n;i++) {
      const row=i%rows, col=Math.floor(i/rows)-(cols-1)/2;
      if(p.kind==='standing' || p.kind==='taxis' || p.kind==='cortege') {
        const distance=p.kind==='cortege' ? 10+spacing*Math.floor(i/rows) : spacing*col;
        const pos=this.kerb(p,distance,(row-(rows-1)/2)*p.width);
        if(row%2 && p.kind!=='cortege') pos.heading+=Math.PI;
        g.cars.push(p.kind==='standing'?this.car(traffic,p.vehicle??'van',pos,false,p.label):this.car(traffic,'cab',pos,true));
      } else {
        const wall=p.kind==='wall' || p.kind==='rush' || p.kind==='salute';
        const pos=wall ? this.kerb(p,col*spacing+.21*Math.cos(i*17),row*spacing+.16*Math.sin(i*47)) :
          at(p,row*spacing+.16*Math.sin(i*47),col*spacing+.21*Math.cos(i*17));
        pos.heading+=.38*Math.sin(i*7);
        g.people.push(people.spawn({...pos,anim:p.kind==='leaving'?'walk':i%5===0?'phone':i%4?'idle':'talk'}));
      }
    }
    this.groups.set(p,g);
  }
  private drop(p:StreetPiece,g:Group,traffic:TrafficSystem,people:PeopleSystem) {
    for(const v of g.cars) traffic.remove(v.id);
    for(const id of g.people) people.remove(id);
    this.groups.delete(p);
  }
  clear(traffic:TrafficSystem,people:PeopleSystem) {
    for(const [p,g] of this.groups) this.drop(p,g,traffic,people);
    this.streets.blast=undefined; this.held=false; this.reply=undefined;
    this.retire(traffic,true); this.revision=-1;
  }
  private retire(traffic:TrafficSystem,all:boolean) {
    const {cab}=this.host;
    for(const [e,v] of this.parked) if(all || this.streets.active.some(p=>p.kind==='taxis' && p.edge===e) || Math.hypot(cab.x-v.x,cab.z-v.z)>220) {
      traffic.remove(v.id); this.parked.delete(e);
    }
    if(all) this.lastX=Infinity;
  }
  /** People who have given up on the snow, hazard lights on. The same kerb bays on every visit, away from junctions, narrow lanes and bus stops. */
  private bays(traffic:TrafficSystem) {
    const {map,cab}=this.host,g=map.graph;
    if(Math.hypot(cab.x-this.lastX,cab.z-this.lastZ)<48) return;
    this.lastX=cab.x; this.lastZ=cab.z; this.retire(traffic,false);
    for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) {
      const point=g.nearestEdge(cab.x+i*60,cab.z+j*60,{maxDist:42,profile:'car'});
      if(!point || this.streets.active.some(p=>p.kind==='taxis' && p.edge===point.edge) || this.parked.has(point.edge) || this.streets.closed.has(point.edge)) continue;
      const e=g.edges[point.edge];
      if(e.width<8.5 || e.length<36 || e.bridge || e.tunnel || !e.car) continue;
      const q=along(e.pts,e.length*(.38+.24*((point.edge*17)%13)/13)), r=e.width/2-1.16;
      const x=q.x+r*q.dz,z=q.z-r*q.dx,heading=Math.atan2(q.dx,-q.dz);
      if(Math.hypot(cab.x-x,cab.z-z)<7 || Math.hypot(cab.x-x,cab.z-z)>175 ||
        this.streets.active.some(p=>p.kind==='bay' && Math.hypot(x-p.x,z-p.z)<(p.radius??2.2)+3) ||
        map.solidsNear(x,z,2.75).some(o=>o.minY<q.y+2 && o.maxY>q.y+.3) ||
        traffic.vehicles.some(v=>Math.hypot(v.x-x,v.z-z)<7)) continue;
      this.parked.set(point.edge,this.car(traffic,point.edge%4?'car':'van',{x,z,heading}));
    }
  }
  update(traffic:TrafficSystem,people:PeopleSystem) {
    const {cab,tick,time}=this.host, {active,revision}=this.streets;
    if(this.revision!==revision || tick%20===0) {
      if(this.revision!==revision) this.lastX=Infinity;
      this.revision=revision;
      const near=(p:StreetPiece)=>Math.hypot(cab.x-p.x,cab.z-p.z)<180;
      for(const [p,g] of this.groups) if(!near(p) || !active.includes(p as typeof active[number])) this.drop(p,g,traffic,people);
      for(const p of active) if(placements.has(p.kind) && near(p) && !this.groups.has(p)) this.add(p,traffic,people);
      if(active.some(p=>p.kind==='park')) this.bays(traffic); else if(this.parked.size) this.retire(traffic,true);
    }
    const pressed=!!readCabKit(cab)?.brassHorn;
    if(pressed && !this.held) {
      const {x,y,z,heading}=cab;
      this.streets.blast={time,x,y,z,heading};
      for(const [p,g] of this.groups) if(p.kind==='taxis' && !this.answered && Math.hypot(x-p.x,z-p.z)<75) {
        // The nearest driver answers first. The others take it up along the river.
        const distance=(v:Vehicle)=>Math.hypot(x-v.x,z-v.z);
        this.reply={since:time,cars:g.cars.slice().sort((a,b)=>distance(a)-distance(b)),next:0};
        this.answered=true;
      }
    }
    this.held=pressed;
    if(this.streets.blast && time-this.streets.blast.time>3.5) this.streets.blast=undefined;
    if(!active.some(p=>p.kind==='taxis')) {this.answered=false; this.reply=undefined;}
    const reply=this.reply;
    if(reply && time-reply.since>=.35+reply.next*.074) {
      const v=reply.cars[reply.next++];
      if(traffic.vehicles.includes(v)) this.host.emit('horn',{vehicle:v.id,x:v.x,z:v.z,seconds:.21+.08*(reply.next%5),why:'thanks'});
      if(reply.next===reply.cars.length) this.reply=undefined;
    }
    for(const v of this.parked.values()) { v.indicator=2; v.braking=false; }
    for(const [p,g] of this.groups) {
      for(const v of g.cars) { v.indicator=p.kind==='standing'?2:0; v.braking=false; }
      if(p.kind==='salute') {
        const distance=Math.hypot(cab.x-p.x,cab.z-p.z);
        g.people.forEach((id,i)=>people.set(id,{anim:cab.forHire && distance<29+i*1.9 ? 'hail':'idle'}));
      }
      if(p.kind==='cortege') {
        if(!g.turn && cab.savoy && Math.hypot(cab.x-p.x,cab.z-p.z)<32)
          g.turn={time,headings:g.cars.map(v=>v.heading)};
        if(g.turn) {
          const {time:start,headings}=g.turn;
          for(let i=0;i<g.cars.length;i++) {
            const t=Math.min(1,Math.max(0,(time-start-.4-i*.155)/(p.seconds??2)));
            const v=g.cars[i], sign=i%2?1:-1;
            v.heading=headings[i]+sign*Math.PI*t*t*(3-2*t);
            v.steer=sign*Math.sin(Math.PI*t)*.92;
            v.indicator=t>0 && t<1 ? sign : 0;
          }
        }
      }
      if(p.kind==='rush') {
        // Walk the pavement in both directions. Stagger the rows at the ends of the queue.
        const rows=p.rows??1, gap=p.spacing??1, span=gap*Math.ceil(g.people.length/rows);
        g.people.forEach((id,i)=>{
          const row=i%rows, sign=row%2?-1:1;
          const d=sign*((Math.floor(i/rows)*gap+(time-g.since)*(1.22+.09*row)+.2*row)%span-span/2);
          const {x,z}=this.kerb(p,d,.81*row+.11*Math.cos(19*i));
          people.set(id,{x,z,heading:p.heading+(sign<0?Math.PI:0),anim:'walk'});
        });
      }
      if(p.kind==='leaving') {
        const n=p.rows??1;
        g.people.forEach((id,i)=>{
          const t=(time-g.since)*1.24;
          const r=((t+Math.floor(i/n)*1.44)%16)-8;
          const {x,z}=at(p,(i%n)*1.45+.22*Math.cos(i),r);
          people.set(id,{x,z,anim:'walk'});
        });
      }
    }
  }
}
