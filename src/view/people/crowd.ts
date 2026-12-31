import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  FloatType,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  RGBAFormat,
  SkinnedMesh,
  Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import type { PedAnim } from '../../contracts/sim';
import type { CityView } from '../contracts';
import { later, scrap } from '../core/forge';
import { subImage } from '../core/gpu';
import type { Look } from './cast';
import { dyeable, TEXELS, writeWear } from './dye';
import type { Lease } from './models';
import { umbrella } from './props';
import { HANGS, type Haberdashery } from './gear';
import { Joints } from './joints';
import { Rig } from './rig';
import type { Gear } from './wardrobe';

export const crowdReady = MeshoptSimplifier.ready;
type City = Pick<CityView, 'adopt'> & { quality?: CityView['quality'] };
type Batch = InstancedMesh<BufferGeometry, MeshStandardMaterial>;
const poseMatrix = new Matrix4(), hung = new Matrix4(), turned = new Matrix4(), tints = new Map<number, Color>(), CALL: readonly Gear[] = [{ kind: 'phone', colour: 0xffffff }];
const tint = (hex: number): Color => { let c = tints.get(hex); if (!c) tints.set(hex, (c = new Color(hex))); return c; };
/** Where the telephone is: from between the wrists, and from the wrist of the right hand (its bones all lie as in the pose the clothes were cut in: the fingers point down and out, the palm faces the body). */
const PHOTO = new Matrix4().makeRotationZ(Math.PI / 2).premultiply(new Matrix4().makeRotationY(Math.PI)).setPosition(0, 0.09, 0.075), READING = ((f, p) => { const x = new Vector3().crossVectors(f, p); return new Matrix4().makeBasis(x, f, p).setPosition(f.clone().multiplyScalar(0.1).addScaledVector(p, 0.026)); })(new Vector3(-0.62, -0.73, 0.3).normalize(), new Vector3(0.76, -0.65, 0).normalize());
/** Hangs what somebody carries on their joints. `frame` says where a joint is, `root` where the person stands. */
export function hang(shop: Haberdashery, rig: Rig, look: Look, anim: PedAnim, distance: number, root: Matrix4, frame: (bone: Object3D, to: Matrix4) => Matrix4): void {
  const calls = anim === 'phone' || anim === 'photo', j = rig.joint; for (let k = 0; k < 2; k++) for (const g of k ? (calls ? CALL : []) : look.gear ?? []) {
    const { on, far } = HANGS[g.kind]; if (distance > far) continue;
    if (on === 'Head') frame(j.Head, hung).multiply(turned.makeTranslation(0, j.LEye.position.y, j.LEye.position.z - 0.085));
    else if (on === 'Spine2') frame(j.Spine2, hung).multiply(turned.makeTranslation(j.Neck.position));
    else if (on === 'LHand') { if (calls || anim === 'fall' || anim === 'dance') continue; /* a bag hangs straight down, however the hand is turned */ frame(j.LHand, hung); const e = hung.elements, x = e[12]!, y = e[13]!, z = e[14]!; hung.copy(root).setPosition(x, y, z).multiply(turned.makeTranslation(0.045, 0, 0)); }
    else if (anim === 'photo') { // lying between both hands, the screen towards the face
      frame(j.RHand, hung); const e = hung.elements, x = e[12]!, y = e[13]!, z = e[14]!; frame(j.LHand, hung); frame(j.Spine2, turned); const mx = (x + e[12]!) / 2, my = (y + e[13]!) / 2, mz = (z + e[14]!) / 2; hung.copy(turned).setPosition(mx, my, mz).multiply(PHOTO);
    } else frame(j.RHand, hung).multiply(READING); // in the palm, along the fingers
    shop.put(g.kind, hung, tint(g.colour));
  }
}

/** One row per instance, four texels per joint and what they have on at the end (`dye.ts`). Local joint transforms precede
 * the instance transform; leave the city's lighting chunks intact. */
function paletteSkin(m: MeshStandardMaterial, palette: DataTexture, far: boolean) {
  const original = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => key + '-crowd';
  m.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer);
    shader.uniforms.poses = { value: palette };
    shader.uniforms.stiff = { value: far }; // far off fewer joints will do: a question and not a shader of its own
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <skinning_pars_vertex>',
        `
        attribute vec4 skinIndex;
        attribute vec4 skinWeight;
        uniform highp sampler2D poses; uniform bool stiff;
        mat4 joint(float i) {
          ivec2 p=ivec2(int(i)*4,gl_InstanceID);
          return mat4(texelFetch(poses,p,0),texelFetch(poses,p+ivec2(1,0),0),
            texelFetch(poses,p+ivec2(2,0),0),texelFetch(poses,p+ivec2(3,0),0));
        }`
      )
      .replace(
        '#include <skinbase_vertex>',
        `
        // Far off two bones to a point: with one the knees came apart.
        mat4 pose=stiff ? (joint(skinIndex.x)*skinWeight.x+joint(skinIndex.y)*skinWeight.y)/max(skinWeight.x+skinWeight.y,.001) :
                  joint(skinIndex.x)*skinWeight.x+joint(skinIndex.y)*skinWeight.y+
                  joint(skinIndex.z)*skinWeight.z+joint(skinIndex.w)*skinWeight.w;`
      )
      .replace('#include <skinnormal_vertex>', 'objectNormal=mat3(pose)*objectNormal;')
      .replace('#include <skinning_vertex>', 'transformed=(pose*vec4(transformed,1.)).xyz;');
  };
}

