import { stoplight } from '../../contracts/setpieces';
import { expect, it } from 'vitest';
import { cabKit, NO_INPUT, type EdgePos, type SimWorld } from '../../contracts';
import { loadSimMap } from '../../map';
import { fileSource } from '../../map/node';
import { along, project } from '../../map/line';
import { Pilot, TEMPERS } from '../../game/pilot';
import { createSimWorld, TICK } from '../world';
import { createTraffic } from '../traffic';
import cues from '../../../content/setpieces.json';

const map = await loadSimMap(fileSource());
const piece = (w: SimWorld, id: string) => w.streets!.active.find(p => p.id === id)!;

it('locates the calendar on this bake and keeps simultaneous worlds independent', () => {
  const w = createSimWorld({ map }), other = createSimWorld({ map });
  for (const cue of cues) w.streets!.set(cue.id, true);
  expect(w.streets!.active.map(p => p.id)).toEqual(cues.map(c => c.id));
  const p = piece(w,'pride');
  expect(w.map.solidsNear(p.x,p.z,1).some(s => s.temporary)).toBe(true);
  expect(other.map.solidsNear(p.x,p.z,1).some(s => s.temporary)).toBe(false);
  w.streets!.clear(); w.setClock({month:6,day:26,minutes:599.99});
  expect(piece(w,'pride')).toBeUndefined();
  for(let i=0;i<12;i++) w.step(NO_INPUT);
  expect(piece(w,'pride')).toBe(p);
  w.setClock({minutes:1140}); expect(piece(w,'pride')).toBeUndefined();
  w.setClock({month:4,day:25,minutes:670});
  const tram = piece(w,'tram');
  expect(w.map.streetRules!.closed.has(tram.edge)).toBe(true);
  expect(w.map.graph.route({edge:tram.edge,t:2},{edge:tram.edge,t:20},'car')).toBeNull();
  expect(w.map.graph.route({edge:tram.edge,t:2},{edge:tram.edge,t:20},'cab')).toBeTruthy();
});

function drive(w: SimWorld, from: EdgePos, to: EdgePos) {
  const r = w.map.graph.route(from,to,'cab')!, a = r.pts;
  w.placeCab(a[0],a[2],Math.atan2(a[3]-a[0],a[2]-a[5]));
  const pilot = new Pilot(w,TEMPERS.brisk);
  pilot.go(to,{x:a.at(-3)!,z:a.at(-1)!});
  const hits: number[] = [];
  w.on('collision',e=>{if(e.with==='solid' && e.id<=-1000) hits.push(e.id);});
  for(let i=0;i<5000 && pilot.far>4;i++) w.step(pilot.drive(TICK));
  expect(pilot.far,pilot.debug()).toBeLessThanOrEqual(4);
  expect(hits).toEqual([]);
}
it('diverts both profiles around the Carnival cordon and drives through after the sweepers open one lane', () => {
  const w=createSimWorld({map,clock:{month:8,day:30,minutes:1319,rate:0}}), g=w.map.graph;
  const p=piece(w,'carnival'), e=g.edges[p.edge], t=project(e.pts,p.x,p.z).t;
  const from=g.nearestEdge(-4812,-416)!, to=g.nearestEdge(-4973,-385)!;
  for (const mode of ['car','cab'] as const) {
    expect(map.graph.route(from,to,mode)!.steps.some(s=>s.edge===e.id)).toBe(true);
    const r=g.route(from,to,mode);
    expect(r).toBeTruthy(); expect(r!.steps.some(s=>s.edge===e.id)).toBe(false);
  }
  w.setClock({minutes:1320}); expect(piece(w,'carnival')).toBeUndefined();
  drive(w,{edge:e.id,t:t-37},{edge:e.id,t:t+34});
});

it('brakes a scripted car before the barrier, then releases it', () => {
  const w=createSimWorld({map,traffic:createTraffic,density:{traffic:0},clock:{month:8,day:30,minutes:1000,rate:0}});
  const p=piece(w,'carnival'), e=map.graph.edges[p.edge], at=project(e.pts,p.x,p.z).t;
  const r=map.graph.route({edge:e.id,t:at-30},{edge:e.id,t:at+32},'car')!;
  w.placeCab(p.x+20,p.z+25,0);
  const id=w.spawnVehicle({kind:'car',x:r.pts[0],z:r.pts[2],heading:p.heading,route:r.pts});
  const v=w.vehicles.find(v=>v.id===id)!;
  const dist=()=>project(e.pts,v.x,v.z).t-at;
  for(let i=0;i<840;i++)w.step(NO_INPUT);
  expect(dist()).toBeLessThan(-2); expect(dist()).toBeGreaterThan(-10); expect(v.speed).toBeLessThan(.1);
  w.streets!.set('carnival',false);
  for(let i=0;i<600;i++)w.step(NO_INPUT);
  expect(dist()).toBeGreaterThan(5);
});

