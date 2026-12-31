import { BufferAttribute, BufferGeometry, GLSL3, Mesh, NoBlending, OrthographicCamera, RawShaderMaterial, Scene, type Blending, type IUniform, type Texture, type WebGLRenderer, WebGLRenderTarget } from 'three';

type Props = { get(o: object): { __webglTexture?: WebGLTexture } };
interface State { bindTexture(t: number, x: WebGLTexture | null): void; pixelStorei?(p: number, v: number | boolean): void; activeTexture(s?: number): void }

/** Write straight into part of a texture three.js has already allocated. */
export function subImage(r: WebGLRenderer, t: Texture, o: { x?: number; y?: number; z?: number; w: number; h: number; d?: number; format: number; type: number; data: ArrayBufferView | TexImageSource; mips?: boolean }): void {
  const gl = r.getContext() as WebGL2RenderingContext, p = (r.properties as unknown as Props), s = r.state as unknown as State;
  if (!p.get(t).__webglTexture) r.initTexture(t);
  const x = t as unknown as { isDataArrayTexture?: boolean; isData3DTexture?: boolean }, target = x.isDataArrayTexture ? gl.TEXTURE_2D_ARRAY : x.isData3DTexture ? gl.TEXTURE_3D : gl.TEXTURE_2D;
  s.activeTexture(gl.TEXTURE0 + 15); s.bindTexture(target, p.get(t).__webglTexture!);
  const store = (k: number, v: number | boolean): void => { if (s.pixelStorei) s.pixelStorei(k, v); else gl.pixelStorei(k, v as number); };
  store(gl.UNPACK_FLIP_Y_WEBGL, false); store(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); store(gl.UNPACK_ALIGNMENT, 1); store(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const { x: px = 0, y = 0, z = 0, w, h, d = 1, format, type, data } = o;
  if (target === gl.TEXTURE_2D) gl.texSubImage2D(target, 0, px, y, w, h, format, type, data as never); else gl.texSubImage3D(target, 0, px, y, z, w, h, d, format, type, data as never);
  if (o.mips) gl.generateMipmap(target);
  s.bindTexture(target, null);
}
export const makeMips = (r: WebGLRenderer, t: Texture): void => {
  const gl = r.getContext() as WebGL2RenderingContext, p = r.properties as unknown as Props, s = r.state as unknown as State, x = t as unknown as { isDataArrayTexture?: boolean };
  const target = x.isDataArrayTexture ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D; s.activeTexture(gl.TEXTURE0 + 15); s.bindTexture(target, p.get(t).__webglTexture!); gl.generateMipmap(target); s.bindTexture(target, null);
};
/** Whether this browser copies from one size of a picture to the next inside the same picture (`trySoftening`). */ const copies = new WeakMap<object, boolean>();
/**
 * The softer copies of one page of a stack, and of no more than the part that has changed. `makeMips` does all pages again: 3.5 ms on an M3 Pro for the lettering of the shops, in one
 * picture, against 0.2 for this, on a browser that is known to be able to. The answers differ by one step in 255 in one point out of a thousand. `size`: pixels of the largest copy; `part`: x, y, width and height in it.
 */
export function softenPart(r: WebGLRenderer, t: Texture, size: readonly [number, number], page: number, part: readonly [number, number, number, number]): void {
  const gl = r.getContext() as WebGL2RenderingContext, s = r.state as unknown as State & { bindFramebuffer(at: number, f: WebGLFramebuffer | null): void; setScissorTest(on: boolean): void }, x = (r.properties as unknown as Props).get(t).__webglTexture;
  if (!x || !copies.get(gl)) return makeMips(r, t); const from = gl.createFramebuffer(), to = gl.createFramebuffer(), was = r.getRenderTarget();
  s.setScissorTest(false); s.bindFramebuffer(gl.READ_FRAMEBUFFER, from); s.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); let [w, h] = size, x0 = part[0], y0 = part[1], x1 = x0 + part[2], y1 = y0 + part[3];
  for (let l = 1; w > 1 || h > 1; l++) {
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), kx = w / W, ky = h / H; x0 = Math.floor(x0 / kx); y0 = Math.floor(y0 / ky); x1 = Math.min(W, Math.ceil(x1 / kx)); y1 = Math.min(H, Math.ceil(y1 / ky));
    gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, x, l - 1, page); gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, x, l, page);
    gl.blitFramebuffer(x0 * kx, y0 * ky, x1 * kx, y1 * ky, x0, y0, x1, y1, gl.COLOR_BUFFER_BIT, gl.LINEAR); w = W; h = H;
  }
  s.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(from); gl.deleteFramebuffer(to); r.setRenderTarget(was);
}
/** Finds out, once, whether `softenPart` works here. The answer waits until the driver is through with everything it was given, up to a tenth of a second: ask while nobody is looking. */
export function trySoftening(r: WebGLRenderer, t: Texture, size: readonly [number, number]): void {
  const gl = r.getContext() as WebGL2RenderingContext; if (copies.has(gl) || gl.isContextLost()) return; for (let i = 0; i < 9 && gl.getError(); i++); copies.set(gl, true); softenPart(r, t, size, 0, [0, 0, 1, 1]); copies.set(gl, gl.getError() === gl.NO_ERROR);
}

