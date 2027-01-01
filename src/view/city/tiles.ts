import { Distance } from './distance';
import { Landmarks } from './landmarks';
import { BufferAttribute, BufferGeometry, Color, DataTexture, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, NearestFilter, OrthographicCamera, Quaternion, RedFormat, Scene, Sphere, UnsignedByteType, Vector3, WebGLRenderTarget, type PerspectiveCamera, type ShaderMaterial, type WebGLRenderer } from 'three';
import type { SignalColour } from '../../contracts';
import { marksHere } from '../core/pantry';
import { addressOf } from '../../contracts/sites';
import type { Prop, Tree } from '../../contracts/tile';
import type { LightWorld } from '../core/lights';
import { cityMaterial } from '../core/materials';
import { U } from '../core/shared';
import { subImage, makeMips, softenPart, trySoftening } from '../core/gpu';
import type { Library } from '../core/textures';
import { Geo } from './kit/geo';
import { parkedFleet } from '../../contracts/parking';
import { hash } from './kit/rng';
import { PROPS } from './props/index';
import { setPage, TEXT_H, TEXT_W, type SignJob } from './build/shop';
import { Wear, type WearSettings } from './wear';
import { Floor, type FloorSettings } from './floor';
import type { MidSent, NearSent, PropBuilt, Sent, TileSent } from './build/worker';
import { nearer, REACH, sighted, THINGS, unseen } from './build/stuff';
import { Pool, Scribe } from './pool';
import type { TileSource } from './source';
import { RoadCut } from './setpieces/cuts';
import { Veil, type Block } from './veil';
import { inSight } from './sight';

export function toGeometry(m: Sent): BufferGeometry {
  const b = new BufferGeometry(), [x, y, z, r] = m.ball;
  b.setAttribute('position', new BufferAttribute(m.position, 3)); b.setAttribute('normal', new BufferAttribute(m.normal, 4, true)); b.setAttribute('uv', new BufferAttribute(m.uv, 2)); b.setAttribute('color', new BufferAttribute(m.color, 4, true));
  b.setAttribute('aMat', new BufferAttribute(m.aMat, 4)); b.setAttribute('aExt', new BufferAttribute(m.aExt, 4)); b.setAttribute('aSlot', new BufferAttribute(m.aSlot, 2)); if (m.aSkin) b.setAttribute('aSkin', new BufferAttribute(m.aSkin, 2)); b.setIndex(new BufferAttribute(m.index, 1)); b.boundingSphere = new Sphere(new Vector3(x, y, z), r); return b;
}
/** Free the CPU copy once it is on the GPU. */
const lighten = (g: BufferGeometry): void => { for (const a of [...Object.values(g.attributes), g.index!]) (a as BufferAttribute).onUpload(function (this: BufferAttribute) { (this as { array: unknown }).array = new Uint8Array(0); }); };
/** Bytes a mesh takes on the GPU. */
const weigh = (m: Sent): number => (m.position.length / 3) * 40 + (m.aSkin?.byteLength ?? 0) + m.index.byteLength;
/** What hangs on a mesh: bytes on the GPU, its material, and the block it is for the `Veil`. */
interface Coat { size: number; mat: ShaderMaterial; block: Block | null }
const coat = (m: Mesh): Coat => m.userData as Coat;
const sleep = (ms: number): Promise<void> => new Promise((f) => setTimeout(f, ms));

/** What is being drawn: the picture, the wet-road mirror, the look out of the rear window, or one of the three sun cascades. */
export type View = 'main' | 'mirror' | 'glimpse' | 'sun0' | 'sun1' | 'sun2';

/**
 * Level-of-detail fades, one byte per building slot (see `slotBase`): how far a building has changed from middle to near detail, and in the last slot
 * of each group how far that quarter has changed from far to middle. The mirror reads its own copy, because it changes level much closer.
 */
export class Fades {
  private static map(): DataTexture { const t = new DataTexture(new Uint8Array(65536), 256, 256, RedFormat, UnsignedByteType); t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true; return t; }
  private main = Fades.map(); private low = Fades.map(); readonly uniform: { value: DataTexture } = { value: this.main };
  private put(t: DataTexture, k: number, v: number): void { const d = t.image.data as Uint8Array, b = Math.round(Math.min(1, Math.max(0, v)) * 255); if (d[k] !== b) { d[k] = b; t.needsUpdate = true; } }
  set(slot: number, v: number): void { this.put(this.main, slot, v); }
  quarter(group: number, v: number): void { this.put(this.main, group * 1024 + 1023, v); }
  reflect(group: number, mid: boolean): void { this.put(this.low, group * 1024 + 1023, mid ? 1 : 0); }
  clear(group: number): void { (this.main.image.data as Uint8Array).fill(0, group * 1024, group * 1024 + 1024); this.main.needsUpdate = true; }
  use(mirror: boolean): void { this.uniform.value = mirror ? this.low : this.main; }
  /** Before a picture is begun: in the middle of one the chip would have to put it away first. */ send(r: WebGLRenderer): void { r.initTexture(this.main); r.initTexture(this.low); }
  dispose(): void { this.main.dispose(); this.low.dispose(); }
}

/** 128 m of city that changes level as one. `state`: 0 only the far level is here, 1 the middle level is on its way, 2 it is here. */
interface Quad { id: number; x: number; z: number; full: number; want: boolean; low: boolean; state: 0 | 1 | 2; mids: Mesh[]; far: Mesh | null }
interface Near { mesh: Mesh | null; done: boolean; fade: number; /** Which pictures it shows and where (`build/stuff.ts`). */ stuff: Uint32Array | null }
interface Tile { i: number; j: number; state: 'loading' | 'ready' | 'empty'; /** Far enough to show its plain twin instead. */ flat: boolean; quads: Quad[]; ground: Mesh | null; decal: Mesh | null; boxes: Float32Array; slots: Uint16Array; heights: Float32Array; inst: Inst[]; near: Map<number, Near>; hour: number; /** Which pictures lie where on the ground. */ stuff: Uint32Array | null }
interface Inst { k: Kind; x: number; y: number; z: number; m: Matrix4; seed: number; paint: Color; /** Which lenses are lit, a bit each: red, amber, green, arrow, red man, green man. */ signal: number; /** Signal group and phase as the map packs them, or -1. */ code: number }
/** `big`: worth drawing in the mirror from afar and in the wider shadow map. `thin`: throws no shadow. */
interface Kind { parked?:boolean; /** Metres to the closest one so far. */ near: number; /** Traffic lights: who stands where in each list, so a change of colour touches nothing else. */ who: Inst[][] | null; lods: (InstancedMesh | null)[]; far: readonly [number, number, number]; ready: boolean; tree: boolean; big: boolean; thin: boolean; /** The pictures it shows. */ stuff: readonly number[] }
interface Arrival { m: Mesh; to: Group; size: number; live: () => boolean; then: (m: Mesh) => void; box: Sent['box']; x: number; z: number; /** Of the tile we are in, or next to it. */ near: boolean }

