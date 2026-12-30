import type { Action } from './settings';

/** Engine prompts lead with the default key. Always print the driver's actual binding instead. */
const requests: Record<string, Action> = {
  'Mirror up': 'mirror', 'Mirror down': 'mirror', 'Lights off': 'lights', 'Lights on': 'lights',
  'Red button': 'jump', 'Brass horn': 'brassHorn', Horn: 'horn', 'HEAT on': 'heat', 'HEAT off': 'heat',
};
export function requestFor(prompt: string): Action | undefined {
  const dot = prompt.indexOf('·');
  return dot < 0 ? undefined : requests[prompt.slice(dot + 1).trim()];
}