function reduce(mesh: SkinnedMesh, far: boolean, spare: boolean) {
  const source = mesh.geometry;
  const geometry = new BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) {
    geometry.setAttribute(name, source.getAttribute(name).clone());
  }
  const indices = source.index!.array as Uint16Array;
  const pos = geometry.getAttribute('position').array as Float32Array;
  const target = mesh.name === 'body' ? (far ? (spare ? 400 : 660) : 1820) : mesh.name === 'head' ? (far ? (spare ? 140 : 240) : 792) : 238;
  const count = Math.min(indices.length, 3 * target);
  // Along the seams of the photograph, or a red shirt runs into white trousers.
  const [index] = MeshoptSimplifier.simplify(indices, pos, 3, count, far ? 1 : 0.13, far ? ['Prune', 'Permissive'] : ['Prune']);
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

function makeBatch(geo: BufferGeometry, m: MeshStandardMaterial, capacity: number) {
  const mesh = new InstancedMesh(geo, m, capacity);
  mesh.frustumCulled = false; // PeopleView already culled per person.
  mesh.count = 0;
  return mesh;
}

function upload(batch: Batch, count: number) {
  batch.count = count;
  batch.visible = count > 0;
  if (!count) return;
  for (const a of [batch.instanceMatrix, batch.instanceColor]) if (a) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, count * a.itemSize);
    a.needsUpdate = true;
  }
}

/** Somebody, a head of hair and a hat, before anybody has arrived: see `scrap`. */
export function standIns(city: City): Mesh[] {
  const map = new Texture(), palette = new DataTexture(new Float32Array(4 * TEXELS), TEXELS, 1, RGBAFormat, FloatType);
  const g = scrap({ position: 3, normal: 3, uv: 2, skinIndex: 4, skinWeight: 4 });
  const hat = new InstancedMesh(scrap({ position: 3, normal: 3, color: 3, uv: 2 }), city.adopt(new MeshStandardMaterial({ vertexColors: true, side: DoubleSide }), 'person'), 1);
  hat.setColorAt(0, new Color(1, 1, 1));
  return [hat, ...['body', 'opacity'].map((name) => {
    const m = new MeshStandardMaterial({ map, ...(name === 'opacity' ? { alphaTest: 0.5, side: DoubleSide } : {}) });
    m.name = name;
    dyeable(m, null);
    city.adopt(m, 'person');
    paletteSkin(m, palette, false);
    return new InstancedMesh(g, m, 1);
  })];
}

/** Grow in pages so a busy crossing never drops a pedestrian. No Object3D per extra. */
class Page {
  private readonly bones: Float32Array;
  /** Numbers for one body. */
  private readonly row: number;
  private readonly palette: DataTexture;
  private readonly batches: Batch[] = [];
  count = 0;
  static capacity = 64;
  constructor(group: Group, city: City, parts: SkinnedMesh[], far: boolean) {
    const joints = parts[0].skeleton.bones.length;
    this.row = joints * 16 + TEXELS * 4;
    this.bones = new Float32Array(this.row * Page.capacity);
    this.palette = new DataTexture(this.bones, 4 * joints + TEXELS, Page.capacity, RGBAFormat, FloatType);
    this.palette.needsUpdate = true;
    for (const part of parts) {
      if (far && part.name === 'opacity') continue;
      const mat = (part.material as MeshStandardMaterial).clone();
      dyeable(mat, (part.material as MeshStandardMaterial).map);
      city.adopt(mat, 'person');
      paletteSkin(mat, this.palette, far);
      const batch = makeBatch(reduce(part, far, city.quality === 'low'), mat, Page.capacity);
      // They all stand in the same place, whatever part of them it is: worked out once, sent once.
      if (this.batches.length) batch.instanceMatrix = this.batches[0].instanceMatrix;
      this.batches.push(batch);
      group.add(batch);
    }
  }
  put(joints: Joints, transform: Matrix4, look: Look) {
    const i = this.count++;
    joints.write(this.bones, this.row * i);
    this.batches[0].setMatrixAt(i, transform);
    writeWear(look, this.bones, this.row * (i + 1) - TEXELS * 4);
  }
  /** Only the rows of whoever is here go to the graphics chip (whole tables of all bodies would be 3 MB for every picture), and now: in the middle of a picture it would
   * have to put the half-finished one away first. */
  flush(r: WebGLRenderer) {
    if (this.count) {
      const gl = r.getContext() as WebGL2RenderingContext;
      subImage(r, this.palette, { w: this.palette.image.width, h: this.count, format: gl.RGBA, type: gl.FLOAT, data: this.bones });
    }
    for (const b of this.batches) upload(b, this.count);
    this.count = 0;
  }
  dispose() {
    for (const b of this.batches) {
      b.removeFromParent();
      b.dispose();
      b.material.dispose();
      b.geometry.dispose();
    }
    this.palette.dispose();
  }
}

