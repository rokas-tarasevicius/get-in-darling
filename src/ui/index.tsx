/**
 * The interface, drawn over the 3D canvas.
 *
 *   const ui = mountUi(document.getElementById('ui')!, { actions });
 *   ui.setMap(map);
 *   ui.state.job.value = ...            // whenever something changes
 *   ui.slip({ kind: 'tip', ... });      // when something small happens
 *   ui.frame(dt, sim, live);            // once per drawn frame, on every screen
 *   const m = ui.mirror();              // then draw the back-seat picture there
 */
import { effect } from '@preact/signals';
import { render, type JSX } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import type { SimMap } from '../contracts';
import { signal } from '@preact/signals';
import { Ctx, deviceSignal, layoutFor, scaleFor, screenLight, useUi, type Core, type Device } from './core';
import { Hud } from './hud/Hud';
import { Ejector } from './hud/out';
import { iconUrl } from './icons';
import { applyMaterials } from './materials';
import { Title } from './title/Title';
import { Receipt } from './screens/Receipt';
import { RunWall } from './screens/RunWall';
import { Hut } from './screens/Hut';
import { Arch } from './screens/Arch';
import { JanuaryPage } from './screens/LastNight';
import { Year } from './screens/Year';
import { Cruise } from './screens/Cruise';
import { Tonight, TonightResult } from './screens/Tonight';
import { TimeCard } from './screens/TimeCard';
import { Pause } from './screens/Pause';
import { Saves } from './screens/Saves';
import { Settings as SettingsForm } from './screens/Settings';
import { Photographers } from './screens/Photographers';
import { Credits } from './screens/Credits';
import { MapScreen } from './map/MapScreen';
import { Photo } from './photo/Photo';
import { PadMoves, focusFirst, inHand, move, moveForKey, scopeOf, type Move } from './nav';
import { SETTINGS_KEY, keepSettings, meetPad, readSettings, type Action, type Settings } from './settings';
import { createUiState, type Live, type Sheet, type SimLike, type Slip, type TouchState, type UiActions, type UiState } from './state';
import './styles/base.css';
import './styles/hud.css';
import './styles/talk.css';
import './styles/title.css';
import './styles/paper.css';
import './styles/map.css';
import './styles/hut.css';
import './styles/modes.css';
import './styles/photo.css';
import './styles/touch.css';

export type { UiState, UiActions, Live, Slip, SimLike, TouchState } from './state';
export type { Settings } from './settings';

export interface Ui {
  readonly state: UiState;
  /** Call once per drawn frame, after the sim has ticked, with 0 for `dt` while the game stands still. */
  frame(dt: number, sim: SimLike | null, live: Live): void;
  /** A small notice: tip, fine, something left in the back. */ slip(s: Slip): void;
  /** Where the back-seat picture goes, in CSS pixels, or null while the mirror is out of sight. It slides, so ask every frame. */
  mirror(): { x: number; y: number; width: number; height: number } | null;
  /** Thumb controls on a phone, to merge into the cab's input. */ readonly touch: TouchState;
  /** A menu has the keys: do not steer. */ readonly busy: boolean;
  open(sheet: Sheet): void; close(): void;
  setMap(map: SimMap): void; dispose(): void;
}
/** Nobody is put out of a moving cab. */ const STOP = 'Stop first';
const NOTHING: Live = { answerIn: null, markers: [] };

