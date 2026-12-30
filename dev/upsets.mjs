// The real game, and everything that can happen to a page while somebody plays it: closed in the middle of a sentence, opened twice, no connection, no room
// to save, storage switched off, no sound, a phone turned round. Real Chrome with the real chip.
//   node dev/upsets.mjs [--only reload,tabs] [--out folder] [--base http://...] [--q low]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { devServer, gpuArgs, options, ready, withChrome } from '../scripts/chrome.mjs';

const { only, out = '/tmp/taxi-upsets', base, q = 'low' } = options(), server = base ? null : await devServer(), root = (base ?? server.url).replace(/\/$/, ''); mkdirSync(out, { recursive: true });
let bad = 0; const sure = (what, ok, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : ` ${more}`}`); };
const state = (page) => page.evaluate(() => { const s = window.__bl.state(); return { phase: s.phase, screen: s.screen, paused: s.paused, fare: s.fare && { title: s.fare.title, phase: s.fare.phase }, line: s.line, mph: s.cab.mph, settled: s.settled, clock: s.clock.text }; });
const until = async (page, what, f, seconds = 60) => { try { await page.waitForFunction(f, null, { timeout: seconds * 1000, polling: 200 }); return true; } catch { sure(what, false, JSON.stringify(await state(page).catch(String)) + ' ' + (await page.evaluate(() => document.querySelector('.trouble')?.textContent ?? '').catch(() => ''))); return false; } };
const open = async (page, more = '') => { await page.goto(`${root}/?q=${q}${more}`); await ready(page, 240); };
const card = (page) => page.evaluate(() => document.querySelector('.trouble h2')?.textContent ?? '');
const slips = (page) => page.evaluate(() => { window.said = []; const seen = new Set(); window.__bl.session.o.ui.state.slips.subscribe((all) => { for (const s of all) if (!seen.has(s.key)) { seen.add(s.key); window.said.push(s.text ?? s.kind); } }); });
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 60 });
const setOff = async (page) => { await page.keyboard.press('Enter'); return until(page, 'sets off', () => { const s = window.__bl.state(); return s.phase === 'driving' && s.settled && !document.querySelector('.time-card'); }); };

const SCENES = {
  async reload(page) {
    await open(page); if (!(await setOff(page))) return; await page.evaluate(() => window.__bl.autopilot(true));
    if (!(await until(page, 'somebody gets in and talks', () => { const s = window.__bl.state(); return s.fare?.phase === 'riding' && s.line; }, 240))) return; const was = await state(page);
    await page.reload(); await ready(page, 240); sure('the front page offers to carry on', await page.evaluate(() => document.querySelector('.title .go b')?.textContent.startsWith('Carry on')));
    if (!(await setOff(page))) return; const now = await state(page); sure('the same passenger is still in the back', now.fare?.title === was.fare.title && now.fare.phase === 'riding', JSON.stringify([was, now])); await until(page, 'and goes on talking', () => !!window.__bl.state().line, 60); await shot(page, 'reload');
    // In the menus too.
    for (const sheet of ['pause', 'settings', 'map', 'photo', 'saves']) { await page.evaluate((s) => window.__bl.session.o.ui.open(s), sheet); await page.waitForTimeout(500); await page.reload(); await ready(page, 240); if (!(await setOff(page))) return; sure(`comes back after closing the page in ${sheet}`, (await state(page)).fare?.title === was.fare.title && !(await state(page)).paused); }
  },
  async tabs(page, browser) {
    await open(page); if (!(await setOff(page))) return; const plate = await page.evaluate(() => window.__bl.session.game.saves()[0]?.plate);
    const two = await browser.newPage(); two.on('pageerror', (e) => sure('no errors in the second tab', false, String(e))); await open(two); sure('the second tab knows the cab', (await two.evaluate(() => window.__bl.session.game.saves()[0]?.plate)) === plate);
    await two.keyboard.press('Enter'); await two.waitForTimeout(600); sure('it says that the cab is out', /out already/.test(await card(two)), await card(two)); await shot(two, 'tabs-second');
    await two.keyboard.press('ArrowDown'); await two.keyboard.press('Enter'); await two.waitForTimeout(400); sure('it can be left there', (await card(two)) === '' && (await state(two)).phase === 'title'); await two.keyboard.press('Enter'); await two.waitForTimeout(400);
    sure('and asked for again', /out already/.test(await card(two)), await card(two)); await two.keyboard.press('Enter'); await two.waitForTimeout(1500); await ready(two, 240); await until(two, 'the cab is here now', () => window.__bl.state().phase === 'driving' && window.__bl.state().settled);
    sure('and the first tab has stopped', /another tab now/.test(await card(page)), await card(page)); await shot(page, 'tabs-first'); const n = () => two.evaluate(() => Object.keys(localStorage).filter((k) => /-auto-[ab]$/.test(k)).map((k) => localStorage.getItem(k)).join()); const before = await n(); await page.evaluate(() => { window.__bl.session.game.save(); dispatchEvent(new Event('pagehide')); }); sure('and writes nothing any more', (await n()) === before);
    await two.close();
  },
  async offline(page, browser) {
    await open(page); if (!(await setOff(page))) return; await slips(page); await browser.setOffline(true); const tiles = () => page.evaluate(() => window.__bl.perf().tiles);
    await page.evaluate(() => void window.__bl.teleport('kings-cross')); await page.waitForTimeout(9000); sure('says that there is no connection', (await page.evaluate(() => window.said.join('|'))).includes('No connection'), await page.evaluate(() => window.said.join('|'))); sure('and is still running', !(await card(page)));
    await until(page, 'does not wait for ever', () => window.__bl.state().settled, 40); const bare = await tiles(); await shot(page, 'offline'); await browser.setOffline(false); await page.waitForTimeout(12000); const now = await tiles(); sure('the streets come when the connection is back', now > bare, `${bare} ${now}`); sure('and it says so', (await page.evaluate(() => window.said.join('|'))).includes('back'), await page.evaluate(() => window.said.join('|'))); await shot(page, 'online');
  },
  async full(page) {
    await page.addInitScript(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this === localStorage && !window.room) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
    await open(page); if (!(await setOff(page))) return; await page.waitForTimeout(500); sure('says that nothing can be written down', /No room/.test(await page.evaluate(() => document.querySelector('.slips')?.textContent ?? '')), await page.evaluate(() => document.querySelector('.slips')?.textContent)); await shot(page, 'full');
    await page.evaluate(() => { window.room = true; window.__bl.session.game.save(); }); sure('and saves as soon as there is room', await page.evaluate(() => window.__bl.session.game.view.state.saveNotice === '' && Object.keys(localStorage).some((k) => /-auto-[ab]$/.test(k))));
  },
  async blocked(page) {
    await page.addInitScript(() => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('denied', 'SecurityError'); } }); });
    await open(page); if (!(await setOff(page))) return; await page.waitForTimeout(500); sure('says that this browser keeps nothing', /will not let us/.test(await page.evaluate(() => document.querySelector('.slips')?.textContent ?? '')), await page.evaluate(() => document.querySelector('.slips')?.textContent));
    await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.evaluate(() => window.__bl.session.o.ui.open('settings')); await page.waitForTimeout(300); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200); sure('settings still work for this visit', await page.evaluate(() => window.__bl.session.o.ui.state.settings.peek().textSize === 'l'));
  },
  async quality(page) {
    await open(page); if (!(await setOff(page))) return; const pick = async (quality) => { await page.evaluate((q) => { const s = window.__bl.session.o.ui.state.settings; s.value = { ...s.peek(), quality: q }; }, quality); await page.waitForTimeout(6000); return page.evaluate(() => { const p = window.__bl.perf(); return { level: p.level, tiles: p.tiles, triangles: p.triangles }; }); };
    for (const [ask, get] of [['low', /low/], ['ultra', /ultra/], ['medium', /medium/], ['high', /high/], ['low', /low/], ['auto', /./]]) { const now = await pick(ask); sure(`the picture goes to ${ask} at once`, get.test(now.level), JSON.stringify(now)); await shot(page, `quality-${ask}`); }
    await page.evaluate(() => window.__bl.autopilot(true)); await page.waitForTimeout(8000); sure('and it is still being drawn', await page.evaluate(async () => { const n = window.__bl.state().pictures; await new Promise((go) => setTimeout(go, 1000)); return window.__bl.state().pictures > n; }));
  },
  async silent(page) {
    await page.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; });
    await open(page); if (!(await setOff(page))) return; await page.evaluate(() => window.__bl.autopilot(true)); await until(page, 'people talk in writing without any sound', () => !!document.querySelector('.sub')?.textContent, 240);
  },
  async phone() {
    const chrome = await chromium.launch({ channel: 'chrome', headless: true, args: gpuArgs }); try {
      const context = await chrome.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), page = await context.newPage(), cdp = await context.newCDPSession(page); page.on('pageerror', (e) => sure('no errors on the phone', false, String(e)));
      const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) }), tap = (sel) => page.locator(sel).first().tap({ timeout: 5000 }).catch((e) => sure(`${sel} can be tapped`, false, String(e).split('\n').find((l) => /intercepts|outside|not visible/.test(l))?.trim().slice(0, 300) ?? String(e).slice(0, 200)));
      await open(page); await page.waitForTimeout(300); await shot(page, 'phone-title'); await tap('.title .go'); if (!(await until(page, 'sets off', () => window.__bl.state().phase === 'driving' && window.__bl.state().settled && !document.querySelector('.time-card')))) return;
      await touch('touchStart', [195, 560]); await touch('touchMove', [195, 500]); await page.waitForTimeout(2500); const { mph } = await state(page); sure('one thumb drives', Math.abs(mph) > 3, mph); await shot(page, 'phone-tall'); await touch('touchEnd');
      await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(700); sure('turning it round changes the layout', (await page.evaluate(() => document.querySelector('.bl').dataset.layout)) === 'wide'); await touch('touchStart', [150, 280], [790, 330]); await page.waitForTimeout(700); await shot(page, 'phone-wide'); await touch('touchEnd');
      await tap('.pause-button'); await page.waitForTimeout(500); sure('the pause button stops the clock', (await state(page)).paused); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(500); await shot(page, 'phone-pause'); await tap('.title-more .word'); await page.waitForTimeout(600); await shot(page, 'phone-settings');
      await page.setViewportSize({ width: 844, height: 390 });
      for (const hand of ['left', 'right']) { await page.evaluate((thumbs) => { const s = window.__bl.session.o.ui.state.settings; s.value = { ...s.peek(), thumbs }; window.__bl.session.o.ui.close(); }, hand); await page.waitForTimeout(500); await touch('touchStart', [420, 250]); await page.waitForTimeout(400); const x = await page.evaluate(() => { const b = document.querySelector('.bl-touch [aria-label="Horn"]').getBoundingClientRect(); return b.width ? (b.left + b.width / 2) / innerWidth : null; }); sure(`the buttons are on the ${hand} for the ${hand} hand`, x !== null && (hand === 'left' ? x < 0.5 : x > 0.5), x); await touch('touchEnd'); await page.waitForTimeout(200); await tap('.pause-button'); await page.waitForTimeout(400); }
    } finally { await chrome.close(); }
  },
};
try {
  for (const [name, scene] of Object.entries(SCENES)) {
    if (only && !only.split(',').includes(name)) continue; console.log(name);
    if (name === 'phone') { try { await scene(); } catch (e) { sure('finishes', false, String(e).slice(0, 400)); } continue; }
    await withChrome({ width: 1200, height: 780, log: (t) => { if (!/ERR_INTERNET_DISCONNECTED|Could not load|Failed to fetch|missing|No radio|AudioContext|aborted|parallel_shader|no canvas|GL_INVALID|No sound|at .*http/.test(t)) console.log(t.slice(0, 300)); } }, async (page, { browser }) => { page.on('pageerror', () => { bad++; }); try { await scene(page, browser); } catch (e) { sure('finishes', false, String(e).slice(0, 400)); } });
  }
} finally { await server?.stop(); }
console.log(bad ? `${bad} wrong` : 'all right'); process.exit(bad ? 1 : 0);
