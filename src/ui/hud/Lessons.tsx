/** Teaches by doing: one line, one thing, gone the moment it has been done. */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { useUi, type Device } from '../core';
import { Icon } from '../icons';
import { Cap } from '../parts';
import type { Lesson } from '../state';
import type { Action } from '../settings';

/** Words for each lesson. Square brackets are controls; a phone gets its own sentence, never a key, and another one if it is driven with one thumb. */
export const LESSONS: Record<string, { hands: string; touch: string; thumb?: string }> = {
  go: { hands: '[throttle] to go. [brake] to stop.', touch: 'Right thumb on the pedal to go. Lift it to slow down.', thumb: 'Hold a thumb down to go. Push it up to go faster, pull it down to brake.' },
  steer: { hands: '[left] and [right] to steer.', touch: 'Left thumb, side to side, to steer.', thumb: 'Slide the same thumb side to side to steer.' },
  light: { hands: '[light] for the orange light. Lit means you want work.', touch: 'Tap the orange light. Lit means you want work.' },
  hail: { hands: 'An arm up is a fare: stop beside them. The white hand is your booking.', touch: 'An arm up is a fare: stop beside them. The white hand is your booking.' },
  /** Off the books nobody has booked. */
  'hail-cruise': { hands: 'An arm up is a fare: stop beside them.', touch: 'An arm up is a fare: stop beside them.' },
  answer: { hands: 'Answer with [answer1] [answer2] [answer3]. Saying nothing is an answer too.', touch: 'Tap what you want to say. Saying nothing is an answer too.' },
  savoy: { hands: 'Hold [savoy] to turn right round in the road. That is the Savoy turn.', touch: 'Hold the bent arrow to turn right round in the road. That is the Savoy turn.' },
  map: { hands: '[map] for the map.', touch: 'Tap the map to open it.' },
  buslane: { hands: 'Bus lane. Taxis are allowed in it. Cars are not.', touch: 'Bus lane. Taxis are allowed in it. Cars are not.' },
  mirror: { hands: '[mirror] to flip the mirror up and leave them to it. Once more to look back.', touch: 'Tap Mirror to flip it up and leave them to it. Once more to look back.' },
  lights: { hands: '[lights] for headlights off. Once more and they see to themselves.', touch: 'Tap Lights to put the headlights out. Once more and they see to themselves.' },
  brassHorn: { hands: '[brassHorn] for the brass horn.', touch: 'Tap Brass for the brass horn.' },
  jump: { hands: '[jump] for the red button. Only on a clear road.', touch: 'Tap Jump for the red button. Only on a clear road.' },
  drop: { hands: 'Nearly there. Pull in on the left and stop.', touch: 'Nearly there. Pull in on the left and stop.' },
  satnav: { hands: 'The sat-nav works its time out for a car. Bus lanes and taxi turns are how you beat it.', touch: 'The sat-nav works its time out for a car. Bus lanes and taxi turns are how you beat it.' },
  knowledge: { hands: 'No line tonight. Read the signs. [map] if you must.', touch: 'No line tonight. Read the signs. Tap the map if you must.' },
  edge: { hands: 'Hold [savoy] to turn round.', touch: 'Hold the bent arrow to turn round.' },
  back: { hands: 'Stuck? Hold [brake] to back out.', touch: 'Stuck? Hold the brake to back out.', thumb: 'Stuck? Pull the thumb down to back out.' },
  view: { hands: '[camera] to sit somewhere else.', touch: 'Tap the eye to sit somewhere else.' },
};
export function lessonParts(text: string): ({ words: string } | { action: Action })[] {
  return text.split(/(\[[a-zA-Z0-9]+\])/).filter(Boolean).map((p) => (p[0] === '[' ? { action: p.slice(1, -1) as Action } : { words: p }));
}
export const wordsFor = (l: Lesson, device: Device, oneThumb: boolean, cruise = false): string => { const w = (cruise && LESSONS[`${l.id}-cruise`]) || LESSONS[l.id]; return l.text || (w ? (device !== 'touch' ? w.hands : (oneThumb && w.thumb) || w.touch) : ''); };

export function Lessons(): JSX.Element | null {
  const ui = useUi(), lesson = ui.state.lesson.value, talk = ui.state.talk.value, wanted = ui.state.settings.value.lessons, [last, setLast] = useState<Lesson | null>(null);
  useEffect(() => { if (lesson) { setLast(lesson); return; } const t = window.setTimeout(() => setLast(null), 300); return () => clearTimeout(t); }, [lesson]);
  // The answer lesson travels with the choices so it cannot sit on top of them.
  if ((lesson ?? last)?.id === 'answer' && talk.choices.length) return null;
  // Someone talking to you comes first: the prompt waits, until the answers have gone.
  const show = wanted && (lesson ?? last), hidden = !lesson || (talk.choices.length > 0);
  const s = ui.state.settings.value, device = ui.device.value, parts = show ? lessonParts(wordsFor(show, device, ui.layout.value === 'tall' || s.thumbs !== 'two', ui.state.shift.value.mode === 'cruise')) : [];
  // Nobody can be told to press a key that they have given to nothing.
  if (!show || (device !== 'touch' && parts.some((p) => 'action' in p && !(device === 'pad' ? s.pads : s.keys)[p.action]?.length))) return null;
  const done = show.done >= 1;
  return <div role="status" class={`lesson strip ${hidden ? 'hidden' : ''} ${done ? 'done' : ''}`} key={show.id}>
    <span class="lesson-words">{parts.map((p, i) => ('words' in p ? <span key={i} class={/^[.,]/.test(p.words) ? 'tight' : ''}>{p.words}</span> : <Cap key={i} action={p.action} />))}</span>
    <span class="lesson-tick">{done && <Icon name="tick" />}</span>
  </div>;
}
