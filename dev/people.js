import { NAME } from '../src/contracts/name.ts';
import * as T from 'three';
import { CabinView } from '../src/view/cabin';
import { cast } from '../src/view/people/cast';

const q = new URLSearchParams(location.search);
const sheet = q.has('sheet'),
  strip = q.has('strip');
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const views = document.querySelector('#views');
const byId = (id) => document.getElementById(id);
const choose = byId('person'),
  em = byId('emotion');
for (const [id, l] of Object.entries(cast)) choose.add(new Option(l.name, id));
for (const id of 'neutral happy laugh sad cry angry scared flirt drunk high tired smug shocked whisper shout sick asleep'.split(
  ' '
))
  em.add(new Option(id, id));
choose.value = q.get('id') ?? (strip ? 'imogen' : 'prewitt');
em.value = q.get('mood') ?? 'neutral';
const w = 768,
  h = 240;
const mirror = new CabinView(undefined, w, h);
const screen = new T.Scene(),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
const plane = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: mirror.texture, toneMapped: false }));
cam.position.z = 1;
screen.add(plane);
renderer.setSize(w, h);
const f = {
  time: 0,
  dt: 0.016,
  clock: { minutes: 1390 },
  focus: { x: 0, y: 0, z: 0 },
  weather: { rain: 0.55 },
  cab: { speed: 7, gLong: 0, gLat: 0 },
};
let calls = 0,
  triangles = 0,
  fps = 0;
