/** A repeatable pass through the production graph, including its real radio and cache limits. */
import { createAudio, type GameAudio } from '../../src/audio';
import { createRadio } from '../../src/audio/radio';
import { httpSource, loadSimMap } from '../../src/map';
import { gridMap } from '../../tests/fixtures/gridMap';
import { createStage, SCENES } from './scenes';

interface Options { small?: boolean; quiet?: boolean; seconds?: number; solo?: string; voices?: Record<string, string> }
const base = new URL('../audio/', location.href).href;
let london: ReturnType<typeof loadSimMap> | undefined;
const delay = () => new Promise<void>((done) => setTimeout(done, 0));

/** Measure the small mixer on a band-limited mono speaker as well as its normal stereo output. */
function speaker(audio: GameAudio): void {
  const { ctx, desk } = audio;
  const low = ctx.createBiquadFilter(), high = ctx.createBiquadFilter();
  low.type = 'highpass'; low.frequency.value = 340; low.Q.value = 0.7;
  high.type = 'lowpass'; high.frequency.value = 8000; high.Q.value = 0.7;
  desk.end.disconnect(ctx.destination);
  desk.end.connect(low).connect(high).connect(ctx.destination);
}

export async function audit(id: string, o: Options) {
  const soak = id === 'soak', scene = SCENES.find((s) => s.id === (soak ? 'bad-driving' : id))!;
  const seconds = o.seconds ?? (soak ? 1200 : scene.seconds), rate = soak ? 24000 : 48000;
  const small = soak || o.small || scene.small;
  const ctx = new OfflineAudioContext(2, Math.round(seconds * rate), rate);
  let seed = 12345;
  const audio = createAudio({ ctx, base: base + 'sfx/', small, random: () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 2147483648 });
  const { desk, rig, voices } = audio;
  audio.apply({ quiet: o.quiet, mono: scene.small });
  if (scene.small) speaker(audio);
  if (o.solo === 'bed') { desk.voices.disconnect(); desk.cabin.disconnect(); }
  if (o.solo === 'voices') {
    for (const bus of [...Object.values(desk.out), ...Object.values(desk.in), desk.echo.output, desk.ui, desk.story, desk.radio]) bus.disconnect();
    // The cab reflections have their own return. Remove them from this measurement too.
    desk.walls.input.disconnect();
  }
  const map = scene.map === 'grid' ? gridMap() : await (london ??= loadSimMap(httpSource(new URL('../map/', location.href).href)));
  const stage = createStage(soak ? { ...scene, density: { traffic: 0.05, people: 0.04 } } : scene, map, audio), sim = stage.sim;
  audio.attach(sim);
  const radio = scene.radio ? await createRadio({ ctx, out: desk.radio, lite: small, base: base + 'radio/', seed: 42 }) : null;
  radio?.power(true); radio?.attach(sim);
  if (o.voices) {
    const urls = o.voices;
    voices.bank = { seconds: (key) => urls[key] ? 5 : null, url: (key) => urls[key], made: { lufs: -19 } };
    voices.prepare(Object.keys(urls));
  }
  await audio.preload(); await audio.preloadRest(); await audio.look();
  if (!soak) await rig.bank.load('@rain', '@wind', 'river/horn', 'story/visitors', '@bridge', 'crowd/few', 'station/tube');
  const track: number[][] = [], memory: object[] = [], events: [number, string][] = [];
  const count = (name: string): void => { if (!soak) events.push([+ctx.currentTime.toFixed(3), name]); };
  for (const key of ['shot', 'hold'] as const) {
    const play = rig[key].bind(rig);
    rig[key] = (name, options) => { const s = play(name, options); if (s) count(s.name); return s; };
  }
  sim.on('cabAction', (e) => count(e.action + (e.active ? '-on' : '-off')));
  sim.on('collision', (e) => count('collision-' + e.with));
  sim.on('bridgeBell', () => count('warning'));
  sim.on('horn', (e) => { if (e.why === 'thanks') count('thanks'); });
  let nearest = Infinity, passed = false, traffic = 0, radioSeconds = 0, speechSeconds = 0, skid = 0;
  const frames = soak ? 10 : 30;
  const sample = (minute: number) => {
    const win = window as unknown as { gc?: () => void; performance: { memory?: { usedJSHeapSize: number } } };
    win.gc?.();
    memory.push({ minute, ...audio.stats(), heap: Math.round((win.performance.memory?.usedJSHeapSize ?? 0) / 1e5) / 10 });
  };
  const tick = async (k: number) => {
    if (soak && k % 300 === 0) {
      sim.setWeather((['storm', 'fog', 'snow', 'rain', 'clear'] as const)[k / 300 % 5], 0);
      sim.placeCab(-200, -46, Math.PI / 2);
      stage.press = { throttle: 0.72, steer: 0.05 };
      audio.cues.story('visitors-bell');
      if (o.voices) voices.say({ id: 'test-1', speaker: 'passenger', emotion: 'neutral' });
    }
    if (soak) {
      stage.press.horn = k % 100 < 6;
      stage.press.handbrake = k % 300 > 200;
    }
    const view = stage.step();
    for (let i = 1; i < 60 / frames; i++) stage.step();
    audio.update(1 / frames, sim, view);
    radio?.update(sim, { speaking: voices.talking });
    if (radio && radio.player.loading) for (let i = 0; i < 500 && radio.player.loading; i++) await delay();
    if (radio && !radio.display().tuning && radio.player.showing.track) radioSeconds += 1 / frames;
    if (voices.talking) speechSeconds += 1 / frames;
    const c = sim.cab;
    skid = Math.max(skid, c.slip);
    for (const v of sim.vehicles) if (v.kind === 'bus') {
      const d = Math.hypot(v.x - c.x, v.z - c.z);
      if (d < nearest) nearest = d;
      if (nearest < 10 && v.z > c.z + 10 && d < 50) passed = true;
    }
    traffic = Math.max(traffic, sim.vehicles.length);
    if (soak && k % (60 * frames) === 0) sample(k / (60 * frames));
    else if (!soak && k % 3 === 0) {
      const p = audio.space!.view;
      track.push([k / frames, c.x, c.z, c.speed, c.throttle, c.slip, p.narrow, p.open, p.roof, p.left, p.right, Math.min(999, p.water), voices.need, sim.vehicles.length, sim.peds.length, rig.shots, p.green]);
    }
  };
  try {
    await tick(0);
    const n = Math.round(seconds * frames);
    const advance = async () => {
      for (let k = 1; k < n; k++) {
        const wait = ctx.suspend(k / frames);
        if (k > 1) void ctx.resume();
        await wait;
        await tick(k);
      }
      if (n > 1) void ctx.resume();
    };
    const advancing = advance();
    const [out] = await Promise.all([ctx.startRendering(), advancing]);
    if (soak) sample(seconds / 60);
    const pack = (c: number) => {
      if (soak) return '';
      const b = new Uint8Array(out.getChannelData(c).buffer);
      let t = '';
      for (let i = 0; i < b.length; i += 16384) t += String.fromCharCode(...b.subarray(i, i + 16384));
      return btoa(t);
    };
    return { left: pack(0), right: pack(1), rate, track, notes: { ...audio.stats(), unknown: [...audio.cues.unknown], memory, events, nearest, passed, traffic, skid, radioSeconds, speechSeconds } };
  } finally { radio?.dispose(); audio.dispose(); }
}
