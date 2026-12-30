import type { CabProp } from '../../contracts/story';
import { scarfChoice } from './details';
import { wearingEars } from './season';

/** A change of clothes is independent of a change of fare. */
export function seatedLook(id: string, month: number, minutes: number, scarf?: string, props?: readonly CabProp[]) {
  if (id === 'laurie') {
    const wool = scarfChoice(month, scarf);
    return 'laurie-' + wool + (wearingEars(month, minutes, props) ? '-ears' : '');
  }
  if (id === 'rumana' && month >= 5) return 'rumana-baby';
  if (id === 'bex' && month === 11) return 'bex-november';
  if (month === 12 && (id === 'prewitt' || id === 'dougie' || id === 'julian')) return id + '-december';
  return id;
}
