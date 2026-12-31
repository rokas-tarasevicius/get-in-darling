import { BufferAttribute, BufferGeometry, Color, DataTexture, DataUtils, HalfFloatType, LessEqualDepth, LinearFilter, LinearMipmapLinearFilter, Matrix3, Mesh, NoBlending, RepeatWrapping, RGBAFormat, ShaderMaterial, Vector2, Vector3, Vector4, type PerspectiveCamera } from 'three';
import type { WeatherState } from '../../contracts/sim';
import { hash } from '../city/kit/rng';
import { skyState, SOFT } from './atmosphere';
import type { LightEnv } from './env';

const N = 256;
/** Heaped cloud and wisps of the same noise, for asking on this side what is drawn on the other: is there a cloud before the sun? */
let heaps: { r: Float32Array; a: Float32Array } | null = null;
/**
 * One small tiling texture for every cloud: r = heaped cloud, evened out so that a cover of 0.3 really covers 0.3; g = soft sheet;
 * b = cauliflower detail; a = wisps, for bending the others. Half floats with our own mipmaps, so it works where they cannot be rendered.
 */
function cloudNoise(): DataTexture {
  const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10), size = N * N, ch = [0, 1, 2, 3].map(() => new Float32Array(size));
  const perlin = (out: Float32Array, cells: number, amp: number, seed: number): void => {
    const gx = new Float32Array(cells * cells), gy = new Float32Array(cells * cells); for (let i = 0; i < cells * cells; i++) { const a = hash(i, seed, 7) * 2 * Math.PI; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
    for (let y = 0; y < N; y++) { const v = y * cells / N, y0 = Math.floor(v), fy = v - y0, y1 = (y0 + 1) % cells, wy = fade(fy);
      for (let x = 0; x < N; x++) { const u = x * cells / N, x0 = Math.floor(u), fx = u - x0, x1 = (x0 + 1) % cells, wx = fade(fx), a = y0 * cells + x0, b = y0 * cells + x1, c = y1 * cells + x0, d = y1 * cells + x1;
        const p = gx[a] * fx + gy[a] * fy, q = gx[b] * (fx - 1) + gy[b] * fy, r = gx[c] * fx + gy[c] * (fy - 1), s = gx[d] * (fx - 1) + gy[d] * (fy - 1), m = p + (q - p) * wx; out[y * N + x] += amp * (m + (r + (s - r) * wx - m) * wy); } }
  };
  const puffs = (out: Float32Array, cells: number, amp: number, seed: number): void => {
    const px = new Float32Array(cells * cells), py = new Float32Array(cells * cells); for (let i = 0; i < cells * cells; i++) { px[i] = hash(i, seed, 1); py[i] = hash(i, seed, 2); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * cells / N, v = y * cells / N, x0 = Math.floor(u), y0 = Math.floor(v); let m = 9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = ((y0 + j + cells) % cells) * cells + (x0 + i + cells) % cells, dx = x0 + i + px[k] - u, dy = y0 + j + py[k] - v; m = Math.min(m, dx * dx + dy * dy); }
      out[y * N + x] += amp * (1 - Math.min(1, Math.sqrt(m))); }
  };
  for (const [c, a] of [[3, 1], [6, .6], [12, .34], [24, .19], [48, .11]] as const) perlin(ch[0], c, a, 11);
  for (const [c, a] of [[7, .55], [15, .26], [31, .13]] as const) puffs(ch[0], c, a, 23);
  for (const [c, a] of [[4, 1], [8, .46], [16, .22], [32, .1]] as const) perlin(ch[1], c, a, 37);
  for (const [c, a] of [[10, .5], [21, .3], [43, .2]] as const) puffs(ch[2], c, a, 41);
  for (const [c, a] of [[4, 1], [8, .55], [16, .3], [32, .17], [64, .09]] as const) perlin(ch[3], c, a, 53);
  const order = new Uint32Array(size); for (let i = 0; i < size; i++) order[i] = i;
  const r = ch[0], sorted = order.sort((a, b) => r[a] - r[b]), even = new Float32Array(size); for (let i = 0; i < size; i++) even[sorted[i]] = i / size; ch[0] = even;
  for (const c of [ch[1], ch[2], ch[3]]) { let m = 0, v = 0; for (const x of c) m += x; m /= size; for (const x of c) v += (x - m) ** 2; const k = .22 / Math.sqrt(v / size); for (let i = 0; i < size; i++) c[i] = Math.min(1, Math.max(0, .5 + (c[i] - m) * k)); }
  heaps = { r: ch[0], a: ch[3] };
  const mips: { data: Uint16Array; width: number; height: number }[] = []; let level = ch, w = N;
  for (;;) {
    const d = new Uint16Array(w * w * 4); for (let i = 0; i < w * w; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = DataUtils.toHalfFloat(level[k][i]); mips.push({ data: d, width: w, height: w });
    if (w === 1) break; const h = w / 2, from = level, fw = w; level = from.map((c) => { const o = new Float32Array(h * h); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const a = y * 2 * fw + x * 2; o[y * h + x] = (c[a] + c[a + 1] + c[a + fw] + c[a + fw + 1]) / 4; } return o; }); w = h;
  }
  const t = new DataTexture(mips[0].data, N, N, RGBAFormat, HalfFloatType); t.mipmaps = mips as never; t.generateMipmaps = false; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
}