it('adds the flowers and duck separately, then opens the turn on New Year’s Eve', () => {
  const w=createSimWorld({map,clock:{month:1,day:8,minutes:700,rate:0}});
  const ids=()=>w.streets!.active.map(p=>p.id);
  expect(ids()).toContain('hole'); expect(ids()).not.toContain('flowers');
  w.setClock({month:3}); expect(ids()).toContain('flowers'); expect(ids()).not.toContain('duck');
  w.setClock({month:4}); expect(ids()).toContain('duck');
  const p=piece(w,'hole'), edge=p.edge, e=map.graph.edges[edge], at=project(e.pts,p.x,p.z).t;
  drive(w,{edge,t:Math.max(1,at-30)},{edge,t:Math.min(e.length-1,at+31)});
  w.setClock({month:12,day:31,minutes:599}); expect(ids()).toContain('hole');
  w.setClock({minutes:600}); expect(ids()).toContain('patch');
  expect(ids().filter(id=>['hole','flowers','duck'].includes(id))).toEqual([]);
  expect(w.map.solidsNear(p.x,p.z,2).some(s=>s.temporary)).toBe(false);
  w.setClock({month:1,day:1,minutes:10}); expect(ids()).toContain('patch');
});

function bridge(distance: number, side=2, traffic=false) {
  const w=createSimWorld({map,clock:{month:8,day:30,minutes:900,rate:0},traffic:traffic?createTraffic:undefined,density:{traffic:0}});
  const lift=w.streets!.lift!,p=lift.site,s=Math.sin(p.heading),c=Math.cos(p.heading);
  const at=(d: number,r=2)=>({x:p.x+d*s+r*c,z:p.z-d*c+r*s,heading:p.heading+Math.PI});
  const start=at(distance,side), chain=(v:{x:number;z:number})=>(v.x-p.x)*s-(v.z-p.z)*c;
  w.placeCab(start.x,start.z,start.heading);
  expect(chain(w.cab)).toBeCloseTo(distance,1);
  const incidents: string[]=[], bells: string[]=[];
  w.on('rescued',()=>incidents.push('reset')); w.on('collision',e=>incidents.push(e.with));
  w.on('bridgeBell',e=>bells.push(e.id));
  return {w,lift,at,chain,bells,incidents};
}
it('crosses between the towers at speed, flies clear, lands on the south leaf and keeps driving',()=>{
  const {w,lift,chain,incidents,bells}=bridge(120);
  const release:boolean[]=[]; w.on('cabAction',e=>{if(e.action==='jump')release.push(e.active);});
  cabKit(w.cab).fittings={jump:true}; let air=false,peak=0;
  for(let i=0;i<1500 && chain(w.cab)>-110;i++){
    w.step({...NO_INPUT,jump:chain(w.cab)<6 && chain(w.cab)>4,throttle:w.cab.speed<11?1:.18});
    air ||= w.cab.airborne; peak=Math.max(peak,w.cab.y);
  }
  expect(chain(w.cab)).toBeLessThan(-105); expect(lift.gate).toBe(1);
  expect(release).toEqual([true,false]); expect(peak).toBeGreaterThan(18); expect(air).toBe(true); expect(w.cab.airborne).toBe(false);
  expect(incidents).toEqual([]); expect(bells[0]).toBe('bridge');
});
it('carries a stationary cab, then lowers on time, even past the end of the ride',()=>{
  const {w,lift,chain,incidents,bells}=bridge(4);
  for(let i=0;i<360;i++)w.step({...NO_INPUT,handbrake:true});
  expect(lift.angle).toBeGreaterThan(.17); expect(w.cab.y).toBeGreaterThan(18);
  w.streets!.set('bridge',false);
  for(let i=0;i<770;i++)w.step({...NO_INPUT,handbrake:true});
  expect(lift.running).toBe(false); expect(lift.angle).toBe(0); expect(lift.gate).toBe(0);
  expect(chain(w.cab)).toBeCloseTo(4,0); expect(w.cab.y).toBeCloseTo(13.55,1);
  expect(incidents).toEqual([]); expect(bells).toEqual(['bridge','bridge']);
});
it('allows reversing and a missed take-off without a rescue',()=>{
  for(const reverse of [true,false]) {
    const {w,lift,chain,incidents}=bridge(15);
    for(let i=0;i<1170;i++) w.step({...NO_INPUT,handbrake:i<320,reverse,throttle:reverse && i>=320?1:0});
    expect(lift.running).toBe(false); expect(incidents).toEqual([]);
    if(reverse) expect(chain(w.cab)).toBeGreaterThan(100);
    expect(w.cab.damage).toBe(0);
  }
});
it('holds a car at the north gate until the leaves are down',()=>{
  const {w,at,lift,chain}=bridge(12,-2,true), g=w.map.graph, a=at(110), b=at(-115);
  const route=g.route(g.nearestEdge(a.x,a.z)!,g.nearestEdge(b.x,b.z)!,'car')!.pts;
  const id=w.spawnVehicle({...a,kind:'car',route,pace:10}), v=w.vehicles.find(v=>v.id===id)!;
  for(let i=0;i<850;i++)w.step({...NO_INPUT,handbrake:true});
  expect(chain(v)).toBeGreaterThan(lift.spec.gate+2); expect(chain(v)).toBeLessThan(lift.spec.gate+9); expect(v.speed).toBeLessThan(.1);
  for(let i=0;i<540;i++)w.step({...NO_INPUT,handbrake:true});
  expect(chain(v)).toBeLessThan(lift.spec.gate-8);
});

