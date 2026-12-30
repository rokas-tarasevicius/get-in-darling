import type { StreetPiece } from '../../../contracts';
import { Kit, pale, red, rubber, steel } from './kit';

const stone=0xc7b99e, gold=0xcc9a52, green=0x183732, brass=0xb99353, glass=0x384145;
function entrance(k:Kit,p:StreetPiece) {
  const hotel=p.kind==='hotel', wood=hotel?0x262429:green;
  k.box(stone,0,1.55,0,2.25,3.1,.38);
  k.box(wood,0,1.31,.22,1.76,2.62,.17);
  for(const s of [-1,1]){
    const x=s*.424;
    k.box(glass,x,1.72,.317,.667,1.32,.05);
    k.box(wood,x,1.92,.35,.697,.043,.036);
    k.box(wood,x,1.72,.35,.041,1.32,.036);
    k.box(0x131c1b,x,.537,.306,.67,.685,.054);
    k.box(wood,x,.537,.339,.58,.59,.037);
    k.tube(gold,s*.095,1.13,.395,.028,.38);
    k.tube(stone,s*1.05,1.37,.31,.145,2.67,.132);
    k.box(stone,s*1.05,.21,.31,.35,.42,.39);
    k.box(stone,s*1.05,2.61,.31,.36,.235,.38);
  }
  k.box(stone,0,3.052,.31,2.7,.182,.64);
  k.sign(p.label,0,2.827,.495,1.86,.312,false,'#19332b','#f0dfae');
  if(hotel) {
    // The former court's doorway sits in a rusticated stone ground floor.
    k.box(0x9c927f,0,2.34,-.46,7.71,4.92,.74);
    k.box(stone,0,4.59,.06,7.86,.28,.71);
    for(const s of [-1,1]) {
      const x=s*2.33;
      k.box(stone,x,1.91,-.01,1.58,2.86,.23);
      k.box(glass,x,1.91,.14,1.29,2.58,.08);
      k.box(gold,x,2.46,.19,1.29,.049,.057);
      for(const q of [-1,1]) k.tube(rubber,x+q*.23,1.91,.21,.024,2.58);
      k.box(stone,x,.6,.19,1.87,.144,.46);
    }
    k.box(rubber,0,3.27,1.077,4.84,.184,2.46);
    for(const s of [-1,1]) {
      k.box(steel,s*2,3.97,1.06,.045,.046,2.57,0,.54);
      k.tube(gold,s*1.1,.46,1.32,.033,.92);
      k.tube(gold,s*1.1,.048,1.32,.151,.09);
      k.ball(gold,s*1.1,.939,1.32,.064,.064,.064);
    }
    k.box(0x742228,0,.031,1.28,1.69,.037,2.14);
  } else {
    k.box(rubber,1.41,1.28,.276,.23,.48,.092);
    for(let j=0;j<6;j++)k.box(pale,1.41,1.12+j*.054,.33,.16,.033,.01);
  }
}
function umbrellas(k:Kit,p:StreetPiece) {
  k.box(green,0,3.04,.25,5.65,.55,.54);
  k.sign(p.label,0,3.04,.531,4.29,.53,false,'#251c17','#e3b757');
  k.box(gold,0,2.735,.29,5.82,.063,.62);
  for(const s of [-1,1]){
    k.tube(green,s*1.71,.22,.84,.24,.44,.28);
    k.tube(brass,s*1.71,.44,.84,.288,.036);
    for(let i=0;i<7;i++){
      const t=(i-3)*.14, x=s*1.71+t*.86,z=.84+.091*Math.sin(33*i);
      k.tube([0x4f2226,0x16202c,0x39573f,0x383a44][i%4],x,.703,z,.055,.53,.01,-t);
      k.tube(0x8b603a,x+t*.176,1,z,.018,.193,.018,-t);
      for(let j=0;j<8;j++) k.ball(gold,x+t*.213+.049*(1-Math.cos(j*.45)),1.086+.049*Math.sin(j*.45),z,.018,.019,.018);
    }
  }
}
function canopy(k:Kit,p:StreetPiece) {
  const station=p.kind==='station', c=station?0x303741:0x192945;
  const width=station?9:13;
  if(station) {
    k.box(0xa39d8a,0,2.02,-.246,9.21,4.01,.52);
    for(let i=-3;i<=3;i++) {
      k.box(glass,i*1.2,1.45,.074,1.09,2.88,.083);
      k.box(steel,i*1.2,.95,.124,1.09,.053,.052);
    }
  }
  k.box(c,0,3.16,.85,width,.18,2.56);
  k.box(c,0,3.62,2.052,width,.84,.162);
  k.sign(p.label,0,3.615,2.141,width-.3,.811,false,station?'#252939':'#152746','#fff0cd');
  for(let i=-2;i<=2;i++){
    const x=i*width*.22;
    k.box(steel,x,4.321,1.03,.042,.056,2.92,0,.73);
    k.box(0xf8ebcb,x,3.052,.94,.15,.06,1.62);
    if(!station) k.sign('EVENING|7.30',x,1.621,.202,.82,1.29,false,'#9c2c2f','#efe0b3');
  }
  if(station) for(const s of [-1,1]) {
    k.tube(steel,s*3.7,1.56,1.85,.093,3.12);
    k.box(0x25446e,s*3.7,2.55,1.894,1.34,.37,.14);
    k.sign(s<0?'ARRIVALS':'DEPARTURES',s*3.7,2.55,1.98,1.3,.34,false,'#25446e');
  }
}
function finish(k:Kit,p:StreetPiece) {
  for(const s of [-1,1]){
    k.tube(steel,s*6.2,2.71,0,.065,5.62);
    k.box(rubber,s*6.2,.1,0,.68,.2,.92);
    for(let i=0;i<12;i++)for(let j=0;j<2;j++)
      k.box((i+j)%2?rubber:pale,s*(1.98+i*.35),4.87+j*.35,0,.352,.35,.034);
  }
  for(const s of [-1,1])k.sign(p.label,0,5.046,s*.021,3.72,.83,s<0);
}
function posts(k:Kit,p:StreetPiece) {
  for(const s of [-1,1]) {
    const x=(p.spacing??3.58)*s/2;
    k.tube(rubber,x,.491,0,.111,.98,.083);
    k.tube(rubber,x,.22,0,.135,.44,.119);
    k.ball(rubber,x,1.018,0,.104,.109,.104);
    for(const [y,c] of [[.71,red],[.94,brass],[.46,rubber]]) k.tube(c,x,y,0,.107,.062);
  }
  k.tube(rubber,-2.61,1.05,0,.036,2.1);
  k.sign(p.label,-2.61,1.998,.04,1.21,.336,false,'#e9e4d7','#16171a');
}
function hodge(k:Kit,p:StreetPiece) {
  const bronze=0x464338;
  k.box(0x545350,0,.54,0,.66,1.08,.65);
  k.box(0x666360,0,1.11,0,.714,.11,.71);
  k.sign(p.label,0,.859,.331,.48,.176,false,'#4c4437','#c2995b');
  k.box(bronze,0,1.22,0,.564,.104,.39,0,0,.15);
  k.ball(bronze,.07,1.444,0,.165,.197,.132);
  k.ball(bronze,-.06,1.551,.03,.105,.223,.111,-.28);
  k.ball(bronze,-.102,1.755,.059,.112,.114,.107);
  k.ball(gold,-.104,1.719,.143,.047,.036,.036);
  for(const s of [-1,1]) {
    k.tube(bronze,-.096+s*.065,1.84,.036,.048,.111,.004,-s*.22);
    k.tube(bronze,-.098+s*.047,1.381,.112,.035,.217);
    k.ball(gold,-.1+s*.043,1.768,.154,.012,.008,.009);
  }
  for(let i=0;i<23;i++) k.ball(bronze,.23*Math.cos(i*.146),1.312,.15*Math.sin(i*.146),.032,.032,.03);
}
function chapel(k:Kit,p:StreetPiece) {
  for(const s of [-1,1]) {
    k.box(stone,s*1.52,.91,0,.53,1.82,.53);
    k.box(stone,s*1.52,1.83,0,.62,.146,.62);
    k.ball(stone,s*1.52,2.072,0,.18,.185,.18);
    for(let i=0;i<9;i++) {
      const x=s*(.07+.135*i),h=1.47+.33*(1-i/9)**2;
      k.tube(rubber,x,h/2,0,.017,h);
      k.tube(gold,x,h+.072,0,.039,.152,.001);
    }
    for(const y of [.17,1.31]) k.box(rubber,s*.61,y,0,1.23,.042,.044);
  }
  k.sign(p.label,0,1.097,.047,1.91,.31,false,'#19372d','#e1c088');
}

