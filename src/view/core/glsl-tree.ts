import { CARD, CELL_NAMES, cellId, cellRect, LEAF_TEXELS } from '../city/props/leaves';
import { K, LAYER } from '../city/kit/mats';
import { GRID } from './shared';

/**
 * Trees: bark, twigs and leaves. The city's own light, but leaves are thin: the sun shines through them, each one faces its own way and turns on its own day.
 *
 * The year is worked out for each tree in the vertex shader from the month, its species and its seed, so no two of them are quite in step. A card of leaves (`CARD.leaf`) has a rank:
 * the season takes whole cards away by rank and, in the cards that stay, single leaves by the number each leaf has in the atlas.
 */
export const TREE_VERT_HEAD = /* glsl */ `
uniform float uMonth, uWet, uSnow; varying vec4 vTree; varying float vFoot, vLeaf;
const vec4 CELL[${CELL_NAMES.length}]=vec4[${CELL_NAMES.length}](${CELL_NAMES.map((c) => `vec4(${cellRect(c).map((v) => v.toFixed(6)).join(',')})`).join(',')});
const float LEAFPX[${CELL_NAMES.length}]=float[${CELL_NAMES.length}](${CELL_NAMES.map((c) => (LEAF_TEXELS[c] ?? 16).toFixed(1)).join(',')});
/** x: share of its leaves that are out, y: how far they have turned, z: how young they are, w: share that has come down. */
vec4 yearOf(float sp, float m, float s){
  vec4 f=vec4(4.15,5.5,10.4,12.3)+(s-.5)*.5; vec2 t=vec2(9.5,11.9)+(s-.5)*.7;
  if(sp<.5){ f=vec4(3.6,5.9,10.8,12.8); t=vec2(9.7,12.9); } else if(sp<1.5){ f=vec4(4.15,5.45,10.3,11.9); t=vec2(9.2,11.4); } else if(sp<2.5){ f=vec4(4.45,5.4,10.2,11.7); t=vec2(9.3,11.1); }
  else if(sp<3.5){ f=vec4(4.05,5.2,10.4,12.); t=vec2(9.5,11.4); } else if(sp<4.5){ f=vec4(4.5,5.8,11.,12.95); t=vec2(10.,12.3); }
  float off=smoothstep(f.z,f.w,m), thin=1.-((sp<.5?.30:.14)*smoothstep(7.4,8.8,m)+.20*smoothstep(9.8,10.9,m)); /* crowns let the sky in long before they are bare */ return vec4(smoothstep(f.x,f.y,m)*thin*(1.-off),clamp((m-t.x)/(t.y-t.x),0.,1.),1.-smoothstep(f.x+.6,f.y+.9,m),off);
}`;
/** Runs before the position is worked out. Leaves `uvT`, `kindT` and `gone` for the end. */
export const TREE_VERT = /* glsl */ `
      vec3 o=instanceMatrix[3].xyz; float ph=dot(o.xz,vec2(.7,1.3)), sc=length(instanceMatrix[1].xyz), seed=iDat.x, own=fract(seed*17.31), sub=floor(fract(seed*41.7)*5.); mis.x=sc;
      float sp=aExt.x; vec2 uvT=uv; float kindT=aExt.y; bool gone=false; vLeaf=16.; vec4 yr=yearOf(sp,uMonth+(own-.5)*.45,fract(seed*7.77)); vTree=vec4(yr.y,yr.z,sp>4.5&&sp<5.5?1.:yr.x,sub);
      if(aMat.x>${K.LEAF}.-.5){
        int c=int(aMat.w+.5), c0=c; float rank=aMat.z/255.;
        if(kindT<.5){
          bool far=c==${cellId('clump')}||c==${cellId('clumpB')}, spring=uMonth<7.; float a=yr.x, bl=0.;
          if(sp>1.5&&sp<2.5) bl=smoothstep(3.3,3.65,uMonth+(own-.5)*.3)*(1.-smoothstep(4.55,4.95,uMonth+(own-.5)*.3)); else if(sp>5.5&&sub>3.5) bl=.8*smoothstep(3.1,3.5,uMonth+(own-.5)*.3)*(1.-smoothstep(4.1,4.6,uMonth+(own-.5)*.3));
          if(c==${cellId('planeA')}) c=sc<1.2?${cellId('planeS')}:sc>1.95?${cellId('planeB')}:c; else if(c==${cellId('limeA')}&&sp<5.5) c=sc<1.?${cellId('limeS')}:c; else if(c==${cellId('limeS')}&&sp>5.5) c=sub<.5?(sc>1.25?${cellId('planeA')}:${cellId('planeS')}):sc>1.35?${cellId('limeA')}:sub>1.5&&sub<2.5?${cellId('ash')}:c;
          float cards=spring?smoothstep(0.,.25,a):sqrt(a);
          if(!spring||rank<=(a-.25)*1.4){ gone=rank>cards+.004; vTree.z=spring?mix(.4,1.,smoothstep(.3,.95,a)):sqrt(a); if(far){ gone=a<.01; vTree.z=a; } }
          else if(rank<=bl){ kindT=${CARD.blossom}.; vTree.z=1.; if(!far) c=${cellId('blossom')}; }
          else { gone=rank>cards||a<.004; vTree.z=1.; if(!far) c=${cellId('buds')}; else { gone=a<.01; vTree.z=a; } }
        } else if(kindT>5.5) gone=uWet<.45||aMat.y/255.>uWet*1.2-.2;
        else if(kindT<1.5&&kindT>.5&&c!=${cellId('crown')}) gone=(aMat.y-84.)/86.<yr.x*.85-.02; /* most twigs are out of sight in summer */
        else if(kindT>2.5&&kindT<3.5){ /* litter: planes drop their first leaves in the heat of August, all is down by Christmas and swept or rotten soon after. It lies on the slope of the street. */
          float down=max(sqrt(yr.w)*(1.-.85*smoothstep(12.,12.95,uMonth)),(sp<.5||sp>5.5?.34:.12)*smoothstep(7.4,8.7,uMonth)*(1.-step(12.,uMonth))+.22*smoothstep(9.8,11.,uMonth)*(1.-step(12.,uMonth))); if(uMonth<6.) down=.05; vTree.z=down*rank*(.55+.9*own); gone=vTree.z<.02||uSnow>.35;
          vec2 g=(mat3(instanceMatrix)*vec3(p.x,0.,p.z)).xz; p.y=(.06+aMat.y*.00008-dot(uPlane.xz,g)/max(uPlane.y,.5))/sc; }
        vLeaf=kindT==1.?(c==${cellId('crown')}?2.6:c==${cellId('whips')}?1.8:3.):LEAFPX[c]; if(c!=c0){ vec4 A=CELL[c0], B=CELL[c]; uvT=B.xy+(uv-A.xy)/(A.zw-A.xy)*(B.zw-B.xy); }
      }
      float sw=aExt.z/255.; vec3 bend=vec3(sin(uTime*1.1+ph+p.y*.4)+.5*sin(uTime*2.7+ph*1.7+p.x),0.,cos(uTime*.9+ph*.8+p.y*.5)+.5*sin(uTime*3.1+p.z)); p+=bend*sw*(.004+.0045*uWind)*max(p.y-2.,0.)*.25; vFoot=p.y*sc;
      if(aMat.x<${K.LEAF}.-.5) p+=normal*aMat.z*.004*.55*smoothstep(1.7,2.7,sc)*exp(-p.y*p.y*.05); /* a trunk grows on after the tree has stopped: the big ones are the old ones */
      if(kindT>5.5){ float t=fract(uTime*(.21+.13*aMat.y/255.)+aMat.y*.37+seed), h=p.y-aMat.z*.03; p.y=h+aMat.z*.03*(1.-min(1.,t*t*6.)); if(t*t*6.>1.) gone=true; }`;
