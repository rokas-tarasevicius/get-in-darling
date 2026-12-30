/** Shelley’s arch: her drawing of your cab and her prices. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { useUi } from '../core';
import { curly, money } from '../format';
import { Icon } from '../icons';
import { Back, Cap, Plate, Press, Scope } from '../parts';
import { bleep } from '../talk/clean';
import type { Upgrade } from '../state';
import { CabDrawing } from './CabDrawing';

const SWITCHES = [
  { id: 'jump', label: 'Jump', month: 7, note: 'The red one. Let the springs go on a clear stretch.' },
  { id: 'brassHorn', label: 'Brass', month: 7, note: 'Off a Thames tug. Mind the windows.' },
  { id: 'heat', label: 'Heat', month: 12, note: 'Hot air in the back. Mind what you’ve got on the seat.' },
] as const;

export function Arch(): JSX.Element | null {
  const ui = useUi(), a = ui.state.arch.value, [hot, setHot] = useState<Upgrade['part'] | null>(null); const [picked, pick] = useState<(typeof SWITCHES)[number] | null>(null);
  const month = ui.state.hut.value?.month ?? 1, swear = ui.state.settings.value.swearing;
  if (!a) return null;
  const words = (s: string): string => curly(swear ? s : bleep(s));
  const button = a.upgrades.find((u) => u.part === 'button');
  const fitted = (s: (typeof SWITCHES)[number]): boolean => month >= s.month || (s.id !== 'heat' && button?.state === 'fitted');
  const word = picked ? picked.note : words(a.word);
  const parts = [...new Set(a.upgrades.map((u) => u.part))], first = a.upgrades.findIndex((u) => u.state === 'on-offer' && u.price <= a.cash);
  const home = (): void => ui.actions.go('hut');
  return <Scope class="arch" onBack={home}><div class="bricks" /><div class="arch-lamp" /><Back words="The hut" onPress={home} />
    <section class="manual"><i class="pinned a" /><i class="pinned b" /><header><small>Fig. 1</small><h2>Your cab, more or less</h2></header><CabDrawing upgrades={a.upgrades} hot={hot} /><p class="diagnosis" aria-live="polite">“{word}”<small>{a.mechanic === 'Vincent' ? 'Shelley' : a.mechanic}</small></p>
      <div class="switches" role="group" aria-label="Shelley’s switches">{SWITCHES.map((x) =>
        <Press key={x.id} class={`switch ${x.id}`} aria-pressed={picked === x} onPress={() => { pick(picked === x ? null : x); setHot(x.id === 'heat' ? 'cabin' : 'button'); }}>
          <i aria-hidden="true" /><span>{x.label}<small>{fitted(x) ? 'Fitted' : x.month === 7 ? 'July' : 'December'}</small></span>
          {fitted(x) && <Cap action={x.id} />}
        </Press>)}</div><i class="thumb" /><i class="thumb two" /></section>
    <section class="jobs"><header><h2>Jobs</h2><span>In the tin <b>{money(a.cash)}</b></span></header>
      <ul>{a.upgrades.map((u, i) => { const dear = u.state === 'on-offer' && u.price > a.cash; return <li key={u.id} onFocusCapture={() => { setHot(u.part); pick(null); }}><Press class={`job job-${u.state} ${dear ? 'dear' : ''}`} aria-disabled={dear || u.state !== 'on-offer'} first={i === Math.max(0, first)} onPress={() => { if (u.state === 'on-offer' && !dear) { ui.actions.noise('ratchet'); ui.actions.fit(u.id); } }}>
        <span class="job-num">{parts.indexOf(u.part) + 1}</span><span class="job-words"><b>{u.part === 'button' ? 'Red button & brass horn' : words(u.name)}</b><span>{words(u.state === 'locked' && u.when ? u.when : u.note)}</span></span>
        <span class="job-price">{u.state === 'fitted' ? <i class="job-done"><Icon name="tick" />on</i> : u.state === 'locked' ? <Icon name="lock" /> : <>{money(u.price, { short: true })}{dear && <small>not tonight</small>}</>}</span></Press></li>; })}</ul></section>
    <nav class="hut-out"><Press class="go" onPress={() => ui.actions.go('year')}><Plate name="Next shift" /></Press></nav>
  </Scope>;
}