it('lays snow progressively, sends buses home, leaves people at the kerb with their hazard lights on until after midnight',()=>{
  const w=createSimWorld({map,clock:{month:12,day:31,minutes:245,rate:0},traffic:createTraffic});
  expect(w.weather.snow).toBeGreaterThan(.4); expect(w.weather.snowCover).toBeLessThan(.1);
  w.setClock({minutes:450}); expect(w.weather.snowCover).toBeGreaterThan(.85);
  const p=piece(w,'snow'); w.placeCab(p.x,p.z,p.heading);
  for(let i=0;i<60;i++) w.step(NO_INPUT);
  const pulledIn=()=>w.vehicles.filter(v=>v.indicator===2 && !v.speed && (v.kind==='car' || v.kind==='van')), parked=pulledIn();
  expect(parked.length).toBeGreaterThan(0);
  w.setClock({minutes:1340});
  expect(w.map.streetRules?.flow).toBeLessThan(.05);
  w.placeCab(p.x,p.z,p.heading); w.step(NO_INPUT);
  expect(w.vehicles.some(v=>v.kind==='bus')).toBe(false);
  expect(w.vehicles.length-pulledIn().length).toBeLessThan(10);
  w.setClock({month:1,day:1,minutes:89}); w.step(NO_INPUT);
  expect(w.map.streetRules?.offDuty?.has('bus')).toBe(true);
  w.setClock({minutes:90}); w.step(NO_INPUT);
  for(const v of parked) expect(w.vehicles).not.toContain(v);
});
it('closes successive rings, disperses the queue and drives in snow through the released cordon',()=>{
  const w=createSimWorld({map,clock:{month:12,day:31,minutes:839,rate:0}});
  for(const [hour,id] of [[14,'westminster'],[17,'nye-mall'],[19,'nurse'],[20,'shaftesbury']] as const) {
    w.setClock({minutes:hour*60-1}); expect(piece(w,id)).toBeUndefined();
    w.setClock({minutes:hour*60}); expect(w.map.streetRules!.closed.has(piece(w,id).edge)).toBe(true);
  }
  w.setClock({minutes:1040});
  const q=piece(w,'queue'); w.placeCab(q.x-24,q.z+18,q.heading); w.step(NO_INPUT);
  expect(w.peds).toHaveLength(64); w.setClock({minutes:1080}); w.step(NO_INPUT); expect(w.peds).toHaveLength(0);
  const h=piece(w,'home'); w.placeCab(h.x,h.z-14,h.heading); w.step(NO_INPUT);
  expect(w.peds).toHaveLength(42);
  const x=w.peds[0].x; for(let i=0;i<30;i++) w.step(NO_INPUT); expect(w.peds[0].x).not.toBe(x);
  w.setClock({minutes:1390});
  const a=piece(w,'alan'); w.placeCab(a.x-14,a.z,a.heading); w.step(NO_INPUT);
  expect(w.vehicles.some(v=>v.kind==='van' && v.indicator===2 && Math.hypot(v.x-a.x,v.z-a.z)<1)).toBe(true);
  w.streets!.set('alan',false); w.step(NO_INPUT);
  expect(w.map.streetRules!.closed.has(a.edge)).toBe(false);
  drive(w,{edge:a.edge,t:4},{edge:a.edge,t:59});
});
it('drives between forty lit cabs while the river crowd waits, then lets the clock catch up',()=>{
  const w=createSimWorld({map,clock:{month:12,day:31,minutes:1439,rate:0}});
  const p=piece(w,'river'),s=Math.sin(p.heading),c=Math.cos(p.heading);
  w.placeCab(p.x-s*38,p.z+c*38,p.heading); w.step(NO_INPUT);
  const rank=w.vehicles.filter(v=>v.kind==='cab' && !v.occupied);
  expect(rank).toHaveLength(40);
  for(let i=0;i<rank.length;i++)for(let j=0;j<i;j++)
    expect(Math.hypot(rank[i].x-rank[j].x,rank[i].z-rank[j].z)).toBeGreaterThan(4.8);
  expect(w.peds.length).toBeGreaterThanOrEqual(62);
  const collisions:number[]=[]; w.on('collision',e=>collisions.push(e.id));
  for(let i=0;i<520;i++) w.step({...NO_INPUT,throttle:w.cab.speed<8?.83:.11});
  expect((w.cab.x-p.x)*s-(w.cab.z-p.z)*c).toBeGreaterThan(5);
  expect(collisions).toEqual([]);
  w.setClock({minutes:1430}); expect(w.streets?.stoppedAt).toBeUndefined();
  w.setClock({minutes:1431}); expect(w.streets?.stoppedAt).toBe(1431);
  w.setClock({month:1,day:1,minutes:8}); expect(piece(w,'blackout')).toBeTruthy();
  expect(w.streets?.stoppedAt).toBe(1431);
  w.setClock({minutes:9}); expect(piece(w,'blackout')).toBeUndefined();
  expect(w.streets?.stoppedAt).toBeUndefined();
  w.setClock({minutes:91}); w.step(NO_INPUT);
  expect(w.vehicles).toHaveLength(0); expect(w.peds).toHaveLength(0);
});

