import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoColorSpace, PerspectiveCamera, Plane, RGBAFormat, Vector3, Vector4, WebGLRenderTarget, type Scene, type Texture, type WebGLRenderer } from 'three';
import { Pass } from './gpu';
import { U } from './shared';

/**
 * One upright smear of the mirrored street. The road shader reads the sharp picture and three smears, each with a longer tail and almost no sideways spread.
 * `uReach` is the length of the tail as a share of the picture, `uLod` how coarse a copy it reads: a coarser one is cheaper and
 * leaves no steps, but it is coarser sideways too, and streaks in the road then come out wide and pale.
 */
const SMEAR = /* glsl */ `uniform sampler2D tS; uniform float uReach, uLod; uniform int uTaps; void main(){
  vec3 s=vec3(0.); float w=0.; for(int i=-uTaps;i<=uTaps;i++){ float t=float(i)/float(uTaps), k=1./(1.+t*t*7.)-.12; s+=min(textureLod(tS,vUv+vec2(0.,t*uReach),uLod).rgb,vec3(60.))*k; w+=k; } o=vec4(s/w,1.); }`;
/** Tail, copy and taps of each smear, and its size: a share of the mirror's width and height. */
const TAILS = [{ reach: .053, lod: 0, taps: 12, w: 1, h: 1 / 2 }, { reach: .19, lod: 1, taps: 22, w: 1 / 1.4, h: 1 / 4 }, { reach: .47, lod: 2, taps: 27, w: 1 / 2, h: 1 / 8 }] as const;

/** Layer of everything the mirror shows. */
export const MIRROR = 9;
/**
 * The street seen upside down in the wet road: the scene drawn again from below a plane fitted to the road near the camera, then smeared.
 * Cheap materials (`uPass` 1), no ground, middle level of detail only. The street is drawn in one picture and smeared in the next, so that no picture has to
 * pay for both; until then the road goes on reading the one before (`turn`).
 */
