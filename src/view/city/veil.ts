import { Box3, BufferAttribute, BufferGeometry, Frustum, Matrix4, Mesh, ShaderMaterial, Vector3, type PerspectiveCamera, type WebGLRenderer } from 'three';

/** Something big that the houses in front of it may hide: a quarter of a tile, a building, a stretch of ground, a piece of skyline. */
export interface Block { readonly mesh: Mesh; readonly box: Box3; /** Its level of detail is wanted just now. */ on: boolean; /** Some of it shows, or nobody has asked yet. */ seen: boolean; /** Answers in a row that said it is hidden. */ misses: number; busy: boolean; turn: number }

const CUBE = new Float32Array([0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0]);
/** Answers that must agree before something is left out, so that a sliver between two chimneys does not flicker. */
const SURE = 3;
/** Milliseconds a picture may spend on hearing the answers. Where it takes longer, only every so many pictures ask. */
const PATIENCE = .8, REST = 4;
/** Blocks that are hidden already share a question, so many at a time: nearly always none of them shows, and every answer costs Firefox a trip to another process and back. */
const TOGETHER = 6;
interface Question { q: WebGLQuery; of: readonly Block[] }

/**
 * Leaves out what cannot be seen. In a street nearly all of the city stands behind the first row of houses, so after the houses are drawn the box round every
 * block is held against them, and the GPU says whether a single pixel of it would show. The answer comes a frame or two late: the boxes are a little
 * larger than what is in them, the further away the more, and whatever has just come into view counts as seen until told otherwise.
 */
export class Veil {
  readonly blocks = new Set<Block>(); /** Goes into the scene. It must be drawn after the houses and before anything that moves. */ readonly probe: Mesh; /** For measurements: off means everything shows. */ on = true; private readonly gl: WebGL2RenderingContext;
  private idle: WebGLQuery[] = []; /** Questions put to the GPU, a list for each picture. */ private asked: Question[][] = []; private frame = 0; private f = new Frustum(); private m = new Matrix4(); private eye = new Vector3(); private grown = new Box3(); private at: [WebGLProgram, WebGLUniformLocation, WebGLUniformLocation] | null = null; private n = 0; /** What listening has cost of late, and the picture before which nobody listens again. */ private cost = 0; private due = 0;
  constructor(r: WebGLRenderer) {
    this.gl = r.getContext() as WebGL2RenderingContext; const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(CUBE, 3));
    const m = new ShaderMaterial({ name: 'veil', colorWrite: false, depthWrite: false, uniforms: {}, vertexShader: 'uniform vec3 uLo, uHi; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(mix(uLo,uHi,position),1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' });
    this.probe = new Mesh(g, m); this.probe.frustumCulled = false; this.probe.renderOrder = -1; this.probe.name = 'veil'; this.probe.onAfterRender = (_r, _s, cam) => { if (this.on) this.ask(cam as PerspectiveCamera); };
  }
  add(mesh: Mesh, [x0, y0, z0, x1, y1, z1]: readonly number[], ox: number, oz: number): Block { const b: Block = { mesh, box: new Box3(new Vector3(x0 + ox, y0, z0 + oz), new Vector3(x1 + ox, y1, z1 + oz)), on: false, seen: true, misses: 0, busy: false, turn: this.n++ }; this.blocks.add(b); return b; }
  drop(b: Block): void { this.blocks.delete(b); }
  /** The camera has jumped: nothing we know holds any more. */
  forget(): void { for (const b of this.blocks) { b.seen = true; b.misses = 0; } }

  /**
   * Reads the answers that have come in. Call it before anything of a new picture is drawn: Safari only answers when it has done all it was told before, so in the
   * middle of a picture the question waits for the first half of it (5 ms). For the same reason only the last question of a picture is asked whether it is through: the GPU takes them in order.
   * In Firefox every single question goes to another process and back, behind everything that process still has to draw: a fifth of the frame. There we listen to every fourth picture; the boxes have room for that.
   */
  hear(): void {
    const { gl, asked } = this; if (!asked.length || this.frame < this.due) return; const began = performance.now(); while (asked.length && gl.getQueryParameter(asked[0].at(-1)!.q, gl.QUERY_RESULT_AVAILABLE)) for (const { q, of } of asked.shift()!) { this.idle.push(q); const shows = !!gl.getQueryParameter(q, gl.QUERY_RESULT); for (const b of of) { b.busy = false; if (shows) { b.seen = true; b.misses = 0; } else if (++b.misses >= SURE) b.seen = false; } }
    this.cost += (performance.now() - began - this.cost) * .1; this.due = this.frame + (this.cost > PATIENCE ? REST : 1);
  }
  /** Runs with the program and the box of the probe already bound, so each question costs a handful of calls. */
  private ask(cam: PerspectiveCamera): void {
    const { gl } = this; this.frame++; this.f.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.eye.setFromMatrixPosition(cam.matrixWorld);
    if (!this.at) { const p = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram; this.at = [p, gl.getUniformLocation(p, 'uLo')!, gl.getUniformLocation(p, 'uHi')!]; }
    const lot: Question[] = [], room = 400 - this.asked.reduce((n, l) => n + l.length, 0), hidden: { b: Block; at: number[] }[] = [];
    const put = (all: readonly { b: Block; at: number[] }[]): void => { const q = this.idle.pop() ?? gl.createQuery()!; gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, q); for (const { b, at } of all) { b.busy = true; gl.uniform3f(this.at![1], at[0]!, at[1]!, at[2]!); gl.uniform3f(this.at![2], at[3]!, at[4]!, at[5]!); gl.drawArrays(gl.TRIANGLES, 0, 36); } gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); lot.push({ q, of: all.map((x) => x.b) }); };
    for (const b of this.blocks) {
      if (!b.on || b.busy) continue; const far = b.box.distanceToPoint(this.eye); if (far < 9 || !this.f.intersectsBox(b.box)) { b.seen = true; b.misses = 0; continue; }
      if (b.seen && !b.misses && (this.frame + b.turn) % 6) continue; if (lot.length > room) break;
      const g = Math.min(14, 1.5 + far * .05), { min, max } = this.grown.copy(b.box); min.x -= g; min.z -= g; max.x += g; max.z += g; max.y += .5 + g * .15; if (this.grown.distanceToPoint(this.eye) < 1) { b.seen = true; b.misses = 0; continue; }
      const x = { b, at: [min.x, min.y, min.z, max.x, max.y, max.z] }; if (b.seen) put([x]); else hidden.push(x);
    }
    for (let i = 0; i < hidden.length; i += TOGETHER) put(hidden.slice(i, i + TOGETHER));
    if (lot.length) this.asked.push(lot);
  }
  dispose(): void { for (const q of [...this.idle, ...this.asked.flat().map((a) => a.q)]) this.gl.deleteQuery(q); this.probe.geometry.dispose(); (this.probe.material as ShaderMaterial).dispose(); }
}
