import { CanvasTexture, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, type Group } from 'three';
import type { StreetPiece } from '../../../contracts';
import { Kit, orange, pale, rubber, steel } from './kit';

function bunting(k:Kit,width:number) {
  const colours=[0xe63232,0xff8c24,0xffdb3f,0x21935c,0x2852ba,0x772193];
  const n=Math.round(width/2), w=width/n;
  for(let i=0;i<n;i++) {
    const x=(i+.5)*w-width/2, a=x/width, y=7+4*a*a;
    k.box(rubber,x,y,0,w+.07,.024,.027,8*a/width);
    for(let j=0;j<6;j++) {
      const u=j/6;
      // The cloth curls up along the lee edge.
      k.box(colours[j],x+.075*u,y-.088-u*.97,.075*u,w*.82,.17,.026,8*a/width,.076,.18*Math.sin(i*2));
    }
  }
}

function boards(k:Kit,label:string) {
  for(let i=-3;i<=3;i++) {
    const x=1.22*i;
    k.box(i%2?0xbb854f:0xc8985e,x,1.26,0,1.21,2.5,.077);
    for(let n=0;n<14;n++) k.ball(0xa27442,x+.49*Math.sin(9*i+4*n),.21+2.1*n/14,.038,.02,.085+.05*Math.sin(n),.002);
    for(const s of [-1,1]) for(const y of [.18,1.23,2.34]) k.tube(steel,x+s*.52,y,.039,.014,.012,.014,0,1.57);
  }
  for(const h of [.39,2.04]) k.box(0x92603e,0,h,.068,8.54,.1,.067);
  k.sign(label,0,1.19,.108,2.2,.54,false,'#166557','#ffdc58');
  for(const s of [-1,1]) {
    for(let j=-6;j<=6;j++) {
      const a=.22*j;
      k.ball([0x2d9175,0xdf3a54,0xf3bb28,0x4a74b7][Math.abs(j)%4],s*2.74+.65*Math.sin(a),.51+.86*Math.cos(a),.106,.102,.45,.025,-a);
    }
    k.ball(0xedd6a0,s*2.74,.51,.13,.34,.31,.02);
  }
}

function display(k:Kit) {
  for(const s of [-1,1]) {
    k.tube(0x344238,1.26*s,.37,0,.28,.74,.45);
    k.tube(0x926c41,1.26*s,.71,0,.47,.07);
  }
  const petal=[0xf2d6d9,0xe63056,0xf09614,0xbd4b94,0xe75273,0xf3cb5e];
  for(let i=0;i<57;i++) {
    const f=i/56, a=Math.max(0,Math.min(1,(f-.26)/.48))*Math.PI;
    const x=1.26*Math.cos(a),y=.74+Math.min(.26,f,1-f)*4.4+Math.sin(a)*1.26;
    k.ball(0x305935,x,y,0,.34,.34,.31);
    for(let j=0;j<7;j++) {
      const t=j*6.28/7+i*2.1;
      k.ball(petal[(i*i*17+j*i+j*3)%6],x+.29*Math.cos(a)*Math.sin(t),y+.29*Math.sin(a)*Math.sin(t),.3*Math.cos(t),.095,.084,.095);
      if(j%2===0) k.ball(0x507034,x+.34*Math.cos(a)*Math.sin(t),y+.33*Math.sin(a)*Math.sin(t),.33*Math.cos(t),.074,.126,.04,i+j);
    }
  }
}

