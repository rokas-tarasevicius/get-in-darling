import { CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, ZeroFactor } from 'three';
import type { CityView } from '../contracts';
import { U } from './shared';

const VERT = /* glsl */ `
attribute vec4 aAt; attribute vec4 aBox; uniform vec3 uSunDir; varying vec2 vP; varying vec3 vW; flat varying vec2 vD; flat varying vec3 vB;
void main(){
  float c=cos(aAt.w), s=sin(aAt.w); vec2 far=-uSunDir.xz/max(uSunDir.y,.2)*aBox.z, d=vec2(dot(far,vec2(c,s)),dot(far,vec2(s,-c))), k=position.xy*2.; /* right and forward */
  vec2 l=k*(aBox.xy+.2)+step(0.,k*d)*d; vP=l; vD=d; vB=vec3(aBox.xy,aBox.x>.6&&aBox.z<2.6?(aBox.z>1.8?.84:.66):0.); /* how much of its length the cabin takes, from the back; 0: all of it, as with a bus */
  /* that of a vehicle lies as high as a kerb, or whatever is parked beside one would have none on the pavement */
  vW=vec3(aAt.x+l.x*c+l.y*s,aAt.y+(aBox.x>.6?.16:.03)+l.y*aBox.w,aAt.z+l.x*s-l.y*c); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
const FRAG = /* glsl */ `
precision highp sampler2DShadow; uniform sampler2DShadow tShadow; uniform mat4 uShMat[3]; uniform vec3 uShTexel, uSunDir, uSun, uAmbUp; uniform float uJit; varying vec2 vP; varying vec3 vW; flat varying vec2 vD; flat varying vec3 vB;
/* Whether a point lies in the shadow of a box: whether the box, pushed along by the sun, comes over it on the way. */
float hit(vec2 at, vec2 b, vec2 d){ d+=vec2(d.x<0.?-1e-4:1e-4,d.y<0.?-1e-4:1e-4); vec2 p=(at-b)/d, q=(at+b)/d, a=min(p,q), z=max(p,q); return step(max(max(a.x,a.y),0.),min(min(z.x,z.y),1.)); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
void main(){
  /* a soft edge, from four looks that are never the same: the temporal pass makes them one */
  float g=fract(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))+uJit), n=0.; for(int i=0;i<4;i++){ vec2 e=max(vB.xy-(vB.x>.6?.14:0.)+((float(i)+g)*.25-.5)*(vB.x>.6?.3:.16),vec2(.03)); n+=vB.z>.5?max(hit(vP,e,vD*.55),hit(vP+vec2(0.,e.y*(1.-vB.z)),e*vec2(.9,vB.z),vD)):hit(vP,e,vD); } n*=.25; if(n<=0.) discard;
  /* houses and trees are in the map: where they keep the sun off there is nothing left to take */
  vec3 p=(uShMat[2]*vec4(vW+vec3(0.,uShTexel.z*1.5,0.),1.)).xyz; float sun=1.; if(p.x>.01&&p.x<.99&&p.y>.01&&p.y<.99&&p.z<1.){ sun=0.; for(int i=0;i<4;i++) sun+=.25*texture(tShadow,vec3((p.x+2.)/3.+(float(i&1)-.5)/4600.,p.y+(float(i>>1)-.5)/1500.,p.z-.0008)); }
  float s=lum(uSun)*max(uSunDir.y,0.); gl_FragColor=vec4(0.,0.,0.,n*sun*s/(s+lum(uAmbUp)*1.3+1e-5));
}`;

/**
 * The shadow in the sun of whatever moves, for the lowest level: its shadow map has only houses and trees in it, and a cab without a shadow hangs in the air. Each is the shadow of a box (with
 * a cabin on it, for cars) worked out in the shader, in one draw for all of them.
 */
export class SunPatches {
  private readonly geo = new InstancedBufferGeometry(); private at!: InstancedBufferAttribute; private box!: InstancedBufferAttribute; private n = 0; private room = 0; private mesh: Mesh | null = null;
  private readonly mat = new ShaderMaterial({ name: 'sun-patch', vertexShader: VERT, fragmentShader: FRAG, uniforms: { tShadow: U.tShadow, uShMat: U.uShMat, uShTexel: U.uShTexel, uSunDir: U.uSunDir, uSun: U.uSun, uAmbUp: U.uAmbUp, uJit: U.uJit }, transparent: true, depthWrite: false, toneMapped: false,
    blending: CustomBlending, blendSrc: ZeroFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor /* what stands there says for itself whether it moves */, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  constructor(private readonly city: Pick<CityView, 'add' | 'remove' | 'quality'>) { const p = new PlaneGeometry(1, 1); this.geo.index = p.index; this.geo.setAttribute('position', p.getAttribute('position')); }
  /** Whether anybody needs them now. */ get wanted(): boolean { return this.city.quality === 'low' && U.uShOn.value > .5; }
  /** Metres, and radians; `pitch` is how steeply the ground climbs ahead. */
  add(x: number, y: number, z: number, heading: number, pitch: number, width: number, length: number, height: number): void {
    if (!this.wanted) return; if (this.n >= this.room) this.grow(); const i = this.n++; this.at.setXYZW(i, x, y, z, heading); this.box.setXYZW(i, width / 2, length / 2, height, Math.tan(pitch));
  }
  private grow(): void {
    const old = this.room ? [this.at, this.box] : null, make = (k: number): InstancedBufferAttribute => { const a = new InstancedBufferAttribute(new Float32Array(this.room * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute; if (old) (a.array as Float32Array).set(old[k]!.array); return a; };
    this.room = Math.max(48, this.room * 2); this.geo.dispose(); this.geo.setAttribute('aAt', (this.at = make(0))); this.geo.setAttribute('aBox', (this.box = make(1)));
    if (!this.mesh) { this.mesh = new Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -2; this.mesh.name = 'sun-patches'; this.city.add(this.mesh); }
  }
  finish(): void { if (!this.mesh) return; this.mesh.visible = this.n > 0; this.geo.instanceCount = this.n; if (this.n) for (const a of [this.at, this.box]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } this.n = 0; }
  dispose(): void { if (this.mesh) this.city.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); }
}
