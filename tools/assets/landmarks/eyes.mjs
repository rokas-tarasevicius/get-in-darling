// The game alone from many eyes on one sheet, for looking at a whole neighbourhood at once.
//   node tools/assets/landmarks/eyes.mjs OUT.jpg COLUMNS X,Z,H>X,Z,H[,FOV] ... [--night HH:MM]     from here to there: game metres, and metres above the road
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { withChrome } from '../../../scripts/chrome.mjs';
import { REPO, python } from './make.mjs';

const a = process.argv.slice(2), n = a.indexOf('--night'), night = n < 0 ? null : a.splice(n, 2)[1], [out, cols, ...S] = a, d = 180 / Math.PI, dir = mkdtempSync(join(tmpdir(), 'eyes-'));
const server = await createServer({ root: REPO, server: { host: '127.0.0.1', port: 20000 + (process.pid % 20000), hmr: false, watch: null }, logLevel: 'error' }); await server.listen(); const F = [];
try { await withChrome({ width: 960, height: 540 }, async (page) => {
  await page.goto(server.resolvedUrls.local[0] + 'tools/streets/twin/'); await page.waitForFunction(() => window.__twin, null, { timeout: 120000 });
  for (const [i, s] of S.entries()) { const [p, q] = s.split('>').map((v) => v.split(',').map(Number)), dx = q[0] - p[0], dz = q[1] - p[1];
    const eye = { x: p[0], z: p[1], height: p[2], yaw: Math.atan2(dx, -dz) * d, pitch: Math.atan2(q[2] - p[2], Math.hypot(dx, dz)) * d, fov: q[3] ?? 75, ...(night ? { month: 12, day: 28, minutes: +night.split(':')[0] * 60 + +night.split(':')[1] } : { month: 6, day: 15 }) };
    const t = await page.evaluate((e) => window.__twin.eye(e), eye); F.push(join(dir, `${i}.jpg`)); writeFileSync(F[i], Buffer.from(t.split(',')[1], 'base64')); } }); } finally { await server.close(); }
execFileSync(process.env.PYTHON || python(), ['-c', `
import sys
from PIL import Image
c=int(sys.argv[2]); I=[Image.open(f) for f in sys.argv[3:]]; w,h=I[0].size; P=Image.new('RGB',(w*c,h*(-(-len(I)//c))))
for i,m in enumerate(I): P.paste(m,(i%c*w,i//c*h))
P.save(sys.argv[1],quality=90); print(sys.argv[1],P.size)`, out, cols, ...F], { stdio: 'inherit' });
