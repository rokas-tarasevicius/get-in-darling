// Stills and films of the game for the press and for posts, drawn frame by frame at a quality no player's machine could keep up with.
//   node dev/press.mjs dev/press/shots/westminster.json --out /tmp/press                        the film, with the game's own sound
//   node dev/press.mjs shot.json --still 0,2.5,6 --size 3840x2160 --out /tmp/press              stills at these seconds of the same film (.png and .jpg)
//   node dev/press.mjs shot.json --still 0,2,4,6,8 --size 960x540 --samples 6 --out /tmp/press  a quick look at where the camera goes: do this first
//
//   --size 1920x1080   also 2560x1440, 3840x2160, 1080x1920, 2160x3840, 2160x2700: any size, the picture is framed for it
//   --fps 60           or 30                          --crf 16      quality of the film, less is better           --preset medium   of x264
//   --samples 4        (8 for the final one: fast things close by have a comb of edges with 4) pictures laid over each other in a frame while the shutter is open: motion blur and a real lens. 1 is fastest, 8 to 16 with an open lens. Stills: 48
//   --over 2           draws so many times larger each way and brings it down (films up to 1440 lines: 2, larger ones and stills: 1)
//   --sound 0          a silent film                  --music white-van    lays a record of the game's own radio under it (names: public/audio/radio), --under 0.35 is how loud the game stays
//   --hold 85          seconds a piece of a film may keep the browser. --turn "bash /tmp/bl-turn.sh" is put before every command that opens one (taken by itself where that file is there)
//   --set '{"time":"18:00","seconds":4}'    changes the shot without another file            --hud-scale 2      page pixels to a point of the interface, with "hud": true
// Finished frames a second on a busy M3 Pro in low power mode: 1920x1080 about 5.5 with 4 samples and 2.8 with 8, 3840x2160 about 3.2 with 4, with the interface 0.6 (every frame is a screenshot). A still takes 4 to 10 s.
// A film is made in pieces that are joined at the end. Broken off, the same command goes on where it stopped; the pieces lie in a folder beside the film until it is whole.
//
// A shot is a small JSON file (types: `Shot` in dev/press/page.ts, `Key` in dev/press/moves.ts):
//   at        [x, z, degrees] of the cab, or a place by name (soho). 0 is north, clockwise. Traffic and people are only there within some 280 m of the cab, so keep the cab near a free camera
//   time month day weather seed crowd       "15:30", 6, 14, "clear", 7, 1. tweak {"cloud":0.3,"wet":0} changes the weather that is drawn
//   lead      seconds that go by before the film begins (5): the cab is rolling and the street has sorted itself out
//   seconds fps     length
//   drive     nothing: the bot goes where it likes. {"to":[[x,z],[x,z]]}: the bot drives there by the rules. "stand". {"hands":[{"t":-5,"throttle":0.5},{"t":3,"steer":0.2}]}: pedals and wheel
//   camera    "chase" "bonnet" "seat" "cinematic": the game's own. Or keys: [{"t":0,"from":…,"to":…,"fov":35},{"t":8,…}]
//     from    {"at":[x,z],"up":1.6}  on the map, above the ground (or "y" above the sea)     {"ahead":-6,"right":2,"up":1.5}  carried along by the cab, in metres     {"round":{"turn":40,"away":9,"up":2}}  round it, degrees clockwise from behind
//     to      "cab" (as it is without it), a point like those of `from`, or {"heading":270,"pitch":4}
//     fov     upright, degrees: 50 a phone, 30 a portrait, 12 a long lens     roll  degrees     focus  metres or "cab"     open  metres across the lens: 0 all sharp, 0.05 gentle, 0.15 soft, 0.5 a toy town
//   ease      "through" (never stops at a key; for three and more), "inout" (two keys), "in", "out", "linear"
//   soft      seconds in which a camera carried by the cab gives in to bumps and turns (0.35; 0 is bolted on)          hand  0 to 1, trembling
//   clear     metres round a camera with keys in which people and vehicles are not drawn (0). A note says when the camera is inside a vehicle or a house
//   shutter   share of a frame that the shutter is open (0.5)          lens  {"focus":"cab","open":0.05} for the game's own views          hud  true: with the interface          radio  "on" or a station (foreshore minuet flat94 fullbeam smallhours)
// Fixed: a key or two the same. Crane: `at` with another `up`. Low beside the wheel: {"ahead":1.2,"right":-1.35,"up":0.35}, soft 0. Drone: {"ahead":-30,"right":8,"up":45}. Dolly: keys along a path with "through".
//
// Rights: the records on the radio were made for this game out of code and CC0 instruments, nobody has to be named. In the picture are photographs of streets from Mapillary (CC BY-SA) and the map
// (OpenStreetMap, ODbL): beside a film or a still that is posted goes a line such as "Map © OpenStreetMap contributors, street photographs © Mapillary contributors, CC BY-SA 4.0". See public/credits.json.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { devServer, options, ready, withChrome } from '../scripts/chrome.mjs';

