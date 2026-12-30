// Landmark viewer: npm run dev, then /dev/landmarks.html?id=elizabeth-tower. Plain stand-in materials that follow docs/LANDMARKS.md:
// metre UVs, soot in vertex alpha, a random number per window in red. preview.mjs drives the same page for its contact sheet.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s);
const files = Object.keys(import.meta.glob('../public/models/landmarks/*.json')).map((f) => f.split('/').pop().slice(0, -5));

// ---------------------------------------------------------------- stand-in materials: colour, roughness, metalness, pattern
const STONE = 1, BRICK = 2, SLATE = 3, ROLLS = 4, BOARDS = 5, PANES = 6, FLAGS = 7, SCREEN = 8, MIXED = 9;
const LOOK = {
  'stone-portland': ['#cfc8b6', .85, 0, STONE, .95, .42], 'stone-bath': ['#cdb18c', .88, 0, MIXED, .8, .34], 'stone-dark': ['#8d7f6a', .9, 0, STONE, .8, .34], 'stone-granite': ['#8f8d8b', .6, 0, STONE, 1.3, .55],
  'brick-stock': ['#a58a5c', .92, 0, BRICK, .225, .075], 'brick-red': ['#9a4a34', .9, 0, BRICK, .225, .075], 'brick-glazed': ['#e8e6dc', .15, 0, BRICK, .225, .075], terracotta: ['#c08a62', .7, 0, STONE, .5, .3],
  stucco: ['#ece6d6', .8, 0, 0], concrete: ['#a5a29b', .9, 0, FLAGS, 2.4, 1.2], 'concrete-board': ['#9b978f', .95, 0, BOARDS, 2.4, .12], marble: ['#e9e6df', .3, 0, FLAGS, 1.2, .9],
  slate: ['#5a6068', .6, 0, SLATE, .3, .2], 'tile-red': ['#9c5036', .8, 0, SLATE, .17, .1], lead: ['#8b9096', .5, .3, ROLLS, .65, 2.2], 'copper-green': ['#7fb3a0', .7, 0, ROLLS, .6, 2],
  gilt: ['#ffcb58', .38, .85, 0], 'iron-black': ['#1c1d1f', .45, .3, 0], 'iron-painted': ['#ffffff', .45, .1, 0], steel: ['#9a9ea3', .35, .8, 0], aluminium: ['#c4c8cb', .4, .8, 0],
  'glass-window': ['#1a2127', .06, 0, 0], 'glass-curtain': ['#3c5560', .05, .4, PANES, 1.5, 3.6], 'glass-shop': ['#1c2226', .05, 0, 0], timber: ['#6b4a2f', .7, 0, BOARDS, 3, .14], paint: ['#ffffff', .5, 0, 0],
  'clock-face': ['#f1eee4', .25, 0, 0], screen: ['#101014', .3, 0, SCREEN], asphalt: ['#3b3c3f', .95, 0, 0], paving: ['#a19c92', .9, 0, FLAGS, .75, .6], grass: ['#5e7a3c', 1, 0, 0], 'gold-mosaic': ['#c79a3a', .35, .7, FLAGS, .02, .02],
};
const GLOW = { 'glass-window': 1, 'clock-face': 2, 'glass-shop': 3, 'glass-curtain': 4, screen: 5 };
const shared = { uNight: { value: 0 }, uMode: { value: 0 } }, made = new Map();
/** One shader for every material, so a page needs one compile. */
function patch(s) {
  Object.assign(s.uniforms, shared, this.userData.look);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vM;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvM = uv;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec2 vM; uniform float uNight; uniform int uMode, uKind, uGlow; uniform vec2 uSize;
    float rnd(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float fade = 1.; float joint(float x, float w) { float d = abs(fract(x + .5) - .5), a = fwidth(x); return (1. - smoothstep(w, w + a * 1.5, d)) * fade; }`)
    .replace('#include <color_fragment>', `
    vec3 tint = uGlow == 1 ? vec3(1.) : vColor.rgb; float soot = vColor.a; vec2 c = vM / uSize;
    if (uKind == ${STONE} || uKind == ${MIXED} || uKind == ${BRICK} || uKind == ${SLATE} || uKind == ${BOARDS}) c.x += .5 * mod(floor(c.y), 2.);
    float far = max(fwidth(c.x), fwidth(c.y)); fade = clamp(1.15 - far * 3., 0., 1.);    // joints go together, or a brick wall turns into dots
    float seen = clamp(1.3 - far * 1.2, 0., 1.), tone = (rnd(floor(c)) - .5) * seen;
    if (uKind == ${STONE} || uKind == ${MIXED}) diffuseColor.rgb *= (1. + tone * (uKind == ${MIXED} ? .22 : .1)) * (1. - .16 * max(joint(c.x, .004 / uSize.x), joint(c.y, .004 / uSize.y)));
    if (uKind == ${MIXED}) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.84, .88, .97), seen * step(.8, rnd(floor(c) + 3.)));    // here and there a greyer block
    else if (uKind == ${BRICK}) diffuseColor.rgb = mix(diffuseColor.rgb * (1. + tone * .5), vec3(.42, .4, .36), .7 * max(joint(c.x, .005 / uSize.x), joint(c.y, .005 / uSize.y)));
    else if (uKind == ${SLATE}) diffuseColor.rgb *= (1. + tone * .3) * (1. - .45 * joint(c.x, .02)) * (1. - .45 * seen * smoothstep(.75, 1., fract(c.y)));
    else if (uKind == ${ROLLS}) diffuseColor.rgb *= 1. - .3 * joint(c.x, .03) - .2 * joint(c.y, .006);
    else if (uKind == ${BOARDS}) diffuseColor.rgb *= (1. + tone * .2) * (1. - .4 * joint(c.y, .03));
    else if (uKind == ${PANES}) diffuseColor.rgb *= 1. + tone * .5 - .5 * max(joint(c.x, .02), joint(c.y, .01));
    else if (uKind == ${FLAGS}) diffuseColor.rgb *= (1. + tone * .12) * (1. - .35 * max(joint(c.x, .006), joint(c.y, .006)));
    diffuseColor.rgb *= tint * mix(vec3(.09, .085, .08), vec3(1.), pow(soot, 1.15));
    if (uMode == 1) { fade = 1.; vec2 s = floor(vM), f = floor(vM * 4.); diffuseColor.rgb = mix(vec3(.85, .3, .2), vec3(.95), mod(s.x + s.y, 2.)) * (.82 + .18 * mod(f.x + f.y, 2.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.1, .3, .9), joint(vM.y, .03)); }
    if (uMode == 2) diffuseColor.rgb = vec3(0.);
    if (uMode == 3) diffuseColor.rgb = vec3(.62);`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    if (uMode == 2) totalEmissiveRadiance += vec3(soot * soot);
    if (uMode == 0) {
      if (uGlow == 1 && vColor.r < .34) totalEmissiveRadiance += uNight * mix(vec3(9., 5.4, 2.4), vec3(7., 7., 6.), step(.24, vColor.r)) * (.5 + vColor.r * 2.);
      if (uGlow == 2) totalEmissiveRadiance += uNight * vec3(24., 21.6, 17.);
      if (uGlow == 3) totalEmissiveRadiance += uNight * vec3(12., 9., 6.);
      if (uGlow == 4) { float lit = rnd(floor(vM / vec2(4.5, 3.6)) + 7.); if (lit < .3) totalEmissiveRadiance += uNight * vec3(6., 5.4, 4.2) * (.4 + lit * 2.); }
      if (uGlow == 5) totalEmissiveRadiance += mix(3., 30., uNight) * (.5 + .5 * cos(vec3(0., 2., 4.) + vM.x * .7 + vM.y * 1.3));
    }`)
    .replace('#include <aomap_fragment>', 'float shut = uMode != 0 ? 1. : uGlow == 1 ? soot : soot * soot; reflectedLight.indirectSpecular *= shut; reflectedLight.directSpecular *= shut; reflectedLight.indirectDiffuse *= mix(.6, 1., shut);')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (uMode != 0) roughnessFactor = 1.;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (uMode != 0) metalnessFactor = 0.;');
}
function standIn(name) {
  if (made.has(name)) return made.get(name);
  const [color, roughness, metalness, kind, w = 1, h = 1] = LOOK[name] ?? ['#ff00ff', 1, 0, 0], m = new T.MeshStandardMaterial({ name, color, roughness, metalness, vertexColors: true });
  m.userData.look = { uKind: { value: kind }, uSize: { value: new T.Vector2(w, h) }, uGlow: { value: GLOW[name] ?? 0 } }; m.onBeforeCompile = patch; made.set(name, m); return m;
}