export class Mirror {
  readonly cam = new PerspectiveCamera(); /** The street the road reads, and the one that is being made. */ private src: WebGLRenderTarget; private next: WebGLRenderTarget; private made = new Matrix4(); private pending = false; /** There is nothing in it: it is new, or has changed its size. The next picture has to draw and smear at once, or the road would be black for a moment. */ empty = true; /** All three smears side by side, so that they are one pass for the GPU. */ private sheet: WebGLRenderTarget; private at: [number, number, number, number][] = []; private smear: Pass;
  private n = new Vector3(0, 1, 0); private v = new Vector3(); private t = new Vector3(); private up = new Vector3(); private cut = new Plane(); private a = new Vector4(); private b = new Vector4();
  constructor() {
    this.cam.layers.set(MIRROR); const street = (): WebGLRenderTarget => new WebGLRenderTarget(8, 8, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: true }); this.src = street(); this.next = street(); this.sheet = new WebGLRenderTarget(8, 8, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false }); this.src.texture.colorSpace = this.next.texture.colorSpace = this.sheet.texture.colorSpace = NoColorSpace;
    this.smear = new Pass(SMEAR, { tS: { value: this.src.texture }, uReach: { value: 0 }, uLod: { value: 0 }, uTaps: { value: 1 } }); U.tRefl.value = this.src.texture; U.tSmear.value = this.sheet.texture;
  }
  resize(w: number, h: number, scale: number): void {
    const x = Math.max(16, Math.round(w * scale)), y = Math.max(16, Math.round(h * scale)); if (x !== this.src.width || y !== this.src.height) { this.pending = false; this.empty = true; } this.src.setSize(x, y); this.next.setSize(x, y); const [a, b, c] = TAILS.map((t) => [Math.max(8, Math.round(x * t.w)), Math.max(8, Math.round(y * t.h))]); this.at = [[0, 0, a[0], a[1]], [0, a[1], b[0], b[1]], [b[0], a[1], c[0], c[1]]];
    const W = Math.max(a[0], b[0] + c[0]), H = a[1] + Math.max(b[1], c[1]); this.sheet.setSize(W, H); this.at.forEach(([X, Y, p, q], i) => U.uSmear.value[i].set((X + .5) / W, (Y + .5) / H, (p - 1) / W, (q - 1) / H)); // half a pixel in from the edge, so that neighbours do not bleed
  }
  /** Draws the street from below. `plane` is n.x, n.y, n.z, d with n.p + d = 0 on the road. The road sees it after the next `turn`. */
  render(r: WebGLRenderer, scene: Scene, main: PerspectiveCamera, hide: { visible: boolean }[]): void {
    const p = U.uPlane.value, n = this.n.set(p.x, p.y, p.z), c = this.cam; main.updateMatrixWorld();
    const eye = this.v.setFromMatrixPosition(main.matrixWorld), d = n.dot(eye) + p.w; this.pending = false; if (d < .05) { U.uReflOn.value = 0; return; } const on = U.uReflOn.value;
    const look = this.t.set(0, 0, -1).transformDirection(main.matrixWorld), up = this.up.set(0, 1, 0).transformDirection(main.matrixWorld);
    c.position.copy(eye).addScaledVector(n, -2 * d); look.addScaledVector(n, -2 * look.dot(n)); up.addScaledVector(n, -2 * up.dot(n)).negate();
    c.up.copy(up).negate(); c.up.set(0, 1, 0); c.lookAt(look.add(c.position)); c.fov = main.fov + 5; /* it has to do for the next picture too, when we may have turned */ c.aspect = main.aspect; c.near = Math.max(.1, main.near); c.far = 900; c.updateProjectionMatrix(); c.updateMatrixWorld();
    this.made.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    // The road itself becomes the near plane (Lengyel's oblique frustum), so nothing under it is drawn and no shader has to throw pixels away for it.
    this.cut.normal.copy(n); this.cut.constant = p.w - .01; this.cut.applyMatrix4(c.matrixWorldInverse); const e = c.projectionMatrix.elements, a = this.a.set(this.cut.normal.x, this.cut.normal.y, this.cut.normal.z, this.cut.constant), b = this.b.set((Math.sign(a.x) + e[8]) / e[0], (Math.sign(a.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); a.multiplyScalar(2 / a.dot(b)); e[2] = a.x; e[6] = a.y; e[10] = a.z + 1; e[14] = a.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const was = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; });
    const cam = U.uCam.value.clone(), res = U.uRes.value.clone(); U.uPass.value = 1; U.uCam.value.copy(c.position); U.uRes.value.set(this.next.width, this.next.height); U.uReflOn.value = 0;
    r.setRenderTarget(this.next); r.clear(true, true, false); r.render(scene, c);
    U.uPass.value = 0; U.uCam.value.copy(cam); U.uRes.value.copy(res); hide.forEach((o, i) => { o.visible = was[i]; });
    U.uReflOn.value = on; this.pending = true;
  }
  /** Smears the street that was drawn last, and from here on the road reads that one. */
  turn(r: WebGLRenderer): void {
    if (!this.pending) return; this.pending = this.empty = false; const u = this.smear.u, now = this.next; this.next = this.src; this.src = now; u.tS.value = now.texture; U.uReflM.value.copy(this.made); U.uReflOn.value = 1;
    TAILS.forEach((t, i) => { const [X, Y, p, q] = this.at[i]; u.uReach.value = t.reach; u.uLod.value = t.lod; u.uTaps.value = t.taps; this.sheet.viewport.set(X, Y, p, q); this.smear.draw(r, this.sheet); });
  }
  /** The road reads this mirror, or, where there is none, the last picture of the street. */ lend(last: Texture | null): void { U.tRefl.value = last ?? this.src.texture; U.uEcho.value = last ? 1 : 0; }
  dispose(): void { this.src.dispose(); this.next.dispose(); this.sheet.dispose(); this.smear.dispose(); }
}
