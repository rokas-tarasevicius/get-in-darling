import { AddEquation, BufferAttribute, Color, CustomBlending, DoubleSide, Group, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector2, Vector3, Vector4, type PerspectiveCamera } from 'three';
import type { WeatherState } from '../../contracts/sim';
import type { Quality } from '../contracts';
import type { LightEnv } from './env';

type Shared = Record<string, { value: unknown }>;
const COUNT: Record<Quality, { rain: number; near: number; splash: number; snow: number; leaves: number }> = {
  low: { rain: 2600, near: 34, splash: 650, snow: 2600, leaves: 16 }, medium: { rain: 4000, near: 40, splash: 1000, snow: 7000, leaves: 30 },
  high: { rain: 9000, near: 60, splash: 2600, snow: 15000, leaves: 46 }, ultra: { rain: 15000, near: 80, splash: 4200, snow: 24000, leaves: 60 },
};
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Everything hangs on the number of the instance, so nothing is uploaded: a box of drops fixed to the world, of which we see the copy round the camera. */
const VERT = /* glsl */`
uniform vec3 uPMid, uPBox, uPMove, uPFall, uPCam, uPSky; uniform vec4 uPK, uPCab; uniform vec2 uPDir; uniform float uPTime, uPGround;
varying vec2 vQ; varying vec4 vC; varying vec3 vS;
uvec3 prPcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 prRnd(int i,int k){ return vec3(prPcg(uvec3(uint(i),uint(k),71u)))/4294967295.; }
vec3 prWrap(vec3 p){ return uPMid+mod(p-uPMid+uPBox*.5,uPBox)-uPBox*.5; }
/** Fades out towards the walls of the box, so that nothing pops when it wraps. */
float prInside(vec3 w){ vec3 r=abs(w-uPMid)/(uPBox*.5); return (1.-smoothstep(.72,1.,max(r.x,r.z)))*(1.-smoothstep(.85,1.,r.y)); }
/** Light on a drop: bright close to a lamp, but never a searchlight. */
vec3 prLit(vec3 p){ vec3 l=max(lightAtPoint(p),0.); return l/(1.+.22*max(l.r,max(l.g,l.b))); }
/** Inside the player's cab: from the rear window to the foot of the windscreen, which leans back. The bonnet and the roof are outside. */
bool prAboard(vec3 p){
  if(uPCab.w<.5) return false; vec3 d=p-uPCab.xyz; float ahead=dot(d.xz,vec2(uPDir.x,-uPDir.y)), side=abs(dot(d.xz,uPDir.yx));
  return side<.90&&d.y>-.4&&d.y<1.80&&ahead>-2.42&&ahead<1.26-max(0.,d.y-1.09)*1.05;
}
/** Is there sky over this point, or a roof? */
bool prDry(vec3 p){ return prAboard(p)||prRoofless(p)<.35; }
void prGone(){ gl_Position=vec4(2.,2.,2.,1.); }
/** A line from a to b on the screen, r pixels to each side. Returns false when it is behind us. */
bool prLine(vec3 a,vec3 b,float r,float cap){
  vec4 A=projectionMatrix*viewMatrix*vec4(a,1.), B=projectionMatrix*viewMatrix*vec4(b,1.); if(min(A.w,B.w)<.2) return false;
  vec2 h=uRes*.5, s=B.xy/B.w*h-A.xy/A.w*h; float n=length(s); s=n>.02?s/n:vec2(0.,1.); vec4 P=mix(A,B,position.y);
  P.xy+=(vec2(-s.y,s.x)*position.x*r+s*(position.y*2.-1.)*cap)/h*P.w; gl_Position=P; vS=vec3(P.w,n,r); return true;
}
float prPixels(float size,float w){ return size*projectionMatrix[1][1]*uRes.y*.5/w; }
`;
const FRAG = /* glsl */`
varying vec2 vQ; varying vec4 vC; varying vec3 vS;
float prSceneZ(vec2 p){ float z=texture2D(tDepth,p/uRes).r*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
float prSeen(float soft){ return smoothstep(0.,soft,prSceneZ(gl_FragCoord.xy)-vS.x); }
`;

