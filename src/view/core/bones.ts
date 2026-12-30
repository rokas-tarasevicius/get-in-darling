import { Skeleton, SkinnedMesh, type Object3D, type WebGLRenderer } from 'three';

/**
 * The bones of one body, sent to the graphics chip once for each picture and before it is begun. Left to itself three.js works them out again for every piece of a body
 * (head, hair and clothes) and every pass, and sends them the moment that piece is drawn: then the chip has to put the half-finished picture away and fetch it again,
 * with a dozen people more than a hundred times. On a machine with nothing else to do that costs next to nothing; on a busy one each of them could hold the picture up.
 */
export class Bones extends Skeleton {
  private static readonly all = new Set<Bones>();
  /** Gives all pieces of a model that hang on the same bones one skeleton between them. */
  static share(model: Object3D): void {
    const own: Bones[] = [];
    model.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return; const s = o.skeleton;
      let b = own.find((x) => x.bones.length === s.bones.length && x.bones.every((bone, i) => bone === s.bones[i]) && x.boneInverses.every((m, i) => m.equals(s.boneInverses[i]!)));
      if (!b) { own.push((b = new Bones(s.bones, s.boneInverses))); b.body = model; Bones.all.add(b); } o.skeleton = b;
    });
  }
  /** Works out and sends the bones of everybody who can be seen in a scene. Their places in the world have to be up to date. */
  static send(r: Pick<WebGLRenderer, 'initTexture'>, scene: Object3D): void {
    for (const b of Bones.all) { let p: Object3D | null = b.body; while (p && p !== scene && p.visible) p = p.parent; if (p !== scene) continue; b.work(); r.initTexture(b.boneTexture!); }
  }
  private body: Object3D | null = null;
  /** three.js asks for this before every pass. */ override update(): void { /* It is done already. */ }
  private work(): void { super.update(); if (!this.boneTexture) this.computeBoneTexture(); }
  override dispose(): void { Bones.all.delete(this); super.dispose(); }
}
