import { AddEquation, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, CustomBlending, Data3DTexture, DataTexture, DynamicDrawUsage, FloatType, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, NoColorSpace, OneFactor, RedFormat, RepeatWrapping, RGBAFormat, RGBAIntegerFormat, ShaderMaterial, UnsignedByteType, UnsignedShortType, type IUniform, type PerspectiveCamera, type WebGLRenderer, ZeroFactor } from 'three';
import { makeMips, subImage } from './gpu';
import { DYN, GRID, U } from './shared';

/** A street lamp or other fixed point light, ready for the GPU. `polar` is 1 / metres to the nearest wall for each of `GRID.angles` directions, as half floats. */
export interface LampRec { x: number; y: number; z: number; r: number; g: number; b: number; reach: number; down: number; /** Radius of the glowing part in metres, 0 for none. */ size: number }
export interface TileLight { lamps: LampRec[]; polar: Uint16Array; spill: Uint8Array; vis: Uint8Array }
export interface VehicleLight { x: number; y: number; z: number; heading: number; head: boolean; brake: boolean; main?: boolean; width?: number; length?: number }

const N = GRID.cells, K = GRID.perCell;
/** Half the distance between a vehicle's lamps, 0 for a single one in the middle. */
const lampsApart = (v: VehicleLight): number => ((v.width ?? 1.8) < 1 ? 0 : (v.width ?? 1.8) / 2 - .23);

/** Every fixed light in the loaded city. Tiles write into wrapped maps; the shaders pay the same whatever the number of lamps. */
export class LightWorld {
  private rec = new Float32Array(GRID.lamps * 8); private cells = new Uint16Array(N * N * K).fill(65535); private weights = new Float32Array(N * N * K);
  private free: number[] = []; private tiles = new Map<string, { i: number; j: number; ids: number[]; lamps: LampRec[] }>();
  private tLamp: DataTexture; private tCell: DataTexture; private tPolar: DataTexture; private tWorld: DataTexture; private tVis: Data3DTexture; private dirtyWorld = false;
  /** Lamps in the loaded tiles, for halos and glints. */ all: LampRec[] = []; version = 0;

  constructor(private r: WebGLRenderer) {
    for (let i = GRID.lamps - 1; i >= 0; i--) this.free.push(i);
    this.tLamp = new DataTexture(this.rec, 2, GRID.lamps, RGBAFormat, FloatType); this.tLamp.minFilter = this.tLamp.magFilter = NearestFilter; this.tLamp.needsUpdate = true;
    this.tCell = new DataTexture(this.cells, (N * K) / 4, N, RGBAIntegerFormat, UnsignedShortType); this.tCell.internalFormat = 'RGBA16UI'; this.tCell.minFilter = this.tCell.magFilter = NearestFilter; this.tCell.needsUpdate = true;
    this.tPolar = new DataTexture(new Uint16Array(GRID.angles * GRID.lamps), GRID.angles, GRID.lamps, RedFormat, HalfFloatType); this.tPolar.minFilter = this.tPolar.magFilter = LinearFilter; this.tPolar.wrapS = RepeatWrapping; this.tPolar.wrapT = ClampToEdgeWrapping; this.tPolar.needsUpdate = true;
    const s = GRID.spill * 4; const w = new Uint8Array(s * s * 4); for (let i = 3; i < w.length; i += 4) w[i] = 255;
    this.tWorld = new DataTexture(w, s, s, RGBAFormat, UnsignedByteType); this.tWorld.wrapS = this.tWorld.wrapT = RepeatWrapping; this.tWorld.minFilter = LinearMipmapLinearFilter; this.tWorld.magFilter = LinearFilter; this.tWorld.generateMipmaps = true; this.tWorld.colorSpace = NoColorSpace; this.tWorld.needsUpdate = true;
    const v = GRID.vis * 4, d = new Uint8Array(v * v * GRID.visY * 4); for (let i = 0; i < d.length; i += 4) { d[i] = 128; d[i + 1] = 255; d[i + 2] = 128; d[i + 3] = 255; }
    this.tVis = new Data3DTexture(d, v, v, GRID.visY); this.tVis.format = RGBAFormat; this.tVis.type = UnsignedByteType; this.tVis.wrapS = this.tVis.wrapT = RepeatWrapping; this.tVis.wrapR = ClampToEdgeWrapping; this.tVis.minFilter = this.tVis.magFilter = LinearFilter; this.tVis.needsUpdate = true;
    for (const t of [this.tLamp, this.tCell, this.tPolar, this.tWorld, this.tVis]) r.initTexture(t);
    // the CPU copies of the two big maps are not needed again
    (this.tWorld.image as { data: unknown }).data = null; (this.tVis.image as { data: unknown }).data = null; this.tWorld.source.dataReady = this.tVis.source.dataReady = false;
    U.tLamp.value = this.tLamp; U.tCell.value = this.tCell; U.tPolar.value = this.tPolar; U.tWorld.value = this.tWorld; U.tVis.value = this.tVis;
  }

