import { Color, Frustum, Group, Matrix4, Object3D, Sphere } from 'three';
import { readCabKit } from '../../contracts/sim';
import type { Ped, PedAnim, SimWorld } from '../../contracts/sim';
import type { CityView, FrameInput, SimView } from '../contracts';
import { later } from '../core/forge';
import { SunPatches } from '../core/patches';
import { boarding } from './boarding';
import { windowFigure } from './windows';
import { Contact } from './contact';
import { AnimalActor } from './animals';
import { Actor } from './actor';
import { cast, firstBodies, lookFor, nextBodies, mannequins, plain, type Body, type Look } from './cast';
import { Haberdashery } from './gear';
import { seasonOf, wardrobes, type Season } from './wardrobe';
import { CrowdModel, crowdReady, RainGear } from './crowd';
import { cityModels, type Lease, type Models } from './models';
import { doorway } from './door';

export { cast, bodies, lookFor, type Look, type Body, type Prop } from './cast';
export { Models } from './models';
export { standIns } from './crowd';

type City = Pick<CityView, 'add' | 'remove' | 'adopt' | 'camera' | 'quality' | 'renderer' | 'prepare'>;
interface State {
  ped: Ped;
  character: string;
  seed: number;
  underTen?: boolean;
  look: Look;
  fallback: Body;
  anim: PedAnim;
  since: number;
  distance: number;
  phase: number;
  frame: number;
  /** The body they were meant to have, while somebody else's stands in for it. */
  waits?: Body;
  /** What they were seen doing before this. */
  was?: PedAnim;
  actor?: Actor | AnimalActor;
  loading?: boolean;
  retryAfter?: number;
  near?: boolean;
}

export function animation(p: Ped): PedAnim {
  if (p.underTen) return p.anim === 'walk' || p.anim === 'run' ? p.anim : 'idle';
  if (p.anim === 'enter' || p.anim === 'exit' || p.anim === 'fall') return p.anim;
  return p.hailing ? 'hail' : p.anim;
}

/** Getting in and out of a seat is for the door of our own cab, the only one that knows where the seat is. Whoever goes through
 * the door of a house, a station or somebody else's cab stands in it for a moment: they used to sit down on air there. */
export function stance(anim: PedAnim, boarded?: number): PedAnim {
  if (boarded !== undefined) return boarded < 0 ? 'walk' : 'enter';
  return anim === 'enter' || anim === 'exit' ? 'idle' : anim;
}

/** Up close, stream the fitted actor. Elsewhere share body palettes and geometry
 * across a whole pavement. No sim object, seed or clock is mutated. */
export class PeopleView implements SimView {
  /** Figures of people with a name who stand near the cab, held ready before the camera sees them. */
  private known = new Map<Body, { seen: number; lease?: Lease }>();
  private group = new Group();
  private models: Models;
  private crowd = new Map<Body, CrowdModel>();
  private states = new Map<number, State>();
  private visible: State[] = [];
  private transform = new Object3D();
  private shade = new Color();
  private clip = new Matrix4();
  private frustum = new Frustum();
  private sphere = new Sphere(undefined, 1.39);
  private contact = new Contact(this.group);
  private rain: RainGear;
  private shop: Haberdashery;
  private season: Season = 'cold';
  private rested = false;
  /** The picture is the front page's: people are small in it, off to the side. */ posing = false;
  private asked = new Set<Body>();
  private sun: SunPatches;
  private unseen: Actor[] = [];
  private frame = 0;
  private disposed = false;
  private loading?: Promise<void>;
  private active = 0;

