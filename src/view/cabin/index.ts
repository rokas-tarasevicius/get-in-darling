import {
  Color,
  Vector3,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  PointLight,
  Scene,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
  type Group,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Bones } from '../core/bones';
import { slim } from '../core/slim';
import type { CityView, FrameInput } from '../contracts';
import { readCabKit } from '../../contracts/sim';
import { framing, trimCab } from './framing';
import { Luggage } from './luggage';
import { AnimalActor } from '../people/animals';
import { Actor } from '../people/actor';
import { cityModels, type Models } from '../people/models';
import { boarding } from '../people/boarding';
import { seatOrder, sit } from '../people/seats';
import { lookFor, mannequins, streetBodies } from '../people/cast';
import type { Performance } from '../people/acting';
import { company, listenerTarget, lookAngle } from './attention';
import { rearStreet } from './street';

export type { Performance, MouthCue } from '../people/acting';
export type Direction = Readonly<Record<string, Performance>>;

function freeCab(cab: Group) {
  cab.removeFromParent();
  cab.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
}

/** Render before the HUD or the in-world mirror. The caller owns the renderer and any city feed. */
export class CabinView {
  private scene = new Scene();
  private luggage = new Luggage(this.scene);
  private camera = new PerspectiveCamera(19, 3.2, 0.12, 8);
  private target: WebGLRenderTarget;
  private models: Models;
  private seats: Array<{ id: string; actor: Actor | AnimalActor }> = [];
  private street = rearStreet();
  private cabin?: Group;
  private together = new Vector3();
  private ids: string[] = [];
  private revision = 0;
  private disposed = false;
  private travel = 0;
  private turn = 0;
  private sky = new HemisphereLight(0x9bb6df, 0xaf7969, 0.8);
  private key = new PointLight(0xffc28a, 2, 4);
  private rim = new PointLight(0x93beff, 2, 3);
  private bounce = new PointLight(0xffd5b9, 0.35, 2);
  private brakeLight = new Color(0xff4727);
  private light = { r: 0, g: 0, b: 0, sun: 0 };
  private daylight = new Color(0xe0eaff);
  private incident = new Color();
  private loading?: Promise<void>;

  constructor(
    private city?: Pick<CityView, 'lightAt'>,
    width = 768,
    height = 240
  ) {
    this.models = cityModels(city);
    // The high quality target is already supersampled for a 600px mirror.
    // Avoid a second four-sample HDR surface and its resolve every frame.
    this.target = new WebGLRenderTarget(width, height);
    this.camera.aspect = width / height;
    this.scene.matrixWorldAutoUpdate = false; // `paint` does it
    this.scene.background = new Color(0x171e2a);
    this.scene.add(this.sky, this.key, this.rim, this.bounce, this.street);
    this.rim.position.set(0.77, 1.84, 1.95);
    this.bounce.position.set(-0.26, 1.23, 0.71);
    this.texture.name = 'Cab mirror';
    this.texture.repeat.x = -1;
    this.texture.offset.x = 1;
  }
  get texture() {
    return this.target.texture;
  }