export const FS_VERT = /* glsl */ `precision highp float; in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;

/** Draws one full-screen triangle with a fragment shader. */
export class Pass {
  /** Every pass there is, so that their shaders can be made ahead of time. */ static readonly all = new Set<Pass>();
  private static scene = new Scene(); private static cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); private static tri: Mesh | null = null;
  readonly mat: RawShaderMaterial; /** Writes into a picture with one channel of eight bits. */ grey = false;
  constructor(frag: string, readonly u: Record<string, IUniform>, o: { blending?: Blending; defines?: Record<string, string | number> } = {}) {
    this.mat = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: FS_VERT, fragmentShader: `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler3D;\nin vec2 vUv; layout(location=0) out highp vec4 o;\n${frag}`, uniforms: u, depthTest: false, depthWrite: false, blending: o.blending ?? NoBlending, defines: o.defines ?? {} });
    this.mat.toneMapped = false; Pass.all.add(this);
  }
  /** A mesh that draws it, for making its shader ahead of time. */
  sample(): Mesh { return new Mesh(Pass.shape(), this.mat); }
  private static shape(): BufferGeometry { if (!Pass.tri) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); Pass.tri = new Mesh(g); Pass.tri.frustumCulled = false; Pass.scene.add(Pass.tri); } return Pass.tri.geometry; }
  draw(r: WebGLRenderer, to: WebGLRenderTarget | null, layer = 0): void {
    Pass.shape(); Pass.tri!.material = this.mat; const a = r.autoClear; r.autoClear = false; r.setRenderTarget(to, layer); r.render(Pass.scene, Pass.cam); r.autoClear = a;
  }
  dispose(): void { this.mat.dispose(); Pass.all.delete(this); }
}

/** Best time ever seen for the yardstick, in milliseconds. */
export const YARD = 3.1;
/** What one part of a frame cost: milliseconds on the graphics chip, draw calls and triangles. */
export interface Lap { ms: number[]; draws: number; triangles: number }
/**
 * Times the parts of a frame on the graphics chip, one after the other. For the picture page only: queries cannot nest, and the game has its own round
 * the whole frame. Other programs share the chip, so the smallest number is the honest one.
 */
export class Stopwatch {
  /** Where the times go. Swap it to keep two ways of drawing apart. */ laps = new Map<string, Lap>(); on = false; private readonly ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private readonly gl: WebGL2RenderingContext; private open: { q: WebGLQuery; lap: Lap }[] = []; private name = ''; private d = 0; private t = 0;
  constructor(private readonly r: WebGLRenderer) { this.gl = r.getContext() as WebGL2RenderingContext; this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); }
  private stick: Pass | null = null; private plate: WebGLRenderTarget | null = null;
  /** The same piece of arithmetic every time: `YARD` milliseconds on an M3 Pro with nothing else to do. */
  yardstick(): void {
    this.stick ??= new Pass('void main(){ vec3 p=vec3(vUv,.5); for(int i=0;i<1280;i++){ p=fract(p.yzx*vec3(1.13,1.71,1.37)+dot(p,vec3(.31,.17,.43))); } o=vec4(p,1.); }', {}); this.plate ??= new WebGLRenderTarget(512, 512, { depthBuffer: false }); const to = this.r.getRenderTarget(); this.stick.draw(this.r, this.plate); this.r.setRenderTarget(to);
  }
  /** The part called `name` starts here, and the one before it ends. Without a name the frame is over. */
  lap(name = ''): void {
    if (!this.on || !this.ext) return; const { gl, ext } = this, i = this.r.info.render;
    if (this.name) { gl.endQuery(ext.TIME_ELAPSED_EXT); const l = this.laps.get(this.name)!; l.draws = i.calls - this.d; l.triangles = i.triangles - this.t; } this.name = name; this.d = i.calls; this.t = i.triangles;
    if (!name) { this.collect(); return; } let lap = this.laps.get(name); if (!lap) this.laps.set(name, (lap = { ms: [], draws: 0, triangles: 0 })); const q = gl.createQuery()!; gl.beginQuery(ext.TIME_ELAPSED_EXT, q); this.open.push({ q, lap });
  }
  /** Reads the times that have come in. */
  collect(): void {
    const { gl, ext } = this; if (!ext) return; while (this.open.length && gl.getQueryParameter(this.open[0].q, gl.QUERY_RESULT_AVAILABLE)) { const { q, lap } = this.open.shift()!; if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) lap.ms.push((gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6); gl.deleteQuery(q); }
  }
}
