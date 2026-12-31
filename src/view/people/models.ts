import { Mesh, type Object3D, type Group, SkinnedMesh, MeshStandardMaterial } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { slim } from '../core/slim';
import type { Body } from './cast';
import { forget, unpack } from './dye';

const loader = slim(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));

function release(root: Object3D) {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    const m = o.material as MeshStandardMaterial;
    forget(m.map);
    m.map?.dispose();
    if (m.map?.image instanceof ImageBitmap) m.map.image.close();
    m.dispose();
    if (o instanceof SkinnedMesh) o.skeleton.dispose();
  });
}

interface Entry {
  promise: Promise<Group>;
  users: number;
  ready?: Group;
}
/** Templates share GLB buffers, decoded maps and face deltas. Only live actors hold a lease. */
export class Models {
  private templates = new Map<Body, Entry>();

  /** On the exit tick the mirror still owns a lease. A walker can borrow
   * the decoded rig immediately, before the back seat is cleared. */
  loaded(body: Body) {
    const entry = this.templates.get(body);
    if (!entry?.ready) return;
    entry.users++;
    return this.lease(body, entry, entry.ready);
  }

  private lease(body: Body, entry: Entry, template: Group) {
    let active = true;
    return {
      template,
      release: () => {
        if (!active) return;
        active = false;
        // On the last boarding tick the pavement releases its lease just
        // before CabinView gets to ask for the same decoded character.
        if (--entry.users === 0)
          queueMicrotask(() => {
            if (entry.users || this.templates.get(body) !== entry) return;
            this.templates.delete(body);
            release(template);
          });
      },
    };
  }

  async acquire(body: Body) {
    let entry = this.templates.get(body);
    if (!entry) {
      const url = new URL(import.meta.env.BASE_URL + 'models/people/' + body + '.glb', document.baseURI);
      entry = { promise: loader.loadAsync(url.href).then((g) => (unpack(g.scene), g.scene)), users: 0 };
      this.templates.set(body, entry);
    }
    entry.users++;
    try {
      entry.ready = await entry.promise;
      return this.lease(body, entry, entry.ready);
    } catch (e) {
      if (this.templates.get(body) === entry) this.templates.delete(body);
      throw e;
    }
  }
}
export type Lease = Awaited<ReturnType<Models['acquire']>>;

const pools = new WeakMap<object, Models>();
export function cityModels(city?: object) {
  if (!city) return new Models();
  let pool = pools.get(city);
  if (!pool) pools.set(city, (pool = new Models()));
  return pool;
}
