import type { Clock, WeatherPreset, WeatherState } from '../contracts';
import { sunHeight } from './clock';
import type { Rng } from './rng';

type Sky = Pick<WeatherState, 'cloud' | 'rain' | 'snow' | 'fog' | 'haze' | 'wind'> & { warm: number };
export const PRESETS: Record<WeatherPreset, Sky> = {
  clear: { cloud: 0.12, rain: 0, snow: 0, fog: 0, haze: 0.12, wind: 2.5, warm: 0 },
  cloudy: { cloud: 0.8, rain: 0, snow: 0, fog: 0.02, haze: 0.2, wind: 3.5, warm: -1 },
  drizzle: { cloud: 0.92, rain: 0.25, snow: 0, fog: 0.12, haze: 0.28, wind: 3, warm: -2 },
  rain: { cloud: 1, rain: 0.65, snow: 0, fog: 0.1, haze: 0.3, wind: 6, warm: -2.5 },
  storm: { cloud: 1, rain: 1, snow: 0, fog: 0.08, haze: 0.3, wind: 12, warm: -3 },
  fog: { cloud: 0.7, rain: 0, snow: 0, fog: 0.85, haze: 0.5, wind: 0.6, warm: -3 },
  snow: { cloud: 0.96, rain: 0, snow: 0.7, fog: 0.15, haze: 0.3, wind: 3, warm: -9 },
  heat: { cloud: 0.05, rain: 0, snow: 0, fog: 0, haze: 0.6, wind: 1.5, warm: 12 },
  windy: { cloud: 0.55, rain: 0, snow: 0, fog: 0, haze: 0.05, wind: 13, warm: -1.5 },
};
/** What the ground looks like once a preset has been going for a while. */
const SETTLED: Record<WeatherPreset, Pick<WeatherState, 'wet' | 'puddles' | 'snowCover'>> = {
  clear: { wet: 0, puddles: 0, snowCover: 0 }, cloudy: { wet: 0, puddles: 0, snowCover: 0 }, drizzle: { wet: 0.7, puddles: 0.12, snowCover: 0 }, rain: { wet: 1, puddles: 0.7, snowCover: 0 },
  storm: { wet: 1, puddles: 1, snowCover: 0 }, fog: { wet: 0.25, puddles: 0, snowCover: 0 }, snow: { wet: 0.35, puddles: 0, snowCover: 0.85 }, heat: { wet: 0, puddles: 0, snowCover: 0 }, windy: { wet: 0, puddles: 0, snowCover: 0 },
};
const MEAN_C = [5.7, 6, 8.2, 10.6, 14, 17.1, 19.3, 19, 16.2, 12.6, 8.7, 6.2], LEAVES = [0.12, 0.06, 0.03, 0.02, 0, 0, 0, 0.05, 0.3, 0.75, 1, 0.4];
const clamp = (v: number, lo = 0, hi = 1): number => (v < lo ? lo : v > hi ? hi : v);
/** Eases 0 to 1 inside a window of the whole change, so cloud arrives before the rain and leaves after it. */
const ease = (t: number, from: number, to: number): number => { const u = clamp((t - from) / (to - from)); return u * u * (3 - 2 * u); };

