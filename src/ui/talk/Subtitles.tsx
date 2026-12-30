/** What is being said, right under the mirror it is said in. The first row never moves. */
import type { JSX } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import { speakingTime } from '../../story/format';
import { useFrame, useUi, type Layout } from '../core';
import { curly } from '../format';
import type { Settings } from '../settings';
import { chunk, chunkTimes } from './chunk';
import { bleep } from './clean';

/** Letters on one row. Two rows at most are up at a time. */
export const ROW: Record<Layout, Record<Settings['textSize'], number>> = { desk: { s: 48, m: 42, l: 36, xl: 30 }, wide: { s: 45, m: 38, l: 32, xl: 26 }, tall: { s: 38, m: 33, l: 28, xl: 23 } };

export function Subtitles(): JSX.Element | null {
  const ui = useUi(), { line, speaker, cut } = ui.state.talk.value, s = ui.state.settings.value, layout = ui.layout.value;
  const text = line ? curly(s.swearing ? line.text : bleep(line.clean ?? line.text)) : '';
  const parts = useMemo(() => { const pieces = chunk(text, ROW[layout][s.textSize] * 2 - 6); return { pieces, times: chunkTimes(pieces), seconds: line ? line.duration ?? speakingTime(line.text, line.emotion) : 0 }; }, [line?.id, text, layout, s.textSize]);
  const [at, setAt] = useState({ id: '', i: 0 }), clock = useRef({ id: '', t: 0 });
  const id = line?.id ?? '', i = at.id === id ? Math.min(at.i, parts.pieces.length - 1) : 0;
  useFrame((dt) => {
    const c = clock.current; if (c.id !== id) { c.id = id; c.t = 0; }
    if (!id || ui.state.sheets.peek().length) return;
    // Keep elapsed time even for a single piece. Rotating can make the same line need several.
    c.t += dt; if (parts.pieces.length < 2) return;
    let n = 0; while (n < parts.pieces.length - 1 && c.t > parts.times[n] * parts.seconds) n++;
    if (n !== i) setAt({ id, i: n });
  });
  const spoken = !!line && !!text;
  const how = line?.emotion === 'whisper' || line?.emotion === 'asleep' ? 'soft' : line?.emotion === 'shout' ? 'loud' : '';
  return <div class="subs" aria-live="polite" aria-atomic="true"><OnAir hidden={spoken} />{spoken && <p key={`${id}:${i}`} onClick={() => ui.actions.hurry?.()} class={`sub ${how} ${line.speaker === 'narrator' ? 'caption' : ''} ${line.via ?? ''} ${cut ? 'cut' : ''}`} style={speaker ? { '--who': speaker.colour } : undefined}><span>{speaker && <span class="sr">{speaker.name}. </span>}{parts.pieces[i]}</span></p>}</div>;
}

/** The radio, a size down, and only while nobody in the cab is talking. */
function OnAir({ hidden }: { hidden: boolean }): JSX.Element | null {
  const ui = useUi(), c = ui.state.caption.value, s = ui.state.settings.value, layout = ui.layout.value, [i, setI] = useState(0), pieces = useMemo(() => (c ? chunk(curly(s.swearing ? c.text : bleep(c.text)), ROW[layout][s.textSize] * 2 + 6) : []), [c, layout, s.textSize]);
  const time = useRef({ c, t: 0 }), times = useMemo(() => chunkTimes(pieces), [pieces]);
  useFrame((dt) => {
    if (!c || ui.state.sheets.peek().length) return;
    if (time.current.c !== c) time.current = { c, t: 0 };
    const t = time.current.t += dt;
    if (t > c.seconds + .5 && ui.state.caption.peek() === c) { ui.state.caption.value = null; return; }
    let next = 0; while (next < pieces.length - 1 && t > times[next] * c.seconds) next++;
    if (next !== i) setI(next);
  });
  const words = pieces[c === time.current.c ? i : 0];
  return !hidden && c && s.sounds && words ? <p class="sub radio on-air" style={{ '--who': c.colour }}><span><span class="sr">{c.name}. </span>{words}</span></p> : null;
}