it('sees the hat for two seconds in fog, next to a night bus that has stopped for him, and never hits a person',()=>{
  const w=createSimWorld({map,clock:{month:10,day:31,minutes:84,rate:0}}),p=piece(w,'hat');
  const h=p.heading,s=Math.sin(h),c=Math.cos(h);
  w.placeCab(p.x-s*17-2*c,p.z+c*17-2*s,h);
  const hits:number[]=[]; w.on('collision',e=>hits.push(e.id));
  for(let i=0;i<120;i++) w.step({...NO_INPUT,throttle:.8});
  expect(w.weather.fog).toBeGreaterThan(.8); expect(w.streets?.sight?.id).toBe('hat');
  expect(w.vehicles.some(v=>v.kind==='bus' && v.label.startsWith('N279') && v.indicator===2 && !v.speed)).toBe(true);
  w.step(NO_INPUT); expect(w.streets?.sight).toBeUndefined();
  for(let i=0;i<135;i++)w.step({...NO_INPUT,throttle:.35});
  expect((w.cab.x-p.x)*s-(w.cab.z-p.z)*c).toBeGreaterThan(8);
  expect(hits).toEqual([]);
});

it('stands a traffic light opposite the hut from February on, red but for forty minutes a night, and one in Sutton Row',()=>{
  const w=createSimWorld({map,clock:{month:1,day:20,minutes:230,rate:0}}), shows=(id:string,month:number,day:number,minutes:number)=>{ w.setClock({month,day,minutes}); const p=piece(w,id); return p && stoplight(p,w.clock,w.streets!.active); };
  expect(shows('night-watch',1,20,230)).toBeUndefined();
  for(const [m,d,t,colour] of [[2,9,219,'red'],[2,9,221,'green'],[2,9,259.9,'amber'],[2,9,261,'red'],[9,6,230,'green'],[9,7,230,'red'],[10,31,230,'red'],[10,31,1000,'green'],[10,31,1111,'red'],[11,5,230,'green'],[12,31,1439,'red'],[1,1,4,'red'],[1,1,6,'green']] as const)
    expect(shows('night-watch',m,d,t),`${d}.${m}. at ${t}`).toBe(colour);
  expect(shows('dead-end-light',1,20,127)).toBe('red'); expect(shows('dead-end-light',1,20,150)).toBe('green');
  w.streets!.set('dead-end-light-red',true); expect(stoplight(piece(w,'dead-end-light'),w.clock,w.streets!.active)).toBe('red');
  expect(shows('dead-end-light',7,1,130)).toBeUndefined();
  w.setClock({month:2,day:9,minutes:600}); const p=piece(w,'night-watch'); expect(w.map.solidsNear(p.x,p.z,1).some(s=>s.temporary)).toBe(true);
});
it('walks both sides of a stream of commuters on the strike day',()=>{
  const w=createSimWorld({map,clock:{month:7,day:16,minutes:800,rate:0}});
  const q=piece(w,'strike'); w.placeCab(q.x-15,q.z,q.heading); w.step(NO_INPUT);
  expect(w.peds.length).toBe(64);
  const before=w.peds.slice(0,2).map(p=>p.x);
  for(let i=0;i<30;i++)w.step(NO_INPUT);
  expect((before[0]-w.peds[0].x)*(before[1]-w.peds[1].x)).toBeLessThan(0);
  w.setClock({month:11}); expect(piece(w,'angels')).toBeTruthy();
  w.setClock({month:1,day:5}); expect(piece(w,'angels')).toBeTruthy();
  w.setClock({day:6}); expect(piece(w,'angels')).toBeUndefined();
});

