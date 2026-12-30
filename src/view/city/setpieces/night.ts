import { Color, Group, Mesh, MeshBasicMaterial, SphereGeometry } from 'three';
import type { StreetPiece } from '../../../contracts';
import { cone, Kit, pale, red, rubber, steel } from './kit';

/** Hi-vis coats catch headlights, with a police band or a marshal's clipboard. */
export function marshal(k:Kit,police:boolean,x=0) {
  const coat=police?0xaec534:0xda6d27, navy=0x1c2332, skin=police?0x985639:0xce9368;
  for(const s of [-1,1]) {
    k.ball(navy,x+.12*s,.46,0,.113,.45,.114,s*.04);
    k.ball(rubber,x+.14*s,.074,.042,.094,.078,.164);
    k.ball(coat,x+.265*s,1.217,.027,.097,.238,.109,.14*s,-.13);
    k.ball(navy,x+.202*s,1.071,.195,.085,.204,.086,.473*s,-1.23);
    k.ball(skin,x+.122*s,1.094,.31,.063,.067,.076);
  }
  k.tube(coat,x,1.105,0,.262,.662,.235);
  for(const y of [.914,1.03]) k.tube(pale,x,y,0,.269,.056);
  for(const s of [-1,1]) k.box(pale,x+s*.156,1.234,.208,.054,.39,.045);
  k.ball(skin,x,1.564,0,.135,.169,.134);
  k.ball(skin,x,1.543,.14,.028,.03,.033);
  for(const s of [-1,1]) k.ball(rubber,x+s*.055,1.587,.116,.014,.012,.009);
  k.tube(navy,x,1.705,0,.148,.139,.129);
  k.ball(navy,x,1.635,.065,.155,.022,.157);
  if(police) for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    k.box(i%2?navy:pale,x+.151*Math.sin(a),1.68,.151*Math.cos(a),.04,.051,.014,0,0,a);
  }
  k.box(0x755342,x,1.134,.283,.25,.32,.03,0,.66);
  k.box(pale,x,1.135,.261,.201,.27,.02,0,.66);
}

function snowman(k:Kit,arms:boolean){
  if(arms) {
    for(const s of [-1,1]){
      k.tube(0x654132,s*.537,.964,0,.03,.673,.022,-s*1.04);
      k.ball(red,s*.821,1.171,0,.104,.138,.092,-s*.46);
      k.ball(red,s*.745,1.19,.043,.057,.083,.041,s*.26);
    }
    return;
  }
  const white=0xe2eaf4;
  k.ball(white,0,.421,0,.488,.529,.467);
  k.ball(white,0,.92,0,.383,.362,.372);
  k.ball(white,0,1.376,.019,.299,.299,.295);
  k.tube(0xde5b23,0,1.35,.389,.064,.231,.003,0,1.571);
  for(const s of [-1,1]) k.ball(rubber,s*.112,1.445,.287,.029,.035,.027);
  for(let j=-2;j<=2;j++) k.ball(rubber,.047*j,1.253+.013*j*j,.286,.017,.016,.019);
  for(let j=0;j<3;j++) k.ball(rubber,0,1.052-.134*j,.362,.036,.036,.041);
  k.tube(0xb53429,0,1.182,0,.292,.127,.27);
  k.box(0xb53429,.203,.996,.279,.122,.487,.076,.22);
  k.ball(0xffbb15,0,1.584,.012,.316,.198,.303,0,0,.12);
  k.ball(0xffcf1c,0,1.559,.079,.346,.031,.383);
  k.box(0xe69914,0,1.757,.03,.059,.066,.265);
}

