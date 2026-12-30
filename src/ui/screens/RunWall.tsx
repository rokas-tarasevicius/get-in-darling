/** The exercise book by the hatch. No route plan here, just what adjoining halves of the shift remember. */
import type { JSX } from 'preact';
import { useUi } from '../core';
import { curly, MONTHS } from '../format';
import { calledThrough, shelf } from '../hatch';
import { Back, Scope } from '../parts';
import type { Hut } from '../state';
import { bleep } from '../talk/clean';

export function RunWall(): JSX.Element | null {
  const ui = useUi(), h = ui.state.hut.value, swear = ui.state.settings.value.swearing;
  if (!h) return null;
  const words = (s: string): string => curly(swear ? s : bleep(s));
  return <Scope class="run-wall"><div class="dim" /><Back words="The hut" />
    <section class="az-page run-book" data-first="" data-scroll="" tabIndex={0} aria-label="Run 321">
      <header><span class="az-tab">321</span><h1>The call-over</h1><b>{MONTHS[h.month - 1]}</b></header>
      <p>Temple Place, W.C.2 · In pencil till somebody’s sure.</p>
      <table><thead><tr><th>Streets <small>Days</small></th><th>{calledThrough(h.month) ? 'Run' : 'Rubbish'} <small>Nights</small></th></tr></thead>
        <tbody>{h.wall?.map((r, i) => <tr key={i} class={r.proved ? 'proved' : ''}>
          <td><small>{String(i + 1).padStart(2, '0')}</small>{words(r.street)}</td>
          <td>{words(r.memory)}{r.proved ? <b class="checked" aria-label="Confirmed">✓</b> : r.note && <em>{words(r.note)}</em>}</td>
        </tr>)}</tbody>
      </table>
      {!h.wall?.length && <p>Yusuf’s left us a blank page.</p>}
      <footer>{calledThrough(h.month) ? 'Set down on right. Tea.' : 'After that you have a cup of tea.'}</footer>
    </section>
  </Scope>;
}

export function WindowSign({ h }: { h: Hut }): JSX.Element {
  const { item, title } = shelf(h);
  return <aside class="window-sign">
    {h.sign && <div class="sale"><small>Terry’s cab</small><b>{h.sign}</b></div>}
    <div class="new-shelf"><ShelfObject item={item} /><div><small>On the shelf</small><p>{title}</p></div></div>
  </aside>;
}

const objects: Record<string, string> = {
  'desk-fan': 'M12 42h23l-8-4-2-9h-4l-2 9zM7 18a16 16 0 1 0 32 0 16 16 0 1 0-32 0M23 17q-13-5-7-10t7 10q11-8 11 0t-11 0q6 13-2 11t2-11',
  dominoes: 'M6 13h15v29H6zm0 14h15m-11-9h1m5 4h1m-4 12h1M22 16l11-3 9 26-11 3zm6 12 9-3m-9-5h1m2 2h1m1 10h1m1 4h1',
  'tape-measure': 'M6 22q0-7 7-7h16q7 0 7 7v19H6Z M12 28a9 9 0 1 0 18 0 9 9 0 1 0-18 0M15 41h28v-5h-8M20 31v-6l3 4 3-4v6',
  umbrella: 'M8 41 23 12q0-6 5-6t5 5q-1 5-5 3M6 42l8-31 15 8zm10-16 4-10',
  binoculars: 'M4 37 12 10h9v7h5v-7h8l8 27-16 1V24h-5v14ZM4 35a8 8 0 1 0 16 0 8 8 0 1 0-16 0M26 35a8 8 0 1 0 16 0 8 8 0 1 0-16 0',
  notebooks: 'M4 34h36v7H4zm2-8h31v8H6zm-3-8h32v8H3zM5 19h8v7H5zm4 9h5v5H9z',
  badger: 'M3 41q0-25 16-25l14 1 9 22zM11 13Q9 4 18 8l5 2 7-3q8-1 5 8l2 7-14 15L9 22Zm2 2 8 12m11-12-7 12m-4 4h5',
  toothbrush: 'M20 30 28 6l-6-2-2 6 7 2-5 18ZM10 24h23l-4 18H14Z',
};
function ShelfObject({ item }: { item: string }): JSX.Element {
  if (item === 'colins-mug') return <i class="tea-mug" aria-hidden="true" />;
  return <svg viewBox="0 0 46 44" class="shelf-object" aria-hidden="true" fill="#f0ddaf" stroke="#332819" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">
    <path d={objects[item] ?? 'M3 17h40v24H3Zm0 0 20 14 20-14M33 20h6v6h-6z'} />
  </svg>;
}