it('reacts once to a press of the fitted brass horn and gets a reply down both ranks',()=>{
  const w=createSimWorld({map,traffic:createTraffic,density:{traffic:0},clock:{month:12,day:31,minutes:1439,rate:0}}),p=piece(w,'river');
  w.placeCab(p.x,p.z,p.heading);
  const replies:number[]=[]; w.on('horn',e=>{ if(e.why==='thanks') replies.push(e.vehicle); });
  const toot={...NO_INPUT,brassHorn:true,throttle:.55};
  w.step(toot); expect(w.streets?.blast).toBeUndefined();
  cabKit(w.cab).fittings={brassHorn:true}; w.step({...NO_INPUT,horn:true});
  expect(w.streets?.blast).toBeUndefined();
  w.step(toot);const pulse=w.streets?.blast!;
  expect(pulse.x).toBeCloseTo(p.x,0); expect(pulse.z).toBeCloseTo(p.z,0);
  for(let i=0;i<66;i++) w.step(toot);
  expect(w.streets?.blast).toBe(pulse);
  for(let i=0;i<170;i++) w.step(NO_INPUT);
  expect(w.streets?.blast).toBeUndefined();
  expect(Math.hypot(w.cab.x-pulse.x,w.cab.z-pulse.z)).toBeGreaterThan(2);
  expect(new Set(replies).size).toBe(40);
  w.step(toot); for(let i=0;i<246;i++) w.step(NO_INPUT);
  expect(replies).toHaveLength(40);
  expect(w.streets?.blast).toBeUndefined();
});

it('keeps the brass horn sealed until the last night, including a held press',()=>{
  const w=createSimWorld({map,clock:{month:7,day:16,minutes:1050,rate:0}}),p=piece(w,'kennington');
  w.placeCab(p.x,p.z,p.heading);
  cabKit(w.cab).fittings={brassHorn:true};
  const denied:boolean[]=[], actions:boolean[]=[];
  w.on('brassSealed',e=>denied.push(e.spent));
  w.on('cabAction',e=>{ if(e.action==='brassHorn') actions.push(e.active); });
  const press={...NO_INPUT,brassHorn:true};
  w.step(press); w.step(press);
  expect(w.cab.horn).toBe(false); expect(w.streets?.blast).toBeUndefined();
  w.setClock({month:12,day:31,minutes:1439});
  w.streets!.set('brass',true); w.step(press);
  expect(actions).toEqual([]);
  w.step(NO_INPUT); w.step(press); w.step(NO_INPUT); w.step(press);
  expect(actions).toEqual([true,false]); expect(denied).toEqual([false,true]);
});

it('leaves Carnival Monday open until ten, and leaves room to slip past the tunnel boards',()=>{
  const w=createSimWorld({map,clock:{month:8,day:30,minutes:599,rate:0}});
  expect(piece(w,'carnival')).toBeUndefined(); expect(piece(w,'westbourne')).toBeTruthy();
  w.setClock({minutes:600}); expect(piece(w,'carnival')).toBeTruthy(); expect(piece(w,'carnival-east')).toBeTruthy();
  w.setClock({minutes:1320}); expect(piece(w,'carnival-east')).toBeUndefined();
  w.setClock({month:4,day:25,minutes:670});
  const p=piece(w,'marathon'), e=map.graph.edges[p.edge], t=project(e.pts,p.x,p.z).t;
  expect(map.graph.names[e.name]).toBe('Kingsway');
  expect(w.map.streetRules!.closed.has(p.edge)).toBe(true);
  drive(w,{edge:p.edge,t:Math.max(0,t-33)},{edge:p.edge,t:Math.min(e.length,t+14)});
});