const RAIN_V = /* glsl */`
void main(){
  // Six speeds in sixteenths: the drift is wrapped at sixteen boxes, so every drop comes round exactly.
  vec3 h=prRnd(gl_InstanceID,1), k=prRnd(gl_InstanceID,2); float sp=1.+floor(k.x*6.)/16.; vec3 w=prWrap(h*uPBox+uPMove*sp), v=uPFall*sp-uPCam, b=w-v*min(uPK.x,.5/length(v))*(.7+.5*k.z);
  float z=max(.2,dot(w-cameraPosition,-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z))), px=prPixels(uPK.y*(.6+.8*k.y),z), wide=clamp(px*uPK.w,1.15,uPK.w>1.?15.:2.), gust=.5+.5*sin(w.x*.23+w.z*.11+uPTime*1.7)*sin(w.z*.19-uPTime*1.1);
  if(!prLine(w,b,wide*.5+.5,0.)){ prGone(); return; }
  float a=min(1.,px/wide)*prInside(w)*smoothstep(.25,.9,z)*(.45+1.1*gust); if(a<.004||prDry(w)){ prGone(); return; }
  vC=vec4((prLit(mix(w,b,position.y))*uPK.z+uPSky)*a,0.); vQ=vec2(position.x,position.y);
}`;
const RAIN_F = /* glsl */`
void main(){ float x=1.-vQ.x*vQ.x, a=x*x*smoothstep(0.,.35,vQ.y)*smoothstep(1.,.6,vQ.y)*prSeen(.3); if(a<.003) discard; gl_FragColor=vec4(vC.rgb*a,0.); }`;

const SPLASH_V = /* glsl */`
vec3 prRay(vec2 n){ vec4 v=inverse(projectionMatrix)*vec4(n,1.,1.); vec3 r=v.xyz/v.w; return r/-r.z; }
vec3 prHit(vec2 n){ return cameraPosition+transpose(mat3(viewMatrix))*(prRay(n)*prSceneZ((n*.5+.5)*uRes)); }
void main(){
  vec3 h=prRnd(gl_InstanceID,3); float T=.2+.14*h.y, c=uPTime/T+h.x*7., f=fract(c); vec3 k=prRnd(gl_InstanceID,int(mod(floor(c),65536.))+9), s=prRnd(gl_InstanceID,int(mod(floor(c),65536.))+70009);
  vec3 w=prWrap(vec3(k.x*uPBox.x,0.,k.y*uPBox.z)); w.y=uPGround; vec4 P=projectionMatrix*viewMatrix*vec4(w,1.); if(P.w<.8||any(greaterThan(abs(P.xy),vec2(P.w)))){ prGone(); return; }
  // Sit on whatever flat thing is really there: a kerb, a slope, the roof of a car. Never on a wall.
  vec2 n=P.xy/P.w, e=2./uRes; vec3 g=prHit(n), dx=prHit(n+vec2(e.x*2.,0.))-g, dy=prHit(n+vec2(0.,e.y*2.))-g, N=normalize(cross(dx,dy)); float R=distance(g,cameraPosition);
  if(N.y<.8||g.y<uPGround-2.5||g.y>uPGround+2.4||R>16.||prAboard(g)||prDry(g+vec3(0.,1.,0.))){ prGone(); return; }
  float size=.018+.045*s.x*s.x*s.x, px=prPixels(size,R), grow=max(1.,2.1/px); vec3 right=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
  vec3 p=g+right*position.x*size*grow+vec3(0.,1.,0.)*(position.y*1.35-.25)*size*grow*1.3; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  float a=(1.-smoothstep(11.,15.,R))*min(1.,2.2/(grow*grow))*(1.-f)*(.4+.6*s.y); vC=vec4((prLit(g+vec3(0.,.12,0.))*uPK.z+uPSky)*a,0.); vQ=vec2(position.x,position.y*1.35-.25); vS=vec3(R,f,s.z);
}`;
const SPLASH_F = /* glsl */`
void main(){
  float f=vS.y, r=.12+.6*f, bead=0.; vec2 q=vQ;
  // A torn lip where the drop went in, a flat ring running out, and beads thrown any way they like, stretched by their speed.
  float wob=sin(q.x*9.+vS.z*40.)*.5+sin(q.x*17.+vS.z*90.)*.3, lip=smoothstep(.34*(1.-f)*(1.+wob)+.03,.0,abs(q.y-.06))*smoothstep(r+.1,r-.12,abs(q.x))*step(-.02,q.y)*(1.-f), ring=smoothstep(.16,.02,abs(length(q*vec2(1.,3.6))-r))*.35*(.6+wob);
  for(int i=0;i<5;i++){ float s=fract(vS.z*7.31+float(i)*.3819), t=fract(s*5.73), vx=(s-.5)*2.3, vy=1.+1.9*t, x=vx*f, y=(vy-2.4*f)*f; vec2 d=q-vec2(x,y), v=normalize(vec2(vx,vy-4.8*f)); float l=abs(dot(d,v)), w=abs(dot(d,vec2(-v.y,v.x))); bead+=smoothstep(.075,.01,w)*smoothstep(.17,.03,l)*(.35+.65*t); }
  float a=(lip+max(ring,0.)+bead)*smoothstep(-.4,.0,prSceneZ(gl_FragCoord.xy)-vS.x); if(a<.004) discard; gl_FragColor=vec4(vC.rgb*a,0.);
}`;

