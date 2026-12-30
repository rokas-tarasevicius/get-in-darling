// Build, check and preview a landmark:  node tools/assets/landmarks/make.mjs <id> [--build] [--check] [--preview] [--draft] [preview options]
// Look a place up first:                node tools/assets/landmarks/make.mjs find "Marble Arch"    and    ... sheet <e> <n> <radius>    and    ... photos "Marble Arch London"
// With none of the three flags it does all of them. --draft leaves the soot out, which is most of the build time: use it while shaping. Blender and Chrome each wait their turn: this Mac is shared.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = dirname(fileURLToPath(import.meta.url)), REPO = join(HERE, '../../..'), CACHE = '/tmp/get-in-darling-landmarks';
/** Where finished files go. The kit's own gallery is not a landmark and stays out of the repo. */
export const outDir = (id = '') => process.env.BL_OUT ?? (id.startsWith('kit-') ? join(CACHE, 'out') : join(REPO, 'public/models/landmarks'));
export const python = () => join(execFileSync('git', ['-C', HERE, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim(), '../.venv/bin/python');

/** One user of a shared tool at a time, across every checkout on this machine. */
export async function turn(tool, work) {
  const lock = `/tmp/get-in-darling-${tool}.lock`, start = Date.now();
  for (let told = false; ; ) {
    try { mkdirSync(lock); writeFileSync(join(lock, 'pid'), String(process.pid)); break; } catch { /* taken */ }
    let pid = 0; try { pid = Number(readFileSync(join(lock, 'pid'), 'utf8')); } catch { /* just made */ }
    let alive = pid === 0 && Date.now() - start < 5000; if (pid) try { process.kill(pid, 0); alive = true; } catch { alive = false; }
    if (!alive) { rmSync(lock, { recursive: true, force: true }); continue; }
    if (!told) { console.log(`waiting for ${tool} (in use by process ${pid})`); told = true; }
    if (Date.now() - start > 15 * 60e3) throw new Error(`${tool} has been busy for 15 minutes`);
    await new Promise((r) => setTimeout(r, 400));
  }
  const free = () => rmSync(lock, { recursive: true, force: true }), quit = () => { free(); process.exit(130); };
  process.once('SIGINT', quit); process.once('SIGTERM', quit);
  try { return await work(); } finally { free(); process.off('SIGINT', quit); process.off('SIGTERM', quit); }
}

const run = (cmd, args, quiet, env) => new Promise((done) => {
  const p = spawn(cmd, args, { cwd: REPO, env: { ...process.env, ...env }, stdio: quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit' });
  if (quiet) for (const s of [p.stdout, p.stderr]) { let rest = ''; s.on('data', (d) => { const lines = (rest + d).split('\n'); rest = lines.pop(); for (const l of lines) if (!quiet.test(l)) console.log(l); }); }
  p.on('close', done);
});

export async function build(id, draft) {
  const script = join(HERE, `${id}.py`), blender = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender';
  if (!existsSync(script)) { console.error(`${script} does not exist`); return 1; }
  const boot = `import sys, runpy; sys.dont_write_bytecode = True; sys.path.insert(0, ${JSON.stringify(HERE)}); runpy.run_path(${JSON.stringify(script)}, run_name='__main__')`;
  return turn('blender', async () => {
    const t = Date.now(), code = await run(blender, ['-b', '--factory-startup', '-noaudio', '-t', '4', '--python-exit-code', '1', '--python-expr', boot], /^\s*$|^Blender \d|^Blender quit|^Color management|^Read prefs|^Fra:|^Info: Baking/, draft ? { BL_DRAFT: '1' } : {});
    console.log(code ? `build failed after ${((Date.now() - t) / 1000).toFixed(1)} s` : `built in ${((Date.now() - t) / 1000).toFixed(1)} s`); return code;
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [id, ...rest] = process.argv.slice(2), steps = ['build', 'check', 'preview'], asked = steps.filter((s) => rest.includes(`--${s}`)), todo = asked.length ? asked : steps, options = rest.filter((a) => ![...steps, 'draft'].includes(a.slice(2)));
  if (['find', 'sheet', 'photos', 'lidar'].includes(id)) process.exit(await run(python(), [join(HERE, 'reference.py'), id, ...rest]));
  if (!id || id.startsWith('-')) { console.log('node tools/assets/landmarks/make.mjs <id> [--build] [--check] [--preview] [--draft] [preview options, see preview.mjs]'); process.exit(1); }
  let bad = 0;
  if (todo.includes('build') && (await build(id, rest.includes('--draft')))) process.exit(1);
  if (todo.includes('check')) bad = (await run('node', [join(HERE, 'check.mjs'), id])) || bad;
  if (todo.includes('preview')) bad = (await run('node', [join(HERE, 'preview.mjs'), id, ...options])) || bad;
  process.exit(bad);
}
