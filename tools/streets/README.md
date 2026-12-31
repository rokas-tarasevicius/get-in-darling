# From street photographs to streets

These tools turned photographs from Mapillary, and a few from Panoramax, Geograph and Wikimedia Commons, into the house fronts, signs, kerbs and roads of the game. What they are for: [Real London](../../docs/REAL-LONDON.md).

They are here to be read and borrowed from, not to be run with one command. They were written for one particular job, a few of them lean on scripts that only made sense on the computers they ran on, and the photographs themselves, some hundreds of gigabytes, are not in this repository. **The one that works by itself is the surveyor's bench**, which measures a single street and needs nothing but a key: [Measuring a street by eye](../../docs/SURVEY.md).

| Folder | What it does | What comes out |
|---|---|---|
| `register/` | finds out where each camera really stood, by fitting its picture to walls we know | poses of cameras, to some 10 to 30 cm |
| `photos/` | picks the best pictures of every front and lays them flat on the wall | one flat picture for each front, in metres |
| `read/` | reads each flat picture: houses, floors, windows, doors, shopfront, colours | `public/map/fronts` |
| `hand/` | the surveyor's bench: the same by eye, for one street | `public/map/fronts` |
| `signs/` | what each shop is called today, and its real sign | `public/textures/signs` |
| `skins/` | the photograph on the wall ([how](../../docs/SKINS.md)) | `public/textures/skins` |
| `floor/` | the photograph on the road ([how](../../docs/FLOOR.md)) | `public/textures/floor` |
| `ground/` | kerbs, lamps, bollards, trees and markings where they really are | corrections for `tools/map` |
| `junctions/` | what `tools/map` needs to read the 698 junctions that were written down from photographs | islands, crossings and stop lines in `public/map` |
| `twin/` | puts the game's camera where a photograph was taken, and compares the two | a score for each of 200 places |

`tools/buildings` does the same for whole buildings (`public/map/cards`).

## What they need
- Python 3.11 or newer with numpy, scipy, pyproj, shapely, opencv-python-headless, Pillow and requests; Node, with `npm install` done.
- `STREETS`: a folder of your own for photographs and everything in between. Never put it into the repository.
- `MAPILLARY_KEY_FILE`: a file with your own key for [Mapillary's API](https://www.mapillary.com/developer). Keep it out of the repository and out of logs.
- `read/` and `twin/` ask a language model that can see. Its answers are measurements to be checked, and `check.py`, `score.py` and a pair of eyes did that.

## Rules
Photographs keep their licence: whatever is cut from one is CC BY-SA 4.0 and carries the photographer's name. Nobody recognisable and no number plate is cut out. Nothing comes from Google, Apple or Bing.