const file = process.argv[2], o = options(process.argv.slice(3)), SELF = fileURLToPath(import.meta.url), FF = ['/opt/homebrew/bin/ffmpeg', '/usr/bin/ffmpeg'].find(existsSync) ?? 'ffmpeg', TURNS = '/tmp/bl-turn.sh', born = Date.now();
if (!file || file.startsWith('--')) { console.log(readFileSync(SELF, 'utf8').split('\nimport ')[0].replace(/^\/\/ ?/gm, '')); process.exit(1); }
const shot = { month: 6, time: '15:30', weather: 'clear', seconds: 8, seed: 7, camera: 'chase', ...JSON.parse(readFileSync(file, 'utf8')), ...JSON.parse(o.set ?? '{}') }; shot.name ??= basename(file, '.json');
const [width, height] = (o.size ?? '1920x1080').split('x').map(Number), stills = o.still === undefined ? null : o.still.split(',').map(Number), fps = Number(o.fps ?? shot.fps ?? 60), over = Number(o.over ?? (!stills && width * height < 4e6 ? 2 : 1)), samples = Number(o.samples ?? (stills ? 48 : 4)), hold = Number(o.hold ?? 85) * 1000, frames = Math.round(shot.seconds * fps), out = resolve(o.out ?? '/tmp/press'), name = `${shot.name}-${width}x${height}`;
const say = (t) => console.log(`${((Date.now() - born) / 1000).toFixed(0).padStart(4)} s  ${t}`), seconds = (ms) => (ms / 1000).toFixed(1);
if (!stills && (width % 8 || height % 2)) throw new Error('A film has to be a multiple of 8 pixels wide and an even number high');

/** Beyond `ultra`, for these pages alone: the game's files are changed on their way from the server to the browser. Everything near by with all its details, photographs further down the street, finer shadows. */
const RICHER = [
  [/\/src\/view\/core\/quality\.ts/, null, `\n;Object.assign(LOOKS.ultra,{scale:1,pixels:1e6,maxRatio:8,shadowMap:4096,mirror:.8,aniso:16,keen:1});Object.assign(LOOKS.ultra.tiles,{grand:1500,landmark:3000,radius:640,mid:420,near:190,workers:7,horizon:4200,mirror:200,props:2.4,wear:{layers:40,sharp:130,far:480},floor:{mb:150,sharp:90,far:320}});`],
  [/\/src\/view\/cab\/vehicles\.ts/, [[/ultra: 1\.4/, 'ultra: 4']]],
  [/\/src\/view\/traffic\/index\.ts/, [[/\? 156 : 236/, '? 156 : 330']]],
  [/\/src\/view\/city\/landmarks\.ts/, [[/CLOSE = \d+/, 'CLOSE = 1500'], [/SEND = \d+/, 'SEND = 1700']]],
  [/\/src\/view\/people\/index\.ts/, [[/low \? 4 : 12/, 'low ? 4 : 26'], [/low \? 5 : 8/, 'low ? 5 : 20']]],
];
async function enrich(page) { for (const [where, swaps, more] of RICHER) await page.route((u) => where.test(u.pathname), async (route) => { const r = await route.fetch(); let body = await r.text(); for (const [a, b] of swaps ?? []) { if (!a.test(body)) say(`NOT AS FINE AS IT COULD BE: ${where} has no ${a} any more`); body = body.replace(a, b); } await route.fulfill({ response: r, body: body + (more ?? '') }); }); }

