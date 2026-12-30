/** The calendar from the chip shop, open at next month: pick the days or the nights. */
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { chapter } from '../../game/calendar';
import { MONTH_DAYS, weekdayOf } from '../../sim/clock';
import { useUi } from '../core';
import { DAYS, MONTHS, WEATHER_WORDS, curly, ordinal } from '../format';
import { Icon } from '../icons';
import { Back, Plate, Press, Scope } from '../parts';
import type { Shift, ShiftBlurb, Year as Data } from '../state';
import { LastNight } from './LastNight';
import { HutWall } from './Hut';
import { Thames } from './Thames';

export function Year(): JSX.Element | null {
  const ui = useUi(), y = ui.state.year.value, back = (): void => ui.actions.go('hut'); useEffect(() => { ui.actions.noise('open'); }, []); if (!y) return null;
  // The session owns the credits after a scripted finale, including on a resumed save.
  if (y.over && ui.state.sheets.value.includes('credits')) return null;
  if (y.over) return <LastNight ending={y.ending} />;
  const open = y.months.find((m) => m.month === y.month), half = (shift: Shift, b: ShiftBlurb): JSX.Element => { const state = open?.[shift] ?? 'open'; return <div class={`half half-${shift} ${state}`}>
    <Icon name={shift === 'day' ? 'sun' : 'moon'} class="half-icon" /><Press class="go" first={shift === 'night'} disabled={state === 'shut'} onPress={() => ui.actions.startShift(y.month, shift)}><Plate class="big" name={shift === 'day' ? 'Days' : 'Nights'} over={`${DAYS[weekdayOf(y.month, chapter(y.month, shift).day)].slice(0, 3)} ${ordinal(chapter(y.month, shift).day)}, ${b.hours}`} /></Press><p>{curly(b.about)}</p>{state === 'done' && <span class="stamp">Driven</span>}</div>; };
  return <Scope class="year" onBack={back}><HutWall dark /><Back words="The hut" onPress={back} /><Calendar y={y} /><div class="halves">{half('day', y.day)}{half('night', y.night)}</div></Scope>;
}

function Calendar({ y }: { y: Data }): JSX.Element {
  const m = y.month, lead = (weekdayOf(m, 1) + 6) % 7, days = MONTH_DAYS[m - 1], d = chapter(m, 'day').day, n = chapter(m, 'night').day;
  return <section class="calendar"><i class="pinned a" /><p class="cal-ad">With the compliments of the <b>Golden Fry</b>, Tachbrook Street<br />Open late. Closed Dennis’s birthday</p>
    <div class="cal-art"><Thames month={m} weather={y.weather} /></div>
    <header><h1>{MONTHS[m - 1]}</h1><span>2027</span></header>
    <div class="cal-days">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <b key={i}>{x}</b>)}{Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}{Array.from({ length: days }, (_, i) => i + 1).map((x) => <span key={x} class={x === d || x === n ? 'ringed' : (lead + x - 1) % 7 > 4 ? 'end' : ''}>{x}{(x === d || x === n) && <><svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M18 50C2 42 2 14 30 6s66 2 66 26S52 60 24 52" /></svg><i>{x === d && x === n ? 'both' : x === d ? 'day' : 'night'}</i></>}</span>)}</div>
    <p class="cal-note">{curly(y.happening)} {WEATHER_WORDS[y.weather][0].toUpperCase() + WEATHER_WORDS[y.weather].slice(1)}.</p>
    <ol class="cal-year">{y.months.map((x) => <li key={x.month} class={x.month === m ? 'now' : x.month < m ? 'past' : ''}><b>{MONTHS[x.month - 1][0]}</b><i class={x.day === 'done' ? 'did' : ''} /><i class={x.night === 'done' ? 'did' : ''} /></li>)}</ol></section>;
}
