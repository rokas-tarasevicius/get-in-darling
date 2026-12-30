// Park a game cab in Soho, change fares and photograph it with the actual
// Stage, including city light, glass, rear-view camera and temporal pass.
// node tools/assets/people/outside.mjs /tmp/occupants [door]
import { mkdirSync, writeFileSync } from 'node:fs';
import { devServer, withChrome } from '../../../scripts/chrome.mjs';
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const server = await devServer();
try {
  await withChrome({ width: 1248, height: 780 }, async (page, { problems }) => {
    await page.route('**/outside.html', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<body style="margin:0"><canvas></canvas></body>' })
    );
    await page.goto(server.url + 'outside.html');
    console.log(
      await page.evaluate(async () => {
        const T = await import('/tools/assets/people/stage.mjs');
        const { Stage } = await import('/src/app/stage.ts');
        const { shortSighted } = await import('/src/view/core/index.ts');
        shortSighted(120);
        const { loadManifest, loadSimMap, httpSource } = await import('/src/map/index.ts');
        const { createSimWorld } = await import('/src/sim/world.ts');
        const { NO_INPUT, cabKit } = await import('/src/contracts/index.ts');
        const { Fare } = await import('/src/game/fare.ts');
        const { seatedPassengers } = await import('/src/view/people/seats.ts');
        const files = httpSource('/map/');
        const [map, manifest] = await Promise.all([loadSimMap(files), loadManifest(files)]);
        const start = map.places.find((p) => p.id === 'old-compton-street');
        const world = createSimWorld({ map, seed: 1, cab: start.stop, clock: { rate: 0 } });
        const cab = world.cab;
        for (let i = 0; i < 10; i++) world.step(NO_INPUT);
        const canvas = document.querySelector('canvas');
        const stage = new Stage({ canvas, map, manifest, files, quality: 'high' });
        await Promise.all([...Object.values(stage.load()), stage.arrive(cab)]);
        const seats = stage.cab.root.getObjectByName('Seats'),
          passengers = stage.cab.passengers;
        const renderer = stage.city.renderer;
        const frame = () => new Promise(requestAnimationFrame);
        const local = (x, y, z) => new T.Vector3(x, y, z).applyAxisAngle(new T.Vector3(0, 1, 0), -cab.heading).add(cab);
        const glass = { x: 416, y: 14, width: 416, height: 130 };
        const m = { world, cab, dt: 1 / 30, alpha: 1, look: { x: 0, y: 0, back: false } };
        const extras = { people: [], direction: {}, glass: null, fare: 1250 };
        const draw = () => {
          stage.aim(m);
          stage.draw(m, extras);
        };
        const jpeg = () => canvas.toDataURL('image/jpeg', 0.97).split(',')[1];
        function camera(mode, back, photo) {
          stage.setMode(mode);
          m.look.back = back;
          m.pose = null;
          stage.aim(m);
          stage.cut(cab);
          if (photo) {
            const [x, y, z, cy, cz, fov] = photo;
            const p = local(x, y, z);
            const a = local(0, cy, cz).sub(p);
            m.pose = {
              x: p.x,
              y: p.y,
              z: p.z,
              heading: Math.atan2(a.x, -a.z),
              pitch: Math.atan2(a.y, Math.hypot(a.x, a.z)),
              roll: 0,
              fov,
              near: 0.05,
            };
          }
        }
        window.__bl = {
          gpu: stage.chip,
          async shoot({
            ids,
            minutes = 720,
            month = 2,
            props = [],
            rain = false,
            mode = 'chase',
            back = false,
            photo,
            hidden,
            mirror,
            door,
          }) {
            world.setClock({ month, day: 15, minutes, rate: 0 });
            world.setWeather(rain ? 'rain' : 'cloudy', 0);
            cab.headlights = minutes > 1200;
            cab.forHire = !ids.length;
            cab.doorsOpen = Number(!!door);
            Object.assign(cabKit(cab), { props, hiddenPassenger: hidden, scarf: 'rainbow' });
            Object.assign(extras, { people: ids, glass: mirror ? glass : null });
            camera(mode, back, photo);
            for (let i = 0; i < 8; i++) {
              draw();
              await frame();
            }
            const expected = ids.filter((id) => id !== hidden);
            for (let i = 0; i < 240 && stage.back.cabin.ids.join() !== expected.join(); i++) await frame();
            draw();
            if (passengers.ids.join() !== expected.join() || stage.back.cabin.ids.join() !== expected.join())
              throw Error('Roster mismatch');
            if (!!seats.geometry.drawRange.start !== (mode === 'driver' && !photo))
              throw Error('Wrong driver visibility');
            return jpeg();
          },
          lamp() {
            // Stay on this stretch of road and pull up alongside the nearest
            // overhead street light. Measure distance to the bulb in plan.
            const lamps = stage.city.lights.all.filter((l) => l.y > cab.y + 3.5 && l.down > 0);
            let best = Infinity,
              stop;
            for (let i = -20; i <= 20; i += 0.25) {
              const p = local(0, 0, i);
              for (const l of lamps) {
                const d = Math.hypot(l.x - p.x, l.z - p.z);
                if (d < best) {
                  best = d;
                  stop = p;
                }
              }
            }
            if (!stop) throw Error('No loaded lamp');
            world.placeCab(stop.x, stop.z, cab.heading);
            for (let i = 0; i < 10; i++) world.step(NO_INPUT);
            return 'Bulb horizontal distance ' + best.toFixed(2) + ' m';
          },
          async door(people, photo, wet) {
            // Let Fare drive entry and removal. Test the actual frame where it
            // swaps each walker for a seat, including the first exit pose.
            world.setClock({ month: 2, day: 15, minutes: wet ? 1390 : 720, rate: 0 });
            world.setWeather(wet ? 'rain' : 'cloudy', 0);
            cab.headlights = !!wet;
            const ids = people.map((character, i) => {
              const p = local(-1.85 - i * 0.7, 0, 0.5);
              return world.spawnPed({ character, x: p.x, z: p.z, heading: cab.heading + Math.PI / 2, anim: 'wait' });
            });
            const fare = new Fare(
              {
                kind: 'street',
                people,
                from: { ...start.stop, name: start.name },
                to: start.id,
                via: [],
                script: null,
                stolen: false,
              },
              {
                world,
                seed: 1,
                peds: [...ids],
                places: { get: () => start },
                half: 'day',
                flags: {},
                satnav: () => false,
                sound: () => {},
              }
            );
            camera('chase', false, photo);
            extras.people = [];
            extras.glass = null;
            draw();
            for (let i = 0; i < 180 && !ids.every((id) => stage.people.states.get(id)?.actor); i++) {
              draw();
              await frame();
            }
            const check = (where) => {
              extras.people = seatedPassengers(fare);
              draw();
              const walkers = stage.people.visible.filter((s) => people.includes(s.character) && s.actor).length;
              const sitting = passengers.ids.length;
              if (stage.back.cabin.ids.length !== sitting) throw Error('Mirror missed door handoff');
              if (walkers + sitting !== people.length || (where === 'in') !== !!sitting)
                throw Error('Door ' + where + ' has ' + walkers + ' walkers and ' + sitting + ' seated');
            };
            fare.board();
            const shots = {};
            // Every tick is drawn, so that nobody is in two places or in none at any moment, and every sixth of a second is kept.
            const film = async (name, phase) => {
              for (let i = 0; i < 170 && fare.phase === phase; i++) {
                world.step({ ...NO_INPUT, brake: 1 });
                fare.tick(1 / 60);
                check(phase === 'boarding' && !fare.peds.length ? 'in' : 'out');
                if (i % 10 === 0) shots[name + String(i).padStart(3, '0')] = jpeg();
                await frame();
              }
            };
            await film('in-', 'boarding');
            if (fare.phase !== 'riding') throw Error('Boarding stalled');
            for (let i = 0; i < 180 && !stage.back.occupied; i++) await frame();
            check('in');
            fare.throwOut('door rehearsal');
            check('out');
            await film('out-', 'leaving');
            fare.dispose();
            return shots;
          },
          async cost() {
            // The extra geometry alone, at full resolution without the body
            // of the cab to occlude it. Amortise query and pass overhead.
            const r = renderer,
              gl = r.getContext(),
              ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
            if (!ext) throw Error('Missing GPU clock');
            const root = passengers.root,
              target = new T.WebGLRenderTarget(2268, 1473, { type: T.HalfFloatType });
            const queries = [],
              repeats = 24,
              auto = r.autoClear,
              reset = r.info.autoReset;
            r.autoClear = false;
            r.info.autoReset = true;
            let calls, triangles;
            for (let i = 0; i < 36; i++) {
              await frame();
              r.setRenderTarget(target);
              r.clear();
              const q = gl.createQuery();
              gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
              for (let j = 0; j < repeats; j++) r.render(root, stage.camera);
              gl.endQuery(ext.TIME_ELAPSED_EXT);
              ({ calls, triangles } = r.info.render);
              r.setRenderTarget(null);
              r.render(root, stage.camera);
              gl.flush();
              queries.push(q);
            }
            r.autoClear = auto;
            r.info.autoReset = reset;
            target.dispose();
            for (let i = 0; i < 120 && !gl.getQueryParameter(queries.at(-1), gl.QUERY_RESULT_AVAILABLE); i++)
              await frame();
            const ms = queries
              .map((q) => {
                const time = gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)
                  ? gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 / repeats
                  : NaN;
                gl.deleteQuery(q);
                return time;
              })
              .slice(6)
              .sort((a, b) => a - b);
            if (!calls || !ms.every(Number.isFinite) || gl.getParameter(ext.GPU_DISJOINT_EXT))
              throw Error('No valid timings');
            return { calls, triangles, median: ms[15], p90: ms[27] };
          },
          dispose() {
            stage.dispose();
          },
        };
        return window.__bl.gpu;
      })
    );
    const save = (name, bytes) => writeFileSync(out + '/' + name + '.jpg', Buffer.from(bytes, 'base64'));
    async function shoot(name, ids, o = {}) {
      const bytes = await page.evaluate((opt) => window.__bl.shoot(opt), { ids, ...o });
      save(name, bytes);
      console.log(name);
    }
    const hens = ['nicola', 'shaz', 'pat'],
      family = ['edie', 'paul'],
      pair = ['dougie', 'julian'];
    const rear = [0.3, 2.05, 6.42, 1.33, 1.63, 18],
      side = [3.1, 1.46, 1.87, 1.24, 1.45, 26],
      night = { minutes: 1390 },
      wet = { ...night, rain: true };
    await shoot('empty', []);
    const kerb = [-3.6, 1.68, -2.2, 1.0, 1.1, 50],
      behind = [-1.1, 2.65, 7.2, 1.0, 0, 44];
    for (const [name, people, photo, wet] of [
      ['door-one-', ['imogen'], kerb],
      ['door-three-', ['nicola', 'shaz', 'pat'], kerb],
      ['door-behind-', ['nicola', 'shaz', 'pat'], behind],
      ['door-night-', ['nicola', 'shaz', 'pat'], [0.2, 2.65, 6.8, 1.2, 0, 40], true],
      ['door-family-', ['edie', 'paul'], kerb],
    ])
      for (const [k, bytes] of Object.entries(await page.evaluate((a) => window.__bl.door(...a), [people, photo, wet])))
        save(name + k, bytes);
    console.log('Boarding and drop checked');
    if (process.argv[3] === 'door') return;
    await shoot('one', ['reet'], { photo: rear });
    await shoot('two', pair, { photo: rear, month: 12 });
    await shoot('three', hens, { photo: rear });
    await shoot('child', family, { photo: rear, month: 6 });
    await shoot('family', family, { photo: [-2.65, 1.36, 0.13, 1.29, 1.55, 26], month: 6 });
    await shoot('driver', hens, { mode: 'driver' });
    await shoot('shoulder', hens, { mode: 'driver', back: true });
    await shoot('front', hens, { photo: [-1.52, 1.53, -5.64, 1.18, -0.3, 23] });
    await shoot('look-back', hens, { back: true });
    await shoot('cinematic', hens, { mode: 'cinematic' });
    await shoot('hidden', pair, { photo: rear, hidden: 'julian', month: 12 });
    await shoot('kilt', ['josh'], { photo: [-2.8, 1.49, 0.08, 1.12, 1.25, 27], props: ['grey-kilt'], door: true });
    await shoot('bearskin', ['peake'], { photo: side, props: ['bearskin'] });
    await shoot('bearskin-in', ['peake'], { mode: 'driver', back: true, props: ['bearskin'] });
    await shoot('box', ['trev'], { photo: side, props: ['cardboard-cab'] });
    await shoot('family-in', family, { mode: 'driver', back: true, month: 6 });
    await shoot('roof', ['dougie', 'eileen'], {
      photo: [3.58, 2.85, 5.33, 1.21, 0.6, 33],
      props: ['lamp', 'mattress'],
    });
    await shoot('chase', hens, { mirror: true });
    console.log('Chase', await page.evaluate(() => window.__bl.cost()));
    await shoot('five', [...hens, 'bex', 'jonty'], { props: ['lamp', 'mattress'] });
    console.log('Five and roof', await page.evaluate(() => window.__bl.cost()));
    await shoot('rain', hens, { ...wet, mirror: true });
    console.log('Rain', await page.evaluate(() => window.__bl.cost()));
    await shoot('rain-three', hens, { ...wet, photo: rear });
    await shoot('rain-one', ['reet'], { ...wet, photo: rear });
    await shoot('rain-two', pair, { ...wet, photo: rear, month: 12 });
    await shoot('rain-child', family, { ...wet, photo: rear, month: 6 });
    console.log(await page.evaluate(() => window.__bl.lamp()));
    await shoot('lamp', pair, { ...night, month: 12, mirror: true });
    await shoot('lamp-one', ['reet'], { ...night, photo: rear });
    await shoot('lamp-two', pair, { ...night, photo: rear, month: 12 });
    await shoot('lamp-three', hens, { ...night, photo: rear });
    await shoot('lamp-child', family, { ...night, photo: rear, month: 6 });
    await shoot('ears', ['laurie'], { ...night, mode: 'driver', back: true, props: ['rabbit-ears'], month: 12 });
    await page.evaluate(() => window.__bl.dispose());
    if (problems.length) throw Error(problems.join('\n'));
  });
} finally {
  await server.stop();
}
