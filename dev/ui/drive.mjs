// Works every screen of the interface with the keyboard alone, then a gamepad alone, then a finger, and checks that what was asked for is what the game heard.
//   node dev/ui/drive.mjs [--only hut] [--by keys|pad|touch] [--base http://...]
import { workshop } from './chrome.mjs';
const a = {}; const argv = process.argv.slice(2); for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? '1' : argv[++i];

/** Move, then expect. A step is a move, a list of moves, a wait in milliseconds, or a function on the page that must come back true. `log` is what the game must have heard by the end. */
const bind = (label) => new Function(`const b = [...document.querySelectorAll('.bind')].find((x) => x.getAttribute('aria-label').startsWith(${JSON.stringify(label)})); b?.focus(); b?.click(); return !!b;`);
const SCREENS = [
  { s: 'looking-june', go: [() => document.querySelector('.clock-date')?.textContent === 'Friday'] },
  { s: 'settings-picture', go: ['down', 'down', 'down', 'down', 'ok', 120, () => window.ui.state.settings.value.reducedMotion && document.querySelectorAll('.line').length === 7, 'ok', 120, () => { const s = window.ui.state.settings.value; return !s.reducedMotion && s.flashes && s.shake > 0; }] },
  // Every key can be changed. The ones that would leave the driver stuck are turned away with a reason, and there is always a way to stop the clock.
  { s: 'settings-controls', keysOnly: true, go: [bind('Horn, key'), 250, { key: 'Alt' }, 80, () => /belong to your browser/.test(document.querySelector('.remap-said').textContent) && !!document.querySelector('.bind.asking'), { key: 'f' }, 120, () => { const k = window.ui.state.settings.peek().keys; return !document.querySelector('.bind.asking') && k.horn[0] === 'KeyF' && !k.boost.length && /“Boost”/.test(document.querySelector('.remap-said').textContent) && document.querySelectorAll('.remap-row .lost').length === 0; }] },
  { s: 'settings-controls', keysOnly: true, go: [bind('Go, second key'), 250, { key: 'Backspace' }, 120, () => window.ui.state.settings.peek().keys.throttle.join() === 'KeyW'] },
  { s: 'settings-controls', keysOnly: true, go: [bind('Stop the clock, key'), 250, { key: 'p' }, 120, 'back', 250, () => window.ui.state.settings.peek().keys.pause.join() === 'KeyP' && !document.querySelector('.settings')] },
  { s: 'looking', keysOnly: true, go: [() => { const { settings } = window.ui.state, s = settings.peek(); settings.value = { ...s, keys: { ...s.keys, pause: [] } }; return true; }, 'pause', 200, () => !!document.querySelector('.pause')] },
  { s: 'looking', padOnly: true, go: [() => { const { settings } = window.ui.state, s = settings.peek(); settings.value = { ...s, pads: { ...s.pads, pause: [] } }; return true; }, 'pause', 200, () => !!document.querySelector('.pause')] },
  // A card from the game itself lies over whatever was there, and takes the keys and the pad.
  { s: 'title', go: ['down', () => { window.cardSays = ''; const e = document.createElement('div'); e.className = 'bl trouble'; e.innerHTML = '<div class="trouble-in"><button>one</button><button>two</button></div>'; e.onclick = (x) => { window.cardSays = x.target.textContent; e.remove(); }; document.body.append(e); e.querySelectorAll('button')[1].focus(); return true; }, 'ok', 120, () => window.cardSays === 'two' && !!document.querySelector('.title') && !document.querySelector('.tonight')] },
  { s: 'looking', go: [() => { document.dispatchEvent(new Event('fullscreenchange')); return true; }, 200, () => !!document.querySelector('.pause')] },
  // The batteries go flat in the middle of the road.
  { s: 'looking', padOnly: true, go: ['radio', () => window.testPad.connected && document.querySelector('.bl').dataset.device === 'pad', () => { window.testPad.connected = false; dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: window.testPad })); return true; }, 200, () => !!document.querySelector('.pause') && document.querySelector('.bl').dataset.device === 'keys', () => { window.testPad.connected = true; return true; }] },
  { s: 'settings-sound', go: ['down', 'down', 'down', 'down', 'down', 'down', 'ok', 150, () => window.ui.state.settings.value.quiet && JSON.parse(localStorage.getItem('get-in-darling.settings')).quiet] },
  { s: 'title', go: ['down', 'down', 'down', 'ok', 250, () => document.activeElement.matches('.save-cab'), 'down', () => document.activeElement.matches('.save-cab'), 'back'] },
  { s: 'title', go: ['down', 'down', 'down', 'right', 'right', 'ok', 250, () => document.activeElement.matches('.photo-names'), 'ok', 250, () => document.activeElement.matches('.names-page'), 'back', 'back'] },
  { s: 'title-new', go: ['ok'], log: ['start({"kind":"story"})'] },
  { s: 'title', go: ['down', 'down', 'down', 'right', 'right', 'right', 'ok', 250, () => !!document.querySelector('.restart'), 'right', 'ok'], log: ['start({"kind":"new"})'] },
  { s: 'lesson-answer', go: [() => !!document.querySelector('.answer-lesson'), 'answer3'], log: ['choose(2)'] },
  { s: 'title', go: ['ok'], log: ['start({"kind":"save","slot":"auto"})'] },
  { s: 'title', go: ['down', 'ok', 300, () => !!document.querySelector('.tonight'), 'ok'], log: ['start({"kind":"tonight"})'] },
  { s: 'title', go: ['down', 'down', 'ok', 300, () => !!document.querySelector('.cruise'), 'back', 300, () => !!document.querySelector('.title')] },
  { s: 'title', go: ['down', 'down', 'down', 'right', 'ok', 300, () => !!document.querySelector('.settings'), 'back', 300, () => !document.querySelector('.settings')] },
  { s: 'credits', go: ['ok', 700, () => document.querySelectorAll('.names-page li').length > 3000, 'down', () => document.querySelector('.names-page').scrollTop > 0, 'back', 'back'], mockNames: true },
  { s: 'credits', go: ['down', () => document.querySelector('.credits-page').scrollTop > 0 && document.activeElement.matches('.credits-page'), 'right', () => document.activeElement.matches('a[href]'), 'back', () => !document.querySelector('.credits')] },
  { s: 'pause', go: ['ok', 200, () => !document.querySelector('.pause')], log: ['pause(true)', 'pause(false)'] },
  { s: 'pause', go: ['down', 'ok', 500, () => !!document.querySelector('.map-screen'), 'back', 300, () => !!document.querySelector('.pause')] },
  { s: 'pause', go: ['down', 'down', 'ok'], log: ['throwOut()'] },
  { s: 'pause', go: ['down', 'down', 'down', 'down', 'right', 'right', 'left', 'ok'], log: ['tune("next")', 'tune("next")', 'tune("previous")', 'tune("power")'] },
  { s: 'pause', go: ['down', 'down', 'down', 'down', 'down', 'right', 'right', 'ok'], log: ['quit()'] },
  { s: 'receipt', go: [1900, 'right', 'ok', 950], log: ['tearReceipt(true)'] },
  { s: 'receipt-last', go: [() => !document.querySelector('.drive-here'), 'ok', 950], log: ['tearReceipt()'] },
  { s: 'receipt', go: [1900, 'ok', 950], log: ['tearReceipt()'] },
  { s: 'hut', go: ['ok'], log: ['sitWith("reet")'] },
  { s: 'hut', go: ['down', 'ok'], log: ['sitWith("terry")'] },
  { s: 'hut', go: ['right', 'ok'], log: ['order("bacon-roll")'] },
  { s: 'hut', go: ['right', 'right', 'ok', 600, () => !!document.querySelector('.map-screen')] },
  { s: 'hut', go: ['right', 'right', 'down', 'ok', 'down', () => document.querySelector('.run-book')?.scrollTop > 0, 'back', () => !document.querySelector('.run-wall')] },
  { s: 'hut-changeover', go: ['ok', 'ok', 'ok', () => !document.querySelector('.hut-talk')], log: ['hurry()'] },
  { s: 'hut', go: ['right', 'right', 'down', 'down', 'ok'], log: ['handIn("l'] },
  { s: 'hut', go: ['down', 'down', 'down', 'down', 'down', 'ok'], log: ['payRent()'] },
  { s: 'hut', go: ['down', 'down', 'down', 'down', 'down', 'right', 'ok'], log: ['go("'] },
  { s: 'hut-talk', go: ['answer2'], log: ['choose(1)'] },
  { s: 'hut-talk', go: ['down', 'down', 'ok'], log: ['choose(1)'], keysOnly: true },
  { s: 'arch', go: ['ok'], log: ['fit("motor-2")'] },
  { s: 'arch', go: ['down', 'down', 'ok'], log: ['fit("brakes-1")'] },
  { s: 'arch', go: ['back'], log: ['go("hut")'] },
  { s: 'arch', go: ['down', 'down', 'down', 'down', 'down', 'down', 'ok'], log: ['go("year")'] },
  { s: 'year', go: ['ok'], log: ['startShift(3, "night")'] },
  { s: 'year', go: ['up', 'ok'], log: ['startShift(3, "day")'] },
  { s: 'year-over', go: ['ok', 1750, 'answer3', 250, () => !!document.querySelector('.credits.final'), 'back'], log: ['anotherYear()'] },
  { s: 'last-page', go: ['ok', 1750, 'answer1', 'back'], log: ['quit()'] },
  { s: 'last-scene', go: ['ok', 1750, 'answer4'], log: ['pause(true)', 'pause(false)', 'choose(3)'] },
  // The way on is the first thing on the page, and lit.
  { s: 'last-sheet', go: [() => document.querySelectorAll('.credits').length === 1 && !!document.querySelector('.credits.final') && document.activeElement.textContent === '2 January', 'ok'], log: ['pause(true)', 'pause(false)'] },
  { s: 'last-turn', go: ['answer2'], log: ['choose(1)'] },
  { s: 'last-credits', go: ['down', 'back'], log: ['start({"kind":"cruise"'] },
  { s: 'last-map', go: [() => !!document.querySelector('.map-screen') && !document.querySelector('.map-key'), 'back'] },
  { s: 'last-dark', go: [() => !window.ui.mirror() && !document.querySelector('.mini'), 'pause', 'back'], log: ['pause(true)', 'pause(false)'] },
  { s: 'ride-flipped', go: [() => !window.ui.mirror() && !!document.querySelector('.meter')] },
  { s: 'ride-kit', go: [() => !!window.ui.mirror()] },
  { s: 'cruise', go: ['right', 'right', 'right', 'ok'], log: ['start({"kind":"cruise"'] },
  { s: 'cruise', go: ['up', 'up', () => document.querySelector('.knob:nth-child(2) .knob-words').textContent === '00:30', 'right', 'down', () => document.querySelector('.knob:nth-child(3) .knob-words').textContent === 'drizzle', 'left', 'left', 'up', () => document.querySelector('.knob:nth-child(1) .knob-words').textContent === 'December', 'ok', 'ok'], log: ['start({"kind":"cruise","set":{"month":12,"minutes":30,"weather":"drizzle"'] },
  { s: 'cruise', go: ['right', 'right', 'up', () => document.querySelector('.where-turn small').textContent === '2 of 8'] },
  { s: 'tonight-won', go: [1500, 'down', 'ok'], log: ['start({"kind":"tonight"})'] },
  { s: 'saves', go: ['ok'], log: ['start({"kind":"save","slot":"auto"})'] },
  { s: 'saves', go: ['down', 'down', 'down', 'ok'], log: ['save("c")'] },
  { s: 'saves', go: ['down', 'right', 'right', 'ok', 'ok'], log: ['erase("a")'] },
  { s: 'settings-controls', padOnly: true, go: [() => { const button = document.querySelector('.remap-row .bind:last-child'); button.focus(); button.click(); return true; }, 300, 'ok', 300, () => !document.querySelector('.bind.asking') && window.ui.state.settings.peek().pads.throttle[0] === 'b0'] },
  { s: 'settings-controls', padOnly: true, go: [bind('Horn, key'), 300, () => !!document.querySelector('.bind.asking'), 'back', 200, () => !document.querySelector('.bind.asking') && !!document.querySelector('.settings') && window.ui.state.settings.peek().keys.horn[0] === 'KeyH'] },
  { s: 'settings', go: ['adjust+', 200, () => document.querySelector('.line .pick.on').textContent.startsWith('Large')], log: ['settings({'] },
  { s: 'settings', go: ['next', 300, () => document.querySelector('.form-tabs .on').textContent.includes('Driving'), 'down', 'ok', 200, () => document.querySelectorAll('.line')[1].querySelector('.pick.on').textContent.startsWith('No')] },
  { s: 'talk-four', go: ['answer1'], log: ['choose(0)'] },
  { s: 'talk-four', go: ['answer4'], log: ['choose(3)'] },
  { s: 'talk-choices', go: ['answer3', 200, () => document.querySelector('.answer.said .answer-words').textContent === 'Say nothing'], log: ['choose(2)'] },
  { s: 'looking-fresh', go: ['later'], log: ['skip()'] },
  { s: 'ride-prompt', go: ['out', 300, () => !window.uiLog.includes('throwOut()') && /press again/.test(document.querySelector('.out')?.textContent ?? ''), 'out'], log: ['throwOut()'] },
  { s: 'looking', go: ['radio'], log: ['tune("next")'] },
  // J is a key like any other. The heater hears whatever it has been given, and nothing at all once J steers.
  { s: 'looking', keysOnly: true, go: [{ key: 'j' }], log: ['heat()'] },
  { s: 'looking', keysOnly: true, go: [() => { const { settings } = window.ui.state, s = settings.peek(); settings.value = { ...s, keys: { ...s.keys, left: ['KeyJ'], heat: ['KeyK'] } }; window.jWent = null; addEventListener('keydown', (e) => { if (e.code === 'KeyJ') window.jWent = !e.defaultPrevented; }); return true; }, { key: 'j' }, 80, () => window.jWent === true && !window.uiLog.includes('heat()'), { key: 'k' }], log: ['heat()'] },
  { s: 'pause-rolling', go: [() => /Stop first/.test(document.querySelector('.go:disabled')?.textContent), 'down', 'down', 'ok', 500, () => !!document.querySelector('.photo')] },
  { s: 'credits', go: [600, () => { document.querySelector('.fold-all').click(); return true; }, 150, () => document.querySelectorAll('.fold-streets .fold').length > 50, () => { document.querySelector('.fold-streets .fold').click(); return true; }, 150, () => document.querySelectorAll('.fold-streets li a').length > 0] },
  { s: 'looking', go: ['map', 700, () => !!document.querySelector('.map-screen'), 'map', 300, () => !document.querySelector('.map-screen')], log: ['pause(true)', 'pause(false)'] },
  { s: 'looking', go: ['pause', 300, () => !!document.querySelector('.pause'), 'pause', 300, () => !document.querySelector('.pause')] },
  { s: 'map-cruise', go: [900, 'ok'], log: ['pin({'] },
  { s: 'photo', go: [900, () => !document.querySelector('.scene').offsetHeight && !window.ui.mirror(), 'ok', 2600, () => !!document.querySelector('.photo-print canvas'), 'back', 400, () => !document.querySelector('.photo-print') && !!document.querySelector('.photo'), 'back', 400, () => !document.querySelector('.photo')], log: ['photo({', 'snap()', 'photo(null)'] },
];
const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ok: 'Enter', back: 'Escape', next: 'e', 'adjust+': 'ArrowRight', 'adjust-': 'ArrowLeft', answer1: '1', answer2: '2', answer3: '3', answer4: '4', later: 'n', out: 'x', radio: 'r', map: 'm', pause: 'Escape' };
const PADS = { up: 12, down: 13, left: 14, right: 15, ok: 0, back: 1, next: 5, 'adjust+': 15, 'adjust-': 14, answer1: 12, answer2: 15, answer3: 13, answer4: 14, later: 12, out: 13, radio: 15, map: 8, pause: 9 };
/** With a finger there is nothing to move: each screen is a tap on the thing itself. */
const TAPS = [
  { s: 'receipt', wait: 1900, tap: ['.drive-here'], log: ['tearReceipt(true)'] },
  { s: 'credits', tap: ['.photo-names', '.names-page >> xpath=../button'], log: ['pause(true)'] },
  { s: 'title', tap: ['.restart-link', '.restart .slab >> nth=1'], log: ['start({"kind":"new"})'] },
  { s: 'lesson-answer', tap: ['.answer.quiet'], log: ['choose(2)'] },
  { s: 'title-new', tap: ['.go'], log: ['start({"kind":"story"})'] }, { s: 'pause', tap: ['.go >> nth=1', '.back-button', '.go >> nth=0'], log: ['pause(true)', 'pause(false)'] }, { s: 'pause', tap: ['.radio-key >> nth=1'], log: ['tune("next")'] }, { s: 'receipt', wait: 1900, tap: ['.till-tear'], log: ['tearReceipt()'] },
  { s: 'hut', tap: ['.wall-open', '.run-wall .back-button'] }, { s: 'hut-changeover', tap: ['.hut-hush', '.hut-hush', '.hut-hush'], log: ['hurry()'] },
  { s: 'hut', tap: ['.who-row >> nth=1'], log: ['sitWith("terry")'] }, { s: 'hut', tap: ['.dish >> nth=0'], log: ['order("bacon-roll")'] }, { s: 'hut', tap: ['.biro-button'], log: ['payRent()'] }, { s: 'hut', tap: ['.tag >> nth=0'], log: ['handIn("l1")'] }, { s: 'hut', tap: ['.hut-out .go >> nth=0'], log: ['go("arch")'] }, { s: 'hut-talk', wait: 500, tap: ['.answer >> nth=0'], log: ['choose(0)'] },
  { s: 'last-turn', before: interrupt, tap: ['.pause .go >> nth=0', '.answer.quiet'], log: ['pause(true)', 'pause(false)', 'choose(3)'] },
  { s: 'talk-longest', before: rotate, tap: ['.answer.quiet'], log: ['choose(3)'] },
  { s: 'last-page', tap: ['.tear-off', '.answer >> nth=1', '.credits .back-button'], log: ['start({"kind":"cruise"'] },
  { s: 'last-dark', tap: ['.tunnel-pause'], log: ['pause(true)'] },
  { s: 'ride-heat', tap: ['.heater'], log: ['heat()'] },
  { s: 'arch-fitted', tap: ['.switch.jump', '.switch.brassHorn', '.switch.heat'] },
  { s: 'arch', tap: ['.job >> nth=0'], log: ['fit("motor-2")'] }, { s: 'year', tap: ['.half-day .go'], log: ['startShift(3, "day")'] }, { s: 'cruise', tap: ['.starter'], log: ['start({"kind":"cruise"'] }, { s: 'tonight', tap: ['.go >> nth=0'], log: ['start({"kind":"tonight"})'] }, { s: 'saves', tap: ['.save-cab >> nth=0'], log: ['start({"kind":"save","slot":"auto"})'] },
  { s: 'settings', tap: ['.pick >> nth=3'], log: ['settings({'] }, { s: 'talk-four', wait: 500, tap: ['.answer >> nth=1'], log: ['choose(1)'] }, { s: 'looking-fresh', tap: ['.goals.next'], log: ['skip()'] }, { s: 'looking', tap: ['.pause-button', '.go >> nth=0'], log: ['pause(true)', 'pause(false)'] }, { s: 'looking', tap: ['.mini', '.back-button'], log: ['pause(true)', 'pause(false)'] },
  { s: 'map-cruise', wait: 900, tap: ['.map-paper'], log: ['pin({'] }, { s: 'photo', wait: 900, tap: ['.shutter'], log: ['snap()'] },
];

