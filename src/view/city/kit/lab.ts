import { AmbientLight, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, FrontSide, HemisphereLight, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, SpotLight, SRGBColorSpace, TextureLoader, WebGLRenderer, ACESFilmicToneMapping, type Texture } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Geo, type MeshOut } from './geo';
import { K, LAYER } from './mats';
import { setPrint } from './print';
import type { PropLib } from './prop';

/**
 * Look at props on their own: `?lab=<file in props/>&item=<name>&lod=0&v=0&az=30&el=8&dist=0&night=1&grid=1`.
 * A module exports `PROPS: PropLib` (or `LAB: Record<string, LabItem>`). Without `item` all of them stand in rows.
 * `v=all` shows six variants side by side, `lod=all` the three levels. Simple three.js lighting: judge shape here, the final look in the city.
 */
export type LabItem = (g: Geo, lod: 0 | 1 | 2, variant: number) => void;
/** Rough mean albedo per layer until the real textures are bound. */
const MEAN: Partial<Record<number, [number, number, number]>> = { [LAYER['brick-stock']]: [.2, .15, .09], [LAYER['brick-red']]: [.3, .1, .06], [LAYER['plywood']]: [.45, .32, .18], [LAYER.granite]: [.3, .3, .3], [LAYER['stone-smooth']]: [.55, .52, .45], [LAYER['stone-ashlar']]: [.55, .52, .45], [LAYER.concrete]: [.35, .34, .31], [LAYER.bark]: [.24, .22, .16], [LAYER.gravel]: [.35, .31, .26], [LAYER.grass]: [.06, .11, .03], [LAYER.slate]: [.09, .09, .11] };

export function meshGeometry(m: MeshOut): BufferGeometry {
  const b = new BufferGeometry();
  b.setAttribute('position', new BufferAttribute(m.position, 3)); b.setAttribute('normal', new BufferAttribute(m.normal, 4, true)); b.setAttribute('uv', new BufferAttribute(m.uv, 2));
  b.setAttribute('color', new BufferAttribute(m.color, 4, true)); b.setAttribute('aMat', new BufferAttribute(m.aMat, 4)); b.setAttribute('aExt', new BufferAttribute(m.aExt, 4)); b.setAttribute('aSlot', new BufferAttribute(m.aSlot, 2));
  b.setIndex(new BufferAttribute(m.index, 1)); return b;
}