// ---------------------------------------------------------------- stage
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.NeutralToneMapping; document.body.prepend(renderer.domElement);
const scene = new T.Scene(), sun = new T.DirectionalLight('#fff4e6', 3.4), camera = new T.PerspectiveCamera(50, 1, .3, 6000);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
function sky(top, low, ground, glow) {
  const c = [top, low, ground].map((h) => new T.Color(h)), s = new T.Scene(), g = new T.SphereGeometry(50, 32, 32), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length / 3; i++) { const y = g.attributes.position.getY(i) / 50; (y > 0 ? c[1].clone().lerp(c[0], y ** .5) : c[2]).toArray(a, i * 3); }
  g.setAttribute('color', new T.BufferAttribute(a, 3)); s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }))); s.children[0].material.color.setScalar(glow);
  const p = new T.PMREMGenerator(renderer), t = p.fromScene(s, .02).texture; p.dispose(); return t;
}
const DAY = { env: sky('#7ea0c8', '#dfe3e4', '#77736c', 1), back: '#c9d3da', exposure: 1.05 }, NIGHT = { env: sky('#0c1120', '#37312a', '#1b1a18', 1), back: '#0b0f18', exposure: .085 };
let night = 0, floods = [], hero = null, context = null;
function setNight(on) {
  night = on ? 1 : 0; const l = on ? NIGHT : DAY; shared.uNight.value = night; scene.environment = l.env; scene.environmentIntensity = on ? 60 : .75; scene.background = new T.Color(l.back);
  renderer.toneMappingExposure = l.exposure; sun.intensity = on ? 0 : 4.6; for (const f of floods) f.intensity = on ? f.userData.full : 0; if (context) context.material.color.set(on ? '#6d6a66' : '#b3b0aa');
}