const col = (): { value: Color } => ({ value: new Color(0, 0, 0) }), dir = (): { value: Vector3 } => ({ value: new Vector3(0, 1, 0) }), v4 = (): { value: Vector4 } => ({ value: new Vector4() });
/** One set of values for the dome and for everything that reflects it. Colours are radiance times `env.exposure`. */
export const skyUniforms = {
  uSkyZen: col(), uSkyAnti: col(), uSkySide: col(), uSkyGlow: col(), uSkyCloudHi: col(), uSkyCloudLo: col(), uSkyLit: col(), uSkyShade: col(), uSkyCity: col(), uSkyMist: col(), uSkyHigh: col(), uSkyHaze: col(), uSkyDisc: col(), uSkyMoonCol: col(), uSkyFlash: col(),
  uSkySun: dir(), uSkyMoon: dir(), uSkyFlashDir: dir(), uSkySunXZ: { value: new Vector2(0, 1) },
  /** Reach of the horizon colours, cover, vertical optical depth of the fog, stars. */ uSkyA: v4(), /** Closed sheet, ragged and dark, streaks, brightness of the moon's face. */ uSkyB: v4(),
  /** How far the visible sky is held back, cover of the closed sheet, how much of its light comes from the city below, how far thick fog is held back. */ uSkyC: v4(),
  /** How far the low and the high cloud have drifted, metres. */ uSkyDrift: v4(), uSkyTurn: { value: new Matrix3() }, tSkyNoise: { value: null as DataTexture | null },
};

export const SKY_UNIFORMS = /* glsl */`
uniform vec3 uSkyZen, uSkyAnti, uSkySide, uSkyGlow, uSkyCloudHi, uSkyCloudLo, uSkyLit, uSkyShade, uSkyCity, uSkyMist, uSkyHigh, uSkyHaze, uSkyDisc, uSkyMoonCol, uSkyFlash, uSkySun, uSkyMoon, uSkyFlashDir;
uniform vec2 uSkySunXZ; uniform vec4 uSkyA, uSkyB, uSkyC, uSkyDrift; uniform mat3 uSkyTurn; uniform sampler2D tSkyNoise;
`;

