/** Vite-only test page. Same tile loader, city, light and lens as the game.
 * No UI, traffic, cab or crowd view is mounted. */
import { streets, Unpacker } from '../../../src/app/tiles';
import { httpSource, loadManifest, loadSimMap } from '../../../src/map';
import { createSimWorld } from '../../../src/sim/world';
import { StreetView } from '../../../src/view/city/setpieces';
import { createCityView } from '../../../src/view/core';

interface Eye {
  x: number; z: number; height: number; month: number; day?: number;
  /** Degrees, clockwise from grid north. Pitch up, roll clockwise. Horizontal FOV. */
  yaw: number; pitch?: number; roll?: number; fov?: number;
  /** Minutes after midnight. Noon unless you ask. */
  minutes?: number;
}

const files = httpSource('/map/');
const [map, manifest] = await Promise.all([loadSimMap(files), loadManifest(files)]);
const canvas = document.querySelector('canvas')!;
const source = streets(map, manifest, files, new Unpacker());
// Parked vans are static props. A survey camera can be inside one even with no traffic.
const emptyStreets = Object.assign(async (i: number, j: number) => {
  const tile = await source(i, j);
  if (tile) tile.props = tile.props.filter(p => p.kind !== 'parked-van' && p.kind !== 'parked-car');
  return tile;
}, { terrain: map.terrain, solidsNear: map.solidsNear });
const city = createCityView(canvas, emptyStreets, 'high', false);
const world = createSimWorld({ map, seed: 1 }), landmarks = new StreetView(city);
const camera = city.camera, radians = Math.PI / 180;
const gl = city.renderer.getContext(), debug = gl.getExtension('WEBGL_debug_renderer_info');
const gpu = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
let last: { x: number; z: number } | undefined;

async function eye({ x, z, height, yaw, pitch = 0, roll = 0, fov = 75, month, day = 15, minutes = 720 }: Eye) {
  if (![x, z, height, yaw, pitch, roll, fov, month, day].every(Number.isFinite) ||
      fov <= 0 || fov >= 180 || month < 1 || month > 12) throw new Error('Invalid survey camera');
  const clock = { month, day, weekday: 3, minutes, rate: 0 };
  world.setClock(clock);
  world.setWeather('cloudy', 0);
  const weather = { ...world.weather, leaves: 0 };
  const focus = { x, z, y: world.map.ground(x, z, Infinity).y };
  if (last?.x !== x || last.z !== z) {
    // The renderer reserves radii above 300 m for photographs. Only that path
    // waits for the sign painters, text atlas uploads and distant skyline.
    await city.preload(x, z, 460);
    last = { x, z };
  }
  city.resize(innerWidth, innerHeight, 1);
  camera.position.set(x, focus.y + height, z);
  camera.rotation.set(pitch * radians, -yaw * radians, -roll * radians, 'YXZ');
  camera.fov = 2 * Math.atan(Math.tan(fov * radians / 2) / camera.aspect) / radians;
  camera.updateProjectionMatrix();
  // The game adds the bridge, clock and river models after creating the city.
  landmarks.update(world);
  await Promise.all([landmarks.bridge.loading, ...landmarks.river.loading]);
  landmarks.update(world);
  city.cut?.();
  // Let the temporal pass settle with the same clock, even on a busy machine.
  for (let i = 0; i < 8; i++) {
    city.update({ clock, weather, focus, time: 0, dt: 1 / 60 });
    city.render();
  }
  if (gl.isContextLost() || !city.stats().tiles) throw new Error('Empty survey frame');
  return canvas.toDataURL('image/jpeg', .94);
}
Object.assign(window, { __twin: { gpu, eye } });