  addTile(i: number, j: number, t: TileLight): void {
    const gl = this.r.getContext() as WebGL2RenderingContext, key = `${i}_${j}`; this.removeTile(i, j);
    const ids: number[] = [];
    t.lamps.forEach((l, k) => {
      const id = this.free.pop(); if (id === undefined) return; ids.push(id); this.rec.set([l.x, l.y, l.z, l.reach, l.r, l.g, l.b, l.down], id * 8);
      subImage(this.r, this.tLamp, { y: id, w: 2, h: 1, format: gl.RGBA, type: gl.FLOAT, data: this.rec.subarray(id * 8, id * 8 + 8) });
      subImage(this.r, this.tPolar, { y: id, w: GRID.angles, h: 1, format: gl.RED, type: gl.HALF_FLOAT, data: t.polar.subarray(k * GRID.angles, (k + 1) * GRID.angles) });
    });
    this.tiles.set(key, { i, j, ids, lamps: t.lamps });
    const a = i & 3, b = j & 3;
    subImage(this.r, this.tWorld, { x: a * GRID.spill, y: b * GRID.spill, w: GRID.spill, h: GRID.spill, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: t.spill }); this.dirtyWorld = true;
    subImage(this.r, this.tVis, { x: a * GRID.vis, y: b * GRID.vis, w: GRID.vis, h: GRID.vis, d: GRID.visY, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: t.vis });
    this.fillCells(i, j);
  }
  /** New spill map after opening hours change. */
  setSpill(i: number, j: number, spill: Uint8Array): void { const gl = this.r.getContext() as WebGL2RenderingContext; subImage(this.r, this.tWorld, { x: (i & 3) * GRID.spill, y: (j & 3) * GRID.spill, w: GRID.spill, h: GRID.spill, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: spill }); this.dirtyWorld = true; }
  removeTile(i: number, j: number): void { const k = `${i}_${j}`, t = this.tiles.get(k); if (!t) return; this.free.push(...t.ids); this.tiles.delete(k); this.fillCells(i, j); }

  /** Refill the light lists of a tile and the strip round it. */
  private fillCells(ti: number, tj: number): void {
    const per = 256 / GRID.cell, pad = Math.ceil(GRID.reach / GRID.cell), c0 = ti * per - pad, c1 = (ti + 1) * per + pad, d0 = tj * per - pad, d1 = (tj + 1) * per + pad;
    for (let d = d0; d < d1; d++) for (let c = c0; c < c1; c++) { const o = ((d & (N - 1)) * N + (c & (N - 1))) * K; this.cells.fill(65535, o, o + K); this.weights.fill(0, o, o + K); }
    for (const t of this.tiles.values()) {
      if (Math.abs(t.i - ti) > 1 || Math.abs(t.j - tj) > 1) continue;
      t.lamps.forEach((l, k) => {
        const id = t.ids[k]; if (id === undefined) return; const p = l.r + l.g + l.b;
        const a0 = Math.max(c0, Math.floor((l.x - l.reach) / GRID.cell)), a1 = Math.min(c1 - 1, Math.floor((l.x + l.reach) / GRID.cell)), b0 = Math.max(d0, Math.floor((l.z - l.reach) / GRID.cell)), b1 = Math.min(d1 - 1, Math.floor((l.z + l.reach) / GRID.cell));
        for (let d = b0; d <= b1; d++) for (let c = a0; c <= a1; c++) {
          const nx = Math.max(0, Math.abs((c + .5) * GRID.cell - l.x) - GRID.cell / 2), nz = Math.max(0, Math.abs((d + .5) * GRID.cell - l.z) - GRID.cell / 2), q = nx * nx + nz * nz; if (q > l.reach * l.reach) continue;
          const e = 1 - q / (l.reach * l.reach), w = (p * e * e) / (q + 20), o = ((d & (N - 1)) * N + (c & (N - 1))) * K;
          for (let s = 0; s < K; s++) if (w > this.weights[o + s]) { for (let m = K - 1; m > s; m--) { this.weights[o + m] = this.weights[o + m - 1]; this.cells[o + m] = this.cells[o + m - 1]; } this.weights[o + s] = w; this.cells[o + s] = id; break; }
        }
      });
    }
    this.tCell.needsUpdate = true; this.all = [...this.tiles.values()].flatMap((t) => t.lamps); this.version++;
  }
  dispose(): void { for (const t of [this.tLamp, this.tCell, this.tPolar, this.tWorld, this.tVis]) t.dispose(); }
  /** Once per frame: rebuild the soft levels of the spill map if a tile changed. */
  flush(): void { if (this.dirtyWorld) { makeMips(this.r, this.tWorld); this.dirtyWorld = false; } }

