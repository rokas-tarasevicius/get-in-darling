// Reads a landmark GLB, packed or raw, into plain float arrays in the model's own frame (+x east, +y up, -z north).
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'meshoptimizer/decoder';

const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const TYPE = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const UNIT = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

export async function read(path) {
  await MeshoptDecoder.ready;
  const file = readFileSync(path), end = 20 + file.readUInt32LE(12), json = JSON.parse(file.subarray(20, end)), bin = file.subarray(end + 8);
  const views = json.bufferViews.map((v) => {
    const z = v.extensions?.EXT_meshopt_compression ?? v.extensions?.KHR_meshopt_compression;
    if (!z) return { bytes: bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), stride: v.byteStride };
    const out = new Uint8Array(z.count * z.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, z.count, z.byteStride, bin.subarray(z.byteOffset ?? 0, (z.byteOffset ?? 0) + z.byteLength), z.mode, z.filter);
    return { bytes: out, stride: z.mode === 'ATTRIBUTES' ? z.byteStride : undefined };
  });
  const accessor = (i) => {
    if (i === undefined) return null;
    const a = json.accessors[i], v = views[a.bufferView], T = TYPE[a.componentType], n = SIZE[a.type], stride = v.stride ?? n * T.BYTES_PER_ELEMENT;
    const copy = new Uint8Array(v.bytes).buffer, dv = new T(copy, 0, Math.floor(copy.byteLength / T.BYTES_PER_ELEMENT)), step = stride / T.BYTES_PER_ELEMENT, off = (a.byteOffset ?? 0) / T.BYTES_PER_ELEMENT;
    const out = a.componentType === 5125 || (n === 1 && !a.normalized) ? new Uint32Array(a.count * n) : new Float32Array(a.count * n), k = a.normalized ? 1 / UNIT[a.componentType] : 1;
    for (let r = 0; r < a.count; r++) for (let c = 0; c < n; c++) out[r * n + c] = dv[off + r * step + c] * k;
    return out;
  };
  const nodes = [];
  const walk = (i, parent, m) => {
    const n = json.nodes[i], q = n.rotation ?? [0, 0, 0, 1], t = n.translation ?? [0, 0, 0], s = n.scale ?? [1, 1, 1], [x, y, z, w] = q;
    const R = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
    const L = [R[0] * s[0], R[1] * s[1], R[2] * s[2], t[0], R[3] * s[0], R[4] * s[1], R[5] * s[2], t[1], R[6] * s[0], R[7] * s[1], R[8] * s[2], t[2]];
    const g = m ? [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => m[r * 4] * L[c] + m[r * 4 + 1] * L[4 + c] + m[r * 4 + 2] * L[8 + c] + (c === 3 ? m[r * 4 + 3] : 0))) : L;
    const prims = n.mesh === undefined ? [] : json.meshes[n.mesh].primitives.map((p) => ({
      material: json.materials?.[p.material]?.name ?? '', index: accessor(p.indices), position: accessor(p.attributes.POSITION), normal: accessor(p.attributes.NORMAL),
      uv: accessor(p.attributes.TEXCOORD_0), color: accessor(p.attributes.COLOR_0), extra: Object.keys(p.attributes).filter((k) => !['POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0'].includes(k)), mode: p.mode ?? 4,
    }));
    nodes.push({ name: n.name, parent, matrix: g, moved: !!(n.translation || n.rotation || n.scale || n.matrix), scaled: !!(n.scale || n.matrix), prims });
    for (const c of n.children ?? []) walk(c, n.name, g);
  };
  for (const i of json.scenes[json.scene ?? 0].nodes) walk(i, null, null);
  return { json, nodes, bytes: file.length };
}

/** All triangles of a level, moving parts included, as one soup in the model's frame. */
export function soup(model, level) {
  const list = model.nodes.filter((n) => n.name === level || n.parent === level), tris = list.reduce((s, n) => s + n.prims.reduce((q, p) => q + p.index.length / 3, 0), 0);
  const P = new Float32Array(tris * 9), N = new Float32Array(tris * 9), U = new Float32Array(tris * 6), C = new Float32Array(tris * 12), M = new Uint8Array(tris), W = new Uint8Array(tris), names = [];
  let t = 0;
  for (const n of list) for (const p of n.prims) {
    const m = n.matrix; let id = names.indexOf(p.material); if (id < 0) id = names.push(p.material) - 1;
    for (let i = 0; i < p.index.length; i += 3, t++) {
      M[t] = id; W[t] = n.name === level ? 0 : 1;
      for (let c = 0; c < 3; c++) {
        const v = p.index[i + c], [x, y, z] = [p.position[v * 3], p.position[v * 3 + 1], p.position[v * 3 + 2]], o = t * 9 + c * 3;
        for (let r = 0; r < 3; r++) P[o + r] = m[r * 4] * x + m[r * 4 + 1] * y + m[r * 4 + 2] * z + m[r * 4 + 3];
        if (p.normal) for (let r = 0; r < 3; r++) N[o + r] = m[r * 4] * p.normal[v * 3] + m[r * 4 + 1] * p.normal[v * 3 + 1] + m[r * 4 + 2] * p.normal[v * 3 + 2];
        if (p.uv) { U[t * 6 + c * 2] = p.uv[v * 2]; U[t * 6 + c * 2 + 1] = p.uv[v * 2 + 1]; }
        if (p.color) for (let r = 0; r < 4; r++) C[t * 12 + c * 4 + r] = p.color[v * 4 + r];
      }
    }
  }
  return { count: tris, P, N, U, C, M, moving: W, names };
}
