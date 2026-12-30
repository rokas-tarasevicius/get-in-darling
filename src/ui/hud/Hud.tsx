/**
 * The driving view. Two things at the top take turns: the roof light while you look for work, and the mirror with the
 * meter in it while somebody is in the back. Everything else turns up when it matters and leaves again.
 */
import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { readCabKit, type WeatherPreset } from '../../contracts';
import { sunHeight } from '../../sim/clock';
import { useFrame, useUi } from '../core';
import { DAYS, MONTHS, clockText, curly, digits, distanceText, money } from '../format';
import { Icon, weatherIcon } from '../icons';
import { Cap, Led, Plate, RoofLight } from '../parts';
import type { Goal, Job, Marker, Meter, SlipShown, Street } from '../state';
import { Answers } from '../talk/Answers';
import { Subtitles } from '../talk/Subtitles';
import { bleep, cleanWords } from '../talk/clean';
import { settle, type Box, type Spot } from './rim';
import { requestFor } from '../switches';
import { Lessons } from './Lessons';
import { MiniMap } from '../map/MiniMap';

export function Hud(): JSX.Element {
  const ui = useUi(), s = ui.state, hud = s.settings.value.hud, away = s.sheets.value.length > 0, hired = isHired(s.job.value, s.meter.value), taken = hired || !!s.job.value?.coming, asked = s.talk.value.choices.length > 0;
  // Read the switches on the simulation clock. Only a change of position needs a render.
  const [kit, setKit] = useState(0);
  useFrame((_dt, sim) => {
    const k = sim && readCabKit(sim.cab);
    const next = (k?.mirrorUp || k?.mirrorBlocked ? 1 : 0) | (k?.lightsOff ? 2 : 0) |
      (k?.darkTunnel ? 4 : 0) | (k?.fittings?.mirror || k?.fittings?.lights ? 8 : 0) | (k?.heat ? 16 : 0);
    if (kit !== next) setKit(next);
  });
  const black = (kit & 7) === 7, noGlass = !!(kit & 1), lamps = !!(kit & 2);
  const requested = requestFor(s.prompt.value), heat = !!(kit & 16);
  const heater = requested === 'heat' || (!!(kit & 8) && [7, 12].includes(s.shift.value.month));
  // The thumb controls live outside this tree (src/ui/input), so they are told through the page what is going on. See styles/touch.css.
  useLayoutEffect(() => { const d = document.documentElement.dataset; d.cab = taken ? 'hired' : 'looking'; d.asked = asked ? 'yes' : 'no'; d.mirror = noGlass ? 'up' : 'down'; d.lamps = lamps ? 'off' : 'auto'; d.tunnel = black ? 'dark' : 'lit';
    d.request = requested ?? '';
    return () => { delete d.cab; delete d.asked; delete d.mirror; delete d.lamps; delete d.tunnel; delete d.request; };
  }, [taken, asked, noGlass, lamps, black, requested]);
  // A button that has been clicked would otherwise keep the focus, and go off again at every handbrake turn.
  return <div class={`hud hud-${hud} ${hired ? 'is-hired' : 'is-looking'} ${s.settings.value.view === 'seat' ? 'from-seat' : ''} ${away ? 'away' : ''}`} onMouseDown={(e) => e.preventDefault()}>
    {/* Pins lie under the words: they point the way, and somebody may be talking. */}
    {!black && <Markers />}<TopUnit hidden={noGlass} />
    {black ? <button type="button" class="tunnel-pause" aria-label="Pause" onClick={() => ui.open('pause')} /> : <>
    {heater && ui.device.value === 'touch' && <button type="button" class="heater" aria-label="Heat" aria-pressed={heat} onClick={() => ui.actions.heat?.()}>Heat</button>}
    {hud !== 'none' && <><Clock /><div class="corner"><MiniMap /><Goals /><StreetPlate /><Speed /></div></>}
    {hud === 'none' && <button type="button" class="pause-button lone-pause" aria-label="Stop the clock" onClick={() => ui.open('pause')}><Icon name="pause" /></button>}
    <Slips /><Prompt />{!requested && <Lessons />}</>}<Answers />
  </div>;
}
/** Mirror and meter come down when somebody sits in the back, not while they are still crossing the road. */
const isHired = (job: Job | null, meter: Meter): boolean => job !== null && !job.coming && meter.state !== 'for-hire' && meter.state !== 'off';

