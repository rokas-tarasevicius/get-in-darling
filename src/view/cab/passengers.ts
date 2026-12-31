import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Vector3,
  Texture,
  SRGBColorSpace,
  ImageBitmapLoader,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { readCabKit, type CabState } from '../../contracts/sim';
import type { CabProp } from '../../contracts/story';
import type { CityView, FrameInput } from '../contracts';
import { meltStage } from '../cabin/luggage';
import { boarding } from '../people/boarding';
import { doorway } from '../people/door';
import { sitter, type Look } from '../people/cast';
import { seatedLook } from '../people/seated-look';
import { seatOrder, sit } from '../people/seats';
import { roofLoad } from './roof';

type Range = [vertex: number, count: number, first: number, length: number];
type Anchors = (name: string) => Object3D;
const empty: readonly CabProp[] = [],
  withLamp: readonly CabProp[] = ['lamp'];

/** A single indexed mesh stores the fitted poses in seat space. Only the
 * current occupants are copied to the GPU. Heads sample a shared portrait sheet. */
declare const __PLAIN__: boolean | undefined;
/** Published with a file for each figure (`tools/assets/people/seat-files.mjs`): `PLAIN=1`, which `npm run release` sets. A visit carries four of 282. */
const APART = typeof __PLAIN__ !== 'undefined' && __PLAIN__;
const loader = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** One figure: its corners from `start` on, and its faces, which count from `start`. */
interface Figure { source: BufferGeometry; start: number; count: number; first: number; length: number }

export class SeatAtlas {
  /** Goes up when a figure has come that somebody was waiting for. */ news = 0;
  private figures = new Map<string, Figure | 'coming'>();
  /** Everybody there is. */ readonly names: ReadonlySet<string>;
  private gone = false;
  constructor(
    model: Group,
    readonly portraits?: Texture<ImageBitmap>
  ) {
    const mesh = model.children[0] as Mesh;
    const { ranges, names } = mesh.userData as { ranges?: Record<string, Range>; names?: string[] };
    if (names) { this.names = new Set(names); this.keep('driver', mesh.geometry); }
    else { this.names = new Set(Object.keys(ranges!)); for (const [name, [start, count, first, length]] of Object.entries(ranges!)) this.figures.set(name, { source: mesh.geometry, start, count, first, length }); }
    for (const material of [mesh.material].flat()) material.dispose();
  }
  private keep(name: string, source: BufferGeometry) { this.figures.set(name, { source, start: 0, count: source.attributes.position.count, first: 0, length: source.index!.count }); }
  /** A figure, or nothing while it is on its way: then `news` says when to look again. */
  private figure(name: string): Figure | null {
    const f = this.figures.get(name); if (f) return f === 'coming' ? null : f; if (!this.names.has(name)) return null;
    this.figures.set(name, 'coming');
    loader().loadAsync(`${SeatAtlas.folder()}seats/${name}.glb`).then((m) => { const mesh = m.scene.children[0] as Mesh; for (const material of [mesh.material].flat()) material.dispose(); if (this.gone) mesh.geometry.dispose(); else { this.keep(name, mesh.geometry); this.news++; } },
      (e) => { console.warn('Somebody in the back is late: ' + name, String(e)); setTimeout(() => { this.figures.delete(name); this.news++; }, 8000); });
    return null;
  }
  private static folder() { return new URL(import.meta.env.BASE_URL + 'models/people/', document.baseURI).href; }

  static async load() {
    const folder = SeatAtlas.folder();
    const [model, bitmap] = await Promise.all([
      loader().loadAsync(folder + (APART ? 'seats/driver.glb' : 'seats.glb')),
      new ImageBitmapLoader().loadAsync(folder + 'seats.webp'),
    ]);
    const portraits = new Texture(bitmap);
    portraits.flipY = false;
    portraits.colorSpace = SRGBColorSpace;
    portraits.needsUpdate = true;
    return new SeatAtlas(model.scene, portraits);
  }

  dispose() {
    this.gone = true;
    for (const g of new Set([...this.figures.values()].flatMap((f) => (f === 'coming' ? [] : [f.source])))) g.dispose();
    this.portraits?.dispose();
    this.portraits?.image.close();
  }

