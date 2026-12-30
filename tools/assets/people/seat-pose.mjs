// Runs inside the game browser so the fitting, textures, gestures and costumes
// come from exactly the same code as a passenger in the close mirror.
import { Color, Scene, Vector3 } from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { cast, streetBodies } from '../../../src/view/people/cast';
import { seatedLook } from '../../../src/view/people/seated-look';
import { Actor } from '../../../src/view/people/actor';
import { AnimalActor } from '../../../src/view/people/animals';
import { Models } from '../../../src/view/people/models';
import { cloth } from '../../../src/view/people/cloth';
import { Luggage } from '../../../src/view/cabin/luggage';

const models = new Models();
// One small portrait per actor. Clothing variants share the same square.
// Square zero is white for everything drawn with vertex colours.
const portraits = new Map();
const paper = document.createElement('canvas');
paper.width = paper.height = 1792;
const brush = paper.getContext('2d');
brush.fillStyle = '#fff';
brush.fillRect(0, 0, paper.width, paper.height);
function portrait(look, map) {
  if (!portraits.has(look)) {
    const slot = portraits.size + 1;
    if (slot >= 256) throw Error('Full portrait sheet');
    portraits.set(look, slot);
    brush.drawImage(map.image, (slot % 16) * 112 + 2, Math.floor(slot / 16) * 112 + 2, 108, 108);
  }
  return portraits.get(look);
}
export const faces = () => paper.toDataURL('image/webp', 0.81).split(',')[1];
const drivers = { name: 'Driver', height: 1.71, age: 43, body: 'm8', clothes: 0x1e2230, outfit: 'gilet' };
const extras = Object.fromEntries(
  streetBodies.map((body) => ['extra-' + body, { name: 'Londoner', height: 1.72, age: 35, body, clothes: 0xffffff }])
);
const people = { ...cast, ...extras, driver: drivers };
const luggage = [
  'lamp',
  'door',
  'horse',
  'foil-blanket',
  'dinosaur',
  'corpse-flower',
  'covered-flower',
  'bearskin',
  'coffin',
  'snowman',
  'cardboard-cab',
  'grey-kilt',
  'budgie',
  'coat',
];
export function roster() {
  const shots = Object.keys(people).map((id) => [id, 1]);
  for (const id of ['julian', 'dougie', 'prewitt']) shots.push([id, 12]);
  shots.push(['bex', 11], ['rumana', 5]);
  for (const scarf of ['grey', 'yellow', 'heart', 'corgi', 'rainbow'])
    for (const ears of [true, false]) if (scarf !== 'yellow' || ears) shots.push(['laurie', 12, scarf, ears]);
  return [...shots, ...luggage.map((id) => ['bag-' + id, 1])];
}

function pixels(map) {
  if (!map) return;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(map.image, 0, 0, 256, 256);
  const data = ctx.getImageData(0, 0, 256, 256).data;
  const byte = (n) => Math.min(255, Math.max(0, Math.floor(n * 256)));
  c.width = c.height = 0;
  return (u, v, colour) => {
    const at = (byte(u) + byte(map.flipY ? 1 - v : v) * 256) * 4;
    colour.setRGB(data[at] / 255, data[at + 1] / 255, data[at + 2] / 255).convertSRGBToLinear();
    return data[at + 3] / 255;
  };
}

