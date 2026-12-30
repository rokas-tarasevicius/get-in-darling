import {
  BoxGeometry, BufferAttribute, type BufferGeometry, Color, Group, LatheGeometry, Mesh,
  MeshStandardMaterial, type Object3D, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { readCabKit, type CabState } from '../../contracts';

type Finish = [colour: number, roughness: number, metalness: number];
const brass: Finish = [0xe1a14d,.22,.89], dark: Finish = [0x322827,.47,.54];
const red: Finish = [0xda2017,.21,.18], alloy: Finish = [0x767676,.26,.89];

/** Small removable pieces use the same two colour channels as the coachwork. */
function trim(g: BufferGeometry, [hex, rough, metal]: Finish, outside = true) {
  const tint = new Color(hex), count = g.attributes.position.count;
  const a = new BufferAttribute(new Float32Array(count*4),4), b = new BufferAttribute(new Float32Array(count*4),4);
  for (let i=0;i<count;i++) {
    const open = .77 + .21 * g.attributes.normal.getY(i);
    a.setXYZW(i,tint.r*open,tint.g*open,tint.b*open,+outside);
    b.setXYZW(i,open,rough,metal,0);
  }
  return g.setAttribute('color',a).setAttribute('color_1',b);
}

const plunger: [number,number,number] = [.293,1.087,-.84];

function lathe(profile: number[][], n: number) {
  return new LatheGeometry(profile.map(([z,r])=>new Vector2(r,z)),n);
}

/** The door mirrors were cast with arms that end 3 cm short of the door: the open end of each goes 5 cm further in, behind the skin. (The arm starts at x = .880 in `mirror()` of tools/assets/vehicles/sculpt/details.py; once that says .830 this finds nothing to do.) */
export function seatMirrors(model: Object3D): number {
  let moved = 0;
  for (const side of ['DoorFL','DoorFR']) model.getObjectByName(side)?.traverse(o => {
    const p = o instanceof Mesh && o.material.name === 'Parts' ? o.geometry.attributes.position : null;
    if (!p) return;
    model.updateWorldMatrix(true,true);
    const v = new Vector3(), home = o.matrixWorld, back = home.clone().invert(), base = model.matrixWorld.clone().invert(), out = model.matrixWorld;
    for (let i=0;i<p.count;i++) {
      v.fromBufferAttribute(p,i).applyMatrix4(home).applyMatrix4(base);
      if (Math.abs(v.y-1.14) > .035 || Math.abs(v.z+.975) > .054 || Math.abs(Math.abs(v.x) - .88 + .35*(v.y-1.14)) > .002) continue;
      v.x -= Math.sign(v.x)*.05; v.applyMatrix4(out).applyMatrix4(back); p.setXYZ(i,v.x,v.y,v.z); moved++;
    }
    p.needsUpdate = true;
  });
  return moved;
}

export function fit(model: Group) {
  seatMirrors(model);
  const part = (name: string, at: [number,number,number], pieces: BufferGeometry[]) => {
    const g = mergeGeometries(pieces);
    pieces.forEach(p=>p.dispose());
    const m = new MeshStandardMaterial(); m.name = 'Parts';
    const mesh = new Mesh(g,m);
    mesh.position.set(...at); mesh.name = name; mesh.visible = false;
    model.add(mesh);
  };
  // Ship's horn, rolled lip, dark throat, bell support and two rubber feet.
  const trumpet = lathe([[-.41,0],[-.41,.043],[-.40,.052],[-.30,.052],[-.28,.035],[-.23,.027],
    [.03,.034],[.13,.049],[.19,.071],[.24,.108],[.255,.132],[.267,.138],[.274,.129],
    [.253,.113],[.207,.070],[.148,.047],[.043,.025],[-.125,.018]], 24).rotateX(-Math.PI/2);
  const stand = (z:number) => trim(new BoxGeometry(.034,.14,.043).translate(0,-.10,z),brass);
  const foot = (z:number) => trim(new BoxGeometry(.122,.035,.085).translate(0,-.166,z),dark);
  part('Horn',[-.38,2.006,.45],[
    trim(trumpet,brass), trim(lathe([[-.125,.018],[-.124,0]],16).rotateX(-Math.PI/2),dark),
    stand(-.025),foot(-.025),stand(.34),foot(.34),
  ]);
  // The red plunger moves independently inside its ferrule.
  part('ButtonBase',plunger,[
    trim(lathe([[-.016,.046],[.014,.046],[.020,.039],[.02,.032],[0,.032]],20),alloy,false),
    trim(lathe([[.006,.048],[.015,.048],[.015,.046]],20),dark,false),
  ]);
  part('Button',plunger,[
    trim(lathe([[.006,.032],[.027,.032],[.034,.029],[.038,.023],[.040,0]],20),red,false),
  ]);
}

export interface Wear { dent?: boolean; roof?: boolean; stickers?: boolean }

/** The view only displays what the arch and the driving simulation have switched on. */
export function equipment(nodes: Map<string, Object3D>, s: CabState, time: number) {
  const kit = readCabKit(s);
  const horn = nodes.get('Horn'), button = nodes.get('Button');
  if (horn) {
    horn.visible = !!kit?.fittings?.brassHorn;
    horn.rotation.x = kit?.brassHorn ? .012 * Math.sin(time*130) : 0;
  }
  if (button) {
    nodes.get('ButtonBase')!.visible = button.visible = !!kit?.fittings?.jump;
    button.position.y = plunger[1] - (kit?.redButton || kit?.jumping ? .013 : 0);
  }
}
