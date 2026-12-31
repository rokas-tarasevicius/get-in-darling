import { DoubleSide, FrontSide, ShaderMaterial, Vector2, Vector4, type IUniform } from 'three';
import { K, LAYER, LAYERS } from '../city/kit/mats';
import { SKY_FN, SKY_UNIFORMS, skyUniforms } from '../sky/dome';
import { G_LIGHT, G_SUNNY, G_UTIL, HELD } from './glsl';
import { FRAG_CITY } from './glsl-city';
import { FRAG_GROUND } from './glsl-ground';
import { FRAG_TREE, TREE_VERT, TREE_VERT_END, TREE_VERT_HEAD } from './glsl-tree';
import { U } from './shared';

const VERT = /* glsl */ `
attribute vec4 color, aMat, aExt; attribute vec2 aSlot, aSkin;
#ifdef USE_INSTANCING
attribute vec4 iDat; attribute vec3 iPaint;
#endif
uniform sampler2D tSlots; uniform float uRiver, uLodKind, uTime, uWind, uHour, uShOn; uniform int uPass; uniform vec3 uCam; uniform vec4 uPlane; varying float vSunny;
float above(vec3 P){ return dot(uPlane.xyz,P)+uPlane.w; }
${G_SUNNY}
bool openAt(float o, float c){ return (uHour>=o&&uHour<c)||(uHour+24.<c); }
varying vec3 vW, vN; varying vec2 vUv, vSkin; varying vec4 vCol, vMat, vExt; varying vec4 vMis;
#ifdef LEAF
${TREE_VERT_HEAD}
#endif
void main(){
  vec3 p=position, n=normal; vec4 mis=vec4(aSlot.y,0.,1.,0.);
  vec3 tint=color.rgb*color.rgb*1.5;
  #ifdef USE_INSTANCING
    if(mod(aExt.y+.5,2.)>=1.) tint*=iPaint;
    mis.y=iDat.x; mis.z=iDat.z; mis.w=iDat.y;
    #ifdef LEAF
${TREE_VERT}
    #endif
    vec4 w=modelMatrix*(instanceMatrix*vec4(p,1.)); n=mat3(modelMatrix)*(mat3(instanceMatrix)*n);
    gl_Position=projectionMatrix*modelViewMatrix*(instanceMatrix*vec4(p,1.));
  #else
    vec4 w=modelMatrix*vec4(p,1.); n=mat3(modelMatrix)*n; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    #ifndef GROUND
    if(uLodKind<4.){
      int s=int(aSlot.x+.5); float f=texelFetch(tSlots,ivec2(s&255,s>>8),0).r, t=texelFetch(tSlots,ivec2(255,(s>>8)|3),0).r; if(uPass==1||uPass==3){ f=0.; t=step(.5,t); }
      /* keep where lo <= dither < hi */
      vec2 r=uLodKind<.5?vec2(0.,f):uLodKind<1.5?vec2(f,t):vec2(t,1.);
      mis.y=fract(aSlot.x*.6180339887); /* a number of its own for every house */ mis.z=r.y; mis.w=r.x; /* */ if(r.y-r.x<.004) gl_Position=vec4(2.,2.,2.,1.);
    }
    #endif
  #endif
  /* the Thames of the map lies flat at 1.8 m; view/river draws it at the height of the tide */ if(uRiver>.5&&aExt.x>128.&&aMat.x==${LAYER.plain}.&&w.y>1.7&&w.y<1.9) gl_Position=vec4(2.,2.,2.,1.);
  if(uLodKind>7.5&&uLodKind<8.5) mis.y=aSlot.x;
  /* things in a shop window that are only there when it is open, or only when it is shut, and roller shutters */
  if(aMat.x>${K.SHOP - .5}&&aMat.x<${K.SHOP + .5}){ int fl=int(aMat.w+.5); if((fl&78)!=0){ bool on=openAt(aExt.z/8.,aExt.w/8.); if((fl&4)==4?((fl&2)==2&&!on)||((fl&8)==8&&on):(fl&64)==64&&(on||(fl&1)==0)) gl_Position=vec4(2.,2.,2.,1.); } }
  /* far windows lie flat on their wall: hold them clear of it at any distance */
  if(uLodKind>1.5&&uLodKind<2.5&&aMat.x>199.5) gl_Position.z-=gl_Position.w*1.2e-6;
  vW=w.xyz; vN=n; vUv=uv; vCol=vec4(tint,color.a); vMat=aMat; vExt=aExt; vMis=mis; vSkin=aSkin; 
  #ifdef GROUND
  vSunny=0.; /* two pictures fewer: the road has used up all sixteen places */
  #else
  vSunny=uPass==2?0.:sunnyGround(vW,vN);
  #endif
  #if defined(LEAF)&&defined(USE_INSTANCING)
    ${TREE_VERT_END}
  #endif
}`;

