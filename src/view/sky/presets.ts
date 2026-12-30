import type { WeatherPreset, WeatherState } from '../../contracts/sim';

/** `windDir` is a heading in radians, and like a forecast it says where the wind comes FROM. London's comes from the south-west. */
const SW = 3.93;
/**
 * Settled weather, long after it began: puddles have filled, snow has laid. `lightning` rests at 0 even in a storm; whoever runs the storm
 * pushes it to 1 for each strike and lets it fall. Temperatures are middling and belong to the month: shift them there.
 */
export const PRESETS: Record<WeatherPreset, WeatherState> = {
  clear: { preset: 'clear', cloud: .14, rain: 0, snow: 0, fog: 0, wet: 0, puddles: 0, snowCover: 0, leaves: .08, haze: .14, wind: 2.5, windDir: SW, temperature: 14, lightning: 0 },
  cloudy: { preset: 'cloudy', cloud: .92, rain: 0, snow: 0, fog: 0, wet: .04, puddles: 0, snowCover: 0, leaves: .1, haze: .24, wind: 4, windDir: SW + .2, temperature: 11, lightning: 0 },
  drizzle: { preset: 'drizzle', cloud: .97, rain: .22, snow: 0, fog: .05, wet: .78, puddles: .24, snowCover: 0, leaves: .05, haze: .36, wind: 3.5, windDir: SW - .1, temperature: 10, lightning: 0 },
  rain: { preset: 'rain', cloud: 1, rain: .65, snow: 0, fog: .03, wet: 1, puddles: .62, snowCover: 0, leaves: .04, haze: .4, wind: 6, windDir: SW - .3, temperature: 9, lightning: 0 },
  storm: { preset: 'storm', cloud: 1, rain: 1, snow: 0, fog: 0, wet: 1, puddles: 1, snowCover: 0, leaves: .15, haze: .3, wind: 11, windDir: SW - .6, temperature: 17, lightning: 0 },
  fog: { preset: 'fog', cloud: .75, rain: 0, snow: 0, fog: .8, wet: .45, puddles: .08, snowCover: 0, leaves: 0, haze: .6, wind: .7, windDir: 1.6, temperature: 4, lightning: 0 },
  snow: { preset: 'snow', cloud: .97, rain: 0, snow: .6, fog: .04, wet: .5, puddles: .08, snowCover: .7, leaves: 0, haze: .34, wind: 3, windDir: .9, temperature: -1, lightning: 0 },
  heat: { preset: 'heat', cloud: .08, rain: 0, snow: 0, fog: 0, wet: 0, puddles: 0, snowCover: 0, leaves: 0, haze: .62, wind: 1.2, windDir: 2.4, temperature: 33, lightning: 0 },
  windy: { preset: 'windy', cloud: .52, rain: 0, snow: 0, fog: 0, wet: .1, puddles: .05, snowCover: 0, leaves: .8, haze: .08, wind: 13, windDir: SW + .3, temperature: 12, lightning: 0 },
};