/** Weather that moves smoothly, and a road surface that takes time to get wet, to flood, to whiten and to dry out again. */
export class Weather {
  readonly state: WeatherState;
  private from: Sky; private to: Sky; private t = 1; private seconds = 1; private warm: number; private wander = 0; private flash = 0; private flicker = 0; private nextStrike = 6; private time = 0;
  constructor(preset: WeatherPreset, private readonly clock: Clock, private readonly rng: Rng) {
    this.to = this.from = PRESETS[preset]; this.warm = this.to.warm;
    this.state = { preset, cloud: 0, rain: 0, snow: 0, fog: 0, wet: 0, puddles: 0, snowCover: 0, leaves: 0, haze: 0, wind: 0, windDir: Math.PI / 4, temperature: 10, lightning: 0 };
    this.set(preset, 0);
  }
  /** `seconds` 0 jumps straight to weather that has settled in: soaked roads, lying snow, or bone dry. */
  set(preset: WeatherPreset, seconds = 30): void {
    const s = this.state, wind = this.windNow(); s.preset = preset; this.to = PRESETS[preset];
    if (seconds > 0) { this.from = { cloud: s.cloud, rain: s.rain, snow: s.snow, fog: s.fog, haze: s.haze, wind, warm: this.warm }; this.t = 0; this.seconds = seconds; return; }
    this.from = this.to; this.t = 1; Object.assign(s, SETTLED[preset]); s.leaves = LEAVES[this.clock.month - 1]; this.blend(); s.temperature = this.targetTemperature();
  }
  private windNow(): number { return this.from.wind + (this.to.wind - this.from.wind) * ease(this.t, 0, 1); }
  private targetTemperature(): number {
    const day = sunHeight(this.clock), t = MEAN_C[this.clock.month - 1] + 5 * day * (1 - 0.5 * this.state.cloud) + this.warm;
    return this.to.snow > 0.3 ? Math.min(t, -0.5) : t;
  }
  private blend(): void {
    const s = this.state, a = this.from, b = this.to, t = this.t, mix = (p: number, q: number, up: [number, number], down: [number, number]): number => p + (q - p) * ease(t, ...(q > p ? up : down));
    s.cloud = mix(a.cloud, b.cloud, [0, 0.6], [0.4, 1]); s.rain = mix(a.rain, b.rain, [0.35, 1], [0, 0.55]); s.snow = mix(a.snow, b.snow, [0.35, 1], [0, 0.55]);
    s.fog = mix(a.fog, b.fog, [0, 1], [0, 1]); s.haze = mix(a.haze, b.haze, [0, 1], [0, 1]); this.warm = mix(a.warm, b.warm, [0, 1], [0, 1]);
    s.wind = Math.max(0, this.windNow() * (1 + 0.22 * Math.sin(this.time * 0.43) * Math.sin(this.time * 0.17 + 1.3) + 0.1 * Math.sin(this.time * 1.31)));
  }
  step(dt: number, thunder: (distance: number) => void): void {
    const s = this.state; this.time += dt; if (this.t < 1) this.t = Math.min(1, this.t + dt / this.seconds);
    this.blend();
    s.temperature += (this.targetTemperature() - s.temperature) * Math.min(1, dt / 20);
    this.wander = clamp(this.wander + this.rng.normal() * 0.02 * Math.sqrt(dt), -0.7, 0.7); s.windDir = Math.PI / 4 + this.wander;
    // The road: rain soaks it in under a minute, puddles take a few, and drying takes longer than either.
    const sun = Math.max(0, sunHeight(this.clock)) * (1 - s.cloud), dry = (0.0017 * (1 + Math.max(0, s.temperature) / 14 + s.wind / 9 + 2 * sun)) * (1 - clamp(s.rain * 12)), melt = Math.max(0, s.temperature - 0.4) * 0.0007 + s.rain * 0.012;
    s.wet = clamp(s.wet + dt * (s.rain * 0.05 * (1.1 - s.wet) - dry)); if (s.fog > 0.5) s.wet = Math.max(s.wet, Math.min(0.25, s.wet + dt * 0.004));
    const flood = clamp((s.rain - 0.18) * 1.6); // how deep this much rain ever gets: drizzle never floods a street
    s.puddles = clamp(s.puddles + dt * (s.wet > 0.6 && s.puddles < flood ? Math.min(0.0085, (flood - s.puddles) * 0.03) * (0.35 + flood) : 0) - dt * dry * 0.55);
    const melted = Math.min(s.snowCover, melt * dt); s.snowCover = clamp(s.snowCover + dt * s.snow * 0.011 - melted); if (melted > 0) s.wet = clamp(s.wet + melted * 2.5); else if (s.snowCover > 0.05) s.wet = Math.max(s.wet, Math.min(0.35, s.wet + dt * 0.004));
    s.leaves += (LEAVES[this.clock.month - 1] - s.leaves) * Math.min(1, dt / 40);
    // Lightning: a bright flash with a flicker or two, then the dark.
    if (s.preset === 'storm' && s.rain > 0.7) { this.nextStrike -= dt; if (this.nextStrike <= 0) { this.nextStrike = 3 + 14 * this.rng(); this.flash = 0.6 + 0.4 * this.rng(); this.flicker = this.rng.int(0, 2); thunder(300 + 5200 * this.rng() ** 1.6); } }
    this.flash *= Math.exp(-dt / 0.11); if (this.flash < 0.12 && this.flicker > 0) { this.flicker--; this.flash = 0.45 + 0.4 * this.rng(); } if (this.flash < 0.01) this.flash = 0;
    s.lightning = this.flash;
  }
}