const SNOW_V = /* glsl */`
void main(){
  vec3 h=prRnd(gl_InstanceID,4), k=prRnd(gl_InstanceID,5); float sp=1.+floor(k.x*6.)/16., t=uPTime*(1.1+1.6*k.y)+k.z*6.283; vec3 w=prWrap(h*uPBox+uPMove*sp); w+=vec3(sin(t),.25*sin(t*1.7),cos(t*.83))*(.05+.13*k.x);
  vec3 v=uPFall*sp-uPCam+vec3(cos(t),0.,-sin(t))*.3; float z=max(.2,dot(w-cameraPosition,-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z))), px=prPixels(.0052+.0085*k.y*k.y*k.y,z), blur=4.*smoothstep(1.6,.35,z), r=max(px+blur,.85);
  if(!prLine(w,w-v*uPK.x,r,r)){ prGone(); return; }
  float a=min(1.,(px*px)/(r*r)*1.5)*prInside(w)*smoothstep(.3,.8,z); if(a<.004||prDry(w)){ prGone(); return; }
  vC=vec4(prLit(w)*uPK.z+uPSky*(.8+.25*k.z),a); vQ=vec2(position.x,(position.y*2.-1.)*(vS.y*.5+r)/r);
}`;
const SNOW_F = /* glsl */`
void main(){ float y=max(0.,abs(vQ.y)-vS.y*.5/vS.z), d=length(vec2(vQ.x,y)), a=vC.a*smoothstep(1.,.25,d)*prSeen(.15); if(a<.004) discard; gl_FragColor=vec4(vC.rgb*a,a); }`;

