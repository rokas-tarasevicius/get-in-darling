/**
 * Photo mode. Nobody moves but you: walk round the cab, choose a film, press the button, and it comes back as a print.
 * The hands go straight to the camera here, so the arrow keys and the stick do not wander round the buttons.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useFrame, useUi, type Core } from '../core';
import { DAYS, MONTHS, clockText } from '../format';
import { inHand } from '../nav';
import { calm, padName } from '../settings';
import { Back, Plate, Press, Scope } from '../parts';
import { readable } from '../materials';
import { blobOf, savePicture, SCRAMBLED, sharePicture } from '../screens/share';
import type { PhotoSet } from '../state';
import { FILMS, cssOf, filmOf } from './film';
import { FIRST, LIMITS } from './pose';
import { SLUG } from '../../contracts/name';
import { makePrint, proofs, type PrintWords } from './print';

/** The film and the two boxes stay as they were for the next picture. */
const loaded: Pick<PhotoSet, 'film' | 'stamp' | 'frame'> = { film: FIRST.film, stamp: FIRST.stamp, frame: FIRST.frame };
const within = (v: number, [lo, hi]: readonly [number, number]): number => Math.max(lo, Math.min(hi, v));
type Axis = 'turn' | 'height' | 'close' | 'tilt' | 'pan' | 'look';
const KEYS: Record<string, [Axis, 1 | -1]> = { ArrowLeft: ['turn', 1], KeyA: ['turn', 1], ArrowRight: ['turn', -1], KeyD: ['turn', -1], ArrowUp: ['height', 1], KeyW: ['height', 1], ArrowDown: ['height', -1], KeyS: ['height', -1], Equal: ['close', 1], NumpadAdd: ['close', 1], KeyX: ['close', 1], Minus: ['close', -1], NumpadSubtract: ['close', -1], KeyZ: ['close', -1], Comma: ['tilt', -1], Period: ['tilt', 1], b14: ['tilt', -1], b15: ['tilt', 1], b12: ['height', 1], b13: ['height', -1], KeyJ: ['pan', -1], KeyL: ['pan', 1], KeyI: ['look', 1], KeyK: ['look', -1] };
const RATE: Record<Axis, number> = { turn: 1.5, height: 1.5, close: 1.1, tilt: 0.45, pan: 0.5, look: 0.4 };

function wordsNow(ui: Core): PrintWords {
  const st = ui.state.street.peek(), k = ui.sim?.clock; return { where: st?.name ? `${st.name}${st.postcode ? `, ${st.postcode}` : ''}` : 'Somewhere in London', when: k ? `${DAYS[k.weekday].slice(0, 3)} ${k.day} ${MONTHS[k.month - 1].slice(0, 3)}, ${clockText(k.minutes)}` : '', stamp: k ? `${k.day}  ${k.month}  27` : '' };
}