const batch = () => ({ positions: [], colours: [], indices: [] });
function pose(root, actor, extra, month) {
  const body = batch(),
    head = batch(),
    hair = batch(),
    details = batch();
  // Under Father Christmas's coat there is nothing but red, or the shirt shows through its folds.
  const suited = !extra && month === 12 && [cast.julian, cast.dougie].includes(actor?.look);
  const panel = actor && !suited && cloth(actor.look);
  const pattern = pixels(panel);
  const point = new Vector3(),
    colour = new Color(),
    dye = new Color(),
    tint = new Color(),
    texel = new Color();
  root.updateMatrixWorld(true);
  root.traverseVisible((mesh) => {
    if (!mesh.isMesh) return;
    const { material: m, geometry: g } = mesh;
    const { position: p, uv, bare, color } = g.attributes;
    const part = !mesh.isSkinnedMesh ? details : m.name === 'head' ? head : m.name === 'body' ? body : hair;
    const base = part.positions.length / 3,
      alpha = [];
    if (mesh.isSkinnedMesh) mesh.skeleton.update();
    const face = part === head && m.map ? portrait(actor.look, m.map) : 0;
    const sample = !face && pixels(m.map);
    for (let i = 0; i < p.count; i++) {
      mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
      part.positions.push(point.x, point.y, point.z);
      colour.copy(m.color);
      if (color) colour.multiply(texel.fromBufferAttribute(color, i));
      if (sample) {
        alpha[i] = sample(uv.getX(i), uv.getY(i), texel);
        colour.multiply(texel);
      }
      // Match the dye and projected fabric in Actor. The fourth byte records
      // which vertices of an anonymous extra take a colour at the door.
      let mask = mesh.name === 'bulb' ? 3 : 0;
      if (part === body) {
        const skin = bare?.getX(i) ?? 0;
        const { look, rig } = actor;
        dye.set(suited ? (look === cast.dougie ? 0xbe2728 : 0x941a22) : (look.clothes ?? 0xffffff)).lerp(tint.set(look.skin ?? 0xffffff), skin);
        colour.multiply(dye);
        if (extra) mask = skin > 0.5 ? 2 : 1;
        if (pattern) {
          const x = 0.5 - p.getX(i) / 0.512,
            y = 1 + (p.getY(i) - (rig.height > 1.8 ? 1.523 : 1.491)) / 0.512;
          const coverage = pattern(x, y, texel) * (1 - skin) * Math.min(1, Math.max(0, y / 0.048));
          if (!['tweed', 'sari'].includes(look.outfit) || Math.abs(x - 0.5) < 0.36)
            colour.lerp(texel.multiplyScalar(0.69 + 0.42 * Math.sqrt((colour.r + colour.g + colour.b) / 3)), coverage);
        }
      } else if (face) {
        // Reuse the colour bytes as tile-local texture coordinates and tile index.
        colour.setRGB(uv.getX(i), m.map.flipY ? 1 - uv.getY(i) : uv.getY(i), face / 255);
        mask = 4;
      }
      part.colours.push(colour.r, colour.g, colour.b, mask);
    }
    for (let i = 0; i < (g.index?.count ?? p.count); i += 3) {
      const a = g.index ? g.index.getX(i) : i,
        b = g.index ? g.index.getX(i + 1) : i + 1,
        c = g.index ? g.index.getX(i + 2) : i + 2;
      if (sample && alpha[a] + alpha[b] + alpha[c] < 0.4) continue;
      part.indices.push(base + a, base + b, base + c);
    }
  });
  panel?.dispose?.();

  // Reduce parts separately: a ring on the head must not collapse into the scalp.
  const result = batch();
  for (const [part, budget] of [
    [body, panel ? 1150 : 480],
    [head, 425],
    [hair, 142],
    [details, actor?.look.animal || !actor ? 1050 : suited ? 900 : 420],
  ]) {
    if (!part.indices.length) continue;
    const p = new Float32Array(part.positions);
    let indices = Uint32Array.from(part.indices);
    if (indices.length > 3 * budget) {
      // Retain features in the colour field (eyes, hairline, reflective strips).
      // A position-only clustering pass closes the eyes and smears the face.
      const weight = part === head ? 0.32 : part === body && panel ? 0.45 : 0.08;
      [indices] = MeshoptSimplifier.simplifyWithAttributes(
        indices,
        p,
        3,
        new Float32Array(part.colours),
        4,
        [weight, weight, weight],
        null,
        3 * budget,
        1,
        part === head ? ['Prune'] : ['Permissive', 'Prune']
      );
      if (part !== head && indices.length > 6 * budget)
        [indices] = MeshoptSimplifier.simplifySloppy(indices, p, 3, null, 3 * budget, 1);
    }
    const remap = new Map();
    for (const i of indices) {
      if (!remap.has(i)) {
        remap.set(i, result.positions.length / 3);
        result.positions.push(p[3 * i], p[3 * i + 1], p[3 * i + 2]);
        result.colours.push(...part.colours.slice(4 * i, 4 * i + 4));
      }
      result.indices.push(remap.get(i));
    }
  }
  return result;
}

export async function make([id, month, scarf, ears]) {
  await MeshoptSimplifier.ready;
  if (id.startsWith('bag-')) {
    const scene = new Scene(),
      luggage = new Luggage(scene);
    const who = id === 'bag-budgie' ? ['eileen'] : id === 'bag-coat' ? ['laurie', 'prewitt'] : [];
    luggage.arrange(
      who.length ? [] : [id.slice(4)],
      who.map((id) => ({ id })),
      0,
      0
    );
    const mesh = pose(scene);
    luggage.dispose();
    return { key: id, ...mesh };
  }
  const look = people[id],
    props = ears ? ['rabbit-ears'] : [];
  const actor = look.animal ? new AnimalActor(look) : new Actor(await models.acquire(look.body), look);
  if (look.animal) actor.seated(1.7);
  else {
    actor.costume(month, scarf, 720, 1, props);
    actor.seated(id === 'barrie' ? { emotion: 'asleep' } : {}, { gLat: 0, gLong: 0 }, 1.3, 1, 0);
    if (id === 'driver') {
      actor.rig.touch('L', new Vector3(0.16, 0.28, 0.39));
      actor.rig.touch('R', new Vector3(-0.16, 0.28, 0.39));
    }
  }
  const mesh = pose(actor.root, actor, id.startsWith('extra-'), month);
  actor.dispose();
  return { key: seatedLook(id, month, 720, scarf, props), ...mesh };
}