it('drives the length of the empty tram tunnel against the usual flow and comes up behind the marshal',()=>{
  const w=createSimWorld({map,clock:{month:4,day:25,minutes:680,rate:0}});
  const p=piece(w,'marathon'), g=w.map.graph, tunnel=g.edges[piece(w,'tram').edge];
  const ramp=g.nodes[tunnel.a].edges.map(i=>g.edges[i]).find(e=>e!==tunnel && e.name===tunnel.name)!;
  const line=Float32Array.from([...ramp.pts,...tunnel.pts,...g.edges[p.edge].pts]);
  const mouth=project(line,p.x,p.z).t, s=Math.sin(p.heading), c=Math.cos(p.heading);
  w.placeCab(p.x+12*s+3.1*c,p.z-12*c+3.1*s,p.heading+Math.PI);
  const incidents:number[]=[];
  w.on('collision',e=>incidents.push(e.id)); w.on('rescued',()=>incidents.push(-1));
  const left=()=>project(line,w.cab.x,w.cab.z).t;
  let low=w.cab.y;
  for(let i=0;i<6000 && left()>7;i++){
    // Aim past the end of the board, then back on the centre line of the single lane.
    const t=left(), q=along(line,t-5), side=(3.1+p.offset)*Math.min(1,Math.max(0,(t-mouth+17)/14));
    const aim=Math.atan2(q.x+c*side-w.cab.x,w.cab.z-q.z-s*side);
    const steer=Math.max(-1,Math.min(1,1.6*Math.sin(aim-w.cab.heading)));
    w.step({...NO_INPUT,steer,throttle:w.cab.speed<7?.62:0,brake:w.cab.speed>7.5?.27:0});
    low=Math.min(low,w.cab.y);
  }
  expect(left()).toBeLessThan(7);
  expect(w.cab.y-low).toBeGreaterThan(5);
  expect(incidents).toEqual([]);
});

it('answers a Savoy turn in order with forty lit cabs on Vauxhall Bridge',()=>{
  const w=createSimWorld({map,clock:{month:9,day:26,minutes:940,rate:0}});
  const p=piece(w,'cortege');
  w.placeCab(p.x,p.z,p.heading+Math.PI); w.step(NO_INPUT);
  const cars=w.vehicles.filter(v=>v.kind==='cab' && !v.occupied);
  expect(cars.length).toBe(40);
  for(let i=0;i<40;i++) for(let j=0;j<i;j++) expect(Math.hypot(cars[i].x-cars[j].x,cars[i].z-cars[j].z)).toBeGreaterThan(5.3);
  const h=cars.map(v=>v.heading), turned=()=>cars.filter((v,i)=>Math.cos(v.heading-h[i])<-.99);
  const incidents:number[]=[]; w.on('collision',e=>incidents.push(e.id));
  for(let t=0;t<240;t++)w.step({...NO_INPUT,savoy:true});
  expect(turned().length).toBeGreaterThan(0); expect(turned().length).toBeLessThan(40);
  for(let t=0;t<360;t++)w.step(NO_INPUT);
  expect(turned()).toHaveLength(40); expect(incidents).toEqual([]);
});

it('opens Sutton Row for the cab, adds the snowman’s arms and keeps the run clear',()=>{
  const w=createSimWorld({map,clock:{month:12,day:31,minutes:719,rate:0}});
  expect(piece(w,'snowman')).toBeUndefined();
  w.setClock({minutes:720}); expect(piece(w,'snowman')).toBeTruthy();
  expect(piece(w,'snow-arms')).toBeUndefined();
  w.setClock({minutes:1409}); expect(piece(w,'snow-arms')).toBeTruthy();
  expect(piece(w,'ears')).toBeTruthy(); expect(piece(w,'clipboard')).toBeTruthy();
  const posts=()=>w.map.solidsNear(-208,-1292,2).filter(o=>o.kind==='bollard');
  const closed=posts().length;
  for(const end of ['east','west']) {
    const p=piece(w,'door-sutton-row-'+end);
    for(const side of [-1,1]) {
      const x=p.x+side*p.spacing!*.5*Math.cos(p.heading), z=p.z+side*p.spacing!*.5*Math.sin(p.heading);
      const solid=w.map.solidsNear(x,z,.15).find(o=>o.kind==='bollard' && o.minX<=x && x<=o.maxX && o.minZ<=z && z<=o.maxZ);
      expect(solid).toBeTruthy();
    }
  }
  w.setClock({minutes:1410}); expect(piece(w,'sutton')).toBeTruthy();
  expect(posts().length).toBeLessThan(closed);
  const s=.914,c=.406,h=Math.atan2(-s,-c);
  const incidents:number[]=[];
  w.on('collision',e=>incidents.push(e.id)); w.on('rescued',()=>incidents.push(-1));
  for(const offset of [-.65,0,.65]) {
    w.placeCab(-194+26*s+c*offset,-1299-26*c+s*offset,h);
    const d=()=>(w.cab.x+194)*s-(w.cab.z+1299)*c;
    for(let i=0;i<900 && d()>-31;i++){
      const side=(w.cab.x+194)*c+(w.cab.z+1299)*s-offset;
      const steer=Math.min(1,Math.max(-1,Math.sin(h+Math.atan2(side,7)-w.cab.heading)*2));
      w.step({...NO_INPUT,throttle:w.cab.speed<5?.67:.12,steer});
    }
    expect(d()).toBeLessThan(-30);
  }
  expect(incidents).toEqual([]);
  w.streets!.set('sutton',false); expect(posts()).toHaveLength(closed);
});