/** The cheap half of `SKY_FN`: `skyApprox`, `skyHaze`. No texture and no derivatives, so it also works in a vertex shader. */
export const SKY_CHEAP_FN = /* glsl */`
float skyM(float c){ float m=1./(1.+45.*(1.-c)); return m*sqrt(m); }
vec3 skyClear(vec3 d,float y){
  float g1=1.-exp(-uSkyA.x/1.012), t=clamp((1.-exp(-uSkyA.x/(y+.012))-g1)/(1.-g1),0.,1.), q=.5+.5*dot(d.xz,uSkySunXZ)/max(length(d.xz),1e-4);
  return mix(uSkyZen,mix(uSkyAnti,uSkySide,q*q),t*(1.-vec3(.30,.08,.10)*(1.-t)))+uSkyGlow*skyM(dot(d,uSkySun));
}
/** A bright sky is held back a little, as a phone camera does. */
vec3 skySoft(vec3 c){ return c/(1.+SOFT_K*dot(c,vec3(.2126,.7152,.0722))); }
/** Cheap sky for reflections: colours, the bright side, cloud as an average. No texture. */
vec3 skyMean(vec3 d,float y){
  float k=1.-pow(1.-uSkyA.y*(.72+.28*uSkyB.x),1.+.3/(y+.2)), m=1./(1.+45.*(1.-dot(d,uSkySun))); return skySoft(mix(skyClear(d,y),mix(uSkyCloudLo,uSkyCloudHi,y)*(1.+.25*m),k));
}
/** Colour of far haze in the direction d. env.haze is its mean all round; this one is golden under a low sun. Use it for fog on buildings. */
vec3 skyHaze(vec3 d){ return skyMean(normalize(vec3(d.x,.06*max(length(d.xz),1e-3),d.z)),.06)+uSkyMist; }
vec3 skyApprox(vec3 d){
  float y=max(d.y,0.); return mix(skyHaze(d),skyMean(d,y)+uSkyFlash*(.35+.65*max(dot(d,uSkyFlashDir),0.)),exp(-uSkyA.z/(y+.004)));
}
`.replaceAll('SOFT_K', SOFT.toFixed(3));

