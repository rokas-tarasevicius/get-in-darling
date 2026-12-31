/** A form, filled in with a biro: the answer you want has a ring round it, and a scale has a cross on it. */
import { Fragment, type JSX, type TargetedPointerEvent } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useUi, type Core } from '../core';
import { Back, FullScreen, Press, Scope, nameOfKey } from '../parts';
import { HELD_BACK, heldBack, nowWords } from '../picture';
import { ACTION_NAMES, DEFAULTS, padName, rebind, refused, unbind, type Action, type Settings as S } from '../settings';

type Key<T> = { [K in keyof S]: S[K] extends T ? K : never }[keyof S];
type Row =
  | { kind: 'pick'; key: Key<string | number>; label: string; note?: string; options: [string | number, string][]; only?: 'touch' | 'hands' }
  | { kind: 'yes'; key: Key<boolean>; label: string; note?: string; yes?: string; no?: string; only?: 'touch' | 'hands' }
  | { kind: 'level'; key: Key<number>; label: string; note?: string; low: string; high: string; only?: 'touch' | 'hands' };

export const SECTIONS: { id: string; title: string; rows: Row[] }[] = [
  { id: 'picture', title: 'Picture', rows: [
    { kind: 'pick', key: 'quality', label: 'Quality', options: [['auto', 'Work it out'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']] },
    { kind: 'pick', key: 'favour', label: 'Put first', note: 'For when there is not enough of both.', options: [['sharp', 'A sharp picture'], ['smooth', 'A smooth drive']] },
    { kind: 'pick', key: 'view', label: 'Where you sit', options: [['chase', 'Behind'], ['bonnet', 'Bonnet'], ['seat', 'Driver’s seat'], ['cinematic', 'At the pictures']] },
    { kind: 'pick', key: 'hud', label: 'On the windscreen', options: [['full', 'Everything'], ['less', 'What matters now'], ['none', 'Only the talking']] },
    { kind: 'pick', key: 'scale', label: 'Size of everything', options: [[0.88, 'Smaller'], [1, 'Usual'], [1.15, 'Bigger'], [1.3, 'Biggest']] },
    { kind: 'yes', key: 'reducedMotion', label: 'Reduce motion', note: 'Still camera, no blinking or shutter flashes.' },
    { kind: 'level', key: 'shake', label: 'Shake the view', low: 'Still', high: 'Shaken' },
    { kind: 'yes', key: 'flashes', label: 'Lightning and camera flashes' },
    { kind: 'pick', key: 'colours', label: 'Colours', options: [['standard', 'Usual'], ['safe', 'Colour-blind safe']] },
    { kind: 'yes', key: 'frameRate', label: 'Show frames per second' },
  ] },
  { id: 'words', title: 'Talk', rows: [
    { kind: 'pick', key: 'textSize', label: 'Size of the words', options: [['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Huge']] },
    { kind: 'level', key: 'backing', label: 'Dark behind the words', low: 'None', high: 'Solid' },
    { kind: 'yes', key: 'names', label: 'Say who is talking' },
    { kind: 'yes', key: 'sounds', label: 'Write sounds down', note: '[phone buzzes], [siren behind you], and what is said on the radio.' },
    { kind: 'pick', key: 'answerTime', label: 'Time to answer', note: 'With more time, people also leave longer gaps between lines.', options: [['normal', 'Usual'], ['long', 'More'], ['forever', 'No hurry']] },
    { kind: 'yes', key: 'holdAnswers', label: 'Hold to answer', note: 'Hold a finger, key or button for a moment. Lift to cancel. Switches time to “No hurry”.' },
    { kind: 'yes', key: 'swearing', label: 'Language', yes: 'As it comes', no: 'Mind your language' },
  ] },
  { id: 'driving', title: 'Driving', rows: [
    { kind: 'pick', key: 'nav', label: 'Finding the way', note: 'The Knowledge gives no line on the map, only the street signs. It tips better.', options: [['satnav', 'Sat-nav'], ['knowledge', 'The Knowledge']] },
    { kind: 'yes', key: 'mapTurns', label: 'Turn the small map with the cab' },
    { kind: 'level', key: 'steering', label: 'Help with steering', low: 'None', high: 'Lots' },
    { kind: 'level', key: 'stability', label: 'Catch it when it slides', low: 'Never', high: 'Always' },
    { kind: 'level', key: 'braking', label: 'Brake for me', low: 'Never', high: 'Always' },
    { kind: 'level', key: 'lane', label: 'Keep me in lane', low: 'Never', high: 'Always' },
    { kind: 'yes', key: 'lessons', label: 'Tips for new drivers' },
  ] },
  { id: 'sound', title: 'Sound', rows: [
    { kind: 'level', key: 'master', label: 'Everything', low: 'Off', high: 'Full' }, { kind: 'level', key: 'voices', label: 'People', low: 'Off', high: 'Full' }, { kind: 'level', key: 'engine', label: 'The cab', low: 'Off', high: 'Full' },
    { kind: 'level', key: 'city', label: 'London', low: 'Off', high: 'Full' }, { kind: 'level', key: 'radio', label: 'Radio', low: 'Off', high: 'Full' }, { kind: 'yes', key: 'mono', label: 'Same in both ears' },
    { kind: 'yes', key: 'quiet', label: 'Late at night', note: 'Softer horns, less bass and clearer voices.' },
  ] },
  { id: 'controls', title: 'Controls', rows: [
    { kind: 'level', key: 'sensitivity', label: 'How sharp the steering is', low: 'Lazy', high: 'Sharp' },
    { kind: 'pick', key: 'thumbs', label: 'Hands', note: 'With one hand, drag to steer and the cab keeps going until you say. A phone held upright is driven like that anyway.', options: [['two', 'Both'], ['left', 'Left only'], ['right', 'Right only']], only: 'touch' },
    { kind: 'yes', key: 'buzz', label: 'Buzz when you bump', only: 'touch' },
  ] },
];
const KEYS: Action[] = ['throttle', 'brake', 'left', 'right', 'handbrake', 'savoy', 'horn', 'light', 'indicateLeft', 'indicateRight', 'camera', 'lookBack', 'map', 'photo', 'pause', 'later', 'out', 'radio', 'boost', 'mirror', 'lights', 'brassHorn', 'jump', 'heat', 'cruise', 'answer1', 'answer2', 'answer3', 'answer4'];

export function Settings(): JSX.Element {
  const ui = useUi(), s = ui.state.settings.value, touch = ui.device.value === 'touch', [at, setAt] = useState(0), section = SECTIONS[at], page = useRef<HTMLDivElement>(null);
  const turn = (by: number): void => { setAt((n) => (n + by + SECTIONS.length) % SECTIONS.length); ui.actions.noise('slip'); };
  useLayoutEffect(() => { page.current?.scrollTo(0, 0); if (ui.device.peek() !== 'touch') page.current?.querySelector<HTMLElement>('[tabindex="0"],button')?.focus({ preventScroll: true }); }, [at]);
  const set = (patch: Partial<S>): void => {
    if (patch.holdAnswers) patch.answerTime = 'forever';
    ui.state.settings.value = { ...s, ...patch };
    ui.actions.noise('tick');
  };
  return <Scope class="settings" onTurn={turn}><div class="dim" /><Back />
    <div class="form">
      <header class="form-head"><div><small>Form 321/B. Use a biro</small><h1>How you like your cab</h1></div><span class="form-box">Office<br />use only</span></header>
      <nav class="form-tabs" role="tablist" aria-label="Parts of the form">{SECTIONS.map((x, i) => <Press key={x.id} role="tab" aria-selected={i === at} class={i === at ? 'on' : ''} onPress={() => setAt(i)}><i aria-hidden="true">{String.fromCharCode(65 + i)}</i>{x.title}</Press>)}</nav>
      <div class="form-page" ref={page} role="tabpanel" aria-label={section.title}>
        {section.rows.filter(r => !(s.reducedMotion && (r.key === 'shake' || r.key === 'flashes')) && (!r.only || (r.only === 'touch') === touch) && (r.key !== 'favour' || s.quality === 'auto')).map((r) => <Fragment key={r.key}><Line row={r} s={r.key === 'favour' && s.favour === 'auto' ? { ...s, favour: ui.state.picture.value?.suits ?? 'smooth' } : s} set={set} />{r.key === (s.quality === 'auto' ? 'favour' : 'quality') && <Now />}</Fragment>)}
        {section.id === 'controls' && !touch && <Remap ui={ui} s={s} set={set} />}
        {section.id === 'picture' && <FullScreen class="form-word form-more" />}
        <div class="form-foot"><Press class="form-word" onPress={() => { const d = structuredClone(DEFAULTS), patch: Partial<S> = {}; for (const r of section.rows) (patch as Record<string, unknown>)[r.key] = d[r.key]; if (section.id === 'controls') { patch.keys = d.keys; patch.pads = d.pads; } set(patch); }}>Put this page back how it was</Press></div>
      </div>
    </div></Scope>;
}

/** What is being drawn at this moment, and why that may be less than usual. */
function Now(): JSX.Element | null {
  const p = useUi().state.picture.value; if (!p) return null; return <p class="now"><b>{nowWords(p)}</b>{heldBack(p) && <small>{HELD_BACK}</small>}</p>;
}

/** The ring a pen leaves. Never quite closes. */
const Ring = (): JSX.Element => <svg class="ring" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M16 34C4 30 1 20 5 13 11 3 38 1 60 2c22 1 38 6 38 17 0 12-24 19-52 19C25 38 7 33 6 22 5 13 14 6 27 3" pathLength="1" /></svg>;

function Line({ row: r, s, set }: { row: Row; s: S; set: (p: Partial<S>) => void }): JSX.Element {
  const el = useRef<HTMLDivElement>(null), options: [string | number | boolean, string][] = r.kind === 'pick' ? r.options : r.kind === 'yes' ? [[true, r.yes ?? 'Yes'], [false, r.no ?? 'No']] : [], value = s[r.key] as number | string | boolean;
  const near = (): number => { const i = options.findIndex(([v]) => v === value); return i < 0 ? 0 : i; };
  const step = (by: number, round = false): void => { if (r.kind === 'level') { set({ [r.key]: Math.round(Math.max(0, Math.min(1, (value as number) + by * 0.1)) * 10) / 10 }); return; } const n = near() + by, i = round ? (n + options.length) % options.length : Math.max(0, Math.min(options.length - 1, n)); if (i !== near()) set({ [r.key]: options[i][0] }); };
  const latest = useRef(step); latest.current = step;
  useEffect(() => { const e = el.current!, f = (x: Event): void => latest.current((x as CustomEvent<number>).detail); e.addEventListener('adjust', f); return () => e.removeEventListener('adjust', f); }, []);
  const drag = (e: TargetedPointerEvent<HTMLSpanElement>): void => { const b = e.currentTarget.getBoundingClientRect(), v = Math.round(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * 20) / 20; if (v !== value) set({ [r.key]: v }); };
  return <div class={`line line-${r.kind}`} ref={el} tabIndex={0} data-adjust="" role={r.kind === 'level' ? 'slider' : 'radiogroup'} aria-label={r.label} aria-describedby={r.note ? `about-${r.key}` : undefined}
    aria-valuemin={r.kind === 'level' ? 0 : undefined} aria-valuemax={r.kind === 'level' ? 100 : undefined} aria-valuenow={r.kind === 'level' ? Math.round((value as number) * 100) : undefined} aria-valuetext={r.kind === 'level' ? levelWords(value as number, r.low, r.high) : undefined}
    aria-activedescendant={r.kind === 'level' ? undefined : `${r.key}-${String(options[near()][0])}`}
    onPointerMove={(e) => { if (e.pointerType === 'mouse' && document.activeElement !== e.currentTarget) e.currentTarget.focus({ preventScroll: true }); }} onClick={(e) => { if (r.kind !== 'level' && e.detail === 0) step(1, true); }}>
    <span class="line-label"><span>{r.label}</span>{r.note && <small id={`about-${r.key}`}>{r.note}</small>}</span>
    {r.kind === 'level'
      ? <span class="scale"><small>{r.low}</small><span class="scale-rule" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag(e); }} onPointerMove={(e) => { if (e.buttons || e.currentTarget.hasPointerCapture(e.pointerId)) drag(e); }}><i style={{ left: `${(value as number) * 100}%` }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4.5c5 4 10 9.5 16 15.5M19.5 3.5C14 9 9.5 14 4.5 20.5" /></svg></i></span><small>{r.high}</small></span>
      : <span class="picks">{options.map(([v, words]) => <span key={String(v)} id={`${r.key}-${String(v)}`} class={`pick ${v === value ? 'on' : ''}`} role="radio" aria-checked={v === value} onClick={(e) => { e.stopPropagation(); if (v !== value) set({ [r.key]: v }); }}>{words}{v === value && <Ring />}</span>)}</span>}
  </div>;
}

/** What a screen reader says for a scale: the words at its ends, and tenths in between. */
const levelWords = (v: number, low: string, high: string): string => (v <= 0 ? low : v >= 1 ? high : `${Math.round(v * 100)} per cent`);

function Remap({ ui, s, set }: { ui: Core; s: S; set: (p: Partial<S>) => void }): JSX.Element {
  const [asking, setAsking] = useState<{ action: Action; pad: boolean; n: number } | null>(null), [said, setSaid] = useState('');
  const pending = useRef(0);
  useEffect(() => () => { clearTimeout(pending.current); ui.capture = null; }, []);
  const ask = (action: Action, pad: boolean, n: number): void => {
    setAsking({ action, pad, n }); setSaid(pad ? 'Press a button on the gamepad. Esc leaves it as it was.' : action === 'pause' ? 'Press a key.' : 'Press a key. Esc leaves it as it was, Backspace takes it away.');
    // Wait a beat, so the press that opened this is not taken for the answer.
    clearTimeout(pending.current);
    pending.current = window.setTimeout(() => { ui.capture = (code) => {
      const isPad = /^b\d+$/.test(code), done = (words: string): void => { ui.capture = null; setAsking(null); setSaid(words); };
      if (code === 'Escape' && (pad || action !== 'pause')) return done('');
      if (isPad !== pad) return code === 'b1' ? done('') : undefined; // B gets a driver without a keyboard out again
      const no = pad ? null : refused(code); if (no) return setSaid(no);
      const which = pad ? 'pads' : 'keys', was = ui.state.settings.peek()[which];
      if (!pad && (code === 'Backspace' || code === 'Delete')) { set({ keys: unbind(was, action, n) }); return done(''); }
      const { all, from, lost } = rebind(was, action, code, n, pad), name = pad ? padName(code, all) : nameOfKey(code), old = from.map((a) => `“${ACTION_NAMES[a]}”`).join(' and ');
      set({ [which]: all }); done(!from.length ? '' : lost.length ? `${name} did ${old} until now. That has no ${pad ? 'button' : 'key'} left: give it another.` : `${name} does not do ${old} any more.`);
    }; }, 160);
  };
  const cell = (a: Action, pad: boolean, n: number): JSX.Element => { const now = asking?.action === a && asking.pad === pad && asking.n === n, code = (pad ? s.pads : s.keys)[a]?.[n]; return <Press class={`bind ${now ? 'asking' : ''}`} onPress={() => ask(a, pad, n)} label={`${ACTION_NAMES[a]}, ${pad ? 'gamepad' : n ? 'second key' : 'key'}: ${now ? 'waiting for you' : code ? (pad ? padName(code, s.pads) : nameOfKey(code)) : 'none'}`}>{now ? (pad ? 'press it' : 'press a key') : code ? <kbd class={`cap ${pad ? 'pad' : ''}`}>{pad ? padName(code, s.pads) : nameOfKey(code)}</kbd> : <span class="bind-none">none</span>}</Press>; };
  return <div class="remap"><p class="remap-said" role="status">{said || 'Choose a box, then press what you want in it. Esc and the menu button always stop the clock.'}</p><div class="remap-head"><span /><span>Key</span><span>Or</span><span>Gamepad</span></div>
    {KEYS.map((a) => <div class="remap-row" key={a}><span class={s.keys[a].length || s.pads[a].length ? '' : 'lost'}>{ACTION_NAMES[a]}</span>{cell(a, false, 0)}{cell(a, false, 1)}{cell(a, true, 0)}</div>)}
  </div>;
}