export interface TileSettings { /** Metres to which the Elizabeth Tower and the Palace show every pinnacle, and to which any landmark shows its middle level (`landmarks.ts`). */ grand: number; landmark: number; /** Metres of city in full light. */ radius: number; /** Metres of middle detail. */ mid: number; /** Metres of near detail. */ near: number; workers: number; /** Metres to which the plain skyline is drawn. */ horizon: number; /** Metres beyond which a lit tile shows its plain twin, Infinity for never. */ plain: number; /** Metres of middle detail in the wet-road mirror. */ mirror: number; /** Share of the usual distances at which street furniture gets simpler and disappears. */ props: number; /** Photographs on measured walls. */ wear: WearSettings; /** The photograph of the road. */ floor: FloorSettings }
const LANES: Record<string, string> = { plane: 'tree-plane', lime: 'tree-lime', cherry: 'tree-cherry', birch: 'tree-birch', oak: 'tree-oak', conifer: 'tree-conifer', generic: 'tree-generic' };

/** Streams the city round a point: tiles in rings, middle detail by quarter, near detail building by building, and all street furniture as instances. */
export class CityTiles {
  readonly landmarks: Landmarks; private distance: Distance;
  hasLandmark(id: string): boolean { return this.landmarks.active(id); }
  readonly roadCut = new RoadCut();
  readonly group = new Group(); readonly grounds = new Group(); readonly nears = new Group(); readonly props = new Group();
  /** Photographs on measured walls. */ readonly wear: Wear; /** The photograph of the road. */ readonly floor: Floor; private pool: Pool; private scribe: Scribe; private tiles = new Map<string, Tile>(); private kinds = new Map<string, Kind>(); private mats: Record<'near' | 'mid' | 'far' | 'plain' | 'ground' | 'decal' | 'prop' | 'tree', ShaderMaterial>; readonly veil: Veil;
  private ready: Promise<unknown>; private last = new Vector3(1e9, 0, 0); private dir = new Vector3(0, 0, -1); private lens = 0; private dirty = true; private want = { x: 0, z: 0 }; private stamp = 0; private run = 0; /** Bytes of city meshes on the GPU. */ bytes = 0; onChange: () => void = () => {}; hour = 12;
  /** What has changed since the last picture goes to the chip. */ send(): void { this.slots.send(this.r); }
  constructor(private r: WebGLRenderer, lib: Library, private slots: Fades, private lights: LightWorld, public set: TileSettings, base: string, source: TileSource | Promise<TileSource>) {
    this.landmarks = new Landmarks(this.group, base, set);
    this.pool = new Pool(set.workers, source); setPage(lib.page); const at = (folder: string): string => addressOf(new URL(base, location.href).href, folder); this.wear = new Wear(r, set.wear, at('textures/skins/'), `${base}basis/`); this.floor = new Floor(r, set.floor, at('textures/floor/'), (url) => this.wear.open(url)); this.scribe = new Scribe(`${base}fonts/signs/`, at('textures/signs/')); this.ready = lib.index.then(() => this.pool.all({ do: 'init', kept: marksHere(), rooms: lib.rooms.map((x) => ({ kind: x.kind, avg: x.avg })), print: lib.print, fronts: at('map/fronts/'), signs: at('textures/signs/'), skins: set.wear.layers ? at('textures/skins/') : '', floor: set.floor.mb ? at('textures/floor/') : '', page: lib.page }));
    this.mats = Object.fromEntries((['near', 'mid', 'far', 'plain', 'ground', 'decal', 'prop', 'tree'] as const).map((v) => [v, cityMaterial(v, slots.uniform)])) as typeof this.mats; this.veil = new Veil(r);
    this.distance = new Distance(this.group, this.mats.plain, at('map/distance.blt'), (m) => toGeometry({ ...m, ball: [0, 0, 0, 1], box: [0, 0, 0, 1, 1, 0] }));
    void this.distance.ready.then(() => { for (const [k, o] of this.outer) if (o.blind && this.distance.without(k).length) this.block(k); });
    this.roadCut.install(this.mats.ground, this.mats.decal);
    this.roadCut.glass(this.mats.near,this.mats.mid);
    this.group.add(this.nears, this.props); this.group.matrixAutoUpdate = false; for (const g of [this.group, this.grounds]) g.updateMatrixWorld = () => {}; // nothing in here ever moves, and there is a lot of it
  }
  /** One little mesh for every way our materials are used, for making the shaders ahead of time. */
  samples(): Mesh[] {
    const o = new Geo(8); o.mat('granite').rect(0, 0, .01, .01); const g = toGeometry({ ...o.out(), ball: [0, 0, 0, 1], box: [0, 0, 0, 1, 1, 0] }), many = (m: ShaderMaterial): InstancedMesh => { const i = new InstancedMesh(g.clone(), m, 2); this.grow(i, 2); return i; };
    return [...(['near', 'ground', 'decal'] as const).map((k) => new Mesh(g, this.mats[k])), many(this.mats.prop), many(this.mats.tree)];
  }
  /** The same for how they are brought to the chip (`upload`), into a picture of its own kind. */
  crane(): { ways: Mesh[]; to: WebGLRenderTarget } { const [one, , , many] = this.samples(); for (const m of [one!, many!]) m.material = this.nothing; return { ways: [one!, many!], to: this.dot }; }
  /** Has furniture built that stands in every street, before anybody knows which street it will be. */
  stock(): void { for (const [name, d] of Object.entries(PROPS)) if (/^(lamp|signal|signal-ped|sign-post|bollard|bin|tree-(plane|generic|lime)|parked-(car|van)|cycle-rack|railing)$/.test(name)) for (let v = 0; v < Math.min(d.variants, 6); v++) this.kind(name, v); }
  private key(i: number, j: number): string { return `${i}_${j}`; }
  /** A tile belongs to one worker, which remembers it. Neighbours go to different ones; the last worker is left free for furniture and skyline. */
  private worker(i: number, j: number): number { const n = this.pool.size, m = n > 2 ? n - 1 : n; return ((i & 1) + 2 * (j & 1)) % m; }
  private alive(t: Tile): boolean { return this.tiles.get(this.key(t.i, t.j)) === t; }
  private dist(t: { i: number; j: number }, x: number, z: number): number { return Math.hypot(Math.max(0, t.i * 256 - x, x - (t.i + 1) * 256), Math.max(0, t.j * 256 - z, z - (t.j + 1) * 256)); }
  private away(q: Quad, x: number, z: number): number { return Math.hypot(Math.max(0, q.x - x, x - q.x - 128), Math.max(0, q.z - z, z - q.z - 128)); }

