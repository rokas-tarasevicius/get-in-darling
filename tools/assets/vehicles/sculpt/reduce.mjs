// Between the light bake and pack.mjs. Work on each finish at its own tolerance:
// normals on lacquer matter much more than normals on cloth. Never collapse
// lettering, lamp optics or a display. Keep the original pivot of every part.
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as simplify } from 'meshoptimizer/simplifier';
await simplify.ready;
const [, , input, output] = process.argv;
const src = readFileSync(input);
const end = 20 + src.readUInt32LE(12);
const gltf = JSON.parse(src.subarray(20, end));
const view = a => gltf.bufferViews[gltf.accessors[a].bufferView];
function read(a, Type) {
  const v = view(a);
  return new Type(src.buffer, src.byteOffset + end + 8 + v.byteOffset, v.byteLength / Type.BYTES_PER_ELEMENT);
}

function reduce(part, finish, p, indices) {
  // Fraction of faces to keep, maximum geometric error in metres, normal weight.
  const spec = finish === 'Paint' ? [.84, .0012, 1.5]
    : finish === 'Gap' ? [.38, .004, .15]
    : finish === 'Rubber' ? [.62, .002, .5]
    : finish !== 'Parts' || /^(Plate|RoofLight|BrakeHigh)/.test(part) ? null
    : part.startsWith('Wheel') ? [.41, .003, .35]
    : [.431, .004, .4];
  if (!spec) return indices;
  const [share, error, w] = spec;
  const [next] = simplify.simplifyWithAttributes(indices, read(p.POSITION, Float32Array), 3,
    read(p.NORMAL, Float32Array), 3, [w,w,w], null, Math.round(indices.length / 3 * share) * 3,
    error, ['ErrorAbsolute']);
  return next;
}

const chunks = [];
let offset = 0, total = 0;
function put(a, data, count) {
  const v = view(a);
  gltf.accessors[a].count = count;
  v.byteOffset = offset; v.byteLength = data.byteLength;
  chunks.push(data);
  offset += data.byteLength;
}
for (const mesh of gltf.meshes) for (const { attributes, indices, material } of mesh.primitives) {
  const name = gltf.materials[material].name;
  const ix = read(indices, Uint32Array);
  const out = reduce(mesh.name, name, attributes, ix);
  const [remap, count] = simplify.compactMesh(out);
  for (const a of Object.values(attributes)) {
    const old = read(a, Uint8Array), stride = view(a).byteStride;
    const data = Buffer.alloc(count * stride);
    for (let i = 0; i < remap.length; i++) if (remap[i] < count)
      data.set(old.subarray(i * stride, (i+1) * stride), remap[i] * stride);
    if (a === attributes.POSITION) {
      const xyz = new Float32Array(data.buffer, data.byteOffset, count * 3);
      const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
      for (let i = 0; i < xyz.length; i++) {
        min[i%3] = Math.min(min[i%3], xyz[i]); max[i%3] = Math.max(max[i%3], xyz[i]);
      }
      Object.assign(gltf.accessors[a], { min, max });
    }
    put(a, data, count);
  }
  put(indices, Buffer.from(out.buffer, out.byteOffset, out.byteLength), out.length);
  total += out.length / 3;
  if (ix.length > 3000) console.log(mesh.name, name, ix.length/3, out.length/3);
}
console.log('Cab triangles', total);
gltf.buffers[0].byteLength = offset;
const json = Buffer.from(JSON.stringify(gltf));
const header = Buffer.concat([json, Buffer.alloc(-json.length & 3, 32)]);
const word = value => { const b = Buffer.alloc(4); b.writeUInt32LE(value); return b; };
writeFileSync(output, Buffer.concat([src.subarray(0,8), word(28 + header.length + offset), word(header.length),
  Buffer.from('JSON'), header, word(offset), Buffer.from('BIN\0'), ...chunks]));
