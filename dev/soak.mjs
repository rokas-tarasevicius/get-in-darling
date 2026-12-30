const HELP = `Runs the streets headless and measures from the outside what goes wrong. The measuring is in tests/traffic/soak.ts.

  node dev/soak.mjs                      two minutes round the station, the cab driving about
  node dev/soak.mjs --at theatre --time 19:30 --minutes 5 --cab menace --seed 7 --json /tmp/soak.json
  node dev/soak.mjs --matrix             places by hours by densities by cab modes, a line each, then totals
  node dev/soak.mjs --determinism        the same run twice: are they the same to the last bit?

  --map grid        grid, real, or file.ts#export (default: real if it loads, else grid)
  --at station      place id, or x,z      --heading 90      degrees, for x,z
  --time 08:30      --month 1             --day 8           --weather cloudy
  --density 1       traffic               --people 1        --no-people          empty pavements
  --cab route       parked at the kerb, middle of a busy lane, route from place to place, menace
  --minutes 2       --seed 1              --settle 1        seconds at the start when things may pop up
  --top 10          offenders to list     --json file       everything           --strict           exit 1 if anything is wrong

  With --matrix:    --places a,b  --hours 8:30,17:30  --densities 1,1.5  --cabs parked,middle,route,menace  --seeds 1,2  --jobs 4 (never more)`;

import { fork } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), a = {}, argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? '1' : argv[++i];
if (a.help || argv.includes('-h')) { console.log(HELP); process.exit(0); }
const list = (v, d) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : d), minutesOf = (t) => { const [h, m = '0'] = String(t).split(':'); return Number(h) * 60 + Number(m); };