// ---------------------------------------------------------------- loading
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function load(id) {
  if (hero) scene.remove(hero.root);
  for (const f of floods) scene.remove(f, f.target);
  const base = `/models/landmarks/${id}`, [info, gltf] = await Promise.all([fetch(`${base}.json`).then((r) => r.json()), loader.loadAsync(`${base}.glb`)]);
  const root = gltf.scene, levels = [0, 1, 2].map((i) => root.getObjectByName(`lod${i}`)), counts = levels.map((l) => { let n = 0; l?.traverse((o) => { if (o.isMesh) { n += o.geometry.index.count / 3; o.material = standIn(o.material.name); o.castShadow = o.receiveShadow = true; } }); return n; });
  const box = new T.Box3().setFromObject(levels[0]); box.min.y = Math.max(box.min.y, -1.5);
  // Moving parts turn about their own +z, which points out at the viewer, starting from where the file puts them.
  const moving = info.moving.map((m) => { const o = root.getObjectByName(m.node); return { ...m, o, rest: o?.quaternion.clone() }; });
  floods = info.lights.map((l) => {    // a flood is a 60 degree beam; power is in lumens
    const s = new T.SpotLight(l.colour, 0, 0, Math.PI / 6, .9, 2); s.userData.full = l.power / .84; s.position.set(l.x, l.y, l.z); s.target.position.set(l.x + l.dir[0], l.y + l.dir[1], l.z + l.dir[2]); return s;
  });
  scene.add(root, ...floods, ...floods.map((f) => f.target)); hero = { id, info, root, levels, counts, box, moving }; setTime('10:08'); setNight(night); return hero;
}
const Z = new T.Vector3(0, 0, 1), turn = new T.Quaternion();
function setTime(t) {
  const [h, m] = t.split(':').map(Number), angle = { 'clock-hour': ((h % 12) + m / 60) / 12, 'clock-minute': m / 60, wheel: (h * 60 + m) / 30 };
  for (const p of hero.moving) p.o?.quaternion.copy(p.rest).multiply(turn.setFromAxisAngle(Z, -2 * Math.PI * (angle[p.kind] ?? 0)));
}
const showLevel = (n) => hero.levels.forEach((l, i) => { if (l) l.visible = i === n; });
const setMode = (name) => { shared.uMode.value = { metres: 1, soot: 2, clay: 3 }[name] ?? 0; for (const m of made.values()) m.wireframe = name === 'wire'; scene.overrideMaterial = name === 'silhouette' ? new T.MeshBasicMaterial({ color: '#59616a' }) : null; if (name === 'silhouette') scene.background = new T.Color('#e8ebee'); };