/** The two halves of the divided road diverge under the colonnade. Keep the piers
 * in the gaps between the three marked carriageways. */
function admiralty(k:Kit) {
  const ashlar=0xcbbfa8, ledge=0xd7cdb6;
  for(const [x,r] of [[-3.14,2.95],[3.13,2.93],[11.72,5.23]]) {
    const spring=6.8-r*.51;
    for(let i=0;i<32;i++){
      const a=(i+.5)*Math.PI/32, dx=r*Math.cos(a), h=spring+r*Math.sin(a);
      const left=r*Math.cos((i+1)*Math.PI/32),right=r*Math.cos(i*Math.PI/32);
      k.box(ashlar,x+(left+right)/2,(h+10.6)/2,0,right-left+.025,10.6-h,6.4);
      for(const s of [-1,1]) k.box(ledge,x+dx, h,s*3.23,r*.102,.33,.31,a-Math.PI/2);
    }
  }
  for(const [x,w] of [[-10.8,9.45],[0,.44],[6.32,.52],[21.4,9.1]]) {
    k.box(ashlar,x,5.25,0,w,11,6.39);
    for(const s of [-1,1]) {
      k.tube(stone,x,4.76,s*3.32,.55,9.58,.45);
      for(const y of [.35,1.1,9.28,9.788]) k.box(ledge,x,y,s*3.35,1.21,.31,1.1);
      if(w>2)for(const dx of [-2.47,2.47]) {
        k.box(glass,x+dx,5.86,s*3.21,1.6,3.18,.04);
        k.box(ledge,x+dx,4.23,s*3.24,1.85,.18,.24);
        k.box(ledge,x+dx,5.62,s*3.26,1.6,.064,.11);
        k.box(ledge,x+dx,5.86,s*3.26,.063,3.18,.11);
      }
    }
  }
  k.box(ashlar,5.2,13.57,0,41.4,6.49,6.42);
  for(const y of [10.32,10.72,14.82,15.34,16.95]) k.box(ledge,5.2,y,0,42.03,.28,7.28);
  for(const s of [-1,1]){
    for(let i=0;i<14;i++) {
      const x=-14.26+i*2.99;
      k.box(glass,x,12.79,s*3.229,1.47,2.51,.03);
      k.box(ledge,x,12.88,s*3.26,1.48,.1,.12);
      k.box(ledge,x,12.79,s*3.26,.092,2.54,.14);
      k.box(ledge,x,11.49,s*3.33,1.82,.174,.38);
    }
    k.sign('ANNO DECIMO EDWARDI SEPTIMI REGIS  ·  VICTORIAE REGINAE CIVES GRATISSIMI',5.2,16.14,s*3.231,36.8,1.27,s<0,'#cbbfa8','#504836');
  }
}

export function door(k:Kit,p:StreetPiece):boolean {
  switch(p.kind) {
    case 'porch': case 'hotel': entrance(k,p); break;
    case 'canopy': case 'station': canopy(k,p); break;
    case 'umbrellas': umbrellas(k,p); break;
    case 'arch': admiralty(k); break;
    case 'cat': hodge(k,p); break;
    case 'chapel': chapel(k,p); break;
    case 'finish': finish(k,p); break;
    case 'posts': posts(k,p); break;
    default: return false;
  }
  return true;
}
