import { BufferAttribute, BufferGeometry, CustomBlending, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh, RepeatWrapping, RGBAFormat, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, UnsignedByteType, Vector2, ZeroFactor, type IUniform } from 'three';
import { G_LIGHT, G_UTIL } from '../core/glsl';
import { U } from '../core/shared';
import { SKY_FN, SKY_UNIFORMS, skyUniforms } from '../sky/dome';

/** What the river shares between its surface and the wash on it. */
export const RIVER = { /** How far the stream has carried the water, metres east and south. */ uDrift: { value: new Vector2() }, /** 0 calm to 1 rough. */ uChop: { value: 0.4 }, uLevel: { value: 1.8 } };

/** Waves in a square that repeats: slope east and south in red and green, height in blue. Three dozen trains of waves, most of them running with the wind. */
function waves(n = 256): DataTexture {
  const h = new Float32Array(n * n), sx = new Float32Array(n * n), sz = new Float32Array(n * n), sin = new Float32Array(1024); for (let i = 0; i < 1024; i++) sin[i] = Math.sin((i / 1024) * 2 * Math.PI); let r = 7; const rnd = (): number => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 40; k++) {
    const len = 3 + 30 * rnd() ** 1.35, a = 0.5 + (rnd() + rnd() - 1) * 1.25, kx = Math.round(len * Math.cos(a)), kz = Math.round(len * Math.sin(a)); if (!kx && !kz) continue; const K = Math.hypot(kx, kz), amp = 1 / K ** 1.18, ph = rnd() * 1024;
    for (let z = 0, i = 0; z < n; z++) for (let x = 0; x < n; x++, i++) { const t = (((kx * x + kz * z) * 1024) / n + ph) & 1023, s = sin[t], c = sin[(t + 256) & 1023], sharp = 1 + 0.45 * s; h[i] += amp * s; sx[i] += amp * kx * c * sharp; sz[i] += amp * kz * c * sharp; }
  }
  const rms = (a: Float32Array): number => Math.sqrt(a.reduce((p, v) => p + v * v, 0) / a.length), k = 0.26 / Math.max(rms(sx), rms(sz)), q = 0.26 / rms(h), d = new Uint8Array(n * n * 4), b = (v: number): number => Math.max(0, Math.min(255, Math.round(127.5 + v * 127.5))); for (let i = 0; i < n * n; i++) { d[i * 4] = b(sx[i] * k); d[i * 4 + 1] = b(sz[i] * k); d[i * 4 + 2] = b(h[i] * q); d[i * 4 + 3] = 255; }
  const t = new DataTexture(d, n, n, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
let sea: DataTexture | null = null;

const HEAD = /* glsl */ `precision highp sampler3D; precision highp usampler2D; precision highp sampler2DShadow;
varying vec3 vW; uniform sampler2D tMacro, tSea; uniform float uEmitK, uLampsOn; uniform vec2 uDrift; uniform float uChop;
${G_UTIL}
${G_LIGHT}
${SKY_UNIFORMS}
${SKY_FN}
/** Metres of water in a pixel, nearer to its short side than to its long one: waves lie flat before the eye. */ float wide(vec2 P){ float a=length(dFdx(P)), b=length(dFdy(P)); return mix(min(a,b),max(a,b),.3); }
vec3 sea(vec2 u){ return textureGrad(tSea,u,dFdx(u)*.55,dFdy(u)*.55).rgb*2.-1.; }
/** Slope of the surface: swell left by boats, chop with the wind and against the stream, ripples that catch the light. What is finer than a pixel comes back in rest. */
vec2 slopes(vec2 P, float px, out float rest){
  vec2 q=P-uDrift; float gust=textureLod(tMacro,q*.0031+uTime*.0016,0.).g*.6+textureLod(tMacro,q*.0127-uTime*.003+.4,0.).b*.4, k=(.16+.34*uChop)*(.45+1.1*smoothstep(.25,.75,gust));
  vec2 r=mat2(.8,.6,-.6,.8)*q, a=sea(q*.0117+uTime*vec2(-.011,.006)).rg, b=sea(r*.043+uTime*vec2(.022,-.017)).rg, c=sea(q.yx*vec2(1.,-1.)*.171-uTime*vec2(.061,.043)).rg; b=b*mat2(.8,.6,-.6,.8); c=vec2(-c.y,c.x);
  float kb=smoothstep(3.4,.8,px), kc=smoothstep(.8,.18,px); rest=k*(.12+.34*(1.-kb)+.42*(1.-kc)); return k*(a*.42+b*.95*kb+c*.90*kc);
}
struct Water { vec3 c; float amb; };
/** Light on a piece of river: silt a hand below the surface, the sky and the banks in it, the sun, and the street lamps along the wall. s is the slope, foam 0 to 1. */
Water river(vec3 P, vec2 s, float rest, float foam){
  vec3 toCam=uCam-P; float dist=length(toCam); vec3 V=toCam/dist, N=normalize(vec3(-s.x,1.,-s.y)); float near=smoothstep(430.,330.,length(P.xz-uCam.xz)); /* the light maps cover the streets round the cab */
  vec4 vis=mix(vec4(0.,.93,0.,.93),skyVis(P+vec3(0.,.6,0.),vec3(0.,1.,0.)),near); float big=texture(tMacro,(P.xz-uDrift)*.0041+.2).g;
  vec3 I=skyLight(N,vis)+uAmbUp*.03; float nl=max(dot(N,uSunDir),0.), sh=nl>0.?mix(1.,sunShadow(P,vec3(0.,1.,0.)),near):0.; vec3 sun=uSun*nl*sh;
  vec3 silt=mix(vec3(.041,.045,.030),vec3(.060,.063,.043),big)*(1.+.9*clamp(dot(s,normalize(uCam.xz-P.xz+1e-4)),-.4,.6)); /* a wave that leans towards you shows more of the river, one that leans away more of the sky */
  Lit l; l.d=l.s=l.a=vec3(0.); float sig=.05+rest*.85+.05*uRain; if(near>.01) l=streetLamps(P,N,V,sqrt(sig)*.62,6);
  vec3 under=silt*(I+sun+(l.d+l.a*.05)*near);
  float nv=max(dot(N,V),.02), F=min(.9,.02+1.28*pow(1.-nv,5.*exp(-2.69*sig))/(1.+22.7*pow(sig,1.5))); vec3 R=reflect(-V,N); R.y=max(abs(R.y),.035)+rest*.55; /* what leans away shows the sky higher up, where it is blue */
  float h=1.02-vis.a, soft=.06+sig*.5; vec3 bank=uAmbSide*vis.a*.40+uSun*vec3(.014,.016,.016)+(shopGlow(P+R*8.)*.5*near+vec3(1.,.72,.44)*uLampK*.0016)*exp(-R.y*2.5), sky=skyApprox(R), refl=mix(bank,sky,smoothstep(h-soft,h+soft,R.y));
  vec3 H=normalize(uSunDir+V); vec3 spec=l.s*.55*near+uSun*sh*ggx(max(dot(N,H),0.),.05+sig*.45)*.032*smoothstep(-.01,.05,uSunDir.y);
  vec3 c=under*(1.-F)+refl*F+spec, w=vec3(.62,.60,.55)*(I+sun+l.d*near); c=mix(c,w,foam); return Water(c,.35);
}`;
const uniforms = (more: Record<string, IUniform> = {}): Record<string, IUniform> => ({ tSea: { value: (sea ??= waves()) }, ...(U as unknown as Record<string, IUniform>), ...(skyUniforms as unknown as Record<string, IUniform>), ...RIVER, ...more });

export function waterMaterial(): ShaderMaterial {
  const m = new ShaderMaterial({ name: 'river-water', uniforms: uniforms(),
    vertexShader: 'varying vec3 vW; uniform int uPass; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=uPass==1||uPass==2?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${HEAD}
void main(){ vec2 P=vW.xz; float px=wide(P), rest; vec2 s=slopes(P,px,rest);
  if(uRain>.02){ float d=length(uCam-vW); if(d<40.){ vec2 q=P*5.; vec2 c=floor(q), r=h22(c); float t=fract(uTime*(1.1+r.x)+r.y), D=length(fract(q)-.5-(r-.5)*.4); s+=(fract(q)-.5)*sin((D-t*.5)*44.)*smoothstep(.1,0.,abs(D-t*.5))*(1.-t)*uRain*1.6*smoothstep(40.,15.,d); } rest+=.05*uRain; }
  Water w=river(vW,s,rest,.5*uChop*uChop*smoothstep(.62,.95,sea((P-uDrift)*.043+uTime*vec2(.022,-.017)).b)*smoothstep(1.2,.2,px)); gl_FragColor=vec4(w.c,w.amb*.4); }` });
  m.toneMapped = false; return m;
}

/** Wash and wake: strips laid on the water, whiter where it is broken, steeper where a wave runs. `aWash` is across (-1 to 1), metres astern, strength, half width. */
export function washMaterial(): ShaderMaterial {
  const m = new ShaderMaterial({ name: 'river-wash', uniforms: uniforms(), transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
    vertexShader: 'attribute vec4 aWash; attribute vec4 aWay; varying vec3 vW; varying vec4 vWash; varying vec4 vWay; uniform int uPass; void main(){ vW=position; vWash=aWash; vWay=aWay; gl_Position=uPass!=0?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec4 vWash; varying vec4 vWay; ${HEAD}
void main(){
  float x=vWash.x, back=vWash.y, k=vWash.z, half_=vWash.w, beam=vWay.z, v=vWay.w, off=abs(x)*half_; vec2 dir=vWay.xy, side=vec2(-dir.y,dir.x)*sign(x), P=vW.xz; float px=wide(P);
  vec4 n=texture(tMacro,(P-uDrift*.6)*.31), n2=texture(tMacro,(P-uDrift*.6)*.093+.4); float age=back/max(v,1.);
  /* water churned by the screws, a lane that is flat and streaked with foam long after she has gone */
  float lane=smoothstep(beam*.62+back*.018,beam*.30,off), churn=lane*exp(-age*.16)*smoothstep(.30-.1*k,.85,n.g*.6+n2.r*.55+.18*exp(-back*.05)), flat_=lane*exp(-age*.035);
  /* the two arms at nineteen degrees, each a row of short steep waves */
  float arm=beam*.46+back*.345, e=(off-arm)/(1.1+back*.05), crest=exp(-e*e), wave=sin((off*.94+back*.36)*6.283/(.45*v*v*.16+1.4)), lift=crest*wave*exp(-age*.045);
  /* and rows across behind her */
  float across=smoothstep(arm,arm*.4,off)*sin(back*6.283/max(1.6,.64*v*v*.55))*exp(-age*.09)*.5;
  vec2 s=side*lift*.30*k+dir*across*.12*k; float rest; vec2 s0=slopes(P,px,rest); float break_=crest*smoothstep(.55,.95,wave*.6+n.r*.7)*exp(-age*.22)*smoothstep(3.,6.,v), foam=clamp((churn*.85+break_*.9)*k,0.,.92);
  float a=clamp(max(foam,max(flat_*.55,crest*.75*exp(-age*.045))+abs(across)*.5),0.,1.)*smoothstep(1.,.88,abs(x))*min(1.,k*1.6)*smoothstep(-.5,1.5,back); if(a<.01) discard;
  Water w=river(vW,s+s0*(1.-.75*flat_),rest,foam); gl_FragColor=vec4(w.c*a,a); }` });
  m.toneMapped = false; return m;
}

export function waterMesh(position: Float32Array, index: Uint32Array, m: ShaderMaterial): Mesh {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(position, 3)); g.setIndex(new BufferAttribute(index, 1)); const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = -2; o.name = 'river-water'; return o;
}