/** Ground and neighbours from the laser, with this landmark's own footprint cut out. */
async function surroundings() {
  const meta = await fetch('/__ref.json').then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null)).catch(() => null);
  const y0 = hero.info.y, inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  if (!meta) { context = new T.Mesh(new T.PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2).translate(0, -.02, 0), new T.MeshStandardMaterial({ color: '#b3b0aa', roughness: 1 })); context.receiveShadow = true; scene.add(context); return null; }
  const a = new Float32Array(await fetch('/__ref.f32').then((r) => r.arrayBuffer())), { w, h, e, n, e0, n0 } = meta, size = w * h, top = a.subarray(0, size), last = a.subarray(size, 2 * size), bare = a.subarray(2 * size);
  const own = hero.info.replaces, near = /scaffold|\[exempt laser/.test(hero.info.note) ? 12 : 2, z = new Float32Array(size);
  const close = (x, y) => own.some((r) => inside(x, y, r) || r.some((p, i) => { const s = r[(i + 1) % r.length], dx = s[0] - p[0], dy = s[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] + dx * t - x, p[1] + dy * t - y) < near; }));
  for (let i = 0; i < size; i++) z[i] = bare[i] - y0;    // trees, cranes and buses stay out: only mapped buildings rise
  const id = new Int32Array(size); let next = 0;
  for (const o of meta.outlines) if (o.tags.building) for (const ring of o.rings) {    // smoothed over five metres, so that masts and clutter go and wings of different height stay
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity; for (const [x, y] of ring) { a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, y); b1 = Math.max(b1, y); }
    const cells = []; for (let c = Math.max(0, Math.floor(a0 + e - e0)); c <= Math.min(w - 1, a1 + e - e0); c++) for (let r = Math.max(0, Math.floor(n0 + h - n - b1)); r <= Math.min(h - 1, n0 + h - n - b0); r++) if (inside(e0 + c + .5 - e, n0 + h - r - .5 - n, ring)) { cells.push(r * w + c); id[r * w + c] = next + 1; }
    next++;
    for (const i of cells) {
      if (close(e0 + (i % w) + .5, n0 + h - Math.floor(i / w) - .5)) continue; const near = [];
      for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) { const k = i + r * w + c; if (k >= 0 && k < size && Math.abs((k % w) - (i % w)) < 3 && id[k] === next) near.push(Math.min(top[k], last[k])); }
      const v = near.sort((p, q) => p - q)[near.length >> 1] - y0; if (v > bare[i] - y0 + 2.5) z[i] = Math.max(z[i], v);
    }
  }
  const g = new T.PlaneGeometry(w - 1, h - 1, w - 1, h - 1).rotateX(-Math.PI / 2), p = g.attributes.position, cx = e0 + w / 2 - e, cz = -(n0 + h / 2 - n);
  for (let i = 0; i < size; i++) p.setXYZ(i, p.getX(i) + cx, z[i] - .02, p.getZ(i) + cz);
  g.computeVertexNormals(); context = new T.Mesh(g, new T.MeshStandardMaterial({ color: '#b3b0aa', roughness: 1, flatShading: true })); context.receiveShadow = true; scene.add(context);
  const at = (x, zz) => { const c = Math.floor(x + e - e0), r = Math.floor(h - (n - zz - n0)); return r >= 0 && c >= 0 && r < h && c < w ? r * w + c : -1; };
  return { meta, ground: (x, zz) => { const i = at(x, zz); return i < 0 ? 0 : bare[i] - y0; }, height: (x, zz) => { const i = at(x, zz); return i < 0 ? 0 : z[i]; } };
}

