import { Tracks } from './tracks';
import { Vector4, type ShaderMaterial } from 'three';
import type { StreetPiece } from '../../../contracts';

/** Clip the top deck only. Keep Thames water and any tunnel underneath it. */
export class RoadCut {
  readonly tracks=new Tracks();
  readonly pulse=new Vector4(0,0,0,-1);
  glass(...materials: ShaderMaterial[]) {
    for(const m of materials) {
      m.uniforms.uBrass={value:this.pulse};
      m.fragmentShader=m.fragmentShader.replace('void main(){','uniform vec4 uBrass;\nvoid main(){')
        .replace('float seed=vMat.z/255.;',`float seed=vMat.z/255.;
        if(uBrass.w>=0.) {
          float r=distance(vW,uBrass.xyz), t=uBrass.w-r/78.;
          if(t>0. && t<.86) {
            float hit=sin(71.*t)*exp(-5.*t)*(1.-smoothstep(9.,32.,r));
            p+=vec2(.041,.022)*hit;
            d.xy+=vec2(.081,-.055)*hit;
            N=normalize(N+T*hit*.3);
          }
        }`);
    }
  }
  private readonly centre = new Vector4();
  private readonly axis = new Vector4();
  install(...materials: ShaderMaterial[]) {
    for (const m of materials) this.tracks.install(m);
    for (const m of materials) {
      m.uniforms.uCut={value:this.centre}; m.uniforms.uCutFrame={value:this.axis};
      m.fragmentShader=m.fragmentShader.replace('void main(){',`
        uniform vec4 uCut, uCutFrame;
        void main(){
          if (uCut.w > 0. && abs(vW.y-uCut.y)<uCut.w) {
            vec2 q=vW.xz-uCut.xz;
            if (abs(dot(q,uCutFrame.xy))<uCutFrame.z && abs(dot(q,vec2(-uCutFrame.y,uCutFrame.x)))<uCutFrame.w) discard;
          }
      `);
    }
  }
  set(p?: StreetPiece) {
    if (!p) { this.centre.w=0; return; }
    this.centre.set(p.x,p.y,p.z,p.kind==="lift"?2.5:.6);
    this.axis.set(Math.cos(p.heading),Math.sin(p.heading),p.width/2-.095,p.depth/2-.095);
  }
}
