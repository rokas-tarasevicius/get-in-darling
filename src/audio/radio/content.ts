/** The words, read from `content/radio/`. Kept apart so it is only downloaded once somebody turns the radio on. */
import type { Character } from '../../contracts';
import cast from '../../../content/radio/cast.json';
import flat94 from '../../../content/radio/flat94.txt?raw';
import foreshore from '../../../content/radio/foreshore.txt?raw';
import fullbeam from '../../../content/radio/fullbeam.txt?raw';
import minuet from '../../../content/radio/minuet.txt?raw';
import requests from '../../../content/radio/requests.txt?raw';
import smallhours from '../../../content/radio/smallhours.txt?raw';
import { parseRadio } from './format';
import { parseRequests } from './requests';

export const SCRIPTS = [foreshore, minuet, flat94, fullbeam, smallhours].map(parseRadio);
export const ITEMS = SCRIPTS.flatMap((s) => s.items);
export const CAST: Readonly<Record<string, Character>> = Object.fromEntries((cast as Character[]).map((c) => [c.id, c]));
export const REMARKS = parseRequests(requests);