// ---------------------------------------------------------------- looking
function frame(view, aspect) {
  const { box } = hero, c = box.getCenter(new T.Vector3()), s = box.getSize(new T.Vector3()), cam = view.flat ? new T.OrthographicCamera() : camera;
  if (view.flat) { const r = Math.max(s.x, s.z) * .5 + 8; Object.assign(cam, { left: -r * aspect, right: r * aspect, top: r, bottom: -r, near: .1, far: 2000 }); cam.position.set(c.x, box.max.y + 20, c.z); cam.up.set(0, 0, -1); cam.lookAt(c.x, 0, c.z); }
  else { cam.aspect = aspect; cam.fov = view.fov; cam.up.set(0, 1, 0); cam.position.copy(view.eye); cam.lookAt(view.at); }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const a = (view.flat ? 0 : Math.atan2(cam.position.x - view.at.x, cam.position.z - view.at.z)) - .75, r = Math.max(s.length() * .55, 20);    // light always rakes across what you look at
  sun.position.set(c.x + Math.sin(a) * r * 3, c.y + r * 2.1, c.z + Math.cos(a) * r * 3); sun.target.position.copy(c); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: r, far: r * 7 }); sun.shadow.camera.updateProjectionMatrix();
  return cam;
}
/** Distance and lens that fit the whole landmark from a direction (compass degrees) and height above the ground. */
function fit(bearing, lift, fov, aspect, fill = .86) {
  const { box } = hero, c = box.getCenter(new T.Vector3()), b = (bearing * Math.PI) / 180, e = (lift * Math.PI) / 180, dir = new T.Vector3(Math.sin(b) * Math.cos(e), Math.sin(e), -Math.cos(b) * Math.cos(e));
  const right = new T.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right), t = Math.tan((fov * Math.PI) / 360) * fill; let d = 0;
  for (let i = 0; i < 8; i++) { const p = new T.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c); d = Math.max(d, p.dot(dir) + Math.max(Math.abs(p.dot(up)) / t, Math.abs(p.dot(right)) / (t * aspect))); }
  return { eye: c.clone().addScaledVector(dir, d), at: c, fov };
}
/** Places on real roads that see the landmark best: one close, one far enough to take it all in. */
function streets(place, aspect) {
  const { box, info } = hero, s = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3()), tall = box.max.y, spots = [];
  const gap = (x, z) => Math.hypot(Math.max(box.min.x - x, 0, x - box.max.x), Math.max(box.min.z - z, 0, z - box.max.z));
  const own = info.replaces.map((r) => r.map(([e, n]) => [e - info.e, -(n - info.n)]));
  for (const road of place?.meta.roads ?? []) {
    if (road.tunnel || road.layer < 0 || ['service', 'pedestrian'].includes(road.kind)) continue;
    for (let i = 1; i < road.pts.length; i++) {
      const [a, b] = [road.pts[i - 1], road.pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let t = 0; t < L; t += 5) {
        const x = a[0] + ((b[0] - a[0]) * t) / L, z = -(a[1] + ((b[1] - a[1]) * t) / L), d = gap(x, z); if (d < 5 || d > 210) continue;
        const y = place.ground(x, z) + 1.5; let seen = 0;
        for (const [u, v] of [[0, .25], [0, .6], [0, .95], [-.4, .5], [.4, .5]]) {
          const X = c.x + u * s.x, Y = tall * v, Zz = c.z + u * s.z, n = Math.hypot(X - x, Zz - z); let ok = 1;
          for (let k = 3; k < n - gap(x, z) * .02 - Math.min(s.x, s.z) / 2 - 3; k += 2) if (place.height(x + ((X - x) * k) / n, z + ((Zz - z) * k) / n) > y + ((Y - y) * k) / n) { ok = 0; break; }
          seen += ok;
        }
        spots.push({ x, y, z, d, seen, name: road.name });
      }
    }
  }
  const size = Math.max(tall, Math.min(s.x, s.z) * .8), best = (want, avoid) => spots.map((p) => ({ p, v: p.seen - Math.abs(Math.log(p.d / want)) * 1.3 - (avoid && Math.hypot(avoid.x - p.x, avoid.z - p.z) < want * .6 ? 2 : 0) })).sort((a, b) => b.v - a.v)[0]?.p;
  const look = (p) => {
    const eye = new T.Vector3(p.x, p.y, p.z), flat = Math.max(1, Math.hypot(c.x - p.x, c.z - p.z) - Math.min(s.x, s.z) * .4), up = Math.atan2(tall - p.y, flat), down = Math.atan2(1.5, flat), fov = Math.min(78, Math.max(28, ((up + down) * 180) / Math.PI * 1.12)), mid = Math.min((up - down) / 2, ((fov / 2 - 5) * Math.PI) / 180 + (fov >= 78 ? .12 : 0));
    return { eye, at: new T.Vector3(c.x, p.y + Math.hypot(c.x - p.x, c.z - p.z) * Math.tan(mid), c.z), fov, note: `${p.name || 'road'}, ${p.d.toFixed(0)} m away` };
  };
  const one = best(Math.max(14, size * .3)), two = best(Math.max(35, size * 1.1), one);
  return one ? [look(one), look(two ?? one)] : [0, 90].map((b) => ({ ...fit(200 + b, 3, 55, aspect), note: 'no road near' }));
}
function closeUps(from) {    // walk up to the side that faces the road and stop short of the wall, a little to one side so that relief shows
  const { box, levels } = hero, ray = new T.Raycaster(), c = box.getCenter(new T.Vector3()), to = c.clone().sub(from).setY(0).normalize(), side = new T.Vector3(-to.z, 0, to.x), out = [];
  showLevel(0); levels[0].updateWorldMatrix(true, true);
  for (const [h, back, fov] of [[1.6, 7, 60], [box.max.y * .62, Math.min(16, 5 + box.max.y * .12), 50]]) {
    const n = new T.Vector3(); let at = new T.Vector3(c.x, h, c.z);
    for (const u of [-2, -1.1, -.3, .4, 1.2, 2, 0]) { ray.set(new T.Vector3(c.x, h, c.z).addScaledVector(side, u).addScaledVector(to, -400), to); const hit = ray.intersectObject(levels[0], true)[0]; if (hit) { at = hit.point; n.add(hit.face.normal.clone().transformDirection(hit.object.matrixWorld)); } }
    if (n.setY(0).length() < .5 || n.dot(to) > 0) n.copy(to).negate(); n.normalize().applyAxisAngle(new T.Vector3(0, 1, 0), -.35);
    out.push({ eye: at.clone().addScaledVector(n, back).add(new T.Vector3(0, h > 3 ? -back * .25 : 0, 0)), at: at.clone().add(new T.Vector3(0, h > 3 ? 0 : 1.6, 0)), fov });
  }
  return out;
}

