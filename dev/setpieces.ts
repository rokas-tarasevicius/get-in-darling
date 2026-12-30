import { PeopleView } from '../src/view/people';
import { TrafficView } from '../src/view/traffic';
import { cabKit, NO_INPUT } from '../src/contracts';
import { httpSource, loadSimMap } from '../src/map';
import { createSimWorld } from '../src/sim/world';
import { createCityView } from '../src/view/core';
import { mapSource } from '../src/view/city/source';
import { StreetView } from '../src/view/city/setpieces';
import cues from '../content/setpieces.json';

const q = new URLSearchParams(location.search);
const world = createSimWorld({map:await loadSimMap(httpSource('/map/'))});
const city = createCityView(document.querySelector('canvas')!,mapSource('/'),'low',false);
const art = new StreetView(city);
const pedestrians=new PeopleView(city), traffic=new TrafficView(city);
city.resize(innerWidth,innerHeight,1);
async function show(id='marathon', hour=12, distance=10, side=2, height=2.5, date?:string) {
  const brass=id==='brass';
  if(brass) id='snow';
  const cue=cues.find(c=>c.id===id)!;
  const [month,day]=(date ?? cue.start ?? '05-01').split(' ')[0].split('-').map(Number);
  while(world.streets?.lift?.running) world.step(NO_INPUT);
  world.streets!.clear(); world.setClock({month,day,minutes:hour*60,rate:0}); world.streets!.set(id,true);
  if(id==='river') for(const cue of ['crowd-river','tea','tea-east','snow']) world.streets!.set(cue,true);
  const p=world.streets!.active.find(a=>a.id===id)!;
  if(brass) world.streets!.set('brass',true);
  if(brass && month!==12) world.streets!.set(id,false);
  const a=p.heading,s=Math.sin(a),c=Math.cos(a), x=p.x-distance*s+side*c,z=p.z+distance*c+side*s;
  if(id==='hat') {
    world.streets!.set('hat-car',true);
    world.placeCab(p.x-s*14-c*2,p.z+c*14-s*2,a);
  } else if(id==='bridge') {
    world.placeCab(p.x+16*s+2*c,p.z-16*c+2*s,a+Math.PI);
    for(let t=0;t<60*Number(q.get('seconds')??5);t++) world.step({...NO_INPUT,handbrake:true});
  } else if(id==='cortege') {
    world.placeCab(p.x,p.z,a+Math.PI);
    for(let t=0;t<60*Number(q.get('seconds')??3.5);t++) world.step({...NO_INPUT,savoy:true});
  } else if(brass) {
    world.placeCab(p.x-8*s,p.z+8*c,a);
    cabKit(world.cab).fittings={brassHorn:true};
    for(const u of [-1,1]) world.spawnPed({x:p.x+c*8.71*u,z:p.z+s*8.71*u,heading:a-u*1.57,anim:'umbrella'});
  } else if(id==='snow') world.placeCab(p.x-s*25+c*2,p.z+c*25+s*2,a);
  else world.placeCab(x,z,a);
  if(p.kind==='salute') world.cab.forHire=true;
  world.setWeather(month===12?'snow':month===10?'fog':hour>18?'rain':'cloudy',0);
  if(id==='snow' && !brass) {
    for(let i=0;i<350;i++) {
      world.step({...NO_INPUT,throttle:.78});
      if(i%4===0) art.update(world);
    }
  }
  for(let i=0;i<12;i++) world.step({...NO_INPUT,handbrake:true});
  city.camera.position.set(x,p.y+height,z); city.camera.lookAt(p.x,p.y+(brass?2.5:id==="hand"?1.47:p.kind==="arch"?8:p.kind==="finish"?3.5:id.startsWith("door-")?1.78:id==="angels"?7:id==="flags"||id==="pride-regent"?5:id==="blossom"||id==="bonfire"?3:id==="bridge"?6:id==="wellington"||id==="tug"?5:.83),p.z);
  city.camera.fov=47; city.camera.updateProjectionMatrix(); city.camera.updateMatrixWorld();
  // In the long view from across the river the subject is several tiles from the camera.
  const radius=Math.min(300,Math.hypot(distance,side)+55);
  art.update(world); await Promise.all([city.preload(x,z,radius),art.bridge.loading,...art.river.loading, world.peds.length?pedestrians.load():null,world.vehicles.length?traffic.load():null]); art.update(world);
  if(brass) {
    world.step({...NO_INPUT,brassHorn:true});
    for(let i=0;i<60*Number(q.get('blast')??.64);i++)world.step(NO_INPUT);
    art.update(world);
  }
  for (let i=0;i<3;i++) {
    const f={dt:1/30,time:world.time+i/30,clock:world.clock,weather:world.weather, focus:p,signal:world.signal};
    traffic.update(world,0,f);
    pedestrians.update(art.brass.people(world),0,f);
    city.update(f);
    city.render(); await new Promise(requestAnimationFrame);
  }
}
await show(q.get('at') ?? undefined,Number(q.get('hour')??12),Number(q.get('distance')??10),Number(q.get('side')??2),Number(q.get('height')??2.5),q.get('date')??undefined);
Object.assign(window,{show,world});
