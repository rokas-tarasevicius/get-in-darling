/** The rear-view mirror: who is in the back, the real street behind them, and the glass at the top of the screen it is shown in. */
import { HalfFloatType, PerspectiveCamera, ShaderMaterial, Vector2, WebGLRenderTarget, type Texture } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { forwardX, forwardZ, type CabState } from '../contracts';
import { CabinView, type Direction } from '../view/cabin';
import type { CityView, FrameInput } from '../view/contracts';

export interface Glass { x: number; y: number; width: number; height: number }
/** The rear window as `CabinView` builds it: a picture 7.2 by 1.9 metres, seen from the mirror 3.79 metres in front of it. */
const WINDOW = { width: 7.2, height: 1.9, away: 3.79, eye: 1.5, mirror: 0.31 };

export class BackSeat {
  private readonly cabin: CabinView; private readonly eye = new PerspectiveCamera((2 * Math.atan(WINDOW.height / 2 / WINDOW.away) * 180) / Math.PI, WINDOW.width / WINDOW.height, 0.4, 240);
  private readonly behind: WebGLRenderTarget | null; private readonly quad: FullScreenQuad; private readonly paint: ShaderMaterial; private readonly size = new Vector2();
  private turn = 0; private fresh = false; /** Everybody in the back, as last asked for. */ private people = ''; /** Somebody is in and can be seen. */ occupied = false;

  /** `every` is how many pictures one look out of the back window lasts for. 0 leaves the window to the cabin's own made-up street. */
  constructor(private readonly city: CityView, private every: number) {
    this.cabin = new CabinView(city, every ? 960 : 512, every ? 300 : 160); this.cabin.texture.type = HalfFloatType; // eight bits are not enough for the dark end of a cab at night
    this.behind = every ? new WebGLRenderTarget(560, Math.round((560 * WINDOW.height) / WINDOW.width), { type: HalfFloatType }) : null;
    for (const layer of [0, 1, 2]) this.eye.layers.enable(layer);
    this.paint = new ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { picture: { value: this.cabin.texture }, glow: { value: 1 }, fit: { value: 1 } },
      vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      // The same eye as the city's: a soft shoulder, so street lamps behind them glare instead of clipping. It is a mirror, so left is left.
      fragmentShader: `varying vec2 at; uniform sampler2D picture; uniform float glow, fit;
        void main() {
          vec3 c = texture2D(picture, vec2(.5 - (at.x - .5) * fit, at.y)).rgb * glow; vec2 p = at - .5; c *= 1. - .55 * dot(p, p) - .5 * smoothstep(.3, .5, abs(p.y));
          c = c * (1. + c * .16) / (1. + c * .62); gl_FragColor = vec4(pow(clamp(c, 0., 1.), vec3(.4545)), 1.);
        }`,
    });
    this.quad = new FullScreenQuad(this.paint);
  }
  /** For the mirror in the driver's seat. */ get texture(): Texture { return this.cabin.texture; }
  /** The cab they sit in. Worth fetching before anybody gets in. */ load(): Promise<void> { return this.cabin.load(); }
  /** Makes the shaders of the back seat, a piece with every picture. */ async warm(): Promise<void> { this.show({ x: 0, y: 0, width: 1, height: 1 }, { width: innerWidth, height: innerHeight }, 0); await this.cabin.warm(this.city.renderer, () => new Promise((go) => requestAnimationFrame(() => go()))); }

  /** Who is in the back from now on. Calling it again with the same people costs nothing. */
  seat(ids: readonly string[]): void {
    const people = ids.join(); if (people === this.people) return; this.people = people; if (!ids.length) this.occupied = false;
    this.cabin.setPassengers(ids).then(() => { if (this.people === people) this.occupied = ids.length > 0; }, (e) => { console.warn('Nobody in the mirror', e); if (this.people === people) this.people = '?'; });
  }

  /** Draws the back seat, and now and then the street behind it. `hide` is our own cab, which would be in the way. */
  render(f: FrameInput, cab: CabState, direction: Direction, hide: { visible: boolean }): void {
    const { behind, eye, city } = this;
    if (behind && city.glimpse && (!this.fresh || ++this.turn >= this.every)) {
      this.turn = 0; this.fresh = true; const fx = forwardX(cab.heading), fz = forwardZ(cab.heading), was = hide.visible;
      eye.position.set(cab.x - fx * WINDOW.mirror, cab.y + WINDOW.eye, cab.z - fz * WINDOW.mirror); eye.rotation.set(-cab.pitch, Math.PI - cab.heading, cab.roll, 'YXZ'); eye.updateMatrixWorld();
      hide.visible = false; city.glimpse(eye, behind); hide.visible = was;
    }
    this.cabin.render(city.renderer, f, direction, this.fresh ? behind?.texture : undefined);
  }
  /** Puts the picture into the glass, on top of the city. `glass` is in CSS pixels. */
  show(glass: Glass, view: { width: number; height: number }, night: number): void {
    const r = this.city.renderer, { width, height } = r.getDrawingBufferSize(this.size), k = width / view.width, x = Math.round(glass.x * k), h = Math.round(glass.height * k), y = height - Math.round(glass.y * k) - h, w = Math.round(glass.width * k), auto = r.autoClear;
    // A squarer glass, as on an upright phone, loses the ends of the picture rather than squeezing whoever is in it.
    this.paint.uniforms.glow.value = 1.05 + 0.35 * night; this.paint.uniforms.fit.value = Math.min(1, glass.width / Math.max(1, glass.height) / 3.2);
    r.setRenderTarget(null); r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.setScissorTest(true); r.autoClear = false; this.quad.render(r);
    r.autoClear = auto; r.setScissorTest(false); r.setViewport(0, 0, width, height);
  }
  dispose(): void { this.cabin.dispose(); this.behind?.dispose(); this.quad.dispose(); this.paint.dispose(); }
}
