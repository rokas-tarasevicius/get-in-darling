/** What the sat-nav would say, as the sign on the post says it: a white arrow on blue, how far, and into what. */
import type { JSX } from 'preact';
import { useUi } from '../core';
import { curly, distanceText } from '../format';

const BEND = 'M8.6 18.6v-5.4c0-2.3 1.2-3.6 3.6-3.6h5M14 5.9l3.8 3.7-3.8 3.7', ROUND = 'M7.6 18.6v-7.7c0-5.6 8-5.6 8 0v5.3M12.2 13l3.4 3.6 3.4-3.6';
export function TurnSign(): JSX.Element | null {
  const n = useUi().state.way.value.next; if (!n) return null;
  return <span class="turn"><svg class={n.turn} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.7" aria-hidden="true"><path d={n.turn === 'uturn' ? ROUND : BEND} /></svg>
    <span><b>{n.metres < 12 ? 'Now' : distanceText(n.metres)}</b><small>{n.turn === 'uturn' ? 'Turn round' : curly(n.onto)}</small></span></span>;
}
