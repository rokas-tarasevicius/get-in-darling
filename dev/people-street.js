import * as T from 'three';
import { PeopleView } from '../src/view/people';

export async function street(renderer, views, f, report, q) {
  const header = document.querySelector('header');
  document.querySelector('b').textContent = 'Kerb';
  header.querySelectorAll('select').forEach((el) => el.remove());
  const meter = document.createElement('output');
  header.prepend(meter);
  views.style.display = 'block';
  views.style.padding = '0';
  const width = window.innerWidth,
    height = window.innerHeight - header.offsetHeight;
  renderer.setPixelRatio(Number(q.get('dpr') ?? 1));
  renderer.setSize(width, height);
  views.append(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(44, width / height, 0.09, 130);
  const city = {
    scene,
    camera,
    quality: q.get('q') ?? 'high',
    adopt: (m) => m,
    add: (o) => scene.add(o),
    remove: (o) => scene.remove(o),
  };
  const people = new PeopleView(city);
  const night = q.has('night');
  scene.background = new T.Color(night ? 0x151a22 : 0x9dabb9);
  scene.fog = new T.FogExp2(scene.background, night ? 0.034 : 0.021);
  scene.add(new T.HemisphereLight(0xc8dcff, 0xdeae80, night ? 0.85 : 1.7));
  const sun = new T.DirectionalLight(0xffe2bf, night ? 0.85 : 2.2);
  sun.position.set(-4, 6, 2);
  scene.add(sun);
  const box = (x, y, z, w, h, d, c) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: c }));
    mesh.position.set(x, y, z);
    scene.add(mesh);
  };
  box(0, -0.096, -21, 56, 0.19, 65, 0x565858);
  box(0, -0.106, 1.65, 56, 0.21, 0.26, 0xbab5a4);
  box(0, -0.177, 5.2, 56, 0.18, 6.82, 0x303035);
  for (let i = 0; i < 2; i++) box(0, -0.083, 2.03 + 0.16 * i, 56, 0.005, 0.085, 0xe1b24a);
  for (const x of [-4, 4]) {
    const lamp = new T.PointLight(0xffbb66, night ? 17 : 3, 8);
    lamp.position.set(x, 3.3, 1.78);
    scene.add(lamp);
  }
  const count = Number(q.get('n') ?? 240);
  const peds = [];
  const first = [
    'hail',
    'phone',
    'wait',
    'smoke',
    'umbrella',
    'drunk',
    'idle',
    'talk',
    'dance',
    'sit',
    'enter',
    'exit',
    'fall',
    'walk',
    'run',
  ];
  const ids = q.get('cast')?.split(',') ?? ['imogen', 'yusuf', 'prewitt', 'bex', 'kofi', 'jonty', 'mags', 'crystal'];
  const parade = q.has('parade');
  for (let i = 0; i < count; i++) {
    const close = i < 8;
    const anim =
      q.get('anim') ??
      (close
        ? first[(i + Number(q.get('from') ?? 0)) % first.length]
        : ['walk', 'walk', 'talk', 'umbrella', 'walk', 'wait', 'walk', 'drunk', 'phone', 'idle', 'run'][i % 11]);
    const dir = i % 2 ? 1 : -1;
    const x = close ? (i - 3.5) * 1.18 : (((i - 8) % 16) - 7.5) * 1.37 + 0.31 * Math.sin(i * 3);
    const z = close ? 0.86 : -2 - Math.floor((i - 8) / 16) * 2.62 - 0.56 * Math.sin(12 * i);
    const moving = ['walk', 'run', 'umbrella'].includes(anim);
    peds.push({
      id: i + 1,
      x,
      y: 0,
      z,
      speed: moving && !close ? (anim === 'run' ? 3.5 : 1.4) : 0,
      anim,
      heading: close ? Math.PI + 0.14 * Math.sin(i * 13) : moving ? dir * 1.57 : Math.PI + Math.cos(i * 29),
      character: close && !q.has('extras') ? (ids[i] ?? '') : '',
      look: i * 7919,
      phase: i * 0.31,
      hailing: false,
    });
  }
  const sim = { peds, time: 0 };
  camera.position.set(0, parade ? 4.45 : 1.56, parade ? 9 : 6.95);
  camera.lookAt(0, parade ? 0.7 : 0.96, parade ? -7 : 0.86);
  await people.load();
  let prev = performance.now(),
    running = true,
    measured = 0,
    start = 0,
    frames = 0,
    ms = 0;
  const pause = document.querySelector('#pause');
  pause.onclick = () => {
    running = !running;
    pause.textContent = running ? 'Pause' : 'Play';
  };
  report.perf = () => ({
    ...people.stats,
    peds: peds.length,
    fps: measured,
    draws: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    updateMs: ms,
  });
  report.gpu = renderer.getContext().getContextAttributes();
  function frame(now) {
    const dt = running ? Math.min(0.05, (now - prev) * 0.001) : 0;
    prev = now;
    f.time += dt;
    f.dt = dt;
    sim.time = f.time;
    for (let i = 8; i < peds.length; i++) {
      const p = peds[i];
      p.x += Math.sin(p.heading) * p.speed * dt;
      if (Math.abs(p.x) > 11) p.x *= -0.986;
    }
    const a = performance.now();
    people.update(sim, 1, f);
    ms = ms * 0.94 + (performance.now() - a) * 0.06;
    renderer.render(scene, camera);
    if (!report.ready && !people.stats.streaming) {
      report.ready = true;
      start = now;
    }
    if (report.ready && ++frames === 60) {
      measured = Math.round(60000 / (now - start));
      start = now;
      frames = 0;
      meter.textContent = measured + ' fps · ' + people.stats.visible + ' in view · ' + renderer.info.render.calls + ' draws';
    }
    requestAnimationFrame(frame);
  }
  frame(prev);
}
