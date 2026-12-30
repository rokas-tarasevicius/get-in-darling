/** Setting up a cruise with the knobs on the dash: what month, what time, what weather, and where. */
import type { JSX, TargetedPointerEvent } from 'preact';
import { useRef } from 'preact/hooks';
import type { WeatherPreset } from '../../contracts';
import { useUi } from '../core';
import { MONTHS, WEATHER_WORDS, clockText, money } from '../format';
import { Icon, PadArm, weatherIcon } from '../icons';
import { Back, Led, Plate, Press, Scope } from '../parts';
import type { CruiseSet } from '../state';

const SKIES: WeatherPreset[] = ['clear', 'cloudy', 'drizzle', 'rain', 'storm', 'fog', 'snow', 'windy', 'heat'];
const wrap = (n: number, by: number): number => ((n % by) + by) % by;

/** A real knob: `n` clicks round three quarters of a turn, or the whole way for the clock. */
function Knob({ label, value, n, full, marks, onTurn, words, first }: { label: string; value: number; n: number; full?: boolean; marks: (i: number) => JSX.Element | string | null; onTurn: (to: number) => void; words: string; first?: boolean }): JSX.Element {
  const ui = useUi(), sweep = full ? 360 : 280, each = full ? sweep / n : sweep / (n - 1), at = (i: number): number => (full ? i * each : i * each - 140), grab = useRef<{ x: number; from: number } | null>(null);
  const to = (v: number): void => { const w = full ? wrap(v, n) : Math.max(0, Math.min(n - 1, v)); if (w !== value) { ui.actions.noise('ratchet'); onTurn(w); } };
  /** The mark nearest to there. In the gap at the bottom that is one of the two ends. */
  const markAt = (a: number): number => (full ? Math.round(wrap(a, 360) / each) : Math.round((Math.max(-140, Math.min(140, a)) + 140) / each));
  const angle = (e: TargetedPointerEvent<HTMLElement>): number => { const b = e.currentTarget.getBoundingClientRect(); return (Math.atan2(e.clientX - b.left - b.width / 2, -(e.clientY - b.top - b.height / 2)) * 180) / Math.PI; };
  return <div class="knob"><Press class="knob-dial" first={first} role="slider" label={label} aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={value} aria-valuetext={words} upright adjust={(by) => to(value + by)} onPress={(byHand) => { if (byHand) to(full ? value + 1 : wrap(value + 1, n)); else toStart(ui.root); }}>
    <span class="knob-face" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); grab.current = { x: e.clientX, from: value }; }} onPointerMove={(e) => { if (!grab.current || Math.abs(e.clientX - grab.current.x) < 4) return; grab.current.x = -1e9; to(markAt(angle(e))); }}
      onPointerUp={(e) => { const g = grab.current; grab.current = null; if (g && g.x !== -1e9) to(markAt(angle(e))); }}>
      {Array.from({ length: n }, (_, i) => { const m = marks(i), a = (at(i) * Math.PI) / 180; return <i key={i} class={`knob-mark ${i === value ? 'on' : ''}`} style={{ left: `${50 + Math.sin(a) * 45}%`, top: `${50 - Math.cos(a) * 45}%` }}>{m}</i>; })}
      <span class="knob-body" style={{ transform: `rotate(${at(value)}deg)` }}><i /></span></span>
    </Press><span class="knob-label">{label}</span><b class="knob-words">{words}</b><UpDown /></div>;
}
/** Happy with that: on to the red button. */
const toStart = (root: HTMLElement): void => root.querySelector<HTMLElement>('.starter')?.focus({ preventScroll: true });
/** Which keys turn whatever is lit. */
function UpDown(): JSX.Element | null { const d = useUi().device.value; return d === 'touch' ? null : <span class="knob-keys">{d === 'pad' ? <><PadArm way="up" /><PadArm way="down" /></> : <><kbd class="cap">↑</kbd><kbd class="cap">↓</kbd></>}</span>; }

export function Cruise(): JSX.Element {
  const ui = useUi(), s = ui.state, c = s.cruise.value, spots = s.spots.value, end = s.cruiseEnd.value, home = (): void => { s.cruiseEnd.value = null; if (end) ui.actions.quit(); else s.screen.value = 'title'; }, set = (p: Partial<CruiseSet>): void => { s.cruise.value = { ...c, ...p }; };
  const place = Math.max(0, spots.findIndex((x) => x.id === c.place)), spot = spots[place], hour = Math.round(c.minutes / 30) % 48, dark = c.minutes < 6 * 60 || c.minutes > 19 * 60;
  const sky = Math.max(0, SKIES.indexOf(c.weather));
  return <Scope class="cruise" onBack={home}><div class="cruise-shade" /><Back onPress={home} />
    <div class="cruise-top">{end && <p class="cruise-end">Last time out: {end.fares} fare{end.fares === 1 ? '' : 's'}, {money(end.takings)}{end.streets ? `, and ${end.streets} street${end.streets === 1 ? '' : 's'} you had never driven` : ''}.{end.best ? end.takings >= end.best ? ' Your best evening yet.' : ` Your best evening came to ${money(end.best)}.` : ''}</p>}
      <div class="readout"><Led text={clockText(hour * 30)} ghost="88:88" /><span>{MONTHS[c.month - 1]}</span><Icon name={weatherIcon(c.weather, dark)} /><span>{WEATHER_WORDS[c.weather]}</span></div></div>
    <div class="dash">
      <Knob label="Month" value={c.month - 1} n={12} marks={(i) => MONTHS[i][0]} words={MONTHS[c.month - 1]} onTurn={(v) => set({ month: v + 1 })} />
      <Knob label="Time" value={hour} n={48} full first marks={(i) => (i % 12 === 0 ? String(i / 2) : i % 2 ? null : '·')} words={clockText(hour * 30)} onTurn={(v) => set({ minutes: v * 30 })} />
      <Knob label="Weather" value={sky} n={SKIES.length} marks={(i) => <Icon name={weatherIcon(SKIES[i], dark)} />} words={WEATHER_WORDS[c.weather]} onTurn={(v) => set({ weather: SKIES[v] })} />
      <div class="where"><span class="knob-label">From</span>
        <Press class="where-plate" role="slider" label="From" aria-valuemin={0} aria-valuemax={Math.max(0, spots.length - 1)} aria-valuenow={place} aria-valuetext={spot?.name ?? 'Anywhere'} upright adjust={(by) => { if (spots.length) { set({ place: spots[wrap(place + by, spots.length)].id }); ui.actions.noise('plate'); } }} onPress={(byHand) => { if (!byHand) toStart(ui.root); else if (spots.length) set({ place: spots[wrap(place + 1, spots.length)].id }); }}><Plate name={spot?.name ?? 'Anywhere'} code={spot?.postcode} over={spot?.area || 'London'} /></Press>
        <span class="where-turn"><button type="button" tabIndex={-1} aria-label="Before" onClick={() => spots.length && set({ place: spots[wrap(place - 1, spots.length)].id })}><Icon name="back" /></button><small>{spots.length ? `${place + 1} of ${spots.length}` : ''}</small><button type="button" tabIndex={-1} aria-label="Next" onClick={() => spots.length && set({ place: spots[wrap(place + 1, spots.length)].id })}><Icon name="forward" /></button><UpDown /></span>
        <Press class="starter" onPress={() => { s.cruiseEnd.value = null; ui.actions.start({ kind: 'cruise', set: { ...c, minutes: hour * 30, place: spot?.id ?? '' } }); }}><span>Start</span></Press></div>
    </div></Scope>;
}
