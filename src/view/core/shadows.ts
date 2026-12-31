import { Color, DepthTexture, DoubleSide, InstancedMesh, LessEqualCompare, LinearFilter, Matrix4, type Mesh, MeshBasicMaterial, OrthographicCamera, RedFormat, UnsignedIntType, Vector3, WebGLRenderTarget, type Object3D, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three';
import type { View } from '../city/tiles';
import type { Forge } from './forge';
import { U } from './shared';

/** Layers of what throws a shadow into the closest map and into the next one. Whatever is ours is in all of them. */
export const SUN0 = 10, SUN1 = 11, SUN2 = 12;

/**
 * Three sun cascades side by side in one depth map. The first, round the cab, is drawn every frame. The second takes turns with the third, which holds
 * only buildings and trees and is drawn again when the camera has moved or turned, the sun has moved, or a tile has come or gone.
 */
export class SunShadows {
  private rt: WebGLRenderTarget; /** Stands in for the map while the map itself is drawn: trees bring their own material, and one that could read what it draws on is refused. */ private blank: WebGLRenderTarget; private cams = [0, 1, 2].map(() => new OrthographicCamera()); /** Draws every caster that does not bring a material of its own. */ readonly mat = new MeshBasicMaterial({ side: DoubleSide, colorWrite: false }); private frame = 0;
  private bias = new Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); private c = new Vector3(); private f = new Vector3(); private inv = new Matrix4(); private fresh = [false, false, false]; private farEye = new Vector3(); private farLook = new Vector3(); private farSun = new Vector3(); /** How often the widest map has been drawn. */ turns = 0;
  private readonly reach: [number, number, number] = [22, 80, 340]; private still = false;
  /** `size` is the pixels across one cascade. `still`: only the widest one, with nothing in it that moves. */
  constructor(private size = 2048, still = false) {
    this.calm(still);
    const map = (w: number, h: number): WebGLRenderTarget => { const d = new DepthTexture(w, h, UnsignedIntType); d.compareFunction = LessEqualCompare; d.minFilter = d.magFilter = LinearFilter; return new WebGLRenderTarget(w, h, { depthTexture: d, format: RedFormat }); }; // nobody reads the colour, so it is one byte
    this.rt = map(size * 3, size); this.blank = map(1, 1); U.tShadow.value = this.rt.depthTexture; this.cams.forEach((c, k) => c.layers.set([SUN0, SUN1, SUN2][k]));
  }
  /** The ways casters are drawn, for making their shaders ahead of time. */
  samples(all: readonly Mesh[], f: Forge): void { for (const m of all) if (!(Array.isArray(m.material) ? m.material[0] : m.material).name.startsWith('city-tree')) m.material = this.mat; /* leaves bring their own, even into this map */ for (const m of all) f.look(m, this.blank); const dyed = new InstancedMesh(all[0]!.geometry, this.mat, 1); dyed.setColorAt(0, new Color(1, 1, 1)); f.look(dyed, this.blank); /* the crowd */ }
  private calm(still: boolean): void { this.still = still; this.reach[2] = still ? 190 : 340; if (still) for (const k of [0, 1]) U.uShMat.value[k].set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); /* no point lies in these, so everybody looks at the third */ }
  resize(size: number, still = false): void { if (still !== this.still) { this.calm(still); this.invalidate(); } if (size === this.size) return; this.size = size; this.rt.setSize(size * 3, size); this.invalidate(); }
  /** The map must exist even at night: a shadow sampler without one stops every draw. */ init(r: WebGLRenderer): void { for (const t of [this.rt, this.blank]) { r.initRenderTarget(t); r.setRenderTarget(t); r.clear(true, true, false); } r.setRenderTarget(null); }
  invalidate(): void { this.fresh.fill(false); }
  /** Is there enough sun for a shadow to show? Under a closed sky the light comes from everywhere. */
  shines(): boolean { const s = U.uSun.value, a = U.uAmbUp.value, y = U.uSunDir.value.y; return y > .015 && s.g > .004 && s.g * Math.max(y, .25) > .05 * a.g; }
  /** `city.show` picks the meshes for a cascade; `hide` never throws a shadow. */
  render(r: WebGLRenderer, scene: Scene, main: PerspectiveCamera, city: { readonly group: Object3D; show(v: View): void }, hide: readonly Object3D[]): void {
    if (!this.shines()) { U.uShOn.value = 0; return; } const sun = U.uSunDir.value; U.uShOn.value = 1; this.frame++; const S = this.size;
    const eye = this.c.setFromMatrixPosition(main.matrixWorld).clone(), look = this.f.set(0, 0, -1).transformDirection(main.matrixWorld).clone(); look.y = 0; look.normalize();
    const kids = scene.children, was = kids.map((o) => o.visible), bg = scene.overrideMaterial, ac = r.autoClear; scene.overrideMaterial = this.mat; r.autoClear = false; U.uPass.value = 2; U.tShadow.value = this.blank.depthTexture;
    const stale = !this.fresh[2] || this.farEye.distanceToSquared(eye) > 100 || this.farLook.dot(look) < .985 || this.farSun.dot(sun) < .99998, todo = this.still ? [] : [0]; if (this.still) { if (stale && this.fresh[2]) todo.push(2); } else if (!this.fresh[1]) todo.push(1); else if (stale && this.fresh[2] && this.frame & 1) todo.push(2); else if (!(this.frame & 1)) todo.push(1); if (!this.fresh[2]) todo.push(2);
    r.setRenderTarget(this.rt); r.setScissorTest(true);
    for (const k of todo) {
      city.show(k === 0 ? 'sun0' : k === 1 ? 'sun1' : 'sun2'); kids.forEach((o, i) => { o.visible = was[i] && !hide.includes(o) && (k < 2 || o === city.group); });
      const R = this.reach[k], cam = this.cams[k], at = eye.clone().addScaledVector(look, R * (k ? .75 : .8)); at.y = eye.y; const tx = (2 * R) / S;
      cam.up.set(0, 1, 0); if (Math.abs(sun.y) > .995) cam.up.set(0, 0, 1);
      cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 1; cam.far = 700; cam.position.copy(at).addScaledVector(sun, 380); cam.lookAt(at); cam.updateMatrixWorld();
      // snap to whole texels, so shadow edges do not crawl as we drive
      const p = at.applyMatrix4(this.inv.copy(cam.matrixWorld).invert()); cam.translateX(Math.round(p.x / tx) * tx - p.x); const w = new Vector3().setFromMatrixPosition(cam.matrixWorld), ax = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0), ay = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1), sx = w.dot(ax), sy = w.dot(ay); cam.position.addScaledVector(ax, Math.round(sx / tx) * tx - sx).addScaledVector(ay, Math.round(sy / tx) * tx - sy);
      cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uShMat.value[k].copy(this.bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); U.uShTexel.value.setComponent(k, tx);
      this.rt.viewport.set(k * S, 0, S, S); this.rt.scissor.set(k * S, 0, S, S); this.rt.scissorTest = true; r.setRenderTarget(this.rt); r.clear(true, true, false); r.render(scene, cam); this.fresh[k] = true; if (k === 2) { this.turns++; this.farEye.copy(eye); this.farLook.copy(look); this.farSun.copy(sun); }
    }
    r.setScissorTest(false); r.autoClear = ac; scene.overrideMaterial = bg; U.uPass.value = 0; U.tShadow.value = this.rt.depthTexture; kids.forEach((o, i) => { o.visible = was[i]; });
  }
  dispose(): void { this.rt.dispose(); this.blank.dispose(); this.mat.dispose(); }
}