/** Roof light, or mirror and meter, and the words underneath. */
function TopUnit({ hidden }: { hidden: boolean }): JSX.Element {
  const ui = useUi(), s = ui.state, meter = s.meter.value, job = s.job.value, view = s.settings.value.view, talk = s.talk.value;
  const hired = isHired(job, meter);
  const unit = useRef<HTMLDivElement>(null), glass = useRef<HTMLDivElement>(null), rest = useRef({ x: 0, y: 0, width: 0, height: 0, lift: 1 }), down = useRef(hired ? 1 : 0), drawn = useRef(-1), shift = useRef(0);
  useLayoutEffect(() => {
    const measure = (): void => { const u = unit.current, g = glass.current; if (!u || !g) return; const r = g.getBoundingClientRect(); rest.current = { x: r.left, y: r.top - shift.current, width: r.width, height: r.height, lift: u.offsetTop + u.offsetHeight + 24 }; drawn.current = -1; };
    measure(); const o = new ResizeObserver(measure); o.observe(ui.root); if (unit.current) o.observe(unit.current); return () => o.disconnect();
  }, [view, hidden]);
  useFrame((dt) => {
    const want = hired ? 1 : 0, m = ui.mirror; let p = down.current;
    if (p !== want && ui.state.settings.peek().reducedMotion) down.current = p = want;
    if (p !== want) { p += (want - p) * (1 - Math.exp(-dt * 7)); if (Math.abs(want - p) < 0.003) p = want; down.current = p; }
    m.alpha = p > 0 && !hidden && view !== 'seat' && !ui.state.sheets.peek().length ? 1 : 0;
    if (p === drawn.current || !unit.current) return;
    const r = rest.current, y = Math.round((p - 1) * r.lift); drawn.current = p; shift.current = y;
    unit.current.style.transform = y ? `translate3d(0,${y}px,0)` : ''; unit.current.style.visibility = p === 0 ? 'hidden' : '';
    m.x = r.x; m.y = r.y + y; m.width = r.width; m.height = r.height;
  });
  useEffect(() => () => { ui.mirror.alpha = 0; }, []);
  const who = talk.line ? talk.speaker : null, via = talk.line?.via;
  const label = who ? (via === 'phone' ? `${who.name}, on the phone` : via === 'radio' ? `${who.name}, on the radio` : who.name) : job ? job.people.map((p) => p.name).join(' & ') : '';
  return <div class={`top ${hired ? 'hired' : 'looking'} ${hidden || view === 'seat' ? 'no-glass' : ''}`}>
    <div class="top-light"><RoofLight on={meter.state === 'for-hire'} />{meter.state === 'off' && <span class="strip top-off">Light off. Nobody will wave.</span>}</div>
    <div class="unit" ref={unit}>
      <span class="unit-stalk" />
      <div class="unit-case"><div class="glass" ref={glass}><span class="glass-shine" /></div><MeterFace /></div>
      {s.settings.value.names && label && <span class="tape" style={who ? { '--who': who.colour } : undefined}><span>{label}</span></span>}
    </div>
    <Subtitles />
  </div>;
}

function MeterFace(): JSX.Element {
  const m = useUi().state.meter.value;
  return <div class={`meter meter-${m.state}`}>
    <span class="meter-row"><span class={m.state === 'hired' || m.state === 'free' ? 'lamp lit' : 'lamp'}>Hired</span><span class={m.state === 'stopped' ? 'lamp lit' : 'lamp'}>Stopped</span></span>
    <Led class="meter-fare" text={m.state === 'free' ? 'FrEE' : digits(m.fare).padStart(5, '!')} ghost="88.88" />
    <span class="meter-row"><span class="lamp">Fare £</span><span class="lamp">Tariff <Led text={String(m.tariff)} /></span></span>
  </div>;
}

