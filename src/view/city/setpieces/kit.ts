import { BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CityView } from '../../contracts';

export const rubber = 0x282729, orange = 0xe95315, red = 0xbb1d25, pale = 0xe7e3d7, steel = 0x717a80;

/** Workshop coordinates, in metres. The viewer approaches from +z. One draw for all the painted parts. */
export class Kit {
  private parts: BufferGeometry[] = [];
  readonly group = new Group();
  constructor(readonly city: CityView) {}
  private add(g: BufferGeometry, colour: number, x: number, y: number, z: number, rz: number, rx: number, ry: number) {
    g.rotateZ(rz); g.rotateX(rx); g.rotateY(ry); g.translate(x,y,z);
    const rgb = new Color(colour), colors = [], pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const grime = Math.min(1, .64 + Math.max(0,pos.getY(i)) * 1.35);
      colors.push(rgb.r*grime, rgb.g*grime, rgb.b*grime);
    }
    g.setAttribute('color', new Float32BufferAttribute(colors, 3)); this.parts.push(g);
  }
  box(c: number,x: number,y: number,z: number,w: number,h: number,d: number,rz=0,rx=0,ry=0) {
    this.add(new BoxGeometry(w,h,d), c,x,y,z,rz,rx,ry);
  }
  tube(c: number,x: number,y: number,z: number,r: number,h: number,top=r,rz=0,rx=0) {
    this.add(new CylinderGeometry(top,r,h,12), c,x,y,z,rz,rx,0);
  }
  ball(c: number,x: number,y: number,z: number,w: number,h: number,d: number,rz=0,rx=0,ry=0) {
    this.add(new SphereGeometry(1,10,7).scale(w,h,d), c,x,y,z,rz,rx,ry);
  }
  sign(label: string,x: number,y: number,z: number,w: number,h: number,back=false,ground='#a61920',ink='#f5f2df') {
    const canvas = document.createElement('canvas'); canvas.width=Math.max(512,Math.min(2048,Math.round(104*w/h))); canvas.height=Math.round(canvas.width*h/w);
    const ctx = canvas.getContext('2d')!, height = canvas.height;
    ctx.scale(canvas.width/512,1);
    ctx.fillStyle=ground; ctx.fillRect(0,0,512,height); ctx.strokeStyle=ink; ctx.lineWidth=8;
    ctx.beginPath(); ctx.roundRect(12,12,488,height-24,14); ctx.stroke();
    ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle=ink;
    const lines = label.split('|'), line = (height-44)/lines.length;
    ctx.font = 'bold '+Math.min(154,Math.max(12,Math.round(line*.89)))+'px sans-serif';
    lines.forEach((s,i) => ctx.fillText(s,256,26+(i+.5)*line,444));
    const map = new CanvasTexture(canvas); map.colorSpace=SRGBColorSpace; map.anisotropy=4;
    const face = new Mesh(new PlaneGeometry(w,h),this.city.adopt(new MeshStandardMaterial({ map, emissive:0xffffff,emissiveMap:map,emissiveIntensity:.079,roughness:.74 }),'prop'));
    face.position.set(x,y,z); if (back) face.rotation.y=Math.PI; this.group.add(face);
  }
  finish(warm = false) {
    if (this.parts.length) {
      const g = mergeGeometries(this.parts);
      const mesh = new Mesh(g, this.city.adopt(new MeshStandardMaterial({vertexColors:true,roughness:.74}),'prop'));
      // Freshly laid asphalt melts snow until the repair has gone cold.
      if (warm) {
        const m = mesh.material, shade = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey();
        m.onBeforeCompile = (s,r) => {
          shade(s,r);
          s.uniforms.uSnow = {value:0};
        };
        m.customProgramCacheKey = () => key+'-warm';
      }
      mesh.castShadow=true; mesh.receiveShadow=true; this.group.add(mesh); this.parts=[];
    }
    return this.group;
  }
}
export function remove(o: Object3D) {
  o.removeFromParent();
  o.traverse(m => {
    if (m instanceof Mesh) { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); }
  });
}
export function cone(k: Kit,x: number,z: number) {
  k.box(rubber,x,.039,z,.415,.085,.415,0,0,x*.11);
  k.tube(orange,x,.222,z,.168,.288,.114); k.tube(pale,x,.473,z,.115,.214,.072);
  k.tube(orange,x,.657,z,.073,.156,.042); k.tube(rubber,x,.737,z,.026,.006);
}
export function fence(k: Kit,x: number,z: number,w: number) {
  for (const s of [-1,1]) {
    const px = x+s*(w/2-.085);
    k.box(rubber,px,.052,z,.145,.11,.57,0,0,s*.18);
    k.box(orange,px,.538,z,.091,.93,.069);
    k.box(orange,x,.645+s*.28,z,w,.175,.072);
  }
  const count = Math.ceil(w/.21);
  for (let i=1;i<count;i++) k.box(orange,x-w/2+i*w/count,.63,z,.053,.49,.043);
  for (let i=0;i<6;i++) k.box(i%2 ? red : pale,x+w*((i+.5)/6-.5),.925,z,w/6,.136,.085);
  k.box(orange,x,.23,z,w,.145,.064);
}