function draw(view, x, y, w, h) {
  const H = renderer.domElement.height; showLevel(view.lod ?? 0); setNight(view.night); setMode(view.mode ?? 'stand-in'); if (context) context.visible = !view.alone && view.mode !== 'silhouette' && view.mode !== 'soot';
  const cam = frame(view, w / h); renderer.setViewport(x, H - y - h, w, h); renderer.setScissor(x, H - y - h, w, h); renderer.setScissorTest(true); renderer.render(scene, cam);
}
const caption = (text, x, y) => { const d = document.createElement('div'); d.className = 'cap'; d.textContent = text; d.style.cssText = `left:${x}px;top:${y}px`; document.body.append(d); };
const vec = (s) => { const [x, y, z] = s.split(',').map(Number); return new T.Vector3(x, z, -y); };    // the kit's frame: x east, y north, z up

const MODES = ['metres', 'soot', 'clay', 'wire', 'silhouette'];
/** "12,-30,1.6 0,0,8 40 night lod1 soot": eye, what it looks at, lens in degrees, then any of the words (alone hides the neighbours). */
function shot(text) {
  const [eye, at, ...w] = text.trim().split(/\s+/);
  return { name: text, eye: vec(eye), at: vec(at ?? '0,0,10'), fov: +(w.find((x) => x > 0) ?? 45), night: w.includes('night'), alone: w.includes('alone'), lod: +(w.find((x) => /^lod[012]$/.test(x)) ?? 'lod0')[3], mode: w.find((x) => MODES.includes(x)) ?? 'stand-in' };
}
/** Columns that bring n cells nearest to the wanted shape on a sheet W by H. */
function columns(n, W, H, want) {
  let best = 1, miss = Infinity; for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), m = Math.abs(Math.log((W * r) / (c * H * want))) + (c * r - n) * .25; if (m < miss) { best = c; miss = m; } } return best;
}

