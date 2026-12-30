// Standalone offline dependencies. See README.md for the pinned versions.
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { MeshoptEncoder } from 'meshoptimizer';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';

await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, EXTTextureWebP])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

for (const file of process.argv.slice(2)) {
  const dir = dirname(file);
  const { bones, meshes } = JSON.parse(readFileSync(file, 'utf8'));
  const doc = new Document();
  doc.createExtension(EXTTextureWebP).setRequired(true);
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const buf = doc.createBuffer(),
    scene = doc.createScene();
  const attr = (type, data, ArrayType = Float32Array) =>
    doc.createAccessor().setType(type).setArray(new ArrayType(data)).setBuffer(buf);
  const skin = doc.createSkin(),
    nodes = {},
    inv = [];
  for (const [name, [parent, p]] of Object.entries(bones)) {
    const node = doc.createNode(name).setTranslation(p.map((c, i) => c - (bones[parent]?.[1][i] ?? 0)));
    (nodes[parent] ?? scene).addChild(node);
    nodes[name] = node;
    skin.addJoint(node);
    inv.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1);
  }
  skin.setInverseBindMatrices(attr('MAT4', inv));
  for (const { part, data, indices, morphs } of meshes) {
    const src = readdirSync(dir).find(
      (n) => n.toLowerCase().includes('_' + (part === 'glasses' ? 'glasses_opacity' : part) + '_color') && n.endsWith('.tga')
    );
    if (!src) throw new Error(dir + ' missing ' + part);
    const size = part === 'head' ? 1024 : part === 'body' ? 768 : 512;
    const bytes = execFileSync('magick', [
      join(dir, src),
      '-resize',
      size + 'x' + size + '>',
      '-quality',
      part === 'head' ? '89' : '82',
      'webp:-',
    ]);
    const texture = doc.createTexture().setMimeType('image/webp').setImage(bytes);
    const material = doc
      .createMaterial(part)
      .setMetallicFactor(0)
      .setRoughnessFactor(part === 'head' ? 0.62 : 0.84)
      .setBaseColorTexture(texture);
    if (part.includes('opacity') || part === 'glasses') material.setDoubleSided(true).setAlphaMode('MASK').setAlphaCutoff(0.38);
    const prim = doc
      .createPrimitive()
      .setIndices(attr('SCALAR', indices, Uint16Array))
      .setMaterial(material);
    for (const [key, a] of Object.entries(data)) {
      const type = { TEXCOORD_0: 'VEC2', JOINTS_0: 'VEC4', WEIGHTS_0: 'VEC4' }[key] ?? 'VEC3';
      prim.setAttribute(key, attr(type, a, key === 'JOINTS_0' ? Uint8Array : Float32Array));
    }
    const mesh = doc.createMesh(part).addPrimitive(prim);
    const names = Object.keys(morphs);
    if (names.length) {
      mesh.setWeights(names.map(() => 0));
      for (const name of names) prim.addTarget(doc.createPrimitiveTarget(name).setAttribute('POSITION', attr('VEC3', morphs[name])));
    }
    scene.addChild(doc.createNode(part).setSkin(skin).setMesh(mesh));
  }
  const glb = await io.writeBinary(doc);
  console.log(file, glb.byteLength);
  if (glb.byteLength >= 2e6) throw new Error('Over budget');
  writeFileSync(file.replace(/\.json$/, '.glb'), glb);
}
