import {
  BufferAttribute, BufferGeometry, Color, CustomBlending, type Material, OneFactor, OneMinusSrcAlphaFactor, DynamicDrawUsage, Group, InstancedBufferAttribute,
  InstancedMesh, Matrix4, MeshDepthMaterial, MeshPhysicalMaterial, MeshStandardMaterial, RGBADepthPacking, Vector3,
} from 'three';
import type { Vehicle } from '../../contracts';
import type { CityView } from '../contracts';
import { blink, disposeModel, meshes } from '../cab/vehicles';

/** Glass keeps its full reflection however clear it is: only what lies behind is dimmed by the tint. */
export function seeThrough(m: Material) {
  m.transparent = true; m.depthWrite = false; m.forceSinglePass = true;
  m.blending = CustomBlending; m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor;
}

/** Baked openness darkens sky and lamp reflections in shut lines, arches and the cabin, but not direct light. */
export const hollows = (open: string) => `{
  float hollow = ${open};
  reflectedLight.indirectDiffuse *= hollow;
  #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect *= hollow * hollow;
  #endif
  reflectedLight.indirectSpecular *= hollow * hollow;
}`;

// Shared VBO per shape/LOD. Pivots and finish codes come from the exported nodes.
// The only per-instance uploads are the pose, tint, axle motion and lamp switches.
// Opaque bodywork is drawn first as group 0, clear glass over the cabin as group 1.
export function bake(model: Group) {
  const geometry = new BufferGeometry();
  const pieces: { geometry: BufferGeometry; world: Matrix4; pivot: Vector3; wheel: number;
    colour: Color; finish: [number, number, number, number]; clear: boolean }[] = [];
  let count = 0, indices = 0;
  model.updateMatrixWorld(true);
  for (const part of model.children) {
    const name = part.name;
    if (name.startsWith('Route')) continue; // replaced with live route blinds
    const wheel = name === 'Crank' ? 4 : name.startsWith('Thigh') ? 5 : name.startsWith('Shin') ? 6
      : name.startsWith('Foot') ? 7 : name === 'Driver' ? -1 : name === 'Scanner' ? 3 : name.startsWith('Wheel') ? (name.startsWith('WheelF') ? 2 : 1) : 0;
    meshes(part, mesh => {
      const m = mesh.material as MeshStandardMaterial & { clearcoat?: number };
      const clear = m.transparent;
      const code = m.name === 'Paint' ? 1 : m.name === 'Head' ? 2 : m.name === 'Tail' ? 3
        : m.name === 'Brake' ? 4 : m.name === 'Hire' ? 5 : name.startsWith('Indicator') ? (name.endsWith('L') ? 6 : 7)
        : m.name === 'BusPane' ? 10 : m.name === 'BusStrip' ? 11 : m.name === 'BusRail' ? 12 : m.name === 'BusLining' ? 16 : m.name === 'Moquette' ? 17
        : m.name === 'WhitePaint' || m.name === 'VanPanel' ? 13 : m.name === 'Dome' ? 14
        : m.name === 'Lens' ? 18 : m.name === 'BusRed' ? 19 : m.name === 'SirenBlue' ? (name.endsWith('L') ? 8 : 9)
        : m.name === 'Tyre' || m.name === 'Rubber' ? 15
        : m.name === 'Blue' ? (name.endsWith('L') ? 8 : 9) : 0;
      // Glass carries its opacity where metalwork carries its metalness.
      pieces.push({ geometry:mesh.geometry, world:mesh.matrixWorld, pivot:part.position, wheel, colour:m.color, clear,
        finish:[clear ? m.opacity : m.metalness, m.roughness, code, clear ? 0 : m.clearcoat ?? 0] });
      count += mesh.geometry.attributes.position.count;
      indices += mesh.geometry.index!.count;
    });
  }
  pieces.sort((a,b) => +a.clear - +b.clear);
  const positions = new Float32Array(count*3), normals = new Float32Array(count*3);
  const colours = new Float32Array(count*4), finishes = new Float32Array(count*4);
  const pivots = new Float32Array(count*4);
  const index = count > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
  let v = 0, i = 0, solid = 0;
  const temp = new Vector3();
  for (const {geometry:g, world, pivot, wheel, colour, finish, clear} of pieces) {
    const ix = g.index!, open = g.attributes._ao;
    for (let j=0; j<ix.count; j++) index[i++] = ix.getX(j) + v;
    if (!clear) solid = i;
    for (let j=0; j<g.attributes.position.count; j++,v++) {
      temp.fromBufferAttribute(g.attributes.position, j).applyMatrix4(world).toArray(positions,3*v);
      temp.fromBufferAttribute(g.attributes.normal, j).transformDirection(world).toArray(normals,3*v);
      colour.toArray(colours,4*v);
      colours[4*v+3] = open ? open.getX(j) : 1; // openness to the sky, for the hollows
      finishes.set(finish,4*v);
      pivot.toArray(pivots,4*v); pivots[4*v+3] = wheel;
    }
  }
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.setAttribute('position', new BufferAttribute(positions,3));
  geometry.setAttribute('normal', new BufferAttribute(normals,3));
  geometry.setAttribute('shade', new BufferAttribute(colours,4));
  geometry.setAttribute('finishData', new BufferAttribute(finishes,4));
  geometry.setAttribute('axle', new BufferAttribute(pivots,4));
  geometry.addGroup(0,solid,0);
  if (i > solid) geometry.addGroup(solid,i-solid,1);
  geometry.computeBoundingSphere();
  return geometry;
}