const LEAF_V = /* glsl */`
varying vec3 vT;
void main(){
  vec3 h=prRnd(gl_InstanceID,6), k=prRnd(gl_InstanceID,8); float sp=1.+floor(k.x*6.)/16., t=uPTime*(1.5+2.5*k.y)+k.z*6.283; vec3 w=prWrap(vec3(h.x*uPBox.x,0.,h.z*uPBox.z)+uPMove*sp);
  // Most of them skip along the ground, a few are up in the wind.
  w.y=uPGround+.05+abs(sin(t*.7))*(.12+3.6*h.y*h.y*h.y)+2.2*h.y*h.y*h.y; w.xz+=vec2(sin(t*.9),cos(t*.7))*.35; if(prAboard(w)){ prGone(); return; }
  vec3 ax=normalize(k-.5+vec3(.001)), q=vec3(position.x,position.y*2.-1.,0.)*(.045+.04*k.x); float c=cos(t*3.1), s=sin(t*3.1); q=q*c+cross(ax,q)*s+ax*dot(ax,q)*(1.-c);
  vec4 P=viewMatrix*vec4(w+q,1.); gl_Position=projectionMatrix*P; vS=vec3(-P.z,0.,0.); vec3 n=vec3(0.,0.,1.)*c+cross(ax,vec3(0.,0.,1.))*s+ax*ax.z*(1.-c);
  vC=vec4(prLit(w)*.9+uPSky*(.55+.45*abs(n.y)),prInside(vec3(w.x,uPMid.y,w.z))); vQ=vec2(position.x,position.y*2.-1.); vT=mix(mix(vec3(.19,.085,.022),vec3(.36,.2,.035),k.y),vec3(.12,.1,.025),step(.8,k.z));
}`;
const LEAF_F = /* glsl */`
varying vec3 vT;
void main(){
  // A London plane leaf: five pointed lobes and a stalk.
  float th=atan(vQ.x,vQ.y+.15), r=length(vQ+vec2(0.,.15)), e=.6+.34*pow(abs(cos(th*2.5)),.7)*(1.-.4*abs(th)/3.14)-.08*step(2.4,abs(th))+.04*cos(th*19.), a=smoothstep(e,e-.12,r); a=max(a,smoothstep(.07,.02,abs(vQ.x))*step(vQ.y,0.)*step(-.98,vQ.y));
  a*=vC.a*prSeen(.05); if(a<.02) discard; gl_FragColor=vec4(vC.rgb*vT*(1.+.4*smoothstep(.05,.0,abs(vQ.x)))*a,a);
}`;

