/** The calendar Laurie kept. The year on this page is the year after the first journey. */
import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useUi } from '../core';
import { Icon } from '../icons';
import { focusFirst, scopeOf } from '../nav';
import { Press, Scope } from '../parts';
import { padName } from '../settings';
import type { Destination, Talk } from '../state';
import { Answers } from '../talk/Answers';
import { Credits } from './Credits';

function Kitten(): JSX.Element {
  return <svg viewBox="0 0 268 158" role="img" aria-label="A kitten in a boot" fill="none" stroke="#422d22" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path fill="#b9c5ad" stroke="none" d="M8 144Q-2 80 44 45T142 7Q234 0 257 75L251 144Z" />
    <path stroke="#e7ddbb" d="m22 121 6-7 2 8m203-17 7-6 1 9M42 78l6-8 2 6m143-49 4-7 4 5"/>
    <ellipse fill="#314636" opacity=".52" cx="137" cy="143" rx="105" ry="8" stroke="none" />
    <path fill="#bb743c" d="M194 134q29-16 18-45c-8-22 8-31 15-19 18 29 2 63-23 70Z"/>
    <path stroke-width="4" d="m219 77 10-4m-10 16 14-4m-13 16 12-1"/>
    <path fill="#bf864c" d="M99 77q-15-5-14-30L77 12q16 0 32 15 14-6 31-1l28-19-2 39q10 17-9 33Z"/>
    <path fill="#edc8a9" d="m89 38-6-19 18 12m46-1 16-15-2 22"/>
    <path stroke="none" fill="#f8e5be" d="M103 60q12-4 20-18 9 11 17 13 16 5 10 26H99Z"/>
    <path stroke-width="3" d="m116 27 4 8 4-8 5 8 3-8m-46 27 12 4m-10 5 9 1m72-13-10 4m9 4-7 3"/>
    <g fill="#27382b"><ellipse cx="106" cy="47" rx="5" ry="7"/><ellipse cx="144" cy="44" rx="5" ry="7"/></g>
    <path stroke="#fff8ce" stroke-width="3" d="M105 44v1m38-4v1"/>
    <path fill="#764432" d="m120 57 10-1-4 5Z"/><path d="M126 61q-1 6-7 4m7-4q2 5 7 3M106 61l-37-4m38 7-39 5m75-10 36-6m-36 10 39 2" stroke-width="1.2"/>
    <path d="M99 79q-1 15-17 26c-13 9-38 6-41 25v8l57-2 30-9 16 5v5h53v-16l-6-51Z" fill="#965837"/>
    <path fill="#523b2f" d="m40 131 50-1 51-10 6 7 50-1 1 13-54 2-3-10-46 11H40Z"/>
    <path fill="#7e432d" d="m86 76 108-11 3 13-105 13Z"/>
    <path d="M153 86q0 20-16 32m56-8q-32-6-34 15M67 114q12 5 11 14"/>
    <path d="m117 91-20 4m16 3-22 5m17 2-21 6m12 1-14 5" stroke="#ead6af" stroke-width="3"/>
    <path fill="#f7dfb7" d="M95 78q-4-12 10-11 15 2 10 13-14 9-20-2Zm43-3q-1-12 11-12 14 0 10 12-14 12-21 0Z"/>
    <path d="m102 81-1-5m7 5-1-5m38 3-1-6m8 4-1-5"/>
  </svg>;
}

export function JanuaryPage({ onTear }: { onTear?: () => void } = {}): JSX.Element {
  const ui = useUi(), [torn, tear] = useState(false), timer = useRef(0);
  const pull = (): void => {
    if (torn) return;
    ui.actions.noise('tear'); tear(true);
    timer.current = window.setTimeout(onTear ?? (() => ui.close()), 1550);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return <Scope class="january-page" onBack={pull}>
    <Press first class={`tear-off ${torn ? 'torn' : ''}`} onPress={pull} label={torn ? 'Wednesday, 2 January 1980' : 'Tear off Tuesday, 1 January 1980'}>
      <i class="pinned a" /><Kitten />
      <span class="tear-month">January <b>1980</b></span>
      <span class="leaves" aria-live="polite">{[2, 1].map(n => <span key={n} class="leaf" aria-hidden={torn ? n === 1 : n === 2}><b>{n}</b><span>{n === 1 ? 'Tuesday' : 'Wednesday'}</span></span>)}</span>
    </Press>
    {!torn && <div class="tear-hint strip">{ui.device.value !== 'touch' && <kbd class="cap">{ui.device.value === 'pad' ? padName('b0') : 'Enter'}</kbd>} Tear off the page</div>}
  </Scope>;
}

// A save made before the finale was written still gets the last question.
const destinations = ['home', 'drive', 'again', 'silence'] as const;
const question: Talk = {
  line: null, speaker: null, time: null,
  choices: ['Home.', 'Just drive.', 'Go round again.', ''].map((text, index) => ({ text, index, silence: index === 3 })),
};

export function LastNight({ ending }: { ending?: Destination }): JSX.Element {
  const ui = useUi(), [torn, tear] = useState(false), [answer, choose] = useState(ending);
  useLayoutEffect(() => {
    const scope = scopeOf(ui.root);
    if (scope && ui.device.peek() !== 'touch') focusFirst(scope);
  }, [torn, answer]);
  if (answer) {
    const next = answer === 'again' ? 'Round again' : answer === 'home' ? 'Home' : '2 January';
    const go = (): void => {
      if (answer === 'again') ui.actions.anotherYear?.();
      else if (answer === 'home') ui.actions.quit();
      else ui.actions.start({ kind: 'cruise', set: { month: 1, minutes: 20 * 60 + 5, place: 'saffron-hill', weather: 'rain', radio: false } });
    };
    return <Credits onLeave={go} next={next} />;
  }
  if (!torn) return <JanuaryPage onTear={() => tear(true)} />;
  return <Scope class="hut-talk where-to" onBack={() => ui.open('pause')}>
    <button type="button" class="scene-pause pause-button" aria-label="Pause" onClick={() => ui.open('pause')}><Icon name="pause" /></button>
    <div class="hut-words"><span class="tape">Yusuf</span><h1 class="strip">Where to?</h1></div>
    <Answers question={question} choose={index => choose(destinations[index])} />
  </Scope>;
}
