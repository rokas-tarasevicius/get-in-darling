/** Boats as the game draws them, from the models of `tools/assets/river/make.sh`:
 *    node tools/run.mjs tools/river/pack.ts [name …]
 *  reads tools/assets/river/glb/*.glb and writes public/models/river/*.bin (read by `src/view/river/shape.ts`). Joining the parts of a model took the browser up to a tenth of a second for one boat, in the middle of a drive. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { BufferAttribute, BufferGeometry, Color, Matrix4, Mesh, Vector3, type MeshStandardMaterial, type Object3D } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MAGIC, type Level } from '../../src/view/river/shape';

/** Finishes of `tools/assets/river/boatkit.py`: a number for the shader, colour where the model leaves it open, roughness, metal. */
const FINISH: Record<string, readonly [code: number, colour: number | null, rough: number, metal: number]> = {
  gloss: [0, null, 0.36, 0], matt: [0, null, 0.78, 0], deck: [0, null, 0.86, 0], cloth: [0, null, 0.9, 0], sail: [0, null, 0.95, 0], wood: [0, 0x6e4a2b, 0.6, 0], rubber: [0, 0x18191a, 0.85, 0], steel: [0, 0x9a9ea3, 0.42, 0.7], chrome: [0, 0xc9cdd0, 0.24, 0.85], rope: [0, 0x8a7a5c, 0.9, 0],
  accent: [1, 0xffffff, 0.34, 0], accent2: [2, 0xffffff, 0.4, 0], glass: [3, 0x10161a, 0.07, 0], skylight: [4, 0x2a363c, 0.06, 0.1], lamp: [5, null, 0.4, 0], strip: [6, 0xfff0d8, 0.5, 0], disco: [7, 0x30343a, 0.4, 0], blue: [8, 0x1430a0, 0.2, 0], person: [9, null, 0.85, 0], oar: [10, 0xe9e6dc, 0.5, 0],
};
const paint = new Color(), v = new Vector3();

/** One level of a model as a single mesh: colour with openness to the sky, and in `fin` the finish, roughness, metal and the number of a window. */
function bake(root: Object3D): BufferGeometry {
  const parts: { g: BufferGeometry; m: Matrix4; name: string }[] = []; let nv = 0, ni = 0; root.updateMatrixWorld(true);
  root.traverse((o) => { if (o instanceof Mesh) { parts.push({ g: o.geometry as BufferGeometry, m: o.matrixWorld, name: (o.material as MeshStandardMaterial).name }); nv += (o.geometry as BufferGeometry).attributes.position.count; ni += (o.geometry as BufferGeometry).index!.count; } });
  const pos = new Float32Array(nv * 3), nrm = new Int8Array(nv * 4), col = new Uint8Array(nv * 4), fin = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
  for (const { g, m, name } of parts) {
    const [code, colour, rough, metal] = FINISH[name] ?? FINISH.matt, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, I = g.index!; if (colour !== null) paint.setHex(colour);
    for (let i = 0; i < I.count; i++) idx[b++] = I.getX(i) + a;
    for (let i = 0; i < P.count; i++, a++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(pos, a * 3); v.fromBufferAttribute(N, i).transformDirection(m); nrm[a * 4] = v.x * 127; nrm[a * 4 + 1] = v.y * 127; nrm[a * 4 + 2] = v.z * 127;
      const own = colour === null, r = own ? C.getX(i) : paint.r, q = own ? C.getY(i) : paint.g, s = own ? C.getZ(i) : paint.b, root2 = code === 9 ? (x: number): number => x : Math.sqrt; // dark colours need the steps
      col[a * 4] = root2(r) * 255 + 0.5; col[a * 4 + 1] = root2(q) * 255 + 0.5; col[a * 4 + 2] = root2(s) * 255 + 0.5; col[a * 4 + 3] = C.getW(i) * 255; fin[a * 4] = code; fin[a * 4 + 1] = rough * 255; fin[a * 4 + 2] = metal * 255; fin[a * 4 + 3] = code === 3 ? (((Math.floor(v.x) * 73 + Math.floor(P.getY(i) * 1.3) * 151 + Math.floor(P.getZ(i) / 1.4) * 37) % 255) + 255) % 255 : 0;
    }
  }
  const out = new BufferGeometry(); out.setIndex(new BufferAttribute(idx, 1)); out.setAttribute('position', new BufferAttribute(pos, 3)); out.setAttribute('normal', new BufferAttribute(nrm, 4, true)); out.setAttribute('shade', new BufferAttribute(col, 4, true)); out.setAttribute('fin', new BufferAttribute(fin, 4)); out.computeBoundingSphere(); return out;
}

const FROM = 'tools/assets/river/glb', TO = 'public/models/river', asked = process.argv.slice(2); await MeshoptEncoder.ready;
for (const f of readdirSync(FROM).filter((n) => n.endsWith('.glb')).sort()) {
  const name = f.slice(0, -4); if (asked.length && !asked.includes(name)) continue; const b = readFileSync(`${FROM}/${f}`), { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '');
  const blocks: Uint8Array[] = []; let end = 0; const put = (a: ArrayBufferView, count: number, size: number, mode = 'ATTRIBUTES'): [number, number] => { const e = MeshoptEncoder.encodeGltfBuffer(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), count, size, mode), from = end; blocks.push(e); end += e.length; return [from, e.length]; };
  const levels = [0, 1, 2].map((i): Level => {
    const g = bake(scene.getObjectByName(`lod${i}`)!), P = g.attributes.position.array as Float32Array, n = P.length / 3, I = g.index!; g.computeBoundingBox(); const { min, max } = g.boundingBox!, low = min.toArray(), step = max.toArray().map((v, k) => (v - low[k]) / 65535 || 1e-6), q = new Uint16Array(n * 4); for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) q[v * 4 + k] = Math.round((P[v * 3 + k] - low[k]) / step[k]);
    const wide = (I.array as Uint16Array).BYTES_PER_ELEMENT as 2 | 4, s = g.boundingSphere!; return { vertices: n, indices: I.count, wide, low, step, ball: [...s.center.toArray(), s.radius], at: put(q, n, 8), normal: put(g.attributes.normal.array as Int8Array, n, 4), shade: put(g.attributes.shade.array as Uint8Array, n, 4), fin: put(g.attributes.fin.array as Uint8Array, n, 4), index: put(I.array as Uint16Array, I.count, wide, 'TRIANGLES') };
  });
  const head = new TextEncoder().encode(JSON.stringify(levels)); writeFileSync(`${TO}/${name}.bin`, Buffer.concat([new Uint8Array(new Uint32Array([MAGIC, head.length]).buffer), head, ...blocks])); console.log(name.padEnd(12), levels.map((l) => l.vertices).join(' '), `${((8 + head.length + end) / 1024).toFixed(0)} kB, was ${(b.length / 1024).toFixed(0)}`);
}
