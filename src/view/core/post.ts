import { AddEquation, BufferAttribute, CustomBlending, DepthTexture, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, NoColorSpace, OneFactor, RawShaderMaterial, RedFormat, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderTarget, type Camera, type PerspectiveCamera, type Texture, type WebGLRenderer, ZeroFactor } from 'three';
import type { CabState } from '../../contracts';
import type { LightEnv } from '../sky/env';
import { Pass } from './gpu';
import { lampsApart, type LampRec, type VehicleLight } from './lights';
import { Movers, MOVERS } from './movers';
import { U } from './shared';

export const rt = (o: { depth?: boolean; red?: boolean; byte?: boolean; nearest?: boolean } = {}): WebGLRenderTarget => {
  const f = o.nearest ? NearestFilter : LinearFilter, t = new WebGLRenderTarget(8, 8, { type: o.byte ? UnsignedByteType : HalfFloatType, format: o.red ? RedFormat : RGBAFormat, minFilter: f, magFilter: f, depthBuffer: !!o.depth }); t.texture.colorSpace = NoColorSpace;
  if (o.depth) { t.depthTexture = new DepthTexture(8, 8, UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = NearestFilter; } return t;
};
const HEAD = /* glsl */ `
uniform sampler2D tDepth; uniform mat4 uInv; uniform vec3 uCam; uniform vec2 uRes; uniform float uFrame;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
/** Position relative to the camera: absolute coordinates would cost a third of a pixel at 100 m in 32 bits. */
vec3 fromCam(vec2 uv, float z){ vec4 p=uInv*vec4(uv*2.-1.,z*2.-1.,1.); return p.xyz/p.w; }`;

/**
 * Ambient occlusion from depth: corners, kerbs, the gap under a parked car. Half size, two slices, cleaned up by the temporal pass. Depth is read
 * at the middle of its pixels: this pass's own pixels sit on the corner of four, and rows that round the wrong way would draw dark bands on the road.
 */
const AO = `${HEAD} uniform vec4 uRay; uniform vec2 uZ; uniform float uProj;
/* as the camera sees it: with nothing to turn round, a point costs a division */
vec3 at(vec2 uv){ ivec2 i=ivec2(clamp(uv,vec2(0.),vec2(.99999))*uRes); float z=texelFetch(tDepth,i,0).r; return vec3((vec2(i)+.5)/uRes*uRay.xy+uRay.zw,-1.)*(uZ.y/(z*2.-1.+uZ.x)); }
float hit(vec3 q, vec3 N, float t){ float dd=dot(q,q); return max(dot(q,N)*inversesqrt(dd+1e-5)-.09,0.)*max(0.,1.-dd/1.7)*(1.-t*.35); }
void main(){
  vec2 px=1./uRes, c0=(floor(gl_FragCoord.xy)*2.+.5)*px; if(texelFetch(tDepth,ivec2(gl_FragCoord.xy)*2,0).r>=1.){ o=vec4(1.); return; } vec3 P=at(c0); float d=length(P); if(d>140.){ o=vec4(1.); return; }
  vec3 r=at(c0+vec2(px.x,0.))-P, l=P-at(c0-vec2(px.x,0.)), u=at(c0+vec2(0.,px.y))-P, b=P-at(c0-vec2(0.,px.y));
  vec3 N=normalize(cross(dot(r,r)<dot(l,l)?r:l,dot(u,u)<dot(b,b)?u:b));
  float n1=fract(ign(gl_FragCoord.xy)+uFrame*.618034), n2=fract(ign(gl_FragCoord.yx+17.)+uFrame*.7548777), occ=0.; float R=min(uProj*1.15/d,.16);
  for(int s=0;s<2;s++){ float a=(float(s)+n1)*1.5708; vec2 dir=vec2(cos(a),sin(a)*uRes.x/uRes.y)*R; for(int k=0;k<3;k++){ float t=(float(k)+n2)/3.; vec2 e=dir*t*t; occ+=hit(at(c0+e)-P,N,t)+hit(at(c0-e)-P,N,t); } }
  float ao=1.-occ/12.*3.1; o=vec4(vec3(clamp(mix(ao,1.,smoothstep(90.,140.,d)),0.,1.)),1.); }`;

/** Puts occlusion on the ambient part only, then haze that thins with height and glows with the street's own light. */
const AIR = `${HEAD} uniform sampler2D tC, tAO, tWorld; uniform vec3 uHaze, uSunDir, uSun, uWhite; uniform float uFog, uFogH, uSpillK, uLampK, uBase, uAoOn;
#ifdef GLIMPSE
uniform sampler2D tL; uniform vec3 uGain; uniform float uNight;
#endif
void main(){
  vec4 c=texture(tC,vUv); float z=texture(tDepth,vUv).r; float dyn=step(1.5,c.a), amb=c.a-2.*dyn; vec3 col=max(c.rgb,vec3(0.));
  if(uAoOn>.5&&z<1.){ vec2 q=2./uRes; float a=(texture(tAO,vUv+q*vec2(-.75,-.25)).r+texture(tAO,vUv+q*vec2(.25,-.75)).r+texture(tAO,vUv+q*vec2(.75,.25)).r+texture(tAO,vUv+q*vec2(-.25,.75)).r)*.25; a=mix(1.,a,clamp(amb,0.,1.)*.85+.15); col*=a; }
  vec4 far=uInv*vec4(vUv*2.-1.,z*2.-1.,1.); float d=length(far.xyz), id=1./d; vec3 v=far.xyz*id; d=z>=1.?2600.:d/far.w;
  /* optical depth through a layer that thins out upwards */
  float y0=max(uCam.y-uBase,0.), k=v.y/uFogH, e=exp(-y0/uFogH); float tau=uFog*e*(abs(k*d)<1e-3?d:(1.-exp(-k*d))/k); float T=exp(-max(tau,0.));
  vec3 glow=vec3(0.); for(int i=0;i<3;i++){ vec3 q=uCam+v*min(d,90.)*(float(i)*.33+.12); vec3 w=textureLod(tWorld,q.xz/1024.,5.5).rgb; glow+=w*w*6.*uSpillK*uWhite*exp(-max(q.y-uBase,0.)*.09); }
  float s=pow(max(dot(v,uSunDir),0.),6.); vec3 fog=uHaze+glow*.030+uSun*s*.018; if(z<1.||uFog>.004) col=mix(fog,col,z>=1.?max(T,.0):T);
  #ifdef GLIMPSE
  col*=uGain*clamp(pow(mix(.285,.15,uNight)/max(texture(tL,vec2(.5)).r,1e-4),.42),.74,1.95);
  #endif
  o=vec4(min(col,vec3(200.)),dyn); }`;

/**
 * Temporal anti-aliasing with upscaling. The cab and the vehicles close by carry their own motion (`Movers`), so they stay crisp. A drawn pixel counts for as much as it lies close to
 * the point of the screen that is being made (`KEEN`, in pixels of the screen and not of the drawing), and the old picture for as much as has gone into it: so four
 * million drawn pixels come out as sharp as five and a half did when every one of them was smeared over its neighbours. Only where there is no old picture yet or it
 * had to be torn off (`TORN`), and on what moves by itself, is it the wider average: single pixels would leave a comb along every edge.
 */
const TAA = `${HEAD} uniform sampler2D tC, tH; uniform mat4 uBack, uCabNow, uCabPrev; uniform vec2 uJ, uOut; uniform float uReset; uniform int uMovers; uniform mat4 uIn[${MOVERS}], uGo[${MOVERS}];
const vec2 KEEN=vec2(4.,2.); /* near one drawn pixel to a point of the screen, and near two points to a pixel */ const float STILL=.035, DRIVE=.18, LOOSE=3., TIGHT=1.25, MOST=3., TORN=1.;
vec3 enc(vec3 c){ c=c/(1.+lum(c)); return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); }
vec3 dec(vec3 c){ vec3 r=vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z); r=max(r,vec3(0.)); return r/max(1.-lum(r),.004); }
vec4 hist(vec2 uv){ vec2 s=uv*uOut, c=floor(s-.5)+.5, f=s-c; vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2; vec2 a=(c-1.)/uOut, b=(c+w2/w12)/uOut, e=(c+2.)/uOut;
  vec4 r=texture(tH,vec2(b.x,a.y))*(w12.x*w0.y)+texture(tH,vec2(a.x,b.y))*(w0.x*w12.y)+texture(tH,b)*(w12.x*w12.y)+texture(tH,vec2(e.x,b.y))*(w3.x*w12.y)+texture(tH,vec2(b.x,e.y))*(w12.x*w3.y); float w=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y; return r/w; }
void main(){
  float R=uOut.x/uRes.x, few=clamp((R-1.35)*2.,0.,1.), K=mix(KEEN.x,KEEN.y,few)*R*R, W=min(3.1416/K,1.); vec2 p=vUv*uRes, base=floor(p-uJ); ivec2 at=ivec2(base), top=ivec2(uRes)-1; vec2 d0=base+.5+uJ-p;
  vec3 sum=vec3(0.), wide=vec3(0.), m1=vec3(0.), m2=vec3(0.); float ws=0., wd=0., ks=0., zc=1., dyn=0.; /* the box for the old picture goes by distance: one that is the same all over a small pixel draws everything that moves in blocks */
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 q=clamp(at+ivec2(x,y),ivec2(0),top); vec4 c=texelFetch(tC,q,0); vec3 e=enc(c.rgb); vec2 d=d0+vec2(x,y); float dd=dot(d,d), w=exp(-dd*K), k=exp(-dd*1.05); sum+=e*w; ws+=w; wide+=e*k*k; wd+=k*k; ks+=k; m1+=e*k; m2+=e*e*k; zc=min(zc,texelFetch(tDepth,q,0).r); /* all nine, as for the colours: with the corners left out, whatever moves past near by drew a row of dark dots beside it */ dyn=max(dyn,c.a); }
  m1/=ks; m2/=ks; vec3 sg=sqrt(max(m2-m1*m1,0.)); vec4 here=vec4(vUv*2.-1.,zc*2.-1.,1.), pp=uBack*here;
  if(dyn>.5){ vec3 P=fromCam(vUv,zc); vec4 own=uCabNow*vec4(P,1.); /* a box and not a ball: whoever stands or drives next to the cab does not move with it */ if(abs(own.x)<1.3&&abs(own.z)<2.75&&own.y>-.3&&own.y<3.2){ pp=uCabPrev*own; dyn=0.; }
    else for(int i=0;i<${MOVERS};i++){ if(i>=uMovers) break; vec4 q=uIn[i]*vec4(P,1.); if(abs(q.x)<uIn[i][0][3]&&abs(q.z)<uIn[i][1][3]&&q.y>-.2&&q.y<5.){ pp=uGo[i]*vec4(P,1.); dyn=0.; break; } } }
  vec2 pv=pp.xy/pp.w*.5+.5; bool off=pv.x<0.||pv.y<0.||pv.x>1.||pv.y>1.||uReset>.5;
  vec4 h=hist(pv); vec3 he=enc(max(h.rgb,vec3(0.))); float n=max(h.a,0.), sp=length((pv-vUv)*uOut);
  vec3 ex=sg*mix(LOOSE,TIGHT,dyn>.5?1.:min(sp*.08,1.))+1e-4, dv=abs(he-m1)/ex; float t=max(dv.x,max(dv.y,dv.z)); vec3 hc=t>1.?m1+(he-m1)/t:he;
  n=off?0.:min(n,t>1.?mix(24.,7.,min((t-1.)*.6,1.)):40.); float fresh=dyn>.5?1.:max(1.-smoothstep(1.,6.,n),min((t-1.)*TORN,1.)), share=min(ws/W,MOST);
  vec3 cur=mix(sum/max(ws,1e-5),mix(wide/wd,m1,clamp(R*1.5-1.65,0.,1.)*(1.-smoothstep(2.,9.,n)*(dyn>.5?.4:1.))),ws<1e-4?1.:fresh); share=mix(share,mix(.55,1.,min(wd,1.)),max(fresh,few*min(sp*.6,1.))); /* a fresh pixel has no others to make up for it: smooth, not square. And where drawn pixels are few, all points take part alike on the move: those between two rows would lag behind, and upright edges had teeth */
  float a=max(share/(share+n),mix(STILL,DRIVE,min(sp*.05,1.))*share); if(dyn>.5) a=max(a,.35*share); if(off) a=1.;
  o=vec4(dec(mix(hc,cur,min(a,1.))),n+1.); }`;

/** A quarter of the size in one go. Single bright pixels are held back, or they would flicker as they come and go. The GPU makes the smaller copies. */
const QUARTER = `uniform sampler2D tC; uniform vec2 uPx; float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); } vec4 s(vec2 q){ vec3 c=min(texture(tC,vUv+q*uPx).rgb,vec3(40.)); float k=1./(1.+lum(c)*.5); return vec4(c*k,k); }
void main(){ vec4 a=s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)); o=vec4(a.rgb/a.a,1.); }`;
/** Smooth reading of a small picture: a cubic spline from four taps. */
const SPLINE = `vec3 spline(sampler2D t, vec2 at, int l){ vec2 n=vec2(textureSize(t,l)), p=at*n-.5, i=floor(p), f=p-i, f2=f*f, f3=f2*f, w0=(1.-3.*f+3.*f2-f3)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., g0=w0+w1, g1=1.-g0, a=(i-.5+w1/g0)/n, b=(i+1.5+w3/g1)/n; float L=float(l);
  return g0.y*(g0.x*textureLod(t,a,L).rgb+g1.x*textureLod(t,vec2(b.x,a.y),L).rgb)+g1.y*(g0.x*textureLod(t,vec2(a.x,b.y),L).rgb+g1.x*textureLod(t,b,L).rgb); }`;
/** Bloom: five sizes of soft light on top of each other, each a little weaker and twice as wide. */
const BLOOM = `uniform sampler2D tB; ${SPLINE} void main(){ o=vec4(textureLod(tB,vUv,0.).rgb*.616+spline(tB,vUv,1)*.146+spline(tB,vUv,2)*.091+spline(tB,vUv,3)*.056+spline(tB,vUv,4)*.091,1.); }`;
/** Eye that settles on the brightness of the scene within a stop either way. By day it looks at the street and lets the sky go white, as a phone does. */
const EYE = `uniform sampler2D tC, tL; uniform float uK, uNight; void main(){ float s=0., w=0.; for(int y=0;y<6;y++) for(int x=0;x<8;x++){ vec2 q=(vec2(x,y)+.5)/vec2(8.,6.); float k=1.-.55*length(q-vec2(.5,.45)); float l=dot(textureLod(tC,q,3.).rgb,vec3(.2126,.7152,.0722)); k*=mix(1.-.97*smoothstep(.9,1.8,l),1.,uNight); s+=log(max(l,1e-4))*k; w+=k; } float a=exp(s/max(w,.01)), p=texture(tL,vec2(.5)).r; o=vec4(p<=0.?a:mix(p,a,uK)); }`;

/** Film: exposure, bloom, a filmic curve that lets bright colours go white like a photograph, a light grade, grain. */
const FILM = `${SPLINE} uniform sampler2D tC, tB, tR, tL, tQ; uniform highp sampler2D tD; uniform vec4 uLens; uniform vec2 uPx; uniform float uFrame, uNight, uBloom, uSharp, uRainOn, uAuto; uniform vec3 uShadowTint, uLightTint, uWB;
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
vec3 curve(vec3 x){ vec3 a=x*x, b=a*a; return 15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232; }
vec3 film(vec3 c){ const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104), B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  c=A*max(c,vec3(1e-7)); c=clamp(log2(c),-12.47393,4.026069); c=curve((c+12.47393)/16.5); float l=lum(c); c=pow(max(c,vec3(0.)),vec3(mix(1.38,1.24,uNight))); l=lum(c); c=l+(c-l)*mix(1.34,1.26,uNight)*mix(1.,mix(.8,1.,smoothstep(.02,.30,l)),uNight); c=B*c; return clamp(c,0.,1.); }
/** By day: the curve of a phone or an action camera. A painted wall in ordinary light shows the colour it was painted, and an overcast sky, four times as bright, is all but white. */
vec3 daylight(vec3 c){ const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104), B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  c=pow(1.-exp(-1.25*(A*max(c,vec3(0.)))),vec3(.53)); float l=lum(c); return clamp(B*(l+(c-l)*1.05),0.,1.); }
float n21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
/* The front page is taken with a long lens. How wide a point is smeared, as a share of the height: nothing on the cab, more and more down the street. What is in front never smears over what is behind it. */
float smear(vec2 at){ float z=texture(tD,at).r; z=uLens.z*uLens.w/(uLens.w-z*(uLens.w-uLens.z)); return uLens.y*clamp((z-uLens.x)/max(z,.1),0.,1.); }
vec3 soften(vec3 c){ float R=smear(vUv); if(R<.0004) return c; vec3 s=vec3(0.); float w=0., turn=n21(gl_FragCoord.xy)*.5; for(int i=0;i<44;i++){ float r=sqrt((float(i)+.5)/44.)*R, a=float(i)*2.39996+turn; vec2 q=vUv+vec2(cos(a)*uPx.x/uPx.y,sin(a))*r; float k=smoothstep(r*.55,r+.0003,smear(q)); s+=textureLod(tQ,q,0.).rgb*k; w+=k; } return mix(c,s/max(w,1e-3),smoothstep(.0004,.0035,R)*min(w,1.)); }
void main(){
  vec2 q=vUv-.5; float r2=dot(q,q); vec2 ca=q*r2*.0028; vec3 c=vec3(texture(tC,vUv+ca).r,texture(tC,vUv).g,texture(tC,vUv-ca).b);
  vec3 a=texture(tC,vUv+vec2(uPx.x,0.)).rgb,b=texture(tC,vUv-vec2(uPx.x,0.)).rgb,d=texture(tC,vUv+vec2(0.,uPx.y)).rgb,e=texture(tC,vUv-vec2(0.,uPx.y)).rgb; vec3 av=(a+b+d+e)*.25; float lc=lum(c), la=lum(av); c*=clamp(1.+uSharp*(lc-la)/(max(lc,la)+.05),.75,1.35);
  if(uLens.y>0.) c=soften(c);
  if(uRainOn>.5) c+=texture(tR,vUv).rgb; vec3 bl=spline(tB,vUv,0); c=mix(c,bl,uBloom); c+=bl*vec3(1.,.32,.12)*uBloom*.10*uNight;
  float av2=max(texture(tL,vec2(.5)).r,1e-4); c*=mix(1.,clamp(pow(mix(.17,.15,uNight)/av2,.42),.74,1.95),uAuto);
  c*=uWB*(1.-r2*.62); c=uNight<.004?daylight(c):uNight>.996?film(c):mix(daylight(c),film(c),uNight); float l=lum(c); c*=mix(uShadowTint,uLightTint,smoothstep(.0,.55,l));
  c=pow(clamp(c,0.,1.),vec3(1.)); float g=n21(gl_FragCoord.xy+fract(uFrame*.137)*431.)+n21(gl_FragCoord.xy*1.31+fract(uFrame*.291)*217.)-1.; c+=g*(.012+.020*uNight)*(1.-l*.75); o=vec4(c,1.); }`;

/** 1 when the sun stands low and shines, 0 when it is high or behind cloud. The minutes round sunset count too: the ground then has only the blue sky above. */
export function lowSun(env: LightEnv): number { const y = env.sunDir.y, t = Math.min(1, Math.max(0, (.42 - y) / .3)), s = env.sun.r * .3 + env.sun.g * .6 + env.sun.b * .1, a = env.skyUp.r * .2 + env.skyUp.g * .7 + env.skyUp.b * .1; const dusk = Math.min(1, Math.max(0, (.09 - y) / .09)) * Math.min(1, Math.max(0, (y + .12) / .08)); return t * t * (3 - 2 * t) * Math.max(Math.min(1, s / (a + 1e-6) / 3), .75 * dusk); }
/** Colour balance of the film: white LED street light comes out white, warm lamps warm and sodium orange. By day it is set for open sky, a little cooler than the sun; under a low sun, whose shade gets nothing but blue sky, for the shade, or every road would be violet. */
export function balance(env: LightEnv, out: Vector3): Vector3 { const w = env.lamps * (.55 + .45 * env.night), d = 1 - env.lamps, low = d * lowSun(env); return out.set(1 - .34 * w - .05 * d + .09 * low, 1 + .025 * w + .015 * low, 1 + .74 * w + .055 * d - .15 * low); }
export interface PostSettings { ao: boolean; taa: boolean; /** Render size as a share of the output. */ scale: number }

/** From the raw HDR picture to the screen. */
export class Post {
  readonly hdr = rt({ depth: true }); private air = rt(); private ao = rt({ red: true, byte: true }); private hist = [rt(), rt()]; private rain = rt(); private quarter = rt(); private bloom = rt(); private eye = [rt({ nearest: true }), rt({ nearest: true })];
  private W = 8; private H = 8; private w = 8; private h = 8; private frame = 0; private reset = true; private inv = new Matrix4(); private rot = new Matrix4(); private shift = new Matrix4(); private lastP = new Matrix4(); private lastV = new Matrix4(); private eyeAt = new Vector3(); private prev = new Matrix4(); /** From this picture straight to where the same point was in the last one. */ private back = new Matrix4(); private jit = new Vector2(); private cabNow = new Matrix4(); private cabPrev = new Matrix4(); private cabLast = new Matrix4(); private m = new Matrix4(); /** From a point next to the camera to the cab's own metres, and from there to the last picture. */ private cabIn = new Matrix4(); private cabBack = new Matrix4();
  private pAO: Pass; private pAir: Pass; private pPeek: Pass; private pTaa: Pass; private pQuarter: Pass; private pBloom: Pass; private pEye: Pass; private pFilm: Pass; readonly halos: Halos;
  /** Vehicles and where they came from. */ readonly movers = new Movers();
  /** Uniforms weather particles need to read the scene's depth. */ readonly shared: Record<string, { value: unknown }>;
  /** Beyond so many metres the picture goes soft, by up to `blur` of its height. */ lens: { sharp: number; blur: number } | null = null;
  constructor(public set: PostSettings) {
    const d = { value: this.hdr.depthTexture }, base = { tDepth: d, uInv: { value: this.inv }, uCam: U.uCam, uRes: { value: new Vector2() }, uFrame: { value: 0 } };
    this.pAO = new Pass(AO, { ...base, uRay: { value: new Vector4() }, uZ: { value: new Vector2() }, uProj: { value: 1 } }); this.pAO.grey = true;
    this.pAir = new Pass(AIR, { ...base, tC: { value: this.hdr.texture }, tAO: { value: this.ao.texture }, tWorld: U.tWorld, uHaze: U.uHaze, uSunDir: U.uSunDir, uSun: U.uSun, uFog: U.uFog, uFogH: { value: 100 }, uSpillK: U.uSpillK, uWhite: U.uWhite, uLampK: U.uLampK, uBase: { value: 0 }, uAoOn: { value: 1 } });
    const a = this.pAir.u; this.pPeek = new Pass(AIR, { ...a, tDepth: { value: null }, uInv: { value: new Matrix4() }, uCam: { value: new Vector3() }, uRes: { value: new Vector2() }, tC: { value: null }, uFogH: { value: 100 }, uAoOn: { value: 0 }, tL: { value: null }, uGain: { value: new Vector3(1, 1, 1) }, uNight: { value: 0 } }, { defines: { GLIMPSE: 1 } });
    this.pTaa = new Pass(TAA, { ...base, tC: { value: this.air.texture }, tH: { value: null }, uBack: { value: this.back }, uCabNow: { value: this.cabIn }, uCabPrev: { value: this.cabBack }, uMovers: { value: 0 }, uIn: { value: this.movers.inside }, uGo: { value: this.movers.back }, uJ: { value: this.jit }, uOut: { value: new Vector2() }, uReset: { value: 1 } });
    const q = this.quarter.texture; q.generateMipmaps = true; q.minFilter = LinearMipmapLinearFilter; this.pQuarter = new Pass(QUARTER, { tC: { value: null }, uPx: { value: new Vector2() } }); this.pBloom = new Pass(BLOOM, { tB: { value: q } }); this.pEye = new Pass(EYE, { tC: { value: q }, tL: { value: null }, uK: { value: 1 }, uNight: { value: 0 } });
    this.pFilm = new Pass(FILM, { tC: { value: null }, tB: { value: this.bloom.texture }, tR: { value: this.rain.texture }, tL: { value: null }, tQ: { value: q }, tD: d, uLens: { value: new Vector4(0, 0, .1, 1000) }, uPx: { value: new Vector2() }, uFrame: { value: 0 }, uNight: { value: 0 }, uBloom: { value: .06 }, uSharp: { value: .35 }, uRainOn: { value: 0 }, uAuto: { value: 1 }, uShadowTint: { value: new Vector3(1, 1, 1) }, uLightTint: { value: new Vector3(1, 1, 1) }, uWB: { value: new Vector3(1, 1, 1) } });
    for (const e of this.eye) e.setSize(1, 1);
    this.halos = new Halos(d, base.uRes); this.shared = { tDepth: d, uRes: base.uRes, uNear: { value: .1 }, uFar: { value: 1000 } };
  }
  resize(W: number, H: number): void {
    if (W !== this.W || H !== this.H) this.reset = true; /* the picture so far has the size of the output, so it outlives a change of `scale` */ this.W = W; this.H = H; const w = (this.w = Math.max(16, Math.round(W * this.set.scale))), h = (this.h = Math.max(16, Math.round(H * this.set.scale)));
    this.hdr.setSize(w, h); { const d = this.hdr.depthTexture!.image as { width: number; height: number }; d.width = w; d.height = h; } /* three.js only tells it at the next picture. Rain whose shader is made before that reads it, and it would be laid out in the old size for good: a black picture ever after */ this.air.setSize(w, h); this.ao.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); for (const t of this.hist) t.setSize(W, H); const k = Math.min(1, Math.sqrt(1.6e6 / (W * H))); this.rain.setSize(Math.round(W * k), Math.round(H * k));
    for (const t of [this.quarter, this.bloom]) t.setSize(Math.max(32, Math.ceil(W / 4)), Math.max(32, Math.ceil(H / 4))); (this.pAO.u.uRes.value as Vector2).set(w, h);
  }
  get size(): { w: number; h: number } { return { w: this.w, h: this.h }; }
  cut(): void { this.reset = true; }
  /** The last picture at a quarter of its size, in the light of the scene and without the rain in front of the lens. */ get last(): Texture { return this.quarter.texture; }
  /** Shift the camera by part of a pixel. Call before drawing, `unjitter` after. */
  jitter(cam: PerspectiveCamera): void {
    this.frame++; cam.updateMatrixWorld(); cam.updateProjectionMatrix(); this.eyeAt.setFromMatrixPosition(cam.matrixWorld);
    // rotation only for this frame; last frame's view moved to today's camera, worked out here in double precision
    this.rot.extractRotation(cam.matrixWorldInverse); this.inv.multiplyMatrices(cam.projectionMatrix, this.rot).invert(); this.prev.multiplyMatrices(this.lastV, this.shift.makeTranslation(this.eyeAt.x, this.eyeAt.y, this.eyeAt.z)).premultiply(this.lastP); this.back.multiplyMatrices(this.prev, this.inv); this.movers.pack(this.eyeAt, this.prev); this.cabIn.multiplyMatrices(this.cabNow, this.shift); this.cabBack.copy(this.prev).multiply(this.m.makeTranslation(-this.eyeAt.x, -this.eyeAt.y, -this.eyeAt.z)).multiply(this.cabPrev); if (this.set.taa) this.pTaa.u.uMovers.value = this.movers.count; this.lastP.copy(cam.projectionMatrix); this.lastV.copy(cam.matrixWorldInverse);
    const hal = (i: number, b: number): number => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }, n = (this.frame % 32) + 1;
    if (this.set.taa) { const x = hal(n, 2) - .5, y = hal(n, 3) - .5; cam.projectionMatrix.elements[8] += (2 * x) / this.w; cam.projectionMatrix.elements[9] += (2 * y) / this.h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); this.jit.set(x, y); } else this.jit.set(0, 0);
    U.uJit.value = this.set.taa ? (this.frame * .618034) % 1 : 0; U.uRes.value.set(this.w, this.h);
  }
  setCab(c: CabState | undefined): void {
    if (!c) { this.cabNow.makeTranslation(0, -1e4, 0); return; } const m = new Matrix4().makeRotationY(-c.heading).setPosition(c.x, c.y, c.z); this.cabPrev.copy(this.cabLast); this.cabNow.copy(m).invert(); this.cabLast.copy(m);
  }
  /** Haze, exposure and balance for a small picture from another camera. The tone curve is up to whoever shows it. */
  peek(r: WebGLRenderer, from: WebGLRenderTarget, to: WebGLRenderTarget, cam: PerspectiveCamera, env: LightEnv, groundY: number): void {
    const u = this.pPeek.u; u.tC.value = from.texture; u.tDepth.value = from.depthTexture; (u.uInv.value as Matrix4).multiplyMatrices(cam.projectionMatrix, this.rot.extractRotation(cam.matrixWorldInverse)).invert(); (u.uCam.value as Vector3).setFromMatrixPosition(cam.matrixWorld); (u.uRes.value as Vector2).set(from.width, from.height);
    u.uBase.value = groundY; u.uFogH.value = env.fogHeight; u.tL.value = this.eye[this.frame & 1].texture; u.uNight.value = env.night; balance(env, u.uGain.value as Vector3); this.pPeek.draw(r, to);
  }
  finish(r: WebGLRenderer, cam: PerspectiveCamera, env: LightEnv, dt: number, groundY: number, rainGroup: { visible: boolean; scene: Scene; cam: Camera } | null, vehicles: readonly VehicleLight[], lap: (name: string) => void): void {
    const s = this.set, t = this.reset; lap('ao'); for (const p of [this.pAO, this.pTaa]) p.u.uFrame.value = this.frame % 64;
    this.shared.uNear.value = cam.near; this.shared.uFar.value = cam.far;
    if (s.ao) { const u = this.pAO.u, e = this.lastP.elements /* without the jitter */; u.uProj.value = e[5] * .5; (u.uRay.value as Vector4).set(2 / e[0], 2 / e[5], (e[8] - 1) / e[0], (e[9] - 1) / e[5]); (u.uZ.value as Vector2).set(e[10], e[14]); this.pAO.draw(r, this.ao); }
    lap('air'); this.pAir.u.uAoOn.value = s.ao ? 1 : 0; this.pAir.u.uFogH.value = env.fogHeight; this.pAir.u.uBase.value = groundY; this.pAir.draw(r, this.air);
    lap('halos'); this.halos.draw(r, this.air, cam, vehicles, !this.lens);
    let out = this.air; lap('taa');
    if (s.taa) { const a = this.hist[this.frame & 1], b = this.hist[1 - (this.frame & 1)]; this.pTaa.u.tH.value = b.texture; this.pTaa.u.uReset.value = t ? 1 : 0; (this.pTaa.u.uOut.value as Vector2).set(this.W, this.H); this.pTaa.draw(r, a); out = a; }
    lap('rain'); const wet = !!rainGroup?.visible; if (rainGroup && wet) { const ac = r.autoClear; r.setRenderTarget(this.rain); r.setClearColor(0, 0); r.clear(true, false, false); r.autoClear = false; r.render(rainGroup.scene, rainGroup.cam); r.autoClear = ac; }
    lap('bloom'); this.pQuarter.u.tC.value = out.texture; (this.pQuarter.u.uPx.value as Vector2).set(1 / out.width, 1 / out.height); this.pQuarter.draw(r, this.quarter); this.pBloom.draw(r, this.bloom);
    const e0 = this.eye[this.frame & 1], e1 = this.eye[1 - (this.frame & 1)]; this.pEye.u.tL.value = e1.texture; this.pEye.u.uNight.value = env.night; this.pEye.u.uK.value = t ? 1 : 1 - Math.exp(-dt * 1.6); this.pEye.draw(r, e0);
    lap('film'); const f = this.pFilm.u, n = env.night; f.tC.value = out.texture; f.tL.value = e0.texture; (f.uPx.value as Vector2).set(1 / this.W, 1 / this.H); f.uFrame.value = this.frame % 1024; f.uNight.value = n; f.uBloom.value = .045 + .045 * n; f.uRainOn.value = wet ? 1 : 0; f.uSharp.value = s.taa ? .28 + .22 * n : .15;
    (f.uLens.value as Vector4).set(this.lens?.sharp ?? 0, this.lens?.blur ?? 0, cam.near, cam.far); balance(env, f.uWB.value as Vector3); (f.uShadowTint.value as Vector3).set(1 - .06 * n, 1 - .005 * n, 1 + .09 * n); (f.uLightTint.value as Vector3).set(1.004, 1, .995); this.pFilm.draw(r, null); this.reset = false;
  }
  dispose(): void { for (const t of [this.hdr, this.air, this.ao, this.rain, this.quarter, this.bloom, ...this.hist, ...this.eye]) t.dispose(); for (const p of [this.pAO, this.pAir, this.pPeek, this.pTaa, this.pQuarter, this.pBloom, this.pEye, this.pFilm]) p.dispose(); this.halos.dispose(); }
}

