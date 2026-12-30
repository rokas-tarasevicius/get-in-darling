/** Drawn with one pen on a 24-unit square, so they sit together like the symbols on a dashboard. */
import type { WeatherPreset } from '../contracts';
import type { JSX } from 'preact';

const CLOUD = 'M7.2 15.6h9.4a3.7 3.7 0 0 0 .5-7.4 5.6 5.6 0 0 0-10.7-.7 4.1 4.1 0 0 0 .8 8.1z';
const PATHS = {
  sun: 'M12 7.6a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.8zM12 2.4v2.2M12 19.4v2.2M2.4 12h2.2M19.4 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6',
  moon: 'M19.6 14.4A8 8 0 0 1 9.6 4.4a8 8 0 1 0 10 10z', cloudy: 'M6.9 18.2h10a4.1 4.1 0 0 0 .6-8.2A6.2 6.2 0 0 0 5.6 9.3a4.5 4.5 0 0 0 1.3 8.9z',
  drizzle: `${CLOUD}M9 18.6l-.5 1.5M14.6 18.6l-.5 1.5`, rain: `${CLOUD}M8 18.2l-1.2 3.6M12.3 18.2l-1.2 3.6M16.6 18.2l-1.2 3.6`,
  storm: `${CLOUD}M12.8 16.6l-2.6 3.3h3.3l-2.1 3.3`, snow: `${CLOUD}M7.6 19v.1M12 18.7v.1M16.4 19v.1M9.8 21.7v.1M14.2 21.7v.1`,
  fog: 'M5 7.4h11M8 11h12M4 14.6h12M8 18.2h9', windy: 'M3 9.4h10.6a2.7 2.7 0 1 0-2.5-3.8M3 13.4h15.2a2.8 2.8 0 1 1-2.6 3.9M3 17.3h7.6a2.1 2.1 0 1 1-1.9 3',
  heat: 'M12 3.8a4 4 0 0 0-3.9 5M12 3.8a4 4 0 0 1 3.9 5M12 1v.1M5.5 3.7l.9.9M18.5 3.7l-.9.9M3 12.6c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0M3 16.8c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0M3 21c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0',
  savoy: 'M6.2 20.5V11a5.8 5.8 0 0 1 11.6 0v5.2M14.4 13.2l3.4 3.5 3.4-3.5', pause: 'M8.3 5v14M15.7 5v14', back: 'M14.8 5.2L8 12l6.8 6.8', forward: 'M9.2 5.2L16 12l-6.8 6.8',
  horn: 'M4 9.8v4.4h3.4l6.8 4.3V5.5L7.4 9.8zM17.6 8.8a4.6 4.6 0 0 1 0 6.4M20 6.2a8.2 8.2 0 0 1 0 11.6', brake: 'M12 4.8a7.2 7.2 0 1 0 0 14.4 7.2 7.2 0 0 0 0-14.4zM12 8.4v4.4M12 15.5v.1M3.7 5.9a9.7 9.7 0 0 0 0 12.2M20.3 5.9a9.7 9.7 0 0 1 0 12.2',
  camera: 'M4 7.8h3.7l1.5-2.3h5.6l1.5 2.3H20v11H4zM12 10a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z', view: 'M2.8 12S6.2 6 12 6s9.2 6 9.2 6-3.4 6-9.2 6-9.2-6-9.2-6zM12 9.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z',
  map: 'M3.6 6.3l5.6-2 5.6 2 5.6-2v13.4l-5.6 2-5.6-2-5.6 2zM9.2 4.3v13.4M14.8 6.3v13.4', hand: 'M8.6 21v-3.5L5.3 13c-.7-1 .6-2 1.5-1.2l1.8 1.6V5.6c0-1.5 2.1-1.5 2.1 0V11V3.9c0-1.5 2.2-1.5 2.2 0V11V5c0-1.5 2.1-1.5 2.1 0v6.6V7.8c0-1.4 2-1.4 2 0v7.4c0 2-1.3 2.7-1.3 5.8',
  pin: 'M12 21.5S5.2 14.6 5.2 9.7a6.8 6.8 0 0 1 13.6 0c0 4.9-6.8 11.8-6.8 11.8zM12 7.2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', tick: 'M4.8 12.8l4.7 4.7L19.4 6.8', cross: 'M6 6l12 12M18 6L6 18', lock: 'M6 11h12v9H6zM8.6 11V8a3.4 3.4 0 0 1 6.8 0v3',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', here: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6z', share: 'M12 15V3.6M8 7.4l4-4 4 4M5 12.6v7.8h14v-7.8', save: 'M12 3.6V15M8 11.2l4 4 4-4M5 16.6v3.8h14v-3.8',
} as const;
export type IconName = keyof typeof PATHS;
export function Icon({ name, class: c, title }: { name: IconName; class?: string; title?: string }): JSX.Element {
  return <svg class={`icon ${c ?? ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden={title ? undefined : 'true'} role={title ? 'img' : undefined} aria-label={title}><path d={PATHS[name]} /></svg>;
}
/** The same drawing as a mask for style sheets. */
export const iconUrl = (name: IconName, pen = 1.9): string => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#000' stroke-width='${pen}' stroke-linecap='round' stroke-linejoin='round'><path d='${PATHS[name]}'/></svg>`)}")`;
export const weatherIcon = (w: WeatherPreset, dark: boolean): IconName => (w === 'clear' ? (dark ? 'moon' : 'sun') : w === 'cloudy' ? 'cloudy' : w);

/** The four-way pad with one arm filled in. */
export function PadArm({ way }: { way: 'up' | 'right' | 'down' | 'left' }): JSX.Element {
  return <svg class="icon pad-arm" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 3h6.8v5.6H21v6.8h-5.6V21H8.6v-5.6H3V8.6h5.6z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" /><path d="M9.7 4.1h4.6v5.5L12 11.9 9.7 9.6z" fill="currentColor" transform={`rotate(${{ up: 0, right: 90, down: 180, left: 270 }[way]} 12 12)`} /></svg>;
}
