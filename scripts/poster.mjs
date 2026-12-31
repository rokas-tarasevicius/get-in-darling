// The picture that stands beside a link to the game: Westminster Bridge on a June morning, the cab from the front, no words in it, for every program that shows it writes the name beside it. 1200 x 630.
//   npm run poster [-- --out /tmp/x.jpg]  [--at 2.45  the second of the film]  [--size 2400x1260]
// The shot is dev/press/shots/share.json. Take it again whenever the cab, the bridge or the light has changed, and look at it before it lands: Big Ben's spire, the TAXI sign and the number plate have to be whole.
// Programs remember the picture of an address for weeks. So a new picture gets a new name: change NAME here and in index.html. share.jpg stays the same picture, for links that were sent before.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { options } from './chrome.mjs';

const NAME = 'share-westminster-bridge.jpg', o = options(), root = fileURLToPath(new URL('..', import.meta.url)), to = o.out ? [o.out] : [NAME, 'share.jpg'].map((f) => join(root, 'public', f)), dir = mkdtempSync(join(tmpdir(), 'bl-poster-'));
try {
  execFileSync(process.execPath, ['dev/press.mjs', 'dev/press/shots/share.json', '--still', o.at ?? '2.45', '--size', o.size ?? '1200x630', '--over', '2', '--out', dir], { cwd: root, stdio: 'inherit' });
  // Colours at half the sharpness, as every JPEG on the web has them: some programs show no others.
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(dir, readdirSync(dir).find((f) => f.endsWith('.png'))), '-qmin', '1', '-q:v', '1', '-pix_fmt', 'yuvj420p', to[0]]); for (const f of to.slice(1)) copyFileSync(to[0], f);
  for (const f of to) console.log(f, `${Math.round(statSync(f).size / 1000)} kB`);
} finally { rmSync(dir, { recursive: true, force: true }); }
