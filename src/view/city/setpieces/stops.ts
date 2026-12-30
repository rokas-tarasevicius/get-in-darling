import { BoxGeometry, Mesh, MeshStandardMaterial } from 'three';
import type { StreetPiece } from '../../../contracts';
import { Kit, cone, pale, red, rubber, steel } from './kit';

const gold=0xc49446, night=0x141922, blue=0x154571, glass=0x263a44, stone=0xbdb4a1;
const paper=['#f5e6bc','#d9eadf','#ead2cd','#e6bc64'];

/** The two shops on the run. Fixings stay in the door when the knocker is missing. */
function doorway(k:Kit,p:StreetPiece) {
  if(p.kind==='knocker'){
    k.box(gold,0,1.47,.237,.134,.208,.02);
    k.ball(0xc79135,0,1.442,.288,.052,.079,.042,.22);
    for(let i=0;i<4;i++)k.ball(0xf5c36b,.016*(i-1.5),1.385,.31,.009,.047,.012,-.2+.12*i);
    k.ball(gold,-.043,1.444,.318,.015,.047,.016,.7);
    k.tube(0xe1b159,0,1.528,.291,.052,.04);
    k.box(gold,0,1.353,.265,.099,.024,.071);
    return;
  }
  const stage=p.kind==='stage', flat=p.kind==='flat', wood=stage?0x521a20:flat?0x204749:0x101114;
  k.box(0x5e574f,0,1.48,-.098,2.22,3.14,.32);
  k.box(wood,0,1.22,.13,1.21,2.47,.138);
  for (const side of [-1,1]){
    k.box(stone,.716*side,1.27,.152,.184,2.57,.271);
    for (const [y,h] of [[.53,.76],[1.65,1.23]]) {
      k.box(0x090d12,.286*side,y,.206,.51,h,.031);
      k.box(wood,.286*side,y,.22,.441,h-.065,.02);
    }
    if(flat) for(let j=0;j<21;j++) {
      const a=j*.298;
      k.box([0x18928d,0x4d778b,0xe4c682,0x6c9eb5][j%4],side*.905,.068+j*.126,.124,.13,.117,.068,Math.sin(a)*.16);
    }
  }
  k.box(wood,0,2.673,.193,1.99,.374,.32);
  k.box(gold,0,.979,.242,.324,.07,.047);
  k.ball(gold,.474,1.227,.259,.057,.057,.061);
  if(p.kind==='black') for(const x of [-.048,.048]) for(const y of [1.392,1.547]) k.ball(0x937b5a,x,y,.237,.009,.009,.008);
  if(stage) {
    k.sign(p.label,0,2.65,.363,1.54,.31,false,'#36161b');
    k.box(wood,0,2.917,.44,2.25,.14,1.06);
    k.box(gold,.919,1.7,.144,.279,.418,.068);
    k.box(pale,.919,1.7,.183,.24,.38,.021);
    for(let i=0;i<9;i++) k.box(rubber,.919,1.81-.026*i,.201,.135+.047*Math.sin(24*i),.009,.006);
  } else if(flat){
    k.box(rubber,.71,1.42,.304,.146,.45,.1);
    for(let j=0;j<6;j++) k.box(pale,.71,1.273+j*.054,.358,.095,.03,.01);
    k.box(0x614837,0,.036,.51,1.13,.062,.47);
  } else k.box(glass,0,2.668,.368,1.14,.25,.04);
}

function books(k:Kit,p:StreetPiece) {
  const green=0x155044;
  k.box(green,0,1.794,0,5.55,3.63,.39);
  for(const s of [-1,1]) {
    k.box(green,s*2.526,1.549,.22,.349,3.12,.256);
    k.box(gold,s*2.526,2.83,.225,.41,.093,.342);
    k.box(gold,s*2.526,.542,.225,.403,.068,.338);
  }
  k.box(0x1d6857,0,3.587,.31,5.64,.133,.53);
  k.box(glass,-.534,1.46,.21,2.829,2.01,.061);
  k.box(glass,1.428,1.77,.21,.861,1.39,.067);
  k.box(gold,1.103,1.27,.273,.034,.325,.045);
  for(let i=0;i<4;i++){
    k.box(0x9c7648,-.537,.58+i*.425,.289,2.76,.045,.184);
    for(let j=0;j<28;j++) {
      const n=(11*i+j*7)%17, h=.21+.011*n;
      k.box([0xe5d69a,0xb14335,0x234449,0xe39436,0x5a7d98,0x7c365a][n%6],-1.814+j*.094,.615+i*.425+h/2,.289,.083,h,.103);
    }
  }
  k.sign(p.label,0,3.181,.22,4.58,.625,false,'#f4cb43','#194838');
  for(let i=0;i<3;i++) k.sign(['BOOKS','5','OPEN'][i],1.437,2.145-i*.339,.264,.594,.243,false,paper[i],'#151923');
}

