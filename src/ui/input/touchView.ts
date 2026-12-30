import type { CabFittings } from '../../contracts';
import { EXTRAS } from './equipment';
import { ACTION_NAMES, type Action } from './bindings';
import { TRAVEL, type Fingers, type TouchLayout } from './touch';

/** One control: its size, and how far in it sits from the safe edges of the screen, in CSS pixels. `centre` puts its middle that far right of the middle of the screen, `middle` its top that far below it. */
export interface Spot { action: Action; face: string; w: number; h: number; left?: number; right?: number; centre?: number; top?: number; bottom?: number; middle?: number }

const spot = (action: Action, face: string, w: number, h: number, at: Partial<Spot>): Spot => ({ action, face, w, h, ...at });
const HANDBRAKE = 'Hand\u00adbrake'; // breaks in two where it does not fit
const small = (at: (i: number) => Partial<Spot>): Spot[] => [spot('light', 'Taxi', 52, 48, at(0)), spot('camera', 'View', 52, 48, at(1)), spot('map', 'Map', 52, 48, at(2)), spot('pause', 'Pause', 52, 48, at(3))];

/**
 * Where every control goes. Two-handed, the buttons fan out around a right thumb on the pedals. One-handed, they sit in a row under the thumb that is
 * driving, and the small ones climb the edge on its side, because the top of a tall phone is out of its reach.
 */
export function spots(layout: TouchLayout, upright: boolean, side: 'left' | 'right'): Spot[] {
  const extras = EXTRAS.map((a, i) => spot(a, ['Mirror', 'Lights', 'Brass', 'Jump'][i], 50, 50, upright
    ? { [layout === 'two-handed' || side === 'right' ? 'left' : 'right']: 10, middle: 36 - i * 56 }
    : { [layout === 'two-handed' || side === 'right' ? 'left' : 'right']: 12 + (i % 2) * 58, top: 12 + Math.floor(i / 2) * 58 }));
  if (layout === 'two-handed') return [...extras,
    spot('accelerate', 'Go', 76, 108, { right: 16, bottom: 16 }), spot('brake', 'Brake', 76, 88, { right: 104, bottom: 16 }), spot('savoy', 'Savoy', 68, 68, { right: 20, bottom: 136 }), spot('handbrake', HANDBRAKE, 64, 64, { right: 104, bottom: 116 }),
    spot('horn', 'Horn', 60, 60, upright ? { right: 106, bottom: 192 } : { right: 192, bottom: 56 }), spot('boost', 'Boost', 60, 60, upright ? { right: 24, bottom: 216 } : { right: 180, bottom: 128 }), ...small((i) => ({ right: 192 - i * 60, top: 12 })),
  ];
  const x = (centre: number, edge: number): Partial<Spot> => (upright ? { centre } : { [side]: edge });
  return [
    ...extras, spot('savoy', 'Savoy', 72, 72, { ...x(0, 16), bottom: 16 }), spot('handbrake', HANDBRAKE, 64, 64, { ...x(-84, 100), bottom: 20 }), spot('horn', 'Horn', 64, 64, { ...x(84, 176), bottom: 20 }), spot('boost', 'Boost', 60, 60, { ...x(84, 16), bottom: 100 }),
    ...small((i) => (upright ? { [side]: 12, middle: -22 - i * 56 } : { [side]: 192 - i * 60, top: 12 })),
  ];
}

