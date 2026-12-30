// Order, quantise and compress a raw GLB from geometry.py. The published file requires EXT_meshopt_compression.
// Uncompressed geometry stays in data/work/fleet/raw for the medium LOD pass.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { MeshoptEncoder as M } from 'meshoptimizer/encoder';
await M.ready;
const ext = 'EXT_meshopt_compression';
const word = (value) => { const b = Buffer.alloc(4); b.writeUInt32LE(value); return b; };
const pad = (b, fill = 0) => Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4, fill)]);
for (const path of process.argv.slice(2)) {
  const source = readFileSync(path), end = 20 + source.readUInt32LE(12), g = JSON.parse(source.subarray(20, end));
  const read = (i, T) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], o = end + 8 + v.byteOffset; return new T(source.buffer.slice(source.byteOffset + o, source.byteOffset + o + v.byteLength)); };
  const accessors = [], views = [], chunks = []; let offset = 0, loose = 0;
  const push = (data, count, byteStride, mode, filter, accessor) => {
    const d = M.encodeGltfBuffer(data, count, byteStride, mode);
    views.push({ buffer: 1, byteOffset: loose, byteLength: count * byteStride, ...(mode === 'ATTRIBUTES' ? { byteStride, target: 34962 } : { target: 34963 }),
      extensions: { [ext]: { buffer: 0, byteOffset: offset, byteLength: d.length, byteStride, count, mode, ...(filter && { filter }) } } });
    const c = pad(Buffer.from(d)); chunks.push(c); offset += c.length; loose += (count * byteStride + 3) & ~3;
    accessors.push({ bufferView: views.length - 1, count, ...accessor }); return accessors.length - 1;
  };
  for (const mesh of g.meshes) for (const p of mesh.primitives) {
    const index = read(p.indices, Uint32Array), [remap, count] = M.reorderMesh(index, true, true);
    const move = (a, n) => { const out = new Float32Array(count * n); for (let i = 0; i < remap.length; i++) if (remap[i] < count) for (let k = 0; k < n; k++) out[remap[i] * n + k] = a[i * n + k]; return out; };
    const pos = move(read(p.attributes.POSITION, Float32Array), 3), raw = move(read(p.attributes.NORMAL, Float32Array), 3);
    const at = {}, low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    // Tenth-of-a-millimetre positions are plenty; bounds must match what the decoder returns.
    const q = M.encodeFilterExp(pos, count, 12, 15, 'SharedVector');
    const back = new Int32Array(q.buffer, q.byteOffset, count * 3);
    for (let i = 0; i < count * 3; i++) { const e = back[i] >> 24, m = (back[i] << 8) >> 8, v = m * 2 ** e; low[i % 3] = Math.min(low[i % 3], v); high[i % 3] = Math.max(high[i % 3], v); }
    at.POSITION = push(q, count, 12, 'ATTRIBUTES', 'EXPONENTIAL', { componentType: 5126, type: 'VEC3', min: low, max: high });
    const four = new Float32Array(count * 4); for (let i = 0; i < count; i++) four.set(raw.subarray(3 * i, 3 * i + 3), 4 * i);
    at.NORMAL = push(M.encodeFilterOct(four, count, 8, 11), count, 8, 'ATTRIBUTES', 'OCTAHEDRAL', { componentType: 5122, normalized: true, type: 'VEC3' });
    if (p.attributes._AO !== undefined) {
      const ao = move(read(p.attributes._AO, Float32Array), 1), bytes = new Uint8Array(count * 4); for (let i = 0; i < count; i++) bytes[4 * i] = Math.round(ao[i] * 255);
      at._AO = push(bytes, count, 4, 'ATTRIBUTES', undefined, { componentType: 5121, normalized: true, type: 'SCALAR' });
    }
    const small = count < 65536, ix = small ? Uint16Array.from(index) : index;
    p.attributes = at; p.indices = push(new Uint8Array(ix.buffer), ix.length, small ? 2 : 4, 'TRIANGLES', undefined, { componentType: small ? 5123 : 5125, type: 'SCALAR' });
  }
  g.accessors = accessors; g.bufferViews = views;
  g.extensionsRequired = [ext, 'KHR_mesh_quantization'];
  g.extensionsUsed = [...new Set([...g.extensionsRequired, ...(g.materials ?? []).flatMap((m) => Object.keys(m.extensions ?? {}))])];
  g.buffers = [{ byteLength: offset }, { byteLength: loose, extensions: { [ext]: { fallback: true } } }];
  const header = pad(Buffer.from(JSON.stringify(g)), 32);
  writeFileSync(join(process.env.FLEET_OUT || 'public/models/vehicles', basename(path)), Buffer.concat([
    Buffer.from('glTF'), word(2), word(28 + header.length + offset), word(header.length), Buffer.from('JSON'), header, word(offset), Buffer.from('BIN\0'), ...chunks,
  ]));
}