export class CrowdModel {
  private readonly rig: Rig;
  private readonly joints: Joints;
  private readonly parts: SkinnedMesh[] = [];
  private readonly pages: Page[][] = [[], []];
  readonly height: number;
  constructor(
    private group: Group,
    private city: City,
    private lease: Lease
  ) {
    const actor = clone(lease.template);
    this.rig = new Rig(actor);
    this.height = this.rig.height;
    actor.traverse((o) => {
      if (o instanceof SkinnedMesh) this.parts.push(o);
    });
    this.joints = new Joints(this.parts[0].skeleton);
    for (const lod of [0, 1]) this.pages[lod].push(new Page(group, city, this.parts, lod === 1));
  }
  put(
    transform: Matrix4,
    look: Look,
    far: boolean,
    anim: PedAnim,
    t: number,
    phase: number,
    transition: number,
    rain: RainGear,
    still: boolean,
    shop: Haberdashery,
    distance: number,
    manner: number,
    was: PedAnim | undefined,
    since: number
  ) {
    const pages = this.pages[+far];
    let page = pages.find((p) => p.count < Page.capacity);
    if (!page) pages.push((page = new Page(this.group, this.city, this.parts, far)));
    this.rig.manner = manner;
    this.rig.was = was;
    this.rig.since = since;
    this.rig.pose(anim, t, phase, transition, undefined, still);
    const { Head, Spine2 } = this.rig.joint;
    Head.scale.x =
      (look.face === 'broad' ? 1.09 : look.face === 'long' ? 0.91 : look.face === 'fine' ? 0.94 : 1) /
      Math.sqrt(look.build ?? 1);
    Head.scale.y = look.face === 'long' ? 1.05 : look.face === 'broad' ? 0.96 : 1;
    const size = look.age <= 8 ? 1.28 : look.age < 18 ? 1.17 : 1;
    Head.scale.z = 1;
    Head.scale.multiplyScalar(size);
    Spine2.rotation.x += Math.max(0, look.age - 47) * 0.003;
    page.put(this.joints, transform, look);
    if (look.gear) hang(shop, this.rig, look, anim, distance, transform, (b, to) => this.joints.frame(b, to).premultiply(transform));
    if (anim === 'umbrella') rain.put(this.joints.place(this.rig.joint.RHand, poseMatrix).premultiply(transform), tint(look.brolly ?? 0x2a3a4d));
  }
  flush(r: WebGLRenderer) {
    for (const lod of this.pages) for (const p of lod) p.flush(r);
  }
  dispose() {
    for (const lod of this.pages) for (const p of lod) p.dispose();
    for (const mesh of this.parts) mesh.skeleton.dispose();
    this.lease.release();
  }
}

export class RainGear {
  private meshes: Batch[][] = [];
  private count = 0;
  constructor(
    private group: Group,
    private city: City
  ) {
    this.open(0); // now, so that the shaders of umbrellas are there before the rain is
  }
  private open(page: number) {
    const pieces = umbrella(new Object3D(), 0xffffff);
    this.meshes[page] = [...pieces.children].map((o, i) => {
      const { geometry, material } = o as Mesh<BufferGeometry, MeshStandardMaterial>;
      o.updateMatrix();
      const batch = later(makeBatch(geometry.applyMatrix4(o.matrix), this.city.adopt(material, 'person'), Page.capacity));
      if (i === 1) batch.setColorAt(0, new Color(1, 1, 1)); // the cloth: with its first colour later on it would need another shader
      this.group.add(batch);
      return batch;
    });
  }
  put(matrix: Matrix4, colour: Color) {
    const i = this.count++,
      page = Math.floor(i / Page.capacity);
    if (!this.meshes[page]) this.open(page);
    for (const mesh of this.meshes[page]) mesh.setMatrixAt(i % Page.capacity, matrix);
    this.meshes[page][1].setColorAt(i % Page.capacity, colour); // the first is the stick
  }
  flush() {
    for (const page of this.meshes) {
      for (const mesh of page) upload(mesh, Math.min(this.count, Page.capacity));
      this.count = Math.max(0, this.count - Page.capacity);
    }
  }
  dispose() {
    for (const page of this.meshes)
      for (const b of page) {
        b.removeFromParent();
        b.dispose();
        b.material.dispose();
        b.geometry.dispose();
      }
  }
}
