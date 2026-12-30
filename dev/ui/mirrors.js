// One-off: renders back-seat pictures for the samples. Open /dev/ui/mirrors.html and save window.shots.
import * as T from 'three';
import { CabinView } from '../../src/view/cabin';
const W = 1024, H = 320, renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(W, H); document.body.append(renderer.domElement);
const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2); cam.position.z = 1;
const f = { time: 3, dt: 0.016, clock: { minutes: 1390 }, focus: { x: 0, y: 0, z: 0 }, weather: { rain: 0.6 }, cab: { speed: 7, gLong: 0, gLat: 0.05 } };
const want = { prewitt: [['prewitt'], { prewitt: { emotion: 'neutral', gaze: 'window' } }, 1390], crystal: [['crystal'], { crystal: { emotion: 'smug', gaze: 'driver', level: 0.5, cues: [{ start: 0, end: 5, shape: 'ee' }], elapsed: 1 } }, 1390], couple: [['jonty', 'bex'], { jonty: { emotion: 'high', gaze: 'driver' }, bex: { emotion: 'laugh', gaze: 'left' } }, 1390], gerald: [['gerald'], { gerald: { emotion: 'angry', gaze: 'driver' } }, 780] };
window.shots = {};
for (const [name, [ids, mood, minutes]] of Object.entries(want)) {
  const v = new CabinView(undefined, W, H); await v.setPassengers(ids); f.clock.minutes = minutes;
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: v.texture, toneMapped: false })); scene.add(plane);
  for (let i = 0; i < 90; i++) { f.time += 0.03; v.render(renderer, f, mood); } renderer.render(scene, cam);
  window.shots[name] = renderer.domElement.toDataURL('image/png'); scene.remove(plane); v.dispose();
}
window.done = true;