const report = { ready: false, perf: () => ({ calls, triangles, fps, gallery: views.children.length }) };
window.__bl = report;
function draw(id, emotion, t, dt, level, action, gaze = byId('gaze').value, cues) {
  f.time = t;
  f.dt = dt;
  f.cab.gLat = q.has('corner') ? 0.67 : 0.24 * Math.sin(t * 1.6);
  f.cab.gLong = q.has('stop') ? -0.72 : -0.33 * Math.pow(Math.max(0, Math.cos(t * 1.2)), 8);
  mirror.render(renderer, f, { [id.split('+')[0]]: { emotion, level, action, gaze, cues } });
  calls = renderer.info.render.calls;
  triangles = renderer.info.render.triangles;
  renderer.render(screen, cam);
}
function slate(title, note, tag) {
  document.body.className = strip ? 'strip' : 'sheet';
  const h = document.querySelector('header');
  h.hidden = true;
  h.style.display = 'none';
  const line = document.createElement('div');
  line.className = 'slate';
  for (const [el, text] of [
    ['small', NAME],
    ['b', title],
    ['span', note],
    ['small', tag],
  ]) {
    const node = document.createElement(el);
    node.textContent = text;
    line.append(node);
  }
  views.before(line);
}
function copy(number, label) {
  const fig = document.createElement('figure'),
    c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(renderer.domElement, 0, 0);
  const cap = document.createElement('figcaption'),
    n = document.createElement('small');
  n.textContent = number;
  cap.append(n, label);
  fig.append(c, cap);
  views.append(fig);
}
async function gallery() {
  const first = [
    'reet',
    'adler',
    'prewitt',
    'des',
    'nicola+shaz+pat',
    'nicola',
    'shaz',
    'pat',
    'ruth+first-ruth',
    'ruth',
    'first-ruth',
    'crystal',
  ];
  const ids = q.get('ids')?.split(',') ?? [...first, ...Object.keys(cast).filter((id) => !first.includes(id))];
  slate('The back seat', 'Night shift   /   Rear-view mirror', ids.filter((id) => !id.includes('+')).length + ' looks');
  const moods = {
    shaz: 'happy',
    nicola: 'smug',
    'first-ruth': 'happy',
    merle: 'angry',
    'dr-geddes': 'whisper',
    prewitt: 'tired',
    imogen: 'happy',
    crystal: 'neutral',
    lobster: 'shocked',
    kofi: 'asleep',
    jonty: 'drunk',
    bex: 'laugh',
    reet: 'smug',
    hen1: 'laugh',
    hen2: 'happy',
    hen3: 'flirt',
    bride: 'sad',
    priest: 'whisper',
    terry: 'sad',
    gerald: 'angry',
    adler: 'happy',
    mags: 'smug',
    dave: 'shout',
    barrister: 'angry',
    labour: 'scared',
    santa1: 'angry',
    santa2: 'tired',
  };
  for (const [i, id] of ids.entries()) {
    await mirror.setPassengers(id.split('+'));
    const t = id === 'ruth+first-ruth' ? 2 : 0.9 + i * 0.341;
    const pair = id === 'ruth+first-ruth' && !q.has('speak');
    draw(
      id,
      moods[id] ?? 'neutral',
      t,
      0.39 + 0.15 * Math.sin(i * 0.7),
      q.has('speak') || i % 6 === 0 || id === 'nicola+shaz+pat' ? 0.7 : 0,
      id === 'crystal' ? 'eyeliner' : 'rest',
      pair ? null : q.has('speak') || id === 'nicola+shaz+pat' ? 'driver' : i % 8 === 5 ? 'right' : i % 5 === 3 ? 'left' : 'driver'
    );
    copy(
      String(i + 1).padStart(2, '0'),
      id
        .split('+')
        .map((key) => cast[key]?.name ?? key)
        .join(' · ')
    );
  }
  report.ready = true;
}
async function film() {
  const id = choose.value;
  slate(cast[id].name, 'Night shift   /   Speech and eye line', '23:40');
  await mirror.setPassengers([id]);
  const cues = [
    { start: 0.42, end: 0.81, shape: 'oh', weight: 0.71 },
    { start: 0.82, end: 1.14, shape: 'ee' },
    { start: 1.17, end: 1.53, shape: 'aa', weight: 0.49 },
    { start: 1.61, end: 1.94, shape: 'press' },
    { start: 1.97, end: 2.22, shape: 'ee', weight: 0.51 },
  ];
  const marks = [4, 15, 24, 32, 44, 63];
  const titles = ['Looks out', 'Turns back', 'Starts to smile', 'Raises her voice', 'Pauses', 'Waits for the driver'];
  for (let i = 0; i <= marks.at(-1); i++) {
    draw(
      id,
      i < 17 ? 'tired' : i < 49 ? 'happy' : 'smug',
      i / 24,
      i === 0 ? 0.6 : 1 / 24,
      1,
      'rest',
      i < 9 ? 'window' : 'driver',
      cues
    );
    if (marks.includes(i)) copy((i / 24).toFixed(2) + ' s', titles[marks.indexOf(i)]);
  }
  report.ready = true;
}
async function live() {
  document.body.className = 'live';
  views.append(renderer.domElement);
  let t = 0,
    prev = performance.now(),
    running = true;
  choose.onchange = () => mirror.setPassengers([choose.value]);
  byId('pause').onclick = () => {
    running = !running;
    byId('pause').textContent = running ? 'Pause' : 'Play';
  };
  const group = q.get('group')?.split(',');
  if (group?.length) choose.value = group[0];
  await mirror.setPassengers(group ?? [choose.value]);
  let start = prev,
    frames = 0;
  function frame(now) {
    if (++frames === 60) {
      fps = Math.round(60000 / (now - start));
      start = now;
      frames = 0;
    }
    const dt = running ? Math.min(0.066, (now - prev) * 0.001) : 0;
    prev = now;
    t += dt;
    draw(choose.value, em.value, t, dt, 0.44 + 0.43 * Math.sin(24 * t));
    report.ready = true;
    requestAnimationFrame(frame);
  }
  frame(prev);
}
if (q.has('street')) await (await import('./people-street')).street(renderer, views, f, report, q);
else if (sheet) await gallery();
else if (strip) await film();
else await live();
