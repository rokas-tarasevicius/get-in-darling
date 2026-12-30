/** End of a fare: the printer on the dash feeds the paper up from the bottom edge, and you tear it off to carry on. */
import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { cleanWords } from '../talk/clean';
import { useUi } from '../core';
import { curly, driveTo, minutesText, money, onTo } from '../format';
import { Press, Scope } from '../parts';
import { Icon } from '../icons';
import { padName } from '../settings';
import type { Receipt as Data } from '../state';

const Row = ({ l, r, class: c }: { l: string; r?: string; class?: string }): JSX.Element => <div class={`till-row ${c ?? ''}`}><span>{curly(l)}</span>{r !== undefined && <span>{r}</span>}</div>;

export function Receipt(): JSX.Element | null {
  const ui = useUi(), r = ui.state.receipt.value, [torn, setTorn] = useState(false);
  const paper = useRef<HTMLDivElement>(null);
  useEffect(() => { ui.actions.noise('print'); }, []);
  // A long night makes a long receipt: shrink it until the whole of it is on screen.
  useLayoutEffect(() => { const e = paper.current; if (!e) return; const fit = (): void => { e.style.zoom = '1'; const room = innerHeight - parseFloat(getComputedStyle(e.parentElement!).paddingBottom) - 14; e.style.zoom = String(Math.min(1, room / e.offsetHeight)); }; fit(); void document.fonts.ready.then(fit); addEventListener('resize', fit); return () => removeEventListener('resize', fit); }, [r]);
  if (!r) return null;
  // With somebody put out on the way both buttons would do the same.
  const booking = r.out ? null : ui.state.shift.value.next, go = booking ? curly(onTo(booking)) : 'Tear it off';
  const tear = (fromHere = false): void => { if (torn) return; setTorn(true); ui.actions.noise('tear'); window.setTimeout(() => fromHere ? ui.actions.tearReceipt(true) : ui.actions.tearReceipt(), 420); };
  return <Scope class="receipt" onBack={tear}>
    <div class="receipt-shade" />
    <div class={`till ${torn ? 'torn' : ''}`}><div class="till-feed"><div class="till-roll" ref={paper}><Slip r={ui.state.settings.value.swearing ? r : { ...cleanWords(r), from: r.from, to: r.to }} /></div></div></div>
    <div class={`till-slot ${booking ? 'two' : ''}`}>
      <Press class="till-tear" first onPress={() => tear()} label={booking ? `${go}. Tears off the receipt` : go}>
        {ui.device.value !== 'touch' && <kbd class="cap">{ui.device.value === 'pad' ? padName('b0') : 'Enter'}</kbd>}<span>{go}</span>
      </Press>
      {booking && <Press class="till-tear drive-here" onPress={() => tear(true)}>{curly(driveTo(booking))}</Press>}
    </div>
  </Scope>;
}

function Slip({ r }: { r: Data }): JSX.Element {
  const taken = (r.unpaid ? 0 : r.fare + r.extras.reduce((a, x) => a + x.amount, 0)) + r.tip, costs = r.costs.reduce((a, x) => a + x.amount, 0);
  // The foot is not worth a slip of its own.
  const more = r.goals.length > 0 || !!r.satnav || !!r.left, foot = <div class="till-foot">Not a VAT receipt. <br />Be lucky.</div>;
  return <><div class={`till-paper till-a ${more ? '' : 'till-only'}`}>
    <div class="till-head"><b>LONDON TAXI</b><span>No. 48213 · Receipt {r.number}</span><span>{r.date} · {r.time}</span></div>
    <Row l={r.people} class="till-who" /><Row l={`From ${r.from}`} /><Row l={`To ${r.to}`} /><Row l={`${r.miles.toFixed(1)} miles`} r={minutesText(r.minutes)} />
    <hr />
    {r.unpaid ? <Row l={r.unpaid} r={money(0, { bare: true })} /> : <Row l={`Fare, tariff ${r.tariff}`} r={money(r.fare, { bare: true })} />}
    {r.extras.map((x) => <Row key={x.what} l={x.what} r={money(x.amount, { bare: true })} />)}
    <Row l="Tip" r={money(r.tip, { bare: true })} />
    {r.reasons.map((x) => <Row key={x.why} class="till-why" l={x.why} r={money(x.amount, { bare: true, sign: x.amount !== 0 })} />)}
    <Row class="till-total" l="TOTAL" r={money(taken)} />
    {r.costs.map((x) => <Row key={x.what} l={x.what} r={money(-x.amount, { bare: true })} />)}
    {costs > 0 && <Row class="till-kept" l="What you kept" r={money(taken - costs)} />}
    {!more && foot}
  </div>{more && <div class="till-paper till-b">
    {r.goals.length > 0 && <div class="till-goals">{r.goals.map((g) => <div key={g.text} class={g.done ? 'done' : ''}><span class="till-box">{g.done && <Icon name="tick" />}</span><span>{curly(g.text)}</span></div>)}</div>}
    {r.satnav && <div class="till-other"><Row l="The sat-nav said" r={minutesText(r.satnav.minutes)} /><Row l="You took" r={minutesText(r.minutes)} />
      <p>{curly(r.satnav.note)}</p></div>}
    {r.left && <div class="till-left"><Row l="LEFT ON THE BACK SEAT" /><b>{curly(r.left)}</b></div>}
    {foot}
  </div>}</>;
}
