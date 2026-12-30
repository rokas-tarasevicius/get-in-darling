import { Surface, type WeatherState } from '../../contracts';
import { groundNoise } from '../rng';

/** What the road gives one tyre. */
export interface Grip {
  /** Peak friction, 1 on dry tarmac. */ mu: number; /** Rolling drag as a share of the weight on the tyre. */ drag: number;
  /** Size of the rumble, metres. */ rough: number; /** Depth of standing water under the tyre, 0 to 1. */ water: number;
}

/** Dry grip, how much of it is left when soaked, rolling drag, rumble. */
const TABLE: Record<Surface, readonly [number, number, number, number]> = {
  [Surface.None]: [0.8, 0.8, 0.03, 0.004],
  [Surface.Road]: [1, 0.74, 0.011, 0.0012],
  [Surface.BusLane]: [1.02, 0.76, 0.011, 0.0012],
  [Surface.CycleLane]: [1, 0.7, 0.011, 0.001],
  [Surface.Crossing]: [0.95, 0.58, 0.011, 0.0015], // paint: fine when dry, a bar of soap when wet
  [Surface.Pavement]: [0.92, 0.7, 0.014, 0.006],
  [Surface.Plaza]: [0.9, 0.62, 0.014, 0.002],
  [Surface.Grass]: [0.6, 0.55, 0.075, 0.018],
  [Surface.Water]: [0.35, 1, 0.5, 0.004],
  [Surface.Gravel]: [0.68, 0.9, 0.05, 0.014],
  [Surface.Setts]: [0.88, 0.62, 0.017, 0.021],
};
const SNOW_MU = 0.46, ICE_MU = 0.34;
const step01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v * v * (3 - 2 * v));

/** Meltwater freezes on exposed road. A snow blanket keeps its predictable, higher grip. */
const frozen = (w: WeatherState): number => Math.min(1, Math.max(0, w.ice ?? (w.wet * step01((0.5 - w.temperature) / 2)))) * (1 - step01(w.snowCover * 1.4));

/** Grip under a tyre at a point. Leaves and puddles lie in patches that stay put, so a driver can learn to steer round them. */
export function gripAt(surface: Surface, w: WeatherState, x: number, z: number, out: Grip): Grip {
  const [dry, soaked, drag, rough] = TABLE[surface] ?? TABLE[Surface.None];
  let mu = dry * (1 - (1 - soaked) * Math.min(1, w.wet * 1.15));
  out.drag = drag; out.rough = rough; out.water = 0;
  if (w.puddles > 0.02 && surface !== Surface.Water) { out.water = step01((w.puddles * 0.42 - groundNoise(x / 5.3 + 17, z / 4.7)) * 9); out.drag += out.water * 0.035; }
  if (w.leaves > 0.15) { const lying = step01((w.leaves * 0.4 - groundNoise(x / 3.1, z / 3.1 + 40)) * 8); mu *= 1 - lying * (0.12 + 0.28 * w.wet); }
  if (w.snowCover > 0.01) { const c = Math.min(1, w.snowCover * 1.25); mu += (Math.min(mu, SNOW_MU) - mu) * c * (2 - c); out.drag += c * 0.02; }
  const ice = frozen(w);
  if (ice > 0.01 && surface !== Surface.Water) {
    const sheet = ice * (0.78 + 0.22 * step01((0.6 - groundNoise(x / 9, z / 12 + 25)) * 5));
    mu += (Math.min(mu, ICE_MU) - mu) * sheet;
    out.drag *= 1 - sheet * 0.55;
    out.water *= 1 - sheet;
  }
  out.mu = mu;
  return out;
}
/** Typical grip on open tarmac in this weather, 1 when dry. For steering help, bots and the sat-nav's sense of time. */
export const roadGrip = (w: WeatherState): number => { const c = Math.min(1, w.snowCover * 1.25), mu = 1 - 0.26 * Math.min(1, w.wet * 1.15); const road = mu + (SNOW_MU - mu) * c * (2 - c); return road + (ICE_MU - road) * frozen(w); };