function glasshouse(k:Kit,p:StreetPiece) {
  const ward=p.kind==='ward', theatre=p.kind==='theatre', height=ward?3:theatre?2:1;
  const c=ward?0xd2cab6:theatre?0x302f42:p.kind==='hospital'?0x297f86:blue;
  for(let i=-3;i<=3;i++) for(let j=0;j<height;j++) {
    const y=j*2.9+1.46, x=i*1.35;
    k.box(c,x,y,-.12,1.352,2.902,.4);
    k.box((i+j)%2?0x283a49:0x405465,x,y,.102,1.24,ward?1.62:2.756,.078);
    if(j && (i+3*j+3)%3===1 && (!ward || j===2 || i<0)) {
      // The wards are set back behind an unlit forecourt. A drawn curtain
      // and the light above it still read from the far kerb.
      const lit=new Mesh(new BoxGeometry(1.216,ward?1.57:2.69,.013),
        k.city.adopt(new MeshStandardMaterial({color:0xe7d7b2,emissive:ward?0xffcc82:0xe59065,emissiveIntensity:ward?2.7:1.2}),'prop'));
      lit.position.set(x,y,.148); k.group.add(lit);
      for(const s of [-1,1]) k.box(ward?0x7e9e98:0x8e3134,x+s*.482,y-.089,.159,.213,ward?1.38:2.48,.022);
    }
    k.box(steel,x,y,.173,.04,2.833,.079);
    k.box(c,x,y+.66,.174,1.35,.075,.094);
    if(ward) k.box(pale,x,y-.844,.223,1.37,.095,.347);
    if(theatre && j) k.box(red,x,y+.41,.2,.078,2.4,.044);
  }
  if(!ward) {
    // Recessed double doors with kick plates, handles and a safety stripe.
    for(const s of [-1,1]) {
      const x=s*.641;
      k.box(night,x,1.231,.205,1.28,2.466,.107);
      k.box(0x476473,x,1.32,.268,1.17,2.114,.029);
      k.box(steel,x,.139,.272,1.169,.189,.047);
      k.box(pale,x,1.464,.289,1.16,.042,.013);
      k.tube(steel,s*.159,1.094,.336,.027,.556);
      for(const h of [.86,1.34]) k.box(steel,s*.159,h,.3,.056,.042,.107);
    }
  }
  k.box(c,0,3.09,.82,9.57,.199,2.05);
  k.box(c,0,3.378,1.805,6.23,.607,.11);
  k.sign(p.label,0,3.37,1.867,6.15,.558,false,theatre?'#851525':'#114b77');
  if(p.kind==='hospital') for(let i=0;i<9;i++) {
    const a=i*.698, x=3.64+.299*Math.cos(a),y=3.378+.299*Math.sin(a);
    k.ball([0xe4c536,0x42ae8d,0xef6466][i%3],x,y,1.943,.122,.112,.069);
  }
}

function civic(k:Kit,p:StreetPiece) {
  const court=p.kind==='court', bath=p.kind==='baths', wall=court||bath?0x80392b:stone;
  for (let i=-2;i<=2;i++) {
    const x=i*1.72;
    k.box(wall,x,2.211,-.09,1.728,4.506,.41);
    k.box(glass,x,1.31,.134,1.4,2.62,.08);
    for(let j=0;j<17;j++){
      const a=Math.PI*(j+.5)/17;
      k.box(pale,x+.709*Math.cos(a),2.59+.62*Math.sin(a),.21,.125,.167,.145,a-Math.PI/2);
      k.box(glass,x+.638*Math.cos(a),2.581+.292*Math.sin(a),.152,.143,.58*Math.sin(a),.053);
    }
    for(const s of [-1,1]){
      k.tube(stone,x+.793*s,1.286,.21,.104,2.573);
      k.box(court?rubber:stone,x+s*.23,1.31,.218,.035,2.62,.031);
    }
    if(court) for(let j=0;j<9;j++) k.tube(rubber,x+(j-4)*.146,1.25,.243,.02,2.53);
  }
  k.box(stone,0,4.369,.211,8.901,.27,.55);
  k.sign(p.label,0,3.743,.174,3.708,.514,false,bath?'#194149':court?'#57181f':'#afa490',court||bath?'#faedd3':'#33261d');
}

