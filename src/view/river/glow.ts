import { AddEquation, BufferAttribute, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, ShaderMaterial, ZeroFactor, type IUniform } from 'three';
import { U } from '../core/shared';
import { streakMaterial } from './water';

/** Lights on the river: each a spark that never gets smaller than a pixel, and its column in the water. */
export class Glow {
  readonly sparks: Mesh; readonly streaks: Mesh; private a: InstancedBufferAttribute[]; private g: InstancedBufferGeometry[]; private n = [0, 0]; private fixed = 0; private moved = false;
  constructor(private readonly most = 720) {
    const quad = (pos: number[]): InstancedBufferGeometry => { const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; return g; }; this.g = [quad([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), quad([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0])];
    this.a = this.g.flatMap((g) => ['iA', 'iC'].map((name) => { const a = new InstancedBufferAttribute(new Float32Array(most * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; })); this.a[3].onUpload(() => { this.moved = false; }); // until the chip has the new shore lamps, every picture sends them again
    const m = new ShaderMaterial({ name: 'river-sparks', uniforms: { uRes: U.uRes, uEmitK: U.uEmitK, uLampsOn: U.uLampsOn, uCam: U.uCam, uPass: U.uPass } as unknown as Record<string, IUniform>, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
      vertexShader: `attribute vec4 iA, iC; uniform vec2 uRes; uniform vec3 uCam; uniform float uLampsOn, uEmitK; uniform int uPass; varying vec2 q; varying vec3 c; void main(){ q=position.xy; vec4 v=viewMatrix*vec4(iA.xyz,1.); float d=length(iA.xyz-uCam); v.xyz*=1.-min(.5/d,.3); vec4 p=projectionMatrix*v; float px=iA.w*projectionMatrix[1][1]/max(p.w,.1)*uRes.y*.5, s=max(px*1.3,1.15), k=min(1.,(px*px)/(s*s)*2.4+.05); c=iC.rgb*k*uEmitK*uLampsOn*smoothstep(3.,14.,d); gl_Position=p; gl_Position.xy+=position.xy*s/uRes*2.*p.w; if(uPass!=0||uLampsOn<.02) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: 'varying vec2 q; varying vec3 c; void main(){ float r=dot(q,q); if(r>1.) discard; float f=1.-r; gl_FragColor=vec4(c*f*f*1.8,0.); }' }); m.toneMapped = false;
    this.sparks = new Mesh(this.g[0], m); this.streaks = new Mesh(this.g[1], streakMaterial()); for (const o of [this.sparks, this.streaks]) { o.frustumCulled = false; o.name = 'river-glow'; } this.sparks.renderOrder = 21; this.streaks.renderOrder = 3;
  }
  /** Lamps that stay where they are: only their columns, the city draws the lamps. */
  shore(l: readonly { x: number; y: number; z: number; r: number; g: number; b: number }[]): void { this.n[1] = 0; for (const p of l) this.column(p.x, p.y, p.z, p.r, p.g, p.b, 1); this.fixed = this.n[1]; this.moved = true; }
  begin(): void { this.n[0] = 0; this.n[1] = this.fixed; }
  private column(x: number, y: number, z: number, r: number, g: number, b: number, k: number): void { const i = this.n[1]; if (i >= this.most) return; this.n[1]++; this.a[2].setXYZW(i, x, y, z, k); this.a[3].setXYZW(i, r, g, b, 0); }
  /** `size` in metres, `k` how bright. */
  add(x: number, y: number, z: number, r: number, g: number, b: number, size: number, k: number, water = true): void { const i = this.n[0]; if (i < this.most) { this.n[0]++; this.a[0].setXYZW(i, x, y, z, size); this.a[1].setXYZW(i, r * k, g * k, b * k, 0); } if (water) this.column(x, y, z, r * k * 3, g * k * 3, b * k * 3, 1); }
  finish(): void { this.g.forEach((g, q) => { g.instanceCount = this.n[q]; const from = q && !this.moved ? this.fixed : 0, n = this.n[q] - from; if (n > 0) for (const a of [this.a[q * 2], this.a[q * 2 + 1]]) { a.clearUpdateRanges(); a.addUpdateRange(from * 4, n * 4); a.needsUpdate = true; } }); this.sparks.visible = this.n[0] > 0; this.streaks.visible = this.n[1] > 0; }
  dispose(): void { for (const o of [this.sparks, this.streaks]) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); } }
}