it('restores the knocker in July and raises arms for a lit cab on the final run',()=>{
  const w=createSimWorld({map,clock:{month:7,day:16,minutes:839,rate:0}});
  expect(piece(w,'door-maisies-door')).toBeTruthy(); expect(piece(w,'hand')).toBeUndefined();
  w.setClock({minutes:840}); expect(piece(w,'hand')).toBeTruthy();
  w.setClock({month:12,day:31,minutes:1415});
  const p=piece(w,'hail-soho');
  w.placeCab(p.x+7,p.z,p.heading); w.cab.forHire=true; w.step(NO_INPUT);
  expect(w.peds.filter(p=>p.anim==='hail').length).toBeGreaterThanOrEqual(8);
  w.cab.forHire=false; w.step(NO_INPUT);
  expect(w.peds.some(p=>p.anim==='hail')).toBe(false);
});

it('lets one vehicle at a time past the cone on Lancaster Place',()=>{
  const w=createSimWorld({map,traffic:createTraffic,density:{traffic:0},clock:{month:4,day:25,minutes:680,rate:0}});
  const p=piece(w,'nigel'), s=Math.sin(p.heading), c=Math.cos(p.heading);
  const at=(d:number)=>({x:p.x+s*d-c*p.offset,z:p.z-c*d-s*p.offset,heading:p.heading});
  const route=Float32Array.from(Array.from({length:80},(_,i)=>at(i*1.25-17)).flatMap(q=>[q.x,p.y,q.z]));
  w.placeCab(p.x-17,p.z-15,0);
  const cars=[-6,-14].map(d=>{
    const id=w.spawnVehicle({...at(d),kind:'car',route,pace:5});
    return w.vehicles.find(v=>v.id===id)!;
  });
  const crossed=[0,0];
  for(let i=1;i<=600;i++){
    w.step(NO_INPUT);
    cars.forEach((v,j)=>{
      if(!crossed[j] && (v.x-p.x)*s-(v.z-p.z)*c>0) crossed[j]=i;
    });
  }
  expect(crossed[0]).toBeGreaterThan(0);
  expect(crossed[1]-crossed[0]).toBeGreaterThan(3/TICK);
});

it('keeps the shelter stop free of parked cars on the last night',()=>{
  const w=createSimWorld({map,clock:{month:12,day:31,minutes:1438,rate:0}});
  const q=map.place('hut').stop;
  w.placeCab(q.x,q.z,q.heading);
  const hits:number[]=[]; w.on('collision',e=>hits.push(e.id));
  for(let i=0;i<80;i++) w.step({...NO_INPUT,handbrake:true});
  expect(w.map.solidsNear(q.x,q.z,2).some(s=>s.kind==='parked')).toBe(false);
  const hut=piece(w,'hut'), crowd=w.peds.filter(v=>Math.hypot(v.x-hut.x,v.z-hut.z)<10);
  expect(crowd).toHaveLength(14);
  expect(crowd.filter(v=>v.x<hut.x-3)).toHaveLength(8);
  expect(crowd.filter(v=>v.x>hut.x+3)).toHaveLength(6);
  expect(Math.hypot(w.cab.x-q.x,w.cab.z-q.z)).toBeLessThan(.6);
  expect(hits).toEqual([]);
});