function cavell(k:Kit,p:StreetPiece) {
  const marble=0xd6d0c7;
  for(let i=0;i<3;i++) k.box(stone,0,.119+i*.23,0,2.27-.24*i,.235,2.1-.24*i);
  k.box(stone,0,2.87,-.22,1.39,4.37,.87);
  k.box(marble,0,5.138,-.22,1.462,.29,.936);
  k.box(stone,0,1.229,.51,1.31,1.22,1.04);
  k.sign(p.label,0,1.462,1.042,1.15,.241,false,'#beb4a1','#4a3a2d');
  k.sign('HUMANITY',0,4.642,.241,1.29,.225,false,'#beb4a1','#4a3a2d');
  k.tube(marble,0,2.421,.58,.367,1.202,.201);
  k.ball(marble,0,3.235,.584,.277,.392,.189);
  k.ball(marble,0,3.73,.614,.168,.207,.163);
  k.ball(pale,0,3.86,.589,.212,.096,.2);
  k.ball(marble,0,3.712,.769,.033,.045,.036);
  for(const s of [-1,1]) {
    k.ball(marble,s*.255,3.08,.646,.097,.337,.109,s*.1,-.207);
    k.ball(pale,s*.144,2.858,.807,.196,.083,.083,-.113*s);
    k.ball(marble,s*.105,5.473,-.22,.152,.337,.145);
  }
}

/** Glazed tesserae running into the brickwork on both sides of the railway arch. */
function mosaic(k:Kit,p:StreetPiece) {
  const r=p.width/2, tiles=[0x35747d,0x314765,0xb68f4c,0xc67745,0xe7ddbd];
  for(const s of [-1,1]) {
    k.box(0x654238,s*(r+.47),2.69,0,.94,5.44,5);
    k.box(0x382f2e,s*(r+.013),1.58,0,.1,3.156,4.74);
    for(let i=0;i<27;i++)for(let j=0;j<16;j++){
      const a=Math.sin(i*.361+s*1.3)*3.45+8, band=Math.abs(j-a);
      const colour=tiles[band<.75?4:band<2?2:band<3?3:(i+j)%2];
      k.box(colour,s*(r-.049),.21+j*.175,(i-13)*.172,.064,.169,.164);
    }
  }
  for(let i=0;i<45;i++){
    const a=(i+.5)*Math.PI/45, x=r*Math.cos(a),y=3.16+2.31*Math.sin(a);
    k.box(i%2?0x83503b:0x754535,x,y,0,.377,.64,5,Math.atan2(2.31*Math.cos(a),-r*Math.sin(a)));
  }
  k.box(0x63463c,0,5.93,0,p.width+1.88,.593,5);
  k.sign(p.label,-r-.476,2.3,2.51,.891,.231,false,'#ebead7','#181922');
}

export function stop(k:Kit,p:StreetPiece) {
  switch(p.kind){
    case 'mosaic':mosaic(k,p);break;
    case 'flat':case 'stage':case 'black':case 'knocker': doorway(k,p); break;
    case 'books':books(k,p); break;
    case 'ward':case 'coach':case 'hospital':case 'theatre':glasshouse(k,p);break;
    case 'court':case 'inigo':case 'baths':civic(k,p);break;
    case 'memorial':cavell(k,p);break;
    case 'hoarding':
      for(let i=-2;i<=2;i++)k.box(i%2?0x267671:0x327c85,i*.79,1.208,0,.782,2.416,.115);
      k.sign(p.label,0,1.78,.085,3.64,.45,false,'#114777');
      for(let i=0;i<8;i++)k.ball([red,0xffb833,pale][i%3],i*.435-1.52,.78+.38*Math.sin(i),.063,.19,.22,.035);
      break;
    case 'plaque':
      for(const s of [-1,1]) k.tube(rubber,s*.836,1.24,0,.04,2.48);
      k.box(0x1e1b1a,0,2.31,0,2.39,.741,.105);
      k.sign(p.label,0,2.418,.066,2.332,.448,false,'#efe9db','#171718');
      k.sign('Formerly Arthur Street',0,2.079,.066,2.332,.225,false,'#efe9db','#292629');
      k.box(0xe5d4a2,.839,1.788,.097,.192,.312,.017,-.11);
      for(let j=0;j<5;j++) k.box(0x766662,.839,1.868-j*.032,.112,.134-j*.01,.009,.007,-.11);
      break;
    case 'mooring':
      k.tube(steel,0,1.22,0,.061,2.44);
      k.sign(p.label,0,2.12,.08,1.4,.46,false,'#192639');
      for(const s of [-1,1]) for(let i=0;i<32;i++) k.ball((i+4)%16<8?red:pale,.27*Math.cos(i*.196),1.19+.27*Math.sin(i*.196),s*.106,.066,.066,.062);
      break;
    case 'warning':
      cone(k,-.589,.04);cone(k,.589,.04);
      for(const s of [-1,1]) k.tube(steel,.349*s,.57,0,.029,1.14);
      k.sign(p.label,0,.946,.086,1.295,.537);
      break;
    case 'stop':case 'portal':
      k.tube(steel,0,1.39,0,.045,2.78);
      k.sign(p.label,0,2.578,.06,1.225,.377,false,p.kind==='stop'?'#aa1c29':'#214d88');
      if(p.kind==='stop')k.sign('BUS STOP',0,2.195,.06,.868,.293,false,'#e3e1d8','#172431');
      break;
    default:return false;
  }
  return true;
}
