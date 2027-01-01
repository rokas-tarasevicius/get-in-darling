import { Box3, Color, Group, Mesh, MeshStandardMaterial, type Object3D, type Quaternion, Vector3, Vector4 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { PICCADILLY_SCREEN } from './piccadilly-screen';
import { slim } from '../core/slim';
import { U } from '../core/shared';
import { adoptMaterial } from '../core/adopt';
import { scrap } from '../core/forge';
import { HELD } from '../core/glsl';
import { G_ACROSS, G_ROOM } from '../core/glsl-city';
import { ROOM, ROOMS, sighted, unseen } from './build/stuff';
import { LAYER, MEAN } from './kit/mats';
import { palette } from './landmark-paint';
import type { View } from './tiles';

/** `clear`: outlines in world metres ([x, z]) inside which the model brings its own railings, garden walls and statues. */
export interface LandmarkSite { id: string; /** Seen from right across the river, with its carving: its closest level shows from as far as `TileSettings.grand` says. */ grand?: true; tiles: Record<string, number[]>; clear?: number[][][]; /** No tree inside `clear` either. */ trees?: true; /** Tiles with a piece of `clear` in them and none of the buildings. */ beside?: string[] }
export const sites = Object.values(import.meta.glob<LandmarkSite[]>('./sites/*.ts', { eager: true, import: 'default' })).flat();
declare const __PLAIN__: boolean | undefined;
/** Published in two halves, what is seen from far off and what is only drawn close by (`tools/assets/landmarks/halves.mjs`): `PLAIN=1`, which `npm run release` sets. */
const HALVES = typeof __PLAIN__ !== 'undefined' && __PLAIN__, FIRST = HALVES ? '-far.glb' : '.glb';
/** Metres from its edge at which a landmark shows its closest level, at which that is sent for, and to which it matters for the first picture. */
const CLOSE = 62, SEND = 150;
/** Belongs to no tile, because one sees it for a kilometre along the river and Whitehall: [metres at which it is sent for, metres at which it goes, x, z]. Beyond that there is the outline in `distance.ts`. */
const ALONE: Record<string, [number, number, number, number]> = { 'elizabeth-tower': [960, 1140, 271.8, 359.1] };
const GRAND = new Set([...Object.keys(ALONE), ...sites.filter((s) => s.grand).map((s) => s.id)]);
/** The files of the landmarks that these tiles (`i_j`) cannot be built without, and of the one that is seen from them all. */
export const landmarkFiles = (tiles: ReadonlySet<string>): string[] => [...sites.filter((s) => [...Object.keys(s.tiles), ...(s.beside ?? [])].some((k) => tiles.has(k))), ...Object.entries(ALONE).filter(([, [from, , x, z]]) => [...tiles].some((k) => { const [i, j] = k.split('_').map(Number); return Math.hypot(i! * 256 + 128 - x, j! * 256 + 128 - z) < from; })).map(([id]) => ({ id }))].flatMap(({ id }) => [`models/landmarks/${id}.json`, `models/landmarks/${id}${FIRST}`]);
interface TileRef { i: number; j: number; state: string; flat: boolean }
interface Details {
  id: string;
  e: number; n: number; y: number; radius: number;
  lights: { x: number; y: number; z: number; dir: number[]; power: number; colour: string }[];
  moving: { node: string; kind: string }[];
}
interface Model {
  /** The room it takes up, once somebody has asked. */ box?: Box3;
  group: Group; levels: Object3D[]; radius: number; info: Details; /** Its closest level: here, not asked for, on its way, or it did not come and is asked for again after this time. */ near: 'here' | 'away' | 'coming' | number; /** Where each of the shared materials is, by its layer. */ clad: { layer: number; box: Box3 }[];
  moving: { node: Object3D; rest: Quaternion; hours: number; globe: boolean }[];
}
interface Entry { users: Set<TileRef>; ready: Promise<Model | null>; model?: Model; /** It did not come: asked for again after this time. */ again?: number }

const vec = (c: readonly number[]): string => `vec3(${c.map((v) => v.toFixed(3)).join(',')})`;
type V3 = [number, number, number];
/** Planes that a model could only paint in one colour, found again by that colour (linear): the water of its basins, and the forecourt of the palace. `of`: their material. One shader for all of them, and nobody makes it who is not near. */
const FLAT: Record<string, { of: string; water: V3; court?: V3 } | undefined> = { 'trafalgar-square': { of: 'iron-painted', water: [.266, .423, .376] }, 'buckingham-palace': { of: 'paint', water: [.184, .342, .332], court: [.429, .220, .171] } };
/** What is behind the glass of a landmark by day, by its material: pictures of `rooms.json`. Windows: a solicitor's, a meeting room. Shopfronts: a bank's hall, a hotel's. */
const BEHIND: Record<string, [number, number]> = { 'glass-window': [13, 12], 'glass-shop': [30, 31] };

// Compare to the kit in linear light. Divide by the mean so the texture adds variation once.
const MAX_BEAMS = 44;
function surface(info: Details, dials: { value: number }) {
  // Static floodlights are evaluated at vertices, in local metres. This costs no extra passes.
  const lamps = Array.from({ length: MAX_BEAMS }, () => new Vector4());
  const beams = lamps.map(() => new Vector4()), colours = lamps.map(() => new Color());
  const lights = info.lights.slice().sort((a, b) => b.power - a.power).slice(0, MAX_BEAMS);
  lights.forEach(({ x, y, z, dir, colour, power }, i) => {
    // A moving mesh has its own pivot. Compare its vertices and the fixed lamps in world space.
    lamps[i].set(info.e - 530000 + x, info.y + y, 180000 - info.n + z, power / 1650);
    beams[i].set(dir[0], dir[1], dir[2], 0);
    colours[i].set(colour);
  });
  const flat = FLAT[info.id];
  return (m: MeshStandardMaterial) => {
    const [rgb, layer, rough = .78, metal = 0] = palette[m.name] ?? [0xffffff];
    const l = layer ? LAYER[layer] : -1, mean = layer ? MEAN[layer] : [1, 1, 1];
    m.color.setHex(rgb); m.color.r /= mean[0]; m.color.g /= mean[1]; m.color.b /= mean[2];
    m.roughness = rough; m.metalness = metal;
    m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -1; // where its own paving lies exactly on the ground of the map, the paving shows, although it is drawn first
    const glow = ['glass-window', 'glass-shop', 'clock-face', 'screen', 'glass-curtain'].indexOf(m.name) + 1;
    const screen = m.name === 'screen' && info.id === 'piccadilly-circus', plane = flat && m.name === flat.of ? flat : undefined;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, {
        lmLayer: { value: l }, lmGlow: { value: glow }, lmTide: { value: m.name === 'stone-granite' }, lmRooms: { value: BEHIND[m.name] ?? [0, 0] }, lmCount: { value: lights.length }, lmDials: dials, ...(plane ? { lmWater: { value: plane.water }, lmCourt: { value: plane.court ?? [9, 9, 9] } } : {}),
        lmLamps: { value: lamps }, lmBeams: { value: beams }, lmColours: { value: colours },
      });
      const vary = 'varying vec2 lmUV; varying vec3 lmLight;';
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        ${vary}
        uniform int lmCount; uniform float uLampsOn;
        uniform vec4 lmLamps[${MAX_BEAMS}], lmBeams[${MAX_BEAMS}];
        uniform vec3 lmColours[${MAX_BEAMS}];`).replace('#include <uv_vertex>', `#include <uv_vertex>
        lmUV = uv; lmLight = vec3(0.);
        vec3 lmPosition=(modelMatrix*vec4(position,1.)).xyz;
        vec3 lmNormal=mat3(modelMatrix)*normal;
        if(uLampsOn>0.) for(int i=0;i<lmCount;i++) {
          vec3 d=lmPosition-lmLamps[i].xyz;
          float r2=dot(d,d)+.001;
          vec3 ray=d*inversesqrt(r2);
          float cone=smoothstep(.84,.94,dot(ray,lmBeams[i].xyz));
          lmLight+=lmColours[i]*cone*max(0.,-dot(ray,lmNormal))*lmLamps[i].w/(1.+r2*.03);
        }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        ${vary}
        uniform highp sampler2DArray tAlb, tNrh;
        uniform float uKeen, lmDials;${plane ? ' uniform vec3 lmWater, lmCourt;' : ''}
        uniform int lmLayer, lmGlow; uniform bool lmTide;
        uniform vec4 uLayer[${Object.keys(LAYER).length}];
        uniform float uLampsOn, uEmitK, uRoomK, uRoomLeast[${ROOMS}], lmRooms[2];
        uniform sampler2DArray tRooms;
        ${HELD}
        #define mirrored(P,R,vis) cityMirror(P,R,vis,.05)
        ${G_ROOM}${G_ACROSS}
        ${screen ? PICCADILLY_SCREEN : ''}`).replace('#include <color_fragment>', `
        vec2 lmAt=lmUV, lmX=vec2(0.), lmY=lmX, lmGX=lmX, lmGY=lmX;
        if(lmLayer>=0) {
          lmAt*=uLayer[lmLayer].x; lmX=dFdx(lmAt)*uKeen; lmY=dFdy(lmAt)*uKeen; lmGX=lmX; lmGY=lmY; held(uLayer[lmLayer].y,lmGX,lmGY);
          if(lmLayer>=${LAYER['brick-stock']} && lmLayer<=${LAYER['brick-modern']}) lmAt=courses(lmAt,.37);
          diffuseColor.rgb*=textureGrad(tAlb,vec3(lmAt,float(lmLayer)),lmGX,lmGY).rgb;
        }
        if(lmTide) { // granite that stands in the Thames: soot down to the top of the tide, weed below it. For all of them to ask, or it would be a shader of its own
          float tide=vCityW.y+1.1*(textureLod(tAlb,vec3(lmUV*.043,float(lmLayer)),3.).g-.3)+.35*sin(lmUV.x*.9)*sin(lmUV.x*.37+1.);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.55,.47),smoothstep(4.95,4.3,vCityW.y)); diffuseColor.rgb*=mix(vec3(1.),vec3(.50,.56,.36),smoothstep(3.7,2.9,tide)); }
        if(lmGlow!=1) diffuseColor.rgb*=vColor.rgb;
        diffuseColor.rgb*=.09+.91*vColor.a;
        ${plane ? `float lmPool=step(distance(vColor.rgb,lmWater),.02); vec2 lmDrift=vCityW.xz*2.1;
        if(lmPool>.5) { // clear water over a painted floor, with the net of light the ripples throw on it
          vec2 a=lmDrift+vec2(sin(lmDrift.y*1.3+uTime*.7),cos(lmDrift.x*1.1-uTime*.6))*.6, b=lmDrift*1.7+vec2(cos(lmDrift.y*.9-uTime*.5),sin(lmDrift.x*1.4+uTime*.8))*.5;
          float net=pow(1.-abs(sin(a.x)*sin(a.y)),5.)*.6+pow(1.-abs(sin(b.x)*sin(b.y)),6.)*.4; diffuseColor.rgb=vec3(.05,.185,.21)*(.78+.55*net*smoothstep(60.,8.,length(vViewPosition)));
        }
        else if(distance(vColor.rgb,lmCourt)<.02) { // the red tarmac of The Mall goes on behind the gates
          vec3 t=textureGrad(tAlb,vec3(vCityW.xz*uLayer[${LAYER.asphalt}].x,${LAYER.asphalt}.),dFdx(vCityW.xz)*uLayer[${LAYER.asphalt}].x,dFdy(vCityW.xz)*uLayer[${LAYER.asphalt}].x).rgb;
          diffuseColor.rgb=vec3(.21,.098,.078)*t/${vec(MEAN.asphalt)}*(.9+.2*textureLod(tAlb,vec3(vCityW.xz*.021,${LAYER.asphalt}.),3.).g/${MEAN.asphalt[1].toFixed(3)}); }` : ''}
        vec3 warm=vec3(1.,.59,.254);
        vec3 light=lmGlow==2 ? warm*.115 : lmGlow==3 ? vec3(1.,.63,.33)*2.3*lmDials : vec3(0.); // opal glass with white lamps behind it: the film makes a warm white of this
        if(lmGlow==3) diffuseColor.rgb*=.12+.88*max(lmDials,1.-uLampsOn);
        if(lmGlow==1 && vColor.r<.34)
          light=mix(warm,vec3(1.,.63,.31),step(.24,vColor.r))*(.085+.46*vColor.r)*(.5+.85*smoothstep(.1,.9,fract(lmUV.y/3.9))); // brighter towards the lamps on the ceiling
        if(lmGlow==5) {
          vec2 bay=floor(lmUV/vec2(4.5,3.6))+7.;
          float lit=fract(sin(dot(bay,vec2(127.1,311.7)))*43758.5453);
          if(lmUV.x<-40.) {
            // Homes, which the models put left of nought: lamps of many colours, no two rooms alike, brighter towards the ceiling.
            float hue=fract(sin(dot(bay,vec2(269.5,183.3)))*43758.5453), up=fract(lmUV.y/3.6);
            if(lit<.34) light=mix(vec3(.30,.158,.062),vec3(.25,.19,.12),hue)*(.18+2.4*lit)*(.55+.6*up);
          } else if(lit<.30) light=vec3(.16,.144,.112)*(.4+2.*lit);
        }
        ${screen ? 'totalEmissiveRadiance+=piccadilly(lmUV)*uWhite*clamp(uEmitK,.55,2.45);' : ''}
        if(lmGlow==2) {
          // Behind plain sheets of glass: rooms of their own brightness, lamps along the ceiling, things standing in front of the light.
          vec2 room=lmUV/vec2(3.7,3.4), at=fract(room);
          float r=fract(sin(dot(floor(room)+7.,vec2(127.1,311.7)))*43758.5453);
          vec2 q=lmUV/vec2(.55,.8), c=floor(q), f=smoothstep(0.,1.,q-c);
          vec4 n=fract(sin(vec4(dot(c,vec2(269.5,183.3)),dot(c+vec2(1.,0.),vec2(269.5,183.3)),dot(c+vec2(0.,1.),vec2(269.5,183.3)),dot(c+1.,vec2(269.5,183.3))))*43758.5453);
          float thing=smoothstep(.42,.6,mix(mix(n.x,n.y,f.x),mix(n.z,n.w,f.x),f.y))*smoothstep(.62,.3,at.y);
          float lamps=smoothstep(.12,.02,abs(at.y-.9))*smoothstep(.34,.12,abs(fract(lmUV.x/1.23)-.5));
          light=mix(light,vec3(.115,.082,.05),step(.55,r))*((.4+1.1*r)*(.5+.8*at.y)*(1.-.72*thing)+3.*lamps);
        }
        totalEmissiveRadiance+=(diffuseColor.rgb*lmLight*vec3(1.08,.93,.70)+light)*uLampsOn*uEmitK;
        // A tinted screen shines in its colour. White ones stay dark: the models give them their own pictures.
        if(lmGlow==4 && min(vColor.r,min(vColor.g,vColor.b))<.9) { diffuseColor.rgb=vColor.rgb; totalEmissiveRadiance+=vColor.rgb*.9*uEmitK; }
        `);
      // The relief of the stone and its joints, as on every house, fading where a pixel is wider than a joint.
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(lmLayer>=0 && uPass==0) {
          vec2 s=textureGrad(tNrh,vec3(lmAt,float(lmLayer)),lmGX,lmGY).ra*2.-1.;
          vec3 q2=cross(dFdy(-vViewPosition),normal), q1=cross(normal,dFdx(-vViewPosition)), T=q2*lmX.x+q1*lmY.x, B=q2*lmX.y+q1*lmY.y;
          float l=max(dot(T,T),dot(B,B));
          if(l>1e-24) normal=normalize(normal+(T*s.x+B*s.y)*inversesqrt(l)*(.35+.65*smoothstep(60.,14.,length(vViewPosition))));
        }`);
      // By day a dim room and the other side of the street; after dark the lamps above take over.
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
        if((lmGlow==1||lmGlow==2) && uPass==0 && uLampsOn<.99) {
          vec3 V=normalize(uCam-vCityW), N=inverseTransformDirection(normal,viewMatrix), inside=vec3(0.); vec4 vis=skyVis(vCityW,N*.3);
          if(abs(N.y)<.5) {
            vec3 T=normalize(vec3(N.z,0.,-N.x)), d=vec3(-dot(V,T),-V.y,max(dot(V,N),.03));
            if(dot(dFdx(vCityW),T)*dFdx(lmUV.x)+dot(dFdy(vCityW),T)*dFdy(lmUV.x)<0.) d.x=-d.x;
            vec2 wh=lmGlow==2?vec2(6.2,6.4):vec2(4.4,3.8), bay=floor(lmUV/wh); float r=h11(bay.x*7.3+bay.y*31.+5.);
            vec3 c=roomAt(lmUV-bay*wh,d,wh,wh.x,lmGlow==2?6.:4.4,lmRooms[r<.5?0:1],0.);
            inside=c*(uAmbSide*vis.a*(lmGlow==2?.22:.14)+(lmGlow==2?.34:.08*step(.55,r))*vec3(1.,.9,.74)*uWhite*uRoomK*(.55+.75*c));
            if(lmGlow==2) { vec3 hot=smoothstep(.74,.97,c); inside+=vec3(1.,.91,.76)*uWhite*(hot.r+hot.g+hot.b)*.42; } // lamps are brighter than anything the day puts into a shop
          }
          vec2 j=h22(floor(lmUV/vec2(1.5,2.2)))-.5; vec3 G=normalize(N+vec3(j.x,j.y,-j.x)*.012), R=reflect(-V,G); float F=lmGlow==2?.18:.23; F+=(1.-F)*pow(1.-max(dot(G,V),0.),4.6);
          outgoingLight+=(inside*(1.-F)+across(vCityW,R,N,vis)*F)*(1.-uLampsOn);
        }
        ${plane ? `if(lmPool>.5 && uPass==0) {
          vec3 V=normalize(uCam-vCityW), up=vec3(0.,1.,0.), G=normalize(vec3(.035*sin(lmDrift.x*2.3+lmDrift.y+uTime*1.7)+.02*sin(lmDrift.y*5.1-uTime*2.3),1.,.035*cos(lmDrift.y*2.1-lmDrift.x*.8+uTime*1.4)+.02*cos(lmDrift.x*4.7+uTime*2.1)));
          float F=.03+.97*pow(1.-max(dot(G,V),0.),5.); vec3 R=reflect(-V,G); R.y=abs(R.y); outgoingLight=mix(outgoingLight,across(vCityW,R,up,skyVis(vCityW,up*.3)),F*(1.-uLampsOn));
        }` : ''}
        #include <opaque_fragment>`);
    };
    adoptMaterial(m, 'prop');
    m.customProgramCacheKey = () => screen ? 'landmark-piccadilly' : plane ? 'landmark-flat' : 'landmark-street';
  };
}

