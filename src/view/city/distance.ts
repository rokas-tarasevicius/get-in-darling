import { BufferAttribute, DynamicDrawUsage, Mesh, Sphere, Vector3, type BufferGeometry, type Group, type ShaderMaterial } from 'three';
import { openBlt, type BltHead } from '../../map/blt';
import type { MeshOut } from './kit/geo';
import { sites } from './landmarks';
import type { View } from './tiles';

/**
 * What London is known by from afar: the landmarks as light outlines of their models, and every tower, for as far as one can see. One mesh in one call.
 * Tiles draw their houses to the horizon of the level of quality (`TileSettings.horizon`), and there every landmark was a stack of boxes; past it was nothing at all,
 * so the Shard was missing from Waterloo Bridge. Written by `tools/map/distance.ts`.
 */
export interface DistanceHead extends BltHead { items: { /** Name of a landmark; without one, the towers of a tile. */ id?: string; tiles: string[]; first: number; count: number; /** Its tile draws it itself where it is drawn as plain blocks. */ twin?: boolean; /** The set pieces of the story have the model: here only from so many metres on, round [x, z]. */ beyond?: [metres: number, x: number, z: number] }[] }
interface Around { x: number; z: number; /** Does the tile draw its houses in full? */ lit(key: string): boolean; /** Does it draw them as plain blocks? */ plain(key: string): boolean }

export class Distance {
  /** It has come. Until then every tile draws all of its houses, and those with somebody famous among them are drawn again afterwards. */ get here(): boolean { return !!this.mesh; }
  readonly ready: Promise<unknown>; private mesh: Mesh<BufferGeometry, ShaderMaterial> | null = null; private items: DistanceHead['items'] = []; private from = new Uint32Array(0); private was = '';
  /** Indices of the landmarks that stand there in full: they come first and only throw a shadow. */ private hidden = 0; private famous = 0; private all = 0;
  constructor(group: Group, mat: ShaderMaterial, url: string, build: (m: MeshOut) => BufferGeometry) {
    this.ready = fetch(url).then(async (r) => {
      if (!r.ok) throw new Error(String(r.status)); const f = await openBlt<DistanceHead>(await r.arrayBuffer()), n = f.head.items; this.items = n; this.from = Uint32Array.from(f.ints('t'));
      const g = build({ position: f.floats('p'), normal: Int8Array.from(f.ints('n')), uv: f.floats('u'), color: Uint8Array.from(f.ints('c')), aMat: Uint8Array.from(f.ints('m')), aExt: Uint8Array.from(f.ints('e')), aSlot: Uint16Array.from(f.ints('s')), index: this.from.slice() });
      g.boundingSphere = new Sphere(new Vector3(), 1e5); (g.index as BufferAttribute).setUsage(DynamicDrawUsage); const m = this.mesh = new Mesh(g, mat); m.name = 'distance'; m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.layers.enableAll(); m.renderOrder = -4; m.visible = false; this.was = ''; group.add(m);
    }).catch((e) => console.warn('No silhouettes in the distance', String(e)));
  }
  /** The buildings of a tile that a silhouette stands for: its plain blocks leave them out. */
  without(key: string): number[] { return this.items.flatMap((q) => (q.id && !q.twin && this.mesh ? sites.find((s) => s.id === q.id)?.tiles[key] ?? [] : [])); }

  show(view: View, at: Around): void {
    const m = this.mesh; if (!m) return; m.visible = false; if (view === 'main') this.choose(at);
    if (view === 'main' && this.all > this.hidden) { m.geometry.setDrawRange(this.hidden, this.all - this.hidden); m.visible = true; } else if (view === 'sun2' && this.famous) { m.geometry.setDrawRange(0, this.famous); m.visible = true; }
  }
  private choose(at: Around): void {
    // 0: drawn by others. 1: only its shadow. 2: here.
    const want = this.items.map((q) => (q.beyond ? (Math.hypot(at.x - q.beyond[1], at.z - q.beyond[2]) > q.beyond[0] ? 2 : 0) : q.id && !q.twin ? (q.tiles.some(at.lit) ? 1 : 2) : q.tiles.some((k) => at.lit(k) || at.plain(k)) ? 0 : 2)), key = want.join(''); if (key === this.was) return; this.was = key;
    const index = this.mesh!.geometry.index as BufferAttribute, to = index.array as Uint32Array; let n = 0; const add = (what: (i: number) => boolean): number => { this.items.forEach((q, i) => { if (what(i)) { to.set(this.from.subarray(q.first, q.first + q.count), n); n += q.count; } }); return n; };
    this.hidden = add((i) => want[i] === 1); this.famous = add((i) => want[i] === 2 && !!this.items[i]!.id); this.all = add((i) => want[i] === 2 && !this.items[i]!.id); index.needsUpdate = true;
  }
}