export const SKY_FN = `${SKY_CHEAP_FN}${/* glsl */`
#ifndef SKY_STEPS
#define SKY_STEPS 28
#endif
#ifndef SKY_JIT
#define SKY_JIT 0.
#endif
float skyHash(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
/** Metres along the ground to a layer at height H. The shell curves down faster than the real one so that the far cloud closes up. */
float skyFar(float y,float H){ const float R=3.2e5; return sqrt(R*R*y*y+2.*R*H)-R*y; }
/** Heaped cloud, 0 to 1, evenly spread: more than 1-cover is cloud. */
float skyHeap(vec2 p,float lod){ return textureLod(tSkyNoise,p/5400.,lod).r*.7+textureLod(tSkyNoise,p.yx*vec2(1.,-1.)/21000.+.31,lod-2.).a*.3; }
/** Height of a heap over a point, as a share of the layer: domes with steep sides. Below nothing where there is none, the further from one the lower. */
float skyTop(float n){ return n>0.?1.-exp(-10.*n):10.*n; }
vec3 skyFull(vec3 d){
  float y=max(d.y,0.), cs=dot(d,uSkySun), px=max(length(fwidth(d)),2e-4), hl=max(length(d.xz),1e-4); vec2 az=d.xz/hl;
  vec3 L=skyClear(d,y);
  // Stars: only the brightest get through the glow of the city.
  if(uSkyA.w>.001&&y>.05){
    vec3 e=uSkyTurn*d*46., c=floor(e); float h=skyHash(c);
    if(h>.978){ vec3 s=normalize(c+.5+.5*(vec3(skyHash(c+7.),skyHash(c+13.),skyHash(c+29.))-.5)); float r=length(cross(normalize(e),s))/max(px*.52,5e-4), b=fract(h*977.); L+=uSkyA.w*mix(vec3(1.,.82,.66),vec3(.8,.9,1.15),fract(h*3571.))*(.012+.85*pow(b,9.))*exp(-r*r)*smoothstep(.05,.5,y); }
  }
  // Moon: a lit ball with its seas, always the same face.
  float cm=dot(d,uSkyMoon); L+=uSkyMoonCol*(3.2/(1.+16000.*(1.-cm))+.5/(1.+260.*(1.-cm)))*smoothstep(-.01,.03,d.y);
  if(cm>.9998){
    const float r=.0052; vec3 u=normalize(cross(vec3(0.,1.,0.),uSkyMoon)), v=cross(uSkyMoon,u); vec2 q=vec2(dot(d,u),dot(d,v))/r; float rr=dot(q,q), edge=smoothstep(1.+px/r*.7,1.-px/r*.7,sqrt(rr));
    vec3 n=u*q.x+v*q.y-uSkyMoon*sqrt(max(0.,1.-rr)); float lit=smoothstep(-.02,.22,dot(n,uSkySun)), sea=smoothstep(.44,.66,textureLod(tSkyNoise,q*.13+vec2(.23,.61),0.).g), pit=textureLod(tSkyNoise,q*.34+.4,0.).b;
    vec3 face=vec3(1.,.97,.9)*mix(1.,.5,sea)*(.72+.5*pit)*(.82+.18*sqrt(max(0.,1.-rr))); L=mix(L,max(L,L*.4+uSkyB.w*face*(lit+.004)),edge*smoothstep(-.004,.006,d.y));
  }
  // Sun, with a darker rim. Kept apart: it must stay far brighter than white, for the bloom.
  // The glare round it, as in any lens and any air.
  if(cs>.8) L+=uSkyGlow*(15./(1.+1500.*(1.-cs))+1.8/(1.+150.*(1.-cs)))*smoothstep(.8,.94,cs);
  vec3 disc=vec3(0.);
  float sr=length(cross(d,uSkySun))/.00465; if(cs>0.&&sr<1.6){ float top=max(uSkyDisc.r,max(uSkyDisc.g,uSkyDisc.b)); disc=uSkyDisc/max(top,1e-5)*min(top*2.2e4,60.)*smoothstep(1.+px/.00465*.7,1.-px/.00465*.7,sr)*(.45+.55*sqrt(max(0.,1.-min(1.,sr*sr)))); }

  float seen=exp(-uSkyA.z/(y+.004)), near=1./(1.+45.*(1.-cs)), moonNear=1./(1.+260.*(1.-cm)); vec3 flash=uSkyFlash*(.25+1.1*pow(max(dot(d,uSkyFlashDir),0.),3.));
  if(seen>.02){
    // High ice cloud, drawn out along the wind.
    float hi=uSkyB.z*(1.-uSkyB.x); const vec2 wd=vec2(.928,.371); /* always the same: taken from how far they had drifted, the streaks swung round within the first minute */
    if(hi>.003){
      float t=skyFar(y,7000.); vec2 p=az*t+uSkyDrift.zw; float lod=log2(max(px*t/sqrt(y+.02)*N_TEX/30000.,1e-3)); vec2 b=(textureLod(tSkyNoise,p/61000.,lod-1.).ga-.5); p+=b*2600.; p=vec2(dot(p,wd)/46000.,dot(p,vec2(-wd.y,wd.x))/12500.);
      float s=textureLod(tSkyNoise,p,lod+1.).a*.62+textureLod(tSkyNoise,p*vec2(2.1,3.3)+.2,lod+2.).a*.38, a=smoothstep(.46,1.05,s+b.x*.5)*hi*smoothstep(0.,.1,y); L=mix(L,uSkyHigh*(1.+2.2*near)+uSkyCity*.25+uSkyMoonCol*24.*moonNear,a);
    }
    float cover=uSkyA.y, solid=uSkyB.x, heavy=uSkyB.y, t=skyFar(y,950.), lod=log2(max(px*t/sqrt(y+.01)*N_TEX/5400.,1e-3)); vec2 p=az*t+uSkyDrift.xy;
    vec4 C=vec4(0.);
    if(cover>.01&&solid<.995){
      // Broken cloud: heaps with flat grey bases and cauliflower tops. The ray climbs from the base to the top of the layer: in long strides through clear air, in short ones inside a cloud.
      // The field says how high the cloud stands over a point (skyTop); finer and finer curls push its surface out and in, and what is left at the rim is thin.
      float cut=1.-cover*.93, deep=mix(460.,640.,cover), rise=max(y,.05)/hl, far=min(deep/rise,4600.), sunUp=clamp(uSkySun.y,.0,1.), low=1.-smoothstep(0.,.22,sunUp), T=1., ds=clamp(far/36.,30.,90.), w=textureLod(tSkyNoise,p.yx*vec2(1.,-1.)/21000.+.31,lod-2.).a*.3-cut; vec3 sum=vec3(0.);
      vec2 toSun=uSkySunXZ*sqrt(1.-sunUp*sunUp); float up=sunUp/deep, s=ds*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uSkyDrift.x*.37+SKY_JIT), blaze=near*(1.+.8*low);
      for(int i=0;i<SKY_STEPS;i++){
        if(s>far) break; vec2 q=p+az*s; float h=s*rise/deep, n=textureLod(tSkyNoise,q/5400.,lod).r*.7+w, d=skyTop(n)-h; if(d<-.24){ s+=ds*floor(clamp(-n*640./ds,1.,7.)) /* whole steps only: a stride that ends right at the cloud would draw its rim in stripes */; continue; }
        float big=textureLod(tSkyNoise,q/1650.+h*.30,max(lod+1.7,1.6)).b-.5, fine=textureLod(tSkyNoise,q/560.-h*.75,max(lod+3.3,2.2)).b-.5, curl=big*.62+fine*.38; d+=curl*(.62+.25*h);
        float rho=smoothstep(0.,.42,d)*smoothstep(-.03,.06,h+fine*.05); if(rho>.004){
          // What stands between here and the sun, near and further on. Light that has been turned aside many times still gets through a thick cloud.
          vec2 q1=q+toSun*90., q2=q+toSun*300.; float d1=skyTop(textureLod(tSkyNoise,q1/5400.,lod).r*.7+w)-h-90.*up+curl*.45, d2=skyTop(textureLod(tSkyNoise,q2/5400.,lod+.6).r*.7+w)-h-300.*up;
          float od=rho*.22+clamp(d1*2.2,0.,1.)*.62+clamp(d2*1.8,0.,1.)*.95, sun=.72*exp(-od)+.28*exp(-od*.25), fold=clamp(.86+curl*1.7,.42,1.3);
          vec3 c=uSkyShade*(.66+.8*h)*mix(1.,fold,.7)+max(uSkyLit-uSkyShade,vec3(0.))*sun*fold*(1.+2.2*blaze*(1.-.75*rho))+uSkyCity*(1.14-.6*h)*(.86+curl*.35)+uSkyMoonCol*(1.2+26.*moonNear*exp(-od));
          float go=ds*(2.4-1.4*T), a=1.-exp(-rho*go/hl*.017); sum+=T*a*c; T*=1.-a; s+=go; /* what lies behind the first of it counts for less */ if(T<.06) break;
        } else s+=ds;
      }
      C=vec4(sum,1.-T); if(T<.06) C/=C.a; // stopped early: what is left is cloud as well
      // Far off the heaps run together.
      C=mix(C,vec4(mix(uSkyCloudLo,uSkyCloudHi,y),1.)*(1.-pow(1.-cover,2.2)),smoothstep(.10,.02,y));
    }
    if(solid>.005){
      // One sheet of heaps grown together, as over London on most days: dark bellies where it is thick, bright seams where it is thin, and here and there a gap.
      vec2 b=textureLod(tSkyNoise,p/15000.,lod-.8).ga-.5, q=p+b*520.; float cut=1.-uSkyC.y;
      float lumps=(textureLod(tSkyNoise,q/3100.+.17,lod+.8).b-.5)*.62+(textureLod(tSkyNoise,q/1150.,lod+2.2).b-.5)*.26+(textureLod(tSkyNoise,q/470.,lod+3.5).a-.5)*.10;
      float t0=skyHeap(q,lod)-cut+lumps*.55, t1=skyHeap(q+uSkySunXZ*330.,lod)-cut+(textureLod(tSkyNoise,(q+uSkySunXZ*330.)/3100.+.17,lod+.8).b-.5)*.34;
      float deep=smoothstep(.02,.95,t0+lumps*.35), low=1.-smoothstep(0.,.24,max(uSkySun.y,0.)), rim=clamp((t0-t1)*1.5,-.35,.5);
      float day=mix(1.5,.60,sqrt(deep))*(1.+rim*(.55-.25*heavy)), dark=.80+.38*deep; day=mix(day,1.+(day-1.)*.62,heavy);
      vec3 base=mix(uSkyCloudLo,uSkyCloudHi,y), c=base*mix(day,dark,uSkyC.z)*(1.+.6*near*(1.-heavy)*(1.4-deep));
      c*=mix(vec3(1.),mix(vec3(1.045,1.01,.955),vec3(.945,.985,1.06),deep),.8*(1.-uSkyC.z));
      // A sun near the horizon gets in under the edge and colours the seams and the sides that face it.
      c+=uSkyLit*low*(1.-heavy)*(1.-uSkyC.z)*clamp(.05+rim*.5+.30*(1.-deep),0.,1.)*(.12+1.1*near+.35*max(cs,0.)*max(cs,0.))*(1.-.75*solid*solid);
      c+=uSkyMoonCol*(6.*moonNear*(1.35-deep));
      if(heavy>.03){ float tl=skyFar(y,360.); vec2 r=az*tl+uSkyDrift.xy*1.7; float ll=log2(max(px*tl/sqrt(y+.01)*N_TEX/2600.,1e-3)), s=textureLod(tSkyNoise,(r+b*700.)/2600.,ll).a*.64+textureLod(tSkyNoise,r/700.,ll+1.9).a*.36, a=smoothstep(.52,.74,s)*heavy*.6*smoothstep(.02,.16,y); c=mix(c,c*.58+uSkyCity*.62,a); }
      c+=flash*(.4+1.2*(1.-deep)); float a=mix(smoothstep(-.03,.13,t0),1.,max(smoothstep(.10,.02,y),smoothstep(1.,1.12,uSkyC.y))); C=mix(C,vec4(c*a,a),solid);
    } else C.rgb+=flash*C.a;
    L=L*(1.-C.a)+C.rgb; disc*=(1.-C.a)*(1.-C.a);
  }
  return mix(skyHaze(d)*uSkyC.w+flash*.3,skySoft(L)*mix(1.,uSkyC.x,smoothstep(.0,.16,y))+disc,seen);
}
`.replaceAll('N_TEX', `${N}.`)}`;

