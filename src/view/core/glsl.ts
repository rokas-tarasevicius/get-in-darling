import { DYN, GRID, SUNNY } from './shared';

/**
 * Pictures of materials come one by one and size by size (`textures.ts`), and all lie in one stack, for which the chip knows only one limit. So the shader holds
 * back: a step across a picture is never smaller than the finest one that has come for it. What lies beyond is its plain average, should a chip look there after all.
 */
export const HELD = 'void held(float least, inout vec2 a, inout vec2 b){ a*=max(1.,least*inversesqrt(max(dot(a,a),1e-16))); b*=max(1.,least*inversesqrt(max(dot(b,b),1e-16))); }';
/** Small helpers. */
export const G_UTIL = /* glsl */ `
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
/** Brickwork that never repeats: every course is one of the picture's 18 in the same bond, moved along by whole bricks, so the joints still meet. uv: in pictures; house: a number of the wall's own. The slopes of uv have to be taken before. */
vec2 courses(vec2 uv, float house){ float y=uv.y*36., row=floor(y); vec2 r=h22(vec2(row+.5,floor(house*997.)+.5)); return vec2(uv.x+floor(r.y*4.)*.25,(y-row+mod(row,2.)+2.*floor(r.x*18.))/36.); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
`;

/**
 * All the light in the city, for any shader: sun with cascaded shadows, sky light with real occlusion by the buildings, street lamps from a
 * wrapped grid (cost per pixel is the same for ten lamps or ten thousand), light spilling from shops, and vehicle lamps.
 */