/** Takes what the page sends, in order, and hands it on. */
async function letterbox(take) {
  const waiting = new Map(); let next = null, chain = Promise.resolve();
  const server = createServer((q, a) => { const i = Number(new URL(q.url, 'http://x').searchParams.get('i')), parts = []; q.on('data', (d) => parts.push(d)); q.on('end', () => { waiting.set(i, { b: Buffer.concat(parts), a }); next ??= i; chain = chain.then(async () => { while (waiting.has(next)) { const { b, a: answer } = waiting.get(next); waiting.delete(next); await take(b, next++); answer.writeHead(200, { 'access-control-allow-origin': '*' }).end('ok'); } }).catch((e) => { a.writeHead(500, { 'access-control-allow-origin': '*' }).end(String(e)); }); }); });
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); return { url: `http://127.0.0.1:${server.address().port}`, start: (i) => { next = i; }, stop: () => { server.closeAllConnections(); server.close(); } };
}
function ffmpeg(args, input = false) { const p = spawn(FF, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] }), end = once(p, 'close').then(([c]) => { if (c) throw new Error(`ffmpeg says ${c}: ${args.slice(-1)}`); }); end.catch(() => undefined); return { put: async (b) => { if (p.exitCode !== null) throw new Error('ffmpeg has gone'); if (!p.stdin.write(b)) await Promise.race([once(p.stdin, 'drain'), end]); }, end: () => { if (input) p.stdin.end(); return end; } }; }
const TAGS = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'], YUV = 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv';
const encoder = (to, input, turn) => ffmpeg([...input, '-an', ...(turn ? ['-vf', YUV] : []), '-c:v', 'libx264', '-profile:v', 'high', '-preset', o.preset ?? 'medium', '-crf', o.crf ?? '16', '-g', String(fps * 2), '-bf', '2', ...TAGS, '-video_track_timescale', '60000', to], true);

/** A shader has failed: whatever is drawn is worth nothing. */ let broken = false;
/** The page with the game in it, standing where the shot begins. */
async function stage(use, { quality = 'ultra', more = {}, begin = 'begin' } = {}) {
  const hud = !!shot.hud && begin === 'begin', unit = hud ? Number(o['hud-scale'] ?? Math.max(1, Math.min(width, height) / 1080)) : Math.max(1, Math.min(width, height) / 540);
  const at = Array.isArray(shot.at) ? shot.at.join(',') : shot.at, query = new URLSearchParams({ clean: '1', clock: 'manual', q: quality, at, time: shot.time, month: String(shot.month), weather: shot.weather, seed: String(shot.seed), crowd: String(shot.crowd ?? 1), bot: 'calm', hails: '0', hud: hud ? '1' : '0', ...more });
  await withChrome({ width: Math.round(width / unit), height: Math.round(height / unit), scale: hud ? unit : 1, args: ['--force-color-profile=srgb'], profile: o.profile, log: (t) => { if (/Shader Error|useProgram/.test(t)) broken = true; if (!/404|favicon|useProgram/.test(t)) say(t.slice(0, 300)); } }, async (page, { browser }) => {
    page.setDefaultTimeout(600000); if (quality === 'ultra') await enrich(page); await page.goto(`${o.base}?${query}`); await ready(page, 150); say('the game is there');
    const run = (name, ...a) => page.evaluate(([n, x]) => window.__press[n](...x), [name, a]);
    const open = async (post) => { await page.evaluate(async ([s, d]) => { const { Press } = await import('/dev/press/page.ts'); window.__press = new Press(s, d); }, [{ ...shot, hud }, { width, height, over, samples, fps, post, hud }]); await run(begin); say('at the beginning of the shot'); };
    try { await use({ page, browser, run, open, hud }); if (broken) throw new Error('A shader does not work, so the pictures are wrong: see above'); } finally { for (const n of await page.evaluate(() => window.__press?.notes ?? []).catch(() => [])) say(`NOTE: ${n}`); }
  });
}