function Clock(): JSX.Element {
  const ui = useUi(), time = useRef<HTMLSpanElement>(null), was = useRef(-1), rate = ui.state.settings.value.frameRate, count = useRef<HTMLElement>(null), tally = useRef({ n: 0, from: 0, last: 0 });
  const [sky, setSky] = useState<{ w: WeatherPreset; c: number; dark: boolean; date: string } | null>(null);
  useFrame((_dt, sim) => {
    if (count.current) { const k = tally.current, now = performance.now(); /* by the clock on the wall: `ui.real` stops at a tenth of a second */ if (now - k.last > 10000) { k.n = 0; k.from = now; } else k.n++; k.last = now; if (now - k.from >= 500) { count.current.textContent = String(Math.round((k.n * 1000) / (now - k.from))); k.n = 0; k.from = now; } }
    if (!sim) return; const m = Math.floor(sim.clock.minutes); const stamp = (sim.clock.month * 32 + sim.clock.day) * 1440 + m;
    if (stamp === was.current && sky?.w === sim.weather.preset) return;
    was.current = stamp; const text = time.current?.querySelector('.led-on'); if (text) text.textContent = clockText(m);
    const height = sunHeight(sim.clock), lit = height > 0.12 ? 'day' : height > -0.1 ? 'dusk' : 'night'; if (ui.root.dataset.lit !== lit) ui.root.dataset.lit = lit;
    const c = Math.round(sim.weather.temperature), date = sim.clock.month === 6 ? DAYS[sim.clock.weekday] : `${DAYS[sim.clock.weekday].slice(0, 3)} ${sim.clock.day} ${MONTHS[sim.clock.month - 1].slice(0, 3)}`, dark = lit === 'night';
    if (!sky || sky.w !== sim.weather.preset || sky.c !== c || sky.dark !== dark || sky.date !== date) setSky({ w: sim.weather.preset, c, dark, date });
  });
  // The button that changes the view stands beside the clock, outside this tree, however big the figures are.
  const strip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const e = strip.current, { style } = document.documentElement; if (!e) return; const o = new ResizeObserver(() => style.setProperty('--clock-w', `${Math.ceil(e.offsetWidth)}px`)); o.observe(e); return () => { o.disconnect(); style.removeProperty('--clock-w'); }; }, []);
  return <div class="clock strip" ref={strip}>{rate && <span class="clock-rate"><b ref={count}>60</b> fps</span>}<span ref={time}><Led text="00:00" /></span>{sky && <span class="clock-sky"><Icon name={weatherIcon(sky.w, sky.dark)} title={sky.w} /><span class="clock-c">{sky.c}°</span><span class="clock-date">{sky.date}</span></span>}
    <button type="button" class="pause-button" tabIndex={-1} aria-label="Stop the clock" onClick={() => ui.open('pause')}><Icon name="pause" /></button></div>;
}

/** Comes up as you turn into a street, and once is enough if you only went round the block. */
function StreetPlate(): JSX.Element {
  const ui = useUi(), now = ui.state.street.value, name = now?.name ?? '', [up, setUp] = useState<{ street: Street; key: number } | null>(null), [here, setHere] = useState(false), n = useRef(0), last = useRef({ name: '', at: -1e9 });
  useEffect(() => {
    if (!name) { setHere(false); return; } const t = performance.now(); if (name === last.current.name && t - last.current.at < 20000) return;
    const on = window.setTimeout(() => { last.current = { name, at: performance.now() }; setUp({ street: ui.state.street.peek()!, key: ++n.current }); setHere(true); ui.actions.noise('plate'); }, 140), off = window.setTimeout(() => setHere(false), 5200);
    return () => { clearTimeout(on); clearTimeout(off); };
  }, [name]);
  // The count of streets arrives a moment after the name.
  const s = up && now?.name === up.street.name ? now : up?.street;
  return <div class={`street ${here ? 'here' : ''}`} aria-live="off">{up && s && <Plate key={up.key} name={s.name} code={s.postcode} over={s.borough} />}{(up?.street.fresh || s?.fresh) && <span class="street-new" key={`n${up?.key}`}>{s?.known ? `New one. That’s ${s.known.toLocaleString('en-GB')}` : 'New one'}</span>}</div>;
}

function Speed(): JSX.Element {
  const ui = useUi(), number = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), sign = useRef<HTMLSpanElement>(null), was = useRef({ mph: -1, limit: -1, over: false });
  useFrame((_dt, sim) => {
    if (!sim) return; const w = was.current, mph = Math.round(Math.abs(sim.cab.speed) * 2.23694), limit = ui.state.simMap.peek()?.graph.edges[sim.cab.edge]?.limitMph ?? 20;
    if (mph !== w.mph) { w.mph = mph; if (number.current) number.current.textContent = String(mph); }
    if (limit !== w.limit) { w.limit = limit; if (sign.current) sign.current.textContent = String(limit); }
    // A little grace on the way up and more on the way down, so the sign does not flicker.
    const over = mph > limit + (w.over ? 0 : 2); if (over !== w.over) { w.over = over; box.current?.classList.toggle('over', over); }
  });
  return <div class="speed" ref={box}><span class="limit" ref={sign} aria-hidden="true">20</span><span class="strip"><b ref={number}>0</b><small>mph</small></span></div>;
}