  build(
    ids: readonly string[],
    looks: readonly Look[],
    poses: readonly string[],
    props: readonly CabProp[],
    melt: number,
    anchor: Anchors
  ) {
    const vertices: number[] = [],
      colours: number[] = [],
      faces: number[] = [],
      movement: number[] = [],
      uv: number[] = [];
    const at = new Object3D(),
      v = new Vector3(),
      c = new Color(),
      tint = new Color();
    const add = (key: string, look?: Look) => {
      const figure = this.figure(key); if (!figure) return;
      const { source, start, count, first, length } = figure, { position, color } = source.attributes, index = source.index!;
      const base = vertices.length / 3;
      at.updateMatrix();
      const driver = key === 'driver',
        extra = key.startsWith('extra-');
      const moving = look && !look.animal && key !== 'barrie';
      for (let i = start; i < start + count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(at.matrix);
        // Keep soles above the rubber mat, tall hats under the lining and
        // the ends of the coffin and the door behind the glass.
        v.x = Math.max(-0.745, Math.min(0.745, v.x));
        v.y = Math.max(0.378, Math.min(1.741 - 0.088 * v.x * v.x, v.y));
        v.z = Math.max(driver ? -0.817 : 0.31, Math.min(1.966, v.z));
        vertices.push(v.x, v.y, v.z);
        const mask = Math.round(color.getW(i) * 255);
        c.fromBufferAttribute(color, i);
        if (mask === 4) {
          const slot = Math.round(c.b * 255);
          uv.push(((slot % 16) + (2 + 108 * c.r) / 112) / 16, (Math.floor(slot / 16) + (2 + 108 * c.g) / 112) / 16);
          c.set(look?.skin ?? 0xffffff);
        } else {
          uv.push(1 / 32, 1 / 32);
          if (extra && (mask === 1 || mask === 2))
            c.multiply(tint.set((mask === 1 ? look?.clothes : look?.skin) ?? 0xffffff));
        }
        if (driver) {
          // Only a dark figure: nobody in particular, because it is you.
          const grey = 0.045 + 0.1 * (0.3 * c.r + 0.6 * c.g + 0.1 * c.b);
          c.setRGB(grey * 0.98, grey, grey * 1.06);
        }
        colours.push(c.r, c.g, c.b);
        movement.push(at.position.x, at.position.z, moving ? 1 : 0, mask === 3 ? 1 : 0);
      }
      for (let i = first; i < first + length; i++) faces.push(base + index.getX(i) - start);
    };
    at.position.copy(anchor('SeatDriver').position);
    at.rotation.y = Math.PI;
    add('driver');
    const driverCount = faces.length;
    if (!props.includes('horse'))
      ids.forEach((_, i) => {
        sit(at, ids, i, anchor);
        const key = poses[i],
          look = looks[i];
        if (this.names.has(key)) add(key, look);
        else {
          const size = look.height / 1.72;
          at.scale.set(size * (look.build ?? 1), size, size);
          add('extra-' + sitter(look.body), look);
          at.scale.setScalar(1);
        }
      });
    at.position.set(0, 0, 0);
    at.rotation.set(0, 0, 0);
    if (ids.includes('eileen')) add('bag-budgie');
    if (ids.includes('prewitt') && ids.includes('laurie')) add('bag-coat');
    if (ids.includes('carl') && !props.includes('door')) add('bag-door');
    for (const prop of props) {
      if (prop === 'mattress' || prop === 'rabbit-ears') continue;
      if (prop.startsWith('snowman')) {
        at.scale.set(1 - melt * 0.063, 1 - melt * 0.156, 1);
        at.position.set(0.447 * (1 - at.scale.x), 0.975 * (1 - at.scale.y) + 0.042 * melt, 0);
        add('bag-snowman');
        at.scale.setScalar(1);
        at.position.set(0, 0, 0);
      } else add('bag-' + prop);
    }
    const g = new BufferGeometry();
    g.setIndex(faces);
    g.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setAttribute('pivot', new Float32BufferAttribute(movement, 4));
    g.computeVertexNormals();
    const normals = g.attributes.normal;
    for (let i = 0; i < normals.count; i++) {
      const side = Math.abs(normals.getX(i));
      const light =
        (0.78 + 0.32 * normals.getY(i) + 0.17 * side) * Math.min(1, Math.max(0.32, vertices[i * 3 + 1] - 0.46));
      for (let channel = 0; channel < 3; channel++) colours[3 * i + channel] *= light;
    }
    g.deleteAttribute('normal');
    g.setAttribute('color', new Float32BufferAttribute(colours, 3));
    g.computeBoundingSphere();
    return { geometry: g, driverCount };
  }
}

