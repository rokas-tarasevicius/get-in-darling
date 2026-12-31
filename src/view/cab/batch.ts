import { BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Texture } from 'three';
import { scrap } from '../core/forge';
import { copier, unseen } from './street';
import type { CityView } from '../contracts';
import { disposeModel, meshes } from './vehicles';
import { refine, Surface } from './finish';

// Each rigid part has a single joint. Slot zero is the fixed coachwork. Keep
// the exact sockets for the mirror, meter, passengers and camera on the CPU.
const moving = /^(Wheel[FR][LR]|Hub[FR][LR]|DoorRL|SteeringWheel|Wiper[LR]|SpeedNeedle|PowerNeedle|IndicatorStalk|GearCursor|RearViewMirror|Horn|Button|ButtonBase)$/;
const signals = ['Reflector', 'Tail', 'Brake', 'Reverse', 'AmberL', 'AmberR', 'Head', 'Daylight', 'Needle'];
type Piece = { g: BufferGeometry; m: MeshStandardMaterial; socket: Object3D; joint: number; signal: number };
type Link = { socket: Object3D; bind: Matrix4; delta: Matrix4 };
const hidden = new Matrix4().makeScale(0,0,0);

/** Merge meshes by material once at load time. The two distant models have no
 * bake, so convert their plain metal/rough materials to the same layout. */
function join(name: string, pieces: Piece[]) {
  const g = new BufferGeometry();
  let n = 0, length = 0;
  for (const p of pieces) { n += p.g.attributes.position.count; length += p.g.index!.count; }
  const index = n > 65535 ? new Uint32Array(length) : new Uint16Array(length);
  const attr = (name: string, size: number) => {
    const a = new BufferAttribute(new Float32Array(n * size), size);
    g.setAttribute(name, a); return a;
  };
  const pos = attr('position',3), normal = attr('normal',3), uv = attr('uv',2);
  const color = attr('color',4), joint = attr('cabJoint',1);
  const info = name === 'Parts' || name === 'Lamps' ? attr('color_1',4) : null;
  let v = 0, k = 0;
  for (const {g: geometry, m, socket, joint: id, signal} of pieces) {
    const a = geometry.attributes, p = a.position, t = a.uv, b = a.color, f = a.color_1;
    const origin = socket.position, ix = geometry.index!;
    for (let i = 0; i < ix.count; i++) index[k++] = ix.getX(i) + v;
    for (let i = 0; i < p.count; i++, v++) {
      pos.setXYZ(v,p.getX(i)+origin.x,p.getY(i)+origin.y,p.getZ(i)+origin.z);
      normal.setXYZ(v,a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i));
      joint.setX(v,id);
      if (t) uv.setXY(v,t.getX(i),t.getY(i));
      if (b) color.setXYZW(v,b.getX(i),b.getY(i),b.getZ(i),b.itemSize === 4 ? b.getW(i) : 1);
      else color.setXYZW(v,1,1,1,1);
      if (!info) continue;
      if (signal >= 0) info.setXYZW(v,m.color.r,m.color.g,m.color.b,signal);
      else if (f) info.setXYZW(v,f.getX(i),f.getY(i),f.getZ(i),f.getW(i));
      else {
        const light = b?.getX(i) ?? 1;
        color.setXYZW(v,m.color.r*light,m.color.g*light,m.color.b*light,b ? 0 : 1);
        info.setXYZW(v,Math.max(.001,light),m.roughness,m.metalness,0);
      }
    }
  }
  g.setIndex(new BufferAttribute(index,1));
  g.computeBoundingSphere();
  if (pieces.some(p=>p.socket.name === 'DoorRL')) g.boundingSphere!.radius += 1.5;
  return g;
}

