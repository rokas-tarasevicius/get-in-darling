import {
  Color,
  Float32BufferAttribute,
  Group,
  Vector3,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  SkinnedMesh,
  type Texture,
} from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { CabState, PedAnim } from '../../contracts/sim';
import type { CityView } from '../contracts';
import { Bones } from '../core/bones';
import { type Performance, faceAt, shapes } from './acting';
import { cast, type Look, seedFor } from './cast';
import { cloth } from './cloth';
import { makeup } from './makeup';
import type { Lease } from './models';
import { sash } from './season';
import { dress } from './props';
import { sculpt, maturity } from './sculpt';
import { Rig } from './rig';

export type Motion = Pick<CabState, 'gLong' | 'gLat'>;
const clamp = MathUtils.clamp;
const tip = new Vector3(),
  knuckle = new Vector3(),
  thumb = new Vector3(),
  forward = new Vector3(0, 0, 1);

/** Keep fingertips and neck out of the wardrobe dye. The mask belongs to the
 * fitted rig so all its actors share it. */
function dye(mesh: SkinnedMesh, material: MeshStandardMaterial, look: Look, height: number, street: boolean) {
  const map = cloth(look);
  if (!look.clothes && !look.skin && !map) return;
  const top = height > 1.8 ? 1.523 : 1.491;
  const geo = mesh.geometry;
  if (!geo.hasAttribute('bare')) {
    const indices = geo.getAttribute('skinIndex'),
      weights = geo.getAttribute('skinWeight');
    const skin = mesh.skeleton.bones.map((b) => /Finger|Hand|Neck|Head/.test(b.name));
    const bare = new Float32Array(indices.count);
    for (let i = 0; i < bare.length; i++)
      for (let k = 0; k < 4; k++) {
        if (skin[indices.getComponent(i, k)]) bare[i] += weights.getComponent(i, k);
      }
    geo.setAttribute('bare', new Float32BufferAttribute(bare, 1));
  }
  const original = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const window = street && look === cast.erin;
  // The print has colours of its own, so it is told separately how dark it is inside the cab.
  const indoors: { value: Color } = (material.userData.indoors = { value: new Color(1, 1, 1) });
  material.customProgramCacheKey = () => key + '-wardrobe' + !!map + window;
  material.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer);
    shader.uniforms.clothDye = { value: new Color(look.clothes ?? 0xffffff) };
    shader.uniforms.skinDye = { value: new Color(look.skin ?? 0xffffff) };
    if (map) {
      shader.uniforms.indoors = indoors;
      shader.uniforms.panel = { value: map };
      shader.uniforms.panelTop = { value: top };
      shader.uniforms.panelSide = { value: street ? 1 : -1 };
      shader.uniforms.sleeves = { value: look.outfit === 'tweed' || look.outfit === 'sari' ? 0 : 1 };
    }
    shader.vertexShader =
      `attribute float bare; varying float skinMask;
       varying vec3 garment;
       uniform float panelTop, panelSide;
` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       skinMask=bare;
       garment=vec3(.5+position.x*panelSide/.512, 1.+(position.y-panelTop)/.512,position.z);`
      );
    const print = map
      ? `
        ${window ? 'if(garment.y < .156)discard;' : ''}
        vec4 clothSample = texture2D(panel, garment.xy);
        float coverage=clothSample.a*(1.-smoothstep(.05,.8,skinMask))*smoothstep(0.,.048,garment.y);
        coverage*=max(sleeves,1.-smoothstep(.31,.38,abs(garment.x-.5)));
        float fibres=.69+.42*sqrt(max(.0,dot(diffuseColor.rgb,vec3(.33))));
        diffuseColor.rgb=mix(diffuseColor.rgb,clothSample.rgb*indoors*fibres,coverage);`
      : '';
    shader.fragmentShader =
      'uniform vec3 clothDye, skinDye, indoors; varying float skinMask; varying vec3 garment; uniform float sleeves; uniform sampler2D panel;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb*=mix(clothDye,skinDye,skinMask);' + print
      );
  };
  return map;
}

/** A fitted, independent skeleton. Mesh data and unmodified maps stay shared. */
export class Actor {
  readonly root = new Group();
  readonly rig: Rig;
  private readonly faceMeshes: SkinnedMesh[] = [];
  private readonly maps: Texture[] = [];
  private readonly wardrobe: ReturnType<typeof dress>;
  private readonly seed: number;
  private readonly scale: number;
  private roll = 0;
  private pitch = 0;
  private accent = 0;
  private brace = 0;
  private turn = 0;
  private lookUp = 0;
  private attention = 0;
  private readonly angles = { pitch: 0, roll: 0, yaw: 0, eyeX: 0, eyeY: 0 };
  constructor(
    private lease: Lease,
    readonly look: Look,
    city?: Pick<CityView, 'adopt'>
  ) {
    this.seed = (seedFor(look.name === 'Londoner' ? look.body + look.height : look.name) % 901) / 100;
    const model = clone(lease.template);
    Bones.share(model);
    this.rig = new Rig(model);
    const j = this.rig.joint;
    this.scale = look.height / this.rig.height;
    model.scale.set(this.scale * (look.build ?? 1), this.scale, this.scale);
    this.root.add(model);
    j.Head.scale.x =
      (look.face === 'long' ? 0.91 : look.face === 'fine' ? 0.94 : look.face === 'broad' ? 1.09 : 1) /
      Math.sqrt(look.build ?? 1);
    j.Head.scale.y = look.face === 'long' ? 1.05 : look.face === 'broad' ? 0.96 : 1;
    if (look.age < 18) {
      // Shorter lower face, proportionately larger cranium, narrower shoulders.
      j.Head.scale.multiplyScalar(look.age <= 8 ? 1.25 : 1.17);
      j.Head.scale.y *= 0.914;
      j.Head.scale.x *= 1.065;
      j.Head.position.y -= 0.014;
      j.LEye.scale.multiplyScalar(1.085);
      j.REye.scale.multiplyScalar(1.085);
      j.Spine2.scale.x = 0.9;
      j.Neck.scale.x = 1 / 0.9;
    }
    const build = look.build ?? 1;
    j.Spine.scale.z = 1 + (build - 1) * 0.94;
    j.Spine2.scale.z = 1 / Math.sqrt(j.Spine.scale.z);
    j.Head.scale.z *= j.Spine2.scale.z;
    model.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      if (o.morphTargetDictionary) this.faceMeshes.push(o);
      const m: MeshStandardMaterial = (o.material = o.material.clone());
      if (m.name === 'head') o.geometry = sculpt(o.geometry, look);
      if (m.name === 'body') {
        const map = dye(o, m, look, this.rig.height, !!city);
        if (map) this.maps.push(map);
      }
      if (m.map && (m.name === 'head' || m.name === 'opacity')) {
        const tex = makeup(m.map, look, m.name === 'opacity');
        if (tex !== m.map) this.maps.push(tex);
        m.map = tex;
        if (m.name === 'head') m.color.set(look.skin ?? 0xffffff);
        else {
          // Keep thin wisps at MSAA edges. A blended second side softens the
          // close-up cards but isn't worth an extra street draw.
          m.transparent = !city;
          m.alphaTest = city ? 0.33 : 0.055;
          m.depthWrite = true;
        }
      }
      // SkinnedMesh's default bounding sphere caches the first frame (including a seated pose).
      o.frustumCulled = false;
    });
    this.wardrobe = dress(this.rig, look, !!city);
    if (city && look === cast.erin) sash(this.root);
    if (city)
      this.root.traverse((o) => {
        if (o instanceof Mesh) city.adopt(o.material, 'person');
      });
  }

  private readonly dim = new Color(1, 1, 1);
  private paint?: { m: MeshStandardMaterial; c: Color }[];
  /** Inside a cab little of the street's light reaches them, and none of its own brake lights. White is out in the open. */
  shade(light: Color, inside: number) {
    if (this.dim.equals(light)) return;
    if (!this.paint) {
      const seen = new Set<MeshStandardMaterial>();
      this.root.traverse((o) => {
        if (o instanceof Mesh) for (const m of [o.material].flat()) if (m.color) seen.add(m);
      });
      this.paint = [...seen].map((m) => ({ m, c: m.color.clone() }));
    }
    this.dim.copy(light);
    for (const { m, c } of this.paint) {
      m.color.copy(c).multiply(light);
      if (m.userData.cabin) m.userData.cabin.value = inside;
      (m.userData.indoors as { value: Color } | undefined)?.value.copy(light);
    }
  }

  costume(
    month: number,
    scarf?: string,
    minutes = 0,
    time = 0,
    props?: readonly import('../../contracts/story').CabProp[]
  ) {
    this.wardrobe.costume.update(month, scarf, minutes, time, props);
  }

  private perform(p: Performance, time: number, dt: number, gaze: number, vertical = 0) {
    const j = this.rig.joint;
    const target = faceAt(p, time, this.seed);
    const ease = 1 - Math.exp(-dt * 8),
      quick = 1 - Math.exp(-dt * 32);
    const a = this.angles;
    for (const k of ['pitch', 'roll', 'yaw', 'eyeX', 'eyeY'] as const) {
      a[k] += (target[k] - a[k]) * (k === 'eyeX' || k === 'eyeY' ? quick : ease);
    }
    // Eyes arrive before the head. The neck takes the last part of a
    // turn, with a little shoulder rotation for someone on the same bench.
    this.turn += (gaze - this.turn) * (1 - Math.exp(-dt * 5.9));
    this.attention += (gaze - this.attention) * quick;
    this.lookUp += (vertical - this.lookUp) * ease;
    j.Spine2.rotation.y += this.turn * 0.13;
    j.Neck.rotation.y += this.turn * 0.22;
    j.Head.rotation.x += a.pitch + this.lookUp * 0.4;
    j.Head.rotation.y += a.yaw + this.turn * 0.43;
    j.Head.rotation.z += a.roll;
    for (const eye of [j.LEye, j.REye]) {
      const converge = eye === j.LEye ? -0.019 : 0.019;
      eye.rotation.set(
        a.eyeY + this.lookUp * 0.6 + 0.019,
        clamp(a.eyeX + this.attention - this.turn * 0.78 + converge, -0.41, 0.41),
        0
      );
    }
    for (const g of this.wardrobe.glints) g.visible = target.face.blink < 0.36;
    const { tear } = this.wardrobe;
    tear.visible = p.emotion === 'cry';
    if (tear.visible) {
      const drop = (time * 0.54 + this.seed) % 1;
      tear.position.y = j.REye.position.y - 0.011 - 0.039 * drop;
      tear.position.z = j.REye.position.z + 0.022 + 0.004 * Math.sin(drop * Math.PI);
      tear.material.opacity = 0.64 * Math.sin(drop * Math.PI);
    }
    for (const mesh of this.faceMeshes) {
      const w = mesh.morphTargetInfluences!,
        names = mesh.morphTargetDictionary!;
      for (const key of shapes) {
        const i = names[key];
        const speed = i <= 4 ? quick : ease;
        w[i] += (target.face[key] - w[i]) * speed;
      }
    }
  }

  private hands(action: string, time: number) {
    const j = this.rig.joint,
      { grip, items } = this.wardrobe;
    const handle = this.wardrobe.handle ?? this.wardrobe.costume.carrier;
    if (handle) {
      for (let i = 1; i <= 4; i++) {
        j['LFinger' + i].rotation.z = -0.56;
        j['LFinger' + i + '1'].rotation.z = -0.89;
      }
      handle.quaternion.identity();
      for (let o = handle.parent; o && o !== j.Pelvis; o = o.parent) handle.quaternion.premultiply(o.quaternion);
      handle.quaternion.invert();
    }
    for (const [id, g] of items) g.visible = action === id;
    if (!items.has(action)) return;
    grip.quaternion.identity();
    for (let o = grip.parent; o && o !== j.Spine2; o = o.parent) grip.quaternion.premultiply(o.quaternion);
    grip.quaternion.invert();
    if (action === 'hold') {
      const prop = items.get(action)!;
      for (const [i, claw] of prop.children.entries()) {
        if (claw.name.endsWith('Claw')) claw.rotation.z = 0.19 * Math.sin(time * 5 + i);
      }
    }
  }

  street(anim: PedAnim, time: number, phase: number, transition: number, dt: number, still = false) {
    if (this.look.age < 18 && !['idle', 'wait', 'walk', 'run', 'hail', 'enter', 'exit', 'sit'].includes(anim))
      anim = 'idle';
    if (this.look.props?.includes('wheels')) anim = 'sit';
    const hold = this.look.props?.some((p) => p === 'plant' || p === 'lobster');
    this.rig.pose(anim, time + this.seed, phase, transition, hold && anim !== 'hail' ? 'hold' : undefined, still);
    if (!['fall', 'enter', 'exit'].includes(anim)) {
      const lean = this.posture;
      this.rig.joint.Spine2.rotation.x += lean;
      this.rig.joint.Neck.rotation.x -= lean * 0.65;
    }
    if (this.look === cast.erin) this.rig.joint.Neck.rotation.x += 0.36;
    this.hands(hold && anim !== 'hail' ? 'hold' : anim, time);
    this.perform(
      {
        emotion: anim === 'drunk' ? 'drunk' : 'neutral',
        level: anim === 'talk' ? 0.45 + 0.36 * Math.sin(17 * time + this.seed) : 0,
      },
      time,
      dt,
      0
    );
  }

  private get posture() {
    return this.look.posture ?? maturity(this.look.age) * (0.08 + this.seed * 0.012);
  }

  get eyeHeight() {
    return this.root.position.y + 0.105 - this.sink + (this.rig.height < 1.8 ? 0.689 : 0.791) * this.scale;
  }

  // Tall fares settle back into the cushion and duck under the headlining.
  get sink() {
    if (this.look.props?.includes('rhino')) return 0.124;
    return Math.max(0, (this.look.height - (this.rig.height > 1.8 ? 1.72 : 1.8)) * 0.54);
  }

  seated(p: Performance, motion: Motion, time: number, dt: number, gaze: number, vertical = 0) {
    const j = this.rig.joint;
    if (this.look.age < 18 && ['high', 'flirt', 'drunk'].includes(p.emotion ?? '')) p = { ...p, emotion: 'neutral' };
    const liner =
      this.look.props?.includes('liner') &&
      (p.action === 'eyeliner' ||
        (!p.action &&
          !['window', 'left', 'right'].includes(p.gaze ?? '') &&
          ['happy', 'neutral', 'smug'].includes(p.emotion ?? 'neutral') &&
          Math.sin(time * 0.95) > 0.24));
    const action = liner ? 'liner' : this.look.props?.some((x) => x === 'lobster' || x === 'plant') ? 'hold' : 'lap';
    const stress = Math.max(-motion.gLong, Math.abs(motion.gLat));
    const brace = MathUtils.smoothstep(stress, 0.36, 0.62);
    const talking = action === 'lap' && p.emotion !== 'asleep' && (p.level ?? 0) > 0.05;
    const wave = Math.sin((time + this.seed) * 1.78);
    const beat = talking ? MathUtils.smoothstep(wave, 0.12, 0.87) * (p.emotion === 'whisper' ? 0.61 : 1) : 0;
    this.accent += (beat - this.accent) * (1 - Math.exp(-dt * 7));
    this.brace += (brace - this.brace) * (1 - Math.exp(-dt * (brace > this.brace ? 14 : 4)));
    this.rig.pose('sit', time + this.seed, 0, 1, action, false, this.accent, this.brace);
    this.hands(action, time);
    j.Pelvis.position.y = (0.105 - this.sink) / this.scale; // Root sits on the cushion.
    const ease = 1 - Math.exp(-dt * 7);
    this.pitch += (-0.33 * clamp(motion.gLong, -1, 1) - this.pitch) * ease;
    this.roll += (-0.27 * clamp(motion.gLat, -1, 1) - this.roll) * ease;
    const laugh = p.emotion === 'laugh' ? 0.035 * Math.sin(16 * time) : 0;
    j.Spine.rotation.x += this.pitch + Math.max(0, this.scale - 1) * 0.6 + (p.emotion === 'sick' ? 0.32 : 0);
    j.Spine.rotation.z += this.roll;
    j.Spine2.rotation.x += laugh + this.posture - this.brace * 0.061;
    j.Spine2.rotation.z -= this.roll * 0.22;
    j.Neck.rotation.y = 0;
    j.Neck.rotation.x = 0.07 - this.posture * 0.7 + this.pitch * 0.22;
    this.perform(liner ? { ...p, gaze: 'down' } : p, time, dt, liner ? 0 : gaze, liner ? 0 : vertical);
    if (p.emotion !== 'asleep') {
      j.Head.rotation.x -= this.pitch * 0.5;
      j.Head.rotation.z -= this.roll * 0.36;
    }
    if (liner) {
      j.Head.rotation.x -= 0.31;
      j.Head.rotation.y = -0.17;
      j.LEye.rotation.x = j.REye.rotation.x = 0.26;
      // Track the actual upper lid and the knuckle as the cab rolls.
      const { grip, items } = this.wardrobe,
        pencil = items.get('liner')!;
      j.REye.localToWorld(tip.set(-0.007 + 0.008 * Math.sin(time * 3), 0.005, 0.021));
      grip.worldToLocal(tip);
      j.RFinger12.getWorldPosition(knuckle);
      j.RFinger02.getWorldPosition(thumb);
      grip.worldToLocal(knuckle.lerp(thumb, 0.45));
      pencil.position.copy(knuckle);
      pencil.scale.z = tip.sub(knuckle).length();
      pencil.quaternion.setFromUnitVectors(forward, tip.normalize());
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      if (o instanceof SkinnedMesh) {
        o.skeleton.dispose();
        if (o.material.name === 'head') o.geometry.dispose();
      } else {
        o.geometry.dispose();
        o.material.map?.dispose();
      }
      o.material.userData.gone = true;
      o.material.dispose();
    });
    this.maps.forEach((t) => t.dispose());
    this.lease.release();
  }
}