/** One piece of a film, from the frame where the last one stopped until the time is up. */
async function piece() {
  const at = join(o.work, 'state.json'), state = JSON.parse(readFileSync(at, 'utf8')), from = state.done, to = join(o.work, `piece-${String(from).padStart(6, '0')}.mp4`); let film = null, first = 0, now = from;
  const box = await letterbox(async (b) => { await film.put(b); now++; }); try {
    await stage(async ({ page, run, open, hud }) => {
      await open(box.url); await run('reach', from, state.eye); say(`from frame ${from}: ${JSON.stringify(await run('stats'))}`); first = Date.now(); const until = born + hold - 5000;
      film = encoder(to, hud ? ['-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', 'pipe:0'] : ['-f', 'rawvideo', '-pix_fmt', 'yuv420p', ...TAGS, '-s', `${width}x${height}`, '-r', String(fps), '-i', 'pipe:0' /* not `-`: that asks how much there is just now and stops there */], hud); box.start(from);
      if (hud) while (now < frames && Date.now() < until) { await run('show'); await film.put(await page.screenshot({ type: 'png' })); now++; } else await run('film', frames, until);
      state.eye = await run('eyes'); state.track = { ...state.track, ...Object.fromEntries((await page.evaluate(() => window.__press.track)).flatMap((t, i) => (t && i >= from ? [[i, t]] : []))) };
    });
  } finally { box.stop(); }
  const took = Date.now() - first; await film.end(); if (now === from) throw new Error('Not one frame in the time there was: give it more with --hold'); state.pieces.push(basename(to)); state.done = now; state.speed = (now - from) / (took / 1000); writeFileSync(at, JSON.stringify(state)); say(`${now} of ${frames} frames, ${state.speed.toFixed(2)} a second`);
}
async function sound() {
  const at = join(o.work, 'state.json'), state = JSON.parse(readFileSync(at, 'utf8')), raw = join(o.work, 'sound.f32'); const box = await letterbox(async (b) => writeFileSync(raw, b)); try {
    await stage(async ({ page, run, open }) => { await open(box.url); box.start(0); const { peak } = await run('listen'); say(`sound: loudest ${(20 * Math.log10(peak || 1e-9)).toFixed(1)} dB`); state.heard = Object.fromEntries((await page.evaluate(() => window.__press.track)).map((t, i) => [i, t])); }, { quality: 'low', more: { reach: '60' }, begin: 'ready' });
  } finally { box.stop(); } writeFileSync(at, JSON.stringify({ ...state, sound: basename(raw) }));
}
async function pictures() {
  let to = ''; const save = async (b) => { for (const [ext, args] of [['png', ['-pix_fmt', 'rgb24']], ['jpg', ['-q:v', '2', '-pix_fmt', 'yuvj444p']]]) { const f = ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-i', 'pipe:0', '-frames:v', '1', ...args, `${to}.${ext}`], true); await f.put(b); await f.end(); } }, box = await letterbox(save); try {
    await stage(async ({ page, run, open, hud }) => {
      await open(box.url); let i = 0; for (const t of [...stills].sort((a, b) => a - b)) { const f = Math.round(t * fps); await page.evaluate((n) => { const p = window.__press; while (p.frame < n) p.skip(); }, f); to = join(out, `${name}-${t}s`); box.start(i); const from = Date.now(); await run('still', i++, hud); if (hud) await page.screenshot({ path: `${to}.png`, type: 'png' }); say(`${to}.png in ${seconds(Date.now() - from)} s: ${JSON.stringify(await run('stats'))}`); }
    });
  } finally { box.stop(); }
}

// ---- Who does what
let stopped = false;
/** The same script again, for one thing that needs a browser, when it is our turn. */
async function helper(what, work, base) {
  const held = (() => { try { return Number(readFileSync('/tmp/bl-browser.turn/pid', 'utf8')) === process.ppid; } catch { return false; } })(), turn = (o.turn ?? (existsSync(TURNS) && !held ? `bash ${TURNS}` : '')).split(' ').filter(Boolean), cmd = [...turn, process.execPath, SELF, file, ...process.argv.slice(3), '--do', what, '--work', work, '--base', base, '--profile', join(work, 'chrome')];
  // A group of its own: whoever stops us stops the one that waits for its turn, the one that films and its browser, and nothing else.
  const p = spawn(cmd[0], cmd.slice(1), { stdio: 'inherit', detached: true }), stop = () => { stopped = true; try { process.kill(-p.pid, 'SIGTERM'); } catch { /* It has gone already. */ } }; process.once('SIGINT', stop); process.once('SIGTERM', stop); const [code] = await once(p, 'close'); process.off('SIGINT', stop); process.off('SIGTERM', stop); if (stopped) throw new Error('Stopped. The same command goes on from here'); return code === 0;
}
async function direct() {
  const work = join(out, `.${name}`), key = createHash('sha1').update(JSON.stringify([shot, width, height, fps, over, samples, o.crf, o.preset])).digest('hex'), at = join(work, 'state.json'), read = () => JSON.parse(readFileSync(at, 'utf8')); mkdirSync(work, { recursive: true });
  if (!existsSync(at) || read().key !== key) { rmSync(work, { recursive: true, force: true }); mkdirSync(work, { recursive: true }); writeFileSync(at, JSON.stringify({ key, done: 0, pieces: [] })); } else if (read().done) say(`going on from frame ${read().done}`);
  const server = o.base ? null : await devServer({ still: true }), base = o.base ?? server.url; try {
    if (stills) { if (!(await helper('pictures', work, base))) throw new Error('No stills'); rmSync(work, { recursive: true, force: true }); return; }
    for (let bad = 0; read().done < frames; ) if (await helper('piece', work, base)) bad = 0; else if (++bad > 2) throw new Error('Three times in a row nothing came of it. The pieces so far are kept: the same command goes on from there');
    if (o.sound !== '0' && !read().sound && !(await helper('sound', work, base))) say('NO SOUND: the film stays silent');
  } finally { await server?.stop(); }
  const s = read(), list = join(work, 'list.txt'), to = join(out, `${name}.mp4`), music = o.music && resolve(`public/audio/radio/${o.music}.webm`); writeFileSync(list, s.pieces.map((p) => `file '${p}'\n`).join(''));
  if (s.heard) { const off = Object.entries(s.track).reduce((m, [i, t]) => Math.max(m, s.heard[i] ? Math.hypot(t[0] - s.heard[i][0], t[1] - s.heard[i][1]) : 0), 0); say(`${off < 0.02 ? 'picture and sound are of the same drive' : 'PICTURE AND SOUND ARE NOT OF THE SAME DRIVE'}: the cab is never more than ${off.toFixed(3)} m apart`); }
  if (music && !existsSync(music)) throw new Error(`No record called ${o.music}: look into public/audio/radio`);
  const own = s.sound && o.sound !== '0', wav = ['-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', join(work, s.sound ?? '')], end = `afade=t=in:d=0.15,afade=t=out:st=${Math.max(0, shot.seconds - 0.6)}:d=0.6,alimiter=limit=0.89:level=0`, loud = `loudnorm=I=${o.loud ?? -16}:TP=-1.5:LRA=11,aresample=48000`;
  const mix = own && music ? `[1:a]volume=${o.under ?? 0.35}[g];[2:a]atrim=${Number(o['music-from'] ?? 0)}:${Number(o['music-from'] ?? 0) + shot.seconds},asetpts=PTS-STARTPTS[m];[g][m]amix=inputs=2:normalize=0,${loud},${end}[a]` : own ? `[1:a]${loud},${end}[a]` : music ? `[1:a]atrim=${Number(o['music-from'] ?? 0)}:${Number(o['music-from'] ?? 0) + shot.seconds},asetpts=PTS-STARTPTS,${loud},${end}[a]` : null;
  await ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, ...(own ? wav : []), ...(music ? ['-i', music] : []), ...(mix ? ['-filter_complex', mix, '-map', '0:v', '-map', '[a]', '-c:a', 'aac', '-b:a', '320k'] : []), '-c:v', 'copy', '-movflags', '+faststart', '-t', String(shot.seconds), to]).end(); if (!o.keep) rmSync(work, { recursive: true, force: true }); say(`${to}: ${frames} frames, the last piece at ${s.speed?.toFixed(2)} a second`);
}
mkdirSync(out, { recursive: true }); try { await ({ piece, sound, pictures }[o.do] ?? direct)(); } catch (e) { say(`FAILED ${String(e?.stack ?? e).slice(0, 900)}`); process.exitCode = 1; }
process.exit();
