# What made the game

The game loads finished files. These tools made them. You need none of them to play or to change the code: everything they write is already in `public/` and `content/`.

| Folder | What it does | What comes out |
|---|---|---|
| [`map/`](map/README.md) | turns OpenStreetMap and the laser survey into streets, buildings, trees and lamps | `public/map` |
| `streets/` | from street photographs to house fronts, signs, junctions and roads | `public/map/fronts`, `public/textures/signs`, `skins`, `floor` |
| `buildings/` | whole buildings put right one by one | `public/map/cards` |
| `river/` | what lies beyond the edge of the map, piers, the timetable of the boats | parts of `public/map` and `src/view/river` |
| [`assets/landmarks/`](assets/landmarks/README.md) | a Blender script for each landmark | `public/models/landmarks` |
| [`assets/vehicles/`](assets/vehicles/README.md), [`assets/people/`](assets/people/README.md) | cabs, buses, cars; passengers and passers-by | `public/models` |
| `assets/textures/`, `rooms/`, `print/`, `trees/` | brick, stone and road; rooms behind windows; posters and signs; leaves | `public/textures/city` |
| `assets/river/` | boats, ships and piers | `public/models/river` |
| [`voice/`](voice/README.md) | invents a voice for a character and lets it speak the lines | `public/audio/voice` |
| [`audio/`](audio/README.md) | engines, rain, doors, crowds, and the records on the radio | `public/audio/sfx`, `radio` |
| `story/` | checks the rides, plays them through and lists their lines | nothing: it says what is wrong |
| `bot/` | drives whole shifts without a screen | a script of the shift |
| `build/` | small helpers for `npm run build`, and `npm run numbers` | |

`node tools/run.mjs <file.ts>` runs any TypeScript file in here.

**Would it run again from nothing?** The story tools, the bot, the voices and single landmarks: yes, with what their own pages name. The map: yes, with the raw data that its page names. The house fronts: not with one command. They were read by thousands of agents from queues that are not in here, and the photographs are not either ([how it was built](../docs/HOW-IT-WAS-BUILT.md)).
