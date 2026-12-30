/**
 * The green shelter, seen from the bench: who is in on the chalkboard, what is on under the plastic, what you owe in the
 * cash book, what people left behind on the nails, and the big map with a thread on it for every story you have driven.
 */
import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { useFrame, useUi } from '../core';
import { MONTHS, curly, money } from '../format';
import { Icon } from '../icons';
import { cotton, pin } from '../map/marks';
import { Atlas } from '../map/atlas';
import { atlasFor } from '../map/shared';
import { Plate, Press, Scope } from '../parts';
import type { Hut as Data } from '../state';
import { bleep } from '../talk/clean';
import { WindowSign } from './RunWall';
import { focusFirst, scopeOf } from '../nav';
import { Answers } from '../talk/Answers';
import { Subtitles } from '../talk/Subtitles';
import { company, face } from './company';
import still from './shelter.webp';

export function Hut(): JSX.Element | null {
  const ui = useUi(), s = ui.state, h = s.hut.value, talking = !!s.talk.value.active || s.talk.value.line !== null || s.talk.value.choices.length > 0;
  useLayoutEffect(() => {
    if (ui.device.peek() === 'touch' || s.sheets.peek().length) return;
    const scope = scopeOf(ui.root); if (scope) focusFirst(scope);
  }, [talking]);
  if (!h) return null;
  const next = s.year.value, out = next?.over ? 'The year is done' : next ? `${MONTHS[next.month - 1]} next` : 'Home time';
  return <><Scope class={`hut ${talking ? 'listening' : ''}`} inert={talking} onBack={() => ui.open('pause')}>
    <HutWall />
    <div class="hut-in">
      <Board h={h} /><Menu h={h} /><WallMap /><Nails h={h} /><CashBook h={h} /><WindowSign h={h} />
    </div>
    <nav class="hut-out"><Press class="go" onPress={() => ui.actions.go('arch')}><Plate name="The arch" code="SE1" over="Shelley’s repairs" /></Press><Press class="go" onPress={() => ui.actions.go('year')}><Plate name="Next shift" code={next && ui.layout.value === 'desk' ? MONTHS[next.month - 1].slice(0, 3) : undefined} over={out} /></Press></nav>
    <button type="button" class="hut-pause pause-button" aria-label="Stop" onClick={() => ui.open('pause')}><Icon name="pause" /></button>
  </Scope>{talking && <HutTalk />}</>;
}
export const HutWall = ({ dark }: { dark?: boolean }): JSX.Element => <div class={`hut-wall ${dark ? 'dark' : ''}`}><i class="hut-rail" /><i class="hut-shelf" /><i class="hut-lamp" /></div>;

/** The same words and answers as in the cab, with everybody who is in on the benches. Whoever has no place in the picture, or sits beyond the edge of a narrow screen, has a photograph by their words. */
export function HutTalk(): JSX.Element {
  const ui = useUi(), t = ui.state.talk.value;
  // Stop on the calendar cue, before either of the two questions.
  const shown = useRef(false);
  useLayoutEffect(() => {
    if (t.tearPage && !shown.current) { shown.current = true; ui.open('leaf'); }
  }, [t.tearPage]);
  const who = t.speaker?.id, there = company(t.room ?? [], who), seen = there.some((p) => p.id === who), portrait = who ? face(who) : undefined;
  return <Scope class="hut-talk" onBack={() => ui.open('pause')}>
    <div class="hut-room" aria-hidden="true"><img class="hut-still" src={still} alt="" />{there.map((p) => <img key={p.id} class={`hut-who ${p.id === who ? 'talks' : ''}`} src={p.src} style={p.style} alt="" />)}</div><i class="hut-dusk" />
    <button type="button" class="hut-hush" data-first="" aria-label="Go on" onClick={() => { if (!t.choices.length) ui.actions.hurry?.(); }} />
    <button type="button" class="scene-pause pause-button" aria-label="Pause" onClick={() => ui.open('pause')}><Icon name="pause" /></button>
    {t.leave && <Press class="hut-leave" onPress={() => ui.actions.leaveTalk?.()}>Leave them talking</Press>}
    <div class={`hut-words ${seen ? 'seen' : ''}`}>{portrait && <img class="hut-face" src={portrait} alt="" />}{ui.state.settings.value.names && t.speaker && <span class="tape" style={{ '--who': t.speaker.colour }}><span>{t.speaker.name}</span></span>}<Subtitles /></div><Answers /></Scope>;
}

function Board({ h }: { h: Data }): JSX.Element {
  const ui = useUi(), first = h.regulars.findIndex((r) => r.state === 'new');
  const written = ui.state.settings.value.swearing ? curly : (s: string) => curly(bleep(s));
  return <section class="board"><div class="board-slate"><h2>In tonight</h2>
    <ul>{h.regulars.map((r, i) => <li key={r.id} class={`who who-${r.state}`}>{r.state === 'gone' ? <span class="who-row"><b>{r.name}</b></span> : <Press class="who-row" first={i === first} disabled={r.state === 'out'} onPress={() => ui.actions.sitWith(r.id)}><b>{r.name}</b><span>{written(r.doing)}</span></Press>}</li>)}</ul>
    <p class="board-word">{written(h.word)}</p></div><i class="board-ledge" /></section>;
}