it('trades on Berwick Street by day and brings the lunch markets out only on weekdays', () => {
  // 8 January 2027 is a Friday.
  const w = createSimWorld({map, clock: {month: 1, day: 8, minutes: 479, rate: 0}});
  const markets = () => w.streets!.active.filter(p => p.model === 'market-stall');
  const venues = () => [...new Set(markets().map(p => map.graph.names[map.graph.edges[p.edge].name]))].sort();
  const soho = ['Berwick Street'], all = [...soho, 'Leather Lane', 'Lower Marsh'];
  expect(venues()).toEqual([]);
  w.setClock({minutes: 480}); expect(venues()).toEqual(soho);
  expect(new Set(markets().map(p => p.variant))).toEqual(new Set([0, 1, 2, 3]));
  w.setClock({minutes: 659}); expect(venues()).toEqual(soho);
  w.setClock({minutes: 660}); expect(venues()).toEqual(all);
  w.setClock({minutes: 900}); expect(venues()).toEqual(soho);
  w.setClock({minutes: 1080}); expect(venues()).toEqual([]);
  w.setClock({day: 9, minutes: 720}); expect(venues()).toEqual(soho);
  w.setClock({day: 10}); expect(venues()).toEqual([]);
  w.streets!.set('market-berwick-01', true); expect(markets()).toHaveLength(1);
  w.streets!.clear(); expect(venues()).toEqual([]);
  w.setClock({day: 11}); expect(venues()).toEqual(all);
  w.setClock({weekday: 0}); expect(venues()).toEqual([]);
});

it('gives every open market counter one matching footprint and removes it at closing', () => {
  const w = createSimWorld({map, clock: {month: 6, day: 8, minutes: 720, rate: 0}});
  const stalls = w.streets!.active.filter(p => p.model === 'market-stall');
  const solidAt = (x: number, z: number) => w.map.solidsNear(x,z,.1).filter(s => s.temporary);
  const ids = new Set<number>();
  for (const p of stalls) {
    const solids = solidAt(p.x,p.z);
    expect(solids, p.id).toHaveLength(1);
    const [s] = solids;
    ids.add(s.id);
    expect(w.map.streetRules!.blocked(p.x,p.y,p.z,p.heading,.2,.2)).toBe(true);
    expect(p.y).toBeCloseTo(map.ground(p.x,p.z,p.y).y, 2);
    // The counter turns across the cue bearing. Its long dimension runs along the street.
    expect(Math.abs(p.turn!)).toBe(90);
    const sin = Math.sin(p.heading), cos = Math.cos(p.heading);
    for (let i = 0; i < s.ring.length; i += 2) {
      const x = s.ring[i] - p.x, z = s.ring[i+1] - p.z;
      expect(Math.abs(x*sin - z*cos)).toBeCloseTo(1.4, 3);
      expect(Math.abs(x*cos + z*sin)).toBeCloseTo(.9, 3);
    }
    if (!p.road) expect(w.map.streetRules!.cost(p.edge)).toBe(1);
  }
  expect(ids.size).toBe(cues.filter(c => c.model === 'market-stall').length);
  w.setClock({minutes: 1200});
  for (const p of stalls) expect(solidAt(p.x,p.z)).toHaveLength(0);
});

it('stops a driven cab on each market row and lets it through the same pitch after closing', () => {
  for (const id of ['market-berwick-12', 'market-leather-01', 'market-lower-15']) {
    const w = createSimWorld({map, clock: {month: 6, day: 8, minutes: 720, rate: 0}});
    const p = piece(w,id), sin = Math.sin(p.heading), cos = Math.cos(p.heading);
    const solid = w.map.solidsNear(p.x,p.z,.1).find(s => s.temporary)!;
    const hits: number[] = [];
    w.on('collision', e => { if (e.with === 'solid') hits.push(e.id); });
    const go = () => {
      w.placeCab(p.x - 9*sin, p.z + 9*cos, p.heading);
      for (let i=0; i<150; i++) w.step({...NO_INPUT, throttle: .76}); // a second later it would be eased round the stall
      return (w.cab.x-p.x)*sin - (w.cab.z-p.z)*cos;
    };
    expect(go(), id).toBeLessThan(-3);
    expect(hits, id).toContain(solid.id);
    w.setClock({minutes: 1200});
    expect(go(), id).toBeGreaterThan(0);
  }
});

it('keeps the lunch market aisles clear for the routed cab', () => {
  const w = createSimWorld({map, clock: {month: 6, day: 8, minutes: 720, rate: 0}});
  const streets = w.streets!.active.filter(p => p.model === 'market-stall' && p.road);
  for (const edge of new Set(streets.map(p => p.edge))) {
    const length = map.graph.edges[edge].length;
    const route = w.map.graph.route({edge,t:1}, {edge,t:length-1}, 'cab')!;
    expect(route.length).toBeGreaterThan(length/2);
    const a = route.pts;
    for (let i=0; i+5<a.length; i+=3) {
      const h = Math.atan2(a[i+3]-a[i], a[i+2]-a[i+5]);
      expect(w.map.streetRules!.blocked(a[i],a[i+1],a[i+2],h,2.6,1.05)).toBe(false);
    }
  }
});