  load() {
    return (this.loading ??= this.loadCab().catch((error) => {
      this.loading = undefined;
      throw error;
    }));
  }
  private async loadCab() {
    const url = new URL(import.meta.env.BASE_URL + 'models/vehicles/cab-0.glb', document.baseURI);
    const cab = (await slim(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)).loadAsync(url.href)).scene;
    if (this.disposed) {
      freeCab(cab);
      return;
    }
    this.cabin = cab;
    for (const node of cab.children) node.visible = /^(Body|DoorR.|TipUp.)$/.test(node.name);
    cab.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      if (o.material.name === 'Glass') o.material.opacity = 0.074;
      if (o.material.name === 'Tint') o.visible = false;
    });
    trimCab(cab);
    this.scene.add(cab);
  }

  private paint(renderer: WebGLRenderer) {
    this.scene.updateMatrixWorld();
    Bones.send(renderer, this.scene);
    renderer.render(this.scene, this.camera);
  }
  /** Has every shader of the back seat made while nobody is in it: when the first fare got in, that used to stop the picture for a sixth of a second.
   * `turn` resolves when the next piece may be drawn; one at a time, so that no single picture has to wait for all of them. */
  async warm(renderer: WebGLRenderer, turn: () => Promise<void>) {
    await this.load();
    const actors: Actor[] = [];
    try {
      for (const look of mannequins(streetBodies[0])) {
        const actor = new Actor(await this.models.acquire(look.body), look);
        actors.push(actor);
        actor.root.visible = false;
        this.scene.add(actor.root);
      }
      const { cabin, scene, camera, target } = this,
        pieces = [cabin!, ...actors.map((a) => a.root)];
      if (this.disposed || this.seats.length) return;
      await renderer.compileAsync(scene, camera);
      for (const piece of pieces) {
        await turn();
        if (this.disposed || this.seats.length) return; // Somebody got in meanwhile.
        const prev = renderer.getRenderTarget();
        for (const p of pieces) p.visible = p === piece;
        renderer.setRenderTarget(target);
        this.paint(renderer);
        renderer.setRenderTarget(prev);
        cabin!.visible = true;
      }
      await turn();
    } finally {
      if (this.cabin) this.cabin.visible = true;
      for (const a of actors) a.dispose();
    }
  }

  /** Roster changes are atomic. A superseded request cannot repopulate a dropped fare. */
  async setPassengers(ids: readonly string[]) {
    if (this.disposed) return;
    ids = seatOrder(ids);
    const looks = this.city ? boarding(this.city).seat(ids) : ids.map((id) => lookFor(id));
    const version = ++this.revision;
    const next: typeof this.seats = [];
    try {
      if (ids.length && !this.cabin) await this.load();
      for (const [index, id] of ids.entries()) {
        if (this.disposed || version !== this.revision) return;
        const look = looks[index];
        if (look.animal) {
          next.push({ id, actor: new AnimalActor(look) });
          continue;
        }
        const lease = this.models.loaded(look.body) ?? (await this.models.acquire(look.body));
        if (this.disposed || version !== this.revision) {
          lease.release();
          return;
        }
        try {
          next.push({ id, actor: new Actor(lease, look) });
        } catch (error) {
          lease.release();
          throw error;
        }
      }
      if (this.disposed || version !== this.revision) return;
      for (const s of this.seats) s.actor.dispose();
      this.seats = next;
      this.ids = next.map((s) => s.id);
      for (const [i, { actor }] of next.entries()) {
        sit(actor.root, this.ids, i, (name) => this.cabin!.getObjectByName(name)!);
        this.scene.add(actor.root);
      }
    } finally {
      if (this.seats !== next) for (const s of next) s.actor.dispose();
    }
  }

  render(renderer: WebGLRenderer, f: FrameInput, direction: Direction = {}, rear?: Texture) {
    const cab = f.cab,
      dt = f.dt,
      count = this.seats.length;
    const day = Math.max(0, Math.min(1, (Math.cos(((f.clock.minutes - 780) * Math.PI) / 720) + 0.12) * 3.5));
    this.travel += (cab?.speed ?? 0) * dt;
    this.turn += ((cab?.yawRate ?? 0) * 0.26 - this.turn) * (1 - Math.exp(-dt * 3));
    const u = this.street.material.uniforms;
    u.day.value = day;
    u.distanceM.value = this.travel;
    u.turn.value = this.turn;
    u.wet.value = f.weather.rain;
    u.useRear.value = !!rear;
    u.rear.value = rear ?? null;
    const pass = this.travel * 0.31;
    const pulse = Math.pow(0.5 + 0.5 * Math.cos(pass), 2);
    this.city?.lightAt(f.focus.x, f.focus.y + 1.55, f.focus.z, this.light);
    const { r, g, b } = this.light;
    this.key.position.set(-0.63 + 0.17 * Math.sin(pass), 1.97, 0.86 + 0.52 * Math.sin(pass));
    this.key.color.set(0xffcda0).lerp(this.daylight, day);
    // lightAt is HDR. Keep the colour of a nearby lamp but apply its
    // intensity only once, with a soft shoulder when stopped directly under it.
    const peak = Math.max(r, g, b);
    if (this.city) this.key.color.lerp(this.incident.setRGB(r, g, b).multiplyScalar(1 / Math.max(1, peak)), 0.38);
    this.key.intensity = 1.4 + 1.48 * pulse + day * 0.76 + (0.56 * peak) / (1 + peak);
    this.rim.intensity = 1.22 + 0.7 * Math.sin(pass + 0.24) + day * 1.8;
    this.sky.intensity = 1.28 + day * 1.38;
    this.bounce.color.set(0xffdbbd).lerp(this.brakeLight, cab?.brake ?? 0);
    this.bounce.intensity = 0.34 + (cab?.brake ?? 0) * 0.19;
    if (cab && readCabKit(cab)?.darkTunnel && this.ids.includes('laurie')) {
      this.sky.intensity = 0.08;
      this.rim.intensity = 0.08;
      this.bounce.intensity = 0;
      this.key.color.set(0xff5291);
      this.key.intensity = 0.28 + 0.21 * Math.sin(f.time * 4.7);
    }
    // Establish the eye line from rest measurements so braking, nods and
    // glances move within the frame instead of dragging the camera.
    let bottom = Infinity,
      top = -Infinity;
    for (const { actor } of this.seats) {
      bottom = Math.min(bottom, actor.eyeHeight);
      top = Math.max(top, actor.eyeHeight);
    }
    const kit = cab && readCabKit(cab);
    const cargo = this.luggage.arrange(
      kit?.props,
      this.seats,
      dt,
      cab?.gLong ?? 0,
      kit?.heat,
      Math.max(direction.sandra?.level ?? 0, direction.desmond?.level ?? 0)
    );
    const pair = company(this.ids, f.clock.month);
    const joined = pair === 'close' || pair === 'reunited';
    const { cy, fov } =
      cargo ?? framing(this.ids, this.seats[0]?.actor.look, f.clock.month, joined, (bottom + top) / 2);
    this.camera.position.set(0, cy + 0.036, 0.31);
    this.camera.lookAt(0, cy, 1.62);
    this.camera.fov = (fov * 3.2) / this.camera.aspect;
    this.camera.updateProjectionMatrix();
    const speaker = this.seats.findIndex(
      ({ id }) => direction[id]?.gaze === 'driver' || (direction[id]?.level ?? 0) > 0.05
    );
    for (const [index, { id, actor }] of this.seats.entries()) {
      actor.root.visible = !cargo?.hide;
      if (!actor.root.visible) continue;
      if (actor instanceof AnimalActor) {
        actor.seated(f.time);
        continue;
      }
      actor.costume(f.clock.month, kit?.scarf, f.clock.minutes, f.time, kit?.props);
      let line = direction[id] ?? {};
      if (id === 'barrie') {
        actor.seated({ emotion: 'asleep' }, { gLat: 0, gLong: 0 }, 0, 1, 0, 0);
        continue;
      }
      if (id === 'pat' && index !== speaker && Math.cos(f.time * 0.44) > 0.2) line = { ...line, gaze: 'window' };
      if (id === 'kofi' && index !== speaker && (!line.emotion || line.emotion === 'neutral'))
        line = { ...line, emotion: 'asleep' };
      const target = listenerTarget(index, count, speaker, line, f.time, pair);
      const other = this.seats[target]?.actor;
      const { position, rotation } = actor.root;
      const at = other?.root.position ?? this.camera.position;
      const road = id === 'prewitt' && !(pair === 'reunited' && other);
      const angle = road ? -0.21 : lookAngle(position.x, position.z, rotation.y, at.x, at.z);
      const distance = Math.max(0.35, Math.hypot(at.x - position.x, at.z - position.z));
      const vertical = road ? 0.035 : Math.atan2(actor.eyeHeight - (other?.eyeHeight ?? at.y), distance);
      actor.seated(
        other ? { ...line, gaze: 'driver' } : line,
        cab ?? { gLat: 0, gLong: 0 },
        f.time,
        dt,
        angle,
        vertical
      );
    }
    if (count === 2 && joined) {
      for (const { actor } of this.seats) {
        const left = actor.root.position.x > 0;
        const touch = this.together.set(
          left ? 0.069 : -0.069,
          left ? 1.262 : 1.245,
          (left ? 1.282 : 1.31) + Math.sin(f.time * 1.6) * 0.007
        );
        if (actor instanceof Actor) actor.rig.touch(left ? 'L' : 'R', touch);
      }
    }
    const prev = renderer.getRenderTarget(),
      auto = renderer.autoClear;
    const layer = renderer.getActiveCubeFace(),
      mip = renderer.getActiveMipmapLevel();
    try {
      renderer.autoClear = true;
      renderer.setRenderTarget(this.target);
      this.paint(renderer);
    } finally {
      renderer.setRenderTarget(prev, layer, mip);
      renderer.autoClear = auto;
    }
    return this.texture;
  }

  dispose() {
    this.disposed = true;
    this.revision++;
    for (const s of this.seats) s.actor.dispose();
    this.seats = [];
    if (this.cabin) freeCab(this.cabin);
    this.street.geometry.dispose();
    this.street.material.dispose();
    this.luggage.dispose();
    this.target.dispose();
  }
}
