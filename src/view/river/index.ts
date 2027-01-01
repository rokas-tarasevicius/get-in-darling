import { BufferAttribute, BufferGeometry, Euler, Frustum, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Sphere, Vector3, type MeshStandardMaterial, type ShaderMaterial } from 'three';
import type { Boat, SimWorld } from '../../contracts';
import type { CityView, FrameInput, Quality, SimView } from '../contracts';
import { later, scrap } from '../core/forge';
import { U } from '../core/shared';
import { firstOf, homeOf, secondOf } from './colours';
import { Bed } from './bed';
import { pause } from './pause';
import { Glow } from './glow';
import { fixtures, seat, type Fixture } from './moorings';
import { Berths, riverPaint, type Look } from './paint';
import { unpack } from './shape';
import { Wash } from './wash';
import { RIVER, waterMaterial, waterMesh } from './water';

/** Metres from the river at which its boats are fetched. Most streets never see it. */
const NEAR = 900;
/** Metres from it at which a first picture may show it: whoever begins on a bridge sees water from the start, and not the flat sheet of the map. */ const SEEN = 160;
/** Share of the usual distances at which boats get simpler, and metres to which they are drawn. */
const LOOKS: Record<Quality, { near: number; far: number; wash: number; people: number; shadow: boolean }> = { low: { near: 0.35, far: 900, wash: 260, people: 0.5, shadow: false }, medium: { near: 0.7, far: 1700, wash: 600, people: 0.8, shadow: false }, high: { near: 1, far: 2600, wash: 1100, people: 1, shadow: true }, ultra: { near: 1.4, far: 3100, wash: 1400, people: 1, shadow: true } };
/** Which drawing a boat has: cruisers of the evening are glazed all over. */
const modelOf = (b: Boat): string => (b.kind === 'cruiser' && b.variant >= 3 ? 'glassboat' : b.kind);
/** Ships that are floodlit after dark. */
const FLOOD: Record<string, number> = { belfast: 0.5, tattershall: 0.3, wellington: 0.28 };
/** Lamps a boat shows after dark, in shares of her length and width and metres above the water: kind, across, along, up. */
const LAMPS: Partial<Record<Boat['kind'], readonly [side: number, sideAlong: number, sideUp: number, mast: number, mastAlong: number]>> = { clipper: [0.48, 0.25, 3.35, 5.8, 0.01], cruiser: [0.18, 0.28, 4.4, 5.7, 0.22], launch: [0.22, 0.14, 4.5, 5.8, 0.07], rib: [0.3, -0.4, 2.45, 3.1, -0.4], tug: [0.3, 0.16, 4.4, 5.75, 0.08], police: [0.37, 0.08, 3.1, 4.4, -0.2], fireboat: [0.31, 0.15, 3.2, 4.8, -0.12], lifeboat: [0.3, -0.31, 2.4, 2.7, -0.31], sailing: [0.47, 0.15, 2.2, 13.6, 0.1] };

/** One of each that is never seen: the city makes the shaders of whatever is in the scene in the first seconds, and nobody waits for them on the way to the river. */
const samples = (flat: readonly ShaderMaterial[], paint: MeshStandardMaterial): Mesh[] => { const g = new BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3], ['shade', 4], ['fin', 4]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(size * 3), size)); /* the water itself is a sheet without normals, and with them it would be another shader */ const sheet = new BufferGeometry(); sheet.setAttribute('position', g.getAttribute('position')); return [...flat.map((m) => new Mesh(m.name === 'river-water' ? sheet : g, m)), later(new InstancedMesh(g, paint, 1))].map((m) => { m.visible = false; m.name = 'river-sample'; return m; }); };

/** Water, a wake and the lights in it, for whoever begins beside the river: see `scrap`. */
export const standIns = (at: { x: number; z: number }): Mesh[] => (Bed.away(at.x, at.z) < SEEN ? [new Mesh(scrap({ position: 3 }), waterMaterial()), later(new Wash().mesh), later(new Glow().streaks)] : []);