/** Little biro drawings, one for each kind of thing a passenger can want. */
const DOODLES: Partial<Record<Goal['kind'], string>> = {
  'arrive-by': 'M12 5.6a7.6 7.6 0 1 0 .4 0M12 8.6v4.8l3 1.7M10.2 2.7l3.7.2M12 3v2.4', smooth: 'M4.8 8.4h11.4v7.8c0 2-1.4 3.4-3.4 3.4H8.2c-2 0-3.4-1.4-3.4-3.4zM16.2 10.2c4.6-.9 4.7 5.4 0 5.3', follow: 'M3 16.5V7.2h11v9.3M14 10.2h3.7l3.3 3.5v2.8H3M6 18.9a1.7 1.7 0 1 0 .1 0M16.6 18.9a1.7 1.7 0 1 0 .1 0',
  'lose-tail': 'M2.8 12.2c4.6-6.4 13.8-6.4 18.4 0-4.6 6-13.8 6-18.4 0zM8.6 12a2.4 2.4 0 1 0 .2-.8', slow: 'M4 9.2h6.2L4.2 17h6.4M13.4 4.2h5.4l-5.3 6.3h5.7', scenic: 'M2 17.2h20M5.2 17V8M18.8 17V8M2 13c1.6-.7 2.6-2.3 3.2-5 2.4 6.6 11.2 6.6 13.6 0 .6 2.7 1.6 4.3 3.2 5', 'beat-satnav': 'M6 21V3.8M6 4.8c4-2.3 6.3 2.3 11.4-.2l-.2 8c-5 2.3-7.2-2-11.2.2', wait: 'M7 3.8h10M7 20.2h10M8.2 4c0 5.2 7.6 5 7.6 8s-7.6 3-7.6 8M15.8 4c0 5.2-7.6 5-7.6 8s7.6 3 7.6 8',
  turn: 'M6.4 20.8V10.2c.2-7.6 11.2-7.7 11.3 0v6.2M13.2 12.4l4.5 4.7 4.2-4.9', way: 'M5.8 20.8v-7.4c0-3 1.3-4.6 4.5-4.6h9.2M15 4.1l4.9 4.7-4.6 4.8',
  do: 'M7.2 7.2h9.6c5.6.2 5.6 9.4 0 9.6H7.4c-5.9-.2-5.8-9.5-.2-9.6M16.4 9.6a2.5 2.5 0 1 0 .2 0', never: 'M12 3.7a8.4 8.4 0 1 0 .4 0M6.2 6.2c4 3.6 7.8 7.5 11.8 11.7',
};
function GoalMark({ goal: g }: { goal: Goal }): JSX.Element {
  const tea = g.kind === 'smooth' && g.level !== undefined ? 19.3 - 10.3 * Math.max(0, Math.min(1, g.level)) : null;
  return <span class="goal-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    {tea !== null && <path d={`M5.3 ${tea.toFixed(1)}h10.4V16c0 1.9-1.2 3.2-3 3.2H8.3c-1.8 0-3-1.3-3-3.2z`} fill="#b98a4e" stroke="none" />}
    <path d={DOODLES[g.kind] ?? 'M12 4v10M12 18v1'} opacity={g.state === 'missed' ? 0.5 : 1} />
    {g.state === 'done' && <path d="M3.5 13.5l5.7 6.3C12.5 12 17 6.5 23.5 2" stroke-width="2.6" />}{g.state === 'missed' && <path d="M3 4.5c6 5 12 10.5 18.5 15.5M20.5 3.5C15 9 9 14.5 3.5 21" stroke-width="2.3" />}
  </svg></span>;
}
/** A slip off the receipt pad, stuck to the dash. In full when it is news, short when it is not. */
function Goals(): JSX.Element | null {
  const ui = useUi(), job = ui.state.job.value, way = ui.state.way.value, [full, setFull] = useState(true), told = useRef(new Set<string>()), who = job ? job.people.map((p) => p.id).join() + job.to : '';
  // Something going back and forth between fine and not fine is only news the first time.
  const news = job ? job.goals.filter((g) => !told.current.has(who + g.kind + g.state)).map((g) => g.kind + g.state).join() : '';
  useEffect(() => { told.current.clear(); }, [who]);
  useEffect(() => { for (const g of job?.goals ?? []) told.current.add(who + g.kind + g.state); if (!news && full) return; if (news) setFull(true); }, [news, who]);
  useEffect(() => { if (!full) return; const t = window.setTimeout(() => setFull(false), 8000); return () => clearTimeout(t); }, [full, news, who]);
  // What has been done is ticked, stays for a moment and leaves the slip. The receipt remembers it.
  const [gone, setGone] = useState<readonly string[]>([]), done = job ? job.goals.filter((g) => g.state === 'done').map((g) => who + g.kind + g.text) : [], all = done.join('|');
  useEffect(() => { setGone((was) => was.filter((k) => done.includes(k))); if (!all) return; const t = window.setTimeout(() => setGone(done), 5000); return () => clearTimeout(t); }, [all]);
  if (!job) return <NextJob />;
  // Nobody has said where to yet.
  if (!job.to) return null;
  const goals = job.goals.filter((g) => g.state !== 'done' || !gone.includes(who + g.kind + g.text));
  const written = ui.state.settings.value.swearing ? curly : (text: string) => curly(bleep(text));
  return <div class={`goals ${full || !goals.length ? 'full' : 'folded'}`}>
    <div class={`goals-to ${job.vague ? 'said' : ''}`}><small>{job.vague ? 'They said' : job.first ? 'First' : 'To'}</small><span>{job.vague ? `“${written(job.to)}”` : curly(job.to)}</span>{way.route && way.metres > 0 && <em>{distanceText(way.metres)}</em>}</div>
    {goals.map((g) => <div class={`goal goal-${g.state} ${g.keep ? 'goal-keep' : ''}`} key={g.kind + g.text}><GoalMark goal={g} /><span class="goal-words"><span class="goal-text">{written(g.text)}</span>{g.note && <span class="goal-note">{written(g.note)}</span>}</span></div>)}
  </div>;
}