/** Rain, splashes, snow and leaves round the camera, for a target without a depth buffer. The light on them comes from the caller's `lightAtPoint`. */
export class Precip {
  readonly group = new Group();
  private readonly n: (typeof COUNT)[Quality]; private readonly old = new Vector3(); private readonly cam = new Vector3(); private readonly ahead = new Vector3(); private readonly cab = new Vector4(); private readonly way = new Vector2(); private started = false; private readonly mats: ShaderMaterial[] = [];
  private readonly rain: Mesh; private readonly near: Mesh; private readonly splash: Mesh; private readonly snow: Mesh; private readonly leaves: Mesh;
  constructor(quality: Quality, shared: Shared, lightGlsl: string) {
    this.n = COUNT[quality]; const n = this.n, few = quality === 'low' ? 1.7 : 1 /* fewer drops, each a little brighter */, has = (name: string): boolean => new RegExp(`uniform[^;]*\\b${name}\\b`).test(lightGlsl);
    // The caller's code may declare some of these itself.
    const decl = ([['sampler2D', 'tDepth'], ['float', 'uNear'], ['float', 'uFar'], ['vec2', 'uRes']] as const), all = decl.map(([t, k]) => `uniform ${t} ${k};`).join(' '), rest = decl.filter(([, k]) => !has(k)).map(([t, k]) => `uniform ${t} ${k};`).join(' ');
    const z = 'float prSceneZ(vec2 p){ float z=textureLod(tDepth,p/uRes,0.).r*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }';
    const make = (name: string, count: number, box: [number, number, number], k: [number, number, number, number], vs: string, fs: string): Mesh => {
      const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = count;
      const m = new ShaderMaterial({
        name, uniforms: { ...shared, uPMid: { value: new Vector3() }, uPBox: { value: new Vector3(...box) }, uPMove: { value: new Vector3() }, uPFall: { value: new Vector3() }, uPCam: { value: this.cam }, uPSky: { value: new Color() }, uPK: { value: k }, uPTime: { value: 0 }, uPGround: { value: 0 }, uPCab: { value: this.cab }, uPDir: { value: this.way } },
        vertexShader: `${rest}\n${lightGlsl}\n${vs === SPLASH_V ? z : ''}\nfloat prRoofless(vec3 p){ return ${/float\s+roofless\(/.test(lightGlsl) ? 'roofless(skyVis(p,vec3(0.)))' : '1.'}; }\n${VERT}${vs}`, fragmentShader: `${all}${FRAG}${fs}`,
        side: DoubleSide, depthTest: false, depthWrite: false, transparent: true, toneMapped: false, fog: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      });
      const o = new Mesh(g, m); o.frustumCulled = false; o.visible = false; o.name = name; this.mats.push(m); this.group.add(o); return o;
    };
    // k: shutter in seconds, size in metres, how much lamp light it throws, blur.
    this.rain = make('rain', n.rain, [24, 14, 24], [.045, .0042, .3 * few, 1], RAIN_V, RAIN_F); this.near = make('rain-near', n.near, [3.4, 2.6, 3.4], [.03, .0034, .16 * few, 3.4], RAIN_V, RAIN_F);
    this.splash = make('splash', n.splash, [26, 1, 26], [0, 0, .75 * few, 0], SPLASH_V, SPLASH_F); this.snow = make('snow', n.snow, [20, 11, 20], [.007, 0, .55, 0], SNOW_V, SNOW_F); this.leaves = make('leaves', n.leaves, [30, 1, 30], [0, 0, 1, 0], LEAF_V, LEAF_F);
    this.leaves.renderOrder = -1; this.group.name = 'precip';
  }
  update(f: { dt: number; time: number }, w: WeatherState, env: LightEnv, camera: PerspectiveCamera, groundY: number, cab?: { x: number; y: number; z: number; heading: number }): void {
    if (cab) { this.cab.set(cab.x, cab.y, cab.z, 1); this.way.set(Math.sin(cab.heading), Math.cos(cab.heading)); } else this.cab.w = 0;
    const dt = Math.min(.1, Math.max(0, f.dt)), p = camera.position, jump = p.distanceTo(this.old), wx = -Math.sin(w.windDir) * w.wind, wz = Math.cos(w.windDir) * w.wind;
    // Our own speed slants the rain. A cut to another place is not speed.
    if (this.started && dt > 1e-4 && jump < 50 * dt + .05) { this.ahead.subVectors(p, this.old).divideScalar(dt); this.cam.lerp(this.ahead, 1 - Math.exp(-dt * 14)); } else this.cam.set(0, 0, 0);
    this.started = true; this.old.copy(p); camera.getWorldDirection(this.ahead); const a = this.ahead, hl = Math.hypot(a.x, a.z) || 1, fx = a.x / hl, fz = a.z / hl;
    const go = (o: Mesh, amount: number, count: number, vx: number, vy: number, vz: number, lead: number, up: number, sky: number): void => {
      o.visible = amount > .01; const g = o.geometry as InstancedBufferGeometry, m = o.material as ShaderMaterial, u = m.uniforms, b = u.uPBox.value as Vector3, mv = u.uPMove.value as Vector3; g.instanceCount = Math.max(1, Math.round(count * amount)); if (!o.visible) return;
      (u.uPFall.value as Vector3).set(vx, vy, vz); mv.set((mv.x + vx * dt) % (b.x * 16), (mv.y + vy * dt) % (b.y * 16), (mv.z + vz * dt) % (b.z * 16)); (u.uPMid.value as Vector3).set(p.x + fx * lead, p.y + up, p.z + fz * lead);
      const l = (.2126 * env.skyUp.r + .7152 * env.skyUp.g + .0722 * env.skyUp.b) * env.exposure; (u.uPSky.value as Color).copy(env.skyUp).multiplyScalar(env.exposure * sky / (1 + .62 * l)); u.uPTime.value = f.time % 4096; u.uPGround.value = groundY;
    };
    const r = clamp01(w.rain), fall = -(5.4 + 1.3 * r), s = clamp01(w.snow), leaf = clamp01(w.leaves) * clamp01((w.wind - 3) / 8);
    go(this.rain, r > 0 ? .12 + .88 * r : 0, this.n.rain, wx * .55, fall, wz * .55, 8.5, 2.5, .045); go(this.near, r * r, this.n.near, wx * .55, fall, wz * .55, 1.5, .1, .02);
    go(this.splash, r > 0 ? .1 + .9 * r : 0, this.n.splash, 0, 0, 0, 8, 0, .1); go(this.snow, s, this.n.snow, wx * .6, -1.15, wz * .6, 6.5, 1.5, .62); go(this.leaves, leaf, this.n.leaves, wx * .42, 0, wz * .42, 9, 0, .8);
  }
  dispose(): void { for (const o of this.group.children) (o as Mesh).geometry.dispose(); for (const m of this.mats) m.dispose(); this.group.clear(); }
}
