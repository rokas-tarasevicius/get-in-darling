/**
 * The map book, open at where you are. Drag, pinch, wheel, arrows or stick; it only ever moves pictures that are already printed.
 * On the road it shows the job. On a cruise it takes a pin. At the hut it is the wall map, with a cotton for every story.
 */
import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { P2, SimMap } from '../../contracts';
import { useFrame, useUi } from '../core';
import { curly, distanceText } from '../format';
import { bleep } from '../talk/clean';
import { Icon } from '../icons';
import { inHand } from '../nav';
import { padName } from '../settings';
import { Back, Press, Scope } from '../parts';
import { Atlas } from './atlas';
import { atlasFor } from './shared';
import { cab, cotton, marker, pin } from './marks';

const MIN = 0.075, MAX = 2.6;
/** Squares of the book: letters across, numbers down, 500 metres each way. */
export const square = (x: number, z: number): string => { const a = Math.floor(x / 500) + 13, b = Math.floor(z / 500) + 11; return `${a >= 0 && a < 26 ? String.fromCharCode(65 + a) : '?'}${b + 1}`; };
type Axis = 'x' | 'y' | 'z';
const KEYS: Record<string, [Axis, 1 | -1]> = { ArrowLeft: ['x', -1], KeyA: ['x', -1], ArrowRight: ['x', 1], KeyD: ['x', 1], ArrowUp: ['y', -1], KeyW: ['y', -1], ArrowDown: ['y', 1], KeyS: ['y', 1], Equal: ['z', 1], KeyE: ['z', 1], NumpadAdd: ['z', 1], Minus: ['z', -1], KeyQ: ['z', -1], NumpadSubtract: ['z', -1], b14: ['x', -1], b15: ['x', 1], b12: ['y', -1], b13: ['y', 1] };
/** The buttons by the letters an Xbox pad has on them: whoever holds another one is told what is on theirs. */
const PAD: Record<string, string> = { A: 'b0', X: 'b2', Y: 'b3', LT: 'b6', RT: 'b7' };
const YARDS: Record<number, string> = { 220: '⅛ mile', 440: '¼ mile', 880: '½ mile', 1760: '1 mile' };

/** Both ends of tonight's run, before it is driven. The card only has their names. */
const endOf = (map: SimMap | null, name: string): P2 | null => map?.places.find((p) => p.name === name)?.stop ?? null;