export function mountUi(host: HTMLElement, o: { actions: UiActions; settings?: Settings }): Ui {
  const root = document.createElement('div'); root.className = 'bl'; host.append(root);
  const query = new URLSearchParams(location.search), bare = query.get('hud') === '0';
  const preferences = o.settings ?? readSettings();
  const initial = query.has('quiet') ? { ...preferences, quiet: query.get('quiet') === '1' } : preferences;
  const state = createUiState(initial), device = deviceSignal(), layout = signal(layoutFor(innerWidth, innerHeight));
  const page = document.documentElement, usual = parseFloat(getComputedStyle(page).fontSize) / 16 || 1; let slips = 0, seen = 0, pads = false; const padMoves = new PadMoves(), off: (() => void)[] = [];
  // The thumb controls are siblings of the game, outside the UI tree.
  off.push(effect(() => {
    page.toggleAttribute('data-bare', bare || state.sheets.value.includes('photo'));
  }), () => page.removeAttribute('data-bare'));
  const core: Core = {
    state, actions: o.actions, root, device, layout, frames: new Set(), real: 1 / 60, sim: null, atlas: null, out: new Ejector(), answer: null, capture: null, grab: null,
    touch: { active: false, throttle: 0, brake: 0, steer: 0, handbrake: false, savoy: false, horn: false, light: 0, view: 0 }, mirror: { x: 0, y: 0, width: 0, height: 0, alpha: 0 },
    open(sheet) { const all = state.sheets.peek(); if (all.includes(sheet)) return; if (!all.length) o.actions.pause(true); state.sheets.value = [...all, sheet]; o.actions.noise('open'); },
    close(every) { const all = state.sheets.peek(); if (!all.length) return; state.sheets.value = every ? [] : all.slice(0, -1); o.actions.noise('close'); if (!state.sheets.peek().length) { o.actions.pause(false); (document.activeElement as HTMLElement | null)?.blur?.(); } },
  };
  const busy = (): boolean => state.sheets.peek().length > 0 || state.screen.peek() !== 'drive';
  const listen = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions): void => { addEventListener(k, f, opts); off.push(() => removeEventListener(k, f, opts)); };

  const fit = (): void => { const l = layoutFor(innerWidth, innerHeight); layout.value = l; root.dataset.layout = l; page.style.fontSize = `${scaleFor(innerWidth, innerHeight, l, state.settings.peek().scale) * usual}px`; };
  off.push(effect(() => { const s = state.settings.value; root.dataset.motion = s.reducedMotion ? 'reduced' : 'full'; root.dataset.text = s.textSize; root.dataset.colours = s.colours; root.dataset.thumbs = s.thumbs; root.style.setProperty('--backing', String(s.backing)); fit(); }));
  off.push(effect(() => { root.dataset.device = device.value; }));
  const lamp = screenLight(); off.push(effect(() => lamp(state.screen.value === 'drive' && !state.sheets.value.length)), () => lamp(false));
  listen('resize', fit);
  // Calls and app switches can take focus without hiding the document.
  const interrupted = (): void => {
    if (!state.sheets.peek().length && ['drive', 'hut'].includes(state.screen.peek())) core.open('pause');
  };
  listen('blur', interrupted);
  const visibility = (): void => { if (document.hidden) interrupted(); };
  document.addEventListener('visibilitychange', visibility);
  // Esc leaves the full screen before anybody here hears it, and whoever pressed it wanted to stop.
  const smaller = (): void => { if (!document.fullscreenElement) interrupted(); };
  document.addEventListener('fullscreenchange', smaller); off.push(() => document.removeEventListener('fullscreenchange', smaller));
  off.push(() => document.removeEventListener('visibilitychange', visibility));

  // The thumb controls are drawn outside this tree and borrow these.
  for (const name of ['savoy', 'brake', 'horn', 'view'] as const) page.style.setProperty(`--icon-${name}`, iconUrl(name));

  const setDevice = (d: Device): void => { if (device.peek() !== d) device.value = d; };
  const back = (): void => { const e = scopeOf(root); if (e?.dispatchEvent(new CustomEvent('back', { cancelable: true })) ?? true) if (state.sheets.peek().length) core.close(); };
  /** A card on the windscreen (`src/app/trouble.ts`) lies over everything. It hears the keyboard by itself; a pad works it from here. */
  const lit = (): void => { const e = scopeOf(root); if (e && busy() && !core.grab && device.peek() !== 'touch') focusFirst(e); };
  const card = (): HTMLElement | null => document.querySelector<HTMLElement>('.bl.trouble');
  const deal = (e: HTMLElement, m: Move): void => { const all = [...e.querySelectorAll('button')], at = all.indexOf(document.activeElement as HTMLButtonElement); if (m === 'ok') (all[at] ?? all[0])?.click(); else if (all.length && (m === 'up' || m === 'left')) all[(Math.max(at, 0) + all.length - 1) % all.length].focus(); else if (all.length && (m === 'down' || m === 'right')) all[(at + 1) % all.length].focus(); };
  const go = (m: Move): void => { const e = card(); if (e) return deal(e, m); move(root, m, back, (by) => scopeOf(root)?.dispatchEvent(new CustomEvent('turn', { detail: by }))); };
  const asked = (): boolean => core.answer !== null && !state.sheets.peek().length;
  const act = (a: Action): void => {
    if (a === 'heat') o.actions.heat?.(); else if (a.startsWith('answer')) core.answer?.(Number(a.slice(6)) - 1, true); else if (a === 'pause' || a === 'map' || a === 'photo') core.open(a); else if (a === 'later' && state.can.peek().skip) o.actions.skip?.(); else if (a === 'out') { const can = state.can.peek(); if (can.throwOut) { if (core.out.press()) o.actions.throwOut?.(); } else if (can.stopFirst && !state.slips.peek().some((x) => x.kind === 'note' && x.text === STOP)) ui.slip({ kind: 'note', text: STOP }); } else if (a === 'radio') o.actions.tune?.('next');
  };
  /** The same button that opened a map, a photo or the pause shuts it again. */
  const shuts = (code: string, by: 'keys' | 'pads'): boolean => { const top = state.sheets.peek().at(-1); return (top === 'map' || top === 'pause' || top === 'photo') && state.settings.peek()[by][top].includes(code); };
  window.addEventListener('card-gone', lit); off.push(() => window.removeEventListener('card-gone', lit));
  let up = false;
  const ANSWERS: Action[] = ['answer1', 'answer2', 'answer3', 'answer4'], DRIVING: Action[] = ['heat', 'pause', 'map', 'photo', 'later', 'out', 'radio'];
  listen('keydown', (e) => {
    if (card()) return;
    // Ctrl by itself is an answer too, if a wrong one. Ctrl and R is still the browser's.
    if (core.capture && (!(e.metaKey || e.ctrlKey) || /^(Control|Meta|OS)/.test(e.code))) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) core.capture(e.code); return; }
    if (e.metaKey || e.ctrlKey || (e.target instanceof HTMLTextAreaElement && e.code !== 'Escape')) return; setDevice('keys');
    const keys = state.settings.peek().keys;
    // Answers have their own keys wherever people talk.
    if (asked()) for (const a of ANSWERS) if (keys[a].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) act(a); return; }
    if (e.code !== 'Escape' && core.grab?.(e.code, true)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (busy()) {
      if (e.code !== 'Escape' && shuts(e.code, 'keys')) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) core.close(); return; }
      if (e.code === 'Tab') {
        const scope = scopeOf(root);
        const items = scope && [...scope.querySelectorAll<HTMLElement>('button:enabled, a[href], [tabindex="0"], textarea')].filter((item) => item.tabIndex >= 0 && item.offsetParent && !item.closest('[inert]'));
        if (items?.length) {
          e.preventDefault();
          const from = items.indexOf(document.activeElement as HTMLElement);
          items[(Math.max(from, e.shiftKey ? 0 : -1) + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
        }
        return;
      }
      const m = moveForKey(e.code); if (!m) return; e.preventDefault(); e.stopImmediatePropagation(); if (!(e.repeat && (m === 'ok' || m === 'back'))) go(m); return;
    }
    if (e.repeat) return; if (/^(Numpad)?Enter$/.test(e.code) && state.talk.peek().line && !Object.values(keys).some((all) => all.includes(e.code))) { e.preventDefault(); o.actions.hurry?.(); return; }
    for (const a of DRIVING) if (keys[a].includes(e.code)) { e.preventDefault(); act(a); return; }
    if (e.code === 'Escape') { e.preventDefault(); act('pause'); } // whatever else it has been given to: there is always a way to stop
  }, { capture: true });
  listen('keyup', (e) => {
    if (core.answer) ANSWERS.forEach((a, n) => { if (state.settings.peek().keys[a].includes(e.code)) core.answer?.(n, false); });
    if (state.settings.peek().keys.out.includes(e.code)) core.out.release();
    if (core.grab?.(e.code, false)) e.stopImmediatePropagation();
  }, { capture: true });
  listen('pointerdown', (e) => setDevice(e.pointerType === 'touch' ? 'touch' : 'keys'), { capture: true });
  listen('gamepadconnected', () => { pads = true; }); try { pads = (navigator.getGamepads?.() ?? []).some(Boolean); } catch { /* Not allowed to ask here. */ }
  // The batteries always go in the middle of Hyde Park Corner.
  listen('gamepaddisconnected', (e) => { if (device.peek() !== 'pad' || (padMoves.pad && padMoves.pad.index !== e.gamepad?.index)) return; setDevice('keys'); interrupted(); });
  // Changed in another tab: the same driver, so the same seat.
  if (!o.settings && !bare && !query.has('quiet')) listen('storage', (e) => { if (e.key === SETTINGS_KEY && e.newValue) { const now = readSettings(); if (JSON.stringify(now) !== JSON.stringify(state.settings.peek())) state.settings.value = now; } });

  const frame = (dt: number, sim: SimLike | null, live: Live): void => {
    const now = performance.now(); core.real = Math.min(0.1, Math.max(0.001, (now - seen) / 1000)); seen = now; core.sim = sim;
    if (!state.can.peek().throwOut || busy()) core.out.drop(); else if (core.out.tick(core.real)) o.actions.throwOut?.();
    for (const f of core.frames) f(dt, sim, live);
    if (pads && state.settings.peek().pads.heat.includes('a3-')) {
      const y = inHand.sticks[3] ?? 0;
      if (!up && y < -.85) { up = true; if (!busy()) act('heat'); }
      if (y > -.45) up = false;
    }
    // Capturing A or B consumes that press even if the binding dialog closes inside poll().
    const capturing = !!core.capture;
    if (pads && padMoves.poll(core.real, (m) => { if (card()) return go(m); if (busy() && !capturing && (!asked() || m === 'back') && (!core.grab || m === 'back')) go(m); }, (b, down) => {
      if (card()) return;
      const code = `b${b}`, p = state.settings.peek().pads;
      if (!down) {
        if (core.answer) ANSWERS.forEach((a, n) => { if (p[a].includes(code)) core.answer?.(n, false); });
        if (p.out.includes(code)) core.out.release();
        return void core.grab?.(code, false);
      }
      if (core.capture) return core.capture(code);
      if (b !== 1 && core.grab?.(code, true)) return;
      if (asked()) for (const a of ANSWERS) if (p[a].includes(code)) return act(a);
      if (busy()) { if (b === 9 && !state.sheets.peek().length && state.screen.peek() === 'hut') core.open('pause'); else if (shuts(code, 'pads') && b !== 1) core.close(); return; } for (const a of DRIVING) if (p[a].includes(code)) return act(a);
      if (b === 9 && !Object.values(p).some((all) => all.includes(code))) act('pause');
    })) { if (padMoves.pad) meetPad(padMoves.pad.id); setDevice('pad'); }
  };
  // Before the game's own loop is running, menus still need a heartbeat.
  let raf = 0; const idle = (t: number): void => { raf = requestAnimationFrame(idle); if (t - seen > 90) frame(0, core.sim, NOTHING); }; raf = requestAnimationFrame(idle);

  render(<Ctx.Provider value={core}><App /></Ctx.Provider>, root);
  // Paper, bricks and chalk are on none of the first pages. Whoever builds the street has this thread to himself until it stands, or until somebody opens a sheet that is made of them.
  let worn = false; const wear = (): void => { if (worn) return; worn = true; const steps = applyMaterials(root), step = (): void => { if (!steps.next().done) quiet(step); }; step(); }, quiet = (f: () => void): void => { 'requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 400 }) : setTimeout(f, 60); };
  off.push(effect(() => { const made = state.loading.value.ready || state.sheets.value.length > 0 || !['title', 'drive'].includes(state.screen.value); if (made) wear(); }));

  let kept = initial, temporaryQuiet = query.has('quiet');
  off.push(effect(() => {
    const s = state.settings.value;
    if (s === kept) return;
    // URL-only switches must not change the next player's view or sound.
    const save = { ...s };
    if (bare) save.hud = preferences.hud;
    if (s.quiet !== kept.quiet) temporaryQuiet = false;
    if (temporaryQuiet) save.quiet = preferences.quiet;
    kept = s;
    keepSettings(save);
    o.actions.settings(s);
  }));
  const ui: Ui = {
    state, frame, touch: core.touch, get busy() { return busy(); },
    slip(s) { if (bare || state.sheets.peek().includes('photo')) return; state.slips.value = [...state.slips.peek().slice(-5), { ...s, key: ++slips }]; o.actions.noise('slip'); },
    mirror: () => (!bare && !state.sheets.peek().includes('photo') && core.mirror.alpha > 0 ? core.mirror : null), open: core.open, close: () => core.close(true), setMap(map) { state.simMap.value = map; },
    dispose() { cancelAnimationFrame(raf); off.forEach((f) => f()); render(null, root); root.remove(); page.style.fontSize = ''; },
  };
  return ui;
}