function Menu({ h }: { h: Data }): JSX.Element {
  const ui = useUi(), sections = [...new Set(h.food.map((f) => f.section))];
  return <section class="menu"><i class="pinned a" /><i class="pinned b" /><h2>Big Reet’s</h2><p class="menu-sub">Everything comes with tea. Except the tea</p>
    {sections.map((x) => <div class="menu-part" key={x}><h3>{x}</h3>{h.food.filter((f) => f.section === x).map((f) => <Press key={f.id} class={`dish dish-${f.state}`} disabled={f.state !== 'on' || f.price > h.cash} onPress={() => ui.actions.order(f.id)}><span class="dish-name">{curly(f.name)}{f.state === 'had' && <Icon name="tick" class="dish-tick" />}</span><span class="dish-dots" /><span class="dish-price">{f.state === 'off' ? <em>off</em> : money(f.price)}</span><small>{curly(f.note)}</small></Press>)}</div>)}
    <i class="menu-shine" /></section>;
}

function CashBook({ h }: { h: Data }): JSX.Element {
  const ui = useUi(), rows = h.ledger.slice(-9), r = h.record, swear = ui.state.settings.value.swearing;
  return <section class="book-open"><div class="page page-l"><div class="page-head"><span>What</span><span>£</span></div>{rows.map((x, i) => <div class={`entry ${x.amount < 0 ? 'less' : ''}`} key={i}><span>{curly(swear ? x.what : bleep(x.what))}</span><span>{money(x.amount, { bare: true })}</span></div>)}</div>
    <div class="page page-r">
      {r && <p class="page-note">{r.fares} fares, {money(r.takings, { short: true })} in{r.beaten ? `, quicker than the sat-nav ${r.beaten === 1 ? 'once' : r.beaten === 2 ? 'twice' : `${r.beaten} times`}` : ''}.</p>}
      <div class="tin"><span>In the tin</span><b>{money(h.cash)}</b></div>
      {!!h.cabBalance && <div class="rent"><span>Still owing on the cab</span><b>{money(h.cabBalance)}</b></div>}
      {h.rent.due > 0 && <div class="rent"><span>Rent on the cab, {h.rent.by}</span>{h.rent.paid ? <b class="stamp">Paid</b> : <Press class="biro-button" onPress={() => { ui.actions.payRent(); ui.actions.noise('stamp'); }}>Pay {money(h.rent.due)}</Press>}</div>}
      {h.streets && <p class="page-note">{h.streets.count.toLocaleString('en-GB')} streets driven. {(h.streets.share * 100).toFixed(1)}% of the job.</p>}
      {!!h.points && <span class="pink">Licence<b>{h.points} point{h.points === 1 ? '' : 's'}</b></span>}
    </div></section>;
}

function Nails({ h }: { h: Data }): JSX.Element | null {
  const ui = useUi(); if (!h.lost) return null; const last = h.lost;
  const written = ui.state.settings.value.swearing ? curly : (s: string) => curly(bleep(s));
  return <section class="nails"><h2 class="nails-head">Left behind</h2>{last.length ? last.map((x) => <Press key={x.id} class="tag" onPress={() => ui.actions.handIn?.(x.id)}><span><b>{written(x.thing)}</b><small>{written(x.from)}</small><em>Hand it in</em></span></Press>) : <p class="nails-none">Nothing tonight. They are learning.</p>}</section>;
}

/** The Knowledge map: laminated, pinned to the boards, a cotton for every story so far. */
function WallMap(): JSX.Element {
  const ui = useUi(), map = ui.state.simMap.value, threads = ui.state.map.value.cotton ?? [], c = useRef<HTMLCanvasElement>(null), seen = useRef(-1);
  useEffect(() => { seen.current = -1; }, [map, threads]);
  useFrame(() => {
    const e = c.current; if (!e || !map) return; const atlas = atlasFor(map); if (atlas.busy) atlas.work(4); if (seen.current === atlas.version && e.width > 1) return; seen.current = atlas.version;
    const d = Math.min(2, devicePixelRatio || 1), w = e.clientWidth, h = e.clientHeight; if (!w) return; if (e.width !== Math.round(w * d)) { e.width = Math.round(w * d); e.height = Math.round(h * d); }
    const b = map.bounds, k = Math.max(w / (b.maxX - b.minX), h / (b.maxZ - b.minZ)) * 1.02, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, x0 = cx - w / 2 / k, z0 = cz - h / 2 / k, lv = Atlas.level(k), span = Atlas.span(lv), g = e.getContext('2d')!, at = (x: number, z: number): [number, number] => [(x - x0) * k * d, (z - z0) * k * d];
    g.fillStyle = '#f3eedf'; g.fillRect(0, 0, e.width, e.height); for (let j = Math.floor(z0 / span); j <= (z0 + h / k) / span; j++) for (let i = Math.floor(x0 / span); i <= (x0 + w / k) / span; i++) { const t = atlas.tile('ground', lv, i, j, 0, true); if (t) { const [x, y] = at(i * span, j * span); g.drawImage(t.image, x, y, span * k * d + 1, span * k * d + 1); } }
    for (const [ax, az, bx, bz] of threads) cotton(g, at(ax, az), at(bx, bz), 0.62 * d); for (const [ax, az, bx, bz] of threads) { pin(g, ...at(ax, az), 0.55 * d, 'cream'); pin(g, ...at(bx, bz), 0.55 * d); }
  });
  return <div class="wall-papers"><Press class="wall-map" label="The big map" onPress={() => ui.open('map')}><canvas ref={c} /><i class="folds" /><i class="pinned a" /><i class="pinned b" /><span class="wall-word">The big map · {threads.length} {threads.length === 1 ? 'fare' : 'fares'}</span></Press>
    <Press class="wall-open" onPress={() => ui.open('wall')}>Run 321 <span>Days &amp; nights</span></Press>
  </div>;
}
