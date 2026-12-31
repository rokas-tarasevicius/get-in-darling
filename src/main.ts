/** The way in. `?shot=` and `?fixture=` draw one picture of the city and nothing else, for judging the look. Everybody else gets the game. */
import './contracts/hypot';
import { start } from './app/start';

const q = new URLSearchParams(location.search);
if (q.has('shot') || q.has('fixture')) { document.getElementById('hello')?.remove(); void import('./view/core/looks').then(({ look }) => look(document.getElementById('view') as HTMLCanvasElement, q)); } else void start(q);