async function sheet() {
  const clock = (w) => console.info(`${(performance.now() / 1000).toFixed(1)} s ${w}`);
  document.body.classList.add('sheet'); const W = innerWidth, H = innerHeight; renderer.setSize(W, H); await load(q.get('id')); setTime(q.get('time') ?? '10:08'); clock('model'); const place = await surroundings(); clock('surroundings');
  if (q.has('outline') && place) for (const o of place.meta.outlines) if (o.tags.building) for (const r of o.rings) scene.add(new T.Line(new T.BufferGeometry().setFromPoints(r.map(([x, y]) => new T.Vector3(x, 1, -y))), new T.LineBasicMaterial({ color: '#ffd200' })));
  const s = hero.box.getSize(new T.Vector3()), wide = Math.max(s.x, s.z) / hero.box.max.y, own = q.getAll('shot').map(shot), photos = q.getAll('photo'), pick = q.get('views')?.split(',').map(Number);
  const n = own.length + photos.length || (pick ?? { length: 12 }).length, cols = columns(n, W, H, own.length ? 1 : wide < .45 ? .45 : wide < 2.2 ? 1 : 1.78), rows = Math.ceil(n / cols), w = Math.floor(W / cols), h = Math.floor(H / rows), aspect = w / h, tag = (i) => `lod${i} ${hero.counts[i].toLocaleString('en')} triangles`;
  let views = own;
  if (!own.length) {
    const [near, far] = streets(place, aspect), [base, high] = closeUps(near.eye), side = fit(225, 4, 24, aspect, .8), far200 = side.eye.clone().sub(side.at).setLength(Math.max(200, side.eye.distanceTo(side.at))).add(side.at), fov = Math.min(60, (24 * side.eye.distanceTo(side.at)) / far200.distanceTo(side.at)), shape = { eye: far200, at: side.at, fov, mode: 'silhouette' };
    views = [{ name: `street: ${near.note}`, ...near }, { name: `street: ${far.note}`, ...far }, { name: 'street, night', ...far, night: 1 }, { name: 'aerial from the south-west', ...fit(225, 32, 35, aspect) },
      { name: 'aerial from the north-east', ...fit(45, 32, 35, aspect) }, { name: 'aerial, night', ...fit(135, 22, 35, aspect), night: 1 }, { name: 'close up, street', ...base }, { name: 'close up, high', ...high },
      { name: `${tag(0)}, 200 m`, ...shape }, { name: tag(1), ...shape, lod: 1 }, { name: tag(2), ...shape, lod: 2 }, { name: 'soot and shade', ...fit(200, 12, 35, aspect), mode: 'soot' }].map((v, i) => ({ ...v, name: `${i + 1} ${v.name}` }));
    clock('cameras'); if (pick) views = pick.map((i) => views[i - 1]);
  }
  const cell = (i) => [(i % cols) * w, Math.floor(i / cols) * h];
  for (const [i, src] of photos.entries()) { const [x, y] = cell(i), img = new Image(); img.src = src; img.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${w - 2}px;height:${h - 2}px;object-fit:contain;background:#15181c`; document.body.append(img); await img.decode(); }
  views.forEach((v, i) => { const [x, y] = cell(i + photos.length); draw(v, x, y, w - 2, h - 2); { const g = renderer.getContext(), b = new Uint8Array(4); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); } clock(v.name); caption(v.name, x, y); });
  window.__bl = { ready: true };
}

