import { InstancedBufferAttribute, InstancedMesh, Mesh, Scene, SkinnedMesh, type Material, type Object3D, type PerspectiveCamera, type WebGLRenderer, type WebGLRenderTarget } from 'three';

interface Program { isReady(): boolean; getUniforms(): unknown; getAttributes(): unknown }
type AnyMesh = Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };

/**
 * Firefox cannot say whether a program is done (`KHR_parallel_shader_compile`), and whoever asks it anything about one stands still until all of them are: up to three seconds
 * at the start, in which nobody answered the workers that build the houses. So there a mark is left behind the orders, and nothing is asked before the driver has passed it.
 */
interface Mark { sync: WebGLSync | null; since: number; /** The round in which it was last looked at: once is enough for all that wait for it. */ asked: number }
/** Somebody who has gone meanwhile (`Actor.dispose`), and whose painted pictures have been emptied. */
const left = (o: Mesh): boolean => !!(o.material as Material).userData.gone;
/** Milliseconds after which we ask all the same. */
const PATIENCE = 15000;

/**
 * Makes shaders ahead of need. That has two halves. The driver first turns the text into a program, side by side and off our thread. Then, at the first draw into
 * a picture of some format, it turns the program into machine code, which takes a big one up to half a second and holds up everything behind it. So every new way
 * of drawing is compiled as soon as it is known, and drawn with once, into a picture nobody sees, as soon as that is done.
 */
export class Forge {
  private seen = new WeakMap<Material, number>(); private raw: { o: Mesh; to: WebGLRenderTarget; mark?: Mark }[] = []; private readonly gl: WebGL2RenderingContext; private readonly blind: boolean; private round = 0; private scene = new Scene();
  constructor(private r: WebGLRenderer, private camera: PerspectiveCamera) { this.scene.matrixWorldAutoUpdate = false; this.gl = r.getContext() as WebGL2RenderingContext; this.blind = !r.extensions.has('KHR_parallel_shader_compile'); }

  /** Looks through `root` for materials, and ways of using them, that have not come by before. `to`: a small picture of the same format as the one they will be drawn into. */
  look(root: Object3D, to: WebGLRenderTarget): void {
    const from = this.raw.length;
    root.traverse((x) => {
      const m = x as AnyMesh; if (!m.isMesh || !m.material) return; const inst = m.isInstancedMesh ? (m as unknown as InstancedMesh) : null, way = 1 << ((inst ? 1 : 0) + (m.isSkinnedMesh ? 2 : 0) + (inst?.instanceColor ? 4 : 0));
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        const had = this.seen.get(mat) ?? 0; if (had & way) continue; this.seen.set(mat, had | way); let o: Mesh;
        if (inst) { const i = (o = new InstancedMesh(m.geometry, mat, 1) as Mesh) as unknown as InstancedMesh; if (inst.instanceColor) i.instanceColor = new InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3); }
        else if (m.isSkinnedMesh) { const s = m as unknown as SkinnedMesh, k = new SkinnedMesh(m.geometry, mat); k.bindMode = s.bindMode; k.bind(s.skeleton, s.bindMatrix); o = k as unknown as Mesh; } else o = new Mesh(m.geometry, mat);
        o.frustumCulled = false; o.layers.mask = -1; this.r.compile(o, this.camera, this.scene); this.raw.push({ o, to });
      }
    });
    if (this.blind && this.raw.length > from) { const sync = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0); this.gl.flush(); if (sync) { const mark: Mark = { sync, since: performance.now(), asked: -1 }; for (const x of this.raw.slice(from)) x.mark = mark; } }
  }
  /** Whether the driver is through with everything it was told before this mark. */
  private past(m: Mark | undefined): boolean {
    if (!m?.sync) return true; const { gl } = this, now = performance.now(); if (m.asked === this.round) return false; m.asked = this.round; if (gl.clientWaitSync(m.sync, gl.SYNC_FLUSH_COMMANDS_BIT, 0) === gl.TIMEOUT_EXPIRED && now - m.since < PATIENCE) return false; gl.deleteSync(m.sync); m.sync = null; return true;
  }
  /** Draws once with everything that has been compiled by now. Returns how many are still to come. */
  strike(): number {
    if (!this.raw.length) return 0; this.round++; const { r } = this, of = (o: Mesh): Program | undefined => (r.properties.get(o.material as Material) as { currentProgram?: Program }).currentProgram, done = this.raw.filter((x) => this.past(x.mark) && (of(x.o)?.isReady() ?? true)); if (!done.length) return this.raw.length;
    // Ask all the questions first: each waits for whatever the driver is at, and after the first draw that is a lot.
    for (const { o } of done) { const p = of(o); p?.getUniforms(); p?.getAttributes(); } this.raw = this.raw.filter((x) => !done.includes(x)); for (let i = done.length; i--;) if (left(done[i].o)) done.splice(i, 1); const was = r.getRenderTarget(), ac = r.autoClear, mask = this.camera.layers.mask; this.camera.layers.mask = -1; r.autoClear = false;
    for (const to of new Set(done.map((x) => x.to))) { const lot = done.filter((x) => x.to === to).map((x) => x.o); this.scene.add(...lot); r.setRenderTarget(to); r.render(this.scene, this.camera); this.scene.remove(...lot); } for (const { o } of done) if (o instanceof InstancedMesh) o.dispose(); r.setRenderTarget(was); r.autoClear = ac; this.camera.layers.mask = mask; return this.raw.length;
  }
}
