/**
 * What the driver can say. Always in the same place, always in the same order, with saying nothing last.
 * The time left is a length of cotton running to "Say nothing", because that is where it ends if you let it.
 */
import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Choice } from '../../contracts';
import { useFrame, useUi, vibrate } from '../core';
import { curly } from '../format';
import { Icon } from '../icons';
import { Cap } from '../parts';
import type { Talk } from '../state';
import type { Action } from '../settings';
import { isTap, slid } from '../input/tap';
import { bleep } from './clean';

const order = (c: readonly Choice[]): Choice[] => [...c.filter((x) => !x.silence), ...c.filter((x) => x.silence)].slice(0, 4);

export function Answers({ question, choose }: { question?: Talk; choose?: (index: number) => void }): JSX.Element | null {
  const ui = useUi(), talk = question ?? ui.state.talk.value, swearing = ui.state.settings.value.swearing;
  const [said, setSaid] = useState<{ rows: Choice[]; index: number; of: readonly Choice[] } | null>(null);
  const thread = useRef<HTMLSpanElement>(null), last = useRef<{ rows: Choice[]; of: readonly Choice[]; left: number }>({ rows: [], of: [], left: 9 }), drawn = useRef(-1);
  const asking = talk.choices.length > 0 && said?.of !== talk.choices, rows = asking ? order(talk.choices) : said?.rows ?? [];
  const hold = ui.state.settings.value.holdAnswers;
  const pending = useRef<{ timer: number; choice: Choice } | null>(null);
  const [held, mark] = useState<number | null>(null);
  const cancel = (choice?: Choice): void => {
    if (!pending.current || (choice && choice !== pending.current.choice)) return;
    clearTimeout(pending.current.timer);
    pending.current = null;
    mark(null);
  };
  const press = (c: Choice, down: boolean): void => {
    if (!down) return cancel(c);
    if (!hold) return say(c);
    cancel();
    mark(c.index);
    pending.current = { choice: c, timer: window.setTimeout(() => { cancel(); say(c); }, 350) };
  };
  // A thumb that lands here to steer is not an answer, however long the row is.
  const finger = useRef<{ x: number; y: number; t: number; off: number } | null>(null);
  const meant = (): boolean => { const f = finger.current; finger.current = null; return !f || isTap(f.off, 0, performance.now() - f.t); };
  const say = (c: Choice): void => {
    if (!asking || ui.state.sheets.peek().length || (!question && ui.state.talk.peek().choices !== talk.choices)) return; setSaid({ rows, index: c.index, of: talk.choices }); last.current = { rows: [], of: [], left: 9 };
    vibrate(ui, 12); ui.actions.noise('pick'); if (choose) choose(c.index); else ui.actions.choose(c.index);
  };
  useLayoutEffect(() => {
    if (!asking) return;
    ui.answer = (n, down) => { const c = rows[n]; if (c) press(c, down); };
    return () => { cancel(); ui.answer = null; };
  }, [asking, talk.choices, hold]);
  useLayoutEffect(() => { if (ui.state.sheets.value.length) cancel(); }, [ui.state.sheets.value]);
  useEffect(() => { if (asking) { last.current = { rows, of: talk.choices, left: talk.time ?? 9 }; drawn.current = -1; ui.actions.noise('tick'); return; }
    // Time ran out: the choices went away by themselves. Show that as an answer too.
    const w = last.current, quiet = w.rows.find((c) => c.silence); if (w.rows.length && quiet && w.left < 0.35) setSaid({ rows: w.rows, index: quiet.index, of: w.of }); last.current = { rows: [], of: [], left: 9 };
  }, [talk.choices]);
  useEffect(() => { if (!said) return; const t = window.setTimeout(() => setSaid(null), 850); return () => clearTimeout(t); }, [said]);
  useFrame((_dt, _sim, live) => {
    if (!asking || !thread.current || live.answerIn === null || ui.state.sheets.peek().length) return; const left = live.answerIn; last.current.left = left;
    const f = talk.time ? Math.round(Math.max(0, Math.min(1, left / talk.time)) * 400) / 400 : 0; if (f === drawn.current) return;
    if ((f < 0.3) !== (drawn.current < 0.3) || drawn.current < 0) thread.current.classList.toggle('short', f < 0.3);
    drawn.current = f; thread.current.style.transform = `scaleX(${f})`;
  });
  if (!rows.length) return null;
  // At the hut there is nothing to steer, so the arrow keys may walk up and down the answers.
  const tap = ui.device.value === 'touch', free = ui.state.screen.value !== 'drive';
  const teach = asking && ui.state.settings.value.lessons && ui.state.lesson.value?.id === 'answer';
  return <div class={`answers ${asking ? 'asking' : 'answered'}`} data-hold={hold || undefined} role="group" aria-label="What do you say?" aria-live="polite">
    {teach && <div class="answer-lesson strip" role="status">{tap ? (hold ? 'Hold to answer' : 'Tap to answer') : <>Answer with {rows.map((_, i) => <Cap key={i} action={`answer${i + 1}` as Action} />)}</>}</div>}
    {rows.map((c, n) => {
    const words = c.silence ? 'Say nothing' : curly(swearing ? c.text : bleep(c.text));
    return <button type="button" key={c.index} class={`answer ${c.silence ? 'quiet' : c.action ? 'act' : ''} ${said && !asking && said.index === c.index ? 'said' : ''}`} disabled={!asking} tabIndex={free && asking ? 0 : -1} data-held={held === c.index || undefined}
      onPointerMove={e => { const f = finger.current; if (!f) return; f.off = Math.max(f.off, Math.hypot(e.clientX - f.x, e.clientY - f.y)); if (slid(f.off, 0)) cancel(c); }}
      onPointerDown={e => { finger.current = e.pointerType === 'touch' ? { x: e.clientX, y: e.clientY, t: performance.now(), off: 0 } : null; if (hold) { e.currentTarget.setPointerCapture(e.pointerId); press(c, true); } }}
      onLostPointerCapture={() => cancel(c)} onPointerUp={() => cancel(c)} onPointerCancel={() => cancel(c)}
      onClick={e => { if (e.detail === 0 || (!hold && meant())) say(c); }}>
      {!tap && <span class="answer-key"><Cap action={`answer${n + 1}` as Action} /></span>}{c.action && <Icon name="hand" class="answer-hand" />}<span class="answer-words">{words}</span>
      {(c.silence || (n === rows.length - 1 && !rows.some((r) => r.silence))) && talk.time !== null && asking && <span class={c.silence ? "thread" : "thread under"} role="timer" aria-label={c.silence ? "Time until you say nothing" : "Time to answer"}><span ref={thread} /></span>}
    </button>;
  })}</div>;
}