/** "Fergal, Euston, 19:20", or that he is standing there already. */
export const bookingWords = (n: { who?: string; place: string; time: string; late?: boolean }): string => [n.who, n.place, n.late ? 'waiting for you' : n.time].filter(Boolean).join(', ');
/** Between fares the same slip says where the next story is waiting, and lets you skip the empty road to it. */
function NextJob(): JSX.Element | null {
  const ui = useUi(), s = ui.state, shift = s.shift.value, skip = s.can.value.skip, touch = ui.device.value === 'touch';
  // Off the books there is nobody booked, but it is still nice to know what the evening has come to.
  if (shift.mode === 'cruise' && shift.takings > 0) return <div class="goals next"><div class="goals-to"><small>So far</small><span>{money(shift.takings)}</span></div></div>;
  if (shift.mode !== 'story' || (!shift.next && !shift.home)) return null;
  const inside = <><div class="goals-to"><small>{shift.home ? 'Done' : 'Booking'}</small><span>{shift.home ? 'Back to the hut' : curly(bookingWords(shift.next!))}</span></div>{skip && <div class="goals-skip">{touch ? 'Tap to go straight there' : <><Cap action="later" /> straight there</>}</div>}</>;
  return skip ? <button type="button" class="goals next" tabIndex={-1} onClick={() => ui.actions.skip?.()}>{inside}</button> : <div class="goals next">{inside}</div>;
}