function costume(k:Kit) {
  // A sheet ghost with an orange bucket, and a witch with a twig broom.
  for(const s of [-1,1]) {
    const x=.49*s;
    for(const foot of [-1,1]) {
      k.tube(rubber,x+foot*.105,.23,0,.057,.42);
      k.ball(rubber,x+foot*.105,.07,.08,.082,.066,.178);
    }
    const c=s<0?pale:0x392943;
    k.tube(c,x,.88,0,.353,1.18,.203);
    k.ball(c,x,1.44,0,.211,.213,.196);
    if(s<0) {
      for(let j=0;j<14;j++) k.ball(c,x+.29*Math.cos(j*.45),.31,.29*Math.sin(j*.45),.068,.1,.074);
      for(const u of [-1,1]) k.ball(rubber,x+u*.073,1.45,.18,.041,.064,.021);
    } else {
      k.ball(0xab6c54,x,1.52,.07,.124,.161,.129);
      for(const u of [-1,1]) {
        k.ball(0x281e1c,x+u*.046,1.528,.188,.011,.007,.008);
        k.ball(0x202028,x+u*.118,1.454,.048,.047,.176,.096,.16*u);
      }
      k.ball(0xb7826a,x,1.505,.2,.017,.027,.021);
      k.ball(0x812a2b,x,1.462,.189,.032,.007,.008);
      k.ball(rubber,x,1.65,.05,.35,.04,.324,.09);
      k.tube(rubber,x-.068,1.89,.032,.19,.53,.007,.25);
      k.tube(0x994233,x,1.697,.04,.179,.049,.168,.25);
      k.tube(0x986634,x+.322,.88,.26,.018,1.71,.018,-.17);
      k.tube(0x765032,x+.21,.27,.26,.135,.48,.042,-.17);
    }
    for(const u of [-1,1]) k.ball(c,x+u*.214,1.128,.104,.078,.278,.091,u*.32,-.39);
  }
  k.ball(orange,-.158,.744,.239,.152,.13,.128);
  for(const s of [-1,1]) k.ball(rubber,-.158+s*.058,.774,.353,.026,.027,.014);
  k.ball(rubber,-.158,.696,.353,.064,.018,.011);
}

function smoke(k:Kit) {
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d')!, grad=ctx.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'#fff'); grad.addColorStop(.48,'#ffffff88'); grad.addColorStop(1,'#ffffff00');
  ctx.fillStyle=grad; ctx.fillRect(0,0,128,128);
  const map=new CanvasTexture(canvas);
  for(let i=0;i<14;i++) {
    const m=new Mesh(new PlaneGeometry(1,1),new MeshBasicMaterial({map,transparent:true,opacity:.15,depthWrite:false,side:DoubleSide,color:0xaaa9a4}));
    k.group.add(m);
  }
}

export function drift(g:Group,time:number) {
  g.children.forEach((m,i)=>{
    const t=(time/16+i/14)%1, d=5+t*13;
    m.scale.setScalar(d); m.position.set(18*t,1+6*t+Math.sin(i),Math.cos(i*7)*2);
    m.rotation.set(.24,1.27*i,.1*time+i);
    (m as Mesh<PlaneGeometry,MeshBasicMaterial>).material.opacity=.38*Math.sin(Math.PI*t);
  });
}

export function seasonal(k:Kit,p:StreetPiece):boolean {
  switch(p.kind) {
    case 'crossing':
      for(let i=-6;i<=6;i++) k.box(0xe4e1d6,i*p.width/13,.035,0,p.width/26,.016,2.86);
      break;
    case 'kiosk': {
      const glow=new Mesh(new PlaneGeometry(.64,1.58), new MeshBasicMaterial({color:0xffc673,transparent:true,opacity:.21,depthWrite:false}));
      glow.position.set(0,1.146,.378); k.group.add(glow);
      const lamp=new Mesh(new PlaneGeometry(.62,.077),new MeshBasicMaterial({color:0xffecb3}));
      lamp.position.set(0,1.89,.34); k.group.add(lamp); break;
    }
    case 'rainbow': bunting(k,p.width); break;
    case 'boards': boards(k,p.label); break;
    case 'flowers': display(k); break;
    case 'costume': costume(k); break;
    case 'smoke': smoke(k); break;
    case 'blossom':
      for(let i=0;i<180;i++) {
        const r=.66+(i%31)*.1;
        k.box(i%2?0xffdada:0xf2aeb8,r*Math.cos(i),.029,r*Math.sin(i),.082,.008,.036,0,0,i);
      }
      break;
    default:return false;
  }
  return true;
}