  /**
   * Resolves when what a driver sees first is here: every tile within `radius` metres, the houses of the next streets with their mouldings, the furniture that
   * stands there. What is further off arrives afterwards, and shows its plain twin until then. With more than 300 m it waits for everything, for pictures. It
   * gives up, and says what is missing, only when nothing has arrived for 20 seconds; a newer call takes over from an older one.
   */
  async preload(x: number, z: number, radius: number): Promise<void> {
    const run = ++this.run, all = radius > 300, R = all ? this.set.radius : Math.min(Math.max(radius, 40), this.set.radius), close = all ? this.set.near : Math.min(radius, this.set.near, 42), M = all ? this.set.mid : Math.min(this.set.mid, R + 15); let least = Infinity, since = performance.now(), was = since; this.want = { x, z }; this.last.set(x, this.last.y > 1e8 ? 0 : this.last.y, z); await Promise.race([this.ready, sleep(20000)]);
    while (run === this.run) {
      this.want = { x, z }; this.plan(x, z, 99); this.admit(6e7); this.write(1e9); for (const t of this.tiles.values()) for (const q of t.quads) if (q.state === 2 && this.away(q, x, z) < this.set.mid) { q.want = true; q.full = 1; this.slots.quarter(q.id, 1); }
      let left = 0; for (const t of this.queued) if (this.dist(t, x, z) < R) left += 4; for (const t of this.tiles.values()) { if (t.state === 'loading' && this.dist(t, x, z) < R) left += 3; if (t.state === 'ready') { for (const q of t.quads) if (q.state < 2 && this.away(q, x, z) < M) left++; for (const [n, v] of t.near) if (!v.done && this.reach(t, n, x, z) < close) left++; } } left += this.lacking(x, z).filter((l) => l.d < close).length + this.landmarks.lacking(x, z);
      for (const k of this.kinds.values()) if (!k.ready && (all || k.near < 60)) left++; if (all) { this.wear.update(x, z, .4); this.floor.update(x, z, .4, true); left += this.wear.busy + this.floor.busy + this.door.length + this.signs.length + this.inks.length + this.scribe.busy; for (const o of this.outer.values()) if (!o.done) left++; } else { left += this.door.some((a) => a.near) ? 1 : 0; const at = performance.now(), dt = Math.min(.3, (at - was) / 1000); was = at; /* Photographs are sent for as soon as their wall stands, and not with the first picture. Nobody waits for them. */ this.wear.update(x, z, dt); this.floor.update(x, z, dt); }
      if (!left) break; const now = performance.now(); if (left !== least) { least = left; since = now; } else if (now - since > 20000) { console.error('city preload is stuck', JSON.stringify(this.debug())); break; } await sleep(12);
    }
    if (run === this.run) this.expect(null); for (const t of this.tiles.values()) for (const [n, v] of t.near) if (v.mesh) { v.fade = 1; this.slots.set(t.slots[n], 1); } this.dirty = true;
  }

