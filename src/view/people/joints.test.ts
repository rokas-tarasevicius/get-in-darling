import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { Bone, Group, Matrix4, Skeleton, type Object3D } from 'three';
import type { PedAnim } from '../../contracts/sim';
import { Joints } from './joints';
import { Rig } from './rig';

/** The bones of a body as they are published, without its pictures. */
function body(id: string): { group: Group; skeleton: Skeleton } {
  const glb = readFileSync(`public/models/people/${id}.glb`), doc = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
  const all: Object3D[] = doc.nodes.map((n: { name: string; translation?: number[]; rotation?: number[]; scale?: number[] }) => {
    const b = new Bone(); b.name = n.name;
    if (n.translation) b.position.fromArray(n.translation); if (n.rotation) b.quaternion.fromArray(n.rotation); if (n.scale) b.scale.fromArray(n.scale); return b;
  });
  for (const [i, n] of doc.nodes.entries()) for (const c of n.children ?? []) all[i].add(all[c]);
  const group = new Group(); group.add(...all.filter((o) => !o.parent)); group.updateMatrixWorld(true);
  return { group, skeleton: new Skeleton(doc.skins[0].joints.map((i: number) => all[i]) as Bone[]) };
}
const anims: PedAnim[] = ['idle', 'walk', 'run', 'hail', 'phone', 'talk', 'drunk', 'sit', 'smoke', 'dance', 'wait', 'enter', 'exit', 'fall', 'umbrella'];

for (const id of ['m3', 'bf1']) test(`the bones of ${id} come out as three.js has them, to the last bit`, () => {
  const { group, skeleton } = body(id), rig = new Rig(group), joints = new Joints(skeleton), out = new Float32Array(skeleton.bones.length * 16 + 16), { Head, Pelvis, RHand } = rig.joint, at = new Matrix4();
  for (let n = 0; n < 240; n++) {
    rig.pose(anims[(n * 7) % anims.length], n * 0.37, n * 0.91, (n % 11) / 10, undefined, n % 5 === 0); Head.scale.set(1.09 / Math.sqrt(0.9 + (n % 4) * 0.1), 0.96, 1).multiplyScalar(n % 3 ? 1 : 1.17);
    joints.write(out, 16); Pelvis.updateMatrixWorld(true); skeleton.update();
    const wrong = skeleton.boneMatrices!.findIndex((v, i) => v !== out[i + 16]); expect(wrong, `${anims[(n * 7) % anims.length]} ${n}`).toBe(-1);
    expect(joints.place(RHand, at).elements.slice(12, 15)).toEqual(RHand.matrixWorld.elements.slice(12, 15));
  }
});
