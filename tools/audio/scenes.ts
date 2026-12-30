/**
 * Moments to listen to: the real sim, the real map and the real traffic, driven by the game's own pilot. The workshop page plays
 * them live and `tools/audio/render.mjs` plays them into files. Nothing here touches the sound card.
 */
import { cabKit, NO_INPUT, type CabInput, type Clock, type Heading, type P2, type SimMap, type SimWorld, type Vehicle, type WeatherPreset } from '../../src/contracts';
import type { AudioView, Camera, GameAudio } from '../../src/audio';
import { Pilot, TEMPERS, type Temper } from '../../src/game/pilot';
import { createRng } from '../../src/sim/rng';
import { createPeople } from '../../src/sim/people';
import { createTraffic } from '../../src/sim/traffic';
import { createSimWorld } from '../../src/sim/world';

type Act = (s: Stage) => void;
export interface Scene {
  id: string; title: string; about: string; seconds: number; /** One of the scenes that are always checked. */ core?: boolean;
  map: 'london' | 'grid'; from: string | (P2 & { heading?: Heading }); to?: string | P2; temper?: keyof typeof TEMPERS | Temper; /** Seconds before setting off. */ wait?: number;
  clock: Partial<Clock>; weather: WeatherPreset; density?: { traffic: number; people: number }; camera: Camera | readonly (readonly [number, Camera])[]; hired?: boolean; /** Things that happen, by second. */ acts?: readonly (readonly [number, Act])[]; seed?: number; room?: AudioView['room']; small?: boolean; radio?: boolean;
}
/** A scene being played. `input` holds whatever the acts have pressed. */
export interface Stage { scene: Scene; sim: SimWorld; audio: GameAudio | null; pilot: Pilot; time: number; press: Partial<CabInput>; camera: Camera; /** One tick of the world. Returns where the ears go. */ step(): AudioView }

const horn = (seconds: number): Act => (s) => { s.press.horn = true; s.press = { ...s.press }; later(s, seconds, () => { s.press.horn = false; }); };
const timers = new WeakMap<Stage, { at: number; go: () => void }[]>();
const later = (s: Stage, seconds: number, go: () => void): void => { const l = timers.get(s) ?? []; l.push({ at: s.time + seconds, go }); timers.set(s, l); };
const say = (id: string, speaker: string, via?: 'phone' | 'outside', seat = 0): Act => (s) => s.audio?.voices.say({ id, speaker, emotion: 'neutral', ...(via ? { via } : {}) }, { seat });
/** Sends a vehicle past, siren and all. */
const send = (kind: Vehicle['kind'], from: P2, to: P2, pace: number, siren = false): Act => (s) => {
  const r = s.sim.map.graph.route(from, to, 'cab'); if (!r) return; const id = s.sim.spawnVehicle({ kind, x: r.pts[0], z: r.pts[2], heading: Math.atan2(r.pts[3] - r.pts[0], -(r.pts[5] - r.pts[2])), route: r.pts, pace }), v = s.sim.vehicles.find((q) => q.id === id); if (v && siren) Object.assign(v, { siren: true });
};

const fox = (shriek: boolean): Act => (s) => s.audio?.city.wild.fox(shriek), cue = (name: string, on?: boolean): Act => (s) => void s.audio?.cues.story(name, on);