  /** Streets built for the next `preload`, by whoever knows where that will be. They wait here, off the graphics chip, and nowhere near the light maps of the streets we are in. */
  private early = new Map<string, { guest: { i: number; j: number; state: string; flat: boolean }; hour: number; sent: Promise<TileSent | null> }>();
  /** The cab will be put here next. The tiles that `preload` is going to wait for are built, with their landmarks, and the files of those around them are fetched. Null: whatever is left of that can go. */
  expect(at: { x: number; z: number; radius: number } | null): void {
    for (const [k, { guest }] of this.early) { this.early.delete(k); this.landmarks.drop(guest); if (!this.tiles.has(k)) void this.pool.ask(this.worker(guest.i, guest.j), { do: 'drop', i: guest.i, j: guest.j }); } if (!at) return;
    const R = Math.min(Math.max(at.radius, 40), this.set.radius), n = Math.ceil(this.set.radius / 256), ci = Math.floor(at.x / 256), cj = Math.floor(at.z / 256);
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
      const k = this.key(i, j), d = this.dist({ i, j }, at.x, at.z); if (this.tiles.has(k) || d >= this.set.radius) continue; this.pool.ahead(i, j); if (d >= R) continue;
      const guest = { i, j, state: 'loading', flat: false }, hour = this.hour, live = (): boolean => this.early.get(k)?.guest === guest || this.tiles.has(k); this.early.set(k, { guest, hour, sent: Promise.all([this.landmarks.prepare(guest), this.ready]).then(([replaced]) => (live() ? this.pool.ask<TileSent>(this.worker(i, j), { do: 'tile', replaced, i, j, hour }, () => (this.early.has(k) ? 40 : 8) + d / 50 /* behind everything that shows, until somebody stands here */, live) : null)) });
    }
  }

  /** Tiles that ought to be there and have to wait, because eight are on their way already. After a jump that can be all of them. */
  private queued: Tile[] = [];
  private plan(x: number, z: number, budget: number): void {
    const R = this.set.radius, i0 = Math.floor(x / 256 - 1.5), i1 = i0 + 3, j0 = Math.floor(z / 256 - 1.5), j1 = j0 + 3, todo: Tile[] = []; // the wrapped light maps hold 4 x 4 tiles, so that is the lit city; `skyline` draws the rest
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = this.key(i, j); if (this.tiles.has(k) || this.dist({ i, j }, x, z) >= R) continue; const g = ((i & 3) + (j & 3) * 4) * 4;
      todo.push({ i, j, state: 'loading', flat: false, quads: [0, 1, 2, 3].map((q) => ({ id: g + q, x: i * 256 + (q & 1) * 128, z: j * 256 + (q >> 1) * 128, full: 0, want: false, low: false, state: 0, mids: [], far: null })), ground: null, decal: null, boxes: new Float32Array(0), slots: new Uint16Array(0), heights: new Float32Array(0), inst: [], near: new Map(), hour: this.hour, stuff: null });
    }
    todo.sort((a, b) => this.dist(a, x, z) - this.dist(b, x, z)); const loading = [...this.tiles.values()].filter((t) => t.state === 'loading').length;
    const now = Math.max(0, Math.min(budget, 8 - loading)); this.queued = todo.slice(now);
    for (const t of todo.slice(0, now)) { // never keep two tiles that share a place in the wrapped maps
      for (const o of [...this.tiles.values()]) if ((o.i & 3) === (t.i & 3) && (o.j & 3) === (t.j & 3)) this.drop(o); this.tiles.set(this.key(t.i, t.j), t); void this.load(t);
    }
    for (const t of [...this.tiles.values()]) if (this.dist(t, x, z) > R + 90 || t.i < i0 - 1 || t.i > i1 + 1 || t.j < j0 - 1 || t.j > j1 + 1) this.drop(t); this.skyline(x, z, budget);
    // middle detail a little before it is needed, then near detail, closest first
    let busy = 0; const quads: { t: Tile; q: Quad; d: number }[] = []; for (const t of this.tiles.values()) if (t.state === 'ready') for (const q of t.quads) { const d = this.away(q, x, z); if (q.state === 1) busy++; else if (!q.state && d < this.set.mid + 30) quads.push({ t, q, d }); }
    quads.sort((a, b) => a.d - b.d); for (const { t, q } of quads.slice(0, Math.max(0, (budget > 9 ? 99 : 3) - busy))) { q.state = 1; void this.pool.ask<MidSent>(this.worker(t.i, t.j), { do: 'mid', i: t.i, j: t.j, q: q.id & 3 }, 5 + this.away(q, x, z) / 50, () => this.alive(t)).then((c) => { if (!this.alive(t)) return; this.letter(t, c?.signs ?? [], true); this.cells(t, q, c?.cells ?? []); }); }
    let pend = 0; for (const t of this.tiles.values()) for (const v of t.near.values()) if (!v.done) pend++; for (const q of this.lacking(x, z).slice(0, Math.max(0, Math.min(budget * 2, (budget > 9 ? 64 : 5) - pend)))) void this.loadNear(q.t, q.n, q.d);
  }
  /** Buildings close enough for near detail that nobody has asked for yet, closest first. Height counts too: from a rooftop nothing is near. */
  private lacking(x: number, z: number): { t: Tile; n: number; d: number }[] {
    const c: { t: Tile; n: number; d: number }[] = []; for (const t of this.tiles.values()) { if (t.state !== 'ready' || this.dist(t, x, z) > this.set.near) continue; for (let n = 0; n < t.boxes.length / 4; n++) { const d = this.reach(t, n, x, z); if (d < this.set.near && !t.near.has(n) && (t.slots[n] & 1023) < 1021 && t.quads[(t.slots[n] >> 10) & 3].full >= 1) c.push({ t, n, d }); } } return c.sort((a, b) => a.d - b.d);
  }
  private reach(t: Tile, n: number, x: number, z: number): number { const b = t.boxes, o = n * 4; return Math.hypot(Math.max(0, Math.hypot(b[o] - x, b[o + 1] - z) - b[o + 2]), Math.max(0, this.last.y - b[o + 3])); }

  private things = new Float32Array(THINGS);
  /** Metres from each of these points to the nearest of everything there is a picture of (`build/stuff.ts`), `REACH` for what is further away than that. `view`: what the camera sees (`sides`). */
  nearest(points: readonly { x: number; y: number; z: number }[], view?: Float32Array): Float32Array {
    const near = this.things.fill(REACH); for (const { x, y, z } of points) {
      for (const t of this.tiles.values()) {
        if (t.state === 'empty' || !t.stuff || this.dist(t, x, z) > REACH) continue; const a = x - t.i * 256, b = z - t.j * 256; nearer(near, t.stuff, a, y, b, REACH, view);
        for (const [n, v] of t.near) if (v.stuff) { const o = n * 4; if (Math.hypot(t.boxes[o]! - x, t.boxes[o + 1]! - z) - t.boxes[o + 2]! < REACH) nearer(near, v.stuff, a, y, b, REACH, view); } for (const i of t.inst) this.beside(near, i, x, y, z, view);
      } for (const i of this.temporary) this.beside(near, i, x, y, z, view); this.landmarks.nearer(near, x, y, z, view);
    } return near;
  }
  private beside(near: Float32Array, i: Inst, x: number, y: number, z: number, view?: Float32Array): void { const dx = i.x - x, dz = i.z - z; if (Math.abs(dx) > 16 || Math.abs(dz) > 16 || !i.k.stuff.length) return; let d = Math.max(0, Math.hypot(dx, dz) - .6); if (view && !sighted(view, dx, i.y + 2 - y, dz, 1, 2, 1)) d = unseen(d); for (const s of i.k.stuff) if (near[s]! > d) near[s] = d; }

  private around = { lit: (k: string): boolean => { const t = this.tiles.get(k); return t?.state === 'ready' && !t.flat; }, plain: (k: string): boolean => !!this.outer.get(k)?.mesh };
  private outer = new Map<string, { i: number; j: number; mesh: Mesh | null; done: boolean; /** Indices of its coarse ground, which come first. */ ground: number; /** Drawn before the outlines of the landmarks were here. */ blind: boolean; turn: number }>();
  /** Beyond the lit tiles: one plain, cheap mesh per tile, out to the horizon. It also stands in for its tile in the widest shadow map. */
  private skyline(x: number, z: number, budget: number): void {
    const R = this.set.horizon, /* while it is known which way everybody looks, that comes first */ look = this.landmarks.ahead(x, z); if (!R) return; let busy = 0; for (const o of this.outer.values()) if (!o.done) busy++;
    const c: { i: number; j: number; d: number }[] = []; for (let i = Math.floor((x - R) / 256); i <= Math.floor((x + R) / 256); i++) for (let j = Math.floor((z - R) / 256); j <= Math.floor((z + R) / 256); j++) { const k = this.key(i, j); if (this.outer.has(k)) continue; const d = this.dist({ i, j }, x, z); if (d < R) c.push({ i, j, d: look === null || inSight(i, j, x, z, look) ? d : d + 1e5 }); }
    c.sort((a, b) => a.d - b.d); for (const { i, j } of c.slice(0, Math.max(0, (budget > 9 ? 12 : 2) - busy))) { const k = this.key(i, j), o = { i, j, mesh: null as Mesh | null, done: false, ground: 0, blind: false, turn: 0 }; this.outer.set(k, o); void this.ready.then(() => this.block(k)); }
    for (const [k, o] of this.outer) if (o.done && this.dist(o, x, z) > R + 200) { this.discard(o.mesh); this.outer.delete(k); }
  }
  /** The plain twin of a tile. One that is there already stays until the new one is. */
  private block(k: string): void {
    const o = this.outer.get(k); if (!o) return; const { i, j } = o, turn = ++o.turn, live = (): boolean => this.outer.get(k) === o && o.turn === turn; o.blind = !this.distance.here;
    void this.pool.ask<{ mesh: Sent; ground: number }>(this.pool.idlest(), { do: 'plain', i, j, without: this.distance.without(k) }, 12 + this.dist({ i, j }, this.want.x, this.want.z) / 60).then((a) => { if (!live()) return; if (!a) { o.done = true; return; } this.bring(a.mesh, this.mats.plain, o, this.group, live, (m) => { const was = o.mesh; o.mesh = m; o.ground = a.ground; o.done = true; this.discard(was); }); });
  }
  private async load(t: Tile): Promise<void> {
    const [replaced] = await Promise.all([this.landmarks.prepare(t), this.ready]);
    if (!this.alive(t)) return;
    const k = this.key(t.i, t.j), had = this.early.get(k); if (had) { this.early.delete(k); this.landmarks.drop(had.guest); t.hour = had.hour; }
    const o = had ? await had.sent : await this.pool.ask<TileSent>(this.worker(t.i, t.j), { do: 'tile', replaced, i: t.i, j: t.j, hour: this.hour }, 8 + this.dist(t, this.want.x, this.want.z) / 50, () => this.alive(t)); if (!this.alive(t)) return; if (!o) { t.state = 'empty'; this.lights.removeTile(t.i, t.j); return; }
    this.log.push(`${t.i}_${t.j}:${Math.round(o.ms)}`); t.boxes = o.boxes; t.slots = o.slots; t.heights = o.heights; t.stuff = o.stuff; for (const q of t.quads) this.slots.clear(q.id);
    let left = 6; const live = (): boolean => this.alive(t), hold = (put: (m: Mesh | null) => void) => (m: Mesh | null): void => { if (m) m.visible = false; put(m); if (!--left) this.open(t, o); };
    o.far.forEach((f, k) => this.bring(f, this.mats.far, t, this.group, live, hold((m) => { t.quads[k].far = m; }))); this.bring(o.ground, this.mats.ground, t, this.grounds, live, hold((m) => { t.ground = m; }), 1); this.bring(o.decal, this.mats.decal, t, this.grounds, live, hold((m) => { t.decal = m; }), 2);
  }
  /** All of a tile's own meshes are on the GPU: let it take over from its plain twin. */
  private open(t: Tile, o: TileSent): void {
    this.lights.addTile(t.i, t.j, { lamps: o.lamps, polar: o.polar, spill: o.spill, vis: o.vis }); t.inst = [...o.props.flatMap((p) => this.instances(p)), ...o.trees.map((q) => this.tree(q))]; for (const i of t.inst) { const d = Math.hypot(i.x - this.want.x, i.z - this.want.z); if (d < i.k.near) i.k.near = d; } for (const m of [t.ground, t.decal]) if (m) m.visible = true; t.state = 'ready'; this.dirty = true; this.wear.add(this.key(t.i, t.j), o.worn); this.floor.add(this.key(t.i, t.j), t.i, t.j, o.laid);
    const text = U.tText.value, gl = this.r.getContext() as WebGL2RenderingContext; if (text) subImage(this.r, text, { z: (t.i & 3) + (t.j & 3) * 4, w: TEXT_W, h: TEXT_H, format: gl.RED, type: gl.UNSIGNED_BYTE, data: (this.blank ??= new Uint8Array(TEXT_W * TEXT_H)) }); if (text) this.spoil((t.i & 3) + (t.j & 3) * 4, 0, 0, TEXT_W, TEXT_H); this.letter(t, o.signs, false); this.onChange();
  }
  private cells(t: Tile, q: Quad, c: Sent[]): void { let left = c.length; const got: Mesh[] = [], end = (): void => { q.mids = got; q.state = 2; }; if (!left) end(); for (const s of c) this.bring(s, this.mats.mid, t, this.group, () => this.alive(t), (m) => { if (m) { m.visible = false; got.push(m); } if (!--left) end(); }); }
  private async loadNear(t: Tile, n: number, d: number): Promise<void> {
    const rec: Near = { mesh: null, done: false, fade: 0, stuff: null }; t.near.set(n, rec); const live = (): boolean => this.alive(t) && t.near.get(n) === rec, o = await this.pool.ask<NearSent>(this.worker(t.i, t.j), { do: 'near', i: t.i, j: t.j, n }, 6 + d / 40, live); if (!live()) return; if (!o) { rec.done = true; return; }
    rec.stuff = o.stuff; this.letter(t, o.signs, true); this.bring(o.mesh, this.mats.near, t, this.nears, live, (m) => { if (m) m.visible = false; rec.mesh = m; rec.done = true; });
  }

  private door: Arrival[] = []; private bay = new Scene(); private readonly nothing = new MeshBasicMaterial({ colorWrite: false, depthTest: false, depthWrite: false }); private dot = new WebGLRenderTarget(1, 1); private lens0 = new OrthographicCamera();
  /** Queue a mesh for the GPU. `then` runs when it is there, or at once if the mesh is empty. */
  private bring(o: Sent, mat: ShaderMaterial, t: { i: number; j: number }, to: Group, live: () => boolean, then: (m: Mesh | null) => void, order = 0): void {
    if (!o.index.length) { then(null); return; } const g = toGeometry(o); lighten(g); const m = new Mesh(g, mat); m.position.set(t.i * 256, 0, t.j * 256); m.updateMatrixWorld(); m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.layers.enableAll(); m.renderOrder = order - 4; /* houses, ground, paint on the ground, then the question what they hide (`Veil`), then everything that moves */ m.userData = { size: weigh(o), mat, block: null } satisfies Coat; this.door.push({ m, to, size: weigh(o), live, then, box: o.box, x: t.i * 256, z: t.j * 256, near: this.dist(t, this.want.x, this.want.z) < 40 });
  }
  /** Let meshes in until `room` bytes are used up, at least one per call, so no frame waits for a big upload. */
  private admit(room: number): void {
    const now: Arrival[] = []; while (this.door.length && room > 0) { const a = this.door.shift()!; if (!a.live()) { a.m.geometry.dispose(); continue; } room -= a.size; now.push(a); } if (!now.length) return;
    this.upload(now.map((a) => a.m)); for (const a of now) { this.bytes += a.size; coat(a.m).block = this.veil.add(a.m, a.box, a.x, a.z); a.to.add(a.m); a.then(a.m); }
  }
  /** Copy meshes to the GPU now, by drawing nothing of them off screen. Left alone, three.js does it when a mesh first comes into view, often many at once in the middle of a turn. */
  private upload(m: Mesh[]): void {
    const was = m.map((x) => [x.visible, x.frustumCulled] as const), to = this.r.getRenderTarget(); this.bay.overrideMaterial = this.nothing;
    for (const x of m) { x.visible = true; x.frustumCulled = false; x.geometry.setDrawRange(0, 0); this.bay.add(x); } this.r.setRenderTarget(this.dot); this.r.render(this.bay, this.lens0); this.r.setRenderTarget(to); m.forEach((x, i) => { [x.visible, x.frustumCulled] = was[i]; x.geometry.setDrawRange(0, Infinity); x.removeFromParent(); });
  }
  private discard(m: Mesh | null): void { if (!m) return; const c = coat(m); this.bytes -= c.size; if (c.block) this.veil.drop(c.block); m.removeFromParent(); m.geometry.dispose(); }

  private signs: { t: Tile; j: SignJob }[] = []; private inks: { t: Tile; j: SignJob; ink: Uint8Array }[] = []; private inked = false; /** The part of each page of the atlas whose softer copies are out of date: left, top, right, bottom. */ private stale = new Map<number, [number, number, number, number]>(); private mipAt = 0; private blank: Uint8Array | null = null;
  /** Orders signs from the scribe: those of the houses next to us before those down the road. */
  private letter(t: Tile, all: SignJob[], soon: boolean): void { const o = all.map((j) => ({ t, j })); if (soon) this.signs.unshift(...o); else this.signs.push(...o); }
  /** Hands signs to the scribe, and puts up to `most` finished ones into their places in the tile's page of the text atlas. The atlas has 16 pages and its softer copies are made all at once, so that waits until the queue is empty. */
  private write(most: number): void {
    while (this.signs.length && this.scribe.busy < 2) { const lot: { t: Tile; j: SignJob }[] = []; while (this.signs.length && lot.length < 24) { const s = this.signs.shift()!; if (this.alive(s.t)) lot.push(s); } if (lot.length) void this.scribe.paint(lot.map((s) => s.j)).then((inks) => { lot.forEach((s, i) => { if (inks[i]) this.inks.push({ ...s, ink: inks[i] }); }); }); }
    const text = U.tText.value, gl = this.r.getContext() as WebGL2RenderingContext; if (!text) return; let n = 0;
    while (this.inks.length && n < most) { const { t, j, ink } = this.inks.shift()!; if (!this.alive(t)) continue; n++; subImage(this.r, text, { x: j.x, y: TEXT_H - j.y - j.h, z: (t.i & 3) + (t.j & 3) * 4, w: j.w, h: j.h, format: gl.RED, type: gl.UNSIGNED_BYTE, data: ink }); this.inked = true; this.spoil((t.i & 3) + (t.j & 3) * 4, j.x, TEXT_H - j.y - j.h, j.w, j.h); }
    if (this.inked && !this.inks.length && (most > 99 ? !this.signs.length && !this.scribe.busy : this.stamp - this.mipAt > (this.signs.length || this.scribe.busy ? 90 : 15))) { if (most > 99) { makeMips(this.r, text); trySoftening(this.r, text, [TEXT_W, TEXT_H]); } else for (const [z, [a, b, c, d]] of this.stale) softenPart(this.r, text, [TEXT_W, TEXT_H], z, [a, b, c - a, d - b]); this.stale.clear(); this.inked = false; this.mipAt = this.stamp; }
  }
  private spoil(page: number, x: number, y: number, w: number, h: number): void { const p = this.stale.get(page); if (!p) this.stale.set(page, [x, y, x + w, y + h]); else { p[0] = Math.min(p[0], x); p[1] = Math.min(p[1], y); p[2] = Math.max(p[2], x + w); p[3] = Math.max(p[3], y + h); } }
  /** Builds a tile anew from what the source says now: for the workshop, where things change under our feet. */
  async redo(i: number, j: number): Promise<void> { const t = this.tiles.get(this.key(i, j)); await this.pool.all({ do: 'forget', i, j }); if (t) this.drop(t); }
  private drop(t: Tile): void {
    this.landmarks.drop(t);
    this.tiles.delete(this.key(t.i, t.j)); this.wear.drop(this.key(t.i, t.j)); this.floor.drop(this.key(t.i, t.j), t.i, t.j); for (const q of t.quads) for (const m of [...q.mids, q.far]) this.discard(m); this.discard(t.ground); this.discard(t.decal); for (const n of t.near.values()) this.discard(n.mesh); t.near.clear(); this.lights.removeTile(t.i, t.j); void this.pool.ask(this.worker(t.i, t.j), { do: 'drop', i: t.i, j: t.j }); this.dirty = true; this.onChange();
  }

  private q = new Quaternion(); private e = new Euler(); private v = new Vector3(); private d = new Vector3(); private one = new Vector3();
  nearbyTrees(x:number,z:number,r:number) {
    const list=[];
    for(const t of this.tiles.values()) if(this.dist(t,x,z)<r) for(const i of t.inst) {
      if(i.k.tree && Math.hypot(x-i.x,z-i.z)<r) list.push({x:i.x,y:i.y,z:i.z,height:i.m.elements[5]*10});
    }
    return list;
  }
  private temporary: Inst[] = [];
  private festive?: boolean;
  private bays: readonly {x:number;z:number;radius?:number}[]=[];
  streetProps(props: Prop[], trees: Tree[], festive: boolean, bays: readonly {x:number;z:number;radius?:number}[]) {
    this.bays=bays;
    this.temporary = [...props.flatMap(p=>this.instances(p)), ...trees.map(t=>this.tree(t))];
    for(const i of this.temporary) i.k.near=0;
    this.festive=festive; this.dirty=true;
  }
  private instances(p: Prop): Inst[] {
    if (parkedFleet.get(this.r)?.(p)) return []; // the traffic view draws parked cars and vans itself, with glass and lamps
    const d = PROPS[p.kind]; if (!d) return []; const lit = p.kind === 'signal' || p.kind === 'signal-ped', look = lit ? Math.floor(hash(Math.round(p.x * 7), Math.round(p.z * 7)) * 997) : p.variant, k = this.kind(p.kind, ((look % d.variants) + d.variants) % d.variants), out: Inst[] = [], n = d.module ? Math.max(1, Math.round((p.length ?? d.module) / d.module)) : 1, th = Math.PI - p.heading, cx = Math.cos(th), sx = -Math.sin(th), L = d.module ? d.module * n : 0, s = d.module && p.length ? p.length / L : 1;
    for (let a = 0; a < n; a++) { const o = d.module ? (a * d.module - L / 2) * s : 0, x = p.x + cx * o, z = p.z + sx * o, seed = hash(Math.round(x * 10), Math.round(z * 10)), m = new Matrix4().compose(this.v.set(x, p.y, z), this.q.setFromEuler(this.e.set(0, th, 0)), this.one.set(s, 1, 1)); out.push({ k, x, y: p.y, z, m, seed, paint: this.pick(d.paints, seed), signal: 4 | 16, code: lit ? p.variant : -1 }); } return out;
  }
  private pick(p: readonly (readonly [number, number, number])[] | undefined, s: number): Color { if (!p?.length) return new Color(1, 1, 1); const c = p[Math.floor(s * 7919) % p.length]; return new Color(c[0], c[1], c[2]); }
  private tree(t: Tree): Inst { const kind = LANES[t.species] ?? 'tree-generic', d = PROPS[kind], seed = hash(Math.round(t.x * 10), Math.round(t.z * 10)), h = Math.max(3, t.height) / 10, w = Math.max(.55, Math.min(1.7, (t.radius || 3.2) / 3.3)) ** .7; return { k: this.kind(kind, Math.floor(seed * 97) % (d?.variants ?? 1)), x: t.x, y: t.y, z: t.z, m: new Matrix4().compose(this.v.set(t.x, t.y, t.z), this.q.setFromEuler(this.e.set(0, seed * 6.283, 0)), this.one.set((h + w) / 2, h, (h + w) / 2)), seed, paint: new Color(1, 1, 1), signal: 0, code: -1 }; }

  private kind(name: string, variant: number): Kind {
    const key = `${name}.${variant}`; let k = this.kinds.get(key); if (k) return k; const d = PROPS[name], tree = name.startsWith('tree-') && name !== 'tree-pit'; k = { parked: name.startsWith('parked-'), near: Infinity, who: name.startsWith('signal') ? [[], [], []] : null, lods: [null, null, null], far: d.far, ready: false, tree, big: tree, thin: !!d.noShadow, stuff: [] }; this.kinds.set(key, k); const kk = k;
    void Promise.resolve().then(() => this.ready).then(() => this.pool.ask<PropBuilt>(this.pool.idlest(), { do: 'prop', kind: name, variant }, kk.near < 60 ? 4 : kk.near < 160 ? 9 : 14)).then((o) => { kk.ready = true; this.dirty = true; if (!o) return; kk.stuff = o.stuff; kk.big ||= o.lods[0].ball[3] > 1.25; o.lods.forEach((m, l) => { if (!m.index.length) return; const g = toGeometry(m); lighten(g); const im = new InstancedMesh(g, tree ? this.mats.tree : this.mats.prop, 1); this.grow(im, 8); im.layers.enableAll(); im.count = 0; im.frustumCulled = false; im.visible = false; kk.lods[l] = im; }); const all = kk.lods.filter((m): m is InstancedMesh => !!m); this.upload(all); this.props.add(...all); }); return k;
  }
  private grow(m: InstancedMesh, n: number): void {
    const g = m.geometry, more = (size: number, old?: ArrayLike<number>): InstancedBufferAttribute => { const a = new Float32Array(n * size); if (old) a.set(old); const b = new InstancedBufferAttribute(a, size); b.setUsage(DynamicDrawUsage); return b; };
    m.instanceMatrix = more(16, m.instanceMatrix.array); g.setAttribute('iDat', more(4, g.getAttribute('iDat')?.array)); g.setAttribute('iPaint', more(3, g.getAttribute('iPaint')?.array));
  }
  private put(k: Kind, l: number, i: Inst, f: number): void {
    const m = k.lods[l]; if (!m) return; const n = m.count++; if (n >= m.instanceMatrix.count) this.grow(m, n * 2); i.m.toArray(m.instanceMatrix.array, n * 16); if (k.who) k.who[l][n] = i;
    (m.geometry.getAttribute('iDat') as InstancedBufferAttribute).setXYZW(n, i.seed, i.signal, f, 0); (m.geometry.getAttribute('iPaint') as InstancedBufferAttribute).setXYZ(n, i.paint.r, i.paint.g, i.paint.b);
  }
  /** Refill the instance lists by distance, leaving out what stands behind the camera. Neighbouring levels cross-fade over a few metres. */
  private refill(cone: number): void {
    const { x, y, z } = this.last, l = Math.hypot(this.dir.x, this.dir.z) || 1, fx = this.dir.x / l, fz = this.dir.z / l, s = this.set.props, w = .12; for (const k of this.kinds.values()) for (const m of k.lods) if (m) m.count = 0;
    const lights = this.kinds.get('xmas-angel.0');
    for (const t of [...this.tiles.values(), {inst:this.temporary}]) for (const i of t.inst) {
      if(i.k.parked && this.bays.some(p=>Math.abs(i.x-p.x)<(p.radius??2.2) && Math.abs(i.z-p.z)<(p.radius??2.2))) continue;
      const k = i.k, dx = i.x - x, dz = i.z - z, h = Math.hypot(dx, dz), d = Math.hypot(h, i.y - y) / s, [a, b, far] = k.far, c = k===lights && this.festive!=null ? (this.festive ? 700 : 0) : far; if (d > c || !k.ready || (h > 45 && dx * fx + dz * fz < h * cone)) continue; const step = (edge: number): number => Math.min(1, Math.max(0, (d - edge * (1 - w)) / (edge * w * 2))), u = step(a), v = step(b), e = 1 - step(c * .9);
      if (u < 1) this.put(k, 0, i, 1 - u || 1); if (u > 0 && v < 1) this.put(k, 1, i, u < 1 ? -(1 - u) : 1 - v || 1); if (v > 0) this.put(k, 2, i, v < 1 ? -(1 - v) : e);
    }
    for (const k of this.kinds.values()) for (const m of k.lods) if (m?.count) for (const a of [m.instanceMatrix, m.geometry.getAttribute('iDat') as InstancedBufferAttribute, m.geometry.getAttribute('iPaint') as InstancedBufferAttribute]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; }
  }
  private red = (_: number, phase: number): SignalColour => (phase === 0 ? 'green' : 'red');
  /** Sets every traffic light to what the sim says. Without a sim the first phase has green. */
  signals(of: ((group: number, phase: number) => SignalColour) | undefined): void {
    let any = false; const ask = of ?? this.red; for (const k of this.kinds.values()) if (k.who) k.lods.forEach((m, l) => {
      if (!m) return; const d = m.geometry.getAttribute('iDat') as InstancedBufferAttribute; let moved = false;
      for (let n = 0; n < m.count; n++) { const i = k.who![l][n], c = ask(i.code >> 3, i.code & 7), b = (c === 'green' ? 4 : c === 'amber' ? 2 : c === 'red-amber' ? 3 : 1) | (c === 'green' ? 32 : 16); if (d.getY(n) !== b) { i.signal = b; d.setY(n, b); moved = true; } } if (moved) { d.needsUpdate = true; any = true; }
    }); void any;
  }
  /** Once per frame, with the camera in place: choose the street furniture it can see. */
  frame(c: PerspectiveCamera): void {
    const e = this.v.setFromMatrixPosition(c.matrixWorld), d = this.d.set(0, 0, -1).transformDirection(c.matrixWorld), lens = c.fov * c.aspect; if (!this.dirty && this.last.distanceToSquared(e) < 1.2 && this.dir.dot(d) > .997 && Math.abs(lens - this.lens) < 2) return;
    this.last.copy(e); this.dir.copy(d); this.lens = lens; this.dirty = false; const half = Math.atan(Math.tan((c.fov * Math.PI) / 360) * Math.hypot(1, c.aspect)); this.refill(Math.abs(d.y) > .5 ? -1 : Math.cos(Math.min(3, half + .2)));
  }
  /**
   * Show what one kind of drawing needs and nothing else. The closest shadow map takes the middle level: its windows are set as deep as those of the near one,
   * where a flat far wall would shade them, and the rest of the joinery is not worth its triangles. The wider ones and the mirror make do with less.
   */
  show(v: View): void {
    this.landmarks.show(v, this.want.x, this.want.z, this.hour); this.distance.show(v, { ...this.want, ...this.around });
    const main = v === 'main', sun = v === 'sun0', low = v === 'mirror' || v === 'glimpse', bare = v === 'mirror'; this.slots.use(low); this.nears.visible = main;
    /** Wanted at this level, and, in the picture and its mirror, not hidden by the houses in front. */ const put = (m: Mesh, on: boolean): void => { const b = coat(m).block; if (main && b) b.on = on; m.visible = on && (!(main || bare) || !b || b.seen || !this.veil.on); };
    for (const t of this.tiles.values()) {
      if (t.state !== 'ready') continue; const flat = (v === 'sun2' || t.flat) && !!this.outer.get(this.key(t.i, t.j))?.mesh; for (const m of [t.ground, t.decal]) if (m) put(m, v !== 'sun2' || !flat);
      for (const q of t.quads) {
        const m = main ? q.full : low ? +q.low : sun && q.state === 2 ? 1 : 0; for (const c of q.mids) put(c, m > 0 && !flat);
        if (q.far) put(q.far, m < 1 && !flat);
      }
      if (main) for (const n of t.near.values()) if (n.mesh) put(n.mesh, n.fade > 0);
    }
    // A lit tile that is far enough away shows its plain twin, but keeps its own ground.
    for (const [k, o] of this.outer) if (o.mesh) { const t = this.tiles.get(k), lit = t?.state === 'ready', own = lit && t.flat; o.mesh.geometry.setDrawRange(own && v !== 'sun2' ? o.ground : 0, Infinity); put(o.mesh, v === 'sun2' || (main && !lit) || own); }
    for (const k of this.kinds.values()) k.lods.forEach((m, l) => { if (m) m.visible = m.count > 0 && (main || (low ? l < 2 || k.big : !k.thin && (sun ? l < 2 || k.tree : v === 'sun1' ? k.big : k.tree))); });
  }

  /** `room`: share of the usual time there is for new streets in this picture. */
  update(x: number, _y: number, z: number, dt: number, hour: number, room = 1): void {
    this.wear.update(x, z, dt); this.floor.update(x, z, dt);
    this.want = { x, z }; this.hour = hour; this.stamp++; if (this.stamp % 6 === 0) this.plan(x, z, 2); this.admit(2.5e6 * room); this.write(room < 1 ? 4 : 12); const { mid, near, mirror } = this.set;
    for (const t of this.tiles.values()) {
      if (t.state !== 'ready') continue; t.flat = this.dist(t, x, z) > this.set.plain - (t.flat ? 15 : 0);
      for (const q of t.quads) {
        const d = this.away(q, x, z); q.want = d < mid + (q.want ? 16 : 0); const goal = q.want && q.state === 2 ? 1 : 0; if (q.full !== goal) { q.full = Math.min(1, Math.max(0, q.full + (goal ? dt : -dt) * 1.8)); this.slots.quarter(q.id, q.full); }
        q.low = q.full > .5 && d < mirror + (q.low ? 12 : 0); this.slots.reflect(q.id, q.low); if (q.state === 2 && !q.want && !q.full && d > mid + 50) { for (const m of q.mids) this.discard(m); q.mids = []; q.state = 0; }
      }
      for (const [n, v] of t.near) { const keep = this.reach(t, n, x, z) < near + 14, up = keep && t.quads[(t.slots[n] >> 10) & 3].full >= 1; if (v.mesh) { const f = Math.min(1, Math.max(0, v.fade + (up ? dt : -dt) * 2.4)); if (f !== v.fade) { v.fade = f; this.slots.set(t.slots[n], f); } } if (!keep && v.fade <= 0) { this.discard(v.mesh); t.near.delete(n); } }
      if (Math.abs(hour - t.hour) > .3 && this.stamp % 11 === 0) { t.hour = hour; void this.pool.ask<Uint8Array>(this.worker(t.i, t.j), { do: 'spill', i: t.i, j: t.j, hour }).then((s) => { if (s && this.alive(t)) this.lights.setSpill(t.i, t.j, s); }); }
    }
  }
  /** Road height, or null outside the loaded city. */
  height(x: number, z: number): number | null { const t = this.tiles.get(this.key(Math.floor(x / 256), Math.floor(z / 256))); if (!t?.heights.length) return null; const u = (x - t.i * 256) / 8, v = (z - t.j * 256) / 8, a = Math.min(31, Math.floor(u)), b = Math.min(31, Math.floor(v)), f = u - a, g = v - b, h = t.heights; return (h[b * 33 + a] * (1 - f) + h[b * 33 + a + 1] * f) * (1 - g) + (h[(b + 1) * 33 + a] * (1 - f) + h[(b + 1) * 33 + a + 1] * f) * g; }
  /** For a stuck start: what is still missing. */
  debug(): object { let near = 0, quads = 0; const st: Record<string, number> = {}; for (const t of this.tiles.values()) { st[t.state] = (st[t.state] ?? 0) + 1; for (const n of t.near.values()) if (!n.done) near++; for (const q of t.quads) if (q.state === 1) quads++; } return { st, near, quads, door: this.door.length, signs: this.signs.length + this.inks.length + this.scribe.busy * 24, outer: [...this.outer.values()].filter((o) => !o.done).length, kinds: [...this.kinds].filter(([, k]) => !k.ready).map(([k]) => k), busy: this.pool.busy, ms: this.log.slice(-8), mb: Math.round(this.bytes / 1e6) }; }
  private log: string[] = [];
  get count(): number { let n = 0; for (const t of this.tiles.values()) if (t.state === 'ready') n++; return n; }
  dispose(): void { this.roadCut.tracks.dispose(); this.run++; this.veil.dispose(); for (const t of [...this.tiles.values()]) this.drop(t); for (const o of this.outer.values()) this.discard(o.mesh); this.outer.clear(); this.pool.dispose(); this.scribe.dispose(); this.wear.dispose(); this.floor.dispose(); for (const a of this.door) a.m.geometry.dispose(); this.dot.dispose(); (this.bay.overrideMaterial as MeshBasicMaterial | null)?.dispose(); for (const k of this.kinds.values()) for (const m of k.lods) if (m) { m.geometry.dispose(); m.dispose(); } this.slots.dispose(); }
}