  /** CPU copy of the lamp light at a point, unshadowed. For the mirror cabin and rain. */
  at(x: number, y: number, z: number, out: { r: number; g: number; b: number }): void {
    out.r = out.g = out.b = 0; const o = ((Math.floor(z / GRID.cell) & (N - 1)) * N + (Math.floor(x / GRID.cell) & (N - 1))) * K;
    for (let s = 0; s < K; s++) { const id = this.cells[o + s]; if (id === 65535) break; const q = id * 8, R = this.rec, d2 = (R[q] - x) ** 2 + (R[q + 1] - y) ** 2 + (R[q + 2] - z) ** 2, rr = R[q + 3] * R[q + 3]; if (d2 > rr) continue; const w = (1 - d2 / rr) ** 2 / (d2 + .6); out.r += R[q + 4] * w; out.g += R[q + 5] * w; out.b += R[q + 6] * w; }
  }

  /** Pick the vehicle lamps worth drawing: nearest first, headlamps before brake lights. */
  setVehicles(l: readonly VehicleLight[], cx: number, cz: number, k: number): void {
    const all: { s: number; v: VehicleLight; head: boolean }[] = [];
    for (const v of l) { const d = Math.hypot(v.x - cx, v.z - cz); if (d > 90) continue; if (v.head) all.push({ s: d * .8, v, head: true }); if (v.brake) all.push({ s: d + 6, v, head: false }); }
    all.sort((a, b) => a.s - b.s); const n = Math.min(DYN, all.length); U.uDynN.value = n;
    for (let i = 0; i < n; i++) {
      const { v, head } = all[i], half = (v.length ?? 4.4) / 2, apart = lampsApart(v), u = U.uDyn.value, sx = Math.sin(v.heading), cz2 = -Math.cos(v.heading);
      if (head) { const p = (v.main ? 420 : 190) * k; u[i * 3].set(v.x + sx * (half + .25), v.y + .75, v.z + cz2 * (half + .25), 0); /* a little ahead, or it would light its own bumper */ u[i * 3 + 1].set(sx, v.main ? -.015 : -.05, cz2, v.main ? 70 : 42); u[i * 3 + 2].set(p, p * .79, p * .60, apart); }
      else { const p = 5.5 * k; u[i * 3].set(v.x - sx * (half + .4), v.y + .85, v.z - cz2 * (half + .4), 1); u[i * 3 + 1].set(-sx, 0, -cz2, 9); u[i * 3 + 2].set(p, p * .035, p * .02, apart); }
    }
  }
}

/**
 * Bright points: lamp heads, headlamps, tail lamps, signals. A quad that never gets smaller than a pixel and a half and dims to keep its energy,
 * so far lamps do not flicker and their streaks in the wet road stay steady.
 */
