/**
 * The corner of the map book on the dash. Tiles sit in one layer that is only ever turned and slid, so a frame costs one
 * style change; new tiles are printed a sliver at a time while you drive.
 */
import type { JSX } from 'preact';
import { lightAhead } from './signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useFrame, useUi } from '../core';
import { canvas } from '../materials';
import { cab, marker, pin } from './marks';
import { square } from './MapScreen';
import { atlasFor } from './shared';
import { TurnSign } from './TurnSign';

const lights = { red: 'Stop', 'red-amber': 'Wait', amber: 'Amber', green: 'Green' };
const LEVEL = 4, SPAN = 256, REACH = 1;
export function MiniMap(): JSX.Element | null {
  const ui = useUi(), s = ui.state, map = s.simMap.value, turns = s.settings.value.mapTurns, frame = useRef<HTMLButtonElement>(null), sheet = useRef<HTMLDivElement>(null), dot = useRef<HTMLCanvasElement>(null), ref = useRef<HTMLElement>(null);
  const [light, setLight] = useState<ReturnType<typeof lightAhead>>(null), safe = s.settings.value.colours === 'safe';
  const st = useRef({ i: NaN, j: NaN, version: -1, index: '', tiles: new Map<string, HTMLCanvasElement>(), ink: null as CanvasRenderingContext2D | null, inked: '', x: NaN, z: NaN, h: NaN, w: 0, hgt: 0, k: 1 });
  // Only a new line or a new pin means drawing again; the metres along it are looked at below.
  const way = s.way.value; useEffect(() => { st.current.inked = ''; }, [way.unmarked, way.route, way.pin?.x, way.pin?.z, s.settings.value.colours]);
  useEffect(() => {
    const c = dot.current; if (!c) return; const d = Math.min(3, devicePixelRatio || 1); c.width = c.height = 40 * d; cab(c.getContext('2d')!, 20 * d, 20 * d, 0, 27 * d);
    const o = new ResizeObserver(() => { const f = frame.current; if (f) { st.current.w = f.clientWidth; st.current.hgt = f.clientHeight; st.current.x = NaN; } }); if (frame.current) o.observe(frame.current); return () => o.disconnect();
  }, [!!map]);
  useFrame((_dt, sim) => {
    const q = st.current, el = sheet.current; if (!sim || !map || !el || !q.w) return; const atlas = atlasFor(map), { x, z, heading } = sim.cab, h = turns ? heading : 0, i = Math.floor(x / SPAN), j = Math.floor(z / SPAN);
    const now = safe ? lightAhead(map.graph, sim) : null;
    if (now !== light) setLight(now);
    if (atlas.busy) atlas.work(0.16);
    if (i !== q.i || j !== q.j || atlas.version !== q.version) {
      q.i = i; q.j = j; q.version = atlas.version; const want = new Set<string>();
      for (let b = j - REACH; b <= j + REACH; b++) for (let a = i - REACH; a <= i + REACH; a++) {
        const key = `${a}_${b}`, t = atlas.tile('ground', LEVEL, a, b, Math.abs(a - i) + Math.abs(b - j), true); want.add(key); if (!t || q.tiles.has(key)) continue;
        // The book may throw its copy away, so the dash keeps its own.
        const [c, g] = canvas(t.image.width, t.image.height); g.drawImage(t.image, 0, 0); c.style.cssText = `left:${a * SPAN}px;top:${b * SPAN}px;width:${SPAN + 0.5}px;height:${SPAN + 0.5}px`; el.prepend(c); q.tiles.set(key, c);
      }
      for (const [key, c] of q.tiles) if (!want.has(key)) { c.remove(); c.width = c.height = 0; q.tiles.delete(key); }
    }
    // The book changes square every 500 m, independently of the 256 m tile seams.
    const index = square(x, z);
    if (ref.current && q.index !== index) ref.current.textContent = q.index = index;
    // Pen and pin on their own sheet, redrawn when the job or the page changes, and every so often to rub out what is behind.
    const way = s.way.peek(), stamp = `${i}_${j}_${Math.floor(way.along / 40)}`; if (stamp !== q.inked) { q.inked = stamp; ink(q, el, i, j); }
    // A metre is a pixel here, so a quarter of one is as fine as anybody can see: every other frame, at town speed.
    if (Math.abs(x - q.x) < 0.25 && Math.abs(z - q.z) < 0.25 && Math.abs(heading - q.h) < 0.004) return; q.x = x; q.z = z; q.h = heading;
    el.style.transform = `translate(${(q.w / 2).toFixed(1)}px,${(q.hgt * (turns ? 0.64 : 0.5)).toFixed(1)}px) rotate(${(-h).toFixed(4)}rad) translate(${(-x).toFixed(2)}px,${(-z).toFixed(2)}px)`;
    if (dot.current) dot.current.style.transform = turns ? '' : `rotate(${heading.toFixed(3)}rad)`;
  });
  const ink = (q: typeof st.current, el: HTMLElement, i: number, j: number): void => {
    const side = (2 * REACH + 1) * SPAN, d = Math.min(2, devicePixelRatio || 1); if (!q.ink) { const [c, g] = canvas(side * d, side * d); c.style.cssText = `width:${side}px;height:${side}px;mix-blend-mode:normal`; el.append(c); q.ink = g; }
    const g = q.ink, x0 = (i - REACH) * SPAN, z0 = (j - REACH) * SPAN, at = (x: number, z: number): [number, number] => [(x - x0) * d, (z - z0) * d], way = s.way.peek(), edges = map!.graph.edges; g.canvas.style.left = `${x0}px`; g.canvas.style.top = `${z0}px`; g.clearRect(0, 0, side * d, side * d);
    if (way.route) marker(g, way.route, 3, at, 11 * d, s.settings.peek().colours === 'safe', Math.max(0, way.along - 12)); if (way.pin) { const p = at(way.pin.x, way.pin.z); pin(g, p[0], p[1], 1.25 * d); }
  };
  if (!map) return null;
  return <button type="button" class={`mini ${turns ? 'turns' : ''}`} ref={frame} tabIndex={-1} aria-label="Open the map" onClick={() => ui.open('map')}><div class="mini-sheet" ref={sheet} /><canvas class="mini-cab" ref={dot} /><span class="mini-dim" /><TurnSign /><b class="mini-ref" ref={ref}>A1</b>{light && <b class="mini-light" data-light={light}>{lights[light]}</b>}</button>;
}
