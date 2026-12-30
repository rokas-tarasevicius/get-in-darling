// node dev/ui/thumbs.mjs [output folder] [--portrait]
// Drive a whole story fare using only Chrome touch contacts, including the pedal change and a small steering correction.
// The test map has a straight road for this purpose. Use the real cab, Ink, input and UI on a manual clock.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { workshop } from './chrome.mjs';
const { base, browser, stop } = await workshop();
const dir = process.argv.slice(2).find(arg => !arg.startsWith('--')) ?? '/tmp/bl-fare';
mkdirSync(dir, { recursive: true });
const upright = process.argv.includes('--portrait');
const viewport = upright ? { width: 375, height: 548 } : { width: 852, height: 393 };
const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport });
page.setDefaultTimeout(8000);
page.on('pageerror', e => console.error(e.message.slice(0, 150)));
const cdp = await page.context().newCDPSession(page);
const step = n => page.evaluate(ticks => window.advance(ticks), n);
const tap = selector => page.locator(selector).first().tap();
const shot = async name => { await page.waitForTimeout(350); await page.screenshot({ path: dir+'/'+name+'.jpg' }); };
try {
  if (!upright) await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 59, right: 59, bottom: 21 } });
  await page.route('**/dev/ui/main.ts*', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto(base+'/dev/ui.html');
  await page.evaluate(async prelude => {
    const [{ gridMap }, { createSimWorld }, { GameController }, { emptyLibrary }, { compileRide }, { createInput }, { connect, gameActions }, { mountUi }] = await Promise.all([
      import('/tests/fixtures/gridMap.ts'), import('/src/sim/world.ts'), import('/src/game/index.ts'), import('/src/story/script.ts'), import('/tools/story/compile.ts'), import('/src/ui/input/index.ts'), import('/src/ui/connect.ts'), import('/src/ui/index.tsx'),
    ]);
    const source = [
      '# title: Up the road', '# month: 1', '# shift: night', '# order: 1', '# time: 22:00', '# passengers: crystal', '# pickup: hut', '# dropoff: park', '# minutes: 3',
      'Crystal: All right if I leave this on the seat?', '* Course.', '  Crystal: Cheers.', '* ... #8s', '  Crystal: On my lap then.',
      '-','-> arriving','=== arriving ===','Crystal: Just here, by the gate.','-> kerb','=== kerb ===','Crystal: Bye now.','-> END','',
    ].join('\n');
    const { script, problems } = compileRide('up-the-road', source, prelude);
    if (!script) throw Error(JSON.stringify(problems));
    const map = gridMap(), from = map.places.find(p => p.id === 'hut').stop, to = map.places.find(p => p.id === 'park').stop;
    Object.assign(to, { z: from.z, heading: from.heading });
    const world = createSimWorld({ map, seed: 3 }), library = { ...emptyLibrary(), rides: [script] }, store = new Map();
    const game = new GameController({ world, library, storage: { get: k => store.get(k) ?? null, set: (k,v) => store.set(k,v), remove: k => store.delete(k) }, seed: 3 });
    const view = document.getElementById('city'), ui = mountUi(document.getElementById('ui'), { actions: { ...gameActions(game), noise() {} } });
    view.style.backgroundImage = 'url(./ui/bg/night.webp)';
    const input = createInput({ view, storage: null }); ui.setMap(map);
    connect(ui, game, library); if (!game.startRide('up-the-road')) throw Error('Ride missing');
    world.placeCab(from.x - 29, from.z + .7, from.heading);
    window.advance = ticks => {
      for (let i=0; i<ticks; i++) {
        input.touchControls = !ui.busy;
        input.poll(1/60,world.cab);
        if (!game.view.state.paused) game.tick(input.read());
        ui.frame(game.view.state.paused ? 0 : 1/60, world, { answerIn: game.view.state.story?.timer ?? null, markers: [] });
      }
      const state = game.view.state;
      return { x: +world.cab.x.toFixed(2), z: +world.cab.z.toFixed(2), speed: +world.cab.speed.toFixed(2), fare: game.inside.fare?.phase, line: state.story?.line?.text, choices: state.story?.choices?.length, paid: state.receipt?.outcome, pause: state.paused, mirror: world.cab.kit?.mirrorUp, from: from.x, to: to.x };
    };
    window.fareUi = ui;
  },readFileSync('content/drive.ink','utf8'));
  await page.touchscreen.tap(201, 249);
  let state = await step(6);console.log('at start', state);
  const contact = (type, points) => cdp.send('Input.dispatchTouchEvent',{ type, touchPoints: points });
  const point = async selector => { const b = await page.locator(selector).first().boundingBox(); assert.ok(b); return { id: 1, x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  // A single thumb drives on a tall phone, sliding down to brake.
  const rest = { id: 1, x: 198, y: 374 };
  const go = upright ? { ...rest, y: rest.y - 72 } : await point('[aria-label="Accelerate"]');
  const brake = upright ? { ...rest, y: rest.y + 72 } : await point('[aria-label^="Brake"]');
  const press = async pedal => {
    if (upright) {
      await contact('touchStart', [rest]);
      await contact('touchMove', [pedal]);
    } else await contact('touchStart', [pedal]);
  };
  const drive = async (goal, steer) => {
    const finger = { id: 2, x: 158, y: 274 };
    if (steer && !upright) {
      await contact('touchStart', [go, finger]);
      await contact('touchMove', [go, { ...finger, x: 167 }]);
      await step(3);
      await contact('touchMove', [go, finger]);
    } else await press(go);
    let foot = go;
    for(let i=0;i<350;i++){
      state = await step(6);
      const left = goal-state.x;
      const want = left < 4 + state.speed**2/10 || left < 8 && state.speed < 3 ? brake : state.speed > 7.5 ? null : go;
      if (i%35===0)console.log('drive', state.x, state.z, state.speed, state.fare, state.line);
      if (left < 8 && state.speed < .24) break;
      if(want!==foot){
        if(foot)await contact('touchEnd',[]);
        if (want) await press(want);
        foot=want;
      }
    }
    if(foot)await contact('touchEnd',[]);
    console.log('stopped',state);
    assert.ok(Math.abs(goal-state.x)<10 && Math.abs(state.speed)<1);
  };
  await drive(state.from,true);
  for(let i=0;i<48&&!state.choices;i++)state=await step(15);
  await shot('pickup');console.log('pickup',state);assert.ok(state.choices);
  await tap('.answer');state=await step(5);assert.ok(!state.choices);
  await step(60);await shot('passenger');
  await tap('[data-kit="mirror"]');state=await step(10);assert.equal(await page.getAttribute('html','data-mirror'),'up');
  await tap('[data-kit="mirror"]');await step(10);assert.equal(await page.getAttribute('html','data-mirror'),'down');
  await tap('.mini');await step(2);await shot('map-tap');await tap('.back-button');await step(4);
  await tap('.pause-button');
  state = await step(3);
  assert.ok(state.pause);
  await shot('pause-tap');
  await page.getByRole('button', { name: 'Settings', exact: true }).tap();
  await page.locator('.form-tabs button').nth(3).tap();
  await page.locator('[aria-label="Late at night"] .pick').first().tap();
  assert.ok(await page.evaluate(() => window.fareUi.state.settings.value.quiet));
  await tap('.settings .back-button');
  await tap('.pause .go');
  await step(6);
  await drive(state.to,false);
  for(let i=0;i<120&&!state.paid;i++)state=await step(15);
  await page.waitForTimeout(1700);await shot('receipt-tap');console.log('receipt',state);assert.equal(state.paid,'paid');
  await tap('.till-tear');await step(20);
  await page.waitForFunction(() => !document.querySelector('.till-tear'));
} catch(e) { await shot('fault'); console.error(e.message.slice(0,700));process.exitCode=1; }
finally { await stop(); }
