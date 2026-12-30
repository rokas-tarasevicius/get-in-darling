/** The things screens are made of: enamel plates, red digits, the roof light, key caps. */
import type { ComponentChildren, JSX, RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useUi } from './core';
import { oldPostcode } from './format';
import { Icon, PadArm } from './icons';
import { keyName, padName, type Action } from './settings';

/** A London street name plate. `code` is the red postcode, `over` the borough above the name. */
export function Plate({ name, code, over, class: c }: { name: string; code?: string; over?: string; class?: string }): JSX.Element {
  const n = name.length, fit = n > 25 ? 'x-long' : n > 17 ? 'long' : '';
  return <span class={`plate ${fit} ${c ?? ''}`}>{over ? <small>{over}</small> : null}<b>{name}{code ? <i>{oldPostcode(code)}</i> : null}</b></span>;
}

/** Seven-segment digits with the unlit segments just visible behind. */
export function Led({ text, ghost, class: c }: { text: string; ghost?: string; class?: string }): JSX.Element {
  return <span class={`led ${c ?? ''}`}><span class="led-off" aria-hidden="true">{ghost ?? text.replace(/[0-9]/g, '8')}</span><span class="led-on">{text}</span></span>;
}

/** The orange box on the roof. */
export function RoofLight({ words = 'TAXI', on, class: c }: { words?: string; on: boolean; class?: string }): JSX.Element {
  return <span class={`roof ${on ? 'on' : ''} ${c ?? ''}`}><span class="roof-lens"><span class="roof-words">{words}</span></span></span>;
}

let printed: ReadonlyMap<string, string> | undefined;
if (typeof navigator !== 'undefined') (navigator as { keyboard?: { getLayoutMap?(): Promise<ReadonlyMap<string, string>> } }).keyboard?.getLayoutMap?.().then((m) => { printed = m; }, () => undefined);
export const nameOfKey = (code: string): string => keyName(code, printed);

/** The control for an action, as whatever the player is holding calls it. Nothing at all on a phone. */
export function Cap({ action }: { action: Action }): JSX.Element | null {
  const ui = useUi(), device = ui.device.value, s = ui.state.settings.value;
  if (device === 'touch') return null;
  if (device === 'pad') {
    const b = s.pads[action]?.[0]; if (!b) return null;
    const arm = { b12: 'up', b15: 'right', b13: 'down', b14: 'left' } as const;
    return b in arm ? <PadArm way={arm[b as keyof typeof arm]} /> : <kbd class="cap pad">{padName(b, s.pads)}</kbd>;
  }
  return <kbd class="cap">{nameOfKey(s.keys[action]?.[0] ?? '')}</kbd>;
}

/** Any button in a menu. Mouse over takes the highlight, so there is only ever one. */
export function Press({ onPress, children, class: c, first, disabled, label, adjust, upright, role, ...rest }: { role?: 'tab' | 'slider'; onPress?: (byHand: boolean) => void; children: ComponentChildren; class?: string; first?: boolean; disabled?: boolean; label?: string; /** Left and right change it, or up and down if it is `upright`. */ adjust?: (by: 1 | -1) => void; upright?: boolean } & Record<`data-${string}` | `aria-${string}`, string | number | boolean | undefined>): JSX.Element {
  const ui = useUi(), el = useRef<HTMLButtonElement>(null), latest = useRef(adjust); latest.current = adjust;
  useLayoutEffect(() => { const e = el.current; if (!e || !adjust) return; const f = (x: Event): void => latest.current?.((x as CustomEvent<1 | -1>).detail); e.addEventListener('adjust', f); return () => e.removeEventListener('adjust', f); }, [!!adjust]);
  return <button ref={el} type="button" role={role} class={`press ${c ?? ''}`} disabled={disabled} aria-label={label} data-first={first ? '' : undefined} data-adjust={adjust ? (upright ? 'y' : '') : undefined} {...rest}
    onPointerMove={(e) => { if (e.pointerType === 'mouse' && !disabled && document.activeElement !== e.currentTarget) e.currentTarget.focus({ preventScroll: true }); }}
    onClick={(e) => { if (!onPress) return; ui.actions.noise('pick'); onPress(e.detail > 0); }}>{children}</button>;
}

/** Everything on one screen or sheet. Arrow keys stay inside it; Escape, B or the corner button leave it. */
export function Scope({ children, class: c, onBack, onTurn, inert }: { inert?: boolean; children: ComponentChildren; class?: string; /** Leave out for a sheet: closing it is the default. */ onBack?: () => void; /** Shoulder buttons, Q and E. */ onTurn?: (by: 1 | -1) => void }): JSX.Element {
  const el = useRef<HTMLDivElement>(null), latest = useRef({ onBack, onTurn }); latest.current = { onBack, onTurn };
  useEffect(() => { const e = el.current!, back = (x: Event): void => { if (latest.current.onBack) { x.preventDefault(); latest.current.onBack(); } }, turn = (x: Event): void => latest.current.onTurn?.((x as CustomEvent<1 | -1>).detail); e.addEventListener('back', back); e.addEventListener('turn', turn); return () => { e.removeEventListener('back', back); e.removeEventListener('turn', turn); }; }, []);
  return <div class={`scope ${c ?? ''}`} data-scope inert={inert} ref={el as RefObject<HTMLDivElement>}>{children}</div>;
}

/** The whole screen for the street. Nothing at all where the browser cannot do it, which is every iPhone. */
export function FullScreen({ class: c }: { class: string }): JSX.Element | null {
  const [on, setOn] = useState(!!document.fullscreenElement), [no, setNo] = useState(false);
  useEffect(() => { const f = (): void => { setOn(!!document.fullscreenElement); setNo(false); }; document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  if (!document.fullscreenEnabled) return null;
  return <Press class={c} onPress={() => void (on ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => setNo(true))}>{no ? 'The browser wants a key, a click or a finger for that' : on ? 'Leave full screen' : 'Fill the whole screen'}</Press>;
}

/** Back, in the corner, the same everywhere. */
export function Back({ onPress, words = 'Back' }: { onPress?: () => void; words?: string }): JSX.Element {
  const ui = useUi();
  return <Press class="back-button" onPress={onPress ?? (() => ui.close())} label={words}><Icon name="back" /><span>{words}</span>{ui.device.value === 'keys' ? <kbd class="cap">Esc</kbd> : ui.device.value === 'pad' ? <kbd class="cap pad">{padName('b1')}</kbd> : null}</Press>;
}

/** The number on the back of every cab, black on white. */
export function LicencePlate({ number, top, bottom, seats = 5 }: { number: string; top: string; bottom: string; seats?: number }): JSX.Element {
  return <span class="licence"><span class="licence-main"><small>{top}</small><b>{number}</b><small>{bottom}</small></span><span class="licence-side"><small>Licensed to carry</small><b>{seats}</b><small>persons</small></span></span>;
}
