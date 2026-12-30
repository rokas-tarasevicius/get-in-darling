// Keep the uncompressed file for Blender. The published GLB requires EXT_meshopt_compression.
// node pack.mjs [--fine] model.glb ...   --fine also reorders vertices and stores positions to .06 mm and normals
// as packed directions, which halves the file. The hero cab uses it.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
await MeshoptEncoder.ready;
const ext = 'EXT_meshopt_compression';
const word = value => { const b = Buffer.alloc(4); b.writeUInt32LE(value); return b; };
const args = process.argv.slice(2), fine = args[0] === '--fine' && !!args.shift();

/** Put each primitive's vertices in the order its triangles use them, so that neighbours compress against each other. */
function reorder(gltf, data) {
  const view = i => gltf.bufferViews[gltf.accessors[i].bufferView];
  for (const { primitives } of gltf.meshes) for (const p of primitives) {
    const iv = view(p.indices), at = data.byteOffset + iv.byteOffset;
    const index = new Uint32Array(data.buffer.slice(at, at + iv.byteLength));
    const [remap] = MeshoptEncoder.reorderMesh(index, true, true);
    data.set(new Uint8Array(index.buffer), iv.byteOffset);
    for (const a of Object.values(p.attributes)) {
      const v = view(a), old = data.slice(v.byteOffset, v.byteOffset + v.byteLength), s = v.byteStride;
      for (let i = 0; i < remap.length; i++) data.set(old.subarray(i*s, i*s + s), v.byteOffset + remap[i]*s);
    }
  }
}

for (const path of args) {
  const source = readFileSync(path);
  const end = 20 + source.readUInt32LE(12);
  const gltf = JSON.parse(source.subarray(20, end));
  const raw = new Uint8Array(source.subarray(end + 8));
  if (fine) reorder(gltf, raw);
  const role = new Map();
  for (const { primitives } of gltf.meshes) for (const p of primitives) for (const [k, a] of Object.entries(p.attributes)) {
    role.set(gltf.accessors[a].bufferView, { k, accessor: gltf.accessors[a], paint: gltf.materials[p.material].name === 'Paint' });
  }
  const chunks = [];
  let offset = 0;
  gltf.bufferViews.forEach((view, n) => {
    const mode = view.target === 34963 ? 'TRIANGLES' : 'ATTRIBUTES';
    let byteStride = view.byteStride ?? (mode === 'TRIANGLES' ? 4 : 12);
    if (mode === 'TRIANGLES') delete view.byteStride;
    const count = view.byteLength / byteStride;
    let bytes = raw.subarray(view.byteOffset, view.byteOffset + view.byteLength), filter;
    const use = role.get(n);
    if (fine && use && ['POSITION', 'TEXCOORD_0'].includes(use.k)) {
      bytes = MeshoptEncoder.encodeFilterExp(new Float32Array(bytes.slice().buffer), count, byteStride, 17, 'SharedComponent');
      filter = 'EXPONENTIAL';
    } else if (fine && use?.k === 'NORMAL') {
      const xyz = new Float32Array(bytes.slice().buffer), four = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) four.set(xyz.subarray(i*3, i*3 + 3), i*4);
      byteStride = 8;
      bytes = MeshoptEncoder.encodeFilterOct(four, count, byteStride, use.paint ? 15 : 11);
      filter = 'OCTAHEDRAL';
      Object.assign(use.accessor, { componentType: 5122, normalized: true });
      Object.assign(view, { byteStride, byteLength: count * byteStride });
    }
    const data = MeshoptEncoder.encodeGltfBuffer(bytes, count, byteStride, mode);
    view.buffer = 1;
    view.extensions = { [ext]: { buffer: 0, byteOffset: offset, byteLength: data.length, byteStride, count, mode, ...filter && { filter } } };
    const padding = Buffer.alloc((4 - data.length % 4) % 4);
    chunks.push(data, padding);
    offset += data.length + padding.length;
  });
  if (fine) {
    // the fallback buffer is never read, but its views must still lie inside it
    let at = 0;
    for (const view of gltf.bufferViews) { view.byteOffset = at; at += view.byteLength + 3 & ~3; }
    gltf.buffers[0].byteLength = at;
  }
  gltf.extensionsUsed = gltf.extensionsRequired = fine ? [ext, 'KHR_mesh_quantization'] : [ext];
  gltf.buffers[0].extensions = { [ext]: { fallback: true } };
  gltf.buffers.unshift({ byteLength: offset });
  const json = Buffer.from(JSON.stringify(gltf));
  const header = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
  writeFileSync('public/models/vehicles/' + basename(path), Buffer.concat([
    Buffer.from('glTF'), word(2), word(28 + header.length + offset), word(header.length),
    Buffer.from('JSON'), header, word(offset), Buffer.from('BIN\0'), ...chunks,
  ]));
}
