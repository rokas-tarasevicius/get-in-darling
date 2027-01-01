import { U } from '../../core/shared';
import { night, flash, lamp, roofLamp } from './night';
import { stoplight } from '../../../contracts/setpieces';
import { stop } from './stops';
import type { Prop } from '../../../contracts/tile';
import { Brass } from './brass';
import { door } from './doors';
import { seasonal, drift } from './seasonal';
import { sitter } from './hat';
import { River } from './river';
import { BridgeView } from './bridge';
import type { CityTiles } from '../tiles';
import { carnations, duck, excavation, tarmac } from './excavation';
import type { Group } from 'three';
import type { SimWorld, StreetPiece } from '../../../contracts';
import type { CityView } from '../../contracts';
import { Kit, cone, fence, pale, red, remove, rubber, steel } from './kit';

function barrier(k: Kit,p: StreetPiece) {
  const n = Math.max(1,Math.round(p.width / (p.kind==='blocks'?1.12:1.94))), w=p.width/n;
  for(let i=0;i<n;i++) {
    const x=(i+.5)*w-p.width/2;
    if(p.kind==='blocks') {
      const c=i%2?pale:red;
      k.box(c,x,.115,0,w-.018,.24,.47);
      k.box(c,x,.406,0,w-.075,.47,.27);
      for(const s of [-1,1]) {
        k.box(c,x,.263,s*.157,w-.075,.2,.124,0,-s*.45);
        for(let j=-1;j<=1;j++) k.box(c,x+.235*j,.45,s*.132,.069,.32,.05);
        k.tube(c,x+s*(w/2-.045),.44,0,.072,.41);
      }
      k.box(c,x,.64,0,w-.056,.07,.29);
      k.tube(rubber,x+.18,.685,0,.043,.028);
    } else fence(k,x,0,w);
  }
  for(const s of [-1,1]) {
    for(let i=0;i<Math.ceil(p.width/2.5);i++) cone(k,(i+.5)*p.width/Math.ceil(p.width/2.5)-p.width/2,s*(.71+.09*(i%3)));
    for(const a of [-1,1]) {
      k.box(steel,a*.53,.64,s*.32,.035,1.32,.04,0,-s*.18);
      k.box(rubber,a*.53,.042,s*.32,.105,.09,.53);
    }
    k.box(steel,0,1.06,s*.488,1.31,.825,.033);
    k.sign(p.label.replace(' ','|'),0,1.06,s*.51,1.29,.81,s<0);
  }
}

