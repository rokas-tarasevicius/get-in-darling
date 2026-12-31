import { ROOMS } from '../city/build/stuff';
import { K, LAYER, ON } from '../city/kit/mats';
import { GRID } from './shared';
import { PATCHES, SHADE_AT } from '../city/build/worn';

/** Rooms behind glass, for whoever has `tRooms`, `uRoomLeast` and `held`. */
export const G_ROOM = /* glsl */ `
/** Where a ray into a room lands in the room's picture, whose middle half is the back wall. p: metres from the room's lower left corner on the glass, d: direction, z inwards, w: 0 side wall, 1 floor or ceiling, 2 back wall. Rooms wider than mw show the picture again, mirrored, instead of stretching it. */
vec2 roomUv(vec2 p, vec3 d, vec2 wh, float mw, float deep, int w){
  float t=w==0?(d.x>0.?wh.x-p.x:p.x)/max(abs(d.x),1e-4):w==1?(d.y>0.?wh.y-p.y:p.y)/max(abs(d.y),1e-4):deep/max(d.z,.03);
  vec3 h=vec3(p,0.)+vec3(d.xy,max(d.z,.03))*t; float z=h.z/deep, y=h.y/wh.y*2.-1., m=h.x/mw, i=floor(m), f=m-i; if(mod(i,2.)>.5) f=1.-f;
  /* a side wall seen from the pavement is seen square on, so give it the detail of a back wall instead of the squeezed edge of the picture */
  if(w==0) return vec2(.25+.5*(d.x>0.?z:1.-z),y*.25+.5);
  return vec2(f*2.-1.,y)/(1.+z)*.5+.5;
}
/** The room itself. The neighbouring rays are followed to the same wall, so the picture is filtered by how it lies there and stays sharp along a street. blur above 0 picks a soft level instead, for frosted and misted glass. */
vec3 roomAt(vec2 p, vec3 d, vec2 wh, float mw, float deep, float layer, float blur){
  float tx=(d.x>0.?wh.x-p.x:p.x)/max(abs(d.x),1e-4), ty=(d.y>0.?wh.y-p.y:p.y)/max(abs(d.y),1e-4), tz=deep/max(d.z,.03); int w=tz<=tx&&tz<=ty?2:tx<ty?0:1; float sh=w==0?.82:1.;
  float RS=float(textureSize(tRooms,0).x); vec2 uv=roomUv(p,d,wh,mw,deep,w); float least=uRoomLeast[int(layer+.5)]; if(blur>0.) return textureLod(tRooms,vec3(uv,layer),max(blur+log2(RS/512.),log2(RS*least))).rgb*sh;
  vec2 a=roomUv(p+dFdx(p),d+dFdx(d),wh,mw,deep,w)-uv, b=roomUv(p+dFdy(p),d+dFdy(d),wh,mw,deep,w)-uv; a*=min(1.,.05/max(length(a),1e-5)); b*=min(1.,.05/max(length(b),1e-5)); held(least,a,b);
  vec3 c=textureGrad(tRooms,vec3(uv,layer),a,b).rgb; float l=max(0.,log2(max(min(length(a),length(b)),1e-5)*RS));
  return max(vec3(0.),c+(c-textureLod(tRooms,vec3(uv,layer),l+2.2).rgb)*.4)*sh;
}
`;
/** What a window mirrors, for whoever has `mirrored`. */
export const G_ACROSS = /* glsl */ `
/** What the glass shows of the other side of the street: lit shops at the foot (coloured by the light that is really there), storeys of windows, roofs against the sky. */
vec3 across(vec3 P, vec3 R, vec3 G, vec4 vis){
  vec3 c=mirrored(P,R,vis); float q=dot(R,G); if(q<.03) return c; float t=min(11./q,90.); vec3 H=P+R*t; float a=dot(H.xz,vec2(G.z,-G.x)), y=above(P)+R.y*t, w=clamp(t*.0035,.03,.5);
  /* the height of the roofs over there, from how much sky the middle of the street sees: a canyon as deep as it is wide leaves about a third */
  float a0=max(textureLod(tVis,vec3((P.xz+G.xz*5.5)*${(1 / GRID.span).toFixed(10)},((P.y-above(P)+2.)/${GRID.visStep}.+.5)/${GRID.visY}.),0.).a,.07), k=h11(floor(a/6.7)+7.), roof=3.4*pow(a0,-1.15)*(.86+.3*k), wall=1.-smoothstep(roof-.4,roof+.4,y); if(y<0.) return c*.7;
  vec3 far=uAmbSide*vis.a*.36*mix(vec3(1.),mix(vec3(1.05,.92,.82),vec3(1.7,1.66,1.55),step(.62,k)),1.-uLampsOn)+uSun*.035+shopGlow(P+R*6.)*.34*exp(-max(R.y,0.)*3.)+vec3(1.,.72,.44)*uLampK*.0012*exp(-max(R.y,0.)*2.); c=mix(skyApprox(vec3(R.x,max(R.y,.05),R.z))*mix(vec3(1.),vec3(1.22,1.33,1.45),1.-uLampsOn),far,wall);
  float up=step(3.7,y), bay=mix(4.4,2.5,up), hi=mix(3.7,3.2,up), i=floor(a/bay), fx=a-i*bay, yy=up>.5?mod(y-3.7,hi):y, fl=up>.5?floor((y-3.7)/hi)+1.:0.; vec2 r=h22(vec2(i,fl)+floor(G.xz*9.));
  vec2 lo=mix(vec2(.3,.55),vec2(.72,.8),up), hh=mix(vec2(4.1,2.95),vec2(1.78,2.55),up); float in_=smoothstep(lo.x-w,lo.x+w,fx)*smoothstep(hh.x+w,hh.x-w,fx)*smoothstep(lo.y-w,lo.y+w,yy)*smoothstep(hh.y+w,hh.y-w,yy);
  vec3 e=textureLod(tWorld,(H.xz-G.xz*2.)*${(1 / GRID.span).toFixed(10)},2.).rgb; e*=e*6.*uSpillK*uWhite; float bar=smoothstep(w,w*2.+.03,abs(fract(fx/1.27)-.5)*1.27);
  vec3 glass=mix(e*(.9+.8*r.x)*mix(.4,1.,bar),vec3(1.,.80,.58)*uWhite*uRoomK*(.05+.11*r.y)*step(r.x,.16)*uLampsOn,up)+uAmbSide*.10; vec3 brick=c*(.78+.5*h11(floor(a/7.3)+3.));
  return mix(c,mix(brick,glass,in_),wall);
}
`;