export const G_LIGHT = /* glsl */ `
uniform highp sampler2D tLamp; uniform highp usampler2D tCell; uniform highp sampler2D tPolar; uniform sampler2D tWorld; uniform highp sampler3D tVis;
uniform highp sampler2DShadow tShadow; uniform mat4 uShMat[3]; uniform float uShOn; uniform vec3 uShTexel;
uniform vec3 uCam, uSunDir, uSun, uAmbUp, uAmbSide, uAmbSun, uHaze, uWhite;
uniform float uRiver, uLampK, uSpillK, uTime, uWet, uRain, uSnow; uniform int uPass; uniform float uJit;
uniform vec4 uPlane; uniform int uDynN; uniform vec4 uDyn[${DYN * 3}];

/** 1 where a lamp sees this point. The table holds 1 / distance to the nearest wall by angle, which is linear along a straight wall. */
float lampSees(int id, vec2 away, float d){
  float a=atan(away.x,away.y)*${(.5 / Math.PI).toFixed(8)}+.5;
  float inv=texture(tPolar,vec2(a,(float(id)+.5)*${(1 / GRID.lamps).toFixed(10)})).r;
  float r=1./max(inv,1e-3); return sat((r-d+.55)*1.4);
}
float ggx(float nh,float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }

struct Lit { vec3 d; vec3 s; vec3 a; };
/** Diffuse irradiance / pi, specular radiance and one soft bounce from the street lamps round a point. */
Lit streetLamps(vec3 P, vec3 N, vec3 V, float rough, int most){
  Lit o; o.d=vec3(0.); o.s=vec3(0.); o.a=vec3(0.);
  if(uLampK<1e-5) return o;
  ivec2 c=ivec2(floor(P.xz/${GRID.cell}.))&${GRID.cells - 1};
  float al=max(rough*rough,.004), k=al*.5; float nv=max(dot(N,V),.02);
  for(int t=0;t<${GRID.perCell / 4};t++){
    uvec4 ids=texelFetch(tCell,ivec2(c.x*${GRID.perCell / 4}+t,c.y),0);
    for(int j=0;j<4;j++){
      uint u=ids[j]; if(u==65535u||t*4+j>=most) return o;
      int id=int(u); vec4 A=texelFetch(tLamp,ivec2(0,id),0), B=texelFetch(tLamp,ivec2(1,id),0);
      vec3 L=A.xyz-P; float d2=dot(L,L), R2=A.w*A.w; if(d2>R2) continue;
      float d=sqrt(d2); L/=d; float w=1.-d2/R2; w*=w;
      float cone=mix(1.,smoothstep(-.3,.5,L.y)*(1.-.45*smoothstep(.75,1.,L.y)),B.w);
      float sees=lampSees(id,-L.xz,length(P.xz-A.xz));
      vec3 I=B.rgb*(w/(d2+.6));
      float nl=dot(N,L);
      o.a+=I*w*(.35+.65*sees);
      if(nl>0.){
        vec3 E=I*cone*sees; o.d+=E*nl;
        vec3 H=normalize(L+V); float nh=max(dot(N,H),0.), vh=max(dot(V,H),0.);
        float vis=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);
        o.s+=E*nl*ggx(nh,al)*vis*(.04+.96*pow(1.-vh,5.))*PI;
      }
    }
  }
  return o;
}
/** Vehicle lamps: [xyz, kind], [dir, reach], [rgb]. kind 0 a pair of headlamps, 1 a soft point. */
void vehicleLamps(vec3 P, vec3 N, vec3 V, float rough, inout vec3 dif, inout vec3 spec){
  float al=max(rough*rough,.01);
  for(int i=0;i<${DYN};i++){
    if(i>=uDynN) break; vec4 A=uDyn[i*3], B=uDyn[i*3+1]; vec3 C=uDyn[i*3+2].rgb;
    vec3 L=A.xyz-P; float d2=dot(L,L); if(d2>B.w*B.w) continue; float d=sqrt(d2); L/=d; float w=1.-d2/(B.w*B.w); w*=w;
    float c=1.;
    if(A.w<.5){ vec3 q=-L; float f=dot(q,B.xyz); float az=length(vec2(dot(q.xz,vec2(-B.z,B.x)),0.)); float up=q.y-B.y; c=smoothstep(.55,.95,f)*exp(-az*az*7.)*smoothstep(.06,-.035,up)*(1.+6.*smoothstep(-.14,-.01,up)); }
    float nl=max(dot(N,L),0.); vec3 E=C*(c*w/(d2+.4)); dif+=E*(nl*.85+.15);
    vec3 H=normalize(L+V); spec+=E*nl*ggx(max(dot(N,H),0.),al)*.05*PI;
  }
}
/** Metres above the road. */
float above(vec3 P){ return dot(uPlane.xyz,P)+uPlane.w; }
/** Light from shop fronts and signs on the ground and just above it (rgb), and metres to the nearest kerb (a). */
vec4 worldMap(vec2 xz){ return texture(tWorld,xz*${(1 / GRID.span).toFixed(10)}); }
vec3 shopSpill(vec3 P, vec3 N, float above){
  vec4 w=texture(tWorld,(P.xz+N.xz*.7)*${(1 / GRID.span).toFixed(10)}); vec3 e=w.rgb*w.rgb*6.;
  return e*uSpillK*uWhite*exp(-max(above,0.)*.42)*(.3+.7*max(N.y,0.)+.35*(1.-abs(N.y)));
}
vec3 shopGlow(vec3 P){ vec3 e=textureLod(tWorld,P.xz*${(1 / GRID.span).toFixed(10)},4.6).rgb; return e*e*6.*uSpillK*uWhite; }

/** First-order sky visibility: rgb bent direction, a mean openness. */
vec4 skyVis(vec3 P, vec3 N){
  vec3 q=P+N*1.6; vec4 v=texture(tVis,vec3(q.xz*${(1 / GRID.span).toFixed(10)},(q.y/${GRID.visStep}.+.5)/${GRID.visY}.));
  vec4 o=vec4(v.rgb*2.-1.,v.a); return mix(o,vec4(0.,1.,0.,1.),smoothstep(${GRID.visY * GRID.visStep - 8}.,${GRID.visY * GRID.visStep}.,q.y));
}
/** 0 under a bridge or in a tunnel, 1 where rain falls. See underCover in city/walls/shade.ts. */
float roofless(vec4 vis){ return smoothstep(.62,.86,(vis.y+.004)/(vis.a+.004)); }
/** Sky light arriving on a surface, as irradiance / pi. */
vec3 skyLight(vec3 N, vec4 vis){
  float open=max(0.,vis.a*.5+.5*dot(vis.rgb,N));
  vec3 c=mix(uAmbSide*2.,uAmbUp,sat(.35+.65*vis.rgb.y+.25*N.y));
  vec2 s=normalize(uSunDir.xz+1e-5); float f=sat(dot(N.xz,s)*.5+.5);
  return c*open+uAmbSun*f*f*open*(1.-abs(N.y)*.6);
}
/** Light bounced off the street and the walls opposite. */
vec3 bounce(vec3 N, vec4 vis){ return (uAmbUp*.55+uSun*.13*step(.02,uSunDir.y))*vis.a*(.16+.12*sat(-N.y))*(1.2-.5*vis.a); }

/**
 * Light that reaches a surface in the street from everything but the sky and the lamps: the ground in front of it and the walls round it, each by the share of the
 * view it takes up. On a sunny day it is most of what falls on the side away from the sun. on: how much of the ground there lies in the sun; near: how much of
 * it is not hidden by the body itself.
 */
vec3 streetBounce(vec3 N, vec4 vis, float on, float near){
  float g=.5-.5*N.y, w=max(0.,1.-g-max(0.,vis.a*.5+.5*dot(vis.rgb,N))), y=max(uSunDir.y,0.);
  vec3 paving=mix(vec3(.225,.215,.20)*(1.-.45*uWet),vec3(.72,.74,.78),uSnow), brick=vec3(.36,.32,.28), sun=uSun*step(.02,uSunDir.y);
  float s=sqrt(max(0.,1.-y*y)), faces=.5-.5*dot(N.xz,normalize(uSunDir.xz+1e-5));
  return paving*(uAmbUp*(.5*vis.a+.5*vis.y)+sun*y*on)*g*near+brick*(uAmbUp*.5*vis.a+sun*s*faces*(.12+.4*on))*w;
}

float shTap(vec2 uv, float z){ return texture(tShadow,vec3(uv,z)); }
/** Sun shadow, 1 lit. Three cascades side by side in one map. */
float sunShadow(vec3 P, vec3 N){
  if(uShOn<.5) return 1.; if(uRiver>.5&&P.y<1.85) P+=uSunDir*((1.9-P.y)/max(uSunDir.y,.05)); /* the river at low tide: the flat water of the map is still in the shadow map, so look from above it */
  float nl=max(dot(N,uSunDir),.05);
  for(int i=0;i<3;i++){
    float tx=uShTexel[i]; vec3 q=P+N*tx*(1.2+1.4*(1.-nl)); vec4 s=uShMat[i]*vec4(q,1.); vec3 p=s.xyz;
    if(p.x>.01&&p.x<.99&&p.y>.01&&p.y<.99&&p.z<1.){
      float a=6.2831*fract(ign(gl_FragCoord.xy)+uJit), cs=cos(a), sn=sin(a); mat2 R=mat2(cs,sn,-sn,cs); vec2 px=vec2(1./6144.,1./2048.)*(i==0?2.2:1.5);
      vec2 b=vec2((p.x+float(i))/3.,p.y); float z=p.z-.00025*float(i+1);
      float r=0.; for(int k=0;k<6;k++){ float t=(float(k)+.5)/6.; float g=float(k)*2.39996; vec2 o=R*vec2(cos(g),sin(g))*sqrt(t); r+=shTap(b+o*px,z); }
      return r/6.;
    }
  }
  return 1.;
}
`;

/** How much of the ground in front of a surface lies in the sun: a picture drawn by `core/sunny.ts`. Apart from `G_LIGHT`, because walls have no room for one more picture and ask for it at their corners. */
export const G_SUNNY = /* glsl */ `
uniform sampler2D tSunny;
float sunnyGround(vec3 P, vec3 N){
  if(uShOn<.5) return .5; vec2 d=abs(P.xz-uCam.xz); return mix(textureLod(tSunny,(P.xz+N.xz*(1.5+.5*max(above(P),0.)))*${(1 / SUNNY.span).toFixed(8)},0.).r,.45,smoothstep(92.,116.,max(d.x,d.y)));
}
`;