  constructor(private city: City) {
    this.models = cityModels(city);
    this.group.name = 'People';
    this.rain = new RainGear(this.group, city);
    this.shop = new Haberdashery(this.group, city);
    this.sun = new SunPatches(city);
    city.add(this.group);
  }
  load() {
    return (this.loading ??= this.prepare());
  }
  private async prepare() {
    await crowdReady;
    await Promise.all(firstBodies.map((body) => this.enlist(body)));
    if (!this.disposed) await this.stand(firstBodies[0], mannequins(firstBodies[0]));
  }
  private async enlist(body: Body) {
    if (this.disposed || this.crowd.has(body)) return;
    const lease = await this.models.acquire(body);
    if (this.disposed) lease.release();
    else this.crowd.set(body, new CrowdModel(this.group, this.city, lease));
  }
  /** Everybody the front page did not wait for, one by one. */
  async rest() {
    await this.load();
    await Promise.all(nextBodies.map((body) => this.enlist(body).catch((e) => console.warn('Somebody in the street is late', body, e))));
    const wings = this.disposed ? undefined : await this.stand(firstBodies[1], plain(firstBodies[1])).catch(() => undefined);
    if (wings) void this.city.prepare?.(wings); // one at a time and last of all: nobody else has to wait for that
    this.rested = true;
    await this.change();
  }
  /** Fetches whoever is about in this part of the year, one by one, and lets those go who are not. */
  private async change() {
    const season = this.season;
    for (const body of wardrobes[season])
      if (this.season === season && !this.crowd.has(body) && !this.asked.has(body)) {
        this.asked.add(body);
        await this.enlist(body).catch((e) => console.warn('Somebody in the street is late', body, e));
        this.asked.delete(body);
        await new Promise((go) => setTimeout(go, 250));
      }
    if (this.disposed || this.season !== season) return;
    for (const [body, model] of this.crowd) if (!wardrobes[season].includes(body) && !firstBodies.includes(body)) {
      for (const [id, s] of this.states) if (s.fallback === body) { s.actor?.dispose(); this.states.delete(id); }
      this.crowd.delete(body);
      model.dispose();
    }
  }
  /** Whoever stands in for a body that has not come yet. */
  private standIn(body: Body, seed: number): Body {
    if (this.crowd.has(body)) return body;
    const here = wardrobes[this.season].filter((b) => this.crowd.has(b) && b.includes('f') === body.includes('f')), all = here.length ? here : firstBodies.filter((b) => b.includes('f') === body.includes('f'));
    return all[(seed >>> 3) % all.length];
  }
  /** Behind the scenes, so that the city makes the shaders of people close by before the first of them comes close. */
  private async stand(body: Body, looks: readonly Look[]) {
    const wings = later(new Group());
    wings.visible = false;
    wings.updateMatrixWorld = () => {}; // nobody sees them, so their hundred-odd joints need no place
    this.group.add(wings);
    for (const look of looks) {
      const actor = new Actor(await this.models.acquire(body), look, this.city);
      if (this.disposed) return actor.dispose();
      this.unseen.push(actor);
      wings.add(actor.root);
    }
    return wings;
  }

  /** Somebody with a name is near, perhaps behind the camera or round the corner of the cab. By the time they walk over, their own figure is there. */
  private expect(character: string) {
    const look = Object.hasOwn(cast, character) ? cast[character] : undefined;
    if (!look || look.animal) return;
    const { body } = look,
      held = this.known.get(body);
    if (held) {
      held.seen = this.frame;
      return;
    }
    if (this.known.size >= 6) return;
    const next: { seen: number; lease?: Lease } = { seen: this.frame };
    this.known.set(body, next);
    this.models.acquire(body).then(
      (lease) => {
        if (this.disposed || this.known.get(body) !== next) lease.release();
        else next.lease = lease;
      },
      () => {
        // Asked for again when they come close; not sixty times a second.
        setTimeout(() => {
          if (this.known.get(body) === next) this.known.delete(body);
        }, 4000);
      }
    );
  }
  /** Whoever has been gone for a few seconds is let go of. */
  private forget(all = false) {
    for (const [body, held] of this.known)
      if (all || (held.lease && this.frame - held.seen > 300)) {
        held.lease?.release();
        this.known.delete(body);
      }
  }

