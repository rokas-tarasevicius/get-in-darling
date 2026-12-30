// Five sixths of a landmark is its closest level, and that is only drawn within 62 metres of it. `npm run release` cuts each file in two, so that a visit fetches
// the closest level of what it comes close to and of nothing else: `<id>-far.glb` with `lod1` and `lod2`, `<id>-near.glb` with `lod0`. Nothing is packed anew: the packed
// pieces are copied as they are, so the two together are the one, to the last bit.
//   node tools/assets/landmarks/halves.mjs <folder models/landmarks of a site>        writes the halves there and takes the whole files away that nobody asks for
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKED = 'KHR_meshopt_compression', CLOSEST = 'lod0', even = (n, by = 4) => Math.ceil(n / by) * by;

export function openGlb(file) {
  if (file.toString('latin1', 0, 4) !== 'glTF' || file.readUInt32LE(4) !== 2) throw new Error('Not a .glb file'); const n = file.readUInt32LE(12), at = 20 + n;
  return { json: JSON.parse(file.toString('utf8', 20, at)), bin: file.subarray(at + 8, at + 8 + file.readUInt32LE(at)) };
}
/** The other way round. */
export function closeGlb(json, bin) {
  const text = Buffer.from(JSON.stringify(json)), head = Buffer.alloc(20), mid = Buffer.alloc(8), t = Buffer.concat([text, Buffer.alloc(even(text.length) - text.length, 32)]), b = Buffer.concat([bin, Buffer.alloc(even(bin.length) - bin.length)]);
  head.write('glTF', 0, 'latin1'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + t.length + b.length, 8); head.writeUInt32LE(t.length, 12); head.write('JSON', 16, 'latin1'); mid.writeUInt32LE(b.length, 0); mid.write('BIN\0', 4, 'latin1'); return Buffer.concat([head, t, mid, b]);
}
/** The same scene with only those of its first nodes that `keep` says yes to. The others stay as empty names. */
function only({ json, bin }, keep) {
  const j = structuredClone(json), nodes = [], meshes = [], materials = [], accessors = [], views = [], parts = [], put = (list, map, i, make) => { if (map.has(i)) return map.get(i); const at = list.length; map.set(i, at); list.push(null); list[at] = make(); return at; }, seen = { n: new Map(), m: new Map(), c: new Map(), a: new Map(), v: new Map() }; let size = 0, loose = 0;
  const view = (i) => put(views, seen.v, i, () => { const v = j.bufferViews[i], p = v.extensions?.[PACKED]; if (!p || p.buffer !== 0 || v.buffer !== 1) throw new Error('A landmark that is not packed as all the others are'); const own = bin.subarray(p.byteOffset ?? 0, (p.byteOffset ?? 0) + p.byteLength); p.byteOffset = size; size += even(own.length, 16); parts.push(own, Buffer.alloc(even(own.length, 16) - own.length)); v.byteOffset = loose; loose += even(v.byteLength, 16); return v; });
  const accessor = (i) => put(accessors, seen.a, i, () => { const a = j.accessors[i]; if (a.sparse) throw new Error('Sparse numbers'); if (a.bufferView !== undefined) a.bufferView = view(a.bufferView); return a; }), material = (i) => put(materials, seen.c, i, () => j.materials[i]);
  const mesh = (i) => put(meshes, seen.m, i, () => { const m = j.meshes[i]; for (const p of m.primitives) { if (p.targets) throw new Error('Moving shapes'); if (p.indices !== undefined) p.indices = accessor(p.indices); if (p.material !== undefined) p.material = material(p.material); for (const k of Object.keys(p.attributes)) p.attributes[k] = accessor(p.attributes[k]); } return m; });
  const node = (i, whole) => put(nodes, seen.n, i, () => { const o = j.nodes[i]; if (!whole) return { name: o.name }; if (o.mesh !== undefined) o.mesh = mesh(o.mesh); if (o.children) o.children = o.children.map((c) => node(c, true)); return o; });
  const roots = j.scenes[j.scene ?? 0].nodes.map((i) => node(i, keep(j.nodes[i].name))), buffers = [{ byteLength: size }, { ...j.buffers[1], byteLength: loose }];
  return closeGlb({ ...j, scenes: [{ ...j.scenes[j.scene ?? 0], nodes: roots }], scene: 0, nodes, meshes, materials, accessors, bufferViews: views, buffers }, Buffer.concat(parts));
}
/** The two halves of a landmark's file. */
export function halves(file) { const g = openGlb(file); if (g.json.images || g.json.animations || g.json.skins) throw new Error('Pictures, films or bones in a landmark'); return { far: only(g, (name) => name !== CLOSEST), near: only(g, (name) => name === CLOSEST) }; }

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const folder = process.argv[2], scenery = fileURLToPath(new URL('../../../src/view/city/setpieces', import.meta.url)), code = readdirSync(scenery).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(join(scenery, f), 'utf8')).join('\n'); let was = 0, far = 0, near = 0, count = 0, kept = 0;
  for (const f of readdirSync(folder).filter((x) => x.endsWith('.glb') && !/-(far|near)\.glb$/.test(x))) {
    const id = f.slice(0, -4), file = readFileSync(join(folder, f)), two = halves(file); writeFileSync(join(folder, `${id}-far.glb`), two.far); writeFileSync(join(folder, `${id}-near.glb`), two.near); was += file.length; far += two.far.length; near += two.near.length; count++;
    if (code.includes(`'${id}'`) || code.includes(`/${id}.glb`)) kept++; else rmSync(join(folder, f)); // a set piece brings its own whole one
  }
  const mb = (n) => (n / 1e6).toFixed(1); console.log(`${count} landmarks in two halves: ${mb(far)} MB for all of them from far off, ${mb(near)} MB for close by, ${mb(was)} MB before; ${kept} are kept whole as well`);
}
