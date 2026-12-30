// node tools/assets/people/seats.mjs
// Pack all the seated silhouettes into one meshopt GLB. A single accessor per
// channel avoids hundreds of JS meshes, file requests and draw submissions.
import { writeFileSync } from 'node:fs';
import { MeshoptEncoder as enc } from 'meshoptimizer/encoder';
import { devServer, withChrome } from '../../../scripts/chrome.mjs';
await enc.ready;
const server = await devServer();
const positions = [],
  colours = [],
  indices = [],
  ranges = {};
try {
  await withChrome({ width: 256, height: 256 }, async (page, { problems }) => {
    await page.route('**/bake.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }));
    await page.goto(server.url + 'bake.html');
    const shots = await page.evaluate(async () => {
      window.__bl = await import('/tools/assets/people/seat-pose.mjs');
      return window.__bl.roster();
    });
    for (const shot of shots) {
      const mesh = await page.evaluate((s) => window.__bl.make(s), shot);
      const { key } = mesh;
      if (!mesh.indices.length || key in ranges || !mesh.positions.every(Number.isFinite))
        throw Error('Invalid pose ' + key);
      const start = positions.length / 3;
      const index = Uint32Array.from(mesh.indices);
      const [remap, count] = enc.reorderMesh(index, true, true);
      ranges[key] = [start, count, indices.length, index.length];
      for (const v of index) indices.push(start + v);
      for (let i = 0; i < count; i++) {
        const dst = start + remap[i];
        for (let c = 0; c < 3; c++) {
          positions[dst * 3 + c] = mesh.positions[3 * i + c];
          colours[dst * 4 + c] = Math.round(255 * Math.min(1, mesh.colours[4 * i + c]));
        }
        colours[dst * 4 + 3] = mesh.colours[4 * i + 3];
      }
      if (Object.keys(ranges).length % 50 === 0) console.log(Object.keys(ranges).length, 'seated');
    }
    const faces = await page.evaluate(() => window.__bl.faces());
    writeFileSync('public/models/people/seats.webp', Buffer.from(faces, 'base64'));
    if (problems.length) throw Error(problems.join('\n'));
  });
} finally {
  await server.stop();
}
const ext = 'EXT_meshopt_compression',
  chunks = [],
  bufferViews = [],
  accessors = [];
let raw = 0,
  size = 0;
function put(data, stride, accessor, filter) {
  const mode = accessor.type === 'SCALAR' ? 'TRIANGLES' : 'ATTRIBUTES';
  const count = data.byteLength / stride;
  const bytes = enc.encodeGltfBuffer(data, count, stride, mode);
  const pad = Buffer.alloc(-bytes.length & 3);
  accessors.push({ bufferView: bufferViews.length, count, ...accessor });
  bufferViews.push({
    buffer: 1,
    byteOffset: raw,
    byteLength: data.byteLength,
    ...(mode === 'ATTRIBUTES' && { byteStride: stride }),
    target: mode === 'TRIANGLES' ? 34963 : 34962,
    extensions: {
      [ext]: { buffer: 0, byteOffset: size, byteLength: bytes.length, byteStride: stride, count, mode, filter },
    },
  });
  chunks.push(bytes, pad);
  size += bytes.length + pad.length;
  raw += data.byteLength;
}
const min = [Infinity, Infinity, Infinity],
  max = [-Infinity, -Infinity, -Infinity];
const packed = enc.encodeFilterExp(Float32Array.from(positions), positions.length / 3, 12, 12, 'SharedComponent');
for (const [i, v] of positions.entries()) {
  min[i % 3] = Math.min(min[i % 3], v);
  max[i % 3] = Math.max(max[i % 3], v);
}
put(packed, 12, { type: 'VEC3', componentType: 5126, min, max }, 'EXPONENTIAL');
put(Uint8Array.from(colours), 4, { type: 'VEC4', componentType: 5121, normalized: true });
put(new Uint8Array(Uint32Array.from(indices).buffer), 4, { type: 'SCALAR', componentType: 5125 });
const doc = {
  asset: { version: '2.0' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0, extras: { ranges } }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0, COLOR_0: 1 }, indices: 2 }] }],
  buffers: [{ byteLength: size }, { byteLength: raw, extensions: { [ext]: { fallback: true } } }],
  extensionsRequired: [ext],
  extensionsUsed: [ext],
  bufferViews,
  accessors,
};
const json = Buffer.from(JSON.stringify(doc)),
  header = Buffer.concat([json, Buffer.alloc(-json.length & 3, 32)]);
function word(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
}
const glb = Buffer.concat([
  Buffer.from('glTF'),
  word(2),
  word(28 + header.length + size),
  word(header.length),
  Buffer.from('JSON'),
  header,
  word(size),
  Buffer.from('BIN\0'),
  ...chunks,
]);
console.log(Object.keys(ranges).length, 'poses,', indices.length / 3, 'triangles,', glb.length, 'bytes');
writeFileSync('public/models/people/seats.glb', glb);
