# Driving

How the cab drives, how to wire it up, how to change it and how to look at it.

## Wiring it up
```ts
const world = createSimWorld({ map, seed, weather: 'rain', clock: { month: 1, minutes: 21 * 60 }, cab: map.place('soho-square').stop, traffic: createTraffic, people: createPeople });
const stepper = createStepper(world), input = createInput(), rig = createCameraRig(map);
world.on('collision', (e) => rig.jolt(e.impulse));

function frame(dt: number) {                                      // any frame rate
  const seen = input.poll(dt, world.cab);                         // seen.pressed: camera, map, pause, choices
  stepper.advance(dt, () => input.read());                        // runs the 60 Hz ticks that are due
  applyCamera(rig.update(stepper.cab, dt, seen.look, aspect), camera);
  cabView.update(world, stepper.alpha, f);
}
```
- `stepper.cab` is the cab smoothed between ticks: draw and film that one. `world.cab` is the truth: decide things with that one.
- After `world.placeCab(...)` call `rig.cut(world.cab)`.
- Events arrive at the end of a tick, when the world is finished, so a listener may move the cab, change the weather or spawn things.
- `world.setWeather(p, 0)` jumps to weather that has settled in: soaked roads, lying snow. With seconds it blends, and the road gets wet and dries at its own pace.
- `world.tuning` and `world.assists` can be written at any time. `createDriver(world)` drives instead of a person: `world.step(driver.drive())`.

## What the numbers mean
| `tuning` | Stock | Sensible ladder | Silly |
|---|---|---|---|
| `power` | 1 | 1.3, 1.7, 2.2 | 3 |
| `grip` | 1 | 1.08, 1.2, 1.35 | 1.6 |
| `brakes` | 1 | 1.2, 1.4, 1.7 | 2 |
| `suspension` (stiffer) | 1 | 1.15, 1.3, 1.5 | 1.8 |
| `boost` (the button, off at 1) | 1 | 1.6, 2.2 | 3 |

Stock does 0 to 60 mph in 8.6 s and 84 mph. Silly does it in 3.0 s and 134 mph, and lifts its inside wheels.

`assists`: `steering` keeps the wheels inside what the tyres can use and steers into slides, `stability` is traction and spin control, `lane` pulls gently along the lane when nobody is steering, `braking` stops for things ahead. The first two default to 0.7, the last two to 0.

Comfort (`cab.comfort`) is what the passenger would say about the last minute: 1 a chauffeur, 0.8 a cabbie getting on with it, 0.5 holding the strap, under 0.3 let me out. It starts again at 1 when `cab.doorsOpen` goes back to 0, so nobody pays for how the cab was driven before they got in.

## Where things are
| File in `src/sim/vehicle/` | What |
|---|---|
| `cab.ts` | Tyres, springs, motor, brakes, hitting things. Every constant that sets the feel is at the top |
| `steering.ts` | How far the wheels turn at each speed. Bots use it too |
| `savoy.ts` | The Savoy turn. Plays each way round through before it commits: the real 7.6 m turn, then with the tail out (5.6 m between walls is enough, at any speed), then almost on the spot |
| `edge.ts` | The edge of the map: where a street runs on over it the cab brakes and stops 3 m short, with room to turn round, and the world raises `mapEdge` |
| `rails.ts` | How the cab is held to that turn, shared by the real cab and the one played through |
| `planTurn.ts`, `yard.ts` | When none of that fits: the quickest shuffle, and whether the cab fits somewhere |
| `collide.ts`, `ease.ts` | Which way out of a wall; which way to shift a cab that is held fast |
| `grip.ts`, `relief.ts` | Grip by surface and weather; humps and cobbles. A view that draws humps should use `humpHeight` |
| `comfort.ts`, `assist.ts`, `spec.ts` | The passenger; optional help; sizes |

`src/sim/watch.ts` raises the street events (red lights, cameras, bus lanes, near misses, street names) and works the lamps.

## Looking at it
- `npm run dev`, then `/dev/drive.html` for the test map or `/dev/drive.html?map=real&at=soho-square` for the West End. O is the autopilot, T the weather, G upgrades, F the help, C the camera.
- `node dev/drive/film.mjs savoy,handbrake@bonnet,compton --q map=real` films manoeuvres with scripted keys in Chrome and puts the frames on one sheet in `/tmp/bl-film`.
- `node dev/drive/film.mjs go:ritz@chase@rain,tour:savoy:big-ben --game "time=23:40&month=11&q=medium"` films the real game the same way: `go` holds W at a place, `tour` has the bot drive from one place to another.
- `node tools/run.mjs dev/crash/numbers.ts` drives the cab into parked and moving cars, buses, riders, posts, rails and shops at 10 to 45 mph and prints what came of it; `--only head-on --mph 30 --trace` follows one. `node dev/crash/strips.mjs --only head-on --mph 30` is the same crash in pictures, every tenth of a second. `node tools/run.mjs dev/crash/chaos.ts` is a dreadful driver in full traffic, looking for anything odd.
- `npm run soak` drives a thousand random minutes looking for trouble. `npm run check` does a shorter version.

## Rules that are easy to break
- A tyre never gives more than load times grip. If you add a force, take it out of that budget.
- The cab is never left inside anything. If the solver cannot find a way out it goes back to where it last fitted.
- A street is never closed. If the map has a building or wall standing across a lane, the cab drives through it along that lane (`archway` in `cab.ts`), and only there. `tests/sim/streets.test.ts` lists what is left on the real map.
- There is always a way out: 1 s of pushing against something, forwards, backwards or both in turn, and the cab is eased free, the shortest way to where it can drive off along the street (`ease.ts`). 4 s of it puts it on the nearest free piece of road (`rescued`), and further off (25 m, 50 m, at the most 75 m) if that did not help: if it is stuck again within a minute and a half and less than 8 m from where it was put down. The one exception is the edge of the map, where the cab just stands: it can turn round there.
- A Savoy turn may be done in several goes. For 12 s, and within 15 m of where the button was let go, the next go finishes the same turn, and it counts once when the cab has turned round. A Savoy turn gets 3 s and 8 s.
- Shut in by traffic, the cab leans on whoever stands against its bumper until they give (`lean`). Only when nobody can budge after 11 s does it squeeze past, at a crawl.
- Two boxes that meet flat push through the middle of where they touch (`squareUp`), or a straight shunt spins both. Other vehicles take it from there in `src/sim/traffic/shunt.ts`. Riders on two wheels are never touched: they hop aside (`src/sim/traffic/rider.ts`), as people on foot do.
- Nothing in here may depend on the frame rate, the wall clock or `Math.random()`.
