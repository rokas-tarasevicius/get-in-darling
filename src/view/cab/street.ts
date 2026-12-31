import {
  AlwaysDepth, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, Object3D, PerspectiveCamera, PlaneGeometry,
  ShaderMaterial, Vector3, Vector4, WebGLCubeRenderTarget, WebGLRenderTarget,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { P3 } from '../../contracts';
import type { CityView, Quality } from '../contracts';

/** Pictures between two looks at the street, pixels across one side of it, and metres one can see. */
const effort: Record<Quality, readonly [every: number, size: number, far: number]> = { low: [0, 0, 0], medium: [5, 128, 70], high: [3, 256, 90], ultra: [2, 256, 130] };
/** Which way each side of a cube looks and what is up there, in the order the graphics chip wants. */
const sides = [[1,0,0, 0,1,0], [-1,0,0, 0,1,0], [0,1,0, 0,0,-1], [0,-1,0, 0,0,1], [0,0,1, 0,1,0], [0,0,-1, 0,1,0]];
/** Pixels drawn beyond the edge of each side. They hold the grey card. */
const rim = 6;

/** Declares `cabMirror`. Needs the city's own `above` and `cityMirror`. */
export const mirrorShader = /* glsl */ `
  uniform samplerCube cabOld, cabNew; uniform vec4 cabOldAt, cabNewAt; uniform vec2 cabAhead;
  /** Where a ray from the cab ends: on the road, or on a wall half a street away. Followed there, a reflection stays put while the cab drives through it. */
  vec3 cabLands(vec3 P, vec3 R, vec3 eye) {
    vec2 side = vec2(-cabAhead.y, cabAhead.x), q = P.xz - eye.xz;
    vec2 at = vec2(dot(q, side), dot(q, cabAhead)), go = vec2(dot(R.xz, side), dot(R.xz, cabAhead));
    go = mix(vec2(-1.), vec2(1.), step(0., go)) * max(abs(go), 1e-3);
    vec2 far = (sign(go) * vec2(7.5, 40.) - at) / go;
    float t = min(max(min(far.x, far.y), .5), R.y < -.001 ? above(P) / -R.y : 1e3);
    vec3 H = P + R * t;
    return mix(H - eye, R * t, smoothstep(9., 20., H.y - eye.y));
  }
  vec3 cabMirror(vec3 P, vec3 R, vec4 vis, float rough) {
    vec3 a = cabLands(P, R, cabOldAt.xyz), b = cabLands(P, R, cabNewAt.xyz); float soft = rough * 5.;
    vec3 was = texture(cabOld, a, soft).rgb, now = texture(cabNew, b, soft).rgb;
    return cabOldAt.w > 0. ? mix(was, now, cabNewAt.w) : cityMirror(P, R, vis, rough);
  }`;

/** Puts a picture on one side of a cube. */
export const copier = () => new ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms: { shot: { value: null }, size: { value: 1 } },
  vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4( position.xy, 0., 1. ); }',
  // The sides of a cube are stored upside down.
  fragmentShader: `varying vec2 at; uniform sampler2D shot; uniform float size;
    void main() {
      vec3 white = max( texelFetch( shot, ivec2( 1 ), 0 ).rgb, 1e-4 );
      gl_FragColor = vec4( min( texture2D( shot, ( ( 1. - at ) * size + ${rim}. ) / ( size + ${2 * rim}. ) ).rgb / white, 60. ), 1. );
    }`,
  });

/** Before there is anything to mirror. */
export const unseen = () => ({ cabOld: { value: null as WebGLCubeRenderTarget['texture'] | null }, cabNew: { value: null as WebGLCubeRenderTarget['texture'] | null },
    /** Where each cube was seen from. w: 1 once there is one, and how far the new one has taken over. */ cabOldAt: { value: new Vector4() }, cabNewAt: { value: new Vector4() }, cabAhead: { value: { x: 0, y: -1 } } });

/** What the cab's lacquer, glass and chrome mirror: the real street, looked at from the middle of the cab, one side of a
 * cube at a time. Two finished cubes are blended while a third is drawn, so nothing jumps. Without `city.glimpse` it stays off. */
