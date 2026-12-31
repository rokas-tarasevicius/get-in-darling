// Crashes in pictures: the real game with the cases of `cases.ts`, every tenth of a second from just before the bang, from beside the cab and from the player's own camera.
//   node dev/crash/strips.mjs --only rear-car,cycle --mph 30 [--out /tmp/bl-crash] [--q medium] [--game "time=22:00&weather=rain"] [--every 0.1] [--frames 24]
import { mkdirSync, writeFileSync } from 'node:fs';
import { devServer, options, ready, withChrome } from '../../scripts/chrome.mjs';

const { only = 'rear-car', mph = '30', out = '/tmp/bl-crash', q = 'medium', game = 'time=13:00&month=6&weather=clear', every = '0.1', frames = '24', cols = '6', views = 'beside,chase', base } = options(); mkdirSync(out, { recursive: true });
const server = base ? null : await devServer(), root = (base ?? server.url).replace(/\/$/, '');
try {
  await withChrome({ width: 960, height: 540 }, async (page) => {
    await page.goto(`${root}/?at=big-ben&clock=manual&clean&hud=0&crowd=0&${game}&q=${q}`); await ready(page, 80);
    for (const name of only.split(',')) for (const speed of mph.split(',').map(Number)) {
      const sheets = await page.evaluate(async ({ name, speed, every, frames, cols, views }) => {
        const m = await import('/dev/crash/cases.ts'), h = window.__bl, s = h.session, { world, game, stage } = s, c = m.CASES.find((k) => k.name === name); if (!c) return `no case called ${name}`;
        // Once to see where it is, then the streets there, then in earnest.
        const seconds = every * frames, trial = m.bench(world, c, speed, seconds + 0.5); if (!trial) return 'no place for it'; const at = { x: world.cab.x, z: world.cab.z, h: world.cab.heading };
        let there = false; void h.teleport(at.x, at.z, at.h).then(() => { there = true; }); for (let i = 0; i < 900 && !there; i++) { h.step(0); await new Promise((go) => setTimeout(go, 25)); }
        for (let i = 0; i < 40; i++) { h.step(1 / 60); await new Promise((go) => setTimeout(go, 30)); }
        for (const old of trial.offs ?? []) old(); const b = m.bench(world, c, speed, seconds + 0.5);
        const feet = s.feet, tick = game.tick, draw = stage.draw, aim = stage.aim; let now = 0; s.feet = () => b.read(); game.tick = function (i) { const r = tick.call(this, i); b.after(); return r; }; stage.draw = () => undefined;
        let moment = null; stage.aim = function (k) { moment = k; aim.call(this, k); };
        const W = 384, H = 216, rows = Math.ceil(frames / cols), sheet = views.map(() => { const v = document.createElement('canvas'); v.width = cols * W; v.height = rows * H; return v; }), canvas = s.o.canvas;
        const beside = () => { const k = world.cab, a = at.h, r = 7.5, f = 5.5, x = k.x + Math.cos(a) * r + Math.sin(a) * f, z = k.z + Math.sin(a) * r - Math.cos(a) * f, y = k.y + 3.1, tx = k.x + Math.sin(a) * 2.6, tz = k.z - Math.cos(a) * 2.6; return { x, y, z, heading: Math.atan2(tx - x, z - tz), pitch: Math.atan2(k.y + 0.6 - y, Math.hypot(tx - x, tz - z)), roll: 0, fov: 58, near: 0.1 }; };
        let rocks = 0, n = 0, next = -every * 2; const ctx = sheet.map((v) => v.getContext('2d'));
        try {
          for (let i = 0; i < 1500 && n < frames; i++) {
            h.step(1 / 60); stage.traffic.parked.settle(1 / 60); rocks = Math.max(rocks, ...[...stage.traffic.parked.rocking.values()].map((r) => Math.abs(r.lean) + Math.abs(r.nod))); now = b.t; if (Number.isNaN(now) || now < next - 1e-6) continue; next = now < 0 ? Math.min(0, next + every) : now + every - 1e-3;
            views.forEach((view, k) => {
              const own = view === 'beside' ? { ...moment, dt: 0, pose: beside() } : { ...moment, dt: 0 }; if (view === 'beside') aim.call(stage, own); else aim.call(stage, { ...moment, dt: 0 }); draw.call(stage, own, s.extras());
              const x = (n % cols) * W, y = Math.floor(n / cols) * H; ctx[k].drawImage(canvas, x, y, W, H); ctx[k].fillStyle = '#000a'; ctx[k].fillRect(x, y, 96, 20); ctx[k].fillStyle = '#fff'; ctx[k].font = '14px monospace'; ctx[k].fillText(`${now.toFixed(2)} s`, x + 6, y + 15);
            }); n++; if (i % 5 === 0) await new Promise((go) => setTimeout(go, 0));
          }
        } finally { s.feet = feet; game.tick = tick; stage.draw = draw; stage.aim = aim; Object.assign(world.tuning, { power: 1, grip: 1 }); }
        return { sheets: sheet.map((v) => v.toDataURL('image/webp', 0.72)), bangs: b.bangs.map((k) => `${k.t.toFixed(2)}:${(k.impulse / 2350).toFixed(1)}`).join(' '), other: b.other.map((k) => k.what).join(' ') + (rocks ? ` a parked car rocks by ${(rocks * 57.3).toFixed(1)} degrees` : '') };
      }, { name, speed, every: Number(every), frames: Number(frames), cols: Number(cols), views: views.split(',') });
      if (typeof sheets === 'string') { console.log(name, speed, sheets); continue; }
      sheets.sheets.forEach((d, k) => writeFileSync(`${out}/${name}-${speed}-${views.split(',')[k]}.webp`, Buffer.from(d.split(',')[1], 'base64'))); console.log(name, speed, 'bangs', sheets.bangs || 'none', sheets.other);
    }
  });
} finally { await server?.stop(); }