export class Glints {
  readonly mesh: Mesh; private a: InstancedBufferAttribute; private c: InstancedBufferAttribute; private g: InstancedBufferGeometry; private fixed = 0; /** The street lamps have changed and are not on the chip yet. */ private moved = false; private cap: number;
  constructor(cap = 3072) {
    this.cap = cap; const g = (this.g = new InstancedBufferGeometry()), q = new BufferGeometry(); void q;
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.c = new InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.a.setUsage(DynamicDrawUsage); this.c.setUsage(DynamicDrawUsage); g.setAttribute('iA', this.a); g.setAttribute('iC', this.c); g.instanceCount = 0;
    const m = new ShaderMaterial({
      uniforms: { uRes: U.uRes, uEmitK: U.uEmitK, uLampsOn: U.uLampsOn, uCam: U.uCam, uPass: U.uPass, uPlane: U.uPlane } as unknown as Record<string, IUniform>, /* plain addition that leaves alpha alone: three's additive mode would multiply by it */ blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 iA, iC; uniform vec2 uRes; uniform vec3 uCam; uniform float uLampsOn, uEmitK; uniform int uPass; varying vec2 q; varying vec3 c; void main(){ q=position.xy; vec4 v=viewMatrix*vec4(iA.xyz,1.); float d=length(iA.xyz-uCam); v.xyz*=1.-min(.35/d,.3);
        vec4 p=projectionMatrix*v; float px=iA.w*projectionMatrix[1][1]/max(p.w,.1)*uRes.y*.5; float mn=uPass==1?1.3:1.1; float s=max(px*1.25,mn); float k=min(1.,(px*px)/(s*s)*1.6); float near=iC.w>.5?smoothstep(5.,15.,d)*.94+.06*smoothstep(4.4,7.,d):smoothstep(9.,26.,d); if(iC.w>.5){ vec2 to=uCam.xz-iA.xz; near*=smoothstep(-.02,.22,dot(to/max(length(to),.01),vec2(sin(iC.w-1.),-cos(iC.w-1.)))); } /* a car's lamp is seen from the side it shines to */ /* close up the lamp itself shows, and a disc in front of it would look like one */
        c=iC.rgb*k*uEmitK*(iC.w>.5?1.:uLampsOn)*near; gl_Position=p; gl_Position.xy+=position.xy*s/uRes*2.*p.w; if(k*lumi(iC.rgb)<1e-4) gl_Position=vec4(2.,2.,2.,1.); }`.replace('void main', 'float lumi(vec3 c){return c.r+c.g+c.b;} void main'),
      fragmentShader: 'varying vec2 q; varying vec3 c; void main(){ float r=dot(q,q); if(r>1.) discard; float f=(1.-r); gl_FragColor=vec4(c*f*f*1.8,0.); }',
    });
    m.toneMapped = false; this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
  }
  dispose(): void { this.g.dispose(); (this.mesh.material as ShaderMaterial).dispose(); }
  setLamps(l: readonly LampRec[]): void {
    let n = 0; for (const x of l) { if (x.size <= 0 || n >= this.cap - 256) continue; const m = Math.max(x.r, x.g, x.b, 1e-3); this.a.setXYZW(n, x.x, x.y - .05, x.z, x.size); this.c.setXYZW(n, (x.r / m) * 26, (x.g / m) * 26, (x.b / m) * 26, 0); n++; }
    this.fixed = n; this.g.instanceCount = n; this.moved = true;
  }
  setVehicles(l: readonly VehicleLight[]): void {
    let n = this.fixed; const put = (x: number, y: number, z: number, s: number, r: number, g: number, b: number, way: number): void => { if (n < this.cap) { this.a.setXYZW(n, x, y, z, s); this.c.setXYZW(n, r, g, b, 1 + ((way % 6.28319) + 6.28319) % 6.28319); n++; } };
    for (const v of l) { const sx = Math.sin(v.heading), sz = -Math.cos(v.heading), rx = -sz, rz = sx, half = (v.length ?? 4.4) / 2 + .04, w = lampsApart(v); for (const e of w ? [-1, 1] : [0]) { if (v.head) put(v.x + sx * half + rx * w * e, v.y + .72, v.z + sz * half + rz * w * e, .07, 22, 17.5, 13.4, v.heading); if (v.brake) put(v.x - sx * half + rx * (w + .04) * e, v.y + .88, v.z - sz * half + rz * (w + .04) * e, .075, 9, .34, .16, v.heading + Math.PI); } }
    // The vehicles stand behind the lamps in one list. When a new street has brought lamps, all of it has to go: with the vehicles alone, headlamps and brake lights of a moment ago stay in the
    // places that are lamps now, and hang over the road, white and red, until the next street comes.
    const from = this.moved ? 0 : this.fixed; if (n !== this.g.instanceCount || n > from) { this.g.instanceCount = n; for (const b of [this.a, this.c]) { b.clearUpdateRanges(); b.addUpdateRange(from * 4, (n - from) * 4); b.needsUpdate = true; } this.moved = false; }
  }
}
export type { PerspectiveCamera };