/** What is brighter than `top` is held back by so much, and gives up some of its colour on the way, as on film. */
export function hold(c: Color, top: number, by: number, pale: number): void {
  const l = .2126 * c.r + .7152 * c.g + .0722 * c.b; if (l <= top) return; const k = (top / l) ** by, q = pale * (1 - top / l); c.setRGB((c.r + (l - c.r) * q) * k, (c.g + (l - c.g) * q) * k, (c.b + (l - c.b) * q) * k);
}
/** Cover of the closed sheet: it has gaps until the weather is grey right through. */
const sheet = (cover: number): number => Math.min(1.3, .5 + .5 * cover + Math.max(0, cover - .86) * 3);
/** Full-screen triangle at the far plane. Works with whatever camera draws it. */
export class SkyDome {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private last = -1; private readonly drift = [3100, 900, 500, 200]; private bolt = 0; private strikes = 0;
  /** `steps` is the length of the march through broken cloud: 28 is good, 20 will do on a phone. `jit` is another number from 0 to 1 in every picture. */
  constructor(steps = 28, jit: { value: number } = { value: 0 }) {
    skyUniforms.tSkyNoise.value ??= cloudNoise();
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 1, 3, -1, 1, -1, 3, 1]), 3));
    const m = new ShaderMaterial({
      name: 'sky', uniforms: { ...skyUniforms, uJit: jit }, defines: { SKY_STEPS: steps, /* the steps through a cloud begin elsewhere in every picture, and the temporal pass smooths them out */ SKY_JIT: 'uJit' }, depthWrite: false, depthTest: true, depthFunc: LessEqualDepth, blending: NoBlending, toneMapped: false, fog: false,
      vertexShader: 'varying vec3 vD; void main(){ vec4 p=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=transpose(mat3(viewMatrix))*(p.xyz/p.w); gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: `varying vec3 vD; uniform float uJit;${SKY_UNIFORMS}${SKY_FN}
        void main(){ vec3 c=max(skyFull(normalize(vD)),0.);
          // Dither by about one step of an 8-bit screen, whatever the brightness.
          float r=skyHash(vec3(gl_FragCoord.xy,1.)), s=skyHash(vec3(gl_FragCoord.yx,5.)); c+=(r+s-1.)*(.0075*pow(c+1e-4,vec3(.58)));
          gl_FragColor=vec4(max(c,0.),0.); }`,
    });
    this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10; this.mesh.name = 'sky';
  }
  /**
   * `gain`: how much more than `env.exposure` the street is lit by. The sky has to keep step, or white walls outshine the cloud that lights them.
   * Cloud is still four times as bright as the street and would be plain white in the picture, so what one sees of it is held back, as a phone does. `plain` leaves that out: a wet road mirrors the real thing.
   */
  update(env: LightEnv, w: WeatherState, time: number, _camera: PerspectiveCamera, gain = 1, plain = false): void {
    const s = skyState(env), u = skyUniforms, e = env.exposure * gain, dt = this.last < 0 ? 0 : Math.min(1, Math.max(0, time - this.last)); this.last = time; this.step += dt;
    const lum = (c: Color): number => .2126 * c.r + .7152 * c.g + .0722 * c.b, put = (o: { value: Color }, c: Color): void => { o.value.copy(c).multiplyScalar(e); };
    put(u.uSkyZen, s.zen); put(u.uSkyAnti, s.anti); put(u.uSkySide, s.side); put(u.uSkyGlow, s.glow); put(u.uSkyCloudHi, s.cloudHi); put(u.uSkyCloudLo, s.cloudLo); put(u.uSkyLit, s.lit); put(u.uSkyShade, s.shade); put(u.uSkyCity, s.city); put(u.uSkyMist, s.mist); put(u.uSkyHigh, s.high); put(u.uSkyHaze, env.haze); put(u.uSkyDisc, s.disc); put(u.uSkyMoonCol, s.moonCol);
    const all = s.cover * (.35 + .65 * s.solid), mean = ((lum(s.cloudHi) * .6 + lum(s.cloudLo) * .4) * all + (lum(s.zen) * .35 + lum(s.side) * .35 + lum(s.anti) * .3) * (1 - all)) * e, seen = mean / (1 + SOFT * mean);
    // A cloud in low sun is ten times as bright as the street, and plain yellow without a fold in it if it is let.
    for (const [c, top] of [[u.uSkyLit.value, 4.6], [u.uSkyHigh.value, 2.6]] as const) hold(c, top, .8, 1);
    // The film is balanced for the shade while the sun is low (`balance` in core/post.ts), which takes the blue out of the sky as well. The eye knows better.
    const t = Math.min(1, Math.max(0, (.46 - s.sun.y) / .3)) * Math.min(1, Math.max(0, (s.sun.y + .03) / .08)) * (1 - s.cover * .8); u.uSkyLit.value.b *= 1 + .16 * t; for (const c of [u.uSkyZen.value, u.uSkyAnti.value, u.uSkyShade.value]) { const l = lum(c), k = 1 + .30 * t; c.setRGB(Math.max(0, l + (c.r - l) * k), (l + (c.g - l) * k) * (1 + .05 * t), (l + (c.b - l) * k) * (1 + .10 * t)); }
    u.uSkyC.value.set(plain ? 1 : Math.min(1, 1.12 / Math.max(seen, .01)), sheet(s.cover), Math.min(1, lum(s.city) / Math.max(1e-9, lum(s.cloudHi)) * 1.1), plain ? 1 : this.mist);
    u.uSkySun.value.copy(s.sun); u.uSkyMoon.value.copy(s.moon); u.uSkySunXZ.value.set(s.sun.x, s.sun.z).normalize();
    // The moon's face is as bright as sunlit stone. By night that is far off the scale, so it is held where its seas still show.
    u.uSkyA.value.set(s.band, s.cover, s.tau, env.night ** 4 * .8); u.uSkyB.value.set(s.solid, s.heavy, .5 * (1 - w.haze * .6), Math.min(1.9, 390 * e));
    // Cloud drifts with the wind, four times too fast like everything on the game's clock.
    const v = (w.wind * 1.6 + 3) * 4 * dt, wx = -Math.sin(w.windDir), wz = Math.cos(w.windDir), d = this.drift; d[0] -= wx * v; d[1] -= wz * v; d[2] -= wx * v * 1.6; d[3] -= wz * v * 1.6; u.uSkyDrift.value.set(d[0], d[1], d[2], d[3]);
    if (w.lightning > .04 && this.bolt <= .04) { const a = hash(++this.strikes, 3) * 2 * Math.PI; u.uSkyFlashDir.value.set(Math.cos(a), .45, Math.sin(a)).normalize(); } this.bolt = w.lightning;
    const f = w.lightning * (.5 + 1.1 * env.night); u.uSkyFlash.value.setRGB(.8 * f, .9 * f, 1.2 * f);
    // World to equatorial: the stars turn about the pole.
    const lat = 51.51 * Math.PI / 180, sl = Math.sin(lat), cl = Math.cos(lat), st = Math.sin(s.sidereal), ct = Math.cos(s.sidereal);
    u.uSkyTurn.value.set(-st, cl * ct, sl * ct, ct, cl * st, sl * st, 0, sl, -cl);
  }
  private heap(x: number, z: number): number {
    if (!heaps) return .5; const at = (t: Float32Array, u: number, v: number): number => { const a = (u - Math.floor(u)) * N - .5, b = (v - Math.floor(v)) * N - .5, i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, q = (m: number, n: number): number => t[((n + N) % N) * N + (m + N) % N]; return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g; };
    return at(heaps.r, x / 5400, z / 5400) * .7 + at(heaps.a, z / 21000 + .31, -x / 21000 + .31) * .3;
  }
  /** What the cloud drawn just now does to the light: how much of the sun gets past it, 0 to 1, and how bright the sheet overhead is next to its average. */
  readonly over = (sun: Vector3, cover: number, solid: number): { sun: number; sky: number } => {
    const now = this.passing(sun, cover, solid), o = this.light, k = this.asked.dot(sun) < .9995 ? 1 : 1 - Math.exp(-this.step / 2.4); this.asked.copy(sun); this.step = 0; // the edge of a cloud is not sharp, and the sun is not a point
    o.sun += (now.sun - o.sun) * k; o.sky += (now.sky - o.sky) * k; return o;
  };
  private readonly light = { sun: 1, sky: 1 }; private readonly asked = new Vector3(); private step = 0; /** How far thick fog is held back, set by whoever draws the fog in front of the houses. */ mist = 1;
  private passing(sun: Vector3, cover: number, solid: number): { sun: number; sky: number } {
    const d = this.drift, y = Math.max(sun.y, .03), h = Math.max(1e-4, Math.hypot(sun.x, sun.z)), far = Math.min(9000, 950 * h / y), x = sun.x / h * far + d[0], z = sun.z / h * far + d[1], n = this.heap(x, z), ease = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const broken = 1 - ease(0, .10, n - (1 - cover * .93)), closed = 1 - ease(-.05, .11, n - (1 - sheet(cover))); let k = 0; for (const [a, b] of [[0, 0], [700, 0], [-700, 0], [0, 700], [0, -700]]) k += 1.5 - .9 * Math.sqrt(ease(.02, .95, this.heap(a + d[0], b + d[1]) - (1 - sheet(cover)))); 
    return { sun: broken + (closed - broken) * solid, sky: 1 + (k / 5 / .92 - 1) * .55 * solid };
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); skyUniforms.tSkyNoise.value?.dispose(); skyUniforms.tSkyNoise.value = null; }
}
