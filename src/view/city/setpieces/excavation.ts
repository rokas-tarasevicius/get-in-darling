import type { StreetPiece } from '../../../contracts';
import { Kit, cone, fence, pale, rubber, steel } from './kit';

/** The hole is cut through both asphalt and paint. Timber shoring and a low water line are visible between the rails. */
export function excavation(k: Kit,p: StreetPiece) {
  const w=p.width, d=p.depth;
  k.box(0x1c221e,0,-1.08,0,w,.14,d);
  for(const s of [-1,1]) {
    for (let j=0;j<6;j++) {
      const c=[0x493522,0x5b422d,0x524234][j%3];
      k.box(c,0,-.09-j*.18,s*(d/2-.12),w-.16,.172,.095);
      k.box(c,s*(w/2-.12),-.09-j*.18,0,.095,.172,d-.16);
    }
    k.box(0x343136,0,.01,s*(d/2-.08),w-.08,.046,.19);
    k.box(0x343136,s*(w/2-.08),.01,0,.19,.046,d-.08);
    for(const z of [-1,1]) {
      k.box(0x66492e,s*(w/2-.22),-.51,z*(d/2-.23),.14,1.1,.15);
      cone(k,s*(w/2-.15),z*(d/2+.42));
    }
    fence(k,0,s*d/2,w);
    const side=new Kit(k.city); fence(side,0,0,d-.1);
    const mesh=side.finish(); mesh.rotation.y=Math.PI/2; mesh.position.x=s*w/2; k.group.add(mesh);
    k.box(rubber,0,.733,s*(d/2+.048),1.01,.42,.03);
    k.sign(p.label,0,.733,s*(d/2+.07),.976,.399,s<0);
  }
  for(const s of [-1,1]) {
    k.box(steel,.45+s*.265,.385,-.77,.065,2.9,.075,0,-.25);
    k.box(0xc59039,.45+s*.265,1.802,-1.13,.074,.077,.09,0,-.25);
  }
  for(let i=-3;i<6;i++) k.box(0xa4a095,.45,.22+i*.262,-.72-i*.067,.53,.034,.054);
  // Left-behind tools and coils of blue service pipe.
  for(let i=0;i<11;i++) k.tube(0x266a84,-.66,.065+i*.025,1.3-.15*i,.063,.2,.063,0,1.75);
  k.box(0x816543,-1,.164,.08,.081,1.15,.072,0,.32);
  k.box(steel,-1,.68,.25,.33,.062,.05);
}
export function carnations(k: Kit) {
  for(let i=0;i<13;i++) {
    const x=(i%5-2)*.047, y=.04*Math.sin(i*8), z=.056*Math.cos(i*2);
    k.tube(0x55713e,0,.176+y/2,z,.008,.33,.008,-x*4);
    const colour=[0xc24251,0xdb765e,0xe4bec0,0xaf1532][i%4];
    for(let j=0;j<6;j++) k.ball(colour,x+.03*Math.cos(j),.35+y+.012*Math.sin(j),z+.027*Math.sin(j),.028,.032,.026);
  }
  k.tube(0xc9b290,0,.105,0,.047,.22,.108);
  k.tube(pale,0,.09,0,.076,.026);
}
export function duck(k: Kit) {
  k.ball(0xf1bf28,0,.13,0,.166,.132,.205);
  k.ball(0xffcf3b,0,.282,.123,.112,.111,.109);
  k.ball(0xe4671c,0,.259,.225,.085,.033,.07);
  k.ball(0xe49724,0,.256,.239,.084,.011,.069);
  for(const s of [-1,1]){
    k.ball(0x201815,.084*s,.309,.19,.014,.016,.014);
    k.ball(0xf1a820,.13*s,.14,-.034,.047,.07,.125,0,-.32);
  }
  k.ball(0xe8ad19,0,.163,-.177,.079,.059,.119,0,.62);
}
export function tarmac(k: Kit,p: StreetPiece) {
  k.box(0x29272a,0,.006,0,p.width,.035,p.depth);
  for(let i=0;i<60;i++) {
    const x=Math.sin(i*233)*p.width*.47,z=Math.cos(i*17)*p.depth*.47;
    k.box(i%2?0x302e2b:0x211f20,x,.024,z,.018+(i%7)*.012,.004,.027,i%2*.016,0,i);
  }
}
