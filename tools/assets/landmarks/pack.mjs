// Raw kit GLB in, published GLB out: vertex order for the graphics chip, 2 mm positions, meshopt compression (the KHR extension with
// its second codec: a tenth smaller than EXT; three.js reads both).
// node pack.mjs raw.glb out.glb
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { read } from './glb.mjs';
await MeshoptEncoder.ready;
const EXT = 'KHR_meshopt_compression', [src, dst] = process.argv.slice(2);
const model = await read(src), old = model.json, chunks = [], doc = { asset: old.asset, scene: 0, scenes: old.scenes, nodes: old.nodes, meshes: [], materials: old.materials, accessors: [], bufferViews: [], extensionsUsed: [EXT, 'KHR_mesh_quantization'], extensionsRequired: [EXT, 'KHR_mesh_quantization'] };
let offset = 0, plain = 0;
const put = (raw, count, stride, mode, accessor, filter) => {
  const data = MeshoptEncoder.encodeGltfBuffer(raw, count, stride, mode, 1), pad = (4 - (data.length % 4)) % 4;
  doc.bufferViews.push({ buffer: 1, byteOffset: plain, byteLength: count * stride, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), target: mode === 'TRIANGLES' ? 34963 : 34962,
    extensions: { [EXT]: { buffer: 0, byteOffset: offset, byteLength: data.length, byteStride: stride, count, mode, ...(filter ? { filter } : {}) } } });
  chunks.push(Buffer.from(data), Buffer.alloc(pad)); offset += data.length + pad; plain += Math.ceil((count * stride) / 4) * 4;
  return doc.accessors.push({ bufferView: doc.bufferViews.length - 1, count, ...accessor }) - 1;
};
const bytes = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const bitsFor = (a, step) => { let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); return Math.min(24, Math.max(8, Math.ceil(Math.log2(Math.max(m, 1) / step)) + 1)); };
const byNode = new Map(model.nodes.map((n) => [n.name, n]));
for (const node of old.nodes) {
  if (node.mesh === undefined) continue;
  const primitives = byNode.get(node.name).prims.map((p) => {
    const count = p.position.length / 3, index = Uint32Array.from(p.index), [remap, used] = MeshoptEncoder.reorderMesh(index, true, true);   // index is rewritten in place
    const order = (a, n) => { const out = new Float32Array(used * n); for (let v = 0; v < count; v++) if (remap[v] !== 0xffffffff) for (let c = 0; c < n; c++) out[remap[v] * n + c] = a[v * n + c]; return out; };
    const P = order(p.position, 3), N = order(p.normal, 3), U = order(p.uv, 2), C = order(p.color, 4), N4 = new Float32Array(used * 4), C4 = new Uint8Array(used * 4);
    for (let v = 0; v < used; v++) { for (let c = 0; c < 3; c++) N4[v * 4 + c] = N[v * 3 + c]; for (let c = 0; c < 4; c++) C4[v * 4 + c] = Math.round(C[v * 4 + c] * 255); }
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.length; i++) { min[i % 3] = Math.min(min[i % 3], P[i]); max[i % 3] = Math.max(max[i % 3], P[i]); }
    return { material: old.meshes[node.mesh].primitives.find((q) => old.materials[q.material].name === p.material).material, attributes: {
      POSITION: put(MeshoptEncoder.encodeFilterExp(P, used, 12, bitsFor(P, 0.002), 'SharedComponent'), used, 12, 'ATTRIBUTES', { componentType: 5126, type: 'VEC3', min, max }, 'EXPONENTIAL'),
      NORMAL: put(MeshoptEncoder.encodeFilterOct(N4, used, 4, 8), used, 4, 'ATTRIBUTES', { componentType: 5120, normalized: true, type: 'VEC3' }, 'OCTAHEDRAL'),
      TEXCOORD_0: put(MeshoptEncoder.encodeFilterExp(U, used, 8, bitsFor(U, 0.005), 'SharedComponent'), used, 8, 'ATTRIBUTES', { componentType: 5126, type: 'VEC2' }, 'EXPONENTIAL'),
      COLOR_0: put(C4, used, 4, 'ATTRIBUTES', { componentType: 5121, normalized: true, type: 'VEC4' }),
    }, indices: put(used < 65536 ? bytes(Uint16Array.from(index)) : bytes(index), index.length, used < 65536 ? 2 : 4, 'TRIANGLES', { componentType: used < 65536 ? 5123 : 5125, type: 'SCALAR' }) };
  });
  doc.nodes[doc.nodes.indexOf(node)].mesh = doc.meshes.push({ primitives }) - 1;
}
doc.buffers = [{ byteLength: offset }, { byteLength: plain, extensions: { [EXT]: { fallback: true } } }];
const json = Buffer.from(JSON.stringify(doc)), head = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]), u32 = (...v) => Buffer.from(Uint32Array.from(v).buffer);
writeFileSync(dst, Buffer.concat([Buffer.from('glTF'), u32(2, 28 + head.length + offset, head.length), Buffer.from('JSON'), head, u32(offset), Buffer.from('BIN\0'), ...chunks]));
console.log(`${dst.split('/').slice(-4).join('/')}  ${((28 + head.length + offset) / 1024).toFixed(0)} KB`);