const articulation = `
  attribute vec4 axle;
  attribute vec4 motion;
  // Solve two equal legs in the vertical plane. Keep each shoe horizontal on
  // its pedal. All pivots and the bind pose match riders.py, in metres.
  vec2 knee(vec2 hip, vec2 ankle) {
    vec2 d = ankle - hip;
    return .5*(hip+ankle) + vec2(-d.y,d.x)*sqrt(max(0.,.436*.436/dot(d,d)-.25));
  }
  vec3 turnWheel(vec3 p, bool point) {
    if (axle.w >= 4.) {
      float c = cos(motion.w), s = sin(motion.w);
      if (axle.w == 4.) {
        p.yz = mat2(c,s,-s,c) * p.yz;
        return p;
      }
      float r = .133*sign(axle.x);
      vec2 hip = vec2(1.043,.139);
      vec2 rest = vec2(.416+r,.122);
      vec2 foot = rest + r*vec2(c-1.,s);
      if (axle.w == 7.) {
        if (point) p.yz += foot-rest;
        return p;
      }
      vec2 start = knee(hip,rest), end = knee(hip,foot);
      vec2 a = normalize(axle.w == 5. ? start-hip : rest-start);
      vec2 b = normalize(axle.w == 5. ? end-hip : foot-end);
      float co = dot(a,b), si = a.x*b.y-a.y*b.x;
      p.yz = mat2(co,si,-si,co)*p.yz;
      if (point && axle.w == 6.) p.yz += end-start;
      return p;
    }
    if (axle.w < .5) return p;
    if (axle.w == 3.) {
      float c = cos(motion.w), s = sin(motion.w);
      p.xz = mat2(c,-s,s,c) * p.xz;
      return p;
    }
    float c = cos(motion.x), s = sin(motion.x);
    p.yz = mat2(c,s,-s,c) * p.yz;
    if (axle.w > 1.5) {
      c = cos(motion.y); s = sin(motion.y);
      p.xz = mat2(c,-s,s,c) * p.xz;
    }
    return p;
  }
`;