/** The real seat anchors move with the same smoothed cab as the glass. */
export class Passengers {
  readonly root = new Group();
  private material = new MeshBasicMaterial({ vertexColors: true });
  private mesh = new Mesh(new BufferGeometry(), this.material);
  private roof = roofLoad();
  private driverCount = 0;
  private news = 0;
  private requested: readonly string[] = [];
  private ids: readonly string[] = [];
  private looks: readonly Look[] = [];
  private props?: readonly CabProp[];
  private variants: string[] = [];
  private elapsed = 0;
  private melt = 0;
  private lamp = { r: 0, g: 0, b: 0, sun: 0 };
  private motion = { value: new Vector3() };
  constructor(
    private city: CityView,
    private atlas: SeatAtlas,
    private anchor: Anchors
  ) {
    doorway(city).anchor = anchor;
    this.material.map = atlas.portraits ?? null;
    this.root.name = 'Occupants';
    this.mesh.name = 'Seats';
    this.root.add(this.mesh, this.roof);
    this.roof.visible = this.mesh.visible = false;
    this.material.customProgramCacheKey = () => 'seated';
    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.cabMotion = this.motion;
      shader.vertexShader =
        'attribute vec4 pivot; uniform vec3 cabMotion;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float lean = smoothstep(.89,1.48,position.y)*pivot.z;
          // Mostly they look ahead. Every so often somebody looks out of a window for a few seconds, each in their own time.
          float mood = cabMotion.z*.31+19.*pivot.x;
          float turn = (.62*(smoothstep(.55,.86,sin(mood))-smoothstep(.62,.9,sin(mood*.73+2.4)))+.05*sin(cabMotion.z*.83+7.*pivot.x))*smoothstep(1.29,1.46,position.y)*pivot.z;
          float c = cos(turn), s = sin(turn);
          transformed.xz = pivot.xy + mat2(c,s,-s,c)*(position.xz-pivot.xy) + lean*cabMotion.xy;
          vColor.rgb += pivot.w*vec3(2.1,.075,.8)*(.52+.48*sin(4.7*cabMotion.z));`
        );
    };
    city.adopt(this.material, 'person');
    city.adopt(this.roof.material, 'prop');
  }

  update(ids: readonly string[], driverView: boolean, cab: CabState, f: FrameInput) {
    const kit = readCabKit(cab),
      props = kit?.props ?? (ids.includes('eileen') ? withLamp : empty);
    const changed = this.requested.length !== ids.length || this.requested.some((id, i) => id !== ids[i]);
    if (changed) {
      this.requested = ids.slice();
      this.ids = seatOrder(this.requested);
      this.looks = boarding(this.city).seat(this.ids);
      doorway(this.city).seat(this.ids);
    }
    const { month, minutes } = f.clock;
    if (this.props !== props) this.elapsed = 0;
    this.elapsed += f.dt * (kit?.heat ? 6 : 1);
    const melt =
      props.includes('snowman') || props.includes('snowman-small') || props.includes('snowman-melted')
        ? meltStage(props, this.elapsed)
        : 0;
    const variant = (id: string) => seatedLook(id, month, minutes, kit?.scarf, kit?.props);
    if (
      changed ||
      this.props !== props ||
      this.news !== this.atlas.news ||
      melt !== this.melt ||
      this.ids.some((id, i) => variant(id) !== this.variants[i])
    ) {
      this.variants = this.ids.map(variant);
      this.news = this.atlas.news;
      const next = this.atlas.build(this.ids, this.looks, this.variants, props, melt, this.anchor);
      this.props = props;
      this.melt = melt;
      this.driverCount = next.driverCount;
      this.mesh.geometry.dispose();
      this.mesh.geometry = next.geometry;
      this.roof.visible = props.includes('mattress');
    }
    const start = driverView ? this.driverCount : 0;
    this.mesh.geometry.setDrawRange(start, this.mesh.geometry.index!.count - start);
    this.mesh.visible = this.mesh.geometry.drawRange.count > 0;
    const { value: m } = this.motion;
    const ease = 1 - Math.exp(-f.dt * 6);
    m.x += (-0.048 * Math.max(-1, Math.min(1, cab.gLat)) - m.x) * ease;
    m.y += (0.046 * Math.max(-1, Math.min(1, cab.gLong)) - m.y) * ease;
    m.z = f.time;
    const day = Math.max(0, Math.min(1, 3 * Math.cos(((minutes - 780) * Math.PI) / 720)));
    const light = this.lamp;
    this.city.lightAt?.(cab.x, cab.y + 1.39, cab.z, light);
    const factor = 0.85 / (1 + Math.max(light.r, light.g, light.b));
    const ambient = 0.19 + 0.39 * day;
    this.material.color.setRGB(
      ambient + light.r * factor + 0.11 * cab.brake,
      ambient + light.g * factor,
      ambient + 0.046 + light.b * factor
    );
    if (kit?.darkTunnel) this.material.color.multiplyScalar(0.12);
  }
  dispose() {
    this.root.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.roof.geometry.dispose();
    this.roof.material.dispose();
    this.atlas.dispose();
  }
}
