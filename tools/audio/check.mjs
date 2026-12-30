// Does every browser hear the same thing?   node tools/audio/check.mjs [names that start like this]
// Decodes every sound in Chrome and in Safari's engine (macOS only; no window opens), then plays a few seconds for real in both and
// listens to what comes out. Prints what failed, what starts late and which loops do not meet at the ends.
import { execFile, spawnSync } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { devServer, gpuArgs, ready } from '../../scripts/chrome.mjs';
import { chromium, firefox } from 'playwright-core';

const only = process.argv[2] ?? '', server = await devServer();
const url = server.url + 'dev/audio.html?render=1', decode = `return await window.__bl.check(${JSON.stringify(only)})`, live = 'return await window.__bl.live()', runs = [];
// Install before navigation. An evaluate() call itself counts as a gesture in some browsers.
async function mobile(b) {
  const p = await b.newPage({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  try {
    await p.addInitScript(() => addEventListener('DOMContentLoaded', async () => {
      const { createAudio } = await import('/src/audio/index.ts');
      const audio = window.testAudio = createAudio({ base: '/audio/sfx/', small: true });
      const ear = window.testEar = audio.ctx.createAnalyser();
      audio.desk.end.connect(ear);
      const before = audio.ctx.state;
      await audio.rig.bank.load('story/kettle');
      window.before = before;
    }));
    await p.goto(url);
    await p.waitForFunction(() => window.before);
    await ready(p);
    const before = await p.evaluate(() => window.before);
    if (before !== 'suspended') throw new Error('Expected gesture lock, got ' + before);
    for (let i = 0; i < 2; i++) {
      if (i) await p.evaluate(() => window.testAudio.ctx.suspend());
      await p.touchscreen.tap(12, 12);
      await p.waitForFunction(() => window.testAudio.running, null, { timeout: 5000 });
      await p.evaluate(() => window.testAudio.cues.story('kettle'));
      await p.waitForFunction(() => {
        const d = new Float32Array(2048);
        window.testEar.getFloatTimeDomainData(d);
        return d.some((x) => Math.abs(x) > 0.001);
      }, null, { timeout: 5000 });
    }
    const renderer = await p.evaluate(() => {
      window.testAudio.dispose();
      const gl = document.createElement('canvas').getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      return window.__bl.gpu ?? (ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
    });
    console.log('Touch: suspended, started, interrupted and resumed with output.', renderer);
  } finally { await p.close(); }
}

// Use a sustained effect as a repeatable input to the speech path, without needing any cast files.
async function language(p) {
  const result = await p.evaluate(async () => {
    const { createAudio } = await import('/src/audio/index.ts');
    const play = async (clean, alternate, pause) => {
      const ctx = new OfflineAudioContext(2, 6 * 48000, 48000);
      const a = createAudio({ ctx }), urls = [], done = [];
      a.voices.bank = {
        seconds: () => 5.2, gaps: () => [[1, 2.6]],
        url: (key) => { urls.push(key); return '/audio/sfx/story-kettle.webm'; },
      };
      const line = { id: 'word', speaker: 'test', emotion: 'neutral', ...(alternate && { cleanId: 'other' }) };
      a.voices.follow({ line }, { clean, done: (id) => done.push(id) });
      for (let i = 0; i < 500 && !a.voices.talking; i++) await new Promise((resolve) => setTimeout(resolve, 4));
      if (!a.voices.talking) throw new Error('Speech never started');
      const freeze = async () => {
        await ctx.suspend(1.25); a.voices.freeze(true);
        const later = ctx.suspend(1.65); void ctx.resume(); await later;
        a.voices.freeze(false); void ctx.resume();
      };
      const paused = pause && freeze();
      const buffer = await ctx.startRendering();
      await paused;
      await new Promise((resolve) => setTimeout(resolve, 25));
      const d = buffer.getChannelData(0);
      const peak = (from, to) => d.subarray(48000 * from, 48000 * to).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      const levels = [peak(0.1, 0.9), peak(1.12, 2.59), peak(3.2, 5)];
      a.dispose();
      return { levels, urls, done };
    };
    return [await play(false, false, false), await play(true, false, true), await play(true, true, false)];
  });
  const [original, edited, other] = result;
  if (result.some((r) => r.done.join() !== 'word' || r.levels[0] < 0.01 || r.levels[2] < 0.01)
      || original.levels[1] < 0.01 || edited.levels[1] > 0.00001 || other.urls.join() !== 'other' || other.levels[1] < 0.01) {
    throw new Error('Language or completion check failed ' + JSON.stringify(result));
  }
  console.log('Speech: original, paused within marked word, alternative and completion passed.', edited.levels);

  const levels = await p.evaluate(async () => {
    const { RadioSilence } = await import('/src/audio/language.ts');
    const { RadioSet } = await import('/src/audio/radio/set.ts');
    const ctx = new OfflineAudioContext(2, 6 * 48000, 48000), gate = new RadioSilence(ctx.destination);
    const set = new RadioSet(ctx, gate.input);
    const recording = await ctx.decodeAudioData(await (await fetch('/audio/sfx/story-kettle.webm')).arrayBuffer());
    set.volume(1); set.receive(1); set.play(recording, set.voice, 0.5);
    const cues = [{ at: 0.5, step: { kind: 'line', line: { id: 'presenter' } } }];
    const player = { time: 0, order: [{ kind: 'talk', cues }] };
    gate.update({ state: { on: true }, player }, () => [[1.5, 3]]);
    const d = (await ctx.startRendering()).getChannelData(0);
    const peak = (from, to) => d.subarray(48000 * from, 48000 * to).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    set.dispose();
    return [peak(1, 1.9), peak(2, 3.5), peak(3.6, 5)];
  });
  if (levels[0] < 0.01 || levels[1] > 0.00001 || levels[2] < 0.01) throw new Error('Radio mask failed ' + levels);
  console.log('Radio output around the marked word', levels);
}

async function run(type, options) {
  const b = await type.launch(options);
  try {
    if (type === chromium) await mobile(b);
    const p = await b.newPage();
    p.on('pageerror', (e) => console.log('  page error:', String(e).slice(0, 300)));
    await p.goto(url); await ready(p); await p.click('body');
    await language(p);
    return [await p.evaluate((name) => window.__bl.check(name), only), await p.evaluate(() => window.__bl.live())];
  } finally { await b.close(); }
}
try {
  runs.push(['Chrome', ...await run(chromium, { channel: 'chrome', headless: true, args: [...gpuArgs, '--mute-audio', '--autoplay-policy=document-user-activation-required', '--disable-features=PreloadMediaEngagementData,MediaEngagementBypassAutoplayPolicies'] })]);
  if (existsSync(firefox.executablePath() || '-')) runs.push(['Firefox', ...await run(firefox, { headless: true, firefoxUserPrefs: { 'media.volume_scale': '0.0' } })]);
  if (process.platform === 'darwin') {
    const bin = 'data/work/audio/webkit', src = 'tools/audio/webkit.swift'; mkdirSync('data/work/audio', { recursive: true }); if (!existsSync(bin) || statSync(bin).mtimeMs < statSync(src).mtimeMs) spawnSync('swiftc', ['-O', src, '-o', bin], { stdio: 'inherit' });
    // Not `spawnSync`: the server that has to answer the page lives in this very process.
    const ask = async (body) => { try { return JSON.parse((await promisify(execFile)(bin, [url, body, '240'], { encoding: 'utf8', maxBuffer: 1e8 })).stdout); } catch (e) { throw new Error(`WebKit: ${String(e.stderr ?? e).slice(-600)}`); } }; // A page without a window may not make a sound while the screen is locked. Then only the files are checked.
    runs.push(['WebKit', await ask(decode), await ask(live).catch(() => null)]);
  }
} finally { await server.stop(); }
let bad = 0;
for (const [name, r, l] of runs) {
  const failed = r.heard.filter((h) => h.error), seams = r.heard.filter((h) => h.seam > -25), late = r.heard.filter((h) => h.lead > 0.058); bad += failed.length + seams.length;
  console.log(`${name}: ${r.heard.length} files at ${r.rate} Hz, ${failed.length} failed, ${seams.length} loops that do not meet, ${late.length} with over 58 ms of leading silence trimmed`); for (const h of late.slice(0, 8)) console.log('   trimmed:', h.name, h.lead); for (const h of failed.slice(0, 8)) console.log(`   ${h.name}: ${h.error}`); for (const h of seams.slice(0, 8)) console.log(`   ${h.name}: ${h.seam.toFixed(1)} dB`);
  if (!l) { console.log('   playing: not tried, is the screen locked?'); continue; }
  console.log(`   playing: ${l.state}, ${l.lufs.toFixed(1)} LUFS, peak ${l.peak.toFixed(1)} dBFS, ${l.sounds} one-shots, ${l.megabytes} MB, ${l.latencyMs} ms late, update ${l.updateMs.toFixed(2)} ms`); if (l.state !== 'running' || l.lufs < -50) bad++;
}
process.exit(bad ? 1 : 0);