/** How far beside a control a thumb may land and still have meant it, in CSS pixels: nobody looks at their thumbs while driving. Where it could be either, a pedal is given this much of a start. */
const MISS = 28, DOUBT = 8;
/** The controls a thumb finds without looking. */
const BLIND = ['accelerate', 'brake', 'savoy', 'handbrake', 'horn', 'boost'] as const;
const KNOB = 56, RING = 2 * TRAVEL + KNOB;
const inset = (edge: string, px: number): string => `calc(env(safe-area-inset-${edge},0px) + ${px}px)`;
const HINTS = { 'two-handed': 'Slide to steer', 'one-handed': 'Hold to drive, slide to steer. Up to go faster, down to brake.' };
const CSS = `
.bl-touch{position:fixed;inset:0;pointer-events:none;color:#fff;font:600 11px/1.2 system-ui,sans-serif;text-align:center;text-shadow:0 0 3px #000;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.bl-touch button{position:absolute;box-sizing:border-box;margin:0;padding:2px;border:2px solid rgba(255,255,255,.6);border-radius:50%;background:rgba(11,13,16,.45);color:inherit;font:inherit;text-shadow:inherit;opacity:.75;pointer-events:auto;touch-action:none}
.bl-touch.bl-touch button[data-kit]{font:700 12px/1 system-ui,sans-serif;text-shadow:0 1px 2px #080808;opacity:.95}
.bl-touch.bl-touch button[data-kit]::before{display:none}
.bl-touch.bl-touch button[data-kit=jump]{background:radial-gradient(circle at 40% 25%,#ef7153,#b0231a 53%,#66120a)}
.bl-touch.bl-touch button[data-kit=brassHorn]{color:#ffdb87}
.bl-touch.bl-touch button[data-kit].on{color:#1b1408;background:#ffb332;text-shadow:none}
.bl-touch button.square{border-radius:16px}
.bl-touch button.on{background:rgba(255,150,0,.6);opacity:.95}
.bl-touch .pad{position:absolute;box-sizing:border-box;width:${RING}px;border:2px solid rgba(255,255,255,.45);border-radius:${RING / 2}px;background:rgba(11,13,16,.25);transform:translate(-50%,-50%);opacity:.75}
.bl-touch .knob{position:absolute;left:50%;top:50%;width:${KNOB}px;height:${KNOB}px;margin:${-KNOB / 2}px;border-radius:50%;background:rgba(255,255,255,.5)}
.bl-touch p{position:absolute;left:0;right:0;bottom:100%;margin:0 0 8px;font-size:13px}`;

/** The touch controls on the page. They only show things and say what is under a finger; what the finger means is decided in `touch.ts`. */
export class TouchView {
  private readonly layer: HTMLElement; private readonly pad: HTMLElement; private readonly knob: HTMLElement; private readonly hint: HTMLElement;
  private readonly buttons = new Map<Action, { el: HTMLElement; shape: string }>(); private placed = ''; private learnt = false;

  /** Built inside `root`, under `below` if that is one of its children. */
  constructor(root: HTMLElement, below: Node | null = null) {
    const make = (tag: string, parent: HTMLElement | null, name = ''): HTMLElement => { const e = root.ownerDocument.createElement(tag); e.className = name; parent?.append(e); return e; };
    this.layer = make('div', null, 'bl-touch'); this.layer.style.display = 'none'; this.layer.setAttribute('role', 'group'); this.layer.setAttribute('aria-label', 'Touch controls');
    make('style', this.layer).textContent = CSS;
    this.pad = make('div', this.layer, 'pad'); this.pad.setAttribute('role', 'img'); this.knob = make('div', this.pad, 'knob'); this.hint = make('p', this.pad);
    for (const s of spots('two-handed', true, 'right')) {
      const b = make('button', this.layer); b.setAttribute('type', 'button'); b.setAttribute('tabindex', '-1'); b.setAttribute('aria-label', ACTION_NAMES[s.action]);
      if (EXTRAS.some(k => k === s.action)) b.setAttribute('data-kit', s.action);
      b.textContent = s.face; this.buttons.set(s.action, { el: b, shape: s.w === s.h ? 'round' : 'square' });
    }
    root.insertBefore(this.layer, below);
  }
  /** The control under a finger. */
  actionAt(t: EventTarget | null): Action | null { for (const [action, b] of this.buttons) if (b.el === t) return action; return null; }
  /** The control meant by a thumb that came down on the bare view just beside it. The pedals reach out to the edges of the corner they sit in. */
  near(x: number, y: number): Action | null {
    let best: Action | null = null, least = MISS;
    for (const action of BLIND) {
      const r = this.buttons.get(action)!.el.getBoundingClientRect(), pedal = action === 'accelerate' || action === 'brake'; if (!r.width) continue; // not on the screen just now
      const off = Math.hypot(Math.max(0, r.left - x, action === 'accelerate' ? 0 : x - r.right), Math.max(0, r.top - y, pedal ? 0 : y - r.bottom)) + (pedal ? 0 : DOUBT);
      if (off < least) { least = off; best = action; }
    }
    return best;
  }
  /** x of the gap between the two pedals, so that a thumb can roll from one to the other. */
  split(): number { return (this.buttons.get('brake')!.el.getBoundingClientRect().right + this.buttons.get('accelerate')!.el.getBoundingClientRect().left) / 2; }

