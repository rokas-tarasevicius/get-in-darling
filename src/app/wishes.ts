import type { SimWorld } from '../contracts';
import type { GameController } from '../game';
import { findPlace, type Wishes } from './query';

/** Starts what the address bar (or a test) asked for: a shift, one ride, or a cruise at some place and hour. */
export function applyWishes(game: GameController, world: SimWorld, w: Partial<Wishes>): void {
  if (w.ride) { if (!game.startRide(w.ride)) console.warn(`No ride called ${w.ride}`); }
  else if (w.shift) { game.startChapter(w.shift.month, w.shift.half); }
  else {
    const at = w.at ? findPlace(world.map, w.at) : null, place = at && world.map.places.find((p) => p.stop === at); if (w.at && !at) console.warn(`No place like ${w.at}`);
    game.startCruise({ month: w.month ?? 11, minutes: w.minutes ?? 23 * 60 + 40, weather: w.weather ?? 'rain', at: place?.id ?? 'old-compton-street' }); if (at && !place) world.placeCab(at.x, at.z, at.heading); return;
  }
  if (w.month !== undefined || w.minutes !== undefined) world.setClock({ ...(w.month === undefined ? {} : { month: w.month }), ...(w.minutes === undefined ? {} : { minutes: w.minutes }) });
  if (w.weather) world.setWeather(w.weather, 0); const at = w.at && findPlace(world.map, w.at); if (at) world.placeCab(at.x, at.z, at.heading);
}
