import { DYN, DYN_MAP, GRID, LAMP_SPAN, LAMP_TALL, SUNNY } from './shared';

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
uniform highp usampler2D tCell, tDyn; uniform vec2 uDynAt; uniform highp sampler2D tPolar; uniform sampler2D tWorld; uniform highp sampler3D tVis;
uniform highp sampler2DShadow tShadow; uniform mat4 uShMat[3]; uniform float uShOn; uniform vec3 uShTexel;
uniform vec3 uCam, uSunDir, uSun, uAmbUp, uAmbSide, uAmbSun, uHaze, uWhite;
uniform float uRiver, uLampK, uSpillK, uTime, uWet, uRain, uSnow; uniform int uPass; uniform float uJit;
uniform vec4 uPlane; uniform int uDynN; uniform vec4 uDyn[${DYN * 3}];

/** One lamp of the list of a cell, in one look. at: how far from the middle of the cell we are. to: from here to the lamp; c: colour; down: 1 when it shines downwards only; row: its own in tPolar. An empty place has w 0, and only empty ones follow. */
struct Lamp { vec3 to, c; float down, row; };
Lamp lampOf(uvec4 q, vec2 at, float y){ vec2 xz=unpackSnorm2x16(q.x)*${LAMP_SPAN}., yd=unpackSnorm2x16(q.y); return Lamp(vec3(xz.x-at.x,yd.x*${LAMP_TALL}.-y,xz.y-at.y),vec3(unpackHalf2x16(q.z),unpackHalf2x16(q.w).x),yd.y,(float(q.w>>16)-.5)*${(1 / GRID.lamps).toFixed(10)}); }
/** Where the list of the cell round this point begins, and how far the point is from the middle of the cell. */
ivec2 lampCell(vec2 xz, out vec2 at){ vec2 c=floor(xz/${GRID.cell}.); at=xz-(c+.5)*${GRID.cell}.; return (ivec2(c)&${GRID.cells - 1})*ivec2(${GRID.perCell},1); }
/** 1 where a lamp sees this point, d metres from it across the ground. The table holds 1 / distance to the nearest wall by angle, which is linear along a straight wall. */
float lampSees(float row, vec2 away, float d){
  float inv=texture(tPolar,vec2(atan(away.x,away.y)*${(.5 / Math.PI).toFixed(8)}+.5,row)).r; return sat((1./max(inv,1e-3)-d+.55)*1.4);
}
/** How much light goes this way out of a lantern. */
float lampCone(float up, float down){ return mix(1.,smoothstep(-.3,.5,up)*(1.-.45*smoothstep(.75,1.,up)),down); }
float ggx(float nh,float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }

struct Lit { vec3 d; vec3 s; vec3 a; };
/** Diffuse irradiance / pi, specular radiance and one soft bounce from the street lamps round a point. */
Lit streetLamps(vec3 P, vec3 N, vec3 V, float rough, int most){
  Lit o=Lit(vec3(0.),vec3(0.),vec3(0.)); if(uLampK<1e-5) return o;
  vec2 at; ivec2 c=lampCell(P.xz,at); float al=max(rough*rough,.004), a2=al*al, k=al*.5, nv=max(dot(N,V),.02)*(1.-k)+k;
  for(int j=0;j<most;j++){
    uvec4 q=texelFetch(tCell,ivec2(c.x+j,c.y),0); if(q.w==0u) break; Lamp l=lampOf(q,at,P.y); vec3 L=l.to; float d2=dot(L,L); if(d2>${GRID.reach ** 2}.) continue;
    float w=1.-d2*${(1 / GRID.reach ** 2).toFixed(10)}; w*=w; float sees=lampSees(l.row,-L.xz,length(L.xz)); vec3 I=l.c*(w/(d2+.6)); o.a+=I*(w*(.35+.65*sees));
    L*=inversesqrt(d2); float nl=dot(N,L); if(nl<=0.||sees<=0.) continue;
    vec3 E=I*(lampCone(L.y,l.down)*sees*nl), H=normalize(L+V); o.d+=E; float nh=max(dot(N,H),0.), f=1.-max(dot(V,H),0.), f2=f*f, g=nh*nh*(a2-1.)+1.;
    o.s+=E*(a2*(.04+.96*f2*f2*f)/(g*g*(nl*(1.-k)+k)*nv*4.));
  }
  return o;
}
/** Vehicle lamps: [xyz, kind], [dir, reach], [rgb]. kind 0 a pair of headlamps, 1 a soft point. */
void vehicleLamps(vec3 P, vec3 N, vec3 V, float rough, inout vec3 dif, inout vec3 spec){
  if(uDynN==0) return; vec2 off=abs(P.xz-uDynAt); if(max(off.x,off.y)>${DYN_MAP.cell * (DYN_MAP.cells / 2 - 1)}.) return;
  /* which of them reach this square, and up to what height */ uvec2 m=texelFetch(tDyn,ivec2(floor(P.xz/${DYN_MAP.cell}.))&${DYN_MAP.cells - 1},0).rg; uint left=m.r; if(left==0u||P.y>float(m.g)*.01-50.) return;
  float al=max(rough*rough,.01);
  for(int i=0;i<${DYN};i++){
    if(left==0u) break; bool here=(left&1u)==1u; left>>=1; if(!here) continue; vec4 A=uDyn[i*3], B=uDyn[i*3+1]; vec3 C=uDyn[i*3+2].rgb;
    vec3 L=A.xyz-P; float d2=dot(L,L); if(d2>B.w*B.w) continue; float d=sqrt(d2); if(A.w<.5&&dot(L,B.xyz)>-.55*d) continue; L/=d; float w=1.-d2/(B.w*B.w); w*=w;
    float c=1.;
    if(A.w<.5){ vec3 q=-L; float f=dot(q,B.xyz); float az=dot(q.xz,vec2(-B.z,B.x)); float up=q.y-B.y; c=smoothstep(.55,.95,f)*exp(-az*az*7.)*smoothstep(.06,-.035,up)*(1.+6.*smoothstep(-.14,-.01,up)); if(c<=0.) continue; }
    float nl=max(dot(N,L),0.); vec3 E=C*(c*w/(d2+.4)); dif+=E*(nl*.85+.15);
    if(nl>0.){ vec3 H=normalize(L+V); spec+=E*nl*ggx(max(dot(N,H),0.),al)*.05*PI; }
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
