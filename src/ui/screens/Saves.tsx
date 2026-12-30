/** Every saved year is a cab with a number on the back. The log book is the whole of one as text, to carry to another browser. */
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { useUi } from '../core';
import { MONTHS, dayWords, money, ordinal } from '../format';
import { Back, LicencePlate, Press, Scope } from '../parts';
import type { Save } from '../state';
import { SLUG } from '../../contracts/name';

const SLOTS = ['a', 'b', 'c'];
const about = (s: Save): string => `${MONTHS[s.month - 1]}, ${s.shift === 'night' ? 'nights' : 'days'}. ${s.job ? `${ordinal(s.job)} fare` : 'At the hut'}`;

export function Saves(): JSX.Element {
  const ui = useUi(), s = ui.state, saves = s.saves.value, playing = s.screen.value !== 'title', auto = saves.find((x) => x.auto), [sure, setSure] = useState<string | null>(null), [said, setSaid] = useState(s.notice.value), [paste, setPaste] = useState(false), box = useRef<HTMLTextAreaElement>(null), file = useRef<HTMLInputElement>(null);
  const load = (slot: string): void => { ui.close(true); ui.actions.start({ kind: 'save', slot }); };
  const keep = (text: string): void => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = `${SLUG}-log-book.txt`; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 5000); setSaid('The log book is in your downloads.'); };
  const copy = async (): Promise<void> => { const text = ui.actions.exportSave?.(); if (!text) return; try { await navigator.clipboard.writeText(text); setSaid('Log book copied. Paste it into the game anywhere else.'); } catch { keep(text); } };
  const bring = (text: string): void => { if (ui.actions.importSave?.(text)) ui.close(true); else setSaid('That is not a log book, or some of it is missing. Nothing has changed.'); };
  const ask = async (): Promise<void> => { try { bring(await navigator.clipboard.readText()); } catch { setPaste(true); window.setTimeout(() => box.current?.focus(), 50); } };
  const row = (slot: string, x: Save | undefined): JSX.Element => <li class={`save ${x ? '' : 'empty'}`} key={slot}>
    <Press class="save-cab" first={x ? slot === 'auto' : playing && !auto} disabled={!x && !playing} onPress={() => (x ? load(slot) : ui.actions.save(slot))} label={x ? `Drive ${x.plate}. ${about(x)}` : `Leave a copy in slot ${slot.toUpperCase()}`}>{x ? <LicencePlate number={x.plate} top={x.auto ? 'Where you left it' : 'London'} bottom={MONTHS[x.month - 1]} /> : <span class="licence blank"><span>{playing ? 'Leave a copy of this cab here' : 'Nobody parked here'}</span></span>}</Press>
    {x && <div class="save-words"><b>{about(x)}</b><span>{money(x.cash)} in the tin. {x.hours.toFixed(1)} hours at the wheel.</span><span class="save-when">{dayWords(x.when)}</span>
      {!x.auto && <span class="save-acts">{playing && <Press class="word" label={`Write over ${x.plate}, slot ${slot.toUpperCase()}`} onPress={() => { ui.actions.save(slot); setSaid('Copied over.'); }}>Write over it</Press>}<Press class="word" label={`${sure === slot ? 'Confirm scrapping' : 'Scrap'} ${x.plate}, slot ${slot.toUpperCase()}`} onPress={() => { if (sure === slot) { ui.actions.erase(slot); setSure(null); } else setSure(slot); }}>{sure === slot ? 'Yes, scrap it for good' : 'Scrap it'}</Press></span>}</div>}
  </li>;
  return <Scope class="saves"><div class="dim" /><Back /><div class="saves-in">
    <ul>{auto || playing ? row('auto', auto) : null}{SLOTS.map((slot) => row(slot, saves.find((x) => x.slot === slot)))}</ul>
    {ui.actions.importSave && <div class="book"><span>The log book</span>{auto && <Press class="slab" onPress={() => void copy()}>Copy it</Press>}{auto && <Press class="slab" onPress={() => { const t = ui.actions.exportSave?.(); if (t) keep(t); }}>Keep it as a file</Press>}<Press class="slab" onPress={() => void ask()}>Paste one in</Press><Press class="slab" onPress={() => file.current?.click()}>Open a file</Press></div>}
    <input ref={file} type="file" accept=".txt,text/plain" hidden onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) void f.text().then(bring); }} />
    {paste && <div class="book-paste"><textarea aria-label="Log book to import" ref={box} rows={3} placeholder="Paste the log book here" spellcheck={false} onKeyDown={(e) => { if (e.key !== 'Escape') e.stopPropagation(); }} /><Press class="slab" onPress={() => bring(box.current?.value ?? '')}>Bring it in</Press></div>}
    <p class="save-said" role="status">{said}</p>
  </div></Scope>;
}