export function MapScreen(): JSX.Element {
  const ui = useUi(), s = ui.state, map = s.simMap.value, box = useRef<HTMLDivElement>(null), paper = useRef<HTMLCanvasElement>(null), ref = useRef<HTMLElement>(null), bar = useRef<HTMLSpanElement>(null), cross = useRef<HTMLElement>(null);
  const view = useRef({ x: 0, z: 0, k: 0.8, vx: 0, vz: 0, to: 0.8, tx: 0, tz: 0, glide: false }), dirty = useRef(true), size = useRef({ w: 0, h: 0, d: 1 }), held = useRef(new Map<number, { x: number; y: number }>()), press = useRef<{ x: number; y: number; t: number } | null>(null), keys = useRef<Partial<Record<string, 1>>>({}), shown = useRef(-1);
  const screen = s.screen.value, way = s.way.value, job = s.job.value, info = s.map.value, run = screen === 'tonight' ? s.tonight.value : null, home = screen === 'hut' || screen === 'year', cruising = screen === 'drive' && s.shift.value.mode === 'cruise' && !job, turns = s.year.value?.run321 ?? [];
  const ends = useMemo(() => (run ? { from: endOf(map, run.from), to: endOf(map, run.to) } : null), [run?.number, map]), goal: P2 | null = run ? ends?.to ?? null : home ? null : way.pin;
  const [show, setShow] = useState({ known: false, cotton: true }), [moved, setMoved] = useState(false), device = ui.device.value;

  useLayoutEffect(() => {
    const v = view.current, me = ui.sim?.cab, fit = (): void => { const e = box.current, c = paper.current; if (!e || !c) return; const d = Math.min(2, devicePixelRatio || 1); size.current = { w: e.clientWidth, h: e.clientHeight, d }; c.width = Math.round(e.clientWidth * d); c.height = Math.round(e.clientHeight * d); dirty.current = true; };
    fit(); const { w, h } = size.current, from: P2 | null = run ? ends?.from ?? null : home ? null : me ? { x: me.x, z: me.z } : null, all: P2[] = home ? [...(info.cotton ?? []).flatMap(([ax, az, bx, bz]) => [{ x: ax, z: az }, { x: bx, z: bz }]), ...turns] : [from, goal, ...(way.area && !run ? [{ x: way.area.x - way.area.r, z: way.area.z - way.area.r }, { x: way.area.x + way.area.r, z: way.area.z + way.area.r * 1.6 }] : [])].filter((p): p is P2 => !!p);
    // Open with everything that matters on the page: both ends of the job, or the whole year.
    if (all.length) { const x0 = Math.min(...all.map((p) => p.x)), x1 = Math.max(...all.map((p) => p.x)), z0 = Math.min(...all.map((p) => p.z)), z1 = Math.max(...all.map((p) => p.z)); v.x = (x0 + x1) / 2; v.z = (z0 + z1) / 2; v.k = Math.max(MIN * 1.4, Math.min(1.15, (w * 0.6) / Math.max(1, x1 - x0), (h * 0.55) / Math.max(1, z1 - z0))); } else if (me) { v.x = me.x; v.z = me.z; }
    v.to = v.k; const o = new ResizeObserver(fit); if (box.current) o.observe(box.current); return () => o.disconnect();
  }, []);
  useEffect(() => { dirty.current = true; }, [show, way, info, ends, map]);

  const limit = (k: number): number => Math.max(MIN, Math.min(MAX, k));
  const zoomAt = (f: number, px?: number, py?: number): void => { const v = view.current, { w, h } = size.current; dirty.current = true; if (px === undefined || py === undefined) { v.to = limit(v.to * f); return; } const x = px - w / 2, y = py - h / 2, now = limit(v.k * f); v.x += x / v.k - x / now; v.z += y / v.k - y / now; v.k = v.to = now; v.glide = false; };
  const goTo = (p: P2 | null | undefined): void => { if (!p) return; const v = view.current; v.tx = p.x; v.tz = p.z; v.glide = true; };
  const whereAmI = (): void => goTo(run ? ends?.from : ui.sim?.cab);
  const flip = (k: keyof typeof show): void => { ui.actions.noise('tick'); setShow((x) => ({ ...x, [k]: !x[k] })); };
  /** Puts the pin where it was pressed, or takes it out if that is where it was. */
  const pinAt = (px: number, py: number): void => {
    if (!cruising) return; const v = view.current, { w, h } = size.current, x = v.x + (px - w / 2) / v.k, z = v.z + (py - h / 2) / v.k, there = way.pin && Math.hypot((way.pin.x - x) * v.k, (way.pin.z - z) * v.k) < 26; ui.actions.noise(there ? 'pick' : 'stamp'); ui.actions.pin(there ? null : { x, z });
  };
  const hands = useRef({ pinAt, whereAmI, flip, cruising }); hands.current = { pinAt, whereAmI, flip, cruising };
  useEffect(() => {
    ui.grab = (code, down) => {
      if (KEYS[code]) { if (down) keys.current[code] = 1; else delete keys.current[code]; return true; } if (!down) return false; const h = hands.current, { w, h: tall } = size.current;
      if ((code === 'Enter' || code === 'Space' || code === 'b0') && h.cruising) h.pinAt(w / 2, tall / 2); else if (code === 'KeyC' || code === 'Space' || code === 'Enter' || code === 'b0') h.whereAmI(); else if (code === 'KeyK' || code === 'b3') h.flip('known'); else return false; return true;
    };
    return () => { ui.grab = null; };
  }, []);

  const point = (e: { clientX: number; clientY: number }): { x: number; y: number } => { const b = box.current!.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const start = (e: PointerEvent): void => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); const p = point(e); held.current.set(e.pointerId, p); press.current = held.current.size === 1 ? { ...p, t: performance.now() } : null; view.current.vx = view.current.vz = 0; view.current.glide = false; };
  const drag = (e: PointerEvent): void => {
    const h = held.current, was = h.get(e.pointerId); if (!was) return; const now = point(e), v = view.current, other = [...h].find(([id]) => id !== e.pointerId)?.[1]; if (press.current && Math.hypot(now.x - press.current.x, now.y - press.current.y) > 7) press.current = null;
    if (other) { const a = Math.hypot(was.x - other.x, was.y - other.y), b = Math.hypot(now.x - other.x, now.y - other.y); v.x -= (now.x - was.x) / 2 / v.k; v.z -= (now.y - was.y) / 2 / v.k; if (a > 8) zoomAt(b / a, (now.x + other.x) / 2, (now.y + other.y) / 2); }
    else { const dx = (now.x - was.x) / v.k, dz = (now.y - was.y) / v.k; v.x -= dx; v.z -= dz; v.vx = v.vx * 0.6 - dx * 0.4 * 60; v.vz = v.vz * 0.6 - dz * 0.4 * 60; }
    h.set(e.pointerId, now); dirty.current = true;
  };
  const stop = (e: PointerEvent): void => { held.current.delete(e.pointerId); if (held.current.size) view.current.vx = view.current.vz = 0; const p = press.current; press.current = null; if (p && e.type === 'pointerup' && performance.now() - p.t < 450) pinAt(p.x, p.y); };

  /** Moves the page under the hands. True while something is moving. */
  const steer = (dt: number): void => {
    const v = view.current, want: Record<Axis, number> = { x: 0, y: 0, z: 0 }; for (const c in keys.current) { const k = KEYS[c]; if (k) want[k[0]] += k[1]; }
    if (ui.device.peek() === 'pad') { const ax = (i: number): number => { const q = inHand.sticks[i] ?? 0; return Math.abs(q) > 0.16 ? q : 0; }; want.x += ax(0) + ax(2); want.y += ax(1) + ax(3); want.z += (inHand.buttons[7] ?? 0) - (inHand.buttons[6] ?? 0); }
    if (want.x || want.y) { v.x += (want.x * 640 * dt) / v.k; v.z += (want.y * 640 * dt) / v.k; v.glide = false; v.vx = v.vz = 0; dirty.current = true; if (!moved) setMoved(true); } if (want.z) { v.to = limit(v.to * Math.exp(want.z * dt * 1.7)); dirty.current = true; }
    if (v.glide) { const q = 1 - Math.exp(-dt * 6); v.x += (v.tx - v.x) * q; v.z += (v.tz - v.z) * q; if (Math.hypot(v.tx - v.x, v.tz - v.z) * v.k < 0.5) v.glide = false; dirty.current = true; }
    if (!held.current.size && Math.hypot(v.vx, v.vz) * v.k > 8) { v.x += v.vx * dt; v.z += v.vz * dt; const q = Math.exp(-dt * 4.2); v.vx *= q; v.vz *= q; dirty.current = true; }
    if (Math.abs(v.to / v.k - 1) > 0.002) { v.k += (v.to - v.k) * (1 - Math.exp(-dt * 12)); dirty.current = true; }
  };

  useFrame(() => {
    const c = paper.current, v = view.current, { w, h, d } = size.current; if (!c || !map || !w) return; const atlas = atlasFor(map); steer(ui.real);
    const b = map.bounds; v.x = Math.max(b.minX, Math.min(b.maxX, v.x)); v.z = Math.max(b.minZ, Math.min(b.maxZ, v.z));
    if (atlas.busy) atlas.work(7); if (!dirty.current && shown.current === atlas.version) return; dirty.current = false; shown.current = atlas.version;

    const g = c.getContext('2d')!, lv = Atlas.level(v.k), span = Atlas.span(lv), x0 = v.x - w / 2 / v.k, z0 = v.z - h / 2 / v.k, at = (x: number, z: number): [number, number] => [(x - x0) * v.k * d, (z - z0) * v.k * d]; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.fillStyle = '#f3eedf'; g.fillRect(0, 0, c.width, c.height);
    const print = (kind: 'ground' | 'words'): void => { for (let j = Math.floor(z0 / span); j <= Math.floor((z0 + h / v.k) / span); j++) for (let i = Math.floor(x0 / span); i <= Math.floor((x0 + w / v.k) / span); i++) {
      const t = atlas.tile(kind, lv, i, j, Math.hypot((i + 0.5) * span - v.x, (j + 0.5) * span - v.z)), [px, py] = at(i * span, j * span), q = span * v.k * d;
      if (t) { g.drawImage(t.image, Math.floor(px), Math.floor(py), Math.ceil(q) + 1, Math.ceil(q) + 1); continue; }
      // Not printed yet: stretch the coarser page under it.
      if (kind === 'ground') for (let up = lv - 1; up >= 0; up--) { const S = Atlas.span(up), I = Math.floor((i * span) / S), J = Math.floor((j * span) / S), u = atlas.tile('ground', up, I, J, -1); if (!u) continue; const f = u.image.width / S, sx = (i * span - I * S) * f, sy = (j * span - J * S) * f; g.drawImage(u.image, sx, sy, span * f, span * f, Math.floor(px), Math.floor(py), Math.ceil(q) + 1, Math.ceil(q) + 1); break; }
    } };
    atlas.begin(); print('ground');
    // The blue squares.
    g.strokeStyle = 'rgba(43,108,176,.42)'; g.lineWidth = d; g.beginPath(); for (let x = Math.ceil(x0 / 500) * 500; x < x0 + w / v.k; x += 500) { const q = Math.round(at(x, 0)[0]) + 0.5; g.moveTo(q, 0); g.lineTo(q, c.height); } for (let z = Math.ceil(z0 / 500) * 500; z < z0 + h / v.k; z += 500) { const q = Math.round(at(0, z)[1]) + 0.5; g.moveTo(0, q); g.lineTo(c.width, q); } g.stroke();
    const { edges } = map.graph, line = Math.max(2.4, Math.min(7, 9 * v.k)) * d, inView = (p: Float32Array): boolean => { const n = p.length - 3, [ax, ay] = at(p[0], p[2]), [bx, by] = at(p[n], p[n + 2]), m = 200 * d; return Math.max(ax, bx) > -m && Math.min(ax, bx) < c.width + m && Math.max(ay, by) > -m && Math.min(ay, by) < c.height + m; };
    if (!way.unmarked && show.known) { g.save(); g.globalCompositeOperation = 'multiply'; g.strokeStyle = 'rgba(40,60,150,.55)'; g.lineCap = 'round'; g.lineWidth = line * 0.5; g.beginPath(); for (const id of info.known ?? []) { const p = edges[id]?.line ?? edges[id]?.pts; if (!p || !inView(p)) continue; for (let i = 0; i < p.length; i += 3) { const [x, y] = at(p[i], p[i + 2]); if (i) g.lineTo(x, y); else g.moveTo(x, y); } } g.stroke(); g.restore(); }
    if (way.route && !run && !home) marker(g, way.route, 3, at, Math.max(5, Math.min(17, 12.5 * v.k + 2)) * d, s.settings.value.colours === 'safe', way.along);
    // Names go on after the pen, so it never hides one.
    print('words');
    if (way.area && !run && !home) { const [x, y] = at(way.area.x, way.area.z), r = way.area.r * v.k * d; g.save(); g.strokeStyle = '#22327f'; g.lineWidth = 2.6 * d; g.lineCap = 'round'; for (const [o, e] of [[0, 0.02], [0.4, -0.03]] as const) { g.beginPath(); g.ellipse(x, y, r * (1 + e), r * (0.94 - e), o, 0.5, 6.6); g.stroke(); } g.restore(); }
    if (home && show.cotton) {
      const all = info.cotton ?? []; for (const [ax, az, bx, bz] of all) cotton(g, at(ax, az), at(bx, bz), 0.95 * d); for (let i = 1; i < turns.length; i++) cotton(g, at(turns[i - 1].x, turns[i - 1].z), at(turns[i].x, turns[i].z), 1.2 * d, '#1f7a4c');
      for (const [ax, az, bx, bz] of all) { pin(g, ...at(ax, az), 0.8 * d, 'cream'); pin(g, ...at(bx, bz), 0.8 * d); } for (const t of turns) { const p = at(t.x, t.z); pin(g, ...p, 1.2 * d, 'green'); flag(g, p[0] + 15 * d, p[1] - 26 * d, t.name, d); }
    }
    if (ends?.from && ends.to) { const a = at(ends.from.x, ends.from.z), e = at(ends.to.x, ends.to.z); cotton(g, a, e, 1.15 * d); pin(g, ...a, 1.35 * d, 'cream'); pin(g, ...e, 1.35 * d); }
    const sim = home || run ? null : ui.sim, me = sim ? at(sim.cab.x, sim.cab.z) : null; if (way.pin && !run && !home) { const p = at(way.pin.x, way.pin.z); if (me && !way.route && !way.unmarked) cotton(g, me, p, 1.15 * d); pin(g, p[0], p[1], 1.35 * d); }
    if (sim && me) cab(g, me[0], me[1], sim.cab.heading, Math.max(30, Math.min(46, 30 * v.k + 18)) * d);
    if (ref.current) { const t = square(v.x, v.z); if (ref.current.textContent !== t) ref.current.textContent = t; }
    if (bar.current) { const yards = [50, 100, 220, 440, 880, 1760].find((y) => (y / 1.0936) * v.k > 70) ?? 1760; bar.current.style.width = `${((yards / 1.0936) * v.k).toFixed(0)}px`; bar.current.firstElementChild!.textContent = YARDS[yards] ?? `${yards} yds`; }
    if (cross.current) cross.current.style.display = hands.current.cruising && ui.device.peek() !== 'touch' && moved ? '' : 'none';
  });

  const cap = (key: string, pad: string): JSX.Element | null => (device === 'touch' ? null : <kbd class={`cap ${device === 'pad' ? 'pad' : ''}`}>{device === 'pad' ? (PAD[pad] ? padName(PAD[pad]) : pad) : key}</kbd>), hold = device === 'touch' ? 'Tap' : 'Press';
  const title = run ? run.to : home ? '' : job ? job.to : way.pin?.name ?? '', under = run ? `From ${run.from}. Cotton is all you get` : way.mode === 'satnav' && way.route && way.metres ? `${distanceText(way.metres)} by the marker pen` : 'As the crow flies. You know the rest';
  return <Scope class="map-screen">
    <div class="map-paper" ref={box} onPointerDown={start} onPointerMove={drag} onPointerUp={stop} onPointerCancel={stop} onWheel={(e) => { const p = point(e); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), p.x, p.y); }}><canvas ref={paper} /><i class="map-cross" ref={cross} style={{ display: 'none' }} /></div>
    <div class="map-frame" /><Back words="Fold it up" />
    <div class="map-tab"><b class="map-ref" ref={ref}>A1</b><span class="map-bar" ref={bar}><i /></span></div>
    <div class="map-tools"><Press class="map-tool" label="Closer" onPress={() => zoomAt(1.6)}><Icon name="plus" /></Press><Press class="map-tool" label="Further out" onPress={() => zoomAt(1 / 1.6)}><Icon name="minus" /></Press><Press class="map-tool" label="Where am I" onPress={whereAmI}><Icon name="here" /></Press></div>
    {!way.unmarked && <div class="map-key">
      {title && (goal || way.area) && <span class="map-to"><i class="key-pin" /><span>{curly(job?.vague && !s.settings.value.swearing ? bleep(title) : title)}<small>{under}</small></span></span>}
      {cruising && <p class="map-hint">{way.pin ? `${hold} the pin to take it out.` : device === 'touch' ? 'Tap anywhere to be taken there.' : <>{cap('Enter', 'A')} or a click puts a pin in, and the line takes you there.</>}</p>}
      {home && !!info.cotton?.length && <Press class={`key-row ${show.cotton ? 'on' : ''}`} onPress={() => flip('cotton')}><i class="key-cotton" /><span>{info.cotton.length === 1 ? 'One story so far' : `${info.cotton.length} stories so far`}{turns.length > 0 && `. Green is Run 321, ${turns.length === 1 ? 'one turn of it' : `${turns.length} turns of it`}`}</span></Press>}
      <Press class={`key-row ${show.known ? 'on' : ''}`} onPress={() => flip('known')}><i class="key-known" /><span>Streets you have driven</span>{cap('K', 'Y')}</Press>
    </div>}
    {device !== 'touch' && !moved && <div class="map-tips strip">{device === 'pad' ? <>{cap('', 'L')} to move {cap('', 'LT')}{cap('', 'RT')} to zoom {!cruising && <>{cap('', 'A')} where am I</>}</> : <>{cap('←', '')}{cap('→', '')}{cap('↑', '')}{cap('↓', '')} to move {cap('-', '')}{cap('+', '')} to zoom {cap('C', '')} where am I</>}</div>}
  </Scope>;
}

/** A name on a bit of paper, next to a green pin. */
function flag(g: CanvasRenderingContext2D, x: number, y: number, text: string, d: number): void {
  g.save(); g.font = `400 ${19 * d}px "BL Biro", cursive`; const w = g.measureText(text).width + 12 * d; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 4 * d; g.shadowOffsetY = 1.5 * d; g.fillStyle = '#fdf6b8'; g.fillRect(x, y - 11 * d, w, 20 * d); g.shadowColor = 'transparent'; g.fillStyle = '#1c2a72'; g.textBaseline = 'middle'; g.fillText(text, x + 6 * d, y); g.restore();
}
