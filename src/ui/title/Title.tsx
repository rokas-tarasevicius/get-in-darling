/** First thing anyone sees: a black cab on Westminster Bridge in the sun, and one big way in. You can say go before London has finished arriving. */
import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useFrame, useUi } from '../core';
import { MONTHS, ordinal } from '../format';
import { Led, Plate, Press, Scope } from '../parts';
import { leftInRain } from '../../app/storage';
import { WetGlass } from './glass';
import { SoftStreet, softStreet } from './street';
import { NAME, TAGLINE } from '../../contracts/name';
import bridge from './bridge.webp?url';
import bridgeTall from './bridge-tall.webp?url';
import street from './street.webp?url';

type Start = Parameters<ReturnType<typeof useUi>['actions']['start']>[0];

export function Title(): JSX.Element {
  const ui = useUi(), s = ui.state, loading = s.loading.value, saves = s.saves.value, tonight = s.tonight.value, [chosen, setChosen] = useState<Start | null>(null);
  const [confirm, setConfirm] = useState(false);
  useLayoutEffect(() => {
    if (ui.device.peek() !== 'touch') ui.root.querySelector<HTMLElement>(confirm ? '.restart [data-first]' : '.title [data-first]')?.focus();
  }, [confirm]);
  const last = saves.find((x) => x.auto) ?? saves[0], gone = useRef(false);
  useEffect(() => { if (!chosen || !loading.ready || gone.current) return; gone.current = true; if (ui.actions.start(chosen) === false) { gone.current = false; setChosen(null); s.chosen.value = false; } }, [chosen, loading.ready]);
  const go = (what: Start): void => { if (!chosen) { setChosen(what); s.chosen.value = true; } };
  const spare = ['no shifts yet', 'first', 'second', 'third'];
  return <div class="title" data-scope>
    <Backdrop />
    <div class="title-in" inert={confirm || !!chosen}>
      <h1 class="title-name">{NAME}</h1>
      <p class="title-line">{TAGLINE}</p>
      <nav class={`title-go ${chosen ? 'waiting' : ''}`}>
        {last
          ? <Press class={`go ${chosen?.kind === 'save' ? 'chosen' : ''}`} first onPress={() => go({ kind: 'save', slot: last.slot })}><Plate class="big" name="Carry on" code={MONTHS[last.month - 1].slice(0, 3)} over={`${last.shift === 'night' ? 'Nights' : 'Days'}${last.job ? `, ${spare[last.job] ?? ordinal(last.job)} fare` : ', from the hut'}`} /></Press>
          : <Press class={`go ${chosen?.kind === 'story' ? 'chosen' : ''}`} first onPress={() => go({ kind: 'story' })}><Plate class="big" name="Start driving" code="Jan" over="Your first day with the badge" /></Press>}
        <Press class="go" onPress={() => { s.screen.value = 'tonight'; }}><Plate name="Tonight’s run" code={tonight?.toCode ?? ''} over={tonight ? `${tonight.from} to ${tonight.to}. The sat-nav says ${Math.max(2, Math.round(tonight.satnavSeconds / 60))} minutes` : 'One route a day, the same for everyone'} /></Press>
        <Press class="go" onPress={() => { s.screen.value = 'cruise'; }}><Plate name="Cruise" over="Any hour, any weather, radio on" /></Press>
      </nav>
      <div class="title-more">{last && <Press class="word" onPress={() => ui.open('saves')}>Saved cabs</Press>}<Press class="word" onPress={() => ui.open('settings')}>Settings</Press><Press class="word" onPress={() => ui.open('credits')}>Credits</Press>{last && <Press class="word restart-link" onPress={() => setConfirm(true)}>Start again</Press>}</div>
    </div>
    {confirm && <Scope class="restart" onBack={() => setConfirm(false)}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="restart-question" aria-describedby="restart-note">
        <h2 id="restart-question">Back to your first day?</h2>
        <p id="restart-note">Starting again replaces the automatic save. Cabs you saved yourself stay in the book.</p>
        <Press class="slab" first onPress={() => setConfirm(false)}>Keep this year</Press>
        <Press class="slab" onPress={() => { setConfirm(false); go({ kind: 'new' }); }}>Start again</Press>
      </section>
    </Scope>}
    <Fetching waiting={chosen !== null} />
    {loading.ready && !loading.error && ui.layout.value === 'tall' && ui.device.value === 'touch' && <p class="title-turn">Turn the phone on its side to see more of the street.</p>}
  </div>;
}

/** Real bytes on a real meter. Leaves when there is nothing left to fetch. */
function Fetching({ waiting }: { waiting: boolean }): JSX.Element {
  const l = useUi().state.loading.value, n = Math.min(99, Math.floor(l.done * 100)), mb = l.megabytes;
  return <div class={`fetching ${l.ready && !l.error ? 'ready' : ''} ${l.error ? 'broken' : ''}`} role="status"><span class="fetch-meter"><Led text={String(n).padStart(2, '!')} ghost="88" /><small>%</small></span>
    <span class="fetch-words"><b>{l.error ? 'Broken down' : waiting ? 'Right you are. Soon as the streets are in.' : l.label}</b><span>{l.error ?? (mb ? `${mb.done.toFixed(0)} of ${mb.total.toFixed(0)} MB. It keeps, so next time is quicker.` : '')}</span></span></div>;
}

function Backdrop(): JSX.Element {
  const ui = useUi(), box = useRef<HTMLDivElement>(null), glass = useRef<WetGlass | SoftStreet | null>(null), ready = ui.state.cityReady.value, still = ui.state.settings.value.reducedMotion;
  useLayoutEffect(() => {
    const i = new Image(), wet = leftInRain(); let off = (): void => undefined, dead = false; i.src = wet ? street : softStreet(bridge, bridgeTall);
    void i.decode().then(() => { if (dead || !box.current) return; const g = (glass.current = wet ? new WetGlass(box.current, i, still) : new SoftStreet(box.current, i)); box.current.classList.add('in'); if (ui.state.cityReady.peek()) g.wipe(() => undefined); const o = new ResizeObserver(() => g.fit()); o.observe(box.current); off = () => { o.disconnect(); g.dispose(); }; }, () => undefined);
    return () => { dead = true; off(); };
  }, [still]);
  useEffect(() => { if (ready) glass.current?.wipe(() => undefined); }, [ready]);
  useFrame((dt) => glass.current?.step(dt));
  return <><div class="glass-wet" ref={box} /><div class="title-shade" /></>;
}