/** The Thames as one sees it: water at the height of the tide, mud and shingle when it is out, piers, ships that stay, boats that go, their wash and their lights. */
export class RiverView implements SimView {
  private readonly look: Look; private readonly paint: MeshStandardMaterial; private readonly water: ShaderMaterial; private readonly ground = Bed.materials(); private readonly wash = new Wash(); private readonly glow = new Glow(); private surface: Mesh | null = null; private bed: Bed | null = null;
  private berths = new Map<string, Berths[]>(); private asked = new Set<string>(); private queue: string[] = []; private busy = 0; private fixed: Fixture[] | null = null; private gone = false; private started = false; private stamp = 0; private lamps: unknown = null; private lampFrom = new Vector3(1e9, 0, 0);
  private frustum = new Frustum(); private view = new Matrix4(); private ball = new Sphere(); private m = new Matrix4(); private q = new Quaternion(); private e = new Euler(0, 0, 0, 'YXZ'); private one = new Vector3(1, 1, 1); private at = new Vector3(); private eye = new Vector3(); private readonly root = new Group();
  constructor(private readonly city: CityView, private readonly base = import.meta.env.BASE_URL) {
    this.paint = riverPaint(city); this.water = waterMaterial(); this.look = { paint: firstOf({ kind: 'police', variant: 0 }), paint2: secondOf({ kind: 'police', variant: 0 }), load: 0, lit: 0, party: 0, seed: 0, blue: 0, row: 0, flood: 0 };
    for (const o of [this.wash.mesh, this.glow.streaks]) o.userData.patient = true; this.root.add(this.wash.mesh, this.glow.streaks, later(this.glow.sparks), ...samples([this.water, ...this.ground], this.paint)); later(this.root).visible = false; city.add(this.root);
    city.alsoWait?.push((x, z) => (Bed.away(x, z) < SEEN ? ((this.started = true), this.start({ x, z })) : null));
  }
  /** Everything there is, for pictures. The game never waits for it: what is needed comes by itself once the river is near. */
  async load(): Promise<void> { await this.start(); while (this.queue.length || this.busy) { this.pump(); await new Promise((f) => setTimeout(f, 30)); } }
  private pump(): void { while (this.queue.length && this.busy < 2) void this.fetch(this.queue.shift()!); }
  private starting?: Promise<void>;
  private start(at?: { x: number; z: number }): Promise<void> {
    return (this.starting ??= (async () => {
      this.bed = await Bed.load(`${this.base}models/river/bed.bin`, this.ground, at); if (this.gone) return; this.surface = waterMesh(this.bed.water, this.bed.tris, this.water); this.root.add(this.surface, this.bed.group); this.root.visible = true; U.uRiver.value = 1;
    })().catch((error) => { console.warn('The river keeps its old water', String(error)); }));
  }
  private async fetch(name: string): Promise<void> {
    this.busy++; try {
      const r = await fetch(`${this.base}models/river/${name}.bin`, { signal: AbortSignal.timeout(45000) }); if (!r.ok || r.headers.get('content-type')?.startsWith('text/html')) throw new Error(String(r.status)); const shapes: BufferGeometry[] = [];
      for await (const g of unpack(await r.arrayBuffer())) { shapes.push(g); await pause(); } if (this.gone) return; this.berths.set(name, shapes.map((g, i) => new Berths(g, this.paint, this.city, LOOKS[this.city.quality].shadow && i === 1)));
    } catch (error) { console.warn(`No boat called ${name}`, String(error)); } finally { this.busy--; }
  }
  /** The drawing at a level, or the nearest there is. Asks for it when it is missing. */
  private shape(name: string, level: number): Berths | null { const b = this.berths.get(name); if (b) return b[level]; if (!this.asked.has(name)) { this.asked.add(name); this.queue.push(name); } return null; }

