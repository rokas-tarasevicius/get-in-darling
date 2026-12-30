/**
 * Moving around menus without a mouse. Arrow keys, D-pad and stick all become the same six moves; the highlight goes to the
 * nearest thing in that direction. A control that uses left and right itself (slider) or up and down (knob) says so with
 * `data-adjust` and gets an `adjust` event instead.
 */
import { Pads, type PadLike } from './input/gamepad';

export type Move = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'next' | 'prev';
const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"]),a[href]:not([tabindex="-1"]),[tabindex="0"]';

export const scopeOf = (root: HTMLElement): HTMLElement | null => { const all = root.querySelectorAll<HTMLElement>('[data-scope]'); return all.length ? all[all.length - 1] : null; };
const candidates = (scope: HTMLElement): HTMLElement[] => [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) => e.offsetParent !== null && !e.closest('[inert]'));

export function focusFirst(scope: HTMLElement): void {
  if (scope.contains(document.activeElement) && document.activeElement !== scope) return;
  const first = scope.querySelector<HTMLElement>('[data-first]:not([disabled])') ?? candidates(scope)[0];
  first?.focus({ preventScroll: true });
  first?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** Distance from one box to another going one way. Straight ahead comes first; anything off to the side starts a good way behind. */
export function cost(from: DOMRect, to: DOMRect, move: 'up' | 'down' | 'left' | 'right'): number {
  const flat = move === 'left' || move === 'right';
  const ahead = move === 'down' ? to.top - from.bottom : move === 'up' ? from.top - to.bottom : move === 'right' ? to.left - from.right : from.left - to.right;
  const centreAhead = move === 'down' ? to.top + to.height / 2 - from.top - from.height / 2 : move === 'up' ? from.top + from.height / 2 - to.top - to.height / 2 : move === 'right' ? to.left + to.width / 2 - from.left - from.width / 2 : from.left + from.width / 2 - to.left - to.width / 2;
  // Something that lies on top of where we are, like the answers over a whole screen that can be pressed.
  if (to.top >= from.top && to.bottom <= from.bottom && to.left >= from.left && to.right <= from.right) return centreAhead > 2 ? centreAhead : Infinity;
  if (centreAhead <= 2 || ahead < -Math.min(flat ? from.width : from.height, flat ? to.width : to.height) * 0.6) return Infinity;
  const side = flat ? Math.max(0, to.top - from.bottom, from.top - to.bottom) : Math.max(0, to.left - from.right, from.left - to.right);
  const off = flat ? Math.abs(to.top + to.height / 2 - from.top - from.height / 2) : Math.abs(to.left - from.left);
  return Math.max(0, ahead) + (side > 0 ? 300 + side * 3 : 0) + off * 0.18;
}

export function move(root: HTMLElement, m: Move, back: () => void, sideways?: (by: 1 | -1) => void): void {
  const scope = scopeOf(root); if (!scope) return;
  const at = scope.contains(document.activeElement) && document.activeElement !== scope ? (document.activeElement as HTMLElement) : null;
  if (m === 'back') return back();
  const page = scope.querySelector<HTMLElement>('[data-scroll]');
  if (page && (m === 'next' || m === 'prev' || ((at === page || at?.hasAttribute('data-read')) && (m === 'up' || m === 'down')))) {
    page.scrollTop += (m === 'up' || m === 'prev' ? -1 : 1) * page.clientHeight * (m === 'up' || m === 'down' ? .24 : .85);
    // Retain a visible highlight when the original button has scrolled out of sight.
    const first = page.querySelector<HTMLElement>('[data-read]');
    (page.scrollTop === 0 && first ? first : page).focus({ preventScroll: true });
    return;
  }
  if (page && at && page.contains(at) && (m === 'left' || m === 'right')) {
    // The links are set in columns and wrap at different heights. Walk them in reading order.
    const items = candidates(page);
    if (items.length) {
      const i = items.indexOf(at);
      const item = items[i === -1 ? (m === 'left' ? items.length - 1 : 0) : (i + (m === 'left' ? -1 : 1) + items.length) % items.length];
      item.focus({ preventScroll: true }); item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      return;
    }
  }
  if (m === 'next' || m === 'prev') return sideways?.(m === 'next' ? 1 : -1);
  if (!at) return focusFirst(scope);
  if (m === 'ok') { at.click(); return; }
  // Things in a column are changed with left and right; things in a row (`data-adjust="y"`) with up and down.
  const turns = at.getAttribute('data-adjust'), by = turns === 'y' ? { up: 1, down: -1, left: 0, right: 0 }[m] : { up: 0, down: 0, left: -1, right: 1 }[m];
  if (turns !== null && by) { at.dispatchEvent(new CustomEvent('adjust', { detail: by })); return; }
  const from = at.getBoundingClientRect(); let best: HTMLElement | null = null, least = Infinity;
  for (const e of candidates(scope)) { if (e === at) continue; const c = cost(from, e.getBoundingClientRect(), m); if (c < least) { least = c; best = e; } }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}

const KEY_MOVES: Record<string, Move> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'back', Backspace: 'back', PageDown: 'next', PageUp: 'prev', KeyE: 'next', KeyQ: 'prev' };
export const moveForKey = (code: string): Move | undefined => KEY_MOVES[code];

/** The pad that was used last, as every pad ought to be: buttons 0 to 1, sticks left x, left y, right x, right y with down positive. The map and the camera read it. */
export const inHand: { buttons: readonly number[]; sticks: readonly number[] } = { buttons: [], sticks: [0, 0, 0, 0] };
const readPads = (): readonly (PadLike | null)[] => { try { return navigator.getGamepads?.() ?? []; } catch { return []; } };

/** Turns a gamepad into moves, with a pause and then a steady repeat while a direction is held. */
export class PadMoves {
  private held: Move | null = null; private wait = 0; private down = new Set<number>(); private readonly pads = new Pads();
  constructor(private readonly read: () => readonly (PadLike | null)[] = readPads) {}
  /** The pad in use, or null if there is none. */ get pad(): PadLike | null { return this.pads.pad; }
  /** True if the player did something with it. */
  poll(dt: number, on: (m: Move) => void, /** Also hears a button come up, with `down` false. */ onButton: (b: number, down: boolean) => void): boolean {
    const { pads } = this; pads.poll(this.read(), 0.12); Object.assign(inHand, { buttons: pads.buttons, sticks: pads.sticks });
    const now = new Set([...pads.held()].map((code) => Number(code.slice(3)))), [x, y] = pads.sticks; let used = Math.abs(x) > 0.3 || Math.abs(y) > 0.3;
    const dir: Move | null = now.has(12) || y < -0.6 ? 'up' : now.has(13) || y > 0.6 ? 'down' : now.has(14) || x < -0.6 ? 'left' : now.has(15) || x > 0.6 ? 'right' : null;
    if (dir !== this.held) { this.held = dir; this.wait = 0.38; if (dir) { on(dir); used = true; } } else if (dir && (this.wait -= dt) <= 0) { this.wait = 0.11; on(dir); }
    for (const i of now) if (!this.down.has(i)) { this.down.add(i); used = true; onButton(i, true); if (i === 0) on('ok'); else if (i === 1) on('back'); else if (i === 5) on('next'); else if (i === 4) on('prev'); }
    for (const i of this.down) if (!now.has(i)) { this.down.delete(i); onButton(i, false); }
    return used;
  }
}
