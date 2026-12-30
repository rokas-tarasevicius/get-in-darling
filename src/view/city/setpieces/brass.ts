import { Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, SphereGeometry, type Object3D } from 'three';
import type { SimWorld, StreetBlast } from '../../../contracts';
import type { CityView } from '../../contracts';
import type { CityTiles } from '../tiles';
import { Kit, remove, rubber } from './kit';

function pigeon(city:CityView) {
  const k=new Kit(city), blue=0x596278;
  k.ball(blue,0,0,0,.086,.093,.159,0,-.22);
  k.ball(0x3c625a,0,.082,-.076,.059,.077,.061,0,-.35);
  k.ball(0x424957,0,.127,-.111,.055,.058,.057);
  k.ball(rubber,0,.12,-.176,.015,.013,.03);
  k.ball(0x333849,0,-.043,.194,.082,.015,.107,0,.24);
  for(const s of [-1,1]) k.ball(0xffb342,.052*s,.137,-.121,.006,.007,.007);
  const body=k.finish();
  for(const s of [-1,1]){
    const wing=new Kit(city);
    wing.ball(0x8d98a5,s*.141,0,0,.147,.021,.106);
    for(let j=0;j<6;j++) wing.ball(j%3?blue:rubber,s*(.27-.011*j),0,.047*j-.055,.128-.008*j,.009,.026,0,0,-s*j*.12);
    const w=wing.finish(); w.position.set(.043*s,.03,0); body.add(w);
  }
  return body;
}
function canopy(city:CityView) {
  const m=city.adopt(new MeshStandardMaterial({color:0x344860,roughness:.45,side:2}),'prop');
  const g=new Group();
  g.add(new Mesh(new SphereGeometry(.586,12,5,0,Math.PI*2,0,1.42),m));
  const shaft=new Kit(city);
  shaft.tube(rubber,0,-.13,0,.011,.764);
  shaft.ball(rubber,0,.255,0,.021,.03,.021);
  shaft.ball(rubber,0,-.54,0,.022,.054,.022);
  g.add(shaft.finish());
  return g;
}
interface Flake { x:number;y:number;z:number;delay:number;floor:number }
interface Flock { pulse:StreetBlast; group:Group; birds:Group[]; open:Map<number,Object3D>; snow?:InstancedMesh; flakes:Flake[] }

/** Only the fitted horn starts this reaction. All motion follows sim time, including a paused shot. */
export class Brass {
  private flock?: Flock;
  private matrix=new Matrix4();
  constructor(private city: CityView){}
  dispose() { if(this.flock){
      // All birds following the first share its three meshes.
      for(const b of this.flock.birds.slice(1)) b.removeFromParent();
      this.flock.snow?.dispose();remove(this.flock.group);this.flock=undefined;
    } }
  /** During the toss the pedestrian reaches up for the loose handle. Only the
   * drawing sees the new pose. The walker keeps their job, path and original animation. */
  people(w:SimWorld):SimWorld {
    const open=this.flock?.open;
    if(!open?.size)return w;
    const peds=w.peds.map(p=>p.anim==='umbrella' && open.get(p.id)?.visible ? {...p,anim:'hail' as const}:p);
    return Object.create(w,{peds:{value:peds}});
  }
  private scatter(pulse:StreetBlast,w:SimWorld,tiles?:CityTiles) {
    const group=new Group(), birds:Group[]=[], open=new Map<number,Object3D>(), flakes:Flake[]=[];
    const {x,z,heading}=pulse;
    const model=pigeon(this.city);
    for(let i=0;i<9;i++){
      const body=i?model.clone():model;
      body.rotation.y=-heading-.93*Math.sin(i*9);
      birds.push(body); group.add(body);
    }
    for(const p of w.peds) if(p.anim==='umbrella' && !p.hailing && Math.hypot(p.x-x,p.z-z)<19 && open.size<10) {
      const top=canopy(this.city); open.set(p.id,top); group.add(top);
    }
    if(w.weather.snowCover>.15 && tiles) {
      for(const tree of tiles.nearbyTrees(x,z,22).slice(0,10)) {
        for(let j=0;j<22;j++) {
          const a=j*2.4, d=.11*tree.height*(.65+Math.sin(j*34));
          flakes.push({x:tree.x+Math.sin(a)*d,y:tree.y+tree.height*(.68+.15*Math.sin(17*j)),z:tree.z+Math.cos(a)*d,
            delay:.32+.25*Math.sin(j*27)+Math.hypot(tree.x-x,tree.z-z)/58,floor:tree.y});
        }
      }
    }
    const snow=flakes.length?new InstancedMesh(new SphereGeometry(1,6,4),this.city.adopt(new MeshStandardMaterial({color:0xecf4ff,emissive:0x30363e}),'prop'),flakes.length):undefined;
    if(snow){snow.frustumCulled=false;group.add(snow);}
    this.flock={pulse,group,birds,open,snow,flakes}; this.city.add(group);
  }
  update(w:SimWorld,tiles?:CityTiles) {
    const pulse=w.streets?.blast;
    if(this.flock && this.flock.pulse!==pulse) this.dispose();
    if(!pulse) {if(tiles) tiles.roadCut.pulse.w=-1;return;}
    const {x,y,z,heading:h}=pulse, age=w.time-pulse.time;
    tiles?.roadCut.pulse.set(x,y+1,z,age<1.4?age:-1);
    if(!this.flock)this.scatter(pulse,w,tiles);
    const {birds,open,snow,flakes}=this.flock!;
    const sin=Math.sin(h),cos=Math.cos(h);
    birds.forEach((body,i)=>{
      const t=Math.max(0,age-.024*i), side=3.7*Math.sin(i*13.1), d=6+.47*i;
      const bx=x+cos*side+sin*d,bz=z+sin*side-cos*d;
      const distance=6.6*t*(1-Math.exp(-2.2*t));
      body.position.set(bx-Math.sin(body.rotation.y)*distance,
        w.map.ground(bx,bz,y).y+.14+(2.39+.84*Math.sin(i*17))*t-.16*t*t,bz-Math.cos(body.rotation.y)*distance);
      const beat=.14+Math.sin(t*31+i)*1.02;
      body.children[1].rotation.z=-beat; body.children[2].rotation.z=beat;
      body.scale.setScalar(Math.min(1,Math.max(0,(3.46-t)*2)));
    });
    for(const [id,top] of open) {
      const p=w.peds.find(p=>p.id===id);
      const t=age-.08*(id%4);
      top.visible=p?.anim==='umbrella' && t>0 && t<1.16;
      if(p && top.visible) {
        const arc=Math.sin(Math.PI*t/1.16);
        top.position.set(p.x+.25*Math.cos(p.heading)+.36*arc,p.y+1.785+arc*.87,p.z+.25*Math.sin(p.heading));
        top.children[0].scale.y=.38-.83*arc; top.rotation.z=.55*Math.sin(11*t)*arc;
      }
    }
    if(snow) {
      let n=0;
      flakes.forEach((f,i)=>{
        const t=age-f.delay, y=f.y-4.9*t*t;
        if(t<0||y<f.floor)return;
        const r=.045+.09*((i*19)%37)/37;
        snow.setMatrixAt(n++,this.matrix.makeScale(r,r*.78,r*.92).setPosition(f.x+t*.41,y,f.z+t*Math.sin(i)*.41));
      });
      snow.count=n; snow.instanceMatrix.needsUpdate=true;
    }
  }
}