/** What a screen reader calls them. */
const SHEET_NAMES: Record<Sheet, string> = { photographers: 'Photographers', leaf: 'The January page', wall: 'The run on the wall', pause: 'The clock is stopped', settings: 'Settings', saves: 'Saved cabs', credits: 'Credits', map: 'Map', photo: 'Take a photo' };
const SHEETS: Partial<Record<Sheet, () => JSX.Element | null>> = { photographers: Photographers, leaf: JanuaryPage, wall: RunWall, pause: Pause, settings: SettingsForm, saves: Saves, credits: Credits, map: MapScreen, photo: Photo };
function App(): JSX.Element {
  const ui = useUi(), screen = ui.state.screen.value, sheets = ui.state.sheets.value;
  // The map and the camera have the keys themselves, and nothing is highlighted there.
  useLayoutEffect(() => { if (ui.device.peek() === 'touch') return; if (ui.grab) { (document.activeElement as HTMLElement | null)?.blur?.(); return; } const scope = scopeOf(ui.root); if (scope) focusFirst(scope); }, [screen, sheets]);
  return <><div class="scene" inert={sheets.length > 0}>{screen === 'drive' && <Hud />}{screen === 'title' && <Title />}{screen === 'receipt' && <Receipt />}{screen === 'hut' && <Hut />}{screen === 'arch' && <Arch />}{screen === 'year' && <Year />}{screen === 'cruise' && <Cruise />}{screen === 'tonight' && <Tonight />}{screen === 'tonight-result' && <TonightResult />}<TimeCard /></div>
    {sheets.map((x, i) => { const S = SHEETS[x]; return S ? <div class="sheet" key={x} inert={i !== sheets.length - 1} role="dialog" aria-modal="true" aria-label={SHEET_NAMES[x]}><S /></div> : null; })}</>;
}