export class Street {
  readonly uniforms = unseen();
  private cubes: { cube: WebGLCubeRenderTarget; at: Vector3 }[] = [];
  private shot?: WebGLRenderTarget;
  private eye = new PerspectiveCamera(90, 1, .3, 100);
  private look = new Vector3();
  private side = 0;
  private wait = 0;
  private size = 0;
  /** The city exposes a glimpse like its own picture. A white card in the corner of each one tells by how much, so that it can be taken off again. */
  private card = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ toneMapped: false, fog: false, depthFunc: AlwaysDepth }));
  private copy = new FullScreenQuad(copier());

  constructor(private city: CityView) {
    this.card.visible = false; this.card.frustumCulled = false; this.card.renderOrder = 1e4;
    city.add(this.card);
  }

  /** Call once a picture. `cab` hides while the street is looked at, and moves on by `drift` metres before the picture is of use. */
  update(cab: Object3D, heading: number, drift: P3) {
    const { city } = this, [every, size, far] = city.glimpse ? effort[city.quality] : effort.low, u = this.uniforms;
    u.cabAhead.value.x = Math.sin(heading); u.cabAhead.value.y = -Math.cos(heading);
    if (!every) { u.cabOldAt.value.w = 0; return; }
    if (size !== this.size) this.resize(size);
    if (!cab.visible) return;
    const [old, now, next] = this.cubes, p = cab.position, lost = u.cabOldAt.value.w && now.at.distanceToSquared(p) > 900;
    if (!u.cabOldAt.value.w || lost) {
      // Nothing yet, or the cab was put somewhere else: all at once, before anybody looks.
      for (this.side = 0; this.side < 6;) this.draw(now, cab, far, p, { x: 0, y: 0, z: 0 });
      this.side = 0; this.wait = 0;
      u.cabOld.value = u.cabNew.value = now.cube.texture;
      u.cabOldAt.value.set(now.at.x, now.at.y, now.at.z, 1); u.cabNewAt.value.copy(u.cabOldAt.value);
      return;
    }
    if (++this.wait >= every) { this.wait = 0; this.draw(next, cab, far, p, drift); }
    u.cabNewAt.value.w = Math.min(1, (this.side * every + this.wait) / (6 * every));
    if (this.side < 6) return;
    this.side = 0; this.cubes = [now, next, old];
    u.cabOld.value = now.cube.texture; u.cabNew.value = next.cube.texture;
    u.cabOldAt.value.set(now.at.x, now.at.y, now.at.z, 1); u.cabNewAt.value.set(next.at.x, next.at.y, next.at.z, 0);
  }

  private draw(to: { cube: WebGLCubeRenderTarget; at: Vector3 }, cab: Object3D, far: number, p: P3, drift: P3) {
    const { city, eye, card, side, shot, size } = this, [x, y, z, ux, uy, uz] = sides[side], r = city.renderer;
    if (!side) to.at.set(p.x + drift.x, p.y + 1 + drift.y, p.z + drift.z);
    eye.far = far; eye.updateProjectionMatrix();
    eye.position.copy(to.at); eye.up.set(ux, uy, uz); eye.lookAt(this.look.set(x, y, z).add(to.at)); eye.updateMatrixWorld();
    const half = .4 * (size / 2 + rim) / (size / 2), wide = 2 * half * rim * .7 / (size + 2 * rim);
    card.position.set(-half + wide / 2, -half + wide / 2, -.4).applyMatrix4(eye.matrixWorld);
    card.quaternion.copy(eye.quaternion); card.scale.setScalar(wide); card.updateMatrixWorld();
    const seen = cab.visible; cab.visible = false; card.visible = true;
    city.glimpse!(eye, shot!);
    cab.visible = seen; card.visible = false;
    const target = r.getRenderTarget(), m = this.copy.material as ShaderMaterial;
    m.uniforms.shot.value = shot!.texture; m.uniforms.size.value = size;
    // Softer copies are made with the last side.
    to.cube.texture.generateMipmaps = side === 5;
    r.setRenderTarget(to.cube, side); this.copy.render(r); r.setRenderTarget(target);
    this.side++;
  }

  private resize(size: number) {
    this.clear(); this.size = size;
    this.shot = new WebGLRenderTarget(size + 2 * rim, size + 2 * rim, { type: HalfFloatType });
    this.eye.fov = 2 * Math.atan((size / 2 + rim) / (size / 2)) * 180 / Math.PI;
    this.cubes = [0, 1, 2].map(() => {
      const cube = new WebGLCubeRenderTarget(size, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, depthBuffer: false });
      this.city.renderer.initRenderTarget(cube);
      return { cube, at: new Vector3() };
    });
    this.side = 0; this.uniforms.cabOldAt.value.w = 0;
  }
  private clear() { this.shot?.dispose(); for (const c of this.cubes) c.cube.dispose(); this.cubes = []; }
  dispose() {
    this.clear(); this.city.remove(this.card); this.card.geometry.dispose(); this.card.material.dispose();
    (this.copy.material as ShaderMaterial).dispose(); this.copy.dispose();
  }
}