/** Everything that stands up: walls, windows with rooms, shops, signs, prints, lights, screens. Trees have their own: `glsl-tree.ts`. */
export const FRAG_CITY = /* glsl */ `
uniform sampler2DArray tRooms, tText; uniform sampler2D tPrint, tScreen; uniform float uEcho, uRoomLeast[${ROOMS}]; uniform vec4 uBrass;
${G_ROOM}${G_ACROSS}/** Light from a row of swan-neck lamps on the board below them. u: along the board in lamp spacings, t: 0 at the foot of the board, 1 at the top. */
float swan(float u, float t){ float s=0.; for(int i=-1;i<=1;i++){ vec3 l=vec3((fract(u)-.5-float(i))*1.3,-.30-(1.-t)*.46,-.40); float d2=dot(l,l), d=sqrt(d2); s+=smoothstep(.72,.95,dot(l/d,vec3(0.,-.81,-.586)))*.40/(d2*d); } return s*.62; }
#ifndef LEAF
uniform sampler2DArray tSkin; uniform highp sampler2D tWorn;
/**
 * The photograph a measured wall wears, at this point of it: its colour, and how much of it there is. The point is taken straight along the wall's own direction
 * to the front's measured metres, so whatever stands out or back finds its own place in the picture. look: which way the wall faces.
 */
vec4 worn(int id, vec3 P, vec3 gx, vec3 gy, out vec3 look){
  ivec2 c=ivec2((id&15)*32,id>>4); vec4 a=texelFetch(tWorn,c,0), b=texelFetch(tWorn,c+ivec2(1,0),0), m=texelFetch(tWorn,c+ivec2(2,0),0), o=vec4(0.); look=vec3(-b.y,0.,b.x); if(m.x<.004) return o;
  vec2 p=vec2(dot(P.xz-a.xy,b.xy)*a.w+b.z,P.y-a.z), dx=vec2(dot(gx.xz,b.xy)*a.w,-gx.y), dy=vec2(dot(gy.xz,b.xy)*a.w,-gy.y); int n=int(b.w+.5), top=int(m.y+.5), foot=int(m.z+.5), hoods=int(m.w+.5);
  /* behind an awning the photograph shows the awning: what lies there stays drawn */
  float z=dot(P.xz-a.xy,look.xz); for(int i=0;i<4;i++){ if(i>=hoods) break; vec4 h=texelFetch(tWorn,c+ivec2(${SHADE_AT}+i*2,0),0), k=texelFetch(tWorn,c+ivec2(${SHADE_AT + 1}+i*2,0),0); float fall=(h.z-p.y)/max(h.w,.01); if(p.x>h.x-.05&&p.x<h.y+.05&&fall>.12&&p.y>h.z-h.w-k.y-.02&&z<min(fall,1.)*k.x-.22) return o; }
  for(int i=0;i<${PATCHES};i++){ if(i>=n||o.a>.995) break; vec4 r=texelFetch(tWorn,c+ivec2(3+i*2,0),0), q=texelFetch(tWorn,c+ivec2(4+i*2,0),0); if(q.x<-.5||p.x<r.x-.004||p.x>r.z+.004||p.y<r.y||p.y>r.w) continue;
    float w=1.-o.a; if(((top>>i)&1)==1) w*=sat((r.w-p.y)/.3); if(((foot>>i)&1)==1) w*=sat((p.y-r.y)/.25); if(((top>>(i+${PATCHES}))&1)==1) w*=sat((p.x-r.x)/.25); if(((foot>>(i+${PATCHES}))&1)==1) w*=sat((r.z-p.x)/.25); vec2 u=q.yz+vec2(clamp(p.x,r.x,r.z)-r.x,r.w-p.y)*q.w; o+=vec4(textureGrad(tSkin,vec3(u,q.x),dx*q.w,dy*q.w).rgb,1.)*w; }
  return vec4(max(o.rgb/max(o.a,1e-3),vec3(.006)),o.a*m.x);
}
#endif
/** Quality low has the bare windows of simple houses close by, and in the rain they shone through the fog at the end of a street. */
float drowned(float dist){ return 1.-.85*uEcho*sat(uRain*2.)*smoothstep(50.,150.,dist); }
float line(float d, float half_, float px){ return sat((half_-d)/px+.5)*min(1.,2.*half_/px+.15); }

void main(){
  int L=int(vMat.x+.5);
  vec3 N=normalize(vN); vec3 toCam=uCam-vW; float dist=length(toCam); vec3 V=toCam/dist;
  /* level-of-detail fades: a dither that the temporal pass averages. Furniture (9) carries its own, negative for the level that is leaving */
  if(uPass==0){ float d=fract(ign(gl_FragCoord.xy)+uJit); if(uLodKind<4.?d>=vMis.z||d<vMis.w:uLodKind>8.5&&(vMis.z>=0.?d>=vMis.z:d<-vMis.z)) discard; } else if(uLodKind>8.5&&abs(vMis.z)<.5) discard;
  if(dot(N,V)<0.) N=-N;
  vec3 Ng=N, alb=vCol.rgb, emi=vec3(0.); float ao=vCol.a, rough=.6, metal=vMat.z/255., f0=.04; float mirror=0.; vec3 mirrorC=vec3(0.);
  float hour=vMis.x; bool hq=uPass==0; vec4 sk=vec4(0.), side=vec4(0.); /* the photograph here, and for a face that looks along the street its colour round about */
  #ifndef LEAF
  vec3 gX=dFdx(vW), gY=dFdy(vW); if(vSkin.x>.5){ int part=int(vSkin.y+.5); vec3 look; if(part<2){ sk=worn(int(vSkin.x+.5),vW,gX,gY,look); float f=dot(Ng,look); if(f<.3){ side=worn(int(vSkin.x+.5),vW,gX*8.,gY*8.,look); side.a*=1.-smoothstep(.12,.3,f); } sk.a*=smoothstep(.12,.3,f); }
    if(part==1){ /* the photographed shop window in front of the drawn one: there by day, gone when its lamps are on */ float d=sk.a*(1.-smoothstep(.42,.8,uLampsOn)); if(fract(ign(gl_FragCoord.xy)*1.31+uJit)>=d) discard; } }
  #endif
  vec4 vis=skyVis(vW,Ng);
  vec4 mac=texture(tMacro,abs(Ng.y)>.7?vW.xz*.125:vUv*.125);
  float px=max(length(dFdx(vUv)),length(dFdy(vUv)));

  if(L<200){
    vec4 lp=uLayer[L]; vec2 uv=vUv*lp.x, gx=dFdx(uv)*uKeen, gy=dFdy(uv)*uKeen, at=uv; held(lp.y,gx,gy); float dirt=vMat.w/255.;
    /* no wall repeats: bricks have courses of their own, plaster and stone begin somewhere else on every house */
    if(L>=${LAYER['brick-stock']}&&L<=${LAYER['brick-modern']})at=courses(uv,vMis.y);
    else if(L==${LAYER.stucco}||L==${LAYER['stone-ashlar']}||L==${LAYER['stone-smooth']}||L==${LAYER.concrete}) at+=fract(vMis.y*vec2(7.3,13.7));
    vec3 q=vec3(at,float(L)); vec4 A=textureGrad(tAlb,q,gx,gy); vec3 a=A.rgb; float h=.5; if(L==${LAYER['brick-stock']}||L==${LAYER['brick-dark']}) a=mix(L==${LAYER['brick-stock']}?vec3(.209,.167,.114):vec3(.049,.040,.029),a,.8); /* the recipe has a few more light and dark bricks than most London walls do */
    if(L==${LAYER['stone-ashlar']}||L==${LAYER['stone-smooth']}) a+=((L==${LAYER['stone-ashlar']}?vec3(.534,.503,.433):vec3(.545,.515,.442))-textureLod(tAlb,q,uAvg).rgb)*.72; /* and our stone has clouds the size of a hand to a metre: keep the grain and the joints */
    if(hq){ vec4 n=relief(textureGrad(tNrh,q,gx,gy),A.a); h=n.b; rough=mix(lp.z,lp.w,h)*vMat.y/128.; float far=smoothstep(60.,14.,dist); N=bumped(N,uv,(n.rg*2.-1.)*(.35+.65*far)); bool joints=L>=${LAYER['brick-stock']}&&L<=${LAYER['brick-modern']}||L==${LAYER['stone-ashlar']}||L==${LAYER['tiles-glazed']}||L==${LAYER['metal-shutter']}; ao*=mix(1.,.55+.45*smoothstep(.0,.45,h),(joints?.7:.08)*far); } /* only where there are joints: on plaster the same thing draws clouds */
    else rough=lp.w*vMat.y/128.;
    alb*=a;
    /* channelled and rusticated stone: deep joints between the courses, upright ones too where it is cut into single blocks. The upper edge of a block looks up into the light, the lower one down into the dark */
    if(vExt.y<127.5&&vExt.z+vExt.w>.5&&abs(Ng.y)<.5){
      float c=(floor(vExt.z+.5)*256.+floor(vExt.w+.5))/8192., y=vUv.y/c, row=floor(y), fy=y-row, dy=min(fy,1.-fy)*c, dx=9., sx=1.; if(vExt.y>1.5){ float b=c*2.2, fx=fract(vUv.x/b+.5*mod(row,2.)); dx=min(fx,1.-fx)*b; sx=fx<.5?-1.:1.; }
      float w=clamp(c*.09,.022,.05), e=min(dx,dy), j=smoothstep(w+px*.6,max(0.,w*.5-px*.6),e)*min(1.,2.2*w/px), t=smoothstep(w,w*.8,e)*smoothstep(w*2.,w*.4,px);
      if(hq&&t>0.) N=normalize(mix(N,normalize(Ng*.75+(dy<dx?vec3(0.,fy<.5?-1.:1.,0.):vec3(Ng.z,0.,-Ng.x)*sx)),t)); ao*=1.-.62*j*smoothstep(w*1.1,0.,e*(1.-sat(px/w*.5))); alb*=1.-.22*j;
    }
    /* age: soot in clouds, drips down the wall, a dirty splash band at the foot */
    float wall=1.-smoothstep(.3,.8,abs(Ng.y)); float big=texture(tMacro,(vUv+vec2(vMis.y*7.,0.))*.031).g;
    float streak=smoothstep(.40,.82,texture(tMacro,vec2(vUv.x*.17+vMis.y*3.,vUv.y*.028)).r)*(.6+.4*mac.g); if(L>=${LAYER['wood-paint']}&&L<=${LAYER['metal-panel']}) streak*=.3; float soot=dirt*(.16+.15*smoothstep(.45,1.,big)+wall*.75*streak*dirt+.25*mac.g*mac.g*(1.-wall));
    alb*=mix(vec3(1.),vec3(.32,.315,.31),sat(soot)); alb*=.965+.07*mac.b;
    ao*=mix(1.,.8,sat(soot)*.5);
    rough=clamp(rough+soot*.15,.05,1.);
    /* a wall that wears its photograph: the drawing keeps its shape, its shine and a little grain from close by. Soot, joints and shade are in the picture already */
    if(sk.a>0.){ float fine=smoothstep(16.,3.,dist), gr=(texture(tMacro,vUv*vec2(3.3,2.9)).b-.5)+(texture(tMacro,vUv*vec2(9.1,8.3)+.4).g-.5)*.7; alb=mix(alb,sk.rgb*(1.+.20*fine*gr),sk.a); ao=mix(ao,mix(1.,vCol.a,.35),sk.a); N=normalize(mix(N,normalize(Ng+(N-Ng)*.2),sk.a)); metal*=1.-.8*sk.a; }
    if(side.a>0.){ float w=.75*side.a; alb=mix(alb,side.rgb,w); }
    /* rain on it */
    float wetAmt=uWet*mix(.2+.65*smoothstep(.35,.8,mac.r),1.,smoothstep(.3,.8,Ng.y))*(1.-metal); if(L>=${LAYER['wood-paint']}&&L<=${LAYER['metal-panel']}||L==${LAYER['tiles-glazed']}||L==${LAYER.plain}) alb*=mix(1.,.9,wetAmt); else alb*=mix(1.,.62,wetAmt);
    rough=mix(rough,min(rough,.28),wetAmt*.75);
    /* snow */
    float sn=smoothstep(.45,.75,Ng.y+(mac.b-.5)*.3)*smoothstep(0.,.35,uSnow+(mac.g-.5)*.2*uSnow); alb=mix(alb,vec3(.82,.85,.9),sn); rough=mix(rough,.8,sn);
    /* far walls: windows drawn straight on */
    if(vExt.y>127.5&&uLodKind>7.5&&uLodKind<8.5){ vec2 b=vExt.zw/32.; vec2 g=vUv/b, id=floor(g), f=fract(g)-.5; float sh=vMis.y/200.; vec2 hw=vec2(sh*.5,.31); vec2 e=(hw-abs(f))*b; float in_=sat(min(e.x,e.y)/max(px,.02)+.5); in_*=min(1.,1.2-.0*px); float s1=h21(id+vMis.x*1.7), s2=h21(id*1.3+vMis.x); float up=mix(.42,.16,smoothstep(22.,25.5,uHour<12.?uHour+24.:uHour)); if(uHour>5.8&&uHour<12.) up=.3; float lit=step(s1,up*(.2+.8*uLampsOn)); if(id.y<.5) lit=step(s1,.62); vec3 w=mix(vec3(1.,.86,.66),vec3(.88,.97,1.06),step(.72,s2))*uWhite; vec3 gl=uAmbSide*.5*vis.a+lit*w*(.18+.35*s2)*uRoomK*drowned(dist); emi+=gl*in_; alb*=1.-in_*.96; }
    /* architectural floodlight */
    float fl=vExt.x/255.; if(fl>0.) emi+=alb*vec3(1.16,.72,.41)*pow(fl,2.4)*uFloodK*(.95+.10*mac.b);
    if(hq&&(metal>.4||rough<.33)){ mirrorC=mirrored(vW,reflect(-V,N),vis); mirror=1.; }
  }
  else if(L==${K.ROOM}||L==${K.SHOP}){
    /* glass with a room behind it */
    vec3 T=normalize(vec3(Ng.z,0.,-Ng.x)); vec3 d=vec3(-dot(V,T),-V.y,dot(V,Ng)); vec2 p=vUv; float seed=vMat.z/255.;
    /* the brass horn makes the panes ring (setpieces/brass.ts). In every wall's text, whether it can happen to it or not: two texts would be two shaders to make */
    if(uBrass.w>=0.){ float r=distance(vW,uBrass.xyz), t=uBrass.w-r/78.; if(t>0.&&t<.86){ float hit=sin(71.*t)*exp(-5.*t)*(1.-smoothstep(9.,32.,r)); p+=vec2(.041,.022)*hit; d.xy+=vec2(.081,-.055)*hit; N=normalize(N+T*hit*.3); } }
    vec3 inside=vec3(0.); float K=0., lid=0.; vec3 lidC=vec3(0.);
    vec2 pane=vec2(0.);
    if(L==${K.ROOM}){
      vec2 wh=vExt.xy/32.; int fl=int(vMat.w+.5); int cur=fl&7; int cls=(fl>>3)&3; float nx=mod(vExt.z,16.), ny=floor(vExt.z/16.); float sill=vExt.w/64.;
      float s1=h11(seed*91.7+vMis.x*.013+floor(vW.y*.31)*3.1), s2=h11(seed*37.3+s1*7.), s3=h11(seed*53.9+s2*5.);
      /* who is up at this hour */
      float up=cls==0?mix(.62,.05,smoothstep(21.5,26.,uHour<12.?uHour+24.:uHour)):cls==1?mix(.75,.14,smoothstep(17.5,22.,uHour<6.?uHour+24.:uHour)):cls==2?.5:0.; if(uHour>5.8&&uHour<12.) up=cls==0?.35:cls==1?.6:.4;
      up*=.25+.75*uLampsOn; float lit=step(s1,up);
      vec2 rw=vec2(max(wh.x+1.6,3.6),max(sill+wh.y+.35,2.9)); vec2 o=vec2((rw.x-wh.x)*(.25+.5*s2),sill);
      vec3 rc=roomAt(p+o,d,rw,rw.x,rw.x,vMat.y,0.); rc*=rc*.35+.65;
      vec3 warm=mix(vec3(1.,.88,.70),vec3(.86,.97,1.08),step(.78,s3)*step(.5,float(cls)+s2))*uWhite; K=lit*(.55+.9*s2)*drowned(dist);
      inside=rc*warm*K*uRoomK*mix(.16,1.,uLampsOn*uLampsOn)+rc*(uAmbSide*vis.a*.10+uLampK*.0016);
      /* curtains and blinds hang 10 cm in: they slide against the frame as you pass */
      vec2 c=p+d.xy/max(d.z,.15)*.1; float fold=.72+.28*sin(c.x*46.+sin(c.x*13.)*2.)*smoothstep(.02,.006,px); vec3 cloth=mix(vec3(.62,.55,.44),mix(vec3(.42,.12,.10),vec3(.20,.26,.30),step(.5,s3)),step(.6,s2)*.8);
      if(cur==1||cur==2){ float wd=wh.x*(cur==1?.10+.14*s2:.24+.24*s3); lid=max(step(c.x,wd),step(wh.x-wd*(.7+.6*s1),c.x)); lidC=cloth*fold; }
      else if(cur==3){ float y=wh.y*(1.-(.25+.6*s2)); lid=step(y,c.y); lidC=vec3(.72,.68,.58)*(.92+.08*fold); }
      else if(cur==4){ float sl=smoothstep(.02,.004,px); float s=fract(c.y*22.); lid=step(wh.y*s3*.6,c.y)*mix(.72,smoothstep(.28,.34,s),sl); lidC=vec3(.70,.70,.66)*(.6+.4*mix(.7,s,sl)); }
      else if(cur==5){ lid=.72*step(c.y,wh.y*(s2>.4?.52:1.)); lidC=vec3(.78,.77,.72)*(.85+.15*fold); }
      else if(cur==6){ lid=1.; lidC=cloth*fold; }
      vec3 glow=lidC*(vec3(1.,.82,.58)*uWhite*K*uRoomK*.34*mix(.16,1.,uLampsOn*uLampsOn)+uAmbSide*vis.a*.34+uLampK*.002); inside=mix(inside,glow,lid);
      /* the frame, when it is not real geometry */
      if(vMis.x>.5){
        float w2=vMis.x>1.5?.028:.034; vec2 g=p/wh*vec2(nx,ny), f=abs(fract(g+.5)-.5)*wh/vec2(nx,ny); float e=min(min(p.x,wh.x-p.x),min(p.y,wh.y-p.y));
        float fr=max(line(e,.055,px),max(line(f.x,.011,px),line(f.y,.011,px))); if(vMis.x<1.5) fr=max(fr,line(abs(p.y-wh.y*.5),w2,px));
        float shade=smoothstep(0.,.16,wh.y-p.y)*.55+.45; pane=floor(g); alb=vCol.rgb*.8*shade; ao*=shade; rough=.5;
        vec3 ga=inside; if(fr>.003){ inside=mix(ga,vec3(0.),fr); alb*=fr; } else alb=vec3(0.);
      } else { alb=vec3(0.); pane=floor(clamp(p/wh,0.,.999)*max(vec2(nx,ny),1.)); } /* its real panes: made-up smaller ones cut what a big sheet of glass mirrors into blotches */
    } else {
      /* flags: 1 roller shutter when closed, 2 cafe (mist on the glass), 4 a thing in the window, 8 etched pub glass, 16 cool light, 32 the picture stands 62 cm behind the glass, 64 nothing but the shutter, 2 and 8 together an open doorway without glass, 128 vCol holds sill height, gain and goods */
      bool on=openAt(vExt.z/8.,vExt.w/8.); int fl=int(vMat.w+.5); K=(on?1.:seed>.12?.42+.5*fract(seed*7.3):.07)*(.85+.4*seed); vec3 lamp=((fl&16)==16?vec3(.90,1.,1.07):vec3(1.,.91,.76))*uWhite; pane=floor(p*.8);
      if((fl&4)==4){ /* goods, fittings and furniture, lit by the shop's own lamps. 2: only when open, 8: only when shut */
        int look=int(vExt.x+.5); float an=vExt.y*.0245436926; vec3 G=vec3(sin(an),0.,cos(an)); alb=vec3(0.);
        if(look==4){ alb=vCol.rgb; rough=.5; lid=1.; }
        else {
          vis=skyVis(vW+G,G); float top=max(N.y,0.), fr=max(dot(N,G),0.), q=K*uRoomK*1.9*mix(.11,1.,uLampsOn*uLampsOn); vec3 H=normalize(V+normalize(G*.6+vec3(0.,1.,0.)));
          if(look==3) inside=vCol.rgb*(K*uRoomK*3.4+1.5*(1.-uLampsOn)*step(.4,K)); /* a bare lamp outshines the day */ else {
            inside=vCol.rgb*vCol.a*(lamp*q*(.08+.50*top+.27*fr)+uAmbSide*vis.a*(.18+.30*fr)+uLampK*.004*(.3+.7*fr));
            if(look>0) inside+=lamp*q*vCol.a*pow(max(dot(N,H),0.),look==2?80.:34.)*(look==2?.9:.35); if(look==2) inside+=vCol.rgb*lamp*q*.35*pow(1.-abs(dot(N,V)),1.5); }
          Ng=G; T=vec3(G.z,0.,-G.x); ao=1.; p=vec2(dot(vW.xz,T.xz),above(vW)); }
      } else if(!on&&(fl&1)==1){ vec3 q=vec3(p,float(${LAYER['metal-shutter']})); vec2 ux=dFdx(p), uy=dFdy(p); held(uLayer[${LAYER['metal-shutter']}].y,ux,uy); vec3 a=textureGrad(tAlb,q,ux,uy).rgb; if(hq){ vec4 n=textureGrad(tNrh,q,ux,uy); N=bumped(N,p,n.ra*2.-1.); } alb=a*.5*(.75+.35*mac.b); lid=1.; rough=.55; }
      else {
        bool ex=(fl&128)==128; vec3 xt=sqrt(vCol.rgb/1.5); float y0=ex?xt.r*1.275:.5, gain=ex?xt.g*4.:1.; alb=vec3(0.);
        vec2 wh=vec2(vExt.x/16.,vExt.y/40.), pg=p-d.xy/max(d.z,.12)*((fl&32)==32?.62:0.); float mw=wh.x/max(1.,floor(wh.x/5.6+.5)), deep=clamp(mw,4.2,6.), q=K*uRoomK*1.9*mix(.085,1.,uLampsOn*uLampsOn)*gain, amb_=uAmbSide.g*vis.a*.06+uLampK*.002;
        vec3 rc=roomAt(p,d,wh,mw,deep,vMat.y,0.); inside=rc*(.55+.75*rc)*q+rc*(.45+1.1*rc)*amb_; if(uLampsOn<.95){ vec3 hot=smoothstep(.74,.97,rc); inside+=lamp*(hot.r+hot.g+hot.b)*.42*(1.-uLampsOn)*step(.4,K); } /* lamps and lit boards are brighter than anything the day puts into a shop */
        /* goods 32 cm behind the glass, for fronts too far away for real ones */
        if(ex&&xt.b>.01&&(fl&32)==0){ vec2 g=p+d.xy/max(d.z,.2)*.32; g.y-=y0; float c=.19, i=floor(g.x/c); vec2 r=h22(vec2(i,seed*91.)), r2=h22(vec2(seed*57.,i)); float hg=(.10+.42*r.y*r.y)*xt.b*2., e=min((mix(.28,.46,r.x)-abs(g.x/c-i-.5))*c,min(hg-g.y,g.y+.02)); vec3 w=mix(vec3(.60,.53,.42),mix(vec3(.42,.10,.07),vec3(.09,.15,.14),step(.5,r2.x)),step(.55,r2.y)); inside=mix(inside,w*(lamp*K*uRoomK*1.5*(.25+.75*sat(g.y/hg))+amb_*2.),.94*sat(e/max(px,.012)+.5)); }
        /* a station: no glass, so daylight falls in and nothing is mirrored */
        bool wide_=(fl&10)==10; if(wide_){ inside=rc*(.6+.5*rc)*(q*.62+uAmbSide*vis.a*.5*(.55+.45*sat(1.-p.y/4.))+uLampK*.003); emi+=inside; lid=1.; }
        /* etched glass across the lower half of a pub window */
        if((fl&8)==8&&!wide_){ float yy=(pg.y-y0)/.95; if(yy<1.){ vec2 c=vec2((fract(pg.x/.56)-.5)*.56,(yy-.5)*.95); float r=length(c), an=atan(c.y,c.x), w=max(px,.004); float cl=max(smoothstep(w,0.,abs(r-.19)-.004),smoothstep(w,-w,r-(.085+.05*cos(8.*an)))); cl=max(cl,max(smoothstep(w,0.,abs(abs(c.x)-.262)-.003),smoothstep(w,0.,abs(abs(c.y)-.44)-.004))); vec3 b=roomAt(p,d,wh,mw,deep,vMat.y,4.6); inside=mix(b*q*.85+vec3(.012)*q+uAmbSide*vis.a*.05,inside,cl*.65); } }
        /* breath on a cafe window in winter: thick at the foot, wiped by runs of water */
        float cold=(fl&2)==2&&!wide_&&on?smoothstep(10.2,11.,uMonth)+1.-smoothstep(3.,4.,uMonth):0.;
        if(cold>0.){ float n=textureLod(tMacro,pg*vec2(.5,.27)+seed,1.).g, run=smoothstep(.55,.72,textureLod(tMacro,vec2(pg.x*1.9+seed*3.,pg.y*.05),0.).r), f=cold*smoothstep(.85+.9*(n-.5),.02,pg.y-y0)*(1.-.6*run); vec3 b=roomAt(p,d,wh,mw,deep,vMat.y,5.2); b=mix(b,vec3(lum(b)),.35); inside=mix(inside,b*q*.8+lamp*q*.02,f*.8); }
        p=pg;
      }
    }
    if(!(L==${K.SHOP}&&lid>.5)){
      /* every old pane sits at its own slight angle, so reflections break up */
      if(hq){ bool shop=L==${K.SHOP}, sheet=!shop&&int(vMat.w+.5)>31; /* tinted glass of an office: large flat sheets, set nearly true */ vec2 wob=textureLod(tMacro,p*.16+seed*5.,4.).rg-.5, j=(h22(pane+seed*31.)-.5)*(shop?.016:sheet?.008:.03)+wob*(shop?.018:.012); vec3 G=normalize(Ng+T*j.x+vec3(0.,j.y,0.)); vec3 R=reflect(-V,G); float F=mix(shop?.10:.23,.07,uLampsOn); F+=(1.-F)*pow(1.-max(dot(G,V),0.),4.6); int gt=shop?0:(int(vMat.w+.5)>>5)&7; vec3 gc=gt==0?vec3(1.):gt==1?vec3(.80,.84,.88):gt==2?vec3(.52,.80,1.10):gt==3?vec3(.62,.98,.86):gt==4?vec3(1.02,.80,.55):gt==5?vec3(.30,.33,.36):gt==6?vec3(1.05,1.10,1.15):vec3(.80,1.05,1.08); if(gt>0){ F=mix(F,1.,mix(gt==6?.55:gt==5?.18:.34,.03,uLampsOn)); inside*=mix(vec3(1.),gc,.8)*(gt==5?.45:.8); } float cover=alb.r+alb.g+alb.b>0.?.35:1.;
        vec3 rf=across(vW,R,Ng,vis); rf*=mix(gc,vec3(1.),.35*uLampsOn); if(uWet>.05&&!(shop&&(int(vMat.w+.5)&4)==4)){ vec2 dp=p*vec2(26.,17.); vec2 ci=floor(dp); vec2 r2=h22(ci+seed*17.); float dr=smoothstep(.28,.05,length(fract(dp)-.5-(r2-.5)*.6)*(1.6-r2.x))*step(.62,r2.y)*smoothstep(.02,.006,px); inside*=1.-.35*dr*uWet; rf+=dr*uWet*(uAmbSide*.2+uLampK*.004); }
        /* city dirt: a grey film, thicker towards the foot and the corners */
        if(shop){ float film=mix(.35,1.,uLampsOn)*(.02+(.015+.035*uLampsOn)*smoothstep(.45,.8,mac.r)+.05*smoothstep(1.1,.2,p.y)); inside=mix(inside,uAmbSide*vis.a*.35+uLampK*.006*vec3(1.,.8,.6)+lum(inside)*.25,film); }
        emi+=(shop?inside*(1.-F)*mix(.85,1.,ao)+rf*F*mix(.12,1.,ao*ao):(inside*(1.-F)+rf*F)*mix(.6,1.,ao))*cover+(1.-cover)*inside; } /* under an awning a window has nothing bright to mirror */
      else emi+=inside;
      emi*=1.-.35*mac.g*.5; rough=.08;
    }
    /* by day the photographed window, curtains and all, with the street in it only at a slant. When the lamps go on the drawn room takes over */
    if(sk.a>0.){ float d=sk.a*(1.-smoothstep(.42,.8,uLampsOn)), s=pow(1.-max(dot(Ng,V),0.),3.); vec3 slant=hq?skyApprox(reflect(-V,Ng))*vis.a*.5*s:vec3(0.); emi=mix(emi,slant,d); alb=mix(alb,sk.rgb*(1.-.5*s),d); ao=mix(ao,1.,d*.7); rough=mix(rough,.4,d); }
  }
  else if(L==${K.TEXT}){
    float ly=vMat.y, k=texture(tText,vec3(vUv,ly)).r; int mode=int(vMat.z+.5), st=int(vMat.w+.5); vec3 bg=vExt.rgb/255.; bg*=bg*1.5; vec3 ink=vCol.rgb; float t=vCol.a;
    bool on=openAt(mod(hour,256.)/8.,floor(hour/256.)/8.); float night=uLampsOn, e=on&&night>.01?night*uEmitK:0.; vec3 bulb=vec3(1.,.90,.72)*uWhite, lit_=uWhite;
    if(sk.a>.5){ /* the photographed board counts, letters and all. After dark its own bright letters shine: how far a point lies from the colour of the board towards that of the letters */
      rough=.62; alb=sk.rgb; vec3 to=ink-bg; float l=smoothstep(.35,.75,dot(sk.rgb-bg,to)/max(dot(to,to),2e-3)); if(mode<6&&(e<=0.||mode<2||l<.04)) discard; /* the board behind shows the letters already */
      if(e>0.){ if(mode==7) emi+=alb*bulb*e*swan(vUv.x,t)*1.5; else if(mode==8) emi+=sk.rgb*lit_*e*1.15*(.72+.42*(1.-pow(abs(t*2.-1.),2.5))); else if(mode>=2&&mode<=5) emi+=sk.rgb/max(max(sk.r,max(sk.g,sk.b)),.2)*max(ink.r,max(ink.g,ink.b))*lit_*l*e*(mode==5?3.:mode==3?.5:1.35); }
    } else
    if(mode==6){ /* enamel street name plate: 1 black, 0.6 red */ vec2 q=vUv*vec2(textureSize(tText,0).xy); float far=smoothstep(.55,1.1,max(length(dFdx(q)),length(dFdy(q)))); vec3 c=mix(vec3(.80,.80,.77),mix(vec3(.60,.02,.03),vec3(.02),far),smoothstep(.15,mix(.5,.8,far),k)); alb=mix(c,vec3(.015),smoothstep(.72,.92,k)); rough=.25; alb*=.8+.25*mac.b; }
    else if(mode==7){ /* painted board under swan-neck lamps: u in lamp spacings */ ao=1.; alb=ink*(.80+.34*mac.b); alb*=mix(1.,.6,mac.r*mac.r); rough=.5; emi+=alb*bulb*e*swan(vUv.x,t)*1.5; }
    else if(mode==8){ /* face of a light box: tubes behind milky plastic */ ao=1.; alb=ink*.8; rough=.35; emi+=ink*lit_*e*1.15*(.72+.42*(1.-pow(abs(t*2.-1.),2.5)))*(.93+.14*mac.b); }
    else { /* letters. st: 0-31 where the lamps fall, 32 raised 3 cm off the board, 64 painted with a drop shade, 128 letters only */
      ao=1.; vec2 ts=vec2(textureSize(tText,0).xy), m=max(vExt.w*2.,8.)/ts; float tw=max(length(dFdx(vUv*ts)),length(dFdy(vUv*ts))), sw=clamp(tw*.7,.13,.5), k0=k; bool only=(st&128)==128;
      #define INK(o) smoothstep(.43-sw,.43+sw,texture(tText,vec3(vUv+(o)*m,ly)).r)
      k=mode==5?smoothstep(.45,.8,k0):smoothstep(.43-sw,.43+sw,k0); float side=0., shade=0., soft=textureLod(tText,vec3(vUv,ly),3.6).r, halo=textureLod(tText,vec3(vUv,ly),2.6).r;
      if(hq&&tw<1.6){ if((st&32)==32){ vec2 dv=vec2(-dot(V,vec3(Ng.z,0.,-Ng.x)),-V.y)/max(dot(V,Ng),.25); for(int i=1;i<=3;i++) side=max(side,INK(dv*.01*float(i))); side*=1.-k; shade=INK(dv*.032+vec2(0.,.032))*(1.-k)*(1.-side); } else if((st&64)==64) shade=INK(vec2(-.011,.013))*(1.-k); }
      float al=max(k,max(side,shade*((st&32)==32?.55:.9))); if(e>0.) al=max(al,mode==3?halo*.95:mode==5?soft*.75:mode==2?soft*.5:0.); if(only&&fract(ign(gl_FragCoord.xy)+uJit)>=al) discard;
      vec3 back=bg*((shade>.05||only)?(st&64)==64?.22:.35:1.); alb=mix(mix(back,ink*.32,side),ink,k)*(.84+.28*mac.b); rough=.52; if(ink.r>.35&&ink.b<ink.r*.42&&ink.g>ink.r*.4) metal=.3*k; vec3 glow=ink/max(max(ink.r,max(ink.g,ink.b)),.05);
      if(e>0.){
        if(mode==1) emi+=alb*bulb*e*swan(vUv.x*ts.x/(max(vExt.w*2.,8.)*1.3)+float(st&31)/32.,t)*1.6;
        else if(mode==2) emi+=(glow*k*e*1.5+glow*ink*side*e*.35+glow*soft*bg*e*.5*(1.-k))*lit_;
        else if(mode==3) emi+=(1.-k)*(1.-side)*halo*vec3(1.,.93,.80)*lit_*e*1.15*max(bg*2.2,.20);
        else if(mode==4) emi+=ink*lit_*k*e*(lum(ink)>.25?1.5:.04);
        else if(mode==5) emi+=glow*lit_*(k*3.4+soft*.6*(1.-k))*e*(.94+.06*max(uCalm,step(.02,h11(floor(uTime*9.)+vMis.x)))); }
    }
  }
  else if(L==${K.PRINT}){
    vec4 p=texture(tPrint,vUv); if(p.a<.42||sk.a>.5) discard; alb=p.rgb*vCol.rgb*(.86+.2*mac.b); float g=vMat.z/255.; g*=g*16.; float on=vMat.w>.5?uLampsOn:1.; if(g>0.){ emi+=p.rgb*uWhite*g*uEmitK*on*.8; } metal=0.; rough=.45;
  }
  else if(L==${K.EMIT}){
    float p=vMat.y/255.; p*=p*64.; int c=int(vMat.z+.5); float on=1.; metal=0.;
    if(c==${ON.night}) on=uLampsOn; else if(c==${ON.hours}) on=uLampsOn; else if(c==${ON.belisha}) on=mix(.06+.94*step(.5,fract(uTime*.62+vMis.y)),.7,uCalm); else if(c==${ON.neon}) on=uLampsOn*(.93+.07*sin(uTime*37.)*(1.-uCalm)); else if(c==${ON.warn}) on=mix(.1+.9*step(.5,fract(uTime*1.1+vMis.y*3.)),.7,uCalm);
    else if(c==${ON.inst}){ int n=int(vExt.z+.5), st=int(vMis.w+.5); on=((st>>n)&1)==1?mix(2.6,1.,uLampsOn):.001; } /* a signal lens with no lamp behind it is nearly black, or nobody can tell from afar which one is lit */
    emi=vCol.rgb*p*on*uEmitK; alb=mix(vCol.rgb*(on<.01?.025:.25),sk.rgb,sk.a); rough=.3; if(vCol.a<.99) emi*=vCol.a;
  }
  else if(L==${K.GLASS}){ mirrorC=mirrored(vW,reflect(-V,N),vis); mirror=1.; rough=max(.05,vMat.y/255.); metal=0.; f0=.06; if(sk.a>0.){ alb=mix(alb,sk.rgb,sk.a); mirror=1.-sk.a; rough=mix(rough,.4,sk.a); if(sk.a>.5) mirror=0.; } }
  else if(L==${K.SCREEN}){
    float t=uTime*.11+vExt.x*.17; float i=floor(t); float f=smoothstep(0.,.05,fract(t)); vec2 g=fract(vUv);
    float a=mod(i+vExt.y,8.), b=mod(i+7.+vExt.y,8.); vec2 ca=vec2(mod(a,4.),floor(a/4.)), cb=vec2(mod(b,4.),floor(b/4.));
    vec3 A=texture(tScreen,(ca+g)*vec2(.25,.5)).rgb, B=texture(tScreen,(cb+g)*vec2(.25,.5)).rgb; vec3 c=mix(B,A,f);
    vec2 led=abs(fract(vUv*vec2(256.,128.)*vExt.z)-.5); c*=mix(1.,smoothstep(.5,.3,max(led.x,led.y))*1.3,smoothstep(.01,.002,px*float(hq))); emi=(c*c*1.9+c*.05)*uWhite*uEmitK; alb=vec3(.02); rough=.3; metal=0.;
  }

  /* light */
  vec3 dif=vec3(0.), spec=vec3(0.); float amb=0.;
  vec3 dc=alb*(1.-metal);
  if(dc.r+dc.g+dc.b>0.||metal>0.){
    vec3 sky=(skyLight(N,vis)+streetBounce(N,vis,vSunny,1.))*ao;
    Lit s=streetLamps(vW,N,V,rough,hq?8:4); vec3 sp=vec3(0.), dd=s.d;
    if(hq){ vec3 dv=vec3(0.), sv=vec3(0.); vehicleLamps(vW,N,V,rough,dv,sv); dd+=dv/(1.+.35*lum(dv)); sp+=sv/(1.+.8*lum(sv)); } // a black bollard right before a headlamp stays black
    vec3 spill=shopSpill(vW,Ng,above(vW));
    vec3 soft=(s.a*.075+shopGlow(vW)*.13)*ao;
    vec3 I=sky+soft; dif=dc*(I+dd+spill*ao);
    float nl=dot(N,uSunDir); vec3 sunE=vec3(0.);
    if(nl>0.&&dot(Ng,uSunDir)>-.05){ float sh=sunShadow(vW,Ng); sunE=uSun*nl*sh; dif+=dc*sunE; vec3 H=normalize(uSunDir+V); spec+=uSun*nl*sh*ggx(max(dot(N,H),0.),max(rough*rough,.02))*.25*mix(vec3(f0),alb,metal); }
    spec+=(s.s+sp)*mix(vec3(1.),alb*18.,metal)*ao;
    amb=lum(I)/max(lum(I+dd+spill+sunE),1e-5);
    if(mirror>0.){ float F=f0+(1.-f0)*pow(1.-max(dot(N,V),0.),5.); F*=1.-.75*rough; spec+=mirrorC*mix(vec3(F),alb*(1.-.5*rough),metal)*ao; }
    else if(hq){ float F=.04*(1.-rough)+.10*pow(1.-max(dot(N,V),0.),5.)*(1.-rough); spec+=skyLight(reflect(-V,N),vis)*F*ao; }
  } else if(mirror>0.){ float F=f0+(1.-f0)*pow(1.-max(dot(N,V),0.),5.); spec+=mirrorC*F; }
  vec3 c=dif+spec+emi; float e=lum(emi)/max(lum(c),1e-5);
  gl_FragColor=vec4(c,amb*(1.-e));
}`;
