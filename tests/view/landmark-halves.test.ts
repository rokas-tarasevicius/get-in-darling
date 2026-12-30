import { readdirSync, readFileSync } from 'node:fs';
import { Box3, Mesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { expect, test } from 'vitest';
// @ts-expect-error plain JavaScript, so that Vite and the release can read it without building anything
import { halves, openGlb } from '../../tools/assets/landmarks/halves.mjs';

const folder = 'public/models/landmarks/', files = readdirSync(folder).filter((f) => f.endsWith('.glb'));
interface Gltf { json: { nodes: { name: string; mesh?: number; children?: number[] }[]; scenes: { nodes: number[] }[]; meshes: { primitives: { indices: number; material: number; attributes: Record<string, number> }[] }[]; materials: { name: string }[]; accessors: Record<string, unknown>[]; bufferViews: { extensions: Record<string, { byteOffset: number; byteLength: number }> }[] }; bin: Buffer }
/** Everything that is drawn under one of the first nodes, with the packed bytes themselves. */
function drawn({ json: j, bin }: Gltf, root: string): string[] {
  const out: string[] = [], bytes = (a: number): string => { const { bufferView, ...rest } = j.accessors[a]!, { byteOffset, byteLength, ...how } = j.bufferViews[bufferView as number]!.extensions.KHR_meshopt_compression!; return JSON.stringify([rest, how, bin.subarray(byteOffset, byteOffset + byteLength).toString('base64')]); };
  const walk = (i: number, path: string): void => { const { children, mesh, ...n } = j.nodes[i]!; if (mesh !== undefined) for (const p of j.meshes[mesh]!.primitives) out.push(JSON.stringify([path, n, j.materials[p.material], bytes(p.indices), Object.entries(p.attributes).map(([k, a]) => [k, bytes(a)])])); for (const c of children ?? []) walk(c, `${path}/${n.name}`); };
  for (const r of j.scenes[0]!.nodes) if (j.nodes[r]!.name === root) walk(r, ''); return out;
}
test('the two halves of every landmark are the whole one, to the last bit', () => {
  for (const f of files) {
    const file = readFileSync(folder + f), whole = openGlb(file) as Gltf, two = halves(file) as { far: Buffer; near: Buffer }, far = openGlb(two.far) as Gltf, near = openGlb(two.near) as Gltf;
    for (const l of ['lod0', 'lod1', 'lod2']) { const all = drawn(whole, l); expect(all.length, `${f} ${l}`).toBeGreaterThan(0); const same = (x: string[], y: string[]): boolean => x.length === y.length && x.every((v, i) => v === y[i]); expect(same(drawn(l === 'lod0' ? near : far, l), all), `${f} ${l}`).toBe(true); expect(drawn(l === 'lod0' ? far : near, l), `${f} ${l}`).toEqual([]); }
    expect(two.far.length, f).toBeLessThan(file.length * 0.6);
  }
});
test('both halves open as they do in the game', async () => {
  const open = async (b: Buffer): Promise<Object3D> => (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, '')).scene, size = (o: Object3D): number[] => { const b = new Box3().setFromObject(o); return [...b.min.toArray(), ...b.max.toArray()]; };
  const count = (o: Object3D): number => { let n = 0; o.traverse((m) => { if (m instanceof Mesh) n += (m.geometry as { index: { count: number } }).index.count; }); return n; };
  const file = readFileSync(`${folder}london-eye.glb`), two = halves(file) as { far: Buffer; near: Buffer }, [whole, far, near] = await Promise.all([file, two.far, two.near].map(open));
  for (const [l, half] of [['lod0', near], ['lod1', far], ['lod2', far]] as const) { const a = whole!.getObjectByName(l)!, b = half!.getObjectByName(l)!; expect(count(b)).toBe(count(a)); expect(size(b)).toEqual(size(a)); } expect(near!.getObjectByName('wheel')).toBeTruthy(); expect(far!.getObjectByName('wheel')).toBeFalsy(); expect(far!.getObjectByName('wheel-1')).toBeTruthy();
});
