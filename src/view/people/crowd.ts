import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  FloatType,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  RGBAFormat,
  SkinnedMesh,
  type WebGLRenderer,
} from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import type { PedAnim } from '../../contracts/sim';
import type { CityView } from '../contracts';
import { subImage } from '../core/gpu';
import type { Look } from './cast';
import type { Lease } from './models';
import { umbrella } from './props';
import { Rig } from './rig';

export const crowdReady = MeshoptSimplifier.ready;
type City = Pick<CityView, 'adopt'>;
type Batch = InstancedMesh<BufferGeometry, MeshStandardMaterial>;
const colour = new Color(),
  poseMatrix = new Matrix4();

/** One row per instance, four texels per joint. Local joint transforms precede
 * the instance transform; leave the city's lighting chunks intact. */
function paletteSkin(m: MeshStandardMaterial, palette: DataTexture, far: boolean) {
  const original = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => key + '-crowd-' + far;
  m.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer);
    shader.uniforms.poses = { value: palette };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <skinning_pars_vertex>',
        `
        attribute vec4 skinIndex;
        attribute vec4 skinWeight;
        uniform highp sampler2D poses;
        mat4 joint(float i) {
          ivec2 p=ivec2(int(i)*4,gl_InstanceID);
          return mat4(texelFetch(poses,p,0),texelFetch(poses,p+ivec2(1,0),0),
            texelFetch(poses,p+ivec2(2,0),0),texelFetch(poses,p+ivec2(3,0),0));
        }`
      )
      .replace(
        '#include <skinbase_vertex>',
        far
          ? 'mat4 pose=joint(skinIndex.x);'
          : `
        mat4 pose=joint(skinIndex.x)*skinWeight.x+joint(skinIndex.y)*skinWeight.y+
                  joint(skinIndex.z)*skinWeight.z+joint(skinIndex.w)*skinWeight.w;`
      )
      .replace('#include <skinnormal_vertex>', 'objectNormal=mat3(pose)*objectNormal;')
      .replace('#include <skinning_vertex>', 'transformed=(pose*vec4(transformed,1.)).xyz;');
  };
}

function reduce(mesh: SkinnedMesh, far: boolean) {
  const source = mesh.geometry;
  const geometry = new BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) {
    geometry.setAttribute(name, source.getAttribute(name).clone());
  }
  const indices = source.index!.array as Uint16Array;
  const pos = geometry.getAttribute('position').array as Float32Array;
  const target = mesh.name === 'body' ? (far ? 278 : 1820) : mesh.name === 'head' ? (far ? 98 : 792) : 238;
  const count = Math.min(indices.length, 3 * target);
  const [index] = far
    ? MeshoptSimplifier.simplifySloppy(indices, pos, 3, null, count, 1)
    : MeshoptSimplifier.simplify(indices, pos, 3, count, 0.13, ['Prune']);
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
  if (!count) return;
  batch.instanceMatrix.needsUpdate = true;
  if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
}

/** Grow in pages so a busy crossing never drops a pedestrian. No Object3D per extra. */
class Page {
  private readonly bones: Float32Array;
  private readonly palette: DataTexture;
  private readonly batches: Batch[] = [];
  count = 0;
  static capacity = 64;
  constructor(group: Group, city: City, parts: SkinnedMesh[], far: boolean) {
    const joints = parts[0].skeleton.bones.length;
    this.bones = new Float32Array(joints * 16 * Page.capacity);
    this.palette = new DataTexture(this.bones, 4 * joints, Page.capacity, RGBAFormat, FloatType);
    this.palette.needsUpdate = true;
    for (const part of parts) {
      if (far && part.name === 'opacity') continue;
      const mat = city.adopt((part.material as MeshStandardMaterial).clone(), 'person');
      paletteSkin(mat, this.palette, far);
      const batch = makeBatch(reduce(part, far), mat, Page.capacity);
      this.batches.push(batch);
      group.add(batch);
    }
  }
  put(matrices: Float32Array, transform: Matrix4, look: Look) {
    const i = this.count++;
    this.bones.set(matrices, matrices.length * i);
    for (const b of this.batches) {
      b.setMatrixAt(i, transform);
      if (b.material.name === 'body') b.setColorAt(i, colour.set(look.clothes ?? 0xffffff));
      if (b.material.name === 'head') b.setColorAt(i, colour.set(look.skin ?? 0xffffff));
    }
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
    still: boolean
  ) {
    const pages = this.pages[+far];
    let page = pages.find((p) => p.count < Page.capacity);
    if (!page) pages.push((page = new Page(this.group, this.city, this.parts, far)));
    this.rig.pose(anim, t, phase, transition, undefined, still);
    const { Head, Spine2, Pelvis } = this.rig.joint;
    Head.scale.x =
      (look.face === 'broad' ? 1.09 : look.face === 'long' ? 0.91 : look.face === 'fine' ? 0.94 : 1) /
      Math.sqrt(look.build ?? 1);
    Head.scale.y = look.face === 'long' ? 1.05 : look.face === 'broad' ? 0.96 : 1;
    const size = look.age <= 8 ? 1.28 : look.age < 18 ? 1.17 : 1;
    Head.scale.z = 1;
    Head.scale.multiplyScalar(size);
    Spine2.rotation.x += Math.max(0, look.age - 47) * 0.003;
    Pelvis.updateMatrixWorld(true);
    const skel = this.parts[0].skeleton;
    skel.update();
    page.put(skel.boneMatrices!, transform, look);
    if (anim === 'umbrella') {
      poseMatrix.identity().copyPosition(this.rig.joint.RHand.matrixWorld);
      rain.put(poseMatrix.premultiply(transform));
    }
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
    const pieces = umbrella(new Object3D());
    this.meshes[page] = [...pieces.children].map((o) => {
      const { geometry, material } = o as Mesh<BufferGeometry, MeshStandardMaterial>;
      o.updateMatrix();
      const batch = makeBatch(geometry.applyMatrix4(o.matrix), this.city.adopt(material, 'person'), Page.capacity);
      this.group.add(batch);
      return batch;
    });
  }
  put(matrix: Matrix4) {
    const i = this.count++,
      page = Math.floor(i / Page.capacity);
    if (!this.meshes[page]) this.open(page);
    for (const mesh of this.meshes[page]) mesh.setMatrixAt(i % Page.capacity, matrix);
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
