/** What every part of the interface can reach: state, actions, what the player is holding, and the per-frame call. */
import { signal, type Signal } from '@preact/signals';
import { createContext } from 'preact';
import { useContext, useLayoutEffect, useRef } from 'preact/hooks';
import type { Atlas } from './map/atlas';
import type { Ejector } from './hud/out';
import type { Live, Sheet, SimLike, TouchState, UiActions, UiState } from './state';

/** The last thing the player touched decides what the prompts say. A mouse counts as `keys`. */
export type Device = 'keys' | 'pad' | 'touch';
/** `desk` is anything with room; `wide` and `tall` are a phone on its side and upright. */
export type Layout = 'desk' | 'wide' | 'tall';
export type FrameFn = (dt: number, sim: SimLike | null, live: Live) => void;

export interface Core {
  state: UiState; actions: UiActions; root: HTMLElement;
  device: Signal<Device>; layout: Signal<Layout>;
  /** Called once per drawn frame, in order of mounting. Write to the DOM only when a value really changed. */ frames: Set<FrameFn>; /** Seconds since the last frame, also while the game stands still. */ real: number;
  sim: SimLike | null; atlas: Atlas | null;
  touch: TouchState; mirror: { x: number; y: number; width: number; height: number; alpha: number };
  /** Whether somebody is being told to get out. */ out: Ejector;
  /** Set by the answers on screen: pick row n, from 0. */ answer: ((n: number, down: boolean) => void) | null;
  /** While a control is being remapped it gets the next key or button before anything else does. */ capture: ((code: string) => void) | null;
  /** The map and the camera take keys and pad buttons before the highlight does. True keeps one for them. Escape and B always leave. */ grab: ((code: string, down: boolean) => boolean) | null;
  open(sheet: Sheet): void; /** Closes the top sheet, or all of them. */ close(all?: boolean): void;
}
export const Ctx = createContext<Core>(null as unknown as Core);
export const useUi = (): Core => useContext(Ctx);

export function useFrame(fn: FrameFn): void {
  const ui = useUi(), latest = useRef(fn); latest.current = fn;
  useLayoutEffect(() => { const f: FrameFn = (dt, sim, live) => latest.current(dt, sim, live); ui.frames.add(f); return () => void ui.frames.delete(f); }, []);
}

export function deviceSignal(): Signal<Device> { return signal<Device>(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches ? 'touch' : 'keys'); }
export const layoutFor = (w: number, h: number): Layout => (h > w && w < 640 ? 'tall' : h < 520 ? 'wide' : 'desk');
/** Root font size in pixels. Everything is sized in rem, so this is the one place the interface scales. */
export function scaleFor(w: number, h: number, layout: Layout, wish = 1): number {
  const base = layout === 'desk' ? 16 * Math.min(w / 1512, h / 982) ** 0.8 : layout === 'wide' ? 15 * (h / 390) ** 0.8 : 16 * (w / 390) ** 0.8;
  const usual = Math.min(layout === 'desk' ? 34 : 19, Math.max(12.5, base));
  // Bigger is only better as long as it all still fits: the hut needs 72 by 47 rem, a phone what it has got.
  const most = layout === 'desk' ? Math.min(w / 72, h / 47) : layout === 'wide' ? h / 24.5 : w / 21;
  return Math.round((wish > 1 ? Math.max(usual, Math.min(usual * wish, most)) : usual * wish) * 100) / 100;
}
/** Keeps the screen lit while somebody drives: hands on a gamepad, or a long story from the back, do not count as being there. */
export function screenLight(): (on: boolean) => void {
  let lock: WakeLockSentinel | null = null, want = false, asking = false;
  return (on) => {
    want = on; if (!on) { void lock?.release().catch(() => undefined); lock = null; return; }
    const { wakeLock } = navigator as Partial<Navigator>; if (lock || asking || !wakeLock) return; asking = true;
    wakeLock.request('screen').then((l) => { asking = false; if (!want) return void l.release().catch(() => undefined); lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); }, () => { asking = false; /* Not allowed, or the battery is low. */ });
  };
}
export const vibrate = (ui: Core, ms: number): void => { if (ui.device.peek() === 'touch' && ui.state.settings.peek().buzz) try { navigator.vibrate?.(ms); } catch { /* not allowed here */ } };
