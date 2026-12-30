import { LinearFilter, RedFormat, RepeatWrapping, UnsignedByteType, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { Pass } from './gpu';
import { SUNNY, U } from './shared';

/**
 * How much of the ground round each spot lies in the sun, 0 to 1. Sunlit paving is the second brightest thing in a street after the sky, and it lights whoever
 * stands on it from below. Read from the widest shadow map, which holds the buildings and trees, so it only has to be drawn again when that one is.
 */
export class SunnyGround {
  private readonly rt = new WebGLRenderTarget(SUNNY.size, SUNNY.size, { format: RedFormat, type: UnsignedByteType, depthBuffer: false, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearFilter, magFilter: LinearFilter });
  private readonly pass = new Pass(/* glsl */ `
    precision highp sampler2DShadow; uniform sampler2DShadow tShadow; uniform mat4 uShMat[3]; uniform vec3 uCam; uniform vec4 uPlane;
    void main(){
      vec2 at=uCam.xz+mod(vUv*${SUNNY.span}.-uCam.xz+${SUNNY.span / 2}.,${SUNNY.span}.)-${SUNNY.span / 2}.; float lit=0.,sum=0.;
      for(int i=0;i<20;i++){
        float a=float(i)*2.39996, r=6.*sqrt((float(i)+.5)/20.); vec2 q=at+vec2(cos(a),sin(a))*r; float w=1.-r*r/60.;
        vec3 s=(uShMat[2]*vec4(q.x,.4-(dot(uPlane.xz,q)+uPlane.w)/max(uPlane.y,.2),q.y,1.)).xyz; bool in_=all(greaterThan(s,vec3(.004)))&&all(lessThan(s,vec3(.996)));
        lit+=w*(in_?texture(tShadow,vec3((s.x+2.)/3.,s.y,s.z-.0008)):.45); sum+=w;
      }
      o=vec4(lit/sum);
    }`, { tShadow: U.tShadow, uShMat: U.uShMat, uCam: U.uCam, uPlane: U.uPlane });
  private turn = -1;
  constructor() { this.pass.grey = true; U.tSunny.value = this.rt.texture; }
  /** `turn` counts how often the widest shadow map has been drawn. */
  update(r: WebGLRenderer, turn: number): void { if (turn === this.turn) return; this.turn = turn; const to = r.getRenderTarget(); this.pass.draw(r, this.rt); r.setRenderTarget(to); }
  dispose(): void { this.rt.dispose(); this.pass.dispose(); U.tSunny.value = null; }
}
