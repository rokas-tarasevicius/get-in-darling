import { Group, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { BridgeLift, SimWorld } from '../../../contracts';
import type { CityView } from '../../contracts';
import { Kit, pale, red, remove, rubber, steel } from './kit';

const colours: Record<string,number>={
  'stone-granite':0x9e9c97,'stone-dark':0x8d806c,'stone-portland':0xddd3bf,
  'glass-curtain':0x486477,'glass-window':0x252932,'clock-face':0xeeeade,
  lead:0x858891,slate:0x505663,steel:0xb0b1b3,gilt:0xffcb58,timber:0x6a4a33,
  'iron-black':0x202126,asphalt:0x38373b,paving:0xb0aaa0,
};

/** glTF origin is at river level. Each leaf has its own local +Z at the hinge. */
export class BridgeView {
  private group = new Group();
  private hinges: {node:Object3D; closed:Quaternion}[]=[];
  private arms: Group[]=[];
  private lenses: MeshStandardMaterial[]=[];
  private stone: MeshStandardMaterial[]=[];
  private levels: Object3D[]=[];
  private disposed=false;
  loading?: Promise<void>;
  ready=false;
  constructor(private city: CityView) {}

  private async load(lift: BridgeLift,world: SimWorld) {
    const {site:p}=lift;
    const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL+'models/landmarks/tower-bridge.glb');
    if(this.disposed) { remove(scene); return; }
    scene.position.set(p.x,3.06,p.z);
    const mats=new Set<MeshStandardMaterial>();
    scene.traverse(o=>{
      if(/^bascule-/.test(o.name)) this.hinges.push({node:o,closed:o.quaternion.clone()});
      if(/^lod\d$/.test(o.name)) this.levels[Number(o.name[3])]=o;
      if(!(o instanceof Mesh)) return;
      o.castShadow=o.receiveShadow=true;
      const m=o.material as MeshStandardMaterial;
      if(mats.has(m)) return;
      mats.add(m);
      m.color.setHex(colours[m.name]??0xffffff); m.metalness=.04;
      m.roughness=m.name.includes('glass')?.11:.74;
      if(m.name.startsWith('stone') || m.name==='iron-painted' || m.name==='clock-face') this.stone.push(m);
      // The fourth colour channel stores occlusion. Keep it out of fragment alpha.
      m.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
          diffuseColor.rgb *= vColor.rgb * mix(.10, 1., vColor.a);
          ${m.name==='asphalt'?`
            vec2 deck=vCityW.xz-vec2(3673.,-265.);
            float axis=dot(deck,vec2(.36650,-.93042)), across=abs(dot(deck,vec2(.93042,.36650)));
            float w=max(.01,fwidth(across));
            if (mod(abs(axis),5.)<2.6) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76),1.-smoothstep(.05,.05+w,across));
            float kerb=abs(abs(across-4.21)-.103);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.043,.038),1.-smoothstep(.044,.044+w,kerb));
            diffuseColor.rgb*=.90+.14*fract(sin(dot(floor(deck*40.),vec2(21.,71.)))*2376.);
          `:''}
        `).replace('#include <emissivemap_fragment>',`
          totalEmissiveRadiance *= vColor.rgb*vColor.a*vColor.a;
          totalEmissiveRadiance *= .38+.62*max(.0,1.-abs(fract(vCityW.y/12.)-.5)*2.);
        `);
      };
      this.city.adopt(m,'prop'); m.customProgramCacheKey=()=>m.name==='asphalt'?'bascule-road':'bascule-stone';
    });
    this.group.add(scene);
    for(const sign of [-1,1]) this.signal(lift,sign,world);
    this.city.add(this.group); this.ready=true;
  }

  private signal(lift: BridgeLift,sign: number,world: SimWorld) {
    const p=lift.site, s=Math.sin(p.heading)*sign, c=Math.cos(p.heading)*sign;
    const x=p.x+s*lift.spec.gate+c*4.56,z=p.z-c*lift.spec.gate+s*4.56;
    const pole=new Kit(this.city), arm=new Kit(this.city);
    pole.box(0x165c7c,0,.62,0,.44,1.24,.48);
    pole.box(steel,0,1.21,0,.47,.075,.51);
    pole.tube(steel,0,2.05,-.32,.067,2.08);
    pole.box(pale,0,2.82,-.26,1.06,.91,.11);
    pole.box(0x191c20,0,2.82,-.19,.99,.84,.047);
    pole.sign(lift.site.label,0,1.97,-.2,1.09,.4,false,'#17202a');
    for(let i=0;i<3;i++) {
      const x=(i-1)*.227,y=i===1?2.61:2.99;
      pole.tube(rubber,x,y,-.115,.158,.109,.158,0,Math.PI/2);
      const m=this.city.adopt(new MeshStandardMaterial({color:0x270d0b}),'prop');
      const bulb=new Mesh(new SphereGeometry(.128,12,8),m);
      bulb.position.set(x,y,-.049); pole.group.add(bulb); this.lenses.push(m);
    }
    for(let i=0;i<10;i++) arm.box(i%2?pale:red,-.221-i*.442,0,0,.445,.164,.092);
    const boom=arm.finish(); boom.position.set(0,1.06,.32);
    const base=pole.finish(); base.add(boom); base.position.set(x,world.map.ground(x,z,p.y).y,z);
    base.rotation.y=-p.heading+(sign>0?Math.PI:0);
    // The incoming lane is between the pole and centre line.
    boom.scale.x=-1;
    this.arms.push(boom); this.group.add(base);
  }
  update(lift: BridgeLift,world: SimWorld) {
    const p=lift.site, pos=this.city.camera.position, d=Math.hypot(pos.x-p.x,pos.z-p.z);
    if(d>820) {this.group.visible=false;return;}
    this.loading ??= this.load(lift,world).catch(()=>console.warn('Bridge model unavailable'));
    if(!this.ready) return;
    this.group.visible=true;
    const lod=d<168?0:d<440?1:2;
    this.levels.forEach((o,i)=>o.visible=i===lod);
    for(const {node,closed} of this.hinges) {node.quaternion.copy(closed);node.rotateZ(-lift.angle);}
    for(const arm of this.arms) arm.rotation.z=(1-lift.gate)*1.49;
    const night=world.clock.minutes>=1150 || world.clock.minutes<345;
    for(const m of this.stone) {
      m.emissive.setHex(m.name==='iron-painted'?0xd3ebff:0xffc586);
      m.emissiveIntensity=night?(m.name==='clock-face'?4.5:1.32):0;
    }
    this.lenses.forEach((m,i)=>{
      const amber=i%3===1;
      const on=lift.running && (amber?lift.seconds<.8:lift.seconds>=.8 && ((lift.seconds*2.4)%1<.5)===(i%3===0));
      m.emissive.setHex(on?(amber?0xff7000:0xff0903):0); m.emissiveIntensity=9;
    });
  }
  dispose() { this.disposed=true; remove(this.group); }
}