/** A stone of any of them, before the first is here: see `scrap`. */
export function standIns(): Mesh[] {
  const m = new MeshStandardMaterial({ vertexColors: true }); surface({ id: '', e: 0, n: 0, y: 0, radius: 0, lights: [], moving: [] }, { value: 1 })(m); return [new Mesh(scrap({ position: 3, normal: 3, uv: 2, color: 4 }), m)];
}

function release(group: Group) {
  group.removeFromParent();
  group.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); o.material.dispose(); } });
}

/** A tile only hands over buildings after the GLB and its placement have both arrived.
 * Keep the plain skyline outside the lit tiles, and the normal building on a failed request. */
export class Landmarks {
  private entries = new Map<string, Entry>();
  /** Brightness of the great clock's faces, and the minute it stopped at: the last night of the year has a use for both. */ readonly clock: { dials: { value: number }; stopped?: number } = { dials: { value: 1 } };
  /** `set.grand`, `set.landmark`: metres from its edge up to which one of the grand ones shows its closest level, and any of them its middle one. */
  constructor(private parent: Group, private base: string, private set: { readonly grand: number; readonly landmark: number } = { grand: CLOSE, landmark: 174 }) {}
  private close(id: string): number { return GRAND.has(id) ? Math.max(CLOSE, this.set.grand) : CLOSE; }
  /** Those that belong to no tile are sent for by distance. */
  private alone(x: number, z: number): void {
    for (const [id, [from, , X, Z]] of Object.entries(ALONE)) {
      const e = this.entries.get(id); if (e ? !e.again || performance.now() < e.again : Math.hypot(X - x, Z - z) > from) continue;
      const entry: Entry = { users: new Set([{ i: 0, j: 0, state: 'ready', flat: false }]), ready: this.load(id).catch((error) => { console.warn('No model for now: ' + id, String(error)); entry.again = performance.now() + 20000; return null; }) }; this.entries.set(id, entry);
      void entry.ready.then((model) => { if (model) { this.parent.add(model.group); entry.model = model; } });
    }
  }