/** Light scattered by fog and rain round each lamp: the exact integral along the ray, stopped by whatever stands in front. */
export class Halos {
  readonly scene = new Scene(); private g = new InstancedBufferGeometry(); private a: InstancedBufferAttribute; private c: InstancedBufferAttribute; private mat: ShaderMaterial; private lamps: LampRec[] = []; private n = 0;
  constructor(tDepth: { value: unknown }, uRes: { value: Vector2 }) {
    this.g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new InstancedBufferAttribute(new Float32Array(320 * 4), 4); this.c = new InstancedBufferAttribute(new Float32Array(320 * 4), 4); this.g.setAttribute('iA', this.a); this.g.setAttribute('iC', this.c);
    this.mat = new ShaderMaterial({ blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, transparent: true, depthTest: false, depthWrite: false, uniforms: { tDepth: tDepth as { value: null }, uRes, uCam: U.uCam as never, uFog: U.uFog, uLampK: U.uLampK, uNF: { value: new Vector2(.1, 1000) } },
      vertexShader: 'attribute vec4 iA, iC; varying vec3 vP, vL, vC; varying float vR; void main(){ vec4 v=viewMatrix*vec4(iA.xyz,1.); float R=iA.w; vec4 q=v; q.xy+=position.xy*R*1.02; q.z+=min(R*.6,max(-v.z-.3,0.)*.9); vP=q.xyz; vL=v.xyz; vC=iC.rgb; vR=R; gl_Position=projectionMatrix*q; if(-v.z<-R) gl_Position=vec4(2.,2.,2.,1.); }',
      fragmentShader: `uniform highp sampler2D tDepth; uniform vec2 uRes, uNF; uniform float uFog, uLampK; varying vec3 vP, vL, vC; varying float vR; void main(){ float z=texture2D(tDepth,gl_FragCoord.xy/uRes).r; float ez=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); vec3 d=normalize(vP); float tm=ez/-d.z; float b=dot(vL,d); float h2=max(dot(vL,vL)-b*b,.02); float h=sqrt(h2); if(h>vR) discard; float half_=sqrt(max(vR*vR-h2,0.)); float t0=max(b-half_,0.), t1=min(b+half_,tm); if(t1<=t0) discard; float s=(atan((t1-b)/h)-atan((t0-b)/h))/h; float e=1.-h/vR; s*=e*e; gl_FragColor=vec4(vC*s*(uFog/(1.+uFog*42.))*exp(-uFog*length(vL)*.8),0.); }` });
    this.mat.toneMapped = false; const m = new Mesh(this.g, this.mat); m.frustumCulled = false; this.scene.add(m);
  }
  setLamps(l: LampRec[]): void { this.lamps = l; }
  draw(r: WebGLRenderer, to: WebGLRenderTarget, cam: PerspectiveCamera, vehicles: readonly VehicleLight[], /** A long lens on our own cab looks right into its beams, and the glow in the rain would turn black paint to milk. */ own = true): void {
    if (U.uFog.value < 2e-4) return; const c = U.uCam.value, k = U.uLampK.value; const near = k > 1e-5 ? this.lamps.filter((l) => (l.x - c.x) ** 2 + (l.z - c.z) ** 2 < 240 * 240).sort((p, q) => (p.x - c.x) ** 2 + (p.z - c.z) ** 2 - (q.x - c.x) ** 2 - (q.z - c.z) ** 2).slice(0, 256) : []; this.n = 0;
    const put = (x: number, y: number, z: number, R: number, a: number, b: number, d: number): void => { if (this.n < 320) { this.a.setXYZW(this.n, x, y, z, R); this.c.setXYZW(this.n, a, b, d, 0); this.n++; } };
    for (const l of near) { const t = Math.min(1, Math.max(0, (Math.hypot(l.x - c.x, l.y - c.y, l.z - c.z) - 2) / 10)), b = k * .72 * (.10 + .90 * t * t * (3 - 2 * t)); put(l.x, l.y - .15, l.z, 13, l.r * b, l.g * b, l.b * b); } // the chase camera flies as high as the lamps: from inside a glow everything would be brown
    for (const v of vehicles) if (v.head && (own || !v.main) && Math.hypot(v.x - c.x, v.z - c.z) < 120) { const s = Math.sin(v.heading), q = -Math.cos(v.heading), x = v.x + s * 2.6, z = v.z + q * 2.6, t = ((c.x - x) * s + (c.z - z) * q) / Math.max(.5, Math.hypot(c.x - x, c.z - z)), b = k * (.3 + .7 * Math.min(1, Math.max(0, t * .8 + .5))); const w = Math.hypot(v.x - c.x, v.z - c.z) < 40 ? lampsApart(v) : 0, on = w ? (v.length ?? 4.4) / 2 + .1 : 2.6, e = w ? b * .5 : b; for (const o of w ? [-w, w] : [0]) put(v.x + s * on - q * o, v.y + .75, v.z + q * on + s * o, 7, 25 * e, 19.5 * e, 14.5 * e); /* drops throw a beam on, and little of it back to the driver. Close by each lamp has a glow of its own: one in the middle hangs in front of the grille */ }
    if (!this.n) return; this.g.instanceCount = this.n; this.a.needsUpdate = this.c.needsUpdate = true; (this.mat.uniforms.uNF.value as Vector2).set(cam.near, cam.far); const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(to); r.render(this.scene, cam); r.autoClear = ac;
  }
  dispose(): void { this.g.dispose(); this.mat.dispose(); }
}
export type { RawShaderMaterial };
