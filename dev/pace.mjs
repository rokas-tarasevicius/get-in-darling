const HELP = `How long do fares take? Drives real trips of about 2 km with the game's own pilot, side by side, and says what the time went on.

  node dev/pace.mjs                              8 trips by day and 8 by night, patient and brisk
  node dev/pace.mjs --trips 16 --who calm,brisk,other --when night --jobs 4 --json /tmp/pace.json

  --trips 8     of each kind      --when day,night     --who calm,brisk    or other
  --seed 1      another set of trips                   --jobs 4            never more     --worst 8     longest waits to list
  --density 0   an empty city                          --green             no light is ever red`;

import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), a = {}, argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? '1' : argv[++i];
if (a.help) { console.log(HELP); process.exit(0); }
const list = (v, d) => (v ? v.split(',') : d);
async function withCode(fn) {
  const server = await createServer({ root, configFile: join(root, 'vite.config.ts'), logLevel: 'error', clearScreen: false, appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
  try { return await fn((path) => server.ssrLoadModule(path)); } finally { await server.close(); }
}

if (process.send) {
  process.on('disconnect', () => process.exit(0));
  await withCode(async (load) => {
    const map = await (await load('/src/map/index.ts')).loadSimMap((await load('/src/map/node.ts')).fileSource()), pace = await load('/tests/traffic/pace.ts');
    await new Promise((done) => { process.on('message', (m) => { if (!m) return done(); try { process.send({ result: pace.drive(map, m.trip, m.who, { density: Number(a.density ?? 1), green: !!a.green }) }); } catch (e) { process.send({ error: String(e?.stack ?? e), trip: m }); } }); process.send({ ready: pace.trips ? list(a.when, ['day', 'night']).map((w) => [w, pace.trips(map, Number(a.trips ?? 8), w, Number(a.seed ?? 1))]) : [] }); });
  });
  process.exit(0);
}

const jobs = Math.min(4, Number(a.jobs ?? 4)), whos = list(a.who, ['calm', 'brisk']), results = [], began = Date.now(); let queue = null, total = 0;
await new Promise((done) => {
  let busy = jobs; for (let k = 0; k < jobs; k++) {
    const p = fork(fileURLToPath(import.meta.url), argv, { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] }), next = () => { const m = queue.shift(); p.send(m ?? null); };
    p.on('message', (m) => { if (m.ready) { queue ??= m.ready.flatMap(([when, ts]) => ts.flatMap((trip) => whos.map((who) => ({ when, trip, who })))); total ||= queue.length; } else if (m.error) console.log(`  failed: ${m.error.split('\n').slice(0, 3).join(' ')}`); else { const r = m.result, s = Math.round((r.seconds / Math.max(1, r.metres)) * 2000); results.push(r); console.log(`  ${String(results.length).padStart(2)} of ${total}  ${r.who.padEnd(6)} ${String(Math.floor(r.trip.minutes / 60)).padStart(2, '0')}h  ${r.trip.from} to ${r.trip.to}, ${(r.metres / 1000).toFixed(1)} km: ${r.arrived ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} for 2 km` : 'NEVER GOT THERE'}, stood ${Math.round(r.holds.reduce((n, h) => n + h.seconds, 0))} s`); } next(); });
    p.on('exit', () => { if (!--busy) done(); });
  }
});
await withCode(async (load) => {
  const { summary, worst } = await load('/tests/traffic/pace.ts'), day = (r) => r.trip.minutes > 300 && r.trip.minutes < 1140;
  for (const when of list(a.when, ['day', 'night'])) for (const who of whos) { const r = results.filter((t) => t.who === who && day(t) === (when === 'day')); if (r.length) console.log(summary(`${who} by ${when}`, r)); }
  console.log(`longest waits:\n${worst(results.filter((r) => r.who !== 'other'), Number(a.worst ?? 8)).join('\n')}`);
});
console.log(`${results.length} trips in ${((Date.now() - began) / 1000).toFixed(0)} s`); if (a.json) writeFileSync(a.json, JSON.stringify(results));
