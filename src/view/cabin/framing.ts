import type { Group } from 'three';
import { Mesh, Vector3 } from 'three';
import type { Look } from '../people/cast';

const high = new Set([
  'bobble',
  'beanie',
  'santa',
  'hat',
  'veil',
  'felt',
  'rainhood',
  'scrub',
  'wool',
  'hood',
  'hijab',
  'panama',
  'hardhat',
  'peak',
  'disc',
  'topper',
  'ears',
  'tabwrap',
  'police',
  'chef',
  'tricorn',
]);
/** The eyeline stays fixed as the passenger reacts to braking and bumps. */
export function framing(ids: readonly string[], look: Look | undefined, month: number, joined: boolean, centre: number) {
  if (!look || ids.length > 3) return { cy: 1.49, fov: 30 };
  if (joined && month === 12) return { cy: centre - 0.086, fov: 30.9 };
  if (month === 12 && ids.some((id) => ['julian', 'dougie', 'laurie', 'ears'].includes(id)))
    return { cy: centre + 0.018, fov: 25.6 };
  if (ids.length === 3) return { cy: centre - 0.025, fov: 21.8 };
  if (joined) return { cy: centre - 0.084, fov: 23.8 };
  if (ids.length === 2)
    return { cy: centre - 0.01, fov: look.props?.some((p) => high.has(p)) || ids.includes('edie') ? 23.1 : 18.6 };
  if (ids[0] === 'doreen') return { cy: centre - 0.055, fov: 25.8 };
  if (ids[0] === 'tobe') return { cy: centre - 0.049, fov: 19.2 };
  if (ids[0] === 'nigel-bus-lane') return { cy: centre - 0.049, fov: 22.9 };
  if (look.props?.includes('rhino')) return { cy: centre + 0.081, fov: 24.5 };
  if (ids[0] === 'rumana') return { cy: centre - 0.09, fov: 24.4 };
  if (look.props?.includes('rabbit')) return { cy: centre + 0.092, fov: 26.7 };
  if (look.props?.some((p) => ['topper', 'tricorn', 'police', 'turban', 'chef', 'crown', 'tabwrap'].includes(p)))
    return { cy: centre + 0.026, fov: 24.6 };
  if (look.props?.some((p) => high.has(p))) return { cy: centre - 0.016, fov: 19.4 };
  return { cy: centre - 0.02, fov: 16.4 };
}

/** The cab GLB is shared with the exterior view, including the engine end,
 * wheels and battery tray. In this private load discard triangles entirely
 * behind the mirror or below its lowest sightline. Keep straddling faces. */
export function trimCab(cab: Group) {
  cab.updateMatrixWorld(true);
  const v = new Vector3();
  cab.traverseVisible((o) => {
    if (!(o instanceof Mesh)) return;
    const g = o.geometry,
      index = g.getIndex();
    if (!index) return;
    const position = g.getAttribute('position'),
      mask = new Uint8Array(position.count);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
      mask[i] = +(v.z < 0.31) + 2 * +(v.y < 0.72);
    }
    const kept = [];
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i),
        b = index.getX(i + 1),
        c = index.getX(i + 2);
      if (!(mask[a] & mask[b] & mask[c])) kept.push(a, b, c);
    }
    if (!kept.length) o.visible = false;
    else if (kept.length < index.count) g.setIndex(kept);
  });
}
