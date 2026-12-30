// 282 people and things that may sit in the cab lie in one file of 2 MB, and a visit carries four of them. `npm run release` gives each a file of its own, some 8 kB:
// `seats/<name>.glb`. `seats/driver.glb` is always needed and knows all the names. The numbers are the ones of the big file, to the last bit.
//   node tools/assets/people/seat-files.mjs <folder models/people of a site>        writes them there and takes `seats.glb` away
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { closeGlb, openGlb } from '../landmarks/halves.mjs';

const PACKED = 'EXT_meshopt_compression', even = (n) => Math.ceil(n / 4) * 4;

/** Name → its own file. */
export async function seatFiles(file) {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]); const { json: j, bin } = openGlb(file), ranges = j.nodes[0].extras.ranges, prim = j.meshes[0].primitives[0], names = Object.keys(ranges);
  if (Object.keys(prim.attributes).sort().join() !== 'COLOR_0,POSITION' || j.nodes.length !== 1 || j.images) throw new Error('The seats are packed in another way than this can cut');
  /** What lies in the file, still filtered, so that nothing is rounded a second time. */
  const raw = (a) => { const { bufferView, count } = j.accessors[a], p = j.bufferViews[bufferView].extensions[PACKED], out = new Uint8Array(p.count * p.byteStride); MeshoptDecoder.decodeGltfBuffer(out, p.count, p.byteStride, bin.subarray(p.byteOffset ?? 0, (p.byteOffset ?? 0) + p.byteLength), p.mode, 'NONE'); if (count !== p.count) throw new Error('Not as many as there should be'); return { p, out, a: j.accessors[a] }; };
  const place = raw(prim.attributes.POSITION), colour = raw(prim.attributes.COLOR_0), index = raw(prim.indices), faces = new Uint32Array(index.out.buffer), files = new Map();
  for (const name of names) {
    const [start, count, first, length] = ranges[name], parts = [], views = [], accessors = []; let at = 0, loose = 0;
    const put = (packed, size, n, rest, accessor, target) => { const bytes = Buffer.alloc(even(packed.length)); bytes.set(packed); parts.push(bytes); views.push({ buffer: 1, byteOffset: loose, byteLength: n * size, ...(rest.mode === 'ATTRIBUTES' ? { byteStride: size } : {}), target, extensions: { [PACKED]: { buffer: 0, byteOffset: at, byteLength: packed.length, byteStride: size, count: n, ...rest } } }); accessors.push({ ...accessor, bufferView: views.length - 1, count: n }); at += bytes.length; loose += even(n * size); };
    const rows = ({ out, p }) => out.slice(start * p.byteStride, (start + count) * p.byteStride), spots = rows(place), seen = spots.slice(); MeshoptDecoder.decodeGltfBuffer(seen, count, place.p.byteStride, MeshoptEncoder.encodeVertexBuffer(spots, count, place.p.byteStride), 'ATTRIBUTES', place.p.filter ?? 'NONE'); const xyz = new Float32Array(seen.buffer), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < xyz.length; i++) { min[i % 3] = Math.min(min[i % 3], xyz[i]); max[i % 3] = Math.max(max[i % 3], xyz[i]); }
    for (const [g, extra] of [[place, { min, max }], [colour, {}]]) put(MeshoptEncoder.encodeVertexBuffer(rows(g), count, g.p.byteStride), g.p.byteStride, count, { mode: 'ATTRIBUTES', ...(g.p.filter ? { filter: g.p.filter } : {}) }, { ...g.a, ...extra }, 34962);
    const own = faces.slice(first, first + length).map((i) => i - start); if (own.some((i) => i >= count)) throw new Error(`${name} borrows from somebody else`); put(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(own.buffer), length, 4), 4, length, { mode: 'TRIANGLES' }, { ...index.a, componentType: 5125 }, 34963);
    files.set(name, closeGlb({ asset: j.asset, extensionsUsed: [PACKED], extensionsRequired: [PACKED], scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, ...(name === 'driver' ? { extras: { names } } : {}) }], meshes: [{ primitives: [{ attributes: { POSITION: 0, COLOR_0: 1 }, indices: 2, mode: 4 }] }], accessors, bufferViews: views, buffers: [{ byteLength: at }, { byteLength: loose, extensions: { [PACKED]: { fallback: true } } }] }, Buffer.concat(parts)));
  }
  return files;
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const folder = process.argv[2], from = join(folder, 'seats.glb'), file = readFileSync(from), files = await seatFiles(file); let all = 0, most = 0; mkdirSync(join(folder, 'seats'), { recursive: true });
  for (const [name, f] of files) { writeFileSync(join(folder, 'seats', `${name}.glb`), f); all += f.length; most = Math.max(most, f.length); } rmSync(from);
  console.log(`${files.size} seated people and things in files of their own: ${(all / files.size / 1e3).toFixed(1)} kB each, at most ${(most / 1e3).toFixed(1)}, instead of ${(file.length / 1e6).toFixed(1)} MB in one`);
}