  draw(f: Fingers, shown: boolean, layout: TouchLayout, upright: boolean, boost: boolean, fittings?: CabFittings): void {
    this.layer.style.display = shown ? 'block' : 'none'; if (!shown) return;
    const place = `${layout} ${upright} ${f.side} ${boost} ${EXTRAS.filter(k => fittings?.[k])}`, d = f.driver, held = new Set(f.held());
    if (place !== this.placed) { this.placed = place; this.place(layout, upright, f.side, boost, fittings); }
    for (const [action, { el, shape }] of this.buttons) { const look = held.has(action) ? `${shape} on` : shape; if (el.className !== look) el.className = look; }
    const pad = d ? 'pad' : 'pad rest'; if (this.pad.className !== pad) this.pad.className = pad;
    if (d) { this.learnt = true; this.pad.style.left = `${d.ox}px`; this.pad.style.top = `${d.oy}px`; } else this.rest(layout, upright, f.side);
    this.knob.style.transform = d ? `translate(${(d.x - d.ox) / f.slack}px,${d.one ? d.y - d.oy : 0}px)` : '';
    this.hint.style.display = this.learnt ? 'none' : '';
  }
  private place(layout: TouchLayout, upright: boolean, side: 'left' | 'right', boost: boolean, fittings?: CabFittings): void {
    const at = new Map(spots(layout, upright, side).map((s) => [s.action, s]));
    for (const [action, { el: b }] of this.buttons) {
      const s = at.get(action); const extra = EXTRAS.find(k => k === action);
      b.style.display = s && (!extra || fittings?.[extra]) && (boost || action !== 'boost') ? '' : 'none'; if (!s) continue;
      const edge = (e: 'left' | 'right' | 'top' | 'bottom'): string => (s[e] === undefined ? '' : inset(e, s[e]));
      b.style.width = `${s.w}px`; b.style.height = `${s.h}px`; b.style.top = s.middle === undefined ? edge('top') : `calc(50% + ${s.middle}px)`; b.style.bottom = edge('bottom'); b.style.right = edge('right');
      b.style.left = s.centre === undefined ? edge('left') : `calc(50% + ${s.centre - s.w / 2}px)`;
    }
    this.pad.style.height = `${layout === 'one-handed' ? RING : KNOB + 12}px`; this.hint.textContent = HINTS[layout]; this.pad.setAttribute('aria-label', HINTS[layout]);
  }
  /** Until a thumb lands, the pad waits where one would. */
  private rest(layout: TouchLayout, upright: boolean, side: 'left' | 'right'): void {
    this.pad.style.left = layout === 'two-handed' ? inset('left', 24 + RING / 2) : upright ? '50%' : side === 'left' ? inset('left', 190) : `calc(100% - ${inset('right', 190)})`;
    this.pad.style.top = `calc(100% - ${inset('bottom', layout === 'two-handed' ? 90 : upright ? 280 : 200)})`;
  }
  dispose(): void { this.layer.remove(); }
}
