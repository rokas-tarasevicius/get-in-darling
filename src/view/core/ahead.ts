import { type Group, Mesh, type PerspectiveCamera, Scene, ShaderMaterial, type IUniform, type WebGLRenderer } from 'three';
import { K } from '../city/kit/mats';

/**
 * The depth of the houses close by, drawn before the houses themselves. Their shader is the dearest there is, and nearly half of what it used to draw was painted over again: the wall behind
 * a shop front, the far side of a cornice, the next house behind this one. A chip can only sort that out by itself for shaders that never throw a pixel away, and theirs does.
 * What may have holes is left out: letters, prints, panes that make way for a photograph, what a shop only shows while it is open or shut, and houses that are just fading in.
 */
export class Ahead {
  on = true; readonly mat: ShaderMaterial; private scene = new Scene();
  constructor(slots: IUniform) {
    this.mat = new ShaderMaterial({ name: 'ahead', colorWrite: false, uniforms: { tSlots: slots }, /* a hair further away, so that no chip can find the house itself behind its own depth */ polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
      vertexShader: `attribute vec4 aMat; attribute vec2 aSlot, aSkin; uniform sampler2D tSlots; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); int s=int(aSlot.x+.5);
        if((aMat.x>${K.TEXT - .5}&&aMat.x<${K.PRINT + .5})||(aMat.x>${K.SHOP - .5}&&aMat.x<${K.SHOP + .5}&&(int(aMat.w+.5)&78)!=0)||(aSkin.x>.5&&aSkin.y>.5&&aSkin.y<1.5)||texelFetch(tSlots,ivec2(s&255,s>>8),0).r<.9999) gl_Position=vec4(2.,2.,2.,1.); }`, fragmentShader: 'void main(){}' });
    Object.assign(this.mat.defaultAttributeValues, { aSkin: [0, 0] }); this.scene.matrixWorldAutoUpdate = false; this.scene.overrideMaterial = this.mat;
  }
  /** Something small that is drawn with it, for making its shader ahead of time. */
  sample(like: Mesh): Mesh { return new Mesh(like.geometry, this.mat); }
  /** Into the picture that is being drawn, right after it has been emptied. */
  draw(r: WebGLRenderer, houses: Group, camera: PerspectiveCamera): void { if (!this.on || !houses.visible) return; this.scene.children[0] = houses; r.render(this.scene, camera); }
  dispose(): void { this.mat.dispose(); }
}