function seller(k:Kit) {
  const pink=new MeshBasicMaterial({color:0xff498a});
  const glow=new Group(), ear=new SphereGeometry(1,8,6);
  for(let j=0;j<8;j++){
    const x=(j%4-1.5)*.176, z=.21+Math.floor(j/4)*.22;
    k.ball(0xab2459,x,.818,z,.092,.1,.088);
    for(const s of [-1,1]){
      const m=new Mesh(ear,pink); m.scale.set(.047,.147,.04);m.position.set(x+s*.059,1.005+Math.sin(j)*.045,z);
      m.rotation.z=-s*.254+Math.cos(3*j)*.157;
      glow.add(m);
    }
  }
  k.group.add(glow);
  for(const s of [-1,1]) {
    for(const z of [-.059,.654]){
      k.tube(rubber,s*.363,.149,z,.142,.097,.142,Math.PI/2);
    }
    k.box(steel,s*.381,.539,.255,.034,1.313,.034,0,-.726);
    k.box(steel,s*.381,.394,.271,.034,.899,.034,0,.809);
    k.ball(rubber,-.827+.115*s,.461,-.335,.103,.462,.117);
    k.ball(rubber,-.827+.13*s,.096,-.284,.092,.092,.143);
    k.ball(0x32445c,-.827+.244*s,1.148,-.291,.104,.329,.116,s*.08,-.127);
  }
  k.ball(0x33405e,-.827,1.118,-.338,.268,.47,.209);
  k.ball(0xad7251,-.827,1.609,-.319,.124,.163,.132);
  k.ball(0x925938,-.827,1.574,-.189,.018,.023,.035);
  for(const s of [-1,1]) {
    k.ball(0xad7251,-.827+.224*s,.809,-.215,.06,.084,.067);
    k.ball(rubber,-.827+.049*s,1.615,-.202,.011,.012,.009);
  }
  k.ball(rubber,-.827,1.711,-.329,.152,.113,.152);
  k.ball(0x242027,-.827,1.803,-.329,.061,.052,.064);
  k.box(steel,0,1.025,-.166,.803,.043,.046);
  k.box(0x713538,0,.637,.289,.754,.363,.632);
  k.box(0x8b5642,-.976,.31,.397,.789,.519,.354);
  k.box(gold,-.976,.496,.589,.222,.046,.037);
  for(const s of [-1,1]) k.box(0x493223,-.976+s*.242,.31,.401,.034,.532,.362);
}
const gold=0xc09653;
const LAMPS=[['red',0xff2a14,2.62],['amber',0xff9a12,2.32],['green',0x22ff86,2.02]] as const;
/** One set of temporary traffic lights: a yellow battery box on wheels, a pole and three lamps. */
function lights(k:Kit) {
  const glow=new Group();
  for(const [,c,y] of LAMPS) {
    const m=new Mesh(new SphereGeometry(.104,16,10),new MeshBasicMaterial({color:new Color(c).multiplyScalar(2.6)}));
    m.scale.z=.2; m.position.set(0,y,.128); glow.add(m);
  }
  k.group.add(glow);
  const black=0x17191c, yellow=0xe9b11c;
  k.box(yellow,0,.36,0,.64,.44,.5); k.box(0xc99712,0,.595,0,.58,.035,.44); k.box(rubber,0,.125,0,.68,.055,.54);
  for(const s of [-1,1]) { k.tube(rubber,s*.35,.13,.13,.13,.07,.13,Math.PI/2); k.box(steel,s*.2,.44,.256,.13,.018,.01); }
  k.box(black,0,.3,.254,.3,.16,.012);
  k.tube(steel,0,1.24,-.02,.034,1.3); k.tube(steel,0,.68,-.02,.055,.14);
  k.box(black,0,2.32,-.02,.44,1.06,.03); k.box(black,0,2.32,.035,.33,.95,.16);
  for(const [,c,y] of LAMPS) {
    k.tube(new Color(c).multiplyScalar(.035).getHex(),0,y,.118,.106,.02,.106,0,Math.PI/2);
    k.box(black,0,y+.118,.2,.24,.014,.19); for(const s of [-1,1]) k.box(black,s*.119,y+.05,.185,.014,.14,.15);
  }
  k.sign('WHEN RED|LIGHT SHOWS|WAIT HERE',0,1.42,.03,.56,.44);
}
/** Shows one of the three lamps. */
export function lamp(g:Group,colour:'red'|'amber'|'green') { LAMPS.forEach(([name],i)=>{ g.children[0].children[i].visible=name===colour; }); }
/** An amber lamp on the roof of a van across the road, and the cones out of the back of it. */
export function roofLamp(k:Kit) {
  const glow=new Group(), m=new Mesh(new SphereGeometry(.085,12,8),new MeshBasicMaterial({color:new Color(0xff9a12).multiplyScalar(2.6)}));
  m.position.set(0,ROOF+.09,-.35); glow.add(m); k.group.add(glow);
  k.tube(rubber,0,ROOF+.02,-.35,.1,.05); k.tube(0x8a4d10,0,ROOF+.09,-.35,.078,.13,.066);
  for(const z of [-1.7,0,1.7]) cone(k,1.75+.09*z*z*.2,z);
}
/** Top of the van's model where the lamp sits. */ const ROOF=2.24;
export function flash(g:Group,time:number) { g.children[0].visible=(time%.77)<.51; }
export function night(k:Kit,p:StreetPiece) {
  switch(p.kind) {
    case 'marshal':
      marshal(k,false,-.39); cone(k,.37,.37);
      k.tube(steel,-.331,1.14,.473,.023,1.367);
      k.sign(p.label,-.333,1.97,.478,1.286,.36);
      break;
    case 'officer':marshal(k,true);break;
    case 'stoplight':lights(k);break;
    case 'snowman':case 'arms':snowman(k,p.kind==='arms');break;
    case 'seller':seller(k);break;
    case 'lock':
      k.box(gold,0,1.05,.111,.207,.219,.119);
      for(let i=0;i<13;i++) k.ball(steel,.073*Math.cos(i*.26),1.15+.117*Math.sin(i*.26),.096,.024,.023,.025);
      k.ball(rubber,0,1.052,.175,.019,.027,.011);
      for(let i=-6;i<=6;i++) k.ball(steel,i*.08,1.076+.008*i*i,.052,.066,.028,.033,0,i%2);
      break;
    case 'open':
      marshal(k,false,-1.31);
      k.tube(steel,0,.766,0,.028,1.563);
      k.box(steel,0,1.3,0,1.698,.538,.057);
      for(const s of [-1,1]) k.sign(p.label,0,1.3,s*.031,1.681,.519,s<0,'#14562e');
      for(let j=0;j<4;j++){
        k.tube(rubber,.27*j-.421,.441,-.263,.105,1.061,.09,-.41);
        k.tube(red,.27*j-.263,.799,-.263,.106,.081,.102,-.41);
      }
      break;
    default:return false;
  }
  return true;
}