  private async load(id: string): Promise<Model> {
    const url = this.base + 'models/landmarks/' + id;
    const [meta, binary] = await Promise.all(['.json', FIRST].map(ext => fetch(url + ext))); // no clock: what nobody waits for may stand in the queue for a minute on a slow line, and `Downloads` notices a dead one by itself
    if (!meta.ok || !binary.ok) throw Error('Missing landmark asset');
    const info: Details = await meta.json();
    const { scene: group } = await slim(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)).parseAsync(await binary.arrayBuffer(), '');
    group.name = id; group.position.set(info.e - 530000, info.y, 180000 - info.n);
    this.paint(group, info);
    const levels = [0, 1, 2].map(i => group.getObjectByName('lod' + i)!);
    if (!levels.every(Boolean)) {
      release(group);
      throw Error('Incomplete landmark');
    }
    group.updateMatrixWorld(true); group.visible = false;
    return { group, levels, moving: this.moving(group, info), clad: this.clad(levels[HALVES ? 1 : 0]), radius: info.radius, info, near: HALVES ? 'away' : 'here' };
  }
  private paint(group: Object3D, info: Details): void {
    const paint = surface(info, info.id in ALONE ? this.clock.dials : { value: 1 }), seen = new Set<MeshStandardMaterial>();
    group.traverse(o => {
      if (!(o instanceof Mesh)) return;
      o.layers.enableAll(); o.castShadow = o.receiveShadow = true; o.renderOrder = -5; // before the houses and the ground, so that what a landmark hides is never shaded
      if (!seen.has(o.material)) { paint(o.material); seen.add(o.material); }
    });
  }
  private moving(group: Object3D, info: Details): Model['moving'] {
    return info.moving.flatMap(({ node, kind }) => {
      const o = group.getObjectByName(node);
      if (!o) return [];
      return { node: o, rest: o.quaternion.clone(), globe: kind === 'globe', hours: kind === 'clock-hour' ? 12 : kind === 'wheel' ? .5 : 1 };
    });
  }
  private clad(level: Object3D): Model['clad'] {
    const clad: Model['clad'] = []; level.traverse(o => { const layer = o instanceof Mesh && palette[o.material.name]?.[1]; if (layer) clad.push({ layer: LAYER[layer], box: new Box3().setFromObject(o) }); const rooms = o instanceof Mesh && BEHIND[o.material.name]; if (rooms) { const box = new Box3().setFromObject(o); for (const r of rooms) clad.push({ layer: ROOM + r, box }); } }); return clad;
  }
  /** The other half of a landmark that was published in two. Until it is here the middle level stands in. `now`: the first picture waits for it. */
  private async bringNear(id: string, model: Model, now: boolean): Promise<void> {
    model.near = 'coming';
    try {
      const r = await fetch(`${this.base}models/landmarks/${id}-near.glb`, now ? { priority: 'high' } : {}); if (!r.ok) throw Error(String(r.status));
      const { scene } = await slim(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)).parseAsync(await r.arrayBuffer(), ''), level = scene.getObjectByName('lod0'); if (!level) throw Error('Incomplete landmark');
      if (this.entries.get(id)?.model !== model) { release(scene); return; }
      this.paint(level, model.info); level.visible = false; const old = model.levels[0]; old.removeFromParent(); model.group.add(level); model.levels[0] = level; level.updateMatrixWorld(true);
      model.moving = [...model.moving.filter(({ node }) => node.parent && node !== old), ...this.moving(level, model.info)]; model.clad = this.clad(level); model.near = 'here';
    } catch (error) { console.warn('A landmark stays as it is from far off: ' + id, String(error)); model.near = performance.now() + 20000; }
  }
  /** Where the first pictures are taken, and the one way they all look. What stands wholly behind the camera there may sharpen a second later: nobody has to wait for it. */ first: { x: number; z: number; look: number } | null = null;
  /** That way, for anybody who stands there, or null. */ ahead(x: number, z: number): number | null { const f = this.first; return f && Math.hypot(f.x - x, f.z - z) <= 12 ? f.look : null; }
  private behind(model: Model, x: number, z: number): boolean {
    const f = this.first; if (!f || this.ahead(x, z) === null) return false; const { min, max } = (model.box ??= new Box3().setFromObject(model.levels[1]!)), fx = Math.sin(f.look), fz = -Math.cos(f.look); return Math.max(fx * (min.x - f.x), fx * (max.x - f.x)) + Math.max(fz * (min.z - f.z), fz * (max.z - f.z)) < -10; // the camera is no more than that behind the middle of the cab
  }
  /** How many landmarks here still lack the level that a picture from this point shows. Sends for them. */
  lacking(x: number, z: number): number {
    this.alone(x, z); let n = 0; for (const [id, { model, again }] of this.entries) { if (!model && id in ALONE && !again) n++; if (!model || model.near === 'here' || typeof model.near === 'number' || Math.hypot(model.group.position.x - x, model.group.position.z - z) - model.radius >= this.close(id) || this.behind(model, x, z)) continue; const waits = (id in ALONE && this.ahead(x, z) === null) || Math.hypot(model.group.position.x - x, model.group.position.z - z) - model.radius < CLOSE; if (waits) n++; /* the Palace from across the river and, on the front page, the great clock three hundred metres off may sharpen a moment later: 0.8 MB nobody waits for */ if (model.near === 'away') void this.bringNear(id, model, waits); } return n;
  }

  async prepare(t: TileRef): Promise<number[]> {
    const key = t.i + '_' + t.j;
    const jobs = sites.filter(s => s.tiles[key] || s.beside?.includes(key)).map(async s => {
      let e = this.entries.get(s.id);
      if (!e) {
        const entry: Entry = { users: new Set(), ready: this.load(s.id).catch((error) => {
          console.warn('Using generated buildings at ' + s.id, String(error));
          return null;
        }) };
        e = entry;
        this.entries.set(s.id, entry);
        void entry.ready.then(model => {
          if (!model) return;
          if (!entry.users.size) { release(model.group); return; }
          this.parent.add(model.group); entry.model = model;
        });
      }
      e.users.add(t);
      return await e.ready ? s.tiles[key] ?? Object.values(s.tiles)[0] : [];
    });
    return (await Promise.all(jobs)).flat();
  }

  /** Story scenery can stand down once a lit tile has taken over from its plain twin. */
  active(id: string): boolean {
    const e = this.entries.get(id);
    return !!e?.model && [...e.users].some(t => t.state === 'ready' && !t.flat);
  }

  /** Brings `near`, metres to each material, down to what the landmarks show (`build/stuff.ts`). */
  nearer(near: Float32Array, x: number, y: number, z: number, view?: Float32Array): void {
    const at = new Vector3(x, y, z), c = new Vector3(), s = new Vector3(); for (const { model } of this.entries.values()) if (model && Math.hypot(model.group.position.x - x, model.group.position.z - z) < model.radius + 60) for (const { layer, box } of model.clad) { let d = box.distanceToPoint(at); if (d >= near[layer]!) continue; if (view && (box.getCenter(c).sub(at), box.getSize(s), !sighted(view, c.x, c.y, c.z, s.x / 2, s.y / 2, s.z / 2))) d = unseen(d); near[layer] = Math.min(near[layer]!, d); }
  }

  show(view: View, x: number, z: number, hour: number) {
    if (view === 'main') this.alone(x, z);
    for (const [id, { model }] of this.entries) {
      if (!model) continue;
      const { group, radius, levels, moving } = model;
      const far = Math.hypot(group.position.x - x, group.position.z - z), d = far - radius, alone = ALONE[id], close = this.close(id);
      group.visible = alone ? far < alone[1] : view !== 'sun2' && this.active(id);
      if (!group.visible) continue;
      if (d < Math.max(SEND, close + 60) && (model.near === 'away' || (typeof model.near === 'number' && performance.now() > model.near))) void this.bringNear(id, model, false);
      const level = d < close && view === 'main' && model.near === 'here' ? 0 : d < (view === 'main' ? Math.max(close, this.set.landmark, GRAND.has(id) ? 340 : 0) : view === 'sun2' ? 0 : 174) ? 1 : 2, at = alone && this.clock.stopped !== undefined ? this.clock.stopped / 60 : hour;
      levels.forEach((o, i) => o.visible = i === level);
      for (const { node, rest, hours, globe } of moving) {
        node.quaternion.copy(rest);
        if (globe) node.rotateY(-2 * Math.PI * U.uTime.value / 60);
        else node.rotateZ(-2 * Math.PI * at / hours);
        node.updateMatrixWorld(true);
      }
    }
  }

  drop(t: TileRef) {
    for (const [id, e] of this.entries) if (e.users.delete(t) && !e.users.size) {
      this.entries.delete(id);
      if (e.model) release(e.model.group);
    }
  }
}