  private async promote(state: State) {
    if (state.look.animal) {
      state.actor = new AnimalActor(state.look);
      this.group.add(state.actor.root);
      return;
    }
    state.loading = true;
    this.active++;
    try {
      const lease =
        (state.anim === 'exit' && this.models.loaded(state.look.body)) || (await this.models.acquire(state.look.body));
      if (this.disposed || this.states.get(state.ped.id) !== state || !state.near) {
        lease.release();
        return;
      }
      try {
        state.actor = new Actor(lease, state.look, this.city);
      } catch (error) {
        lease.release();
        throw error;
      }
      this.group.add(state.actor.root);
    } catch (error) {
      state.retryAfter = this.frame + 600;
      console.warn('Using the crowd model for', state.look.body, error);
      return;
    } finally {
      this.active--;
      state.loading = false;
    }
  }

  update(sim: SimWorld, alpha: number, f: FrameInput) {
    if (this.disposed) return;
    const { camera, quality } = this.city,
      low = quality === 'low';
    const maxActors = low ? 4 : 12;
    const time = sim.time + alpha / 60;
    const manifest = boarding(this.city);
    const door = doorway(this.city);
    manifest.observe(sim.peds, time, sim.cab); // The door is usually outside the camera frustum.
    door.observe(sim.peds, time, sim.cab);
    this.frame++;
    const { month, minutes, weekday } = f.clock;
    manifest.when = { month, minutes, weekday, rain: f.weather?.rain ?? 0 };
    const season = seasonOf(month);
    if (season !== this.season) {
      this.season = season;
      if (this.rested) void this.change();
    }
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(
      this.clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    );
    this.visible.length = 0;
    this.forget();
    const window = windowFigure(sim, f.clock.month);
    for (const ped of window ? [...sim.peds, window] : sim.peds) {
      const { id, character, look: seed, x, y, z } = ped;
      if (character && sim.cab && Math.hypot(x - sim.cab.x, z - sim.cab.z) < 45) this.expect(character);
      this.sphere.center.set(x, y + 1, z);
      if (!door.busy(ped) && !this.frustum.intersectsSphere(this.sphere)) continue;
      let s = this.states.get(id);
      const anim = animation(ped);
      // Whoever has had to make do with another body gets their own when it is there, if nobody can see it happen.
      const swap = !!s?.waits && s.distance > (this.posing ? 14 : 40) && !s.actor && this.crowd.has(s.waits);
      if (!s || swap || s.character !== character || s.seed !== seed || s.underTen !== ped.underTen) {
        s?.actor?.dispose();
        let look = manifest.street(ped);
        // A passer-by keeps the body they were first seen in, near or far. Whoever has a name waits for their own.
        const meant = look.body, body = character ? meant : this.standIn(meant, seed);
        if (body !== meant) look = { ...look, body };
        manifest.wears(ped, look);
        s = {
          ped,
          character,
          seed,
          underTen: ped.underTen,
          look,
          anim,
          since: time,
          distance: 0,
          phase: ped.phase || id * 2.39996,
          waits: body !== meant ? meant : undefined,
          fallback: this.standIn(wardrobes[season].includes(look.body) || this.crowd.has(look.body) ? look.body : lookFor('', seed, manifest.when).body, seed),
          frame: this.frame,
        };
        this.states.set(id, s);
      }
      s.frame = this.frame;
      s.ped = ped;
      s.distance = camera.position.distanceTo(this.sphere.center);
      if (s.anim !== anim) {
        s.was = s.anim;
        s.since = time;
        s.anim = anim;
      }
      const pace = ped.speed > 0 ? ped.speed * (anim === 'run' ? 2.83 : 4.61) : anim === 'run' ? 9 : 6;
      s.phase += f.dt * pace;
      this.visible.push(s);
    }
    for (const [id, s] of this.states) {
      if (s.frame !== this.frame) {
        s.actor?.dispose();
        this.states.delete(id);
      }
    }
    this.visible.sort((a, b) => Number(!!b.character) - Number(!!a.character) || a.distance - b.distance);
    this.contact.begin(this.visible.length);
    let slots = maxActors;
    // Somebody with a name does not queue behind a stranger, only behind one another.
    let turn = !this.visible.some((s) => s.character && s.loading);
    for (const s of this.visible) {
      const { ped, look, distance } = s;
      // A raised umbrella is also a standing pose at speed zero.
      const still = ped.speed === 0 && (s.anim === 'umbrella' || s.anim === 'drunk');
      const threshold = (s.character ? 42 : low ? 5 : 8) + (s.actor ? 1 : 0);
      const leaving = s.anim === 'exit' && !!s.character;
      s.near = distance < threshold && (slots > 0 || leaving);
      if (s.near) {
        slots--;
        if (!s.actor && !s.loading && (!this.active || leaving || (s.character && turn)) && this.frame >= (s.retryAfter ?? 0)) {
          if (s.character) turn = false;
          void this.promote(s);
        }
      } else if (s.actor) {
        s.actor.dispose();
        s.actor = undefined;
      }
      const eased = Math.min(1, Math.max(0, (time - s.since) / 0.55));
      const roll = (((s.seed * 0.61803398875) % 1) + 1) % 1, manner = look.gear?.some((g) => g.kind === 'tote') ? 0.28 + 0.4 * roll : roll;
      const o = this.transform;
      o.position.set(ped.x, ped.y, ped.z);
      o.rotation.y = Math.PI - ped.heading;
      // Between the pavement and the bench they are where the door says, not where the sim left them.
      const boarded = door.place(ped, look, time, f.cab ?? sim.cab, o);
      const anim = stance(s.anim, boarded);
      const transition = boarded ?? Math.min(1, Math.max(0, (time - s.since) / (s.anim === 'fall' ? 0.48 : 1.08)));
      if (s.character !== 'erin' && !((boarded ?? 0) > 0.3)) this.contact.put(o.position.x, ped.y, o.position.z, anim === 'fall' ? transition : 0);
      if (distance < 60 && anim !== 'fall' && !boarded) this.sun.add(o.position.x, ped.y, o.position.z, ped.heading, 0, 0.44, 0.3, look.height);
      if (s.actor) {
        const { root } = s.actor;
        root.position.copy(o.position);
        root.rotation.y = o.rotation.y;
        if (s.actor instanceof Actor)
          s.actor.costume(f.clock.month, f.cab && readCabKit(f.cab)?.scarf, f.clock.minutes, time);
        if (s.actor instanceof Actor) {
          const inside = Math.max(0, boarded ?? 0) ** 2;
          const day = Math.max(0, Math.min(1, 3 * Math.cos(((f.clock.minutes - 780) * Math.PI) / 720)));
          this.shade.setScalar(1 - inside * (0.55 - 0.43 * day)); // as dark as the seated figures
          s.actor.shade(this.shade, inside);
        }
        s.actor.street(anim, time, s.phase, transition, f.dt, still, manner, s.was, eased);
        if (s.actor instanceof Actor && !(boarded !== undefined && boarded > 0)) s.actor.carry(this.shop, anim, distance);
      } else {
        if (
          look.animal ||
          (look.age < 18 && !ped.underTen) ||
          look.props?.includes('door') ||
          (s.character && s.fallback !== look.body)
        )
          continue;
        const crowd = this.crowd.get(s.fallback);
        if (!crowd) continue;
        const scale = look.height / crowd.height;
        o.scale.set(scale * (look.build ?? 1), scale, scale);
        o.updateMatrix();
        crowd.put(
          o.matrix,
          look,
          distance > (low ? 13 : 24),
          anim,
          time + ped.id * 0.37,
          s.phase,
          transition,
          this.rain,
          still,
          this.shop,
          distance,
          manner,
          s.was,
          eased
        );
      }
    }
    for (const model of this.crowd.values()) model.flush(this.city.renderer);
    this.rain.flush();
    this.shop.flush();
    this.sun.finish();
  }

  get stats() {
    return { visible: this.visible.length, near: this.visible.filter((s) => s.actor).length, streaming: this.active };
  }
  dispose() {
    this.disposed = true;
    this.city.remove(this.group);
    this.forget(true);
    for (const s of this.states.values()) s.actor?.dispose();
    this.states.clear();
    for (const actor of this.unseen.splice(0)) actor.dispose();
    for (const model of this.crowd.values()) model.dispose();
    this.rain.dispose();
    this.shop.dispose();
    this.sun.dispose();
    this.contact.dispose();
    this.crowd.clear();
    this.visible.length = 0;
  }
}