/** Loads our TypeScript through Vite, without a port, a watcher or anything else that could outlive us. */
async function withCode(fn) {
  const server = await createServer({ root, configFile: join(root, 'vite.config.ts'), logLevel: 'error', clearScreen: false, appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
  try { return await fn((path) => server.ssrLoadModule(path)); } finally { await server.close(); }
}

/** The map by name, the same names as the viewer: `grid` is the invented test map, `real` the baked one in public/map. */
async function openMap(load, name) {
  if (name?.includes('#')) { const [file, key] = name.split('#'), m = (await load(`/${file.replace(/^\/+/, '')}`))[key]; if (!m) throw new Error(`${file} does not export ${key}`); return { map: typeof m === 'function' ? await m() : m, name, note: '' }; }
  const grid = async (note) => ({ map: (await load('/tests/fixtures/gridMap.ts')).gridMap(), name: 'grid', note }); if (name === 'grid') return grid('');
  try { return { map: await (await load('/src/map/simMap.ts')).loadSimMap((await load('/src/map/node.ts')).fileSource()), name: 'real', note: '' }; }
  catch (e) { if (name) throw e; return grid(`The real map does not load, so this is the test map: ${String(e?.message ?? e).split('\n')[0]}`); }
}

/** One run's worth of options for `runSoak`. */
const optionsOf = (q, map, mapName) => {
  const p = (q.at ?? '').split(',').map(Number), point = p.length >= 2 && p.every(Number.isFinite), [traffic, people = 1] = list(q.density, ['1']).map(Number), turn = q.heading ?? p[2];
  return {
    map, mapName, seed: Number(q.seed ?? 1), minutes: Number(q.minutes ?? 2), at: point ? { x: p[0], z: p[1], ...(turn === undefined ? {} : { heading: (Number(turn) * Math.PI) / 180 }) } : q.at || undefined, cab: q.cab ?? 'route', settle: Number(q.settle ?? 1),
    clock: { month: Number(q.month ?? 1), day: Number(q.day ?? 8), minutes: minutesOf(q.time ?? '08:30') }, weather: q.weather ?? 'cloudy', density: { traffic, people: Number(q.people ?? people) }, ...(q['no-people'] ? { people: false } : {}),
  };
};
/** The viewer drives the cab its own way unless it uses our driver, and then its picture is of another drive. */
const viewerNote = (cab) => (cab === 'route' || cab === 'menace') && !readFileSync(join(root, 'dev/traffic.ts'), 'utf8').includes('cabDriver') ? [`the viewer does not know --cab ${cab} yet, so these commands show the same streets with the cab parked; for exact replays soak with --cab parked or middle`] : [];
const save = (file, data) => { writeFileSync(file, JSON.stringify(data, (_, v) => (typeof v === 'number' ? (Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : null) : v))); console.log(`\n  everything is in ${file}`); };

/** Runs cells one after another for the parent, and goes when it goes. */
async function worker() {
  process.on('disconnect', () => process.exit(0));
  await withCode(async (load) => {
    const soak = await load('/tests/traffic/soak.ts'), opened = await openMap(load, a.map);
    await new Promise((done) => {
      process.on('message', async (cell) => {
        if (!cell) return done();
        try { const r = await soak.runSoak(optionsOf({ ...a, ...cell }, opened.map, opened.name)); process.send({ cell, line: soak.lineOf(r), report: { ...r, faults: a.json ? r.faults : soak.worst(r.faults, 12) }, say: soak.worst(r.faults, 12).map(soak.describe) }); }
        catch (e) { process.send({ cell, error: String(e?.stack ?? e).slice(0, 600) }); }
      });
      process.send({ ready: true });
    });
  });
  process.disconnect();
}

async function matrix() {
  const { head, ids, wrongs } = await withCode(async (load) => {
    const { LINE_HEAD, LABEL, CAB_DID_IT } = await load('/tests/traffic/soak.ts'), { map, name, note } = await openMap(load, a.map); if (note) console.log(note); a.map = name;
    // Places as far from each other as possible, beginning at a station.
    const all = map.places.map((p) => p), pick = [all.find((p) => p.kind === 'station') ?? all[0]], far = (p) => Math.min(...pick.map((q) => Math.hypot(p.x - q.x, p.z - q.z))); while (pick.length < Math.min(3, all.length)) pick.push(all.reduce((b, p) => (far(p) > far(b) ? p : b)));
    return { head: LINE_HEAD, ids: pick.map((p) => p.id), wrongs: Object.fromEntries(Object.entries(LABEL).filter(([k]) => !CAB_DID_IT.includes(k))) };
  });
  const cells = []; for (const seed of list(a.seeds, [a.seed ?? '1'])) for (const at of list(a.places, ids)) for (const time of list(a.hours, ['08:30', '23:00'])) for (const density of list(a.densities, ['1'])) for (const cab of list(a.cabs, ['parked', 'middle', 'route', 'menace'])) cells.push({ seed, at, time: time.includes(':') ? time : `${time}:00`, density, cab });
  const jobs = Math.max(1, Math.min(4, cells.length, Number(a.jobs ?? 4))), args = ['--worker', ...Object.entries({ minutes: '1', ...a }).filter(([k]) => !['matrix', 'places', 'hours', 'densities', 'cabs', 'seeds', 'jobs', 'worker'].includes(k)).flatMap(([k, v]) => [`--${k}`, v])];
  console.log(`${cells.length} runs of ${a.minutes ?? 1} min on the ${a.map} map, ${jobs} at a time\n${head}`); const began = Date.now(), done = [], next = [...cells], kids = [];
  await Promise.all(Array.from({ length: jobs }, () => new Promise((ok) => {
    const kid = fork(fileURLToPath(import.meta.url), args, { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] }); kids.push(kid); let at = null; const give = () => { at = next.shift() ?? null; if (kid.connected) kid.send(at); };
    kid.on('message', (m) => { if (m.error) console.log(`${m.cell.at} ${m.cell.time} ${m.cell.density} ${m.cell.cab}: ${m.error}`); else if (m.line) { done.push(m); console.log(m.line); } at = null; give(); });
    kid.on('exit', (code) => { if (at) console.log(`${at.at} ${at.time} ${at.density} ${at.cab}: the worker died (${code})`); ok(); });
  }))).finally(() => kids.forEach((k) => k.kill()));
  const sum = (f) => done.reduce((s, d) => s + f(d.report), 0), count = Object.keys(wrongs).map((k) => [k, sum((r) => r.count[k])]).filter(([, n]) => n).sort((p, q) => q[1] - p[1]), minutes = sum((r) => r.run.minutes);
  console.log(`\n  TOTALS    ${done.length} of ${cells.length} runs, ${minutes.toFixed(0)} min of streets in ${((Date.now() - began) / 1000).toFixed(0)} s. Runs with nothing wrong: ${done.filter((d) => !Object.keys(wrongs).some((k) => d.report.count[k])).length}.`);
  console.log(`  wrong     ${count.map(([k, n]) => `${wrongs[k]} ${n}`).join(', ') || 'nothing'}`);
  console.log(`  a tick    ${(sum((r) => r.cost.step.mean) / Math.max(1, done.length)).toFixed(2)} ms on average, worst p99 ${Math.max(0, ...done.map((d) => d.report.cost.step.p99)).toFixed(1)}, worst of all ${Math.max(0, ...done.map((d) => d.report.cost.step.worst)).toFixed(0)}`);
  const bad = done.flatMap((d) => d.report.faults.slice(0, 12).map((f, i) => ({ f, say: d.say[i] }))).filter((q) => q.say && wrongs[q.f.what]).sort((p, q) => q.f.score - p.f.score), seen = {}, told = new Set(), top = bad.filter((q) => { const same = `${q.f.what} ${q.f.ids} ${q.f.place}`; if (told.has(same)) return false; told.add(same); return (seen[q.f.what] = (seen[q.f.what] ?? 0) + 1) <= 2; }).slice(0, Number(a.top ?? 8));
  if (top.length) console.log(`\n  WORST${top.map((q) => `\n${String(Math.round(q.f.score)).padStart(5)}  ${q.say.slice(0, 190)}\n       ${q.f.replay}`).join('')}`);
  if (top.length) for (const n of viewerNote(cells.find((c) => c.cab === 'route' || c.cab === 'menace')?.cab)) console.log(`\n  note      ${n}`);
  if (a.json) save(a.json, done.map(({ cell, report }) => ({ cell, ...report }))); return done.length < cells.length || (a.strict && count.length) ? 1 : 0;
}

const single = () => withCode(async (load) => {
  const soak = await load('/tests/traffic/soak.ts'), { map, name, note } = await openMap(load, a.map), o = optionsOf(a, map, name); if (note) console.log(note);
  if (a.determinism) {
    const one = await soak.runSoak({ ...o, snapshots: true }), two = await soak.runSoak({ ...o, snapshots: true }), diff = soak.compareRuns(one.snapshots, two.snapshots), n = one.snapshots.length;
    if (!diff) console.log(`the same to the last bit: ${n} seconds, ${one.snapshots.at(-1)?.vehicles ?? 0} vehicles and ${(one.snapshots.at(-1)?.data.length ?? 5) / 5 - 1 - (one.snapshots.at(-1)?.vehicles ?? 0)} people at the end, hash ${one.snapshots.at(-1)?.hash}`);
    else console.log(`NOT THE SAME. The runs part in the second before ${(diff.tick / 60).toFixed(0)} s: ${diff.what}`);
    return diff ? 1 : 0;
  }
  const r = await soak.runSoak(o); r.notes.push(...viewerNote(o.cab)); console.log(soak.formatReport(r, Number(a.top ?? 10))); if (a.json) save(a.json, r); return a.strict && r.faults.some((f) => !soak.CAB_DID_IT.includes(f.what)) ? 1 : 0;
});

try { if (a.worker) await worker(); else process.exitCode = a.matrix ? await matrix() : await single(); }
catch (e) { console.log('failed:', String(e?.stack ?? e).slice(0, 1200)); process.exitCode = 1; }
