/** Draws the cabmen's mess and the people on its benches, for the pictures in src/ui/screens/hut. `tools/assets/people/hut.mjs` holds the camera. */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Actor } from '../src/view/people/actor';
import { lookFor } from '../src/view/people/cast';
import { Models } from '../src/view/people/models';
import { FOODS } from '../src/game/hut';

const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), scene = new T.Scene(), models = new Models();
renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.AgXToneMapping; renderer.toneMappingExposure = 1.5; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
document.body.append(renderer.domElement);
/** The mess in its own frame: x across it, z towards us, the deck at nought. Seats lie on the cushions; the counter's place is where Reet stands. The same marks as in tools/assets/landmarks/cabmens-shelter-interior.py. */
const SEATS = { 'seat-1': [.668, .465, 1.39], 'seat-2': [-.668, .465, 1.13], 'seat-3': [.668, .465, .56], 'seat-4': [-.668, .465, .24], 'seat-5': [.668, .465, -.23], counter: [.105, 0, -1.545] };
const model = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/models/landmarks/cabmens-shelter-interior.glb')).scene, room = new T.Group(), { camera: mark } = model.userData.anchors;
for (const o of [...model.children]) if (/^lod[12]/.test(o.name)) o.removeFromParent();
room.add(model); room.rotation.y = -Math.atan2(mark.position[0], mark.position[2]); room.position.y = -.32; room.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); scene.add(room);
const eye = new T.PerspectiveCamera(62.8, 740 / 540, .05, 20);

// One strip light under the ceiling, as in the model, and what the cream boards throw back.
scene.add(new T.HemisphereLight(0xffead2, 0x5a4632, .66));
for (const [z, k] of [[1.1, 3.6], [-.9, 6.4], [-2.3, 3.6]]) { const l = new T.PointLight(0xffe6c6, k, 7, 1.7); l.position.set(0, 2.3, z); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.002; l.shadow.radius = 5; scene.add(l); }
const fill = new T.PointLight(0xffecd8, .9, 5, 1.5); fill.position.set(0, 1.5, 1.7); scene.add(fill);

/** The chalkboard says what the menu says. */
const pounds = (p) => (p / 100).toFixed(2), slate = document.createElement('canvas'); slate.width = 1000; slate.height = 1132;
await Promise.all(['700 80px "BL Sign"', '400 80px "BL Chalk"'].map((f) => document.fonts.load(f).catch(() => 0)));
{ const g = slate.getContext('2d'); g.fillStyle = '#212d2c'; g.fillRect(0, 0, 1000, 1132); g.fillStyle = '#ece3cb'; g.font = '700 104px "Gill Sans", "Lato", sans-serif'; g.textAlign = 'center'; g.fillText('THE TEMPLE', 500, 150); g.fillRect(85, 205, 830, 14);
  ['tea', 'coffee', 'bacon-roll', 'egg-roll', 'soup'].forEach((id, i) => { const f = FOODS.find((x) => x.id === id), y = 370 + i * 160; g.font = '600 92px "Gill Sans", "Lato", sans-serif'; g.fillStyle = '#ece3cb'; g.textAlign = 'left'; g.fillText(f.name, 100, y); g.fillStyle = '#f3c785'; g.textAlign = 'right'; g.fillText(pounds(f.price), 900, y); }); }
const map = new T.CanvasTexture(slate); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
const board = new T.Mesh(new T.PlaneGeometry(.5, .566), new T.MeshStandardMaterial({ map, roughness: .9 })); board.position.set(-.562, 1.597, -.937 + .046); scene.add(board);

let actor = null;
const clear = () => { actor?.dispose(); actor = null; };
const solid = (on) => { for (const root of [room, board]) root.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) { m.colorWrite = on; } }); };
async function person(id, seat, emotion) {
  clear(); const p = new T.Vector3(...SEATS[seat]), look = lookFor(id); actor = new Actor(await models.acquire(look.body), look); actor.root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  const standing = seat === 'counter'; actor.root.position.copy(p); const side = Math.sign(p.x); actor.root.rotation.y = standing ? 0 : -side * .98; scene.add(actor.root);
  actor.costume(1, undefined, 1200, 0, []);
  for (let i = 0; i < 90; i++) { if (standing) actor.street('idle', 1.3 + i / 60, 0, 1, 1 / 60, true); else actor.seated({ emotion, gaze: 'driver' }, { gLong: 0, gLat: 0 }, 1.3 + i / 60, 1 / 60, -actor.root.rotation.y * .55, 0); }
  // Nobody has their eyes shut in a picture.
  for (let i = 90; i < 600 && actor.faceMeshes.some((m) => m.morphTargetInfluences[m.morphTargetDictionary.blink] > .06); i++) { if (standing) actor.street('idle', 1.3 + i / 60, 0, 1, 1 / 60, true); else actor.seated({ emotion, gaze: 'driver' }, { gLong: 0, gLat: 0 }, 1.3 + i / 60, 1 / 60, -actor.root.rotation.y * .55, 0); }
  return { head: actor.rig.joint.Head.getWorldPosition(new T.Vector3()) };
}
const shoot = (cam, w, h) => { renderer.setPixelRatio(1); renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.render(scene, cam); return renderer.domElement.toDataURL('image/png'); };
const stand = () => { eye.position.set(0, 1.23, 2.185); eye.lookAt(0, 1.18, -.22); return eye; };
window.hut = {
  /** The room by itself. */
  room: (w, h) => { clear(); solid(true); renderer.setClearColor(0x1a120a, 1); return shoot(stand(), w, h); },
  /** Somebody in their place, cut out by the tables and mugs before them. */
  figure: async (id, seat, w, h, emotion = 'neutral') => { await person(id, seat, emotion); solid(false); renderer.setClearColor(0, 0); const out = shoot(stand(), w, h); solid(true); return out; },
  /** Their face, with the hut behind. */
  face: async (id, seat, w, emotion = 'neutral') => { const { head } = await person(id, seat, emotion), c = new T.PerspectiveCamera(20, 1, .05, 20), y = actor.root.rotation.y * .75; renderer.setClearColor(0x1a120a, 1); c.position.set(head.x + Math.sin(y) * 1.15, head.y + .09, head.z + Math.cos(y) * 1.15); c.lookAt(head.x, head.y + .035, head.z); return shoot(c, w, w); },
};
window.__bl = { ready: true };
