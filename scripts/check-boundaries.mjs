// Sim-side code must run in Node: no three.js, DOM, audio, Math.random or Date.now.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const roots = ['src/sim', 'src/map', 'src/story', 'src/game', 'src/contracts'];
const banned = [
  [/from ['"](three|preact|@preact)/, 'imports a view library'],
  [/from ['"](@\/|\.\.\/)+(view|ui|audio)\//, 'imports view, ui or audio code'],
  [/\b(document|window|navigator|localStorage|AudioContext|requestAnimationFrame)\s*[.(]/, 'touches the browser'],
  [/\bMath\.random\s*\(|\bDate\.now\s*\(|\bperformance\.now\s*\(/, 'uses unseeded randomness or wall-clock time'],
];
const walk = (d) => { try { return readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : [])); } catch { return []; } };
let bad = 0;
for (const f of roots.flatMap(walk)) {
  if (/\.test\.ts$|\.browser\.ts$/.test(f)) continue;
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
    for (const [re, why] of banned) if (re.test(line)) { console.error(`${f}:${i + 1} ${why}: ${line.trim().slice(0, 100)}`); bad++; }
  });
}
const sounds = (d) => { try { return readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sounds(join(d, e.name)) : /\.(m4a|aac|mp4|mp3|ogg|oga|opus|wav)$/i.test(e.name) ? [join(d, e.name)] : [])); } catch { return []; } };
const wrong = sounds('public/audio');
if (wrong.length) { console.error(`${wrong.length} sound files are not Opus in WebM, e.g. ${wrong[0]}. Safari 27.0 and 27.1 refuse some valid AAC files. Convert with: ffmpeg -i in -c:a libopus out.webm (see Sound files in docs/ARCHITECTURE.md)`); bad++; }
if (bad) process.exit(1);
console.log('boundaries ok');
