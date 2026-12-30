import { Group, Mesh, MeshStandardMaterial, Quaternion, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { SimWorld, StreetPiece } from '../../../contracts';
import type { CityView } from '../../contracts';
import { remove } from './kit';

const palette:Record<string,number>={'stone-bath':0xcdb18c,'stone-dark':0x8d7f6a,slate:0x565664,lead:0x929094,
  'iron-black':0x1c1d1f,'glass-window':0x292931,'glass-shop':0x292931,'clock-face':0xf1eee4,gilt:0xffcb58,'tile-red':0x9c5036,timber:0x6b4a2f};
interface Landmark {
  group:Group; levels:Object3D[]; materials:Set<MeshStandardMaterial>;
  hands:{node:Object3D;rest:Quaternion;period:number}[];
}

/** The shelter glows through the snow. The dials go out, and wait for midnight. */
export class River {
  private landmarks=new Map<string,Landmark>();
  private pending=new Map<string,Promise<void>>();
  private disposed=false;
  get loading(){return this.pending.values();}
  constructor(private city:CityView){}
  private async load(p:StreetPiece) {
    const name=p.kind==='clock'?'elizabeth-tower':'cabmens-shelter';
    const {scene:group}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL+'models/landmarks/'+name+'.glb');
    if(this.disposed) {remove(group);return;}
    const lm:Landmark={group,levels:[],materials:new Set(),hands:[]};
    group.position.set(p.x,p.y,p.z);
    group.traverse(o=>{
      if(/^lod\d$/.test(o.name)) lm.levels[Number(o.name[3])]=o;
      if(/^(minute|hour)-/.test(o.name)) lm.hands.push({node:o,rest:o.quaternion.clone(),period:o.name.startsWith('minute')?60:720});
      if(!(o instanceof Mesh)) return;
      o.castShadow=o.receiveShadow=true;
      const m=o.material as MeshStandardMaterial;
      if(lm.materials.has(m)) return;
      lm.materials.add(m); m.color.setHex(palette[m.name]??0xffffff);
      m.roughness=m.name.startsWith('glass')?.18:.69;
      m.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
          diffuseColor.rgb *= vColor.rgb * (.13+.87*vColor.a);
        `);
      };
      this.city.adopt(m,'prop'); m.customProgramCacheKey=()=> 'winter-facade';
    });
    this.city.add(group); this.landmarks.set(p.kind,lm);
  }
  update(w:SimWorld) {
    const {x,z}=this.city.camera.position, active=w.streets?.active??[], clock=w.clock;
    const dark=active.some(p=>p.kind==='blackout'), night=clock.minutes<440 || clock.minutes>970;
    for(const p of active) {
      if(p.kind!=='clock' && p.kind!=='hut') continue;
      const d=Math.hypot(x-p.x,z-p.z),hut=p.kind==='hut',lm=this.landmarks.get(p.kind);
      if(!lm && d<(hut?240:960) && !this.pending.has(p.kind)) {
        this.pending.set(p.kind,this.load(p).catch(()=>console.warn('River landmark unavailable')));
      }
      if(!lm) continue;
      lm.group.visible=d<(hut?280:1140);
      lm.levels.forEach((n,i)=>n.visible=i===(d<(hut?42:120)?0:d<(hut?110:350)?1:2));
      for(const {node,rest,period} of lm.hands) {
        node.quaternion.copy(rest);
        const minute=w.streets?.stoppedAt ?? clock.minutes;
        node.rotateZ(-minute*Math.PI*2/period);
      }
      for (const m of lm.materials) {
        const face=m.name==='clock-face', lit=hut && m.name.startsWith('glass');
        m.color.setHex(face && dark?0x272935:palette[m.name]??0xffffff);
        m.emissive.setHex(lit?0xffb355:face?0xffe9b4:0xffc077);
        m.emissiveIntensity=!night?0:lit?7:face?(dark?0:5):!hut && m.name==='stone-bath'?.61:0;
      }
    }
  }
  dispose(){ this.disposed=true; for(const lm of this.landmarks.values())remove(lm.group); }
}