export const SCENES: readonly Scene[] = [
  { id: 'soho-midnight', core: true, title: 'Midnight, downpour, a passenger', about: 'Radio, wipers and a passenger in Old Compton Street.', seconds: 24,
    map: 'london', from: 'old-compton-street', to: 'carnaby', wait: 4, clock: { month: 11, day: 20, minutes: 0 }, weather: 'storm', camera: 'seat', radio: true, hired: true,
    acts: [[2, say('test-1', 'crystal')], [9, say('test-2', 'crystal')], [18, say('test-3', 'dad', 'phone')]] },
  { id: 'phone', core: true, title: 'A small phone speaker', about: 'A single small speaker, voices over the radio and heavy rain.', seconds: 20, small: true, radio: true,
    map: 'london', from: 'old-compton-street', clock: { month: 7, day: 10, minutes: 0 }, weather: 'storm', camera: 'chase', hired: true,
    acts: [[2, say('test-1', 'crystal')], [9, say('test-2', 'crystal')]] },
  { id: 'hut', core: true, title: 'Tea and rain', about: 'Front counter on the right, clock on the left.', seconds: 24, room: 'hut',
    map: 'london', from: { x: 928, z: -812 }, clock: { month: 1, day: 18, minutes: 70 }, weather: 'rain', camera: 'seat', acts: [[4, say('test-4', 'reet')], [15, cue('paper-tears')]] },
  { id: 'arch', core: true, title: 'Under the railway arch', about: 'A compressor, tools and a dripping ceiling.', seconds: 20, room: 'arch',
    map: 'london', from: { x: 1109, z: 5 }, clock: { month: 3, day: 7, minutes: 440 }, weather: 'drizzle', camera: 'seat' },
  { id: 'jump', core: true, title: 'The red button', about: 'From tyre hiss to the wind and back to earth.', seconds: 11, map: 'london',
    from: { x: 724, z: -643, heading: 2.615 }, clock: { month: 8, day: 20, minutes: 890 }, weather: 'clear', camera: 'seat', density: { traffic: 0, people: 0 },
    acts: [[0.5, (s) => { cabKit(s.sim.cab).fittings = { jump: true }; s.press.throttle = 0.7; }],
      [3.8, (s) => { s.press.jump = true; }], [4, (s) => { s.press.jump = false; }], [6, (s) => { s.press = { brake: 0.55 }; }]] },
  { id: 'waterloo-bus', core: true, title: 'A bus on Waterloo Bridge', about: 'A double-decker overtakes the cab heading south.', seconds: 18, map: 'london',
    from: { x: 720, z: -641, heading: 2.615 }, clock: { month: 4, day: 9, minutes: 633 }, weather: 'cloudy', camera: 'chase', density: { traffic: 0.05, people: 0.1 },
    acts: [[1, send('bus', { x: 679, z: -714.7 }, { x: 920, z: -302 }, 14)]] },
  { id: 'tunnel', core: true, title: 'Lower Robert Street', about: 'Wet brick instead of snow. Drops strike the roof.', seconds: 21,
    map: 'london', from: { x: 375, z: -544, heading: 2.42 }, clock: { month: 1, day: 1, minutes: 1 }, weather: 'snow', camera: 'seat', density: { traffic: 0.1, people: 0.1 },
    acts: [[2, (s) => { cabKit(s.sim.cab).darkTunnel = true; s.press.throttle = 0.43; }], [4, (s) => { s.press.throttle = 0; s.press.brake = 0.6; }], [17, (s) => { cabKit(s.sim.cab).darkTunnel = false; }]] },
  { id: 'fleet', core: true, title: 'The river answers', about: 'One tug, one ship, forty cabs and the river. Big Ben is nine minutes late.', seconds: 78,
    map: 'london', from: { x: 989, z: -790, heading: 1.2 }, clock: { month: 1, day: 1, minutes: 7.4, rate: 4 }, weather: 'snow', camera: 'chase', density: { traffic: 0.1, people: 0.1 },
    acts: [[3, (s) => { cabKit(s.sim.cab).fittings = { brassHorn: true }; s.press.brassHorn = true; }], [4.8, (s) => { s.press.brassHorn = false; }]] },
  { id: 'tower-lift', core: true, title: 'The road lifts', about: 'Warning gong, lift drive, a stop, then the road coming down again.', seconds: 23, map: 'london',
    from: { x: 3656, z: -225, heading: 0.375 }, clock: { month: 8, day: 30, minutes: 810 }, weather: 'clear', camera: 'chase',
    acts: [[2, (s) => s.sim.streets?.set('bridge', true)]] },
  { id: 'visiting', core: true, title: 'Visiting hours', about: 'Visitors out at eight sharp.', seconds: 14, map: 'london',
    from: { x: 1453, z: -1847, heading: 0 }, clock: { month: 1, day: 8, minutes: 1200 }, weather: 'rain', camera: 'seat', acts: [[1, cue('visitors-bell')], [4, say('test-1', 'laurie')]] },
  { id: 'soho-rain', core: true, title: 'Friday night, raining, Soho', about: 'Driver’s seat. Parked in Old Compton Street, then away through the back streets.', seconds: 60, map: 'london', from: 'old-compton-street', to: 'carnaby', wait: 14, clock: { month: 11, day: 19, weekday: 5, minutes: 23 * 60 + 10 }, weather: 'rain', camera: 'seat', acts: [[2, (s) => void (s.press.indicator = 1)], [22, (s) => void (s.press.indicator = 0)]] },
  { id: 'regent-street-day', core: true, title: 'Tuesday morning, dry, Regent Street', about: 'From behind the cab, in traffic, windows open to the whole street.', seconds: 60, map: 'london', from: { x: -905, z: -1190 }, to: 'piccadilly-circus', clock: { month: 5, day: 11, weekday: 2, minutes: 11 * 60 }, weather: 'clear', camera: 'chase', temper: 'brisk', density: { traffic: 1.2, people: 1 } },
  { id: 'club-door', core: true, title: 'Sunday, one in the morning, past a club', about: 'Charterhouse Street. The bass comes through the wall first; the door opens it up.', seconds: 50, map: 'london', from: { x: 1655, z: -1732 }, to: { x: 1885, z: -1837 }, clock: { month: 3, day: 21, weekday: 0, minutes: 65 }, weather: 'cloudy', camera: 'chase', temper: { top: 5.5, side: 1.5, brake: 1.5, go: 1.2, lights: false }, density: { traffic: 0.3, people: 1 } },
  { id: 'embankment-midnight', core: true, title: 'Midnight by the river', about: 'Parked on the Embankment by Westminster Bridge. The quarters, a pause, then twelve.', seconds: 80, map: 'london', from: { x: 322, z: 160 }, clock: { month: 10, day: 14, weekday: 4, minutes: 1438.35, rate: 4 }, weather: 'clear', camera: 'bonnet', density: { traffic: 0.25, people: 0.3 } },
  { id: 'bridge-siren', core: true, title: 'Under the railway in the rain, with an ambulance', about: 'The Embankment. The drumming on the roof stops dead under Hungerford Bridge. The siren finds every wall.', seconds: 60, map: 'london', from: { x: 368, z: -151 }, to: { x: 690, z: -676 }, clock: { month: 2, day: 9, weekday: 2, minutes: 19 * 60 + 30 }, weather: 'rain', camera: [[0, 'chase'], [28, 'seat']], temper: { top: 8, side: 2, brake: 2, go: 2, lights: false }, density: { traffic: 0.4, people: 0.4 }, acts: [[1, send('ambulance', { x: 480, z: -450 }, { x: 330, z: 130 }, 17, true)], [14, send('ambulance', { x: 690, z: -676 }, { x: 330, z: 130 }, 17, true)]] },
  { id: 'snow-night', core: true, title: 'Snow, three in the morning', about: 'Nobody about. The tyres are the loudest thing in the West End.', seconds: 60, map: 'london', from: 'savile-row', to: 'golden-square', clock: { month: 12, day: 22, weekday: 3, minutes: 3 * 60 }, weather: 'snow', camera: [[0, 'chase'], [36, 'seat']], density: { traffic: 0.2, people: 0.1 } },
  { id: 'storm', core: true, title: 'July storm, foot down', about: 'Driver’s seat, wipers flat out, thunder a few seconds behind the light.', seconds: 60, map: 'london', from: { x: -1000, z: -290 }, to: 'trafalgar-square', clock: { month: 7, day: 21, weekday: 3, minutes: 18 * 60 + 20 }, weather: 'storm', camera: 'seat', temper: { top: 17, side: 4, brake: 5, go: 5, lights: false }, density: { traffic: 0.35, people: 0.3 } },
  { id: 'sunday-bells', core: true, title: 'Sunday morning in April', about: 'St Martin’s ringing across the square, pigeons, a blackbird, the fountains.', seconds: 60, map: 'london', from: { x: 60, z: -440 }, to: 'whitehall', wait: 34, clock: { month: 4, day: 18, weekday: 0, minutes: 10 * 60 + 4 }, weather: 'clear', camera: 'chase', density: { traffic: 0.35, people: 0.7 } },
  { id: 'fox-hour', core: true, title: 'January, four in the morning', about: 'A cab that makes no noise, a square with foxes in it, one bus.', seconds: 70, map: 'london', from: 'soho-square', to: 'denmark-street', wait: 46, clock: { month: 1, day: 20, weekday: 3, minutes: 4 * 60 }, weather: 'cloudy', camera: 'chase', density: { traffic: 0.15, people: 0.05 }, seed: 5, acts: [[9, fox(true)], [31, fox(false)]] },
  { id: 'fare-talking', radio: true, core: true, title: 'Somebody talking in the back', about: 'Light rain, radio on, the meter going. Everything makes room for the words.', seconds: 60, map: 'london', from: 'seven-dials', to: 'piccadilly-circus', clock: { month: 1, day: 15, weekday: 5, minutes: 22 * 60 + 35 }, weather: 'drizzle', camera: 'seat', hired: true, density: { traffic: 0.8, people: 0.7 }, acts: [[6, say('test-1', 'crystal')], [14, say('test-2', 'crystal')], [26, say('test-3', 'dad', 'phone')], [33, say('test-4', 'crystal')], [46, say('test-5', 'yusuf', 'outside')], ...[9, 19, 29, 39, 49].map((t, i) => [t, (s: Stage) => s.audio?.cues.meter(320 + 20 * i)] as const), [1, (s) => s.audio?.cues.meter(300)]] },
  { id: 'pub-corner', title: 'June, Friday, half past eight', about: 'Old Compton Street with every door open.', seconds: 45, map: 'london', from: { x: -200, z: -985 }, to: { x: -345, z: -925 }, wait: 12, clock: { month: 6, day: 18, weekday: 5, minutes: 20 * 60 + 30 }, weather: 'clear', camera: 'chase', temper: { top: 5, side: 1.5, brake: 1.5, go: 1.2, lights: false }, density: { traffic: 0.5, people: 1.4 } },
  { id: 'bad-driving', core: true, title: 'Everything you should not do', about: 'Horn, handbrake, kerbs, walls.', seconds: 45, map: 'grid', from: { x: -200, z: -46, heading: Math.PI / 2 }, clock: { month: 6, day: 9, weekday: 3, minutes: 15 * 60 }, weather: 'cloudy', camera: 'chase', density: { traffic: 0.25, people: 0.2 }, acts: [[0.5, (s) => void Object.assign(s.press, { throttle: 1 })], [2, horn(1.2)], [5, (s) => void Object.assign(s.press, { steer: 0.8 })], [5.4, (s) => void Object.assign(s.press, { handbrake: true })], [7.6, (s) => void Object.assign(s.press, { handbrake: false, steer: -0.3 })], [10, (s) => void Object.assign(s.press, { steer: 0.5 })], [14, (s) => void Object.assign(s.press, { throttle: 0, brake: 1, steer: 0 })], [17, (s) => void Object.assign(s.press, { throttle: 1, brake: 0, reverse: true })], [20, (s) => void Object.assign(s.press, { reverse: false, steer: -0.6 })], [27, horn(0.15)], [28, (s) => void Object.assign(s.press, { steer: 0.15 })], [38, (s) => void Object.assign(s.press, { throttle: 0, brake: 1 })]] },
  { id: 'getaway', title: 'Wait here, engine running', about: 'One in the morning outside a pub. What the story asks for, one after another, with nobody talking.', seconds: 62, map: 'london', from: 'exmouth-market', clock: { month: 1, day: 9, weekday: 6, minutes: 60 }, weather: 'cloudy', camera: 'chase', hired: true, density: { traffic: 0.2, people: 0.2 }, acts: [[3, cue('egg-timer-ticking')], [12, cue('you-humming-like-an-engine')], [19, cue('something-heavy-falling-over')], [26, cue('a-till-opening')], [31, cue('glasses-being-washed-up')], [41, cue('egg-timer-going-off')], [46, cue('loud-dong-from-the-bag')], [52, cue('humming-a-show-tune-down-the-phone')]] },
  { id: 'bonfire-night', title: 'The fifth of November', about: 'Bangs from every side, some of them near.', seconds: 45, map: 'london', from: 'golden-square', to: 'soho-square', clock: { month: 11, day: 5, weekday: 5, minutes: 19 * 60 + 40 }, weather: 'cloudy', camera: 'chase', density: { traffic: 0.6, people: 1 } },
  { id: 'new-year', title: 'New Year’s Eve, a minute to midnight', about: 'Westminster. No midnight chime while the hands are covered in snow.', seconds: 80, map: 'london', from: { x: 322, z: 160 }, clock: { month: 12, day: 31, weekday: 5, minutes: 1438.5, rate: 4 }, weather: 'snow', camera: 'chase', density: { traffic: 0.2, people: 1.5 } },
  { id: 'carnival', title: 'August, Sunday night, a mile from Carnival', about: 'You can hear it from here.', seconds: 40, map: 'london', from: 'paddington', clock: { month: 8, day: 29, weekday: 0, minutes: 20 * 60 + 30 }, weather: 'cloudy', camera: 'chase', density: { traffic: 0.5, people: 0.6 } },
  { id: 'station-rush', title: 'Charing Cross, half past five', about: 'A forecourt at the worst time of day.', seconds: 45, map: 'london', from: 'charing-cross', to: 'covent-garden', wait: 20, clock: { month: 9, day: 15, weekday: 3, minutes: 17 * 60 + 30 }, weather: 'cloudy', camera: 'chase', density: { traffic: 1.3, people: 1.3 } },
  { id: 'river-fog', core: true, title: 'Fog on the river', about: 'Parked on the Embankment before dawn.', seconds: 60, map: 'london', from: { x: 372, z: -120 }, clock: { month: 2, day: 14, weekday: 0, minutes: 7 * 60 + 18 }, weather: 'fog', camera: 'bonnet', density: { traffic: 0.2, people: 0.1 } },
  { id: 'park-morning', title: 'May, half past six, Kensington Gardens', about: 'Every bird in London, and the green ones.', seconds: 45, map: 'london', from: { x: -3150, z: 330 }, clock: { month: 5, day: 12, weekday: 3, minutes: 6 * 60 + 30 }, weather: 'clear', camera: 'chase', density: { traffic: 0.4, people: 0.3 } },
];