export function Photo(): JSX.Element {
  const ui = useUi(), box = useRef<HTMLDivElement>(null), set = useRef<PhotoSet>({ ...FIRST, ...loaded }), dirty = useRef(true), held = useRef<Partial<Record<string, number>>>({}), speed = useRef<Record<Axis, number>>({ turn: 0, height: 0, close: 0, tilt: 0, pan: 0, look: 0 }), fingers = useRef(new Map<number, { x: number; y: number; right: boolean }>()), still = useRef(0), busy = useRef(false);
  const [film, setFilm] = useState(loaded.film), [stamp, setStamp] = useState(loaded.stamp), [frame, setFrame] = useState(loaded.frame), [strip, setStrip] = useState<HTMLCanvasElement[] | null>(null), [shut, setShut] = useState(false), [print, setPrint] = useState<HTMLCanvasElement | null>(null), [moved, setMoved] = useState(false), [said, setSaid] = useState('');
  const proof = async (): Promise<void> => { if (!readable()) return; const b = await ui.actions.snap(); if (b && box.current) try { setStrip(await proofs(b, FILMS.map((f) => f.id), 216, 144)); } catch { /* Then the strip stays dark. */ } };
  const load = (id: string): void => { if (id === film) return; loaded.film = set.current.film = id; setFilm(id); dirty.current = true; ui.actions.noise('ratchet'); };
  const turnFilm = (by: number): void => { const n = FILMS.findIndex((f) => f.id === film); load(FILMS[(n + by + FILMS.length) % FILMS.length].id); };
  const tick = (what: 'stamp' | 'frame'): void => { const on = !loaded[what]; loaded[what] = set.current[what] = on; (what === 'stamp' ? setStamp : setFrame)(on); ui.actions.noise('tick'); };
  const take = async (): Promise<void> => {
    if (busy.current || print) return; if (!readable()) { setSaid(SCRAMBLED); return; } setSaid(''); busy.current = true; ui.actions.noise('shutter'); setShut(true);
    try { const shot = await ui.actions.snap(); if (shot) { const p = await makePrint(shot, { ...loaded, words: wordsNow(ui), seed: Math.round(performance.now()) }); setPrint(p); ui.actions.noise('print'); } } finally { setShut(false); busy.current = false; }
  };
  const again = (): void => { set.current = { ...FIRST, ...loaded }; dirty.current = true; };
  const near = (f: number): void => { const p = set.current; if (f > 1) { if (p.away > 3.4) p.away = Math.max(3.4, p.away / f); else p.zoom = within(p.zoom * f, LIMITS.zoom); } else if (p.zoom > 1.001) p.zoom = within(p.zoom * f, LIMITS.zoom); else p.away = within(p.away / f, LIMITS.away); dirty.current = true; };
  const hands = useRef({ take, turnFilm, tick, again }); hands.current = { take, turnFilm, tick, again };

  useEffect(() => { void proof(); return () => ui.actions.photo(null); }, []);
  // While a print is on the table the buttons under it have the keys.
  useEffect(() => {
    if (print) { ui.grab = null; held.current = {}; return; }
    ui.grab = (code, down) => {
      const k = KEYS[code]; if (k) { if (down) held.current[code] = 1; else delete held.current[code]; return true; } if (!down) return false; const h = hands.current;
      if (code === 'Space' || code === 'Enter' || code === 'b0') void h.take(); else if (code === 'KeyQ' || code === 'b4') h.turnFilm(-1); else if (code === 'KeyE' || code === 'b5') h.turnFilm(1); else if (code === 'KeyT' || code === 'b2') h.tick('stamp'); else if (code === 'KeyB' || code === 'b3') h.tick('frame'); else if (code === 'KeyR' || code === 'b11') h.again(); else return false; return true;
    };
    return () => { ui.grab = null; };
  }, [print]);

  useFrame(() => {
    if (print) return; const p = set.current, dt = ui.real, want: Record<Axis, number> = { turn: 0, height: 0, close: 0, tilt: 0, pan: 0, look: 0 }; for (const code in held.current) { const k = KEYS[code]; if (k) want[k[0]] += k[1]; }
    if (ui.device.peek() === 'pad') { const ax = (i: number): number => { const v = inHand.sticks[i] ?? 0; return Math.abs(v) > 0.16 ? v : 0; }; want.turn -= ax(0); want.height -= ax(1); want.pan += ax(2); want.look -= ax(3); want.close += (inHand.buttons[7] ?? 0) - (inHand.buttons[6] ?? 0); }
    let any = false; for (const a in want) { const k = a as Axis, v = (speed.current[k] += (want[k] - speed.current[k]) * (1 - Math.exp(-dt * 11))); if (Math.abs(v) < 0.004) { speed.current[k] = 0; continue; } any = true; const by = v * RATE[k] * dt; if (k === 'close') near(Math.exp(by)); else if (k === 'height') p.height = within(p.height * Math.exp(by * 1.2) + by * 0.25, LIMITS.height); else if (k === 'turn') p.turn += by; else if (k === 'tilt') p.tilt = within(p.tilt + by, LIMITS.tilt); else if (k === 'pan') p.pan = within((p.pan ?? 0) + by / p.zoom, LIMITS.pan); else p.look = within((p.look ?? 0) + by / p.zoom, LIMITS.look); }
    if (any) dirty.current = true;
    if (dirty.current) { dirty.current = false; still.current = 0; ui.actions.photo({ ...p }); if (any && !moved) setMoved(true); return; }
    // The contact strip is printed again once the camera has settled somewhere new.
    if (still.current >= 0 && (still.current += dt) > 0.8) { still.current = -1; void proof(); }
  });

  const down = (e: PointerEvent): void => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, right: e.button === 2 || e.shiftKey }); };
  const drag = (e: PointerEvent): void => {
    const all = fingers.current, was = all.get(e.pointerId); if (!was) return; const p = set.current, dx = e.clientX - was.x, dy = e.clientY - was.y, other = [...all].find(([id]) => id !== e.pointerId)?.[1], k = 2.4 / Math.min(innerWidth, innerHeight) / Math.sqrt(p.zoom);
    if (other) { near(Math.hypot(e.clientX - other.x, e.clientY - other.y) / Math.max(20, Math.hypot(was.x - other.x, was.y - other.y))); p.pan = within((p.pan ?? 0) - (dx * k) / 5, LIMITS.pan); p.look = within((p.look ?? 0) + (dy * k) / 5, LIMITS.look); }
    else if (was.right) { p.pan = within((p.pan ?? 0) - dx * k * 0.4, LIMITS.pan); p.look = within((p.look ?? 0) + dy * k * 0.4, LIMITS.look); }
    else { p.turn += dx * k; p.height = within(p.height + dy * k * 1.6 * (0.5 + p.height * 0.4), LIMITS.height); }
    was.x = e.clientX; was.y = e.clientY; dirty.current = true; if (!moved) setMoved(true);
  };
  const up = (e: PointerEvent): void => void fingers.current.delete(e.pointerId);
  const f = filmOf(film), device = ui.device.value, tall = ui.layout.value === 'tall';
  return <Scope class="photo">
    <div class="photo-glass" ref={box} style={{ backdropFilter: cssOf(f), WebkitBackdropFilter: cssOf(f) }} onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()} onWheel={(e) => near(Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0016)))}>
      {f.wash && <i class="photo-wash" style={{ background: `rgb(${f.wash.slice(0, 3).join(' ')} / ${f.wash[3]})` }} />}{f.edge > 0 && <i class="photo-edge" style={{ opacity: f.edge * 1.5 }} />}{f.grain > 0 && <i class="photo-grain" style={{ opacity: f.grain * 1.3 }} />}{stamp && <span class="photo-stamp">{wordsNow(ui).stamp}</span>}
      <i class="sight nw" /><i class="sight ne" /><i class="sight sw" /><i class="sight se" /><i class="photo-mid" /></div>
    <Back words="Put it away" />
    {said ? <p class="photo-tips strip said" role="status">{said}</p> : device === 'touch' ? <p class={`photo-tips strip ${moved ? 'gone' : ''}`}>Drag to walk round. Pinch to get closer.</p> : <Tips pad={device === 'pad'} />}
    <div class="negs" role="radiogroup" aria-label="Film">{FILMS.map((x, i) => <button type="button" tabIndex={-1} key={x.id} class={`neg ${x.id === film ? 'on' : ''}`} role="radio" aria-checked={x.id === film} aria-label={x.name} onClick={() => load(x.id)}><Proof image={strip?.[i] ?? null} />{x.id === film && <svg class="wax" viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true"><path d="M9 58C1 40 1 18 14 8 34-1 78 0 91 11c9 11 8 36-1 47-14 11-60 11-78 3-6-5-9-16-8-30" pathLength="1" /></svg>}<span>{x.name}</span></button>)}{device !== 'touch' && <span class="negs-keys"><kbd class="cap">{device === 'pad' ? padName('b4') : 'Q'}</kbd><kbd class="cap">{device === 'pad' ? padName('b5') : 'E'}</kbd></span>}</div>
    <div class="photo-order"><b>{tall ? 'Prints' : 'Prints. Tick what you want'}</b><Tick on={frame} onPress={() => tick('frame')} cap={device === 'pad' ? padName('b3') : 'B'}>White border</Tick><Tick on={stamp} onPress={() => tick('stamp')} cap={device === 'pad' ? padName('b2') : 'T'}>Date in the corner</Tick></div>
    <button type="button" tabIndex={-1} class={`shutter ${shut ? 'down' : ''}`} aria-label="Take the picture" onClick={() => void take()}><i />{device !== 'touch' && <kbd class={`cap ${device === 'pad' ? 'pad' : ''}`}>{device === 'pad' ? padName('b0') : 'Space'}</kbd>}</button>
    {shut && calm(ui.state.settings.value).flashes && <i class="blades" />}
    {print && <Print image={print} words={wordsNow(ui)} onDone={() => setPrint(null)} />}
  </Scope>;
}

const Tick = ({ on, onPress, cap, children }: { on: boolean; onPress: () => void; cap: string; children: ComponentChildren }): JSX.Element => { const touch = useUi().device.value === 'touch'; return <button type="button" tabIndex={-1} class="photo-tick" role="checkbox" aria-checked={on} onClick={onPress}><i>{on && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4.5c5 4 10 9.5 16 15.5M19.5 3.5C14 9 9.5 14 4.5 20.5" /></svg>}</i><span>{children}</span>{!touch && <kbd class="cap">{cap}</kbd>}</button>; };
function Proof({ image }: { image: HTMLCanvasElement | null }): JSX.Element { const el = useRef<HTMLSpanElement>(null); useEffect(() => { if (image) el.current?.replaceChildren(image); }, [image]); return <span class="neg-picture" ref={el} />; }

const Tips = ({ pad }: { pad: boolean }): JSX.Element => { const row = (keys: string[], words: string): JSX.Element => <div>{keys.map((k) => <kbd class={`cap ${pad ? 'pad' : ''}`} key={k}>{k}</kbd>)}<span>{words}</span></div>; return <div class="photo-tips strip">{pad ? <>{row(['L'], 'Walk round')}{row(['R'], 'Aim')}{row([padName('b6'), padName('b7')], 'Further, closer')}{row(['D-pad'], 'Level it')}{row(['R3'], 'Start again')}</> : <>{row(['←', '→'], 'Walk round')}{row(['↑', '↓'], 'Up and down')}{row(['-', '+'], 'Further, closer')}{row([',', '.'], 'Level it')}{row(['R'], 'Start again')}</>}</div>; };

/** Back from the chemist. */
function Print({ image, words, onDone }: { image: HTMLCanvasElement; words: PrintWords; onDone: () => void }): JSX.Element {
  const ui = useUi(), hold = useRef<HTMLDivElement>(null), [said, setSaid] = useState(''), name = `${SLUG}-${words.where.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.jpg`, wide = image.width > image.height;
  useEffect(() => { hold.current?.replaceChildren(image); hold.current?.closest('[data-scope]')?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true }); }, [image]);
  const send = async (keep: boolean): Promise<void> => { const b = await blobOf(image, 'image/jpeg', 0.92); if (!b) { setSaid(SCRAMBLED); return; } if (keep) { savePicture(b, name); setSaid('It is in your downloads.'); return; } const how = await sharePicture(b, name, `${words.where}, ${words.when}. Be lucky.`); if (how === 'saved') setSaid('This browser cannot send pictures, so it is in your downloads.'); };
  return <Scope class={`print-table ${wide ? 'wide' : 'tall'}`} onBack={onDone}><div class="photo-print" style={{ aspectRatio: `${image.width} / ${image.height}` }} ref={hold} />
    <div class="print-side"><nav class="title-go"><Press class="go" first onPress={() => void send(false)}><Plate class="big" name="Send it" over="To somebody who will appreciate it" /></Press><Press class="go" onPress={() => void send(true)}><Plate name="Keep it" over="As a file" /></Press><Press class="go" onPress={onDone}><Plate name="Another one" over={ui.device.value === 'touch' ? 'Same film' : 'Same film, same spot'} /></Press></nav><p class="save-said" role="status">{said}</p></div></Scope>;
}
