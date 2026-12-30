import { Bone, BufferGeometry, Group, Matrix4, MeshBasicMaterial, Scene, Skeleton, SkinnedMesh, type Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { Bones } from './bones';

/** Somebody with a head and a body on the same two bones, as `SkeletonUtils.clone` leaves them: each piece with a skeleton of its own. */
function somebody(): { model: Group; pieces: SkinnedMesh[]; hip: Bone } {
  const model = new Group(), hip = new Bone(), neck = new Bone(); hip.add(neck); model.add(hip); neck.position.y = 1; model.updateMatrixWorld(true);
  const pieces = [0, 1].map(() => { const m = new SkinnedMesh(new BufferGeometry(), new MeshBasicMaterial()); model.add(m); m.bind(new Skeleton([hip, neck]), new Matrix4()); return m; }); return { model, pieces, hip };
}
const chip = (): { sent: Texture[]; initTexture(t: Texture): void } => { const sent: Texture[] = []; return { sent, initTexture: (t) => void sent.push(t) }; };

describe('bones', () => {
  it('are shared by the pieces of a body and go to the chip once', () => {
    const { model, pieces, hip } = somebody(), scene = new Scene(), r = chip(); Bones.share(model); scene.add(model); expect(pieces[0]!.skeleton).toBe(pieces[1]!.skeleton);
    hip.position.x = 3; scene.updateMatrixWorld(); Bones.send(r, scene); expect(r.sent).toEqual([pieces[0]!.skeleton.boneTexture]); expect(pieces[0]!.skeleton.boneMatrices![12]).toBe(3);
    const version = r.sent[0]!.version; hip.position.x = 9; scene.updateMatrixWorld(); pieces[0]!.skeleton.update(); expect(r.sent[0]!.version, 'three.js asks before every pass').toBe(version); expect(pieces[0]!.skeleton.boneMatrices![12]).toBe(3);
    pieces[0]!.skeleton.dispose(); Bones.send(r, scene); expect(r.sent.length, 'nobody is sent who has gone').toBe(1);
  });
  it('of somebody out of sight, or in another scene, stay where they are', () => {
    const { model, pieces } = somebody(), scene = new Scene(), wings = new Group(), r = chip(); Bones.share(model); wings.add(model); scene.add(wings); wings.visible = false; Bones.send(r, scene); Bones.send(r, new Scene()); expect(r.sent).toEqual([]);
    wings.visible = true; Bones.send(r, scene); expect(r.sent.length).toBe(1); pieces[0]!.skeleton.dispose();
  });
  it('that are not the same stay apart', () => { const { model, pieces } = somebody(); pieces[1]!.skeleton.boneInverses[0]!.makeTranslation(0, 5, 0); Bones.share(model); expect(pieces[0]!.skeleton).not.toBe(pieces[1]!.skeleton); pieces.forEach((p) => p.skeleton.dispose()); });
});
