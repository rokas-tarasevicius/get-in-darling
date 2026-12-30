// Plays scenes into files with the real engine, in Chrome, faster than life.
//   node tools/audio/render.mjs                       the scenes that are always checked
//   node tools/audio/render.mjs storm club-door       only these;  --all for every scene
//   --base http://127.0.0.1:5180  uses a dev server that is already running (only one can run in a folder)
//   --out data/work/audio/scenes  --seconds 20  --quiet (late-night option)  --small (what a phone plays)  --solo bed|voices|both  --voices dir (test-1.wav ... to use instead of mumbling)
//   --audit   use the real radio, scene-specific phone speaker and diagnostics. Add 'soak' for twenty minutes.
// Then look at them: python3 tools/audio/measure.py data/work/audio/scenes
import { devServer, ready, withChrome } from '../../scripts/chrome.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** An acoustic measurement is only useful if the right thing actually happened in the scene. */
function verify(id, { events, nearest, passed, skid, radioSeconds, speechSeconds, memory }, voices) {
  const times = (name) => events.filter((e) => e[1].startsWith(name)).map((e) => e[0]);
  const has = (name) => times(name).length > 0;
  const check = (ok, what) => { if (!ok) throw new Error(id + ' failed: ' + what); };
  switch (id) {
    case 'jump': {
      const [up] = times('jump-on'), [down] = times('jump-off');
      check(down > up && Math.abs(times('cab/breath')[0] - up) < 0.05, 'breath on take-off');
      check(!times('bump/').some((at) => at >= up && at < down), 'suspension in mid-air');
      check(times('bump/hard').some((at) => Math.abs(at - down) < 0.05), 'missing landing');
      break;
    }
    case 'waterloo-bus': check(nearest < 10 && passed, 'bus stopped short'); break;
    case 'tower-lift': check(times('street/bridge-bell').length === 2 && times('street/bridge-lock').length === 4, 'gong or locks'); break;
    case 'visiting': check(has('story/visitors'), 'visitors bell'); break;
    case 'tunnel': check(!has('firework/') && times('rain/tunnel').length >= 2, 'drops on roof'); break;
    case 'bad-driving': check(skid > 0.5 && has('crash/'), 'skid or crash'); break;
    case 'new-year': check(!has('firework/') && !has('bell/great') && !has('bell/quarter'), 'Big Ben rang early'); break;
    case 'fleet': {
      const ben = times('bell/great'), cabs = times('horn/cab'), ships = times('river/horn'), tugs = times('horn/tug');
      check(!has('firework/') && ships.length >= 4 && tugs.length >= 5, 'uninvited fireworks or missing ships');
      check(has('brassHorn-on') && tugs[0] < ships[0] && ships[0] < cabs[0], 'tug, then boat, then cabs');
      check(times('thanks').length === 40 && cabs.length === 40 && cabs.at(-1) < Math.min(ships[1], tugs[1]), 'forty cabs before the ships');
      check(ben.length === 12 && ben.every((t, i) => Math.abs(t - 24 - 4.05 * i) < 0.2), 'twelve strokes beginning at 00:09');
      break;
    }
    case 'soak': check(memory.length >= 20 && memory.every((m) => m.megabytes <= 70), 'phone cache'); break;
    case 'fare-talking':
    case 'phone':
    case 'soho-midnight':
      if (id === 'phone') check(times('wiper/').length > 10, 'lost wipers on the phone');
      check(radioSeconds > 4, 'radio never tuned in');
      if (voices) check(speechSeconds > 4, 'passenger never spoke');
      break;
  }
}

const argv = process.argv.slice(2), opt = {}, names = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) { const k = argv[i].slice(2); opt[k] = ['all', 'quiet', 'small', 'audit'].includes(k) ? true : argv[++i]; } else names.push(argv[i]);
const out = resolve(opt.out ?? 'data/work/audio/scenes'); mkdirSync(out, { recursive: true });
const server = opt.base ? null : await devServer();
const url = new URL('dev/audio.html?render=1', (opt.base ?? server.url).replace(/\/?$/, '/')).href;
/** 32-bit float WAV, so nothing over full scale is hidden. */
const wav = (l, r, rate) => { const n = l.length, b = Buffer.alloc(58 + n * 8); b.write('RIFF', 0); b.writeUInt32LE(50 + n * 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(18, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34); b.write('fact', 38); b.writeUInt32LE(4, 42); b.writeUInt32LE(n, 46); b.write('data', 50); b.writeUInt32LE(n * 8, 54); for (let i = 0; i < n; i++) { b.writeFloatLE(l[i], 58 + i * 8); b.writeFloatLE(r[i], 62 + i * 8); } return b; };
try {
  await withChrome({ args: ['--mute-audio', '--js-flags=--expose-gc'] }, async (page, { problems }) => {
    // Somebody may save a file meanwhile, and the page must not start again because of it.
    await page.route('**/@vite/client', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const createHotContext = () => ({ accept() {}, dispose() {}, prune() {}, on() {}, data: {} }), updateStyle = () => {}, removeStyle = () => {}, injectQuery = (u) => u;' }));
    await page.goto(url); await ready(page);
    const all = await page.evaluate(() => window.__bl.scenes);
    if (opt.audit && names.includes('soak')) all.push({ id: 'soak' });
    for (const name of names) if (!all.some((s) => name === s.id)) throw new Error('Unknown scene ' + name);
    const want = all.filter((s) => names.length ? names.includes(s.id) : opt.all || s.core);
    const voices = opt.voices ? Object.fromEntries([1, 2, 3, 4, 5].map((i) => {
      const name = 'test-' + i;
      return [name, 'data:audio/wav;base64,' + readFileSync(join(opt.voices, name + '.wav')).toString('base64')];
    })) : undefined;
    if (voices) await page.evaluate((v) => { window.mixVoices = v; }, voices);
    const failed = [];
    const passes = opt.solo === 'both' ? ['voices', 'bed'] : [opt.solo];
    for (const { id } of want) for (const solo of passes) {
      const folder = opt.solo === 'both' ? join(out, solo) : out;
      mkdirSync(folder, { recursive: true });
      const t = Date.now(), options = { small: opt.small, quiet: opt.quiet, solo,
        ...(opt.seconds && { seconds: Number(opt.seconds) }), ...(opt.quiet && { levels: { quiet: true } }) };
      const r = await page.evaluate(async ([id, o, audit]) => {
        o.voices = window.mixVoices;
        if (audit) return (await import('/tools/audio/audit.ts')).audit(id, o);
        return window.__bl.render(id, o);
      }, [id, options, opt.audit]);
      const f = (x) => { const b = Buffer.from(x, 'base64'); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
      if (r.left) writeFileSync(join(folder, id + '.wav'), wav(f(r.left), f(r.right), r.rate));
      writeFileSync(join(folder, id + '.json'), JSON.stringify({ notes: r.notes, track: r.track }));
      console.log(id.padEnd(22), solo ?? 'mix', ((Date.now() - t) / 1000).toFixed(1), 's', r.notes.sounds, 'one-shots', r.notes.megabytes, 'MB');
      if (r.notes.unknown?.length) throw new Error('Unknown effects ' + r.notes.unknown);
      if (opt.audit && !opt.seconds) {
        try { verify(id, r.notes, voices); } catch (e) { console.error(e.message); failed.push(e.message); }
      }
      await page.evaluate(() => window.gc?.());
    }
    problems.push(...failed);
    if (problems.length) throw new Error(problems.join('\n'));
  });
} finally { await server?.stop(); }