function labMaterial(print: Texture | null, leaf: Texture | null): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ side: DoubleSide, envMapIntensity: .5 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uPaint = { value: new Color(.05, .11, .2) }; s.uniforms.tP = { value: print }; s.uniforms.tL = { value: leaf };
    s.uniforms.uMean = { value: Array.from({ length: 40 }, (_, i) => new Color(...(MEAN[i] ?? [.8, .8, .8]))) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color; attribute vec4 aMat; varying vec4 vC; varying vec4 vM; varying vec4 vE; varying vec2 vT; attribute vec4 aExt;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vC=color; vM=aMat; vE=aExt; vT=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vC; varying vec4 vM; varying vec4 vE; varying vec2 vT; uniform vec3 uPaint; uniform sampler2D tP, tL; uniform vec3 uMean[40];')
      .replace('#include <color_fragment>', `
        int L=int(vM.x+.5); vec3 T=vC.rgb*vC.rgb*1.5; if(mod(vE.y+.5,2.)>=1.) T*=uPaint; float R=vM.y/128., Me=vM.z/255.; vec3 E=vec3(0.); float AO=vC.a;
        if(L<200){ diffuseColor.rgb=T*uMean[L]; }
        else if(L==${K.EMIT}){ diffuseColor.rgb=vec3(0.); float p=vM.y/255.; E=T*p*p*64.; R=1.; Me=0.; }
        else if(L==${K.PRINT}){ vec4 p=texture2D(tP,vT); if(p.a<.4) discard; diffuseColor.rgb=p.rgb*T; float g=vM.z/255.; E=p.rgb*g*g*16.; Me=0.; R=.6; }
        else if(L==${K.LEAF}){ vec4 p=texture2D(tL,vT); if(p.a<.45) discard; diffuseColor.rgb=p.rgb*T; R=.6; Me=0.; }
        else { diffuseColor.rgb=T; R=.06; Me=0.; }
        diffuseColor.rgb*=AO;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(R,.05,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=Me;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=E;');
  };
  return m;
}

export async function runLab(canvas: HTMLCanvasElement, q: URLSearchParams): Promise<{ draws: number; triangles: number; items: Record<string, number> }> {
  const mods = import.meta.glob<{ LAB?: Record<string, LabItem>; PROPS?: PropLib; run?: (canvas: HTMLCanvasElement, q: URLSearchParams) => Promise<object> }>('../props/*.ts');
  const load = mods[`../props/${q.get('lab')}.ts`]; if (!load) throw new Error(`no lab module ${q.get('lab')}`);
  try { setPrint(await (await fetch('textures/city/print.json')).json()); } catch { /* not made yet */ }
  const mod = await load(); if (mod.run) return (await mod.run(canvas, q)) as never;
  const LAB: Record<string, LabItem> = { ...mod.LAB, ...Object.fromEntries(Object.entries(mod.PROPS ?? {}).map(([k, d]) => [k, ((g, l, v) => d.build(g, l, v % d.variants)) as LabItem])) }, num = (k: string, d: number): number => (q.has(k) ? Number(q.get(k)) : d);
  const tl = new TextureLoader(), tex = async (u: string): Promise<Texture | null> => { try { const t = await tl.loadAsync(u); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; } catch { return null; } };
  const r = new WebGLRenderer({ canvas, antialias: true }), scene = new Scene(), night = q.get('night') === '1';
  r.toneMapping = ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.setPixelRatio(1); r.setSize(innerWidth, innerHeight, false);
  scene.background = new Color(night ? 0x0a0c10 : 0xb9c0c6); scene.environment = new PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = night ? .06 : .35;
  const mat = labMaterial(await tex('textures/city/print.webp'), await tex('textures/city/leaves.webp'));
  const names = q.has('item') ? q.get('item')!.split(',') : Object.keys(LAB), lods = q.get('lod') === 'all' ? [0, 1, 2] : [num('lod', 0)], vs = q.get('v') === 'all' ? [0, 1, 2, 3, 4, 5] : (q.get('v') ?? '0').split(',').map(Number);
  let x = 0, z = 0, row = 0, W = 0, H = 0; const items: Record<string, number> = {};
  for (const n of names) for (const v of vs) for (const l of lods) {
    const f = LAB[n]; if (!f) throw new Error(`no item ${n}; have ${Object.keys(LAB).join(' ')}`);
    const g = new Geo(); f(g, l as 0 | 1 | 2, v); items[`${n}.v${v}.lod${l}`] = g.ni / 3; const b = meshGeometry(g.out()); b.computeBoundingBox(); const bb = b.boundingBox!, w = Math.max(.6, bb.max.x - bb.min.x);
    const m = new Mesh(b, mat); m.castShadow = m.receiveShadow = true; m.position.set(x - bb.min.x, 0, z); scene.add(m);
    x += w + Math.max(.5, w * .25); W = Math.max(W, x); H = Math.max(H, bb.max.y); row = Math.max(row, bb.max.z - bb.min.z); if (x > num('row', 14)) { x = 0; z -= row + 1.5; row = 0; }
  }
  const floor = new Mesh(new PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: night ? 0x1a1b1d : 0x6d6d6b, roughness: night ? .35 : .9 })); floor.receiveShadow = true; scene.add(floor);
  const cx = W / 2 + num('x', 0), cy = num('y', H * .45);
  if (night) { for (const [lx, c] of [[-4, 0xffc58a], [5, 0xfff1dc]] as const) { const s = new SpotLight(c, 260, 40, 1.15, .7); s.position.set(cx + lx, 7, 5); s.target.position.set(cx + lx * .3, 0, 0); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0004; scene.add(s, s.target); } scene.add(new AmbientLight(0x6478a0, .25)); }
  else { const d = new DirectionalLight(0xfff2de, 2.6); d.position.set(cx - 6, 12, 9); d.target.position.set(cx, 0, 0); d.castShadow = true; d.shadow.mapSize.set(4096, 4096); d.shadow.camera.left = d.shadow.camera.bottom = -14; d.shadow.camera.right = d.shadow.camera.top = 14; d.shadow.bias = -.0004; scene.add(d, d.target, new HemisphereLight(0xcfdcec, 0x55504a, .9)); }
  const az = num('az', 25) * Math.PI / 180, el = num('el', 7) * Math.PI / 180, fov = num('fov', 32), dist = num('dist', 0) || Math.max(W / (2 * Math.tan(fov * Math.PI / 360) * (innerWidth / innerHeight)), H / (2 * Math.tan(fov * Math.PI / 360))) * 1.18 + 1;
  const cam = new PerspectiveCamera(fov, innerWidth / innerHeight, .05, 400); cam.position.set(cx + Math.sin(az) * Math.cos(el) * dist, cy + Math.sin(el) * dist, z / 2 + Math.cos(az) * Math.cos(el) * dist); cam.lookAt(cx, cy, z / 2);
  void FrontSide; r.setAnimationLoop(() => r.render(scene, cam)); r.render(scene, cam);
  return { draws: r.info.render.calls, triangles: r.info.render.triangles, items };
}