// Test loss of focus and the background event separately. Neither should auto-resume.
async function interrupt(page, width) {
  await page.evaluate(hidden => {
    if (!hidden) return void window.dispatchEvent(new Event('blur'));
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  }, width < 500);
  await page.waitForSelector('.pause', { timeout: 4000 });
  if (!await page.evaluate(() => document.querySelector('.scene').inert && window.ui.state.sheets.value.length === 1)) throw Error('the question was still active');
}
async function rotate(page, width, height) {
  // Move the story's clock into the last part of the line, leaving time on the cotton.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => {
    const s = window.ui.state;
    s.settings.value = { ...s.settings.value, textSize: 'xl', colours: 'safe', swearing: false };
    s.job.value = { ...s.job.value, to: 'Arsenal', goals: [{ kind: 'smooth', text: 'Get a move on, you bastard.', state: 'risk' }] };
    for (let i = 0; i < 270; i++) window.ui.frame(.1, null, { markers: [], answerIn: 2 });
  });
  const done = () => document.querySelector('.sub')?.textContent.includes('mattered.');
  await page.waitForFunction(done);
  const thread = () => document.querySelector('.thread > span')?.style.transform;
  const before = await page.evaluate(thread);
  await page.setViewportSize({ width: height, height: width });
  await page.waitForFunction(layout => document.querySelector('.bl').dataset.layout === layout, width < 500 ? 'wide' : 'tall');
  await page.waitForFunction(done);
  if (!before || before !== await page.evaluate(thread)) throw Error('the answer timer restarted');
  const clean = await page.evaluate(() => {
    const text = document.querySelector('.goals').textContent;
    return text.includes('Arsenal') && !text.includes('bastard') &&
      document.querySelector('.subs[aria-live="polite"] .sr') && document.querySelectorAll('.asking .answer').length === 4 &&
      document.querySelector('.sub').getBoundingClientRect().bottom <= document.querySelector('.asking').getBoundingClientRect().top;
  });
  if (!clean) throw Error('check goals, spoken text or answer placement after turning the phone');
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
}

