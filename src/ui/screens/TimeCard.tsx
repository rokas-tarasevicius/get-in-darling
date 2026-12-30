/** Between two fares the clock runs on by itself: the old time rolls up to the new one, and the card says where the road comes back. `Session` takes it away, and not before the street is there. */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useUi } from '../core';
import { clockText, curly, laterText } from '../format';
import { Led } from '../parts';

const mins = (t: string): number => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export function TimeCard(): JSX.Element | null {
  const ui = useUi(), c = ui.state.timeCard.value, [now, setNow] = useState(0), raf = useRef(0), gap = c ? (mins(c.to) - mins(c.from) + 1440) % 1440 : 0;
  useEffect(() => {
    if (!c) return; const from = mins(c.from), t0 = performance.now(), roll = Math.min(1500, 500 + gap * 8);
    if (!gap || ui.state.settings.peek().reducedMotion) { setNow(from + gap); return; }
    const go = (t: number): void => { const f = Math.min(1, Math.max(0, (t - t0 - 250) / roll)), e = f * f * (3 - 2 * f); setNow(from + Math.round(gap * e)); if (f < 1) raf.current = requestAnimationFrame(go); };
    setNow(from); raf.current = requestAnimationFrame(go); return () => cancelAnimationFrame(raf.current);
  }, [c]);
  if (!c) return null; const clock = <Led text={clockText(now)} ghost="88:88" />;
  return <div class="time-card" role="status">{c.place ? <>{c.line && <p class="time-line">{curly(c.line)}</p>}{clock}<p class="time-place">{gap > 0 && <span>{laterText(gap)}</span>}<b>{curly(c.place)}</b></p></> : <>{clock}<p>{curly(c.line)}</p></>}</div>;
}
