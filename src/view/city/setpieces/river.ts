import { Group, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { SimWorld, StreetPiece } from '../../../contracts';
import type { CityView } from '../../contracts';
import type { CityTiles } from '../tiles';
import { remove } from './kit';

const palette:Record<string,number>={'stone-dark':0x8d7f6a,slate:0x565664,lead:0x929094,
  'iron-black':0x1c1d1f,'glass-window':0x292931,'glass-shop':0x292931,'tile-red':0x9c5036,timber:0x6b4a2f};
interface Landmark { group:Group; levels:Object3D[]; materials:Set<MeshStandardMaterial> }

/** The shelter glows through the snow. The dials of the great clock, which `landmarks.ts` draws, go out and wait for midnight. */
export class River {
  private landmarks=new Map<string,Landmark>();
  private pending=new Map<string,Promise<void>>();
  private disposed=false;
  get loading(){return this.pending.values();}
  constructor(private city:CityView){}
  private async load(p:StreetPiece) {
    const {scene:group}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL+'models/landmarks/cabmens-shelter.glb');
    if(this.disposed) {remove(group);return;}
    const lm:Landmark={group,levels:[],materials:new Set()};
    group.position.set(p.x,p.y,p.z);
    group.traverse(o=>{
      if(/^lod\d$/.test(o.name)) lm.levels[Number(o.name[3])]=o;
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
    const night=clock.minutes<440 || clock.minutes>970, great=(this.city as CityView & { tiles?: CityTiles }).tiles?.landmarks.clock;
    if(great) { great.dials.value=active.some(p=>p.kind==='blackout')?0:1; great.stopped=w.streets?.stoppedAt; }
    for(const p of active) {
      if(p.kind!=='hut') continue;
      const d=Math.hypot(x-p.x,z-p.z),lm=this.landmarks.get(p.kind);
      if(!lm && d<240 && !this.pending.has(p.kind)) {
        this.pending.set(p.kind,this.load(p).catch(()=>console.warn('River landmark unavailable')));
      }
      if(!lm) continue;
      lm.group.visible=d<280;
      lm.levels.forEach((n,i)=>n.visible=i===(d<42?0:d<110?1:2));
      for (const m of lm.materials) {
        const lit=m.name.startsWith('glass');
        m.emissive.setHex(lit?0xffb355:0xffc077); m.emissiveIntensity=night && lit?7:0;
      }
    }
  }
  dispose(){ this.disposed=true; for(const lm of this.landmarks.values())remove(lm.group); }
}
