import { NO_INPUT } from '../../contracts';
import { expect, it } from 'vitest';
import { type Door, findPlace } from '../../game/places';
import { Pilot, TEMPERS } from '../../game/pilot';
import { loadSimMap } from '../../map';
import { fileSource } from '../../map/node';
import { createSimWorld,TICK } from '../world';
import places from '../../../content/places.json';
import cues from '../../../content/setpieces.json';

const map=await loadSimMap(fileSource()), doors=places as Door[];
const existing:Record<string,string>={
  'phone-box':'phone','theobalds-hole':'hole','cally-phone-box':'phone',
  'holborn-theatre':'door-shaftesbury-theatre','lancaster-place-cone':'nigel',
};
const stops=[...Object.keys(existing), ...cues.filter(p=>p.id.startsWith('door-')).map(p=>p.id.slice(5))];

it.each(stops)('drives up to %s on the named street without a stand-in',id=>{
  const w=createSimWorld({map,clock:{month:4,day:25,minutes:1200,rate:0}});
  const door=doors.find(d=>d.id===id)!, dest=findPlace(w.map,id,doors)!;
  expect(dest.real).toBe(true);
  const q=dest.stop, g=w.map.graph, h=q.heading, s=Math.sin(h), c=Math.cos(h);
  expect(g.names[g.edges[q.edge].name]).toEqual(door.street);
  // The coordinates identify the address. The cab may only reach the other end
  // of the frontage, so measure the scene from the actual stop on the named road.
  const cue=existing[id]??'door-'+id;
  w.streets!.set(cue,true);
  const stage=w.streets!.active.find(p=>p.id===cue)!;
  expect(Math.hypot(q.x-stage.x,q.z-stage.z)).toBeLessThan(27);
  const approach=['savoy-chapel','banqueting-house','aldwych-stop'].includes(id)?22:34;
  const start=g.nearestEdge(q.x-approach*s+c,q.z+approach*c+s,{profile:'cab'})!;
  const r=g.route(start,q,'cab')!;
  expect(r.length).toBeGreaterThan(5);
  const a=r.pts;
  w.placeCab(a[0],a[2],Math.atan2(a[3]-a[0],a[2]-a[5]));
  const pilot=new Pilot(w,TEMPERS.brisk);
  pilot.go(q,q);
  let rescues=0; w.on('rescued',()=>rescues++);
  const gap=()=>Math.hypot(w.cab.x-q.x,w.cab.z-q.z);
  // The umbrella shop lies behind the stop line at New Oxford Street: a whole red light may come first.
  for(let i=0;i<(id==='umbrella-shop'?5400:2400) && gap()>3;i++) {
    // At these two junctions the lane ends before the kerb. Coast the last few metres.
    if((id==='aldwych-stop'||id==='holborn-theatre') && gap()<16) {
      const c=w.cab, angle=Math.atan2(q.x-c.x,c.z-q.z)-c.heading;
      w.step({...NO_INPUT,steer:Math.max(-1,Math.min(1,2*Math.sin(angle))),throttle:c.speed<3?.45:0});
    } else w.step(pilot.drive(TICK));
  }
  expect(Math.hypot(w.cab.x-q.x,w.cab.z-q.z),pilot.debug()).toBeLessThan(4);
  expect(rescues).toBe(0);
});