/** A corner of everything the cab is made of, long before the cab is here: the city makes its shaders while nothing else is ready to be done. */
export function standIns(city: CityView): Mesh[] {
  const blank = new Texture(), g = scrap({ position:3, normal:3, uv:2, color:4, color_1:4, cabJoint:1 });
  const surface = new Surface(blank, blank, { uniforms: unseen() });
  const own = ['Paint','Parts','Glass','Gap'].map(name => {
    const m = refine(new MeshStandardMaterial(), name);
    if (m.transparent) m.forceSinglePass = true;
    city.adopt(m, 'vehicle'); surface.apply(m, [new Matrix4()]);
    return new Mesh(g, m);
  });
  // A number plate, the face of the meter, and what puts the street on the lacquer.
  return [...own, ...[city.adopt(new MeshStandardMaterial({ map: blank, emissiveMap: blank }), 'vehicle'), new MeshBasicMaterial({ map: blank })].map(m => new Mesh(g, m)), new Mesh(scrap({ position:3, uv:2 }), copier())];
}

export class Batches {
  readonly nodes = new Map<string, Object3D>();
  readonly joints = [new Matrix4()];
  private links: Link[] = [];
  private sign?: MeshStandardMaterial;
  private display?: MeshStandardMaterial;

  constructor(model: Group, city: CityView, surface: Surface, screens: Texture) {
    const groups = new Map<string,Piece[]>();
    for (const part of model.children) {
      const socket = new Object3D();
      socket.name = part.name;
      socket.visible = part.visible;
      socket.position.copy(part.position);
      this.nodes.set(part.name, socket);
      let joint = 0;
      if (moving.test(part.name)) {
        socket.updateMatrix();
        const delta = new Matrix4();
        joint = this.joints.push(delta)-1;
        this.links.push({ socket, delta, bind: socket.matrix.clone().invert() });
      }
      meshes(part, mesh => {
        const m = mesh.material;
        if (part.name === 'MeterScreen') return; // Live canvas replaces the blank face.
        const signal = signals.indexOf(m.name === 'Amber' ? 'Amber'+part.name.slice(-1) : m.name);
        const name = signal >= 0 ? 'Lamps' : m.name === 'Rubber' && !part.name.startsWith('Wheel') ? 'Parts'
          : ['Glass','Lens','Paint','Gap','Rubber','Hire','Partition','Screen'].includes(m.name) ? m.name : 'Parts';
        const pieces = groups.get(name) ?? [];
        pieces.push({g:mesh.geometry,m,socket,joint,signal});
        groups.set(name,pieces);
      });
    }
    const batches: Mesh[] = [];
    for (const [name, pieces] of groups) {
      const m = refine(pieces[0].m, name);
      if (m.transparent) { m.depthWrite = false; m.forceSinglePass = true; }
      if (name === 'Screen') {
        this.display = m; surface.screens.value = screens; m.emissiveMap = null; m.emissive.setHex(0xffffff); m.color.setHex(0);
      }
      if (name === 'Hire') this.sign = m;
      city.adopt(m, 'vehicle');
      surface.apply(m, this.joints);
      const mesh = new Mesh(join(name,pieces), m);
      mesh.name = name;
      mesh.castShadow = city.quality !== 'low' && (name === 'Gap' || name === 'Rubber');
      mesh.receiveShadow = true;
      batches.push(mesh);
    }
    disposeModel(model);
    model.clear();
    // These are the two sockets with live children. The rest are pose
    // controls and anchors, which cost no scene traversal each frame.
    model.add(...batches);
    for (const name of ['MeterScreen','RearViewMirror']) {
      const socket = this.nodes.get(name);
      if (socket) model.add(socket);
    }
  }

  sync(hire: boolean, headlights: boolean) {
    for (const {socket,bind,delta} of this.links) {
      if (!socket.visible) delta.copy(hidden);
      else { socket.updateMatrix(); delta.multiplyMatrices(socket.matrix,bind); }
    }
    if (this.sign) {
      this.sign.color.setHex(hire ? 0xff6a00 : 0x6a3a14);
      this.sign.emissive.copy(this.sign.color);
      this.sign.emissiveIntensity = hire ? 1.35 : 0;
    }
    if (this.display) this.display.emissiveIntensity = headlights ? .63 : 1.5;
  }
}
