import type { PropLib } from '../kit/prop';
import { LAMPS } from './furniture-a-lamps';
import { SIGNALS } from './furniture-a-signals';
import { STOPS } from './furniture-a-stops';
import { STREET } from './furniture-a-street';

/** Street furniture, part A: lamps, signals, bollards, railings, signs, stops, cameras, clocks and flags. */
export const PROPS: PropLib = { ...LAMPS, ...SIGNALS, ...STREET, ...STOPS };
