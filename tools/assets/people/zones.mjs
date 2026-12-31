// Unfolds the bodies in a folder for zones.py: node tools/assets/people/zones.mjs <folder with .glb> <folder for .json>. Positions, places in the photograph, bones and triangles.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const [from, to] = process.argv.slice(2), WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, KIND = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, MOST = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
await MeshoptDecoder.ready;
for (const f of readdirSync(from).filter((f) => /^[a-z0-9]+\.glb$/.test(f) && f !== 'seats.glb')) {
  const b = readFileSync(join(from, f)), n = b.readUInt32LE(12), d = JSON.parse(b.toString('utf8', 20, 20 + n)), bin = b.subarray(28 + n), views = [];
  const view = (i) => {
    if (views[i]) return views[i]; const v = d.bufferViews[i], x = v.extensions?.EXT_meshopt_compression; if (!x) return (views[i] = { data: new Uint8Array(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)), stride: v.byteStride });
    const out = new Uint8Array(x.count * x.byteStride); MeshoptDecoder.decodeGltfBuffer(out, x.count, x.byteStride, bin.subarray(x.byteOffset ?? 0, (x.byteOffset ?? 0) + x.byteLength), x.mode, x.filter); return (views[i] = { data: out, stride: x.byteStride });
  };
  const read = (i) => { const a = d.accessors[i], v = view(a.bufferView), k = WIDE[a.type], A = KIND[a.componentType], step = v.stride || k * A.BYTES_PER_ELEMENT, most = a.normalized ? MOST[a.componentType] : 1, out = []; for (let j = 0; j < a.count; j++) { const at = v.data.byteOffset + (a.byteOffset ?? 0) + j * step; for (const x of new A(v.data.buffer.slice(at, at + k * A.BYTES_PER_ELEMENT))) out.push(+(x / most).toFixed(5)); } return out; };
  const p = d.meshes.find((m) => m.name === 'body').primitives[0]; writeFileSync(join(to, f.replace('.glb', '.json')), JSON.stringify({ bones: d.skins[0].joints.map((j) => d.nodes[j].name), pos: read(p.attributes.POSITION), uv: read(p.attributes.TEXCOORD_0), j: read(p.attributes.JOINTS_0), w: read(p.attributes.WEIGHTS_0), i: read(p.indices) }));
}