/** What to do now, in the game's own few words. Waits while there is something to answer. */
function Prompt(): JSX.Element | null {
  const ui = useUi(), s = ui.state, words = s.prompt.value, able = s.can.value.throwOut, who = s.job.value?.people.map((p) => p.id).join() ?? '', offered = useRef(''), [out, setOut] = useState(false), [asking, setAsking] = useState(false), fill = useRef<HTMLElement>(null), touch = ui.device.value === 'touch';
  // Every red light is a chance to throw somebody out. It is only worth saying once a ride, when you have stood still long enough to be thinking about it.
  useEffect(() => { if (!able || offered.current === who) { setOut(false); return; } const a = window.setTimeout(() => { offered.current = who; setOut(true); }, 9000), b = window.setTimeout(() => setOut(false), 17000); return () => { clearTimeout(a); clearTimeout(b); }; }, [able, who]);
  // One slip of a finger is no way to lose a passenger: hold it, or say it twice.
  useFrame(() => { if (asking !== ui.out.asking) setAsking(ui.out.asking); if (fill.current) fill.current.style.transform = `scaleX(${ui.out.fill})`; });
  const eject = able && (out || asking) && <button type="button" class={`prompt strip out ${asking ? 'sure' : ''}`} tabIndex={-1} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); if (ui.out.press()) ui.actions.throwOut?.(); }} onPointerUp={() => ui.out.release()} onPointerCancel={() => ui.out.drop()} onContextMenu={(e) => e.preventDefault()}>
    {asking && <i class="out-fill" ref={fill} />}<Cap action="out" /><span>{asking ? touch ? 'Out? Hold it, or tap again' : 'Out? Hold it, or press again' : '“Out you get.”'}</span></button>;
  if (asking && (s.talk.value.choices.length || s.lesson.value)) return <div class="prompts over">{eject}</div>;
  const request = requestFor(words), text = s.settings.value.swearing ? words : bleep(words);
  if (s.talk.value.choices.length || (s.lesson.value && !request) || (!words && !eject)) return null;
  if (request) return <div class="prompts"><div class="prompt strip equipment" role="status"><Cap action={request} />{curly(text.slice(text.indexOf('·') + 1).trim())}</div></div>;
  return <div class="prompts">{words && <div class="prompt strip" role="status" key={words}>{curly(text)}</div>}{eject}</div>;
}