const FRAG_HEAD = /* glsl */ `
precision highp sampler2DArray; precision highp sampler3D; precision highp usampler2D; precision highp sampler2DShadow;
varying vec3 vW, vN; varying vec2 vUv, vSkin; varying vec4 vCol, vMat, vExt; varying vec4 vMis; varying float vSunny;
uniform sampler2DArray tAlb, tNrh; uniform sampler2D tMacro; uniform vec4 uLayer[${LAYERS.length}]; uniform vec2 uRes; uniform float uAvg, uBias, uKeen;
/** Colour and height of a layer (tAlb), and its slopes (tNrh, in grey and alpha), as one: slope x, slope y, height. */
vec4 relief(vec4 slope, float height){ return vec4(slope.ra,height,1.); }
${HELD}
uniform float uCalm, uEmitK, uRoomK, uFloodK, uLampsOn, uPuddle, uLeaf, uMonth, uFallen, uLodKind;
${G_UTIL}
${G_LIGHT}
${SKY_UNIFORMS}
${SKY_FN}
vec3 bumped(vec3 N, vec2 uv, vec2 nxy){
  vec3 a=dFdx(vW), b=dFdy(vW); vec2 c=dFdx(uv), d=dFdy(uv);
  vec3 q2=cross(b,N), q1=cross(N,a); vec3 T=q2*c.x+q1*d.x, B=q2*c.y+q1*d.y; float m=max(dot(T,T),dot(B,B));
  return m<1e-20?N:normalize(N+(T*nxy.x+B*nxy.y)*inversesqrt(m));
}
/** What a smooth surface mirrors: the sky above the roof line, the street below it. */
vec3 mirrored(vec3 P, vec3 R, vec4 vis){
  float h=1.02-vis.a; h+=.10*(textureLod(tMacro,vec2(atan(R.x,R.z)*.9,.37),2.).g-.5);
  vec3 sky=skyApprox(vec3(R.x,max(R.y,.02),R.z))*mix(1.,pow(uSkyC.x,.5),smoothstep(.8,.95,vN.y)); /* the river is not brighter than the sky as one sees it */
  vec3 wall=uAmbSide*vis.a*.42+uSun*.035+shopGlow(P+R*6.)*.34*exp(-max(R.y,0.)*3.)+vec3(1.,.72,.44)*uLampK*.0012*exp(-max(R.y,0.)*2.);
  // A wet road without a mirror of its own (quality low) still shows the lit fronts it runs past, as glows drawn out towards us.
  if(vN.y>.8&&uWet>.05){ vec2 a=normalize(R.xz+1e-5); vec3 g=vec3(0.); for(int i=0;i<4;i++){ float t=2.5+float(i*i)*2.2; vec3 e=textureLod(tWorld,(P.xz+a*t)/1024.,1.6+.7*float(i)).rgb; e*=e; g+=e*e*14./(1.+.10*t); } wall+=g*uSpillK*uWhite*uWet*exp(-max(R.y,0.)*1.2); }
  return mix(wall,sky,smoothstep(h-.05,h+.05,R.y));
}
uniform float uHour;
bool openAt(float o, float c){ return (uHour>=o&&uHour<c)||(uHour+24.<c); }
`;

export type Variant = 'near' | 'mid' | 'far' | 'prop' | 'tree' | 'ground' | 'decal' | 'plain';
const made: ShaderMaterial[] = [];
/**
 * The city's material in one of its variants. All variants share every uniform, and all but trees and ground share one fragment shader: making a big one ready
 * takes the driver a good part of a second. `tSlots` holds the level-of-detail fades.
 */
export function cityMaterial(v: Variant, tSlots: IUniform): ShaderMaterial {
  const g = v === 'ground' || v === 'decal';
  const m = new ShaderMaterial({
    name: `city-${v}`, vertexShader: VERT, fragmentShader: FRAG_HEAD + (g ? FRAG_GROUND : v === 'tree' ? FRAG_TREE : FRAG_CITY), side: v === 'tree' ? DoubleSide : FrontSide,
    uniforms: { ...U, ...skyUniforms, tSlots, /* nothing has been cut out, no wheel has been here and no horn has sounded: `RoadCut` says otherwise */ uCut: { value: new Vector4() }, uCutFrame: { value: new Vector4() }, uTracks: { value: null }, uOrigin: { value: new Vector2(1e6, 1e6) }, uBrass: { value: new Vector4(0, 0, 0, -1) }, uLodKind: { value: v === 'near' ? 0 : v === 'mid' ? 1 : v === 'far' ? 2 : v === 'plain' ? 8 : 9 } } as unknown as Record<string, IUniform>,
    defines: v === 'tree' ? { LEAF: 1 } : g ? { GROUND: 1 } : {},
  });
  m.toneMapped = false; Object.assign(m.defaultAttributeValues, { aSkin: [0, 0] }); if (v === 'tree') m.allowOverride = false; // leaves cut their own shape in the shadow map
  if (v === 'decal') { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; m.depthWrite = false; }
  made.push(m); return m;
}
export const disposeMaterials = (): void => { for (const m of made) m.dispose(); made.length = 0; };