export const TREE_VERT_END = /* glsl */ `vUv=uvT; vExt.y=kindT;
    if(kindT>2.5&&kindT<3.5){ float zn=min((viewMatrix*w).z+.35,-.2); gl_Position.z=(projectionMatrix[2][2]*zn+projectionMatrix[3][2])/-zn*gl_Position.w; } /* lawns are never quite as level as the leaves: those win by a hand's breadth */
    if(gone) gl_Position=vec4(2.,2.,2.,1.);`;

export const FRAG_TREE = /* glsl */ `
uniform sampler2D tLeaf; uniform float uWind; uniform vec3 uCab; varying vec4 vTree; varying float vFoot, vLeaf;
/**
 * Holes through a whole crown. Every leaf on the way of one ray of sun has the same ones, so what comes through is a round spot, stretched on the ground by the height of the sun,
 * and spots gather and run together where the crown is thin. They breathe a little with the wind.
 */
bool fleck(vec3 P){
  vec3 t=normalize(vec3(-uSunDir.z,0.,uSunDir.x)), b=cross(t,uSunDir); vec2 q=vec2(dot(P,t),dot(P,b)); float big=textureLod(tMacro,q*vec2(.047,.031),1.).g, mid=textureLod(tMacro,q.yx*vec2(.13,.17)+.37,1.).b, open_=big*.55+mid*.45, soft=(ign(gl_FragCoord.xy)-.5)*.09;
  for(int i=0;i<3;i++){ float c=i==0?.24:i==1?.43:.80, a=float(i)*1.9; vec2 g=(mat2(cos(a),-sin(a),sin(a),cos(a))*q+7.3*float(i))/c, r=h22(floor(g)+float(i)*37.), d=fract(g)-.5-(r-.5)*.55; float k=open_+(r.y-.5)*.24-.04*float(i); if(length(d)*c+soft<c*(.30+.34*r.x)*smoothstep(.50,.74,k)*(1.+.12*sin(uTime*1.3+r.x*40.))) return true; }
  return false;
}
/** Light from the street lamps on a thin thing: x the side we see, and what comes through from the other. */
void leafLamps(vec3 P, vec3 N, out vec3 front, out vec3 back){
  front=back=vec3(0.); if(uLampK<1e-5) return; ivec2 c=ivec2(floor(P.xz/${GRID.cell}.))&${GRID.cells - 1};
  for(int t=0;t<${GRID.perCell / 4};t++){ uvec4 ids=texelFetch(tCell,ivec2(c.x*${GRID.perCell / 4}+t,c.y),0);
    for(int j=0;j<4;j++){ uint u=ids[j]; if(u==65535u) return; int id=int(u); vec4 A=texelFetch(tLamp,ivec2(0,id),0), B=texelFetch(tLamp,ivec2(1,id),0); vec3 L=A.xyz-P; float d2=dot(L,L), R2=A.w*A.w; if(d2>R2) continue;
      float d=sqrt(d2); L/=d; float w=1.-d2/R2; w*=w; float cone=mix(1.,smoothstep(-.3,.5,L.y)*(1.-.45*smoothstep(.75,1.,L.y)),B.w), nl=dot(N,L); vec3 E=B.rgb*(w/(d2+.6)*cone*lampSees(id,-L.xz,length(P.xz-A.xz))); front+=E*max(nl,0.); back+=E*max(-nl,0.); } }
}
/** What a leaf looks like in the hand. id: its own number, turn: how far the tree has turned, young: how fresh. The atlas holds only shade and veins, near grey. */
vec3 leafColour(float sp, float sub, float id, float turn, float young){
  vec3 su=vec3(.064,.094,.025), a=vec3(.350,.272,.046), b=vec3(.200,.120,.046); float dust=smoothstep(7.2,8.9,uMonth);
  if(sp<.5) ; else if(sp<1.5){ su=vec3(.062,.108,.026); a=vec3(.47,.36,.05); b=vec3(.24,.135,.045); } else if(sp<2.5){ su=vec3(.058,.086,.027); a=vec3(.45,.19,.04); b=vec3(.29,.055,.022); }
  else if(sp<3.5){ su=vec3(.080,.122,.032); a=vec3(.50,.375,.05); b=vec3(.30,.185,.05); } else if(sp<4.5){ su=vec3(.052,.085,.025); a=vec3(.26,.165,.045); b=vec3(.19,.095,.038); }
  else if(sub<.5){ a=vec3(.42,.26,.05); b=vec3(.29,.12,.035); } else if(sub<1.5){ su=vec3(.066,.106,.030); a=vec3(.40,.29,.05); b=vec3(.21,.115,.042); } else if(sub<2.5){ su=vec3(.066,.104,.034); a=vec3(.44,.38,.07); b=vec3(.30,.22,.07); } else if(sub<3.5){ a=vec3(.42,.32,.05); b=vec3(.24,.13,.04); } else { su=vec3(.050,.082,.026); a=vec3(.33,.15,.04); b=vec3(.20,.055,.026); }
  su=mix(su,su*vec3(1.36,1.12,1.25),dust*.7); turn+=.24*dust*step(sp,.5)*(1.-turn); vec3 c=mix(su,mix(vec3(.150,.200,.034),vec3(.21,.20,.075),smoothstep(5.,4.1,uMonth)*step(sp,.5)),young); float k=smoothstep(id*.66,id*.66+.26,turn), k2=smoothstep(.42+id*.5,.74+id*.5,turn); return mix(mix(c,a*.86,k),b*.9,k2);
}
/** How much of a leaf, twig or limb stays in the picture: nothing right before the lens, and nothing between the lens and the cab, in a cone that is as wide as the cab when it gets there. */
float inSight(vec3 P, float dist){
  vec3 way=uCab-uCam, p=P-uCam; float far=length(way), t=sat(dot(p,way)/max(far*far,.01)), r=mix(.7,2.6,t); return min(smoothstep(2.,4.2,dist),far<45.?smoothstep(r*.72,r*1.1,length(p-way*t)):1.);
}
const vec2 ATLAS=vec2(2048.,1536.);
/**
 * Is there a bare twig here? A line never gets thinner than most of a pixel: the temporal pass would lose it, and a real crown has more twigs than ours. Where the lines run into each other
 * a haze takes over, as thick as there is wood: haze times what is drawn, as single cards hold fewer twigs than a real shoot. tx: texels in a pixel, dd: 0 to 1, another one for every pixel and frame.
 */
bool woodAt(vec4 t, float tx, float dd, float haze){ bool dense=haze<2.95; float line=(t.a-.5)*8.+(dense?.12:.42)*tx; return mix(sat(line/max(tx,.3)*2.+.5),t.g*haze,dense?smoothstep(.8,2.2,tx):smoothstep(2.5,5.,tx))>.12+.76*dd; }
vec2 patchUv(vec2 p, float n){ p=fract(p); return vec2(.5+.25*n+(p.x*.968+.016)*.25,(p.y*.968+.016)/3.); }
void main(){
  bool card=vMat.x>${K.LEAF}.-.5; float kind=floor(vExt.y+.5), sp=vExt.x; bool leafy=card&&kind!=${CARD.wood}.&&kind!=${CARD.ball}.&&kind!=${CARD.drip}.;
  if(uPass==2){
    if(card){ if(kind==${CARD.litter}.||kind==${CARD.drip}.) discard; float a=texture(tLeaf,vUv).a; if(kind==${CARD.wood}.){ float tx=max(length(dFdx(vUv)*ATLAS),length(dFdy(vUv)*ATLAS)); if(!woodAt(texture(tLeaf,vUv),tx*.5,ign(gl_FragCoord.xy),1.4)) discard; } else if(!leafy){ if(a<.35) discard; } else { float tx=length(dFdx(vW)); if(a*vTree.z<mix(.26,.42,smoothstep(.1,.25,tx))) discard; if(tx<.2&&fleck(vW)) discard; } }
    gl_FragColor=vec4(0.); return;
  }
  vec3 toCam=uCam-vW; float dist=length(toCam); vec3 V=toCam/dist, N=normalize(vN); bool hq=uPass==0; float seed=vMis.y, dn=ign(gl_FragCoord.xy);
  if(hq&&dist<45.&&kind!=${CARD.litter}.&&(card||vFoot>2.4)&&fract(dn+uJit)>=inSight(vW,dist)) discard; /* only from the picture: in the sun and in the wet road the crown stays whole */
  /* from one level to the next card by card, not all of the crown at once as a veil: a card that both levels have changes in one go */
  if(hq){ float d=fract(dn+uJit); if(card&&kind!=3.&&abs(vMis.z)<.999) d=clamp(kind==1.?(vMat.y-84.)/86.:(vMat.y-30.)/195.,0.,1.)*.84+.16*d; if(vMis.z>=0.?d>=vMis.z:d<-vMis.z) discard; } else if(abs(vMis.z)<.5) discard;
  float leaved=vTree.z, blur=0., speck=0.; vec3 alb=vCol.rgb, thru=vec3(0.), Nf=N, stray=vec3(0.); float ao=vCol.a, rough=.6, gloss=0.; vec4 vis;
  if(card){
    float wide=smoothstep(6.,34.,dist), dd=fract(dn*1.7+uJit); vec4 t=texture(tLeaf,vUv,hq?-.9:0.); vec4 f=vec4(.5,.5,1.,.5); float single=0.;
    vec3 da=dFdx(vW), db=dFdy(vW), G=normalize(cross(da,db)); if(dot(G,V)<0.) G=-G;
    if(leafy){
      if(hq) f=texture(tLeaf,vec2(vUv.x*.5,(vUv.y-1./3.)*.5),-.3); if(kind!=${CARD.litter}.&&smoothstep(.12,.55,dot(G,V))<f.a*.9) discard; /* a card seen from its edge would smear its leaves into blades: they go one by one as it turns */ float tx=max(length(dFdx(vUv)),length(dFdy(vUv)))*2048.; single=1.-smoothstep(.14,.40,tx/vLeaf); blur=1.-single; if(kind==${CARD.litter}.) t.a=mix(t.a*min(1.,vTree.z*1.9)>.02+.93*dd?1.:0.,t.a*step(f.a,vTree.z+.10),single); /* seen flat along the ground: a share of the pixels, as one leaf runs into the next */ else t.a*=mix(vTree.z,step(f.a,vTree.z+.01),single);
      /* leaves too small to see one by one still make the crown sparkle: light and dark specks and pinholes about three pixels wide, whatever the distance */
      if(hq&&blur>0.&&kind!=${CARD.litter}.){ float l=log2(max(tx,.5)*2.7), a=exp2(floor(l)); vec2 q=vUv*vec2(2048.,1536.); speck=(mix(h21(floor(q/a)),h21(floor(q/(2.*a))),fract(l))-.5)*blur; t.a*=1.+speck*1.1; } }
    if(kind==${CARD.drip}.) t=vec4(.5,.53,.56,1.); bool twig=kind==${CARD.wood}.;
    if(twig){ float tx=max(length(dFdx(vUv)*ATLAS),length(dFdy(vUv)*ATLAS)); if(!woodAt(t,tx,dd,vLeaf)) discard; t=vec4(vec3(.17),1.); }
    else if(t.a<(leafy?mix(.42,.16+.58*dd,wide):mix(.45,.16+.74*dd,.35+.65*wide))) discard;
    float sd=vMat.y/255.;
    if(!leafy||f.a<.06*single){ alb=t.rgb*(leafy?vec3(.75,.62,.5):vCol.rgb*(.55+.6*sd)*mix(vec3(1.),vec3(.45,.5,.45),leaved)); if(dot(N,V)<0.) N=-N; Nf=N; float sn=uSnow*smoothstep(.12,.42,t.g*1.4+.25*sd)*.85; alb=mix(alb*mix(1.,.62,uWet),vec3(.72,.75,.8),sn); ao*=mix(1.,.38,leaved); rough=.55; }
    else {
      float id=mix(.5,f.a,single);
      if(kind==${CARD.blossom}.){ alb=t.rgb*(sp>5.5||fract(seed*23.1)<.45?vec3(1.15,1.75,1.6):vec3(1.08,1.,1.02)); thru=alb*.5; }
      else if(kind==${CARD.evergreen}.){ alb=t.rgb*vec3(1.3,1.14,.86)*vCol.rgb*(.75+.5*sd)*(.8+.4*fract(seed*5.1)); thru=alb*.3; gloss=.25; }
      else if(kind==${CARD.litter}.){ float r=fract(id*37.7); alb=mix(mix(vec3(.43,.275,.175),vec3(.25,.145,.082),smoothstep(.4,.7,r)),vec3(.42,.29,.075),step(.86,r)*smoothstep(12.,10.5,uMonth))*(lum(t.rgb)*3.6+.25)*mix(1.,.55,uWet); gloss=uWet*.5; }
      else { vec3 c=leafColour(sp,vTree.w,mix(id,sd,.35),vTree.x,vTree.y), sh=t.rgb*6.3; alb=c*mix(sh,sh*sh,.3-.3*single)*vCol.rgb*(.9+.2*sd)*(.86+.28*fract(seed*5.1))*mix(1.,.72+.56*fract(id*7.13),single); thru=alb*mix(vec3(1.75,1.5,.45),vec3(1.65,1.5,.85),vTree.x); gloss=.55; }
      alb*=(1.+speck*.95)*mix(1.,.72,uWet); thru*=1.+speck*.95; rough=mix(.46,.22,uWet); gloss=mix(gloss,1.,uWet*.8);
      if(uSnow>0.){ float sn=uSnow*smoothstep(.1,.7,N.y+f.g-.5); alb=mix(alb,vec3(.8,.83,.88),sn*.8); thru*=1.-sn; }
      if(hq){ vec2 c=dFdx(vUv), d=dFdy(vUv); vec3 T=normalize(cross(db,G)*c.x+cross(G,da)*d.x+1e-9), Bt=normalize(cross(db,G)*c.y+cross(G,da)*d.y+1e-9); vec2 n=f.rg*2.-1.; Nf=normalize(T*n.x+Bt*n.y+G*sqrt(max(.05,1.-dot(n,n)))); Nf=normalize(mix(N,Nf,.35+.65*single)); float r=single>.5?floor(f.a*96.)/96.:dd; if(uWind>1.) Nf=normalize(Nf+(T*sin(uTime*3.7+r*61.)+Bt*sin(uTime*2.9+r*47.))*min(uWind,14.)*.018*single); /* leaves flutter */ stray=(fract(vec3(r*17.31,r*29.77,r*43.13))-.5)*(single>.5?.62:.3); } /* leaves too small to see face every way: together they are lit like the crown they make */
    }
  } else {
    if(dot(N,V)<0.) N=-N;
    /* bark. x: once round the limb, y: metres along it, both times the size of the tree */
    float C=vMat.z*.02*vMis.x, ang=vUv.x, y=vFoot; vec2 uv=vec2(ang*C,vUv.y*vMis.x), dx=dFdx(uv), dy=dFdy(uv), off=vec2(seed*7.,seed*13.); vec3 mac=texture(tMacro,uv*vec2(.13,.05)+seed*3.).rgb, fine=texture(tMacro,uv.yx*vec2(.55,.16)+seed).rgb; float seam=smoothstep(.80,.97,ang+(fine.r-.5)*.12), h=.5; vec2 grad=vec2(0.);
    vec2 bx=dx, by=dy; held(uLayer[${LAYER.bark}].y*1.7,bx,by); /* the bark is laid on at .6 of its size */
    #define SYC(p,s) textureGrad(tAlb,vec3((p)*(s),${LAYER.bark}.),bx*(s),by*(s)).rgb
    #define PAT(p,n) textureGrad(tLeaf,patchUv(p,n),dx*vec2(.25,1./3.)*.9,dy*vec2(.25,1./3.)*.9).rgb
    vec3 c; vec2 rp=vec2(0.); bool ridged=sp>.5; vec2 q=mix(uv,uv-vec2(C,0.),step(.5,seam)); /* one side of the seam or the other, never both */
    if(!ridged){
      vec3 a=SYC(q+off,.62), b=SYC(q.yx*vec2(1.,-1.)*.9+off.yx,.71); c=mix(a,b,smoothstep(.47,.53,mac.g+(a.g-.25)*.5)); float l=lum(c); c=mix(vec3(l),c,.92)*vec3(1.,.985,.99)*(.30+1.9*l);
      float foot=mix(.7,9.,pow(fract(seed*9.7),1.5)), k=smoothstep(.12,-.12,y/foot-1.+(mac.r-.5)*1.1+(l-.22)*1.2); vec3 r=PAT(q/1.15+off,1.); r=mix(vec3(.15),r,.62); c=mix(c*1.25,r*mix(vec3(1.12,1.12,.90),vec3(.90,.92,.78),fract(seed*3.3)),k); /* olive grey, not the pink of the scan */
    } else if(sp>1.5&&sp<3.5){
      float band=smoothstep(.60,.74,fine.r)*smoothstep(.35,.6,fine.g); vec3 r=PAT(q/1.4+off,0.); if(sp<2.5){ c=mix(vec3(.092,.066,.056)*(.7+.6*mac.g),vec3(.19,.14,.11),band*.8); rough=.36; } else { float old=smoothstep(1.6,.2,y+(mac.r-.5)*2.); c=mix(vec3(.62,.60,.55)*(.82+.3*mac.g),vec3(.035,.03,.028),max(band*.9,old*smoothstep(.2,.1,r.g))); }
    } else { /* two pieces of the same bark at different sizes, one of them turned round, in patches: a knot never comes back at the same distance */
      float w=smoothstep(.44,.56,mac.g+(fine.g-.5)*.5); vec2 p1=q/1.35+off, p2=q*vec2(-1.,1.)/2.05+off.yx*1.7; c=mix(PAT(p1,0.),PAT(p2,0.),w); c=mix(vec3(.16),c,smoothstep(.02,.10,lum(c))*.35+.65)*(.8+.4*mac.g); rp=w>.5?p2:p1; }
    alb=c*vCol.rgb; h=lum(c);
    if(hq&&dist<26.){ float e=.004; vec2 g; if(!ridged||sp>1.5&&sp<3.5) g=(textureGrad(tNrh,vec3((q+off)*.62,${LAYER.bark}.),bx*.62,by*.62).ra*2.-1.)*.8; else { float x=PAT(rp+vec2(e,0.),0.).g, z=PAT(rp+vec2(0.,e),0.).g, m=PAT(rp,0.).g; g=vec2(m-x,m-z)*3.; } N=bumped(N,uv,g*smoothstep(26.,8.,dist)); }
    float north=smoothstep(.2,1.,-N.z)*smoothstep(4.,.5,y)*smoothstep(.4,.7,mac.b); alb=mix(alb,vec3(.075,.095,.035),north*.4); /* green on the side the sun never sees */
    alb*=mix(.55,1.,smoothstep(0.,.7,y)); float wt=uWet*(.35+.65*smoothstep(.3,.6,mac.r+.3*N.y)); alb*=mix(1.,.5,wt); rough=mix(ridged?rough+.2:.72,.3,wt*.8);
    float sn=max(smoothstep(.25,.7,N.y+(mac.b-.5)*.3),smoothstep(.55,1.05,dot(N,vec3(-.5,0.,-.86))+(mac.g-.5)*.8+(h-.2)*.9)*.7)*smoothstep(0.,.5,uSnow); alb=mix(alb,vec3(.80,.83,.88),sn); Nf=N;
  }
  /* light */
  vis=skyVis(vW,N); vec3 dif, spec=vec3(0.); float amb;
  vec3 Ns=leafy?normalize(N+Nf*.7):N, sky=skyLight(Ns,vis)*ao+bounce(N,vis)*ao, soft=shopGlow(vW)*.13*ao, I=sky+soft, dir=vec3(0.);
  if(leafy){
    vec3 lf, lb; leafLamps(vW,normalize(N*.4+Nf),lf,lb); dir=alb*lf+thru*lb; I+=(lf+lb)*.05; I*=mix(vec3(.78,1.,.55),vec3(1.),sat(ao*1.2));
    /* a leaf is in the sun or it is not: each one asks a little way off, so a spot of sun breaks up into leaves */
    float sh=uShOn>.5?sunShadow(vW+stray,uSunDir):sat((ao-.32)*2.)*smoothstep(-.35,.55,dot(N,uSunDir)+stray.x*1.4), nl=dot(Nf,uSunDir); /* without a shadow map a crown shades itself by how deep a leaf sits */ vec3 S=uSun*sh; dir+=S*(alb*(max(nl,0.)*mix(.85,.66,blur)+.10)+thru*(max(-nl,0.)*.8+blur*.26*max(nl,0.)));
    dif=alb*I+thru*skyLight(-Ns,vis)*ao*.35+dir;
    if(hq){ float nv=max(dot(Nf,V),0.), F=(.035+.20*pow(1.-nv,5.))*gloss*ao; vec3 H=normalize(uSunDir+V); spec=skyLight(reflect(-V,Nf),vis)*F*ao+S*max(nl,0.)*min(ggx(max(dot(Nf,H),0.),rough*rough),6.)*.012*gloss+lf*gloss*.02; }
  } else {
    Lit s=streetLamps(vW,N,V,rough,hq?6:4); vec3 sv=vec3(0.), d=s.d; if(hq&&!card) vehicleLamps(vW,N,V,rough,d,sv); I+=s.a*.075*ao; float nl=dot(N,uSunDir); vec3 sunE=nl>0.?uSun*nl*sunShadow(vW,N):vec3(0.); d+=sunE; if(!card) d+=shopSpill(vW,N,above(vW))*ao;
    dif=alb*(I+d); dir=alb*d; spec=(s.s+sv)*ao; if(nl>0.){ vec3 H=normalize(uSunDir+V); spec+=sunE*ggx(max(dot(N,H),0.),max(rough*rough,.02))*.01; } if(hq) spec+=skyLight(reflect(-V,N),vis)*(.04+.1*pow(1.-max(dot(N,V),0.),5.))*(1.-rough)*ao;
  }
  vec3 c=dif+spec; amb=lum(alb*I)/max(lum(c),1e-5); gl_FragColor=vec4(c,sat(amb));
}`;
