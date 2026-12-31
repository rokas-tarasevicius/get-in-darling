# Architecture

TypeScript, Vite, three.js, Preact for UI, Ink (`inkjs`) for dialogue, Web Audio. Static files only: the game runs from any web server, in any folder, with nothing behind it.

## The one big rule: sim and view are separate
- `src/sim/**`, `src/map/**`, `src/story/**`, `src/game/**` are plain TypeScript. They never import three.js, the DOM or audio. They run in Node, so bots can play whole shifts headless, fast and repeatably.
- `src/view/**`, `src/audio/**`, `src/ui/**` only read the sim and send input.
- The sim ticks at a fixed 60 Hz with a seeded random source. Never use `Math.random()` or `Date.now()` in sim code.

## World space
Metres. `x = easting - 530000`, `z = 180000 - northing` (+z is south), `y` = metres above Ordnance Datum. Heading 0 is north, clockwise positive, forward = `(sin h, -cos h)`. **We drive on the left.** Tiles are 256 m squares, tile `(i, j)` covers `x in [256i, 256(i+1))`, `z in [256j, 256(j+1))`.

## Folders
| Path | What is in it |
|---|---|
| `src/contracts/` | Shared types: what the parts agree on. Add to them; do not change what stands there |
| `tools/map/`, `public/map/`, `src/map/` | Data pipeline, baked map, loader, routing |
| `src/sim/vehicle/` | Cab physics |
| `src/sim/traffic/` | Traffic, signals, buses, cyclists, black cabs |
| `src/sim/people/` | Pedestrians, hails, crossings |
| `src/sim/river/`, `src/view/river/`, `tools/river/`, `tools/assets/river/` | The Thames: tide, boats, piers, ships |
| `src/view/core/` | Renderer, quality levels, post, asset loading |
| `src/view/city/` | Tiles, buildings, roads, water, trees, props, landmarks |
| `src/view/sky/` | Sky, sun, moon, weather, lighting |
| `src/view/cab/`, `src/view/traffic/`, `src/view/people/`, `src/view/cabin/` | Things that move; the rear-view mirror cabin |
| `src/story/`, `content/` | Ink runtime; the writing |
| `src/game/` | Shifts, fares, money, modes, saves ([the game](GAME.md)) |
| `src/ui/` | HUD, menus, map, hut |
| `src/audio/`, `public/audio/` | Engine, city, radio, voices |
| `tools/assets/`, `public/models/`, `public/textures/` | Blender and Python scripts, and what they make |
| `tools/streets/`, `tools/buildings/` | From street photographs to house fronts, signs, junctions and roads ([Real London](REAL-LONDON.md)) |
| `tools/bot/`, `tools/story/` | Drives shifts without a screen; checks and plays the writing |
| `dev/` | Workshop pages: one part of the game at a time, in the browser |

## Map data (built offline by `tools/map`, shipped static)
- `public/map/sim.blt`: everything the sim needs for all of Zone 1, loaded once at start (target under 8 MB): terrain grid, surface raster, road graph with lanes, signals and turn bans, solid outlines, places.
- `public/map/tiles/i_j.blt`: what the view needs for one tile: ground meshes, kerbs, markings, buildings, props, trees, lamps, signs.
- `public/map/far.blt`: low-detail massing for the whole skyline. The game does not load it any more (tiles are drawn as plain blocks up to the horizon, `public/map/distance.blt` holds landmarks and towers beyond); only a test reads the river from it.
- Opening `sim.blt` has two halves: `measureMap` unpacks it and works out what lies in which square (a worker does it, `src/app/map.ts`), `openMap` makes the objects. `loadSimMap` does both.
- `.blt` is gzip of: `BLT1`, u32 header length, JSON header, typed-array payload. Decompress with `DecompressionStream`.

## Budgets
| | High (M-series laptop) | Low (phone) |
|---|---|---|
| Frame rate | 60 fps at 1512x982, pixel ratio 1.5 | 30 fps |
| Draw calls | 1,200 | 300 |
| Triangles | 6 M | 0.8 M |
| Texture memory | 800 MB | 250 MB |
| Download before you can drive | 40 MB | 25 MB |

The published site stays under 1 GB packed, which is what GitHub takes, and no file is over 50 MB. Quality scales itself down before it drops frames; strong chips drop frames before the picture goes soft ([drawing the city](RENDERER.md), "What weaker machines give up").

## Sound files
Everything in `public/audio/` ships as **Opus in WebM** (`ffmpeg -c:a libopus out.webm`). Not AAC or `.m4a`: Safari 27.0 and 27.1 refuse some valid files (WebKit 183474728, fixed in 27.2). Not Ogg: Safari only reads it from 18.4. `npm run check` enforces this.

## Test hooks
`window.__bl` (always present, tiny): `ready`, `state()`, `teleport(place | x, z, heading)`, `setTime('23:40')`, `setMonth(1..12)`, `setWeather(preset)`, `setCamera(mode)`, `autopilot(on)`, `startRide(id)`, `choose(i)`, `perf()`. URL parameters mirror them: `?at=soho&time=23:40&month=11&weather=rain&cam=chase&hud=0&q=high`.

- `npm run check`: types, the rule between sim and view, and the tests.
- `npm run shot -- --at soho --time 23:40 --weather rain --out /tmp/x.png`: real GPU screenshot in system Chrome.
- `node dev/press.mjs dev/press/shots/westminster.json --out /tmp/press`: a film (or, with `--still 0,4`, stills) drawn frame by frame at more than `ultra`, with any camera, a real lens, motion blur and the game's own sound. Run it without a file to read how.
- `npm run bot -- --shift jan-night`: headless playthrough in Node.


## What stands in the street on which day
Road works, markets, the Marathon, Christmas lights and every other thing that comes and goes is a row in `content/setpieces.json`: [streets through the year](CALENDAR.md).