export class StreetView {
  readonly brass:Brass;
  private current?: readonly StreetPiece[]; /** How many of them stand where the ground has arrived. */ private standing=0;
  private readonly seen = new Map<StreetPiece,Group>();
  private hooted=-99;
  readonly bridge: BridgeView; readonly river: River;
  constructor(private readonly city: CityView) { this.brass=new Brass(city); this.bridge=new BridgeView(city); this.river=new River(city); }
  /** Road works, stalls and signs come up in the middle of a drive: their shaders are made before that. */
  async warm() { const k=new Kit(this.city); k.box(red,0,0,0,.1,.1,.1); k.sign('.',0,0,0,.1,.1); const g=k.finish(); await this.city.prepare?.(g); remove(g); }
  update(world: SimWorld) {
    const active = world.streets?.active ?? [], {x,z} = this.city.camera.position;
    const tiles = (this.city as CityView & { tiles?: CityTiles }).tiles, cut=tiles?.roadCut;
    const open=active.some(p=>p.kind==='open');
    const hidden=(p:StreetPiece)=>open && (p.id==='clipboard' || p.id.startsWith('door-sutton-row'))
      || p.id==='door-admiralty-arch' && tiles?.hasLandmark('admiralty-arch')
      || p.kind==='lock' && !active.some(p=>p.id==='gate')
      || p.kind==='officer' && !active.some(g=>g.road==='closed' && g.edge===p.edge);
    const {arrived}=world.map, there=arrived && !arrived.whole ? active.filter(p=>arrived.here(p.x,p.z,Math.max(12,p.reach??0))) : active;
    if(tiles && (this.current!==active || this.standing!==there.length)) {
      this.current=active; this.standing=there.length;
      const props:Prop[]=[];
      for(const p of there) {
        if(p.model) props.push({kind:p.model,x:p.x,z:p.z,y:world.map.ground(p.x,p.z,p.y).y,variant:p.variant??0,text:p.label,heading:p.heading+Math.PI+(p.turn??0)*Math.PI/180});
        if(p.kind==='skip') props.push({kind:'skip',x:p.x,z:p.z,y:world.map.ground(p.x,p.z,p.y).y,variant:0,heading:p.heading+Math.PI/2});
        if(p.kind==='crossing') for(const side of [-1,1]) {
          const d=(p.width/2+.44)*side, x=p.x+d*Math.cos(p.heading), z=p.z+d*Math.sin(p.heading);
          props.push({kind:'belisha',x,z,y:world.map.ground(x,z,p.y).y,variant:0,heading:p.heading});
        }
      }
      tiles.streetProps(props,there.filter(p=>p.kind==='blossom').map(p=>({
        x:p.x,z:p.z,y:world.map.ground(p.x,p.z,p.y).y,species:'cherry',height:8,radius:3.7,
      })), active.some(p=>p.kind==='lights'),active.filter(p=>p.kind==='standing' || p.kind==='bay'));
    }
    this.brass.update(world,tiles);
    cut?.tracks.update(world); this.river.update(world);
    const lift=world.streets?.lift;
    if(lift) this.bridge.update(lift,world);
    cut?.set(lift?.angle && this.bridge.ready ? lift.site : active.find(p => p.kind === 'hole' && Math.hypot(p.x-x,p.z-z)<180));
    for (const [p,g] of this.seen) if (hidden(p) || !active.includes(p) || Math.hypot(p.x-x,p.z-z)>220) { remove(g); this.seen.delete(p); }
    for (const p of there) {
      if (hidden(p) || p.kind==='prop' || p.kind==='lift' || p.kind==='ship' || p.kind==='clear' || p.kind==='service' || (p.kind==='standing' && p.id!=='alan') || p.kind==='lights' || this.seen.has(p) || Math.hypot(p.x-x,p.z-z)>180) continue;
      const k=new Kit(this.city);
      switch (p.kind) {
        case 'hat': if(world.streets?.sight!==p) continue; sitter(k); break;
        case 'standing': roofLamp(k); break;
        case 'hole': excavation(k,p); break;
        case 'carnations': carnations(k); break;
        case 'duck': duck(k); break;
        case 'tarmac': tarmac(k,p); break;
        case 'blocks': case 'fence': case 'barrier': barrier(k,p); break;
        default: if(!seasonal(k,p) && !door(k,p) && !stop(k,p) && !night(k,p)) continue;
      }
      const g=k.finish(p.kind==='tarmac');
      g.position.set(p.x,world.map.ground(p.x,p.z,p.y).y,p.z); g.rotation.y=-p.heading;
      if (p.turn) g.rotation.y-=(p.turn*Math.PI)/180;
      if (p.kind==='tarmac') {
        const s = Math.sin(p.heading), c = Math.cos(p.heading), y = (x: number,z: number) => world.map.ground(p.x+x,p.z+z,p.y).y;
        g.rotation.order='YXZ'; g.rotation.x=Math.atan((y(s,-c)-y(-s,c))/2);
        g.rotation.z=Math.atan((y(c,s)-y(-c,-s))/2);
      }
      this.city.add(g); this.seen.set(p,g);
    }
    for(const [p,g] of this.seen) if(p.kind==='smoke') drift(g,world.time); else if(p.kind==='seller' || p.kind==='standing') flash(g,U.uCalm.value?0:world.time);
      else if(p.kind==='stoplight') {
        // It has been waved at and hooted at every night for a year. Now and then it thinks about it.
        if(world.cab.horn && Math.hypot(p.x-world.cab.x,p.z-world.cab.z)<32) this.hooted=world.time;
        const shows=stoplight(p,world.clock,active); lamp(g,shows==='red' && world.time-this.hooted<2.4 ? 'amber':shows);
      }
  }
  dispose() { this.brass.dispose(); this.bridge.dispose(); this.river.dispose(); for (const g of this.seen.values()) remove(g); this.seen.clear(); }
}