async function live() {
  for (const id of files) $('#id').add(new Option(id, id));
  let level = q.get('lod') ?? 'auto', mode = q.get('mode') ?? 'stand-in'; const id = q.get('id') ?? files[0]; if (!id) { $('#facts').textContent = 'No landmarks yet: build one with tools/assets/landmarks/make.mjs'; return; }
  const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
  const open = async (id) => {
    await load(id); if (!context) await surroundings(); const v = fit(215, 14, 45, innerWidth / innerHeight); camera.position.copy(v.eye); controls.target.copy(v.at); $('#id').value = id;
    const s = hero.box.getSize(new T.Vector3()); $('#facts').textContent = `${hero.info.name}\n${s.x.toFixed(1)} x ${s.z.toFixed(1)} m, ${hero.box.max.y.toFixed(1)} m high\ntriangles ${hero.counts.join(' / ')}\n${hero.info.lights.length} floodlights, ${hero.info.moving.length} moving parts${hero.info.note ? `\n${hero.info.note}` : ''}`;
  };
  const refresh = () => { document.querySelectorAll('[data-lod]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lod === level)); $('#night').setAttribute('aria-pressed', !!night); $('#mode').value = mode; };
  document.querySelectorAll('[data-lod]').forEach((b) => (b.onclick = () => { level = b.dataset.lod; refresh(); }));
  $('#night').onclick = () => { setNight(!night); refresh(); }; $('#mode').onchange = (e) => { mode = e.target.value; setNight(night); setMode(mode); }; $('#id').onchange = (e) => open(e.target.value); $('#time').onchange = (e) => setTime(e.target.value);
  const size = () => { renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(innerWidth, innerHeight); }; addEventListener('resize', size); size();
  await open(id); setNight(q.has('night')); setMode(mode); if (q.has('time')) setTime(q.get('time')); refresh(); window.__bl = { ready: true, perf: () => renderer.info.render };
  renderer.setAnimationLoop(() => {
    controls.update(); const d = Math.max(0, camera.position.distanceTo(controls.target) - hero.info.radius); showLevel(level === 'auto' ? (d < 150 ? 0 : d < 500 ? 1 : 2) : +level);
    frame({ eye: camera.position.clone(), at: controls.target, fov: 45 }, innerWidth / innerHeight); renderer.render(scene, camera);
  });
}
if (q.has('sheet')) await sheet(); else await live();