/**
 * Lamps in the river: for every light a strip of water between it and the eye, as wide as the waves can throw it. Each pixel asks how a wave would have to lean
 * to show the lamp, and how likely that is here and now, so the column breaks up by itself: close by into dashes, far off into a steady streak.
 */
export function streakMaterial(): ShaderMaterial {
  const m = new ShaderMaterial({ name: 'river-streaks', uniforms: uniforms(), transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: `attribute vec4 iA, iC; uniform vec3 uCam; uniform int uPass; uniform float uLampsOn, uLevel; varying vec3 vW; varying vec3 vL, vC; void main(){
      vec2 to=iA.xz-uCam.xz; float D=max(length(to),1.); to/=D; float hc=max(uCam.y-uLevel,.5), hl=max(iA.y-uLevel,.3), f=hc/(hc+hl), t=position.y; float d=mix(D*f*.12,D*1.0,t*t*(1.6-.6*t)); /* most of it lies towards the lamp */
      float w=d*(.024+.30*(hc/max(d,1.)+hl/max(D-d,hl*.8))*.5)+.25; w=min(w,d*.075+2.5); vec2 p=uCam.xz+to*d+vec2(-to.y,to.x)*position.x*w; vW=vec3(p.x,uLevel+.03,p.y); vL=iA.xyz; vC=iC.rgb*iA.w; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); if(uPass!=0||uLampsOn*(iC.w>.5?1.:1.)<.02) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying vec3 vL, vC; ${HEAD}
void main(){ vec2 P=vW.xz; float px=wide(P); vec3 V=uCam-vW; float dist=length(V); V/=dist; vec3 L=vL-vW; float d2=dot(L,L); L/=sqrt(d2); vec3 H=normalize(V+L); vec2 need=-H.xz/max(H.y,.05); if(dot(need,need)>.16) discard;
  /* the same waves as the water's, without its gusts: many columns lie on top of one another */
  vec2 w=P-uDrift, r2=mat2(.8,.6,-.6,.8)*w, a=sea(r2*.043+uTime*vec2(.022,-.017)).rg; float k=(.16+.34*uChop)*.95, kb=smoothstep(3.4,.8,px); a=a*mat2(.8,.6,-.6,.8)*.95*kb; float rest=k*(.12+.34*(1.-kb)); if(px<.8){ vec2 c=sea(w.yx*vec2(1.,-1.)*.171-uTime*vec2(.061,.043)).rg; float kc=smoothstep(.8,.18,px); a+=vec2(-c.y,c.x)*.9*kc; rest+=k*.42*(1.-kc); } else rest+=k*.42;
  vec2 q=need-a*k; float r=.045+rest*.9; r*=r; float g=exp(-dot(q,q)/r)/(3.14*r), F=.02+.98*pow(1.-max(dot(V,H),0.),5.); vec3 c=vC*uWhite*uEmitK*uLampsOn*g*F*3./(max(V.y,.03)*4.*(d2+4.)); if(max(c.r,max(c.g,c.b))<.003) discard; float m=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c/(1.+m*.55),0.); }` });
  m.toneMapped = false; return m;
}
