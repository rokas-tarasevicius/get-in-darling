import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedMesh, Mesh, Scene, SkinnedMesh, type Material, type Object3D, type PerspectiveCamera, type WebGLRenderer, type WebGLRenderTarget } from 'three';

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
/** Shaders that go to the chip together while nobody sees a picture yet. It takes up to half a second for them, and whoever sends it a picture of a wall meanwhile waits as long. */
const LOT = 4;
/** Things drawn with in one go: before the first picture, and while somebody looks on. Those whose program is there already cost next to nothing, but each go waits for the one before it. */
const GO = { first: 48, later: 12 };
/** One way of drawing that has been ordered. `later`: the first picture can do without it. `hide`: until it is there, nothing is drawn with this material. `told`: the driver knows of it. What can wait is not even ordered before the front page: the driver takes every core it can get, and the map is being unfolded on them. */
interface Raw { o: Mesh; to: WebGLRenderTarget; mark?: Mark; later: boolean; hide: boolean; told: boolean }
/**
 * Mark something like this when the front page will most likely not show it: umbrellas, boats, whoever comes close later. On a computer that has never seen our shaders each of them
 * costs a tenth of a second, and all that come before the front page are waited for. If it turns out to be in the picture after all, it is made in time (`Forge.want`).
 */
export const later = <T extends Object3D>(o: T): T => { o.userData.later = true; return o; };

/** Three corners with these attributes and this many numbers each, for a stand-in: something that is only drawn with to have its shader made (`Forge`). */
export function scrap(sizes: Record<string, number>, each: Record<string, number> = {}): BufferGeometry {
  const g = new BufferGeometry(); for (const [name, n] of Object.entries(sizes)) g.setAttribute(name, new BufferAttribute(new Float32Array(n * 3), n)); for (const [name, n] of Object.entries(each)) g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(n * 2), n)); return g;
}

/**
 * Makes shaders ahead of need. That has two halves. The driver first turns the text into a program, side by side and off our thread. Then, at the first draw into
 * a picture of some format, it turns the program into machine code, one after the other, which takes a big one up to half a second and holds up everything behind it. So every new way
 * of drawing is compiled as soon as it is known, and drawn with once, into a picture nobody sees, as soon as that is done: first what the first picture needs, and the rest,
 * one at a time, while somebody looks at the front page. macOS remembers machine code for years: `node dev/starts.mjs --cold 1` shows what somebody new waits for.
 */
export class Forge {
  /** By the picture they are drawn into: which ways of drawing each material has come by with. */ private seen = new WeakMap<WebGLRenderTarget, WeakMap<Material, number>>(); /** Programs that have been drawn with. Many materials share one: the thirtieth passer-by has nothing to wait for. */ private made = new WeakSet<Program>(); private raw: Raw[] = []; private readonly gl: WebGL2RenderingContext; private readonly blind: boolean; private round = 0; private scene = new Scene(); /** Behind the last ones that were drawn with: until the chip has passed it, every question would wait for them. */ private busy: Mark | null = null;
  /** The first picture may be drawn: from now on it is one at a time, and also what could wait. */ opened = false;
  constructor(private r: WebGLRenderer, private camera: PerspectiveCamera) { this.scene.matrixWorldAutoUpdate = false; this.gl = r.getContext() as WebGL2RenderingContext; this.blind = !r.extensions.has('KHR_parallel_shader_compile'); }
  /** How many are still to come. */ get waiting(): number { return this.raw.length; }