const unnamed = async page => {
  const names = await page.getByRole('button', { name: '', exact: true }).evaluateAll(nodes => nodes.map(node => node.className));
  if (names.length) return 'no screen-reader label on ' + names.join(', ');
};

const { base, browser, stop } = await workshop(a.base); let bad = 0, good = 0;
const verdict = async (page, by, x, wrong) => { const log = await page.evaluate(() => window.uiLog), missing = []; let from = 0; for (const want of x.log ?? []) { const i = log.findIndex((l, n) => n >= from && l.startsWith(want)); if (i < 0) missing.push(want); else from = i + 1; } if (missing.length || wrong) { bad++; console.log(`FAIL ${by} ${x.s} ${JSON.stringify(x.go?.filter((g) => typeof g === 'string') ?? x.tap)}: ${wrong ?? ''} ${missing.length ? `never heard ${missing.join(', ')}; heard ${log.slice(-6).join(' ') || 'nothing'}` : ''}`); } else good++; };
try {
  for (const by of ['keys', 'pad'].filter((k) => !a.by || a.by === k)) {
    const context = await browser.newContext({ viewport: { width: 1512, height: 982 } }), page = await context.newPage(); page.on('pageerror', (e) => { bad++; console.log('page error:', String(e).slice(0, 300)); });
    // A pad that exists only here: sixteen buttons and two sticks at rest.
    if (by === 'pad') await page.addInitScript(() => { const pad = { connected: true, id: 'Test pad', index: 0, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 }; window.testPad = pad; navigator.getGamepads = () => [pad]; });
    const press = async (m) => { if (by === 'keys') await page.keyboard.press(KEYS[m]); else await page.evaluate(async (b) => {
      // Press for one rendered frame. A trip to the test process can take longer than the repeat delay.
      const frame = () => new Promise(requestAnimationFrame);
      await frame(); window.testPad.buttons[b] = { pressed: true, value: 1 };
      await frame(); window.testPad.buttons[b] = { pressed: false, value: 0 };
      await frame();
    }, PADS[m]); await page.waitForTimeout(70); };
    for (const x of SCREENS) {
      if ((a.only && !a.only.split(',').some(prefix => x.s.startsWith(prefix))) || (x.keysOnly && by !== 'keys') || (x.padOnly && by !== 'pad')) continue; if (page.url() !== 'about:blank') await page.evaluate((s) => window.show(s), x.s); else await page.goto(`${base}/dev/ui.html?s=${x.s}&bare=1`); await page.waitForFunction(() => window.__bl?.ready); await page.waitForFunction(() => !document.querySelector('.bl [data-first]') || document.activeElement !== document.body, null, { timeout: 2500 }).catch(() => undefined); await page.waitForTimeout(450); let wrong = await unnamed(page);
      if (x.mockNames) await page.route('**/photographers.json', route => route.fulfill({ json: Array.from({ length: 3000 }, (_, i) => 'Workshop ' + i) }));
      for (const [n, step] of x.go.entries()) { if (typeof step === 'number') await page.waitForTimeout(step); else if (typeof step === 'function') { if (!(await page.evaluate(step))) { wrong = `step ${n + 1} was not so: ${String(step).slice(6, 110)}`; break; } } else if (step.key) await page.keyboard.press(step.key); else await press(step); }
      await page.waitForTimeout(80); await verdict(page, by, x, wrong); if (x.mockNames) await page.unroute('**/photographers.json');
    }
    await context.close();
  }
  if (!a.by || a.by === 'touch') for (const [width, height] of [[844, 390], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await context.newPage(); page.on('pageerror', (e) => { bad++; console.log('page error:', String(e).slice(0, 300)); });
    for (const x of TAPS) {
      if (a.only && !a.only.split(',').some(prefix => x.s.startsWith(prefix))) continue; if (page.url() !== 'about:blank') await page.evaluate((s) => window.show(s), x.s); else await page.goto(`${base}/dev/ui.html?s=${x.s}&bare=1&touch=1`); await page.waitForFunction(() => window.__bl?.ready); await page.waitForTimeout(x.wait ?? 450); let wrong = await unnamed(page);
      if (x.before) try { await x.before(page, width, height); } catch (e) { wrong = String(e).slice(0, 180); await page.setViewportSize({ width, height }); }
      for (const t of x.tap) { try { await page.locator(t).first().tap({ timeout: 12000 }); } catch (e) { wrong = `could not tap ${t}: ${String(e).split('\n').find((l) => /intercepts|not visible|outside/.test(l))?.trim().slice(0, 160) ?? String(e).slice(0, 120)}`; break; } await page.waitForTimeout(650); }
      const caps = await page.evaluate(() => [...document.querySelectorAll('.bl kbd, .bl .cap')].filter((e) => e.offsetParent).length); if (caps && !wrong) wrong = `${caps} keyboard hints on a phone`; await verdict(page, `touch ${width}x${height}`, x, wrong);
    }
    await context.close();
  }
} catch (e) { bad++; console.log('stopped:', String(e).slice(0, 500)); } finally { await stop(); }
console.log(`${good} right, ${bad} wrong`); process.exit(bad ? 1 : 0);
