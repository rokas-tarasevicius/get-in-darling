import { Color, DataTexture, Vector3, Vector4, type MeshStandardMaterial, type Object3D, type Texture, Mesh, NoColorSpace } from 'three';
import type { Look } from './cast';

/**
 * Dyes the clothes of passers-by piece by piece. Every body of the street has a small second picture (`tools/assets/people/zones.py`) that says what is coat (red), what is under it (green) and
 * what is trousers or skirt (blue); in the picture for the head, red is hair. The photograph gives the folds and the wear of the cloth, the look gives the colour, so black cloth can be
 * dyed yellow. A colour below nothing leaves a piece as it was photographed, times that number.
 */
interface Zones { map: Texture; mean: Vector3 }
/** By the photograph they belong to, because materials are copied for everybody and their `userData` with them. */ const zones = new WeakMap<Texture, Zones>(), means = new WeakMap<Texture, Vector3>();
/** Takes the second pictures out of a body that has just been loaded: they came in the place of something else, or the loader would have left them behind. */
export function unpack(root: Object3D): void {
  root.traverse((o) => { if (!(o instanceof Mesh)) return; const m = o.material as MeshStandardMaterial; if (!m.map) return; const v = m.userData.zones as number[] | undefined, mean = v && new Vector3().fromArray(v); if (mean) means.set(m.map, mean); if (!m.aoMap) return; m.aoMap.colorSpace = NoColorSpace; if (mean) zones.set(m.map, { map: m.aoMap, mean }); m.aoMap = null; });
}
export function forget(map: Texture | null): void { const z = map && zones.get(map); if (!z) return; const i = z.map.image as unknown; z.map.dispose(); if (typeof ImageBitmap !== 'undefined' && i instanceof ImageBitmap) i.close(); zones.delete(map); }

/** Numbers for one person: top and pattern, accent and bulk, under it, legs, hair, skin. */ export const TEXELS = 6;
const c = new Color();
const light = new Map<number, Color>();
/** For a head whose hair stays as it is. */ const NONE = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); NONE.needsUpdate = true;
const put = (to: Float32Array | number[], at: number, hex: number, as = 0): void => { if (hex < 0) { to[at] = to[at + 1] = to[at + 2] = -1; } else { let k = light.get(hex); if (!k) light.set(hex, (k = new Color(hex))), k.lerp(c.setScalar(0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b), 0.04).multiplyScalar(0.88); to[at] = k.r; to[at + 1] = k.g; to[at + 2] = k.b; } to[at + 3] = as; };
/** Writes what `look` has on. Whoever has no clothes of this kind, because they have a name, is tinted as a whole. */
export function writeWear(look: Look, to: Float32Array | number[], at: number): void {
  const w = look.wear;
  if (w) { put(to, at, w.top, w.pattern); put(to, at + 4, w.accent, w.bulk); put(to, at + 8, w.inner); put(to, at + 12, w.legs); put(to, at + 16, w.hair); }
  else { c.set(look.clothes ?? 0xffffff); for (let i = 0; i < 5; i++) { const k = at + i * 4; if (i === 4) to[k] = to[k + 1] = to[k + 2] = -1; else { to[k] = -Math.max(c.r, 1e-3); to[k + 1] = -c.g; to[k + 2] = -c.b; } to[k + 3] = 0; } }
  c.set(look.skin ?? 0xffffff).toArray(to as number[], at + 20); to[at + 23] = 0;
}
const NAMES = ['wTop', 'wAccent', 'wInner', 'wLegs', 'wHair', 'wSkin'];
const each = (f: (name: string, i: number) => string): string => NAMES.map(f).join('');

const CLOTH = /* glsl */ `
float soft(float r){ return 2.*r/(1.+r); }
vec3 cut(vec3 c, vec3 t, float r){ return c.r<0.?t*-c:c*diffuse*mix(soft(r),1.,.5*smoothstep(.12,.5,c.g)); } /* pale cloth shows less of what was a stain on dark cloth */
/* A band of the cloth, soft at the edges, and only its share of the colour when it is too fine to be seen. */
float band(float x, float duty){ float w=fwidth(x)*1.2, f=abs(fract(x)-.5)*2.; return mix(smoothstep(duty-w,duty+w,f),1.-duty,clamp(w*1.6-.3,0.,1.)); }
vec3 weave(float kind, vec3 a, vec3 b, vec3 under, vec3 p){
  if(kind<.5||a.r<0.) return a;
  /* along the body, or along the arms, which stand off it at half a right angle where the cloth was cut */
  float ax=abs(p.x), arm=step(.205,ax), v=mix(p.y,(ax-p.y)*.707,arm), u=mix(p.x,(ax+p.y)*.707,arm);
  if(kind<1.5) return mix(a,b,band(v/.042,.62));
  if(kind<2.5) return mix(a,b,.5*band(v/.062,.6)+.5*band(u/.062+.25,.6));
  if(kind<3.5){ /* a print: small round flowers with a dark eye, some large, some small, and gaps between them */
    vec2 q=vec2(u,v)/.034, i=floor(q), h=fract(sin(vec2(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3))))*43758.5453), d=fract(q)-.5-(h-.5)*.36; float r=length(d), w=length(fwidth(q))*.7, big=mix(.16,.33,h.y)*step(.22,h.x), s=1.-smoothstep(big-w,big+w,r*(1.+.16*cos(5.*atan(d.y,d.x)+6.*h.x))), eye=1.-smoothstep(.07-w,.07+w,r); return mix(mix(a,mix(b,a*.6,eye),s*step(.01,big)),mix(a,b,.2),clamp(w*1.4-.35,0.,1.)); }
  if(kind<4.5){ float x=v/.062, f=fract(x), w=fwidth(x); return a*mix(.62+.44*smoothstep(0.,.2,f)*smoothstep(1.,.6,f),.93,clamp(w*2.-.3,0.,1.)); }
  if(kind<5.5){ if(arm>.5||p.y<.9) return max(under,0.); /* a vest over their own clothes */ float s=max(step(abs(p.y-1.03),.024),max(step(abs(p.y-1.13),.024),step(abs(ax-.1),.022)*step(1.13,p.y))); return mix(a,b,s); }
  if(kind<6.5) return mix(a,b,(1.-arm)*step(p.y,1.22));
  return mix(a,b,(1.-arm)*band(p.x/.066,.5));
}`;
const LUM = 'vec3(.2126,.7152,.0722)';
/**
 * What goes into the shader. `from` says how the numbers of the person arrive there: they reach the pixels the same way for everybody, and body, head and hair (`piece`) are one text, because on
 * a computer that has not seen them before each other text costs a tenth of a second before the front page.
 */
