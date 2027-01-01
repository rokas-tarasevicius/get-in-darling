import type { Material, Matrix4, Object3D, PerspectiveCamera, Scene, WebGLRenderer, WebGLRenderTarget } from 'three';
import type { CabState, Clock, P3, SignalColour, SimWorld, WeatherState } from '../contracts';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';

export interface FrameInput {
  dt: number; /** Seconds since start, for animation. */ time: number;
  clock: Clock; weather: WeatherState;
  /** Streaming, shadows and the wet-road reflection follow this point. */ focus: P3;
  cab?: CabState; signal?: (group: number, phase: number) => SignalColour;
}

/** The city, its light and the final image. Everything that moves is added to it by other modules. */
export interface CityView {
  readonly scene: Scene; readonly camera: PerspectiveCamera; quality: Quality;
  /** For people who cannot bear flashes: no lightning, and beacons, neon and warning lamps burn steadily. Indicators still blink. */ calm?: boolean;
  /** For a picture taken with a long lens: beyond `sharp` metres everything goes soft, by up to `blur` of the picture's height. Off when null. */ lens?: { sharp: number; blur: number } | null;
  /** The camera follows the cab: people and umbrellas right before it, or between it and the cab, fade out. Not where a scene has placed the camera. */ way?: boolean;
  /** Resolves when every tile within `radius` metres is on screen at full detail. */
  preload(x: number, z: number, radius: number): Promise<void>;
  /** The front page is up: whatever it had only small copies of comes in full now. */ rest?(): Promise<void>;
  /** What else has to be in the first picture of a place, by those who bring it: `preload` asks each of them, and waits a few seconds at the most. */
  readonly alsoWait?: ((x: number, z: number) => Promise<unknown> | null)[];
  /** The next `preload` will be here: whatever can be fetched and built without showing is made ready meanwhile. Null: it will not be after all. */
  expect?(at: { x: number; z: number; /** Metres of streets it will wait for. */ radius: number } | null): void;
  update(f: FrameInput): void; render(): void; resize(width: number, height: number, pixelRatio: number): void;
  add(o: Object3D): void; remove(o: Object3D): void;
  /** Makes the shaders of something that is not to be seen yet, off our thread. Resolves when it can be shown without holding a picture up. It may be in the scene already, invisible. */ prepare?(o: Object3D): Promise<void>;
  /** Resolves when the first picture can be drawn from where the camera stands, with every shader it needs in this weather. The others follow by themselves, and what lacks its own stays unseen until then. */ open?(weather: WeatherState): Promise<void>;
  /** Give a material the city's light: street-lamp glow, wetness, snow, fog. Call once per material. */
  adopt<M extends Material>(m: M, kind: 'vehicle' | 'person' | 'prop'): M;
  /** Light arriving at a point, 0 to 1ish per channel, plus the sun's share. Used by the mirror cabin and the dashboard. */
  lightAt(x: number, y: number, z: number, out: { r: number; g: number; b: number; sun: number }): void;
  /** Vehicle lamps near the camera, refreshed every frame. The view picks the ones worth drawing. */
  setVehicleLights(l: readonly { x: number; y: number; z: number; heading: number; head: boolean; brake: boolean; main?: boolean; /** Metres across and end to end, for where the lamps sit. Without them it is a car. Something under a metre wide has one lamp in the middle. */ width?: number; length?: number }[]): void;
  /** Where a vehicle is drawn in this picture, for each one that is, moving or not: the picture then stays sharp on it. `who` is anything that stays the same from picture to picture. */
  carries?(who: unknown, at: Matrix4, width: number, length: number): void;
  /** What draws it all, for small extra pictures such as the back seat. Leave its state as you found it. */ readonly renderer: WebGLRenderer;
  /** A small, cheap look at the city from another camera, such as out of the rear window. Call it between `update` and `render`. */ glimpse?(camera: PerspectiveCamera, target: WebGLRenderTarget): void;
  /** The camera has jumped: do not blend the next picture with the last one. */ cut?(): void;
  /** Every street lamp of the lit streets. A new list whenever they change. */ readonly lamps?: readonly { x: number; y: number; z: number; r: number; g: number; b: number }[];
  stats(): { fps: number; frameMs: number; draws: number; triangles: number; tiles: number; /** Time on the graphics chip, if the view measures it itself. */ gpuMs?: number };
  dispose(): void;
}
/** A module that draws one kind of moving thing from the sim. */
export interface SimView { load(): Promise<void>; update(sim: SimWorld, alpha: number, f: FrameInput): void; dispose(): void }
