import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, MeshStandardMaterial, type BufferGeometry, type Color, type Matrix4 } from 'three';
import type { CityView } from '../contracts';

/** One material for everything that floats: painted steel, glass with light behind it, lamps, music, and people who come and go. */
export function riverPaint(city: CityView): MeshStandardMaterial {
  const m = new MeshStandardMaterial(); m.name = 'river';
  m.onBeforeCompile = (s) => {
    s.vertexShader = `attribute vec4 shade, fin; attribute vec3 iPaint, iPaint2; attribute vec4 iState, iMore; uniform float uTime; varying vec4 vShade; varying vec4 vFin; varying vec4 vState; varying vec4 vAt; varying float vSeed; varying vec2 vMore;\n${s.vertexShader}`
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float rowing=iMore.y*3.05, blade=iMore.y>0.?.52*cos(rowing):0.;
        if(fin.x==10.){ float c=cos(blade*sign(position.x)), q=sin(blade*sign(position.x)); objectNormal.xz=mat2(c,q,-q,c)*objectNormal.xz; }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 col=shade.rgb*shade.rgb; int code=int(fin.x+.5);
        if(code==1) col=iPaint; else if(code==2) col=iPaint2;
        else if(code==9){ /* somebody: r says from how full a boat on they are there, g who they are, b which part */
          float who=fract(shade.g*7.13+iState.w*3.7), part=shade.b, h=fract(who*91.7), q=fract(who*37.3);
          if(shade.r>iState.x) transformed=vec3(0.,-9.,0.);
          else if(iMore.y>0.) transformed.z+=.24*cos(rowing)*smoothstep(.1,.8,position.y); /* on the slide */
          else { transformed.x+=.02*sin(uTime*(.5+q)+who*40.)*max(0.,position.y-floor(position.y)); transformed.y+=iState.z*.05*abs(sin(uTime*(4.6+.5*q)+who*20.)); }
          vec3 skin=mix(vec3(.62,.42,.31),vec3(.16,.09,.055),smoothstep(.45,1.,h)), hair=mix(vec3(.035,.024,.018),vec3(.32,.22,.12),q*q);
          vec3 top=q<.22?vec3(.03,.035,.05):q<.36?vec3(.55,.55,.53):q<.48?vec3(.09,.13,.26):q<.58?vec3(.36,.05,.05):q<.68?vec3(.30,.31,.32):q<.76?vec3(.52,.36,.08):q<.84?vec3(.10,.24,.20):q<.92?vec3(.38,.24,.30):vec3(.22,.38,.52);
          if(shade.r<.004) top=iMore.y>0.?iPaint:vec3(.03,.04,.07); /* the crew */
          vec3 legs=h<.5?vec3(.035,.045,.075):h<.75?vec3(.03):vec3(.22,.19,.15); col=part<.1?skin:part<.35?hair:part<.6?top:legs;
        }
        if(code==10&&iMore.y>0.){ /* oars: in at the back of the stroke, out at the front */
          float side=sign(position.x), row=floor((-position.z+4.6)/1.35+.5), pz=-(row*1.35-4.6)-.1, c=cos(blade*side), q=sin(blade*side); vec2 o=vec2(transformed.x-side*.84,transformed.z-pz); o=mat2(c,q,-q,c)*o; transformed.xz=o+vec2(side*.84,pz); transformed.y+=max(0.,sin(rowing))*.09*max(0.,abs(position.x)-.84); }
        vShade=vec4(col,shade.a); vFin=vec4(fin.x,fin.yzw/255.); vState=iState; vAt=vec4(position,abs(normal.y)); vSeed=iState.w; vMore=iMore.xz;`);
    s.fragmentShader = `varying vec4 vShade; varying vec4 vFin; varying vec4 vState; varying vec4 vAt; varying float vSeed; varying vec2 vMore; uniform float uLampsOn, uEmitK, uRoomK, uCalm; uniform sampler2D tMacro;\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `
        int code=int(vFin.x+.5); vec3 glow=vec3(0.); vec4 mac=texture(tMacro,vec2(vAt.x*.13+vAt.z*.11,vAt.y*.31)+vSeed); diffuseColor.rgb=vShade.rgb;
        if(code<3){ float low=smoothstep(1.1,.0,vAt.y); diffuseColor.rgb*=.90+.16*mac.g; /* weed and rust near the water, streaks below what sticks out */
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.05,.03),low*low*(.25+.5*mac.r)); diffuseColor.rgb*=1.-.13*smoothstep(.5,.9,texture(tMacro,vec2((vAt.x+vAt.z)*.17,vAt.y*.04)+vSeed).r)*(1.-.5*low)*(1.-smoothstep(.3,.6,vAt.w)); diffuseColor.rgb*=mix(1.,.74+.36*texture(tMacro,vAt.xz*.09+vSeed).g,smoothstep(.5,.9,vAt.w)); float white=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)); diffuseColor.rgb*=1.-.22*smoothstep(.45,.85,white); }
        if(code<3&&vMore.y>0.) glow=diffuseColor.rgb*vec3(.86,.93,1.)*uWhite*vMore.y*(.25+.75*vShade.a)*(1.-.55*vAt.w)*(.35+.65*exp(-max(0.,vAt.y-6.)*.05))*(.7+.3*sin(vAt.z*.42))*uEmitK*uLampsOn; /* floodlights along the rail, washing up the sides */
        if(code==3){ float r=vFin.w, on=step(r,.86*vState.y); vec3 warm=mix(vec3(1.,.60,.27),vec3(1.,.80,.55),fract(r*7.))*uWhite; float up=fract(vAt.y*.9), seat=.62+.38*smoothstep(.2,.7,up); glow=warm*on*(.045+.085*fract(r*31.))*seat*uRoomK*uLampsOn; /* seats and heads below, lamps above */ if(vState.z>.5) glow*=vec3(1.,.28,1.5); }
        if(code==4) glow=vec3(1.,.70,.38)*uWhite*vState.y*.05*uRoomK*uLampsOn;
        if(code==5) glow=vShade.rgb*uWhite*vState.y*2.6*uEmitK*uLampsOn;
        if(code==6) glow=vec3(1.,.74,.44)*uWhite*vState.y*.75*uEmitK*uLampsOn;
        if(code==7){ float t=mix(floor(uTime*2.1),0.,uCalm)+floor(vAt.z*.7)*.37+vSeed*5.; vec3 hue=.5+.5*cos(6.283*(fract(t*.31)+vec3(0.,.33,.67))); glow=hue*hue*vState.z*2.6*uEmitK*max(uLampsOn,.0); if(vState.z<.5) diffuseColor.rgb=vec3(.4); }
        if(code==8&&vState.w>=0.) glow=vec3(.05,.16,1.)*step(.5,vMore.x)*mix(step(.5,fract(uTime*2.3+vAt.x)),.6,uCalm)*9.;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=code<3?mix(vFin.y,.9,.35*mac.r):vFin.y;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=vFin.z;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glow;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float o=.22+.78*vShade.a; reflectedLight.indirectDiffuse*=o; reflectedLight.indirectSpecular*=o*o; reflectedLight.directDiffuse*=.55+.45*o; }');
  };
  city.adopt(m, 'prop'); const key = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => `${key()}/river`; return m;
}

/** Where one of them is and how she looks this moment. */
export interface Look { /** Colours the model leaves open. */ paint: Color; paint2: Color; /** Share of people aboard, lamps lit, music on, a number of her own from 0 to 1. */ load: number; lit: number; party: number; seed: number; blue: number; /** Phase of the stroke, 0 for none. */ row: number; /** Floodlit after dark, 0 to 1. */ flood: number }
const names = ['iPaint', 'iPaint2', 'iState', 'iMore'] as const, width = [3, 3, 4, 4];

/** All boats of one shape at one level of detail, in one call. */
export class Berths {
  readonly mesh: InstancedMesh; count = 0; private at: InstancedBufferAttribute[];
  constructor(geometry: BufferGeometry, material: MeshStandardMaterial, private readonly city: CityView, private readonly shadow: boolean, private room = 4) { this.at = []; this.mesh = this.make(geometry, material); city.add(this.mesh); }
  private make(g: BufferGeometry, m: MeshStandardMaterial): InstancedMesh {
    const old = this.mesh as InstancedMesh | undefined, was = this.at; const mesh = new InstancedMesh(g, m, this.room); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.castShadow = this.shadow; mesh.receiveShadow = true; mesh.count = 0; mesh.visible = false; mesh.name = 'river-boats';
    this.at = names.map((n, i) => { const a = new InstancedBufferAttribute(new Float32Array(this.room * width[i]), width[i]); a.setUsage(DynamicDrawUsage); if (was[i]) (a.array as Float32Array).set(was[i].array); g.setAttribute(n, a); return a; }); if (old) mesh.instanceMatrix.array.set(old.instanceMatrix.array); return mesh;
  }
  add(m: Matrix4, l: Look): void {
    if (this.count >= this.room) { this.room *= 2; const old = this.mesh; this.city.remove(old); (this as { mesh: InstancedMesh }).mesh = this.make(old.geometry as BufferGeometry, old.material as MeshStandardMaterial); old.dispose(); this.city.add(this.mesh); }
    const i = this.count++; m.toArray(this.mesh.instanceMatrix.array, i * 16); this.at[0].setXYZ(i, l.paint.r, l.paint.g, l.paint.b); this.at[1].setXYZ(i, l.paint2.r, l.paint2.g, l.paint2.b); this.at[2].setXYZW(i, l.load, l.lit, l.party, l.seed); this.at[3].setXYZW(i, l.blue, l.row, l.flood, 0);
  }
  finish(): void {
    const { mesh } = this; mesh.count = this.count; mesh.visible = this.count > 0; if (this.count) for (const a of [mesh.instanceMatrix, ...this.at]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.count * a.itemSize); a.needsUpdate = true; } this.count = 0;
  }
  dispose(): void { this.city.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose(); }
}