const STAY: Record<SlipShown['kind'], number> = { tip: 4200, fare: 5200, cost: 4200, fine: 6000, radio: 3600, note: 4200, left: 4600, sound: 2400 };
/** They wait their turn: three at a time where there is room, one on a phone. Each starts its own clock when it is put up. */
function Slips(): JSX.Element {
  const ui = useUi(), all = ui.state.slips.value.filter((s) => s.kind !== 'sound' || ui.state.settings.value.sounds);
  // On a phone this strip of windscreen belongs to the passenger first. Leave
  // unsent notices in the queue, with their full reading time, until it is free.
  const phone = ui.device.value === 'touch' && ui.layout.value !== 'desk';
  const wait = phone && (ui.state.talk.value.line || ui.state.talk.value.choices.length || (ui.state.settings.value.sounds && ui.state.caption.value));
  return <div class="slips" role="status">{all.slice(0, wait ? 0 : ui.layout.value === 'desk' ? 3 : 1).map((s) => <SlipView key={s.key} slip={s} />)}</div>;
}
function SlipView({ slip }: { slip: SlipShown }): JSX.Element {
  const s = useUi().state.settings.value.swearing || slip.kind === 'fare' ? slip : cleanWords(slip);
  const ui = useUi(), [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const stay = s.kind === 'note' ? Math.max(STAY.note, s.text.length * 55) : STAY[s.kind] /* a long one takes longer to read */, a = window.setTimeout(() => setLeaving(true), stay), b = window.setTimeout(() => { ui.state.slips.value = ui.state.slips.peek().filter((x) => x.key !== s.key); }, stay + 260);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  return <div class={`slip slip-${s.kind} ${s.kind === 'note' ? s.tone ?? '' : ''} ${leaving ? 'leaving' : ''}`}>{
    s.kind === 'tip' ? <><b>{money(s.amount, { sign: true })}</b><span>{s.amount < 0 ? 'off the tip' : 'tip'}: {curly(s.why)}</span></>
      : s.kind === 'fare' ? <><b>{money(s.amount)}</b><span>{curly(s.what)}</span>{s.tip ? <span>, {money(s.tip)} tip</span> : null}</>
        : s.kind === 'fine' ? <><small>Penalty charge</small><b>{money(s.amount, { short: true })}</b><span>{curly(s.what)}{s.where ? <><br />{curly(s.where)}</> : null}</span>{s.points ? <em>{s.points} points</em> : null}</>
          : s.kind === 'radio' ? <><b>{s.station}</b><span>{curly(s.what)}</span></>
              : s.kind === 'cost' ? <><b>{money(-Math.abs(s.amount))}</b><span>{curly(s.what)}</span></> : s.kind === 'left' ? <><small>Left in the back</small><span>{curly(s.what)}</span></>
                : s.kind === 'sound' ? <span>[{s.text}]</span> : <span>{curly(s.text)}</span>
  }</div>;
}

/** Everything on the glass that a mark must not lie on. The thumb controls stand outside this tree. */
const GLASS = '.mini, .goals, .speed .strip, .street.here, .clock, .pause-button, .unit-case, .unit > .tape, .roof, .top-off, .sub, .prompt, .lesson, .answer, .slip, .heater', THUMBS = '.bl-touch button';
/** Hands up at the kerb and the pin where the ride ends. A small pool of nodes, moved with transforms only. */
function Markers(): JSX.Element {
  const ui = useUi(), glass = useRef<{ at: number; boxes: Box[]; rem: number }>({ at: 0, boxes: [], rem: 16 }), rim = useRef(new Map<number, Spot>());
  /** Those out of sight, moved to where they cover nothing. What is on the glass is only measured now and then. */
  const aside = (all: readonly Marker[]): Map<number, Spot> => {
    // Two arms behind us are enough to turn round for on a phone.
    const few = ui.layout.peek() === 'desk' ? 4 : 2, out = all.filter((m) => m.edge).sort((a, b) => Number(a.kind === 'hail') - Number(b.kind === 'hail') || a.distance - b.distance).filter((m, i, l) => m.kind !== 'hail' || l.slice(0, i).filter((x) => x.kind === 'hail').length < few), old = rim.current, now = performance.now(), g = glass.current; if (!out.length) { if (old.size) rim.current = new Map(); return rim.current; }
    if (now - g.at > 250) { g.at = now; g.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; g.boxes = [...ui.root.querySelectorAll(GLASS), ...document.querySelectorAll(THUMBS)].flatMap((e) => { const r = e.getBoundingClientRect(); return r.width > 3 && r.height > 3 && getComputedStyle(e).visibility !== 'hidden' ? [{ x: r.left - 4, y: r.top - 4, w: r.width + 8, h: r.height + 8 }] : []; }); }
    const at = settle(out, out.map((m) => old.get(m.id)), g.boxes, { side: g.rem * 1.7, up: g.rem * 2.7, down: g.rem * 1.45 }, innerWidth, innerHeight); return (rim.current = new Map(out.map((m, i) => [m.id, at[i]])));
  };
  const box = useRef<HTMLDivElement>(null), pool = useRef(new Map<number, { el: HTMLElement; x: number; y: number; far: number; edge: boolean | null; seen: boolean }>());
  useFrame((_dt, _sim, live) => {
    const p = pool.current; if (!live.markers.length && !p.size) return;
    for (const m of p.values()) m.seen = false;
    const moved = aside(live.markers);
    for (const m of live.markers) {
      if (m.edge && !moved.has(m.id)) continue;
      let e = p.get(m.id);
      if (!e) { const el = document.createElement('div'); el.className = `mark mark-${m.kind}`; el.innerHTML = markerInside(m); box.current?.append(el); e = { el, x: NaN, y: NaN, far: -1, edge: null, seen: true }; p.set(m.id, e); }
      e.seen = true;
      const to = moved.get(m.id) ?? m, x = Math.round(to.x), y = Math.round(to.y), far = m.distance < 30 ? 0 : Math.round(m.distance / 9);
      if (x !== e.x || y !== e.y) { e.x = x; e.y = y; e.el.style.transform = `translate3d(${x}px,${y}px,0)`; }
      if (far !== e.far) { e.far = far; e.el.lastElementChild!.textContent = far ? distanceText(m.distance) : ''; }
      if (m.edge !== e.edge) { e.edge = m.edge; e.el.classList.toggle('edge', m.edge); }
    }
    for (const [id, m] of p) if (!m.seen) { m.el.remove(); p.delete(id); }
  });
  return <div class="marks" ref={box} aria-hidden="true" />;
}
const markerInside = (m: Marker): string => `<span class="mark-head">${m.kind !== 'hail' && m.kind !== 'story' ? '' : '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.6 21v-3.5L5.3 13c-.7-1 .6-2 1.5-1.2l1.8 1.6V5.6c0-1.5 2.1-1.5 2.1 0V11V3.9c0-1.5 2.2-1.5 2.2 0V11V5c0-1.5 2.1-1.5 2.1 0v6.6V7.8c0-1.4 2-1.4 2 0v7.4c0 2-1.3 2.7-1.3 5.8"/></svg>'}</span><span class="mark-far"></span>`;