  update(sim: SimWorld, alpha: number, f: FrameInput): void {
    const { river } = sim, { camera } = this.city; if (!river || this.gone) return; this.stamp++;
    const eye = this.eye.setFromMatrixPosition(camera.matrixWorld); if (!this.started) { if (this.stamp > 20 && Bed.away(eye.x, eye.z) < NEAR) { this.started = true; void this.start(); } else return; }
    this.pump();
    const Q = LOOKS[this.city.quality], level = river.level, time = sim.time + (alpha * 1) / 60; this.fixed ??= fixtures(sim.map); RIVER.uLevel.value = level; const wind = f.weather.wind; RIVER.uChop.value = Math.min(1, 0.15 + wind * 0.07); RIVER.uDrift.value.x += river.stream * 0.8 * f.dt; RIVER.uDrift.value.y += river.stream * 0.12 * f.dt; if (this.surface) this.surface.position.y = level; this.bed?.update(level, eye);
    const out = Bed.away(eye.x, eye.z) < Q.far + 200; this.root.visible = !!this.surface; if (!out) { for (const b of this.berths.values()) for (const l of b) l.finish(); this.wash.begin(); this.wash.finish(); return; }
    camera.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const night = f.clock.minutes < 480 || f.clock.minutes > 960, dark = U.uLampsOn.value;
    this.wash.begin(); this.glow.begin(); this.columns();
    const boats = [...river.boats].map((b) => ({ b, d: Math.hypot(b.x - eye.x, b.z - eye.z) })).sort((p, r) => p.d - r.d);
    for (const { b, d } of boats) {
      if (d > Q.far) break; const x = b.x + Math.sin(b.heading) * b.speed * (alpha - 1) / 60, z = b.z - Math.cos(b.heading) * b.speed * (alpha - 1) / 60; if (d < Q.wash && b.speed > 0.6) this.wash.add(b, river);
      if (dark > 0.02 && night) this.lampsOf(b, x, z, dark);
      this.ball.center.set(x, b.y + 2, z); this.ball.radius = b.length * (b.kind === 'sailing' ? 1 : 0.62); if (!this.frustum.intersectsSphere(this.ball)) continue;
      const level_ = d < b.length * 2.1 * Q.near + 8 ? 0 : d < b.length * 8 * Q.near + 40 ? 1 : 2, s = this.shape(modelOf(b), level_); if (!s) continue; const L = this.look, seed = (((b.id * 0.61803) % 1) + 1) % 1;
      L.paint = firstOf(b); L.paint2 = secondOf(b); L.load = b.load * Q.people; L.lit = b.kind === 'eight' ? 0 : 1; L.party = b.party ? 1 : 0; L.seed = seed; L.flood = 0; L.blue = b.blue ? 1 : 0; L.row = b.kind === 'eight' && b.speed > 0.4 ? ((time * 0.48 + seed) % 1) * 2.06 + 0.001 : 0;
      this.e.set(b.pitch, -b.heading, -b.roll); s.add(this.m.compose(this.at.set(x, b.y, z), this.q.setFromEuler(this.e), this.one), L);
    }
    for (const o of this.fixed) {
      const d = Math.hypot(o.x - eye.x, o.z - eye.z); if (d - o.radius > Math.min(o.far, Q.far) * (Q.near < 1 ? 0.6 : 1)) continue; const y = o.how === 'stand' ? o.ground : level; this.ball.center.set(o.x, y + 3, o.z); this.ball.radius = o.radius + (o.model === 'belfast' ? 20 : 6); if (o.how === 'brow') { if (Number.isNaN(o.ground)) continue; this.ball.center.set((o.x + o.to!.x) / 2, 4, (o.z + o.to!.z) / 2); } if (!this.frustum.intersectsSphere(this.ball)) continue;
      const near = Math.max(0, d - o.radius), s = this.shape(o.model, near < Math.max(45, o.radius * 0.7) * Q.near + 6 ? 0 : near < Math.max(260, o.radius * 7) * Q.near ? 1 : 2); if (!s) continue; const L = this.look, k = { kind: 'launch', variant: o.variant } as const; L.paint = o.model.startsWith('hb-') || o.model === 'dutch' ? homeOf(o.variant) : firstOf(k); L.paint2 = secondOf(k); L.load = o.load * Q.people * (night && dark > 0.5 ? 0.6 : 1); L.lit = o.lit; L.party = 0; L.seed = ((o.x * 0.317 + o.z * 0.173) % 1 + 1) % 1; L.blue = 0; L.row = 0; L.flood = FLOOD[o.model] ?? 0; s.add(seat(o, level, time, this.m), L);
    }
    for (const b of this.berths.values()) for (const l of b) l.finish(); this.wash.finish(); this.glow.finish();
  }
  /** Red to port, green to starboard, white ahead and astern: a lamp shows only where the rules let it. */
  private lampsOf(b: Boat, x: number, z: number, dark: number): void {
    const sx = Math.sin(b.heading), sz = -Math.cos(b.heading), rx = -sz, rz = sx, y = b.y, ex = this.eye.x - x, ez = this.eye.z - z, D = Math.hypot(ex, ez) || 1, ahead = (ex * sx + ez * sz) / D, right = (ex * rx + ez * rz) / D, { glow } = this, L = b.length, W = b.width; void dark;
    if (b.kind === 'eight') { glow.add(x + sx * L * 0.48, y + 0.3, z + sz * L * 0.48, 1, 0.95, 0.85, 0.05, 8, false); return; }
    if (b.kind === 'bargebox' || b.kind === 'bargesand' || b.kind === 'lighter' || b.kind === 'firework') { glow.add(x - sx * L * 0.45, y + 2.4, z - sz * L * 0.45, 1, 0.92, 0.8, 0.07, 9); return; }
    const l = LAMPS[b.kind]; if (l) { const [w, a, up, mast, ma] = l; if (ahead > -0.38) { if (right < 0.06) glow.add(x + sx * a * L - rx * w * W, y + up, z + sz * a * L - rz * w * W, 1, 0.03, 0.01, 0.1, 16); if (right > -0.06) glow.add(x + sx * a * L + rx * w * W, y + up, z + sz * a * L + rz * w * W, 0.01, 0.95, 0.25, 0.1, 13); glow.add(x + sx * ma * L, y + mast, z + sz * ma * L, 1, 0.94, 0.84, 0.1, 18); } else glow.add(x - sx * L * 0.49, y + 1.9, z - sz * L * 0.49, 1, 0.94, 0.84, 0.09, 13); }
    // cabins with the lights on, and the music
    const rows = b.kind === 'clipper' || b.kind === 'cruiser' || b.kind === 'launch' ? 4 : 0; for (let i = 0; i < rows; i++) { const o = (i / (rows - 1) - 0.5) * L * 0.6, side = right > 0 ? 1 : -1; let r = 1, g = 0.72, q = 0.42, k = 1.6; if (b.party) { const t = (U.uCalm.value ? 0 : Math.floor(U.uTime.value * 2.1)) * 0.31 + i * 0.29 + b.id * 0.37, c = (p: number): number => (0.5 + 0.5 * Math.cos(6.283 * (t + p))) ** 2; r = c(0); g = c(0.33); q = c(0.67); k = 3.4; } glow.add(x + sx * o + rx * side * W * 0.46, y + 2.7, z + sz * o + rz * side * W * 0.46, r, g, q, 0.05, k); }
    if (b.blue && (U.uCalm.value || (U.uTime.value * 2.3) % 1 > 0.5)) glow.add(x, y + 3.5, z, 0.05, 0.2, 1, 0.2, 40);
  }
  /** Street lamps by the water. The city tells us when it has others. */
  private columns(): void {
    const all = this.city.lamps; if (!all || (all === this.lamps && this.lampFrom.distanceToSquared(this.eye) < 3600)) return; this.lamps = all; this.lampFrom.copy(this.eye);
    // one lamp for every stretch of bank: closer than that their columns run together
    const D = (l: { x: number; z: number }): number => Math.hypot(l.x - this.eye.x, l.z - this.eye.z), cell = new Set<string>(), pick = <T extends { x: number; z: number }>(l: readonly T[], step: number, far: number, most: number): T[] => l.map((o) => ({ o, d: D(o) })).filter((p) => p.d < far).sort((p, q) => p.d - q.d).filter(({ o, d }) => { const s = step * (1 + d / 350), k = `${step}/${Math.round(o.x / s)}/${Math.round(o.z / s)}`; if (cell.has(k)) return false; cell.add(k); return true; }).slice(0, most).map(({ o }) => o);
    const near = pick(all.filter((l) => l.y > 2 && Bed.wet(l.x, l.z, 34)), 20, 620, 54), shine = pick(this.bed?.shine ?? [], 42, 1200, 40);
    this.glow.shore([...near.map(({ x, y, z, r, g, b }) => { const k = 80 / Math.max(r, g, b, 1e-3); return { x, y, z, r: r * k, g: g * k, b: b * k }; }), ...shine.map((l) => ({ ...l, r: l.r * 80, g: l.g * 80, b: l.b * 80 }))]);
  }
  dispose(): void { this.gone = true; U.uRiver.value = 0; this.city.remove(this.root); this.wash.dispose(); this.glow.dispose(); this.surface?.geometry.dispose(); this.water.dispose(); this.bed?.dispose(); for (const b of this.berths.values()) for (const l of b) l.dispose(); this.paint.dispose(); }
}