function articulate(vertex: string) {
  return articulation + vertex.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    transformed = turnWheel(transformed - axle.xyz,true) + axle.xyz;
    if (axle.w == -1. && motion.w < 0.) transformed = axle.xyz;
    if (axle.w > .5 && axle.w < 2.5) transformed.y += motion.z;
  `).replace('#include <beginnormal_vertex>', `
    #include <beginnormal_vertex>
    objectNormal = turnWheel(objectNormal,false);
  `);
}

export function trafficMaterials(city: CityView) {
  const darkness = { value:0 };
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = shader => { shader.vertexShader = articulate(shader.vertexShader); };
  // Lacquer over paint needs its own sharp reflection. Phones make do with one lobe.
  const lacquer = city.quality !== 'low';
  const make = (clear: boolean) => {
    const material = lacquer && !clear ? new MeshPhysicalMaterial({ clearcoat:1, clearcoatRoughness:.035 }) : new MeshStandardMaterial();
    if (clear) seeThrough(material);
    city.adopt(material, 'vehicle');
    const patch = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + (clear ? '/traffic-glass-v2' : '/traffic-v2');
    material.onBeforeCompile = (shader,renderer) => {
      patch.call(material,shader,renderer);
      shader.uniforms.darkness = darkness;
      shader.vertexShader = `
        uniform float darkness;
        attribute vec4 finishData;
        attribute vec4 shade;
        attribute vec3 paint;
        attribute vec4 switches;
        varying vec3 vTread;
        varying vec4 vFinish;
        varying vec4 vShade;
      ` + articulate(shader.vertexShader).replace('#include <color_vertex>', `
        #include <color_vertex>
        vShade = shade;
        int code = int(finishData.z);
        if (code == 1) vShade.rgb = paint;
        // A high-albedo panel reflects the street lamps. Restrict its diffuse
        // return after dusk without dimming chrome, reflections or actual lamps.
        if (code == 1 || code == 13) {
          vShade.a = max(code == 13 ? .58 : .49, vShade.a);
          float white = smoothstep(.18,.68,min(vShade.r,min(vShade.g,vShade.b)));
          vShade.rgb *= 1. - white * (.16 + .54 * darkness);
          float spray = (1. - smoothstep(.18, .69, position.y)) * (.15 + .17*(1.-shade.a));
          vShade.rgb = mix(vShade.rgb, vec3(.079,.066,.049), spray);
        }
        if (code == 5 && motion.w < .5) vShade.rgb *= .19;
        float glow = code == 2 ? switches.x * 3.4 :
                     code == 3 ? switches.x * 1.5 :
                     code == 4 ? switches.y * 4.0 + .38 * switches.x :
                     code == 5 ? motion.w * 1.9 :
                     code == 6 ? mod(switches.z,2.) * 3.8 :
                     code == 7 ? floor(switches.z/2.) * 3.8 :
                     code == 8 && switches.w == 1. ? 7. :
                     code == 9 && switches.w == 2. ? 7. : 0.;
        if (code == 10 && switches.x > .5) {
          // A subdued, warm band of light behind the distant deck windows.
          vShade.rgb = vec3(.085,.075,.059);
          glow = 1.1;
        }
        if (code == 11) glow = .08 + 2.75 * switches.x;
        if (code == 12) glow = .62 * switches.x;
        if (code == 16) glow = 1.47 * switches.x;
        if (code == 17) glow = 1.05 * switches.x;
        if (code == 14) glow = .52;
        if (code == 19) vShade.a = max(.61, vShade.a);
        if (code == 18 && position.z < -1.2 && switches.x > .5) {
          vShade.rgb = vec3(.81,.89,1.);
          glow = .21 * smoothstep(.38,.96,-normal.z);
        }
        if ((code == 6 || code == 7) && glow == 0.) vShade.rgb *= .32;
        vFinish = vec4(finishData.xy, glow, finishData.w);
        if (code == 15 && axle.w > .5) {
          // Tyre tread, in unrotated coordinates so it follows the wheel.
          vec3 d = position-axle.xyz;
          vTread = vec3(d.yz, d.x);
        } else vTread = vec3(0.);

      `);
      shader.fragmentShader = 'varying vec3 vTread;\nvarying vec4 vFinish;\nvarying vec4 vShade;\n' + shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vShade.rgb;' + (clear ? 'diffuseColor.a = vFinish.x;' : `
          if (dot(vTread.xy,vTread.xy) > .02) {
            float tread = atan(vTread.y,vTread.x)*11.46 + abs(vTread.z)*16.;
            float groove = abs(fract(vTread.z*24.)-.5);
            float edge = smoothstep(.052,.11,abs(vTread.z));
            diffuseColor.rgb *= 1. - (1.-edge)*.5*max(step(.84,fract(tread)),step(groove,.08));
          }`))
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vFinish.y;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = ' + (clear ? '0.' : 'vFinish.x') + ';')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vFinish.z;')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>' + (lacquer && !clear ? '\nmaterial.clearcoat = vFinish.w;' : ''))
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + hollows('vShade.a'));
    };
    return material;
  };
  return { darkness, body:make(false), glass:make(true), depth };
}

const colour = new Color();
const palette = [0x20232b,0xd9d9d4,0x485561,0x912931,0x8b969f,0x274671,0x656362,0x37423f,0xb9b5ad,0x2e333a,0x343942,0xa8abac];
export class Batch {
  readonly geometry: BufferGeometry;
  readonly radius: number;
  readonly rider?: Vector3;
  mesh?: InstancedMesh;
  private motion!: InstancedBufferAttribute;
  private switches!: InstancedBufferAttribute;
  private paint!: InstancedBufferAttribute;
  count = 0;
  constructor(model: Group, private city: CityView, private materials: ReturnType<typeof trafficMaterials>,
              private level: number) {
    this.radius = model.getObjectByName('WheelFL')!.position.y;
    this.rider = model.getObjectByName('Rider')?.position.clone();
    this.geometry = bake(model);
    disposeModel(model);
  }
  private allocate(capacity: number) {
    const old = this.mesh;
    const mesh = this.mesh = new InstancedMesh(this.geometry, [this.materials.body, this.materials.glass], capacity);
    mesh.frustumCulled = false; // caller culls individual vehicles, including very spread out traffic
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.castShadow = this.level === 0 && this.city.quality !== 'low';
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = this.materials.depth;
    const add = (name: string, size: number) => {
      const attr = new InstancedBufferAttribute(new Float32Array(capacity*size),size);
      attr.setUsage(DynamicDrawUsage);
      if (old) attr.array.set(this.geometry.getAttribute(name).array);
      this.geometry.setAttribute(name,attr);
      return attr;
    };
    this.motion = add('motion',4); this.switches = add('switches',4); this.paint = add('paint',3);
    if (old) {
      mesh.instanceMatrix.array.set(old.instanceMatrix.array);
      this.city.remove(old);
      old.dispose();
    }
    this.city.add(mesh);
  }
  private slot(matrix: Matrix4) {
    if (!this.mesh || this.count >= this.mesh.instanceMatrix.count) this.allocate(Math.max(8,this.count*2));
    const i = this.count++;
    this.mesh!.setMatrixAt(i,matrix);
    return i;
  }
  park(matrix: Matrix4, paint: number) {
    const i = this.slot(matrix);
    this.motion.setXYZW(i,0,0,0,-1);
    this.switches.setXYZW(i,0,0,0,0);
    colour.setHex(palette[paint]);
    this.paint.setXYZ(i,colour.r,colour.g,colour.b);
  }
  add(v: Vehicle, matrix: Matrix4, distance: number, bob: number, head: boolean, time: number) {
    const i = this.slot(matrix);
    const cycle = v.kind === 'cycle' || v.kind === 'ebike';
    const phaseAngle = cycle ? (-distance*1.28)%(2*Math.PI) : Number(!v.occupied);
    this.motion.setXYZW(i,-(distance / this.radius) % (Math.PI*2),-v.steer,-bob,phaseAngle);
    const phase = time + (v.id % 17)*.068;
    const indicators = +blink(v.indicator,phase,-1) + 2*+blink(v.indicator,phase,1);
    const siren = v.siren ? 1 + Math.floor(phase*6)%2 : 0;
    this.switches.setXYZW(i,+head,+v.braking,indicators,siren);
    colour.setHex(v.kind === 'cab' ? 0x14171a : palette[v.colour] ?? v.colour);
    this.paint.setXYZ(i,colour.r,colour.g,colour.b);
  }
  finish() {
    if (!this.mesh) return;
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    for (const attr of [this.mesh.instanceMatrix,this.motion,this.paint,this.switches]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,this.count*attr.itemSize);
      attr.needsUpdate = true;
    }
    this.count = 0;
  }
  dispose() {
    if (this.mesh) { this.city.remove(this.mesh); this.mesh.dispose(); }
    this.geometry.dispose();
  }
}
