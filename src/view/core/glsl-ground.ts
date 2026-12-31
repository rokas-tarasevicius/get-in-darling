import { K, LAYER, STONE } from '../city/kit/mats';
import { FLOOR_BLOCK, FLOOR_GUTTER, FLOOR_PAGE, FLOOR_PIXELS, FLOOR_TRUST } from '../../contracts/floor';
import { DYN, GRID, SNOWY } from './shared';

/** Extra ground patterns, in `aExt.y` of a paving vertex. */
export const TACTILE = 7;

/** Roads, pavements, kerbs, paint and ironwork, and the street mirrored in them when they are wet. */
export const FRAG_GROUND = /* glsl */ `
uniform sampler2D tRefl, tSmear, tPrint; uniform vec4 uSmear[3]; uniform mat4 uReflM; uniform float uReflOn, uEcho; uniform sampler2D uTracks; uniform vec2 uOrigin; uniform vec4 uCut, uCutFrame;
/** Texture without an obvious repeat: two shifted copies blended by a slow noise. sharp below 1 keeps more grain than a pixel can hold; the temporal pass averages it. */
void ground(vec2 uv, float L, float sharp, float least, out vec3 a, out vec4 n){
  float k=texture(tMacro,uv*.071).b*8.; float i=floor(k), f=smoothstep(.2,.8,fract(k)); vec2 o1=sin(vec2(3.,7.)*i)*.5, o2=sin(vec2(3.,7.)*(i+1.))*.5; vec2 dx=dFdx(uv)*uKeen, dy=dFdy(uv)*uKeen, ex=dx*sharp, ey=dy*sharp; held(least,dx,dy); held(least,ex,ey);
  vec4 A=mix(textureGrad(tAlb,vec3(uv+o1,L),dx,dy),textureGrad(tAlb,vec3(uv+o2,L),dx,dy),f); a=A.rgb; n=relief(mix(textureGrad(tNrh,vec3(uv+o1,L),ex,ey),textureGrad(tNrh,vec3(uv+o2,L),ex,ey),f),A.a);
}
/** The broad tone of what ground() shows at this spot, a hand's breadth across, from the same shifted copies: divided by it only the stones are left. */
float broad(vec2 uv, float L){
  float k=texture(tMacro,uv*.071).b*8.; float i=floor(k), f=smoothstep(.2,.8,fract(k)); vec2 o1=sin(vec2(3.,7.)*i)*.5, o2=sin(vec2(3.,7.)*(i+1.))*.5;
  return max(lum(mix(textureLod(tAlb,vec3(uv+o1,L),6.),textureLod(tAlb,vec3(uv+o2,L),6.),f).rgb),.01);
}
/** Which cell of an unevenly spaced row holds q: its number, and how far off its two ends are. */
vec3 uneven(float q, float s, float j){
  float c=floor(q), a=c+(h21(vec2(c,s))-.5)*j, b=c+1.+(h21(vec2(c+1.,s))-.5)*j;
  if(q<a){ b=a; c-=1.; a=c+(h21(vec2(c,s))-.5)*j; } else if(q>b){ a=b; c+=1.; b=c+1.+(h21(vec2(c+1.,s))-.5)*j; } return vec3(c,q-a,b-q);
}
/** Flagstones in courses across the footway, each cut to its own length. id names the stone; the result is the metres to its four sides. */
vec4 slabs(vec2 p, vec2 g, float row, float col, out vec2 id){ vec3 r=uneven(p.y/g.y,3.7,row), c=uneven(p.x/g.x+h11(r.x+.5)*7.,r.x,col); id=vec2(c.x,r.x); return vec4(c.yz*g.x,r.yz*g.y); }
vec2 ripples(vec2 p){ /* rings from raindrops */
  vec2 s=vec2(0.); for(int l=0;l<2;l++){ vec2 q=p*(l==0?4.3:7.7)+float(l)*7.7; vec2 c=floor(q); for(int i=0;i<4;i++){ vec2 g=c+vec2(i&1,i>>1)-.0; vec2 r=h22(g+float(l)*31.); float t=fract(uTime*(.9+.5*r.x)+r.y); vec2 d=q-(g+r*.8); float D=length(d), w=D-t*.75; s+=d/max(D,.02)*sin(w*42.)*smoothstep(.11,0.,abs(w))*(1.-t)*(1.-t); } } return s;
}
/** Fallen leaves, cigarette ends and scraps of paper, at most one to a cell: colour and cover. */
vec4 bits(vec2 p, float leaves, float waste, float px, out vec2 tip){
  vec2 c=floor(p*6.), r=h22(c+17.), s=h22(c*1.9+3.), d=(fract(p*6.)-.32-r*.36)/6.; tip=(r-.5)*.5; float t=s.y*6.283, cs=cos(t), sn=sin(t); d=mat2(cs,sn,-sn,cs)*d;
  if(s.x<leaves){ float A=atan(d.y,d.x), D=length(d), R=(.030+.022*r.x)*(.60+.40*abs(cos(A*2.5))); vec3 k=mix(vec3(.105,.056,.022),vec3(.23,.145,.040),r.y*r.y); return vec4(k*(.72+.5*smoothstep(.004,.0,abs(d.y))),sat((R-D)/max(px,.002)+.5)); }
  if(s.x>1.-waste){ bool pap=r.x>.86; vec2 q=abs(d)-(pap?vec2(.034,.021):vec2(.0125,.0038)); vec3 k=pap?vec3(.50,.49,.46):d.x>.005?vec3(.40,.20,.06):vec3(.52,.50,.45); return vec4(k,sat(-max(q.x,q.y)/max(px,.0015)+.5)*min(1.,.012/max(px,.001))); }
  return vec4(0.);
}
/** The mirror through a film of a given roughness (0 still water, 1 wet stones): a core with long upright tails, as slopes on a rough film spread light at a low angle. */
vec3 reflectAt(vec3 P, vec3 R, float t, float blur){
  vec4 q=uReflM*vec4(P+R*t,1.); vec2 uv=clamp(q.xy/q.w*.5+.5,.002,.998); vec3 a=textureLod(tRefl,uv,0.).rgb, b=textureLod(tSmear,uSmear[0].xy+uv*uSmear[0].zw,0.).rgb, c=textureLod(tSmear,uSmear[1].xy+uv*uSmear[1].zw,0.).rgb, d=textureLod(tSmear,uSmear[2].xy+uv*uSmear[2].zw,0.).rgb;
  float x=sat(blur)*3., y=max(x-1.2,0.); vec3 s=x<1.?mix(a,b,x):x<2.?mix(b,c,x-1.):mix(c,d,x-2.), k=y<1.?mix(a,b,y):mix(b,c,y-1.); return mix(s,k,.25*sat(x));
}
/**
 * For a picture that has no mirror (quality low): windows, signs and lamps of the picture before this one, drawn out towards us. A flat road shows upside down
 * what stands above it in the same column of the screen, so a few looks up along the ray find it, and the bright things count for most. What is out of the picture is missing.
 */
vec3 echo(vec3 P, vec3 R, float soft){
  vec3 s=vec3(0.); float w=.12, j=fract(ign(gl_FragCoord.xy)+uJit);
  for(int i=0;i<5;i++){ float t=1.1*exp2((float(i)+j)*1.15); vec4 q=uReflM*vec4(P+R*t,1.); if(q.w<.3) continue; vec2 u=q.xy/q.w*.5+.5, e=smoothstep(vec2(0.),vec2(.05),u)*smoothstep(vec2(1.),vec2(.95),u);
    vec3 c=min(textureLod(tRefl,u,soft).rgb,vec3(8.))*(e.x*e.y*exp(-.16*R.y*t)); float k=lum(c)+.1; s+=c*k; w+=k; }
  return s/w;
}
uniform int uTrailN; uniform vec4 uTrail[${DYN * 2}];
/**
 * Lamps of cars in a wet road: thin upright streaks that reach towards whoever looks at them, one for each lamp, broken up by the stones. A film of water on
 * asphalt is smooth along the road and rough across it, so the light spreads far in height and hardly sideways. n is the slope of the film.
 */
vec3 streaks(vec3 P, vec2 n){
  vec3 s=vec3(0.); vec2 to=P.xz-uCam.xz; float up=(uCam.y-P.y)/max(length(to),.5);
  for(int i=0;i<${DYN};i++){ if(i>=uTrailN) break; vec4 A=uTrail[i*2]; vec2 dir=A.xy, side=vec2(-dir.y,dir.x); float along=dot(to,dir); if(along<.5||along>A.z+1.) continue; vec4 C=uTrail[i*2+1];
    float a=(abs(dot(to,side)+dot(n,side)*.11*min(along,9.))-C.a*along)/(.028+.0095*along); if(a*a>22.) continue; float el=(A.w-P.y)/max(A.z-along,.6)-up+dot(n,dir)*.5; s+=C.rgb*(exp2(-a*a-9.*el*el)*smoothstep(.8,6.,along)); }
  return s;
}
uniform sampler2DArray tFloor; uniform highp sampler2D tLaid; uniform float uLaid;
/** The block of photographed road at this point (docs/FLOOR.md): its layer (-1 for none), its corner in the page, and what a metre is there. on: how far it has come in; soft: 1 while it is as blurred as its half. */
bool block(vec3 P, float dist, out float layer, out vec2 at, out float k, out float on, out float soft){
  on=0.; if(dist>=uLaid) return false; ivec2 c=ivec2(floor(P.xz/${FLOOR_BLOCK}.))&${GRID.span / FLOOR_BLOCK - 1}, q=ivec2(c.x*4,${FLOOR_TRUST * 4}+c.y); layer=texelFetch(tLaid,q,0).r*255.-1.; if(layer<-.5) return false;
  if(abs(P.y-(texelFetch(tLaid,q+ivec2(3,0),0).r*63.75-8.))>3.4) return false; /* a street under a bridge, or the bridge over it */
  int n=int(texelFetch(tLaid,q+ivec2(1,0),0).r*255.+.5); float f=texelFetch(tLaid,q+ivec2(2,0),0).r*2.; k=${(FLOOR_PIXELS / FLOOR_BLOCK / FLOOR_PAGE).toFixed(8)}; at=vec2(${(FLOOR_GUTTER / FLOOR_PAGE).toFixed(8)}); at+=vec2(n&1,(n>>1)&1)*.5;
  if(n>3){ n-=4; at=at*.5+vec2((n>>2)&1,(n>>3)&1)*.5; k*=.5; } on=sat(f)*(1.-smoothstep(uLaid*.72,uLaid,dist)); soft=sat(2.-f); return on>.004;
}
/** What the map says here: how much of the photograph there is (0 to 1), and how near one lies (0 to 1). */
vec2 trusted(vec2 P){ float v=textureLod(tLaid,vec2(P.x*${(1 / GRID.span).toFixed(10)},clamp(fract(P.y*${(1 / GRID.span).toFixed(10)})*${FLOOR_TRUST * 4}.,.5,${FLOOR_TRUST * 4 - .5})*${(1 / (FLOOR_TRUST * 4 + GRID.span / FLOOR_BLOCK)).toFixed(10)}),0.).r*2.; return sat(vec2(v-1.,v)); }
struct Wet { vec3 d, s, g, a; };
/** Street lamps on the ground in one loop: soft light, the long streak in the film (normal Nf), sparks on single stones (normal Ns), and one bounce. */
Wet lampsOn(vec3 P, vec3 N, vec3 Nf, vec3 Ns, vec3 V, float af, float ag){
  Wet o=Wet(vec3(0.),vec3(0.),vec3(0.),vec3(0.)); if(uLampK<1e-5) return o;
  vec2 at; ivec2 c=lampCell(P.xz,at); float k=af*.5, nv=max(dot(Nf,V),.03)*(1.-k)+k;
  for(int j=0;j<${GRID.perCell};j++){ uvec4 q=texelFetch(tCell,ivec2(c.x+j,c.y),0); if(q.w==0u) break; Lamp m=lampOf(q,at,P.y); vec3 l=m.to; float d2=dot(l,l); if(d2>${GRID.reach ** 2}.) continue;
      float w=1.-d2*${(1 / GRID.reach ** 2).toFixed(10)}; w*=w; float sees=lampSees(m.row,-l.xz,length(l.xz)); vec3 I=m.c*(w/(d2+.6)); o.a+=I*(w*(.35+.65*sees)); if(sees<=0.) continue; l*=inversesqrt(d2);
      vec3 E=I*(lampCone(l.y,m.down)*sees); o.d+=E*max(dot(N,l),0.);
      vec3 H=normalize(l+V); float f=1.-max(dot(V,H),0.), f2=f*f, fr=.02+.98*f2*f2*f, fl=max(dot(Nf,l),0.);
      o.s+=E*(fl*ggx(max(dot(Nf,H),0.),af)*fr*PI/((fl*(1.-k)+k)*nv*4.)); o.g+=E*(ggx(max(dot(Ns,H),0.),ag)*(fr+.02));
  }
  return o;
}
void main(){
  /* the deck of a bridge that opens, and a dug-up road, take their own piece out of the ground (setpieces/cuts.ts) */
  if(uCut.w>0.&&abs(vW.y-uCut.y)<uCut.w){ vec2 q=vW.xz-uCut.xz; if(abs(dot(q,uCutFrame.xy))<uCutFrame.z&&abs(dot(q,vec2(-uCutFrame.y,uCutFrame.x)))<uCutFrame.w) discard; }
  int L=int(vMat.x+.5); vec3 Ng=normalize(vN); vec3 toCam=uCam-vW; float dist=length(toCam); vec3 V=toCam/dist;
  vec2 P=vW.xz, Dx=dFdx(P), Dy=dFdy(P); float px=max(length(Dx),length(Dy));
  /* what is drawn on the road gives way to a photograph that shows the real thing */
  float lay, lk, lon=0., lsoft, stone=1.; vec2 lat; bool seen=block(vW,dist,lay,lat,lk,lon,lsoft); if(vSkin.x>.5&&fract(ign(gl_FragCoord.xy)+uJit)<lon) discard;
  vec4 vis=skyVis(vW,vec3(0.,1.,0.)), wm=worldMap(P); float kerb=wm.a*6.;
  vec4 m1=texture(tMacro,P*.043), m2=texture(tMacro,P*.0113+.31), m0=texture(tMacro,P*.21), mf=texture(tMacro,P*1.3);
  bool paint=L==${K.PAINT}, print=L==${K.PRINT}, iron=print&&vExt.x>.5, tar=paint||print||L==${LAYER.asphalt}||L==${LAYER['asphalt-old']}||L==${LAYER['footway-asphalt']}, setts=L==${LAYER.setts}, studs=L==${LAYER.paving}&&int(vExt.y+.5)==${TACTILE}, wat=L==${LAYER.plain}&&vExt.x>128., way=!paint&&!print&&(L==${LAYER.asphalt}||L==${LAYER.setts}), flag=!studs&&(L==${LAYER.paving}||L==${LAYER.yorkstone}||L==${LAYER['granite-plaza']});
  float road=tar||setts?1.:0., ao=vCol.a, porous=1., still=0.; vec3 a, alb; vec4 n; vec2 nx=vec2(0.), un=vec2(0.); float rough, grip=1., gap=0.;
  /* where wheels run, from the distance to the kerb; oil drips between them */
  float on=road*smoothstep(6.,5.,kerb), ln=abs(fract((kerb+(m1.g-.5)*.5)/3.25)*3.25-1.7), track=on*exp(-(ln-.76)*(ln-.76)*11.), oil=on*exp(-ln*ln*9.)*smoothstep(.3,.8,m0.g), gut=exp(-kerb*3.2), run=road*exp(-kerb*kerb*11.);
  if(tar){
    int Q=paint||print?${LAYER.asphalt}:L; vec4 lp=uLayer[Q]; float q=float(Q); ground(P*lp.x,q,.55,lp.y,a,n);
    if(dist<18.){ float k=smoothstep(18.,5.,dist); vec2 ex=Dx*lp.x*1.8, ey=Dy*lp.x*1.8; held(lp.y,ex,ey); vec4 d=textureGrad(tNrh,vec3(P*lp.x*2.7+.37,q),ex,ey); n.rg=mix(n.rg,vec2(.5),.40*k)+(d.ra-.5)*1.15*k; }
    float wide=broad(P*lp.x,q); if(seen) stone=lum(a)/wide; /* the photograph has blotches of its own */
    a*=mix(1.,clamp(lum(textureLod(tAlb,vec3(.5,.5,q),uAvg).rgb)/wide,.6,1.7),.8*sat(1.-uWet*1.5)); /* and so has the picture of tarmac: seen from above a dry road would look like marble */
    vec2 wx=Dx*lp.x*.12, wy=Dy*lp.x*.12; held(lp.y,wx,wy); un=(textureGrad(tNrh,vec3(P*lp.x*.12+.7,q),wx,wy).ra*2.-1.)*.05; nx=n.rg*2.-1.;
    /* dry tarmac is a pale grey, a quarter as bright as white paint beside it: three times what the wet, black road of the texture shows, and far more even */
    a=mix(vec3(.060,.0585,.057),a,mix(.9,1.,uWet)); float pale=mix(L==${LAYER['asphalt-old']}?1.2:2.15,1.,sat(uWet*1.15));
    float seal=paint||print?0.:vExt.x/255.; float dull=sat(uWet*1.5), cloud=mix((.955+.09*m2.g)*(.985+.03*m1.b),(.76+.46*m2.g)*(.93+.14*m1.b)*(1.-.30*smoothstep(.80,.92,m1.g)),dull); /* the clouds are a road that is drying; a dry one is even, and what shows on it has edges: trenches, joints and the tracks that tyres polish */
    alb=pale*a*(paint||print?vec3(1.):vCol.rgb)*cloud*(.88+.24*mf.b)*vec3(.985,1.,1.03)*(1.+mix(.20,.14,dull)*track)*(1.-mix(.26,.40,dull)*oil);
    alb=mix(alb,vec3(.024,.023,.022)*(.8+.4*mf.b)*mix(1.,pale,.55),seal*.9); nx*=1.-.75*seal; still=max(.5*track,seal*.8); rough=mix(lp.z,lp.w,n.b)*(1.-.4*seal);
  } else if(flag){
    bool york=L==${LAYER.yorkstone}, fine=L==${LAYER['granite-plaza']}; vec2 id; vec4 b=slabs(vUv.yx,fine?vec2(.90,.45):york?vec2(.88,.60):vec2(.75,.60),york?.42:0.,fine?0.:york?.62:.46,id); vec2 s=h22(id+.7), t=h22(id*1.3+4.1), m=min(b.xz,b.yw); float d=min(m.x,m.y);
    int Q=fine?${LAYER.granite}:${LAYER['stone-smooth']}; vec4 lp=uLayer[Q]; bool turn=s.x>.5; vec2 uv=(turn?vUv:vUv.yx)*lp.x+h22(id+.31)*9., ux=dFdx(vUv)*lp.x, uy=dFdy(vUv)*lp.x; vec3 at=vec3(uv,float(Q)); if(!turn){ ux=ux.yx; uy=uy.yx; } ux*=uKeen; uy*=uKeen; held(lp.y,ux,uy); vec4 A=textureGrad(tAlb,at,ux,uy); a=A.rgb; a+=((fine?vec3(.238,.232,.224):vec3(.545,.515,.442))-textureLod(tAlb,at,uAvg).rgb)*mix(.75,.35,sat(uWet*1.5)); n=relief(textureGrad(tNrh,at,ux,uy),A.a); nx=(n.rg*2.-1.)*(turn?1.:0.6);
    vec3 tone=fine?vec3(.58,.58,.585):york?mix(mix(vec3(.292,.284,.266),vec3(.268,.274,.274),s.x),vec3(.276,.260,.234),step(.84,s.y)):vec3(.282,.286,.291); tone*=.84+.32*t.x; if(!fine){ if(t.y>.955) tone=mix(tone,vec3(.46,.44,.40),.7); else if(t.y<.012) tone=vec3(.11); }
    float stain=sat(uWet*1.5); alb=a*vCol.rgb*tone*mix(.95+.10*m1.g,.84+.30*m1.g,stain)*mix(.955+.09*m0.b,.88+.24*m0.b,stain)*(.90+.20*mf.b); float w=york?.0065:.004, jn=sat((w-d)/max(px,.0015)+.5)*min(1.,2.4*w/max(px,1e-4)+.12);
    vec2 e=m.x<m.y?vec2(0.,b.x<b.y?-1.:1.):vec2(b.z<b.w?-1.:1.,0.); nx+=e*smoothstep(w+.009,w,d)*.15; if(t.y>.90&&t.y<.935&&!fine){ vec2 o=vec2(b.x-b.y,b.z-b.w)*.5; float cr=abs(o.x*(s.y-.5)*1.6+o.y+(m0.b-.5)*.10+(mf.b-.5)*.02); jn=max(jn,.8*sat((.0018-cr)/max(px,.001)+.5)*min(1.,.005/max(px,1e-4))); }
    alb=mix(alb,vec3(.050,.046,.039)*(.7+.6*mf.b),jn*.88); un=(t-.5)*(fine?.012:.030); gap=jn; still=fine?.5:.30; rough=mix(lp.z,lp.w,n.b)*(1.-.0*jn);
    if(dist<24.&&!fine){ vec2 q=P*3.3, c=floor(q), r=h22(c+9.1); float g=.030+.045*r.x; g=smoothstep(g+px*3.3,g-px*2.,length(q-c-.2-r.yx*.6))*step(.52,h21(c*1.7+5.))*smoothstep(24.,12.,dist); alb=mix(alb,mix(vec3(.062),vec3(.21,.20,.185),step(.6,r.y)),g*.62); nx*=1.-.8*g; }
  } else if(studs){ /* blister paving at a crossing */
    vec4 lp=uLayer[${LAYER['stone-smooth']}]; vec2 ux=dFdx(vUv)*lp.x*uKeen, uy=dFdy(vUv)*lp.x*uKeen; held(lp.y,ux,uy); vec3 at=vec3(vUv*lp.x,${LAYER['stone-smooth']}.); vec4 A=textureGrad(tAlb,at,ux,uy); a=A.rgb; n=relief(textureGrad(tNrh,at,ux,uy),A.a); vec2 u=vUv/.4, c=floor(u), b=(fract(u*6.)-.5)*.0667, j=(.5-abs(fract(u)-.5))*.4; float r=length(b), d=min(j.x,j.y), f=smoothstep(.02,.006,px), jn=sat((.003-d)/max(px,.0015)+.5)*min(1.,.007/max(px,1e-4));
    float ring=smoothstep(.0115,.0140,r)*smoothstep(.0185,.0160,r); nx=(n.rg*2.-1.)*.5+b/max(r,1e-4)*ring*.85*f; alb=a*vCol.rgb*(.80+.36*h21(c+.3))*(.84+.30*m1.g)*(.88+.24*mf.b)*mix(1.,.70+.52*smoothstep(.0190+px*.4,.0135-px*.2,r),f); alb=mix(alb,vec3(.05,.045,.04),jn*.85); still=.3; rough=.7;
  } else if(L==${LAYER.kerb}){ /* a strip of granite, cut into stones with a dark joint between them */
    vec4 lp=uLayer[L]; float id=floor(vUv.x/${STONE}), f=vUv.x-id*${STONE}, r=h11(id*.37+2.), e=min(f,${STONE}-f), jn=sat((.004-e)/max(px,.0015)+.5)*min(1.,.008/max(px,1e-4)); vec2 ux=dFdx(vUv)*lp.x*uKeen, uy=dFdy(vUv)*lp.x*uKeen; held(lp.y,ux,uy); vec3 q=vec3(vec2(f+1.5*r,vUv.y)*lp.x,float(L)); vec4 A=textureGrad(tAlb,q,ux,uy); a=A.rgb; n=relief(textureGrad(tNrh,q,ux,uy),A.a); nx=n.rg*2.-1.;
    float k=.66+.36*r; alb=a*vec3(k,k*(.985+.02*r),k*(.97+.03*r))*(.80+.36*m1.g)*(.88+.24*m0.b)*mix(1.,.2,jn); rough=mix(lp.z,lp.w,n.b); still=.35;
  } else if(wat){ /* river, pond or dock: silt below, and a skin of small waves that lie down with distance */
    vec2 o=uTime*vec2(.055,-.034); n=vec4(.5); alb=vCol.rgb*(.86+.28*m1.g); vec2 a1=texture(tMacro,P*.83+o*2.6).rg-.5, a2=texture(tMacro,P.yx*.27-o*1.1+.4).gb-.5, a3=texture(tMacro,P*.021+o*.12+.7).rg-.5; un=a1*.52+a2*.34+a3*.08; nx=un; rough=.3; still=1.; porous=1.;
  } else { vec4 lp=uLayer[L]; vec2 uv=vUv*lp.x, ux=dFdx(uv)*uKeen, uy=dFdy(uv)*uKeen; held(lp.y,ux,uy); if(setts){ /* any row of the picture, begun anywhere */ float y=uv.y*20., row=floor(y); vec2 r=h22(vec2(row+.5,3.7)); uv=vec2(uv.x+r.y,(y-row+floor(r.x*20.))/20.); } vec3 q=vec3(uv,float(L)); vec4 A=textureGrad(tAlb,q,ux,uy); a=A.rgb; n=relief(textureGrad(tNrh,q,ux,uy),A.a); nx=n.rg*2.-1.; alb=a*vCol.rgb*(.80+.36*m1.g)*(.88+.24*m0.b); if(L==${LAYER.grass}) porous=0.; rough=mix(lp.z,lp.w,n.b); still=.1; }
  float ph=0., mk=0.; /* how much photograph there is, and whether it shows paint */
  if(seen&&tar&&!iron||seen&&way){ vec2 t=trusted(P); float s=lk*${FLOOR_BLOCK}.; vec2 u=lat+fract(P/${FLOOR_BLOCK}.)*s;
    if(t.y>0.&&t.x<1.&&tar){ float e=8./${FLOOR_PAGE}.; vec3 c=textureLod(tFloor,vec3(clamp(u,lat+e,lat+s-e),lay),lk<${(FLOOR_PIXELS / FLOOR_BLOCK / FLOOR_PAGE * .75).toFixed(8)}?4.:5.).rgb; float l=max(lum(c),.01); c=mix(vec3(l),c,.35)*clamp(l,.09,.17)/l*mix(1.,.56,sat(uWet*1.15)); /* what lies beyond the kerb in the picture may be the foot of a house */ alb=mix(alb,c*clamp(mix(1.,lum(alb)/mix(.130,.073,sat(uWet*1.15)),.55),.6,1.5),t.y*lon*.92); } /* the drawn road beside it takes its tone */
    if(way&&t.x>0.){ float g=lk*(1.+lsoft); vec3 c=max(textureGrad(tFloor,vec3(u,lay),Dx*g,Dy*g).rgb,vec3(.006)); float l=lum(c); vec3 of=abs(c/l-1.); float yel=smoothstep(.05,.17,(min(c.r,c.g)-c.b)/l)*smoothstep(.145,.20,l); vec3 wide=textureLod(tFloor,vec3(clamp(u,lat+8./${FLOOR_PAGE}.,lat+s-8./${FLOOR_PAGE}.),lay),lk<${(FLOOR_PIXELS / FLOOR_BLOCK / FLOOR_PAGE * .75).toFixed(8)}?4.:5.).rgb; float wl=max(lum(wide),.01); vec3 plain=mix(vec3(.99,1.,1.01),wide/wl,smoothstep(.02,.09,(wide.r-max(wide.g,wide.b))/wl)); c=max(mix(l*plain,c,max(smoothstep(.10,.34,max(of.r,of.b)),yel)*(1.+.35*yel))*mix(vec3(1.),vec3(1.05,1.,.92),yel),vec3(.004)); /* packing leaves stains of violet and green in the greys, never yellow; brick is far beyond them, and what is red over a metre and more, a faded cycle or bus lane, keeps that hue. A yellow line, thin as it is, has lost some of its colour to the grey beside it */
      /* close up the edge of a letter is a blur, where real paint breaks off along the stones: share the grey between bare road and paint, stone by stone, so that the average stays */
      if(dist<15.&&!setts){ float lb=lum(textureLod(tFloor,vec3(u,lay),lk<${(FLOOR_PIXELS / FLOOR_BLOCK / FLOOR_PAGE * .75).toFixed(8)}?1.6:2.6).rgb), e=.5+(n.b-.5)*.9+(mf.b-.5)*.8, q=smoothstep(e-.17,e+.17,sat((l-.135)/.27)), to=mix(min(l,.135),max(l,.405),q); c*=mix(1.,to/l,smoothstep(15.,6.,dist)*sat(abs(l-lb)*12.+smoothstep(.26,.36,l)-.12)); l=lum(c); }
      ph=smoothstep(.0,1.,t.x)*lon; mk=smoothstep(.20,.32,max(l,(c.r-c.b)*1.6))*(setts?0.:1.);
      /* it is soft close up: the stones of the drawn road go on top as a gentle factor */
      float fine=smoothstep(26.,4.,dist); c*=1.+clamp((stone-1.)*mix(.42,.70,smoothstep(10.,3.,dist))+(n.b-.5)*.22+(mf.b-.5)*.20,-.36,.50)*mix(.3,1.,fine)*(1.-.45*mk);
      c*=mix(1.,.56,sat(uWet*1.15)*(1.-mk)); alb=mix(alb,c,ph); mk*=ph; nx*=1.-.45*mk; rough=mix(rough,.55,mk); grip=mix(grip,.45,mk); still=max(still,.30*mk); }
  }
  float h=n.b, far=smoothstep(60.,8.,dist); alb*=1.-mix(.16,.48,road)*gut*smoothstep(.2,.7,m0.g+.2)*(1.-ph);
  if(paint){ /* thermoplastic: chipped along the stones, thin at the edges and under the wheels. Where it is gone the road shows. */
    float wear=vExt.x/255., e=min(vUv.x,1.-vUv.x)*vExt.y/200., w=min(wear*(.45+.75*track)*(.55+.9*m1.g),.85), th=mix(.10,.50,w)+.30*smoothstep(.010,0.,e)*(.4+wear), k=.42*h+.38*mf.b+.20*m0.b, cv=smoothstep(th-.09,th+.07,k); if(cv<.03) discard;
    vec3 pc=vCol.rgb*(.66+.40*mf.b)*(.84+.24*m0.g)*(1.-.30*wear); alb=mix(alb,pc,cv); nx*=mix(1.,.40,cv); un*=.6; rough=mix(rough,.52,cv); grip=mix(1.,.45,cv); still=max(still,.35*cv);
  }
  if(print){ vec4 p=texture(tPrint,vUv); if(p.a<.5) discard; vec2 e=vec2(1./2048.,0.); float g=p.g;
    if(iron){ vec2 dg=vec2(texture(tPrint,vUv+e.xy).g-g,texture(tPrint,vUv+e.yx).g-g); alb=vec3(.075,.070,.066)*(.5+.9*g)*(.8+.4*mf.b); nx=-dg*2.6; un=vec2(0.); rough=.42; h=g; still=.4; }
    else { float cv=smoothstep(.27,.42,.42*h+.38*mf.b+.20*m0.b); if(cv<.03) discard; alb=mix(alb,p.rgb*.70*(.66+.40*mf.b),cv); nx*=mix(1.,.4,cv); rough=.55; grip=.5; } }
  if(dist<30.&&!iron){ float fall=sat(smoothstep(10.2,10.9,uMonth)*smoothstep(13.,12.,uMonth)*.55+max(uFallen-.12,0.)*1.2), lie=gut*mix(.45,1.,road); vec2 tp; vec4 b=bits(P,fall*(.05+.62*lie)*smoothstep(.25,.8,m1.g+.25*lie),.012+.10*lie*smoothstep(.4,.8,m0.g),px,tp); b.a*=smoothstep(30.,16.,dist); if(b.a>.01){ alb=mix(alb,b.rgb,b.a); nx=mix(nx,tp,b.a); rough=mix(rough,.6,b.a); grip=mix(grip,.7,b.a); } }
  /* frame of the surface, and its normals: as lit, as seen in the film, and with every stone standing proud */
  vec2 uB=tar&&!iron?P:vUv, cx=dFdx(uB), cy=dFdy(uB); vec3 q2=cross(dFdy(vW),Ng), q1=cross(Ng,dFdx(vW)), T=q2*cx.x+q1*cy.x, B=q2*cx.y+q1*cy.y; float tl=max(dot(T,T),dot(B,B)); if(tl<1e-20){ T=B=vec3(0.); } else { tl=inversesqrt(tl); T*=tl; B*=tl; } nx*=far;
  vec3 N=normalize(Ng+T*nx.x+B*nx.y);
  float open=wat?1.:roofless(vis); /* under a bridge only what the wheels carry in is wet */ float film=wat?1.:uWet*porous*mix(.16+.34*track,1.,open); if(uSnow>.01&&!wat){ float s=open*smoothstep(.1,.5,uSnow*1.2+(m0.b-.5)*.5-road*.55*smoothstep(.3,2.,kerb));
    /* the Thames is the plain layer on the ground mesh, and snow dissolves in moving water; wheels leave prints (setpieces/tracks.ts) */
    if(L==${LAYER.plain}) s=0.; vec2 tyres=(P-uOrigin)*${1 / SNOWY}; if(all(greaterThan(tyres,vec2(0.)))&&all(lessThan(tyres,vec2(1.)))){ float worn=texture2D(uTracks,tyres).r; s*=1.-.94*worn; film=max(film,worn*.55); }
    alb=mix(alb,vec3(.78,.81,.86)*(.85+.2*m0.b),s); film*=1.-s; porous*=1.-s; rough=mix(rough,.85,s); N=normalize(mix(N,Ng,s*.8)); nx*=1.-.8*s; }
  /* standing water: the gutters, then dips and wheel tracks */
  float hol=.6*textureLod(tMacro,P*.052+.13,3.6).g+.4*textureLod(tMacro,P*.17+.41,3.8).g, thr=mix(1.02,.70,uPuddle), pud=smoothstep(thr-.02,thr+.075,hol*mix(.93,1.,road)+.12*track+.42*run*(.55+.8*m0.g)-(h-.5)*.09)*porous*open*step(.02,uPuddle); if(wat) pud=0.; if(setts) pud=max(pud,smoothstep(.42,.2,h)*uPuddle*1.1*porous*open);
  if(!wat) alb*=mix(1.,mix(1.,mix(.62,.30,road),grip),film)*(1.-.35*pud)*(1.-.22*film*uEcho*uLampsOn); /* where there is no mirror the shine is weaker, so the ground under it is darker */
  float res=smoothstep(.016,.003,px), sig=mix(.30,mix(mix(.14,.085,res),.045,still),film); sig=mix(sig,.008+.022*uRain,pud);
  vec2 nw=wat?un:(nx*mix(.62,.34,still)+un)*(1.-.97*pud); if(wat) sig=mix(.20,.34,smoothstep(10.,200.,dist))+.05*uRain; if(uRain>.02&&dist<26.&&pud>.01){ vec2 rp=ripples(P)*uRain*smoothstep(26.,8.,dist)*.44*pud*film; nw+=vec2(dot(T,vec3(rp.x,0.,rp.y)),dot(B,vec3(rp.x,0.,rp.y))); }
  vec3 Nw=normalize(Ng+T*nw.x+B*nw.y), Ns=normalize(Ng+(T*nx.x+B*nx.y)*1.9);
  /* light */
  vec3 I=skyLight(N,vis)*ao+bounce(N,vis)*ao; Wet s=lampsOn(vW,N,normalize(Ng+Nw),Ns,V,mix(.36,mix(.19,.13,still),film),.17); vec3 dd=s.d, sv=vec3(0.); vehicleLamps(vW,N,V,mix(.55,.36,film),dd,sv); if(film>.1) sv+=streaks(vW,Nw.xz)*film*film*.017*(.45+1.1*smoothstep(.25,.75,h));
  vec3 spill=wm.rgb*wm.rgb*6.*uSpillK*uWhite*(.55+.45*max(dot(N,Ng),0.)); I+=s.a*.05*ao+shopGlow(vW)*.08*ao;
  float dry=1.-film; vec3 sp=s.s*mix(.10,.68*(1.-.42*pud),film)+s.g*(1.-.7*pud)*mix(.05,.60,film)+sv*mix(.35,1.3,film);
  vec3 sunE=vec3(0.); float nl=dot(N,uSunDir); if(nl>0.){ float sh=sunShadow(vW,Ng); sunE=uSun*nl*sh; vec3 H=normalize(uSunDir+V); sp+=uSun*nl*sh*ggx(max(dot(N,H),0.),mix(max(rough*rough,.05),.06,film))*.05*(.35+film); }
  vec3 dif=alb*(I+dd+spill+sunE);
  /* the street in the water film: average Fresnel of a rough surface, less where stones stand out of the water */
  float nv=max(dot(normalize(Ng+Nw),V),.015), F=.02+.98*pow(1.-nv,5.*exp(-2.69*sig))/(1.+22.7*pow(sig,1.5)), keep=mix(.12*(1.-rough),mix((.98+.20*still)*mix(1.,.48+1.04*smoothstep(.22,.80,h),res)*(1.-.7*gap),1.,pud),film); vec3 R=reflect(-V,Nw), refl;
  if(wat) R.y=max(abs(R.y),.10); if(uReflOn>.5){ R.y=abs(R.y); refl=reflectAt(vW,R,4.+dist*.32,sig*6.6+(h-.5)*.22*(1.-pud)*res); } else { refl=mirrored(vW,R,vis); if(uEcho>.5&&!wat&&film>.05) refl+=max(echo(vW,vec3(R.x,abs(R.y),R.z),1.-pud)*mix(2.4,1.,smoothstep(.08,.40,F))-refl,vec3(0.))*uLampsOn*open; }
  vec3 c=dif+refl*F*keep+sp;
  float amb=lum(I)/max(lum(I+dd+spill+sunE),1e-5), rs=lum(refl*F*keep)/max(lum(c),1e-5);
  gl_FragColor=vec4(c,amb*(1.-rs));
}`;