  /** Looks through `root` for materials, and ways of using them, that have not come by before. `to`: a small picture of the same format as the one they will be drawn into. `hide`: they belong to things in the street, which can stay unseen until then. */
  look(root: Object3D, to: WebGLRenderTarget, hide = false): void {
    const seen = this.seen.get(to) ?? new WeakMap<Material, number>(); this.seen.set(to, seen); const go = (x: Object3D, wait: boolean): void => {
      wait ||= !!x.userData.later; const m = x as AnyMesh; if (m.isMesh && m.material) {
        const inst = m.isInstancedMesh ? (m as unknown as InstancedMesh) : null, way = 1 << ((inst ? 1 : 0) + (m.isSkinnedMesh ? 2 : 0) + (inst?.instanceColor ? 4 : 0));
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
          const had = seen.get(mat) ?? 0; if (had & way) continue; seen.set(mat, had | way); let o: Mesh;
          if (inst) { const i = (o = new InstancedMesh(m.geometry, mat, Object.values(m.geometry.attributes).some((a) => (a as { isInstancedBufferAttribute?: true }).isInstancedBufferAttribute && a.count < 2) ? 1 : 2 /* one alone is drawn as if there were no list, which the chip needs another version for */) as Mesh) as unknown as InstancedMesh; if (inst.instanceColor) i.instanceColor = new InstancedBufferAttribute(new Float32Array(6).fill(1), 3); }
          else if (m.isSkinnedMesh) { const s = m as unknown as SkinnedMesh, k = new SkinnedMesh(m.geometry, mat); k.bindMode = s.bindMode; k.bind(s.skeleton, s.bindMatrix); o = k as unknown as Mesh; } else o = new Mesh(m.geometry, mat);
          const fresh = !this.program(mat), x: Raw = { o, to, later: wait, hide, told: false }; o.frustumCulled = false; o.layers.mask = -1; this.raw.push(x); if (wait && !this.opened) continue; this.tell(x); if (hide && this.opened && fresh && !this.there(mat)) mat.visible = false;
        }
      }
      for (const c of x.children) go(c, wait);
    };
    go(root, false);
    this.stamp();
  }
  private tell(x: Raw): void { if (x.told) return; x.told = true; this.r.compile(x.o, this.camera, this.scene); }
  /** Behind the last orders. */
  private stamp(): void { if (!this.blind) return; const now = this.raw.filter((x) => x.told && !x.mark); if (!now.length) return; const mark = this.mark(); if (mark) for (const x of now) x.mark = mark; }
  /** What could have waited cannot: it is in the picture. */
  want(which: (m: Material) => boolean): void { for (const x of this.raw) if (x.later && which(x.o.material as Material)) { x.later = false; this.tell(x); } this.stamp(); }
  /** Whether everything is there that the first picture needs, or, with `of`, that is drawn with these. */
  has(of?: ReadonlySet<Material>): boolean { return !this.raw.some((x) => (of ? of.has(x.o.material as Material) : !x.later)); }
  /** The first picture is about to be drawn. Whatever has no shader yet stays out of it, and comes by itself. */
  open(): void { if (this.opened) return; this.opened = true; for (const x of this.raw) this.tell(x); this.stamp(); for (const { o, hide } of this.raw) if (hide && !this.there(o.material as Material)) (o.material as Material).visible = false; }
  private program(m: Material): Program | undefined { return (this.r.properties.get(m) as { currentProgram?: Program }).currentProgram; }
  private there(m: Material): boolean { const p = this.program(m); return !!p && this.made.has(p); }

  private mark(): Mark | null { const { gl } = this, sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return sync && { sync, since: performance.now(), asked: -1 }; }
  /** Whether the driver is through with everything it was told before this mark. */
  private past(m: Mark | null | undefined): boolean {
    if (!m?.sync) return true; const { gl } = this, now = performance.now(); if (m.asked === this.round) return false; m.asked = this.round; if (gl.clientWaitSync(m.sync, gl.SYNC_FLUSH_COMMANDS_BIT, 0) === gl.TIMEOUT_EXPIRED && now - m.since < PATIENCE) return false; gl.deleteSync(m.sync); m.sync = null; return true;
  }
  /** Draws once with some of what has been compiled by now, unless the chip is still at the last ones. */
  strike(): void {
    if (!this.raw.length) return; this.round++; if (!this.past(this.busy)) return; const { r } = this, of = (o: Mesh): Program | undefined => this.program(o.material as Material), most = this.opened ? 1 : LOT, done: Raw[] = []; let n = 0; /* What another material has had made costs next to nothing, and does not count. */
    for (const wait of this.opened ? [false, true] : [false]) for (const x of this.raw) { const old = this.there(x.o.material as Material); if (done.length < (this.opened ? GO.later : GO.first) && (old || n < most) && x.told && x.later === wait && this.past(x.mark) && (of(x.o)?.isReady() ?? true)) { done.push(x); if (!old) n++; } } if (!done.length) return;
    // Ask all the questions first: each waits for whatever the driver is at, and after the first draw that is a lot.
    for (const { o } of done) { const p = of(o); p?.getUniforms(); p?.getAttributes(); } this.raw = this.raw.filter((x) => !done.includes(x)); for (const { o, hide } of done) { const p = of(o); if (p) this.made.add(p); if (hide && this.opened) (o.material as Material).visible = true; } for (let i = done.length; i--;) if (left(done[i].o)) done.splice(i, 1); if (!done.length) return;
    const was = r.getRenderTarget(), ac = r.autoClear, mask = this.camera.layers.mask; this.camera.layers.mask = -1; r.autoClear = false;
    for (const to of new Set(done.map((x) => x.to))) { const lot = done.filter((x) => x.to === to).map((x) => x.o); this.scene.add(...lot); r.setRenderTarget(to); r.render(this.scene, this.camera); this.scene.remove(...lot); } for (const { o } of done) if (o instanceof InstancedMesh) o.dispose(); r.setRenderTarget(was); r.autoClear = ac; this.camera.layers.mask = mask; this.busy = this.mark();
  }
}
