/** Where on the screen the things worth pointing at are: arms in the air, and the kerb where the ride ends. */
import { Vector3, type PerspectiveCamera } from 'three';
import type { SimMap } from '../contracts';
import type { GameView } from '../game';
import type { Live } from '../ui';

type Marker = Live['markers'][number];
const at = new Vector3(), RIM = { side: 46, top: 150, bottom: 120 };
/** Arms further away than this are not worth a mark, unless somebody has a story. */
const FAR = 170;

export function markersFor(v: GameView, map: Pick<SimMap, 'ground' | 'arrived'>, camera: PerspectiveCamera, width: number, height: number): Marker[] {
  if (v.phase !== 'driving' || v.reading) return [];
  const out: Marker[] = [], put = (id: number, kind: Marker['kind'], x: number, z: number, up: number, label?: string): void => {
    const away = Math.hypot(x - camera.position.x, z - camera.position.z), level = camera.position.y - 1.5, y = map.arrived?.here(x, z, 1) ?? true ? map.ground(x, z, level).y : level; /* a booking at the other end of town, where the map is still on its way: that is a mark on the horizon */ out.push({ id, kind, ...onScreen(at.set(x, y + up, z), camera, width, height), distance: away, ...(label ? { label } : {}) });
  };
  // A busy corner has a dozen arms in the air. The nearest few are choice enough.
  const near = v.hails.filter((h) => h.kind === 'street' && h.metres < FAR).sort((p, q) => p.metres - q.metres).slice(0, 4);
  for (const h of [...near, ...v.hails.filter((x) => x.kind === 'story')]) put(h.kind === 'story' ? -1 : h.id, h.kind === 'story' ? 'story' : 'hail', h.x, h.z, 2.35, h.name || undefined);
  if (v.nav.pin && v.nav.purpose !== 'pickup') put(-2, v.nav.purpose === 'pin' || v.nav.purpose === 'home' ? 'place' : 'drop', v.nav.pin.x, v.nav.pin.z, 1.6, v.nav.name);
  return out;
}
/** In the picture where it is, and on the rim, in its direction, when it is not. */
export function onScreen(p: Vector3, camera: PerspectiveCamera, width: number, height: number): Pick<Marker, 'x' | 'y' | 'edge'> {
  p.applyMatrix4(camera.matrixWorldInverse); const behind = p.z > -0.1, side = p.x; p.applyMatrix4(camera.projectionMatrix);
  let x = (p.x * 0.5 + 0.5) * width, y = (0.5 - p.y * 0.5) * height;
  // Behind us left and right are the wrong way round, so go by which side it is on.
  if (behind) { x = side < 0 ? 0 : width; y = height * 0.62; }
  const edge = behind || x < RIM.side || x > width - RIM.side || y < RIM.top * 0.4 || y > height - RIM.bottom * 0.5;
  return { x: Math.min(width - RIM.side, Math.max(RIM.side, x)), y: Math.min(height - RIM.bottom, Math.max(edge ? RIM.top : RIM.top * 0.4, y)), edge };
}