function weaveIn(m: MeshStandardMaterial, from: 'row' | 'uniform', shader: { vertexShader: string; fragmentShader: string; uniforms: Record<string, unknown> }, values?: number[]): void {
  const z = m.userData.dyed as Zones | undefined, mean = z?.mean ?? (m.userData.hairMean as Vector3 | undefined), row = from === 'row'; shader.uniforms.zones = { value: z?.map ?? NONE }; shader.uniforms.zoneMean = { value: mean ?? new Vector3(-1, -1, -1) };
  shader.uniforms.piece = { value: m.name === 'body' ? 0 : m.name === 'head' ? 1 : 2 }; if (!row) shader.uniforms.worn = { value: NAMES.map((_, i) => new Vector4().fromArray(values!, i * 4)) };
  const vary = `${each((n) => `flat varying vec4 ${n};\n`)}varying vec3 vBind;\nuniform int piece; uniform sampler2D zones;\n`;
  shader.vertexShader = `${vary}${row ? '' : `uniform vec4 worn[${TEXELS}];\n`}` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    ${each((n, i) => `${n}=${row ? `texelFetch(poses,ivec2(textureSize(poses,0).x-${TEXELS - i},gl_InstanceID),0)` : `worn[${i}]`};\n`)}
    vBind=position; if(piece==0) transformed+=normalize(normal)*(wAccent.a*textureLod(zones,uv,1.).r);`);
  const dress = `if(piece==0){ vec3 zw=zoneMean.r>0.?texture2D(zones,vMapUv).rgb:vec3(1.,0.,0.); vec3 t=diffuseColor.rgb; float l=dot(t,${LUM})/max(dot(diffuse,${LUM}),.001);
       vec3 rest=t*mix(vec3(1.),wSkin.rgb,clamp(1.-zw.r-zw.g-zw.b,0.,1.));
       diffuseColor.rgb=rest*max(0.,1.-zw.r-zw.g-zw.b)+zw.r*cut(weave(wTop.a,wTop.rgb,wAccent.rgb,wInner.rgb,vBind),t,l/zoneMean.r)+zw.g*cut(wInner.rgb,t,l/zoneMean.g)+zw.b*cut(wLegs.rgb,t,l/zoneMean.b); }
    else { vec3 t=diffuseColor.rgb; if(piece==1) diffuseColor.rgb=t*wSkin.rgb; if(wHair.r>=0.&&zoneMean.r>0.){ float hw=piece==1?texture2D(zones,vMapUv).r:1.; diffuseColor.rgb=mix(diffuseColor.rgb,cut(wHair.rgb,t,dot(t,${LUM})/max(dot(diffuse,${LUM}),.001)/zoneMean.r),hw); } }`;
  // Behind the last include that the city's own code goes before, so that `diffuse` is there.
  shader.fragmentShader = `${vary}uniform vec3 zoneMean;\n` + shader.fragmentShader.replace('void main() {', `${CLOTH}\nvoid main() {`).replace('#include <map_fragment>', `#include <map_fragment>\n{ ${dress} }`);
}
/** Prepares a material: from now on it has a person's own colours, from the row of the crowd (`values` missing) or from numbers of its own. Has to come before the city adopts it. `photo` is the picture as it was loaded. */
export function dyeable(m: MeshStandardMaterial, photo: Texture | null, values?: number[]): void {
  const z = photo ? zones.get(photo) : undefined, mean = photo ? means.get(photo) : undefined, was = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), from = values ? 'uniform' : 'row';
  Object.defineProperty(m.userData, 'dyed', { value: z, enumerable: false, configurable: true }); Object.defineProperty(m.userData, 'hairMean', { value: mean, enumerable: false, configurable: true });
  const name = `${key()}|dye-${from}`; m.customProgramCacheKey = () => name;
  m.onBeforeCompile = function (shader, renderer) { was.call(this, shader, renderer); weaveIn(m, from, shader, values); };
}