/** Puts a scene on the stage. */
export function createStage(scene: Scene, map: SimMap, audio: GameAudio | null): Stage {
  const spot = (p: string | (P2 & { heading?: Heading })): { x: number; z: number; heading: Heading } => { if (typeof p === 'string') { const s = map.place(p).stop; return { x: s.x, z: s.z, heading: s.heading }; } if (p.heading !== undefined) return { x: p.x, z: p.z, heading: p.heading }; const e = map.graph.nearestEdge(p.x, p.z, { profile: 'cab' })!, l = map.graph.lanes[map.graph.edges[e.edge].lanes[0]], k = Math.min(l.pts.length - 6, Math.floor(l.pts.length / 6) * 3); return { x: l.pts[k], z: l.pts[k + 2], heading: Math.atan2(l.pts[k + 3] - l.pts[k], -(l.pts[k + 5] - l.pts[k + 2])) }; };
  const start = spot(scene.from), sim = createSimWorld({ map, seed: scene.seed ?? 3, clock: { rate: 4, ...scene.clock }, weather: scene.weather, cab: start, density: scene.density ?? { traffic: 1, people: 1 }, traffic: createTraffic, people: createPeople });
  if (scene.hired) sim.cab.forHire = false; const h = sim.clock.minutes / 60; sim.cab.headlights = h < 7 || h > 18;
  // The road surface and the streets have had time to become what they are.
  sim.setWeather(scene.weather, 0); for (let i = 0; i < 240; i++) sim.step({ ...NO_INPUT, brake: 0.3 }); sim.setClock(scene.clock);
  const pilot = new Pilot(sim, typeof scene.temper === 'object' ? scene.temper : TEMPERS[scene.temper ?? 'calm']), acts = [...(scene.acts ?? [])].sort((a, b) => a[0] - b[0]); let off = false, next = 0;
  const view: AudioView = { room: scene.room, camera: 'chase', x: 0, y: 0, z: 0, heading: 0, time: 0 }; let look = sim.cab.heading;
  const stage: Stage = { scene, sim, audio, pilot, time: 0, press: {}, camera: 'chase', step() {
    const t = stage.time, c = sim.cab; if (!off && scene.to && t >= (scene.wait ?? 0)) { off = true; const to = spot(scene.to); pilot.go(typeof scene.to === 'string' ? map.place(scene.to).stop : to, to); }
    while (next < acts.length && t >= acts[next][0]) acts[next++][1](stage); const due = timers.get(stage); if (due) for (let i = due.length - 1; i >= 0; i--) if (t >= due[i].at) due.splice(i, 1)[0].go();
    const input: CabInput = { ...(off && pilot.busy ? pilot.drive(1 / 60) : { ...NO_INPUT, brake: scene.to ? 0.4 : 0 }), ...stage.press }; sim.step(input); stage.press.indicator = undefined; delete stage.press.indicator; stage.time = t + 1 / 60;
    const cams = scene.camera, cam = typeof cams === 'string' ? cams : cams.reduce((a, [at, k]) => (t >= at ? k : a), cams[0][1]); stage.camera = view.camera = cam; look += Math.atan2(Math.sin(c.heading - look), Math.cos(c.heading - look)) * 0.08;
    const back = cam === 'chase' ? 6.8 : cam === 'bonnet' ? -1.2 : cam === 'seat' ? 0.25 : 12, h2 = cam === 'chase' || cam === 'cinematic' ? look : c.heading; view.x = c.x - Math.sin(h2) * back; view.z = c.z + Math.cos(h2) * back; view.y = c.y + (cam === 'chase' ? 2.6 : 1.4); view.heading = h2; view.time = t; return view;
  } };
  return stage;
}

