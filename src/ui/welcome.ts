/** On the front door only, before loading the city. Direct trips and workshop fixtures have already chosen to drive. */
import { lookUnderTheBonnet } from '../app/support';
import { describeMachine } from '../app/quality';
import { readWishes } from '../app/query';
import { bringOver } from '../app/storage';
import { NAME } from '../contracts/name';

bringOver();

const query = new URLSearchParams(location.search);
const wishes = readWishes(query);
const direct = wishes.straight || wishes.quality || wishes.manual || !wishes.hud || query.has('fixture') || query.has('shot');
function warning(): string | null {
  if (direct) return null;
  const { chip, missing } = lookUnderTheBonnet();
  if (missing) return null; // Startup has specific help for missing WebGL, workers and decompression.
  const { memory, cores } = describeMachine(chip);
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(chip)) return 'This browser is drawing the city in software. Turning on graphics acceleration may help.';
  if (memory !== undefined && memory <= 2 && cores <= 4) return 'This browser reports very little memory. Closing other tabs may help.';
  return null;
}

const box = document.getElementById('hello'), reason = warning();
const play = (): void => {
  void import('../main').catch((e: unknown) => window.dispatchEvent(new CustomEvent('bl-load-failed', { detail: e })));
};
if (box && reason) {
  const note = document.createElement('p'), button = document.createElement('button');
  note.textContent = `This device may struggle to run ${NAME.replace(/[.!?]$/, '')}. The picture could stutter or the game could stop. ${reason}`;
  button.type = 'button'; button.textContent = 'Try anyway';
  box.append(note, button); button.focus();
  let raf = 0;
  button.onclick = () => {
    cancelAnimationFrame(raf);
    note.remove(); button.remove(); play();
  };
  const poll = (): void => {
    if (Array.from(navigator.getGamepads?.() ?? []).some(pad => pad?.buttons[0]?.pressed)) button.click();
    else raf = requestAnimationFrame(poll);
  };
  raf = requestAnimationFrame(poll);
} else play();
