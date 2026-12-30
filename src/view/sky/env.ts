import { Color, Vector3 } from 'three';

/**
 * Light of the hour, shared by every shader. Raw units: 1 is the pool of light under a London street lamp (about 20 lux), so a grey
 * day is about 400, full sun about 4000 and an overcast night sky about 0.02. Values here are BEFORE `exposure`; the renderer
 * multiplies every light by `exposure` on the CPU so the picture always lands in 0 to 1.
 */
export interface LightEnv {
  /** Unit vector towards the sun, or the moon when it is the brighter one. */ sunDir: Vector3;
  /** Irradiance of that light on a surface facing it, clouds included. Black when it is below the horizon. */ sun: Color;
  /** Sky light on an upward surface under open sky, as irradiance / pi. */ skyUp: Color;
  /** The same on a vertical wall with an open view, away from the sun. */ skySide: Color;
  /** Extra on a vertical wall that faces the sun's side of the sky. */ skySun: Color;
  /** Colour of distant haze, radiance. */ haze: Color;
  /** Fog extinction per metre: about 0.0001 clear, 0.002 rain, 0.012 to 0.03 fog. */ fog: number;
  /** Metres over which fog thins out with height. */ fogHeight: number;
  /** 0 to 1: street lamps lit. Comes on over ten minutes around lighting-up time, or in very dark weather. */ lamps: number;
  /** 0 full day, 1 full night: for the exposure, the grade and the stars. */ night: number;
  /** Multiplier from raw units to picture units. */ exposure: number;
  /** Hour of the day, 0 to 24. */ hour: number;
}
export const newEnv = (): LightEnv => ({ sunDir: new Vector3(0, 1, 0), sun: new Color(0, 0, 0), skyUp: new Color(1, 1, 1), skySide: new Color(.5, .5, .5), skySun: new Color(0, 0, 0), haze: new Color(.5, .5, .5), fog: .0002, fogHeight: 120, lamps: 0, night: 0, exposure: 1, hour: 12 });