/** Somebody saying nothing in particular: a voice made of buzz and vowels, for testing how speech sits in the mix before the real voices exist. */
export function mumble(seconds: number, seed: number, sr = 24000): Float32Array {
  const n = Math.floor(seconds * sr), out = new Float32Array(n), r = createRng(seed), F = [[730, 1090, 2440], [270, 2290, 3010], [570, 840, 2410], [530, 1840, 2480], [300, 870, 2240], [660, 1720, 2410]]; const syl: { at: number; len: number; v: number[]; f: number; hiss: number }[] = []; let at = 0.03;
  while (at < seconds - 0.25) { const len = 0.12 + 0.13 * r(); syl.push({ at, len, v: F[r.int(0, F.length - 1)], f: 112 + 42 * r() + 20 * Math.sin(at * 1.7), hiss: r() < 0.35 ? 0.05 + 0.05 * r() : 0 }); at += len + 0.02 + (r() < 0.14 ? 0.32 * r() : 0.03 * r()); }
  const st = F[0].map(() => [0, 0]); let ph = 0, k = 0, nz = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr; while (k < syl.length - 1 && t >= syl[k + 1].at - syl[k + 1].hiss) k++; const s = syl[k], u = (t - s.at) / s.len, on = u > 0 && u < 1 ? Math.sin(Math.PI * u) ** 0.6 : 0; ph += (s.f * (1 - 0.12 * u)) / sr; ph -= Math.floor(ph);
    const buzz = (ph < 0.42 ? Math.sin((Math.PI * ph) / 0.42) ** 2 - 0.3 : -0.18) * on, white = r() * 2 - 1; let y = 0; s.v.forEach((f, j) => { const q = [70, 95, 140][j], rr = Math.exp((-Math.PI * q) / sr), c = 2 * rr * Math.cos((2 * Math.PI * f) / sr), z = st[j], v = (buzz + 0.02 * white * on) * (1 - rr) * 6 + c * z[0] - rr * rr * z[1]; z[1] = z[0]; z[0] = v; y += v * [1, 0.62, 0.34][j]; });
    const before = s.at - t; const hiss = before > 0 && before < s.hiss ? white * 0.16 : 0; nz += 0.6 * (hiss - nz); out[i] = 0.5 * y + (hiss - nz) * 0.7;
  }
  let m = 0; for (const v of out) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) out[i] *= 0.7 / m; return out;
}
/** 16-bit WAV, for a blob. */
export function wav(x: readonly Float32Array[], sr: number): ArrayBuffer { const c = x.length, n = x[0].length, b = new ArrayBuffer(44 + n * c * 2), d = new DataView(b), s = (o: number, t: string): void => { for (let i = 0; i < t.length; i++) d.setUint8(o + i, t.charCodeAt(i)); }; s(0, 'RIFF'); d.setUint32(4, 36 + n * c * 2, true); s(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, c, true); d.setUint32(24, sr, true); d.setUint32(28, sr * c * 2, true); d.setUint16(32, c * 2, true); d.setUint16(34, 16, true); s(36, 'data'); d.setUint32(40, n * c * 2, true); for (let i = 0, o = 44; i < n; i++) for (let k = 0; k < c; k++, o += 2) d.setInt16(o, Math.max(-1, Math.min(1, x[k][i])) * 32767, true); return b; }
