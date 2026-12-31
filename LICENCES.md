# What is under which licence

Three kinds of things are in here, and each has terms of its own.

1. **The code is open.** `src`, `scripts`, `tools`, `tests`, `dev` and the configuration beside them are under the [MIT licence](LICENSE): use them for whatever you like. The few exceptions inside those folders are named below.
2. **The story, the characters, the voices, the music and the drawn art are ours.** You are free to play them, film them, stream them and show them. They may not be used in other works. That is no open licence. A copy to play at home, or to try your change to the code with, is fine. For anything else, please ask in [an issue](../../issues/new/choose).
3. **The map, the photographs and the work of others keep the licences they came with.** Whatever is made from photographs under a share-alike licence is offered under the same one, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Paths without a folder in front are those of `public/`, and the published game has the same ones. Each single source, with its author and address, is in [public/credits.json](public/credits.json). The photographers are in [public/photographers.json](public/photographers.json).

## Ours: play, film, stream, show, but do not use in other works

| Files | What it is |
|---|---|
| `content/characters/`, `content/rides/`, `content/hails/`, `content/hut/`, `content/drive.ink`, `content/setpieces.json`, `content/places.json` in the source | The story and the characters: every passenger and every word they say |
| `content/radio/` in the source, `audio/radio/` | The radio: its stations, its words and its records |
| `audio/voice/` on the branch `site`, `tools/voice/cast/` in the source | The voices. They were made with MOSS-VoiceGenerator and VoxCPM2 from written descriptions, and imitate nobody |
| `models/landmarks/`, `models/river/`, and in `models/vehicles/` the pictures and `cab`, `bus`, `taxi`, `taxi-old`, `cycle`, `ebike`, `moped` | Models of landmarks, boats and vehicles that we built ourselves. Exception: `models/river/bed.bin` is made from the map (below) |
| `textures/city/` | Materials, rooms behind windows, posters and leaves. Parts of them rest on scans by others, which keep their own terms: see the credits |
| `textures/signs/brands/`, except `photographs/` and `commons/` | Drawings and lettering of shop signs. The marks themselves belong to the businesses. No licence for them is given or implied |
| `share*.jpg`, `cab*`, `press/` on the branch `site`, and in the source the pictures in `docs/looks/`, `dev/ui/bg/` and `src/ui/` | Pictures and films of the game and for it. In them are the map (© OpenStreetMap contributors) and street photographs (© Mapillary contributors, CC BY-SA 4.0) |

## Made from the map or from photographs

| Files | Licence | From |
|---|---|---|
| `map/` except `map/fronts/`; `models/river/bed.bin`; `textures/signs/*.json` | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | © OpenStreetMap contributors. A database made from theirs, so it stays under the same licence. It also holds heights from the Environment Agency, trees from the Greater London Authority and names from the Food Standards Agency, all under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Contains OS data © Crown copyright and database right 2026. Contains Transport for London data |
| `map/fronts/` | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Measurements of house fronts from street photographs, most by Mapillary's contributors, some from Geograph, Wikimedia Commons and Panoramax |
| In `map/cards/` the faces of the buildings; in the source `content/stations.json`, `content/brands.json`, `tools/map/junctions/`, `tools/streets/signs/survey.json`, `tools/streets/read/reference.json`, `tools/streets/hand/streets/` | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Buildings, station entrances, shopfronts and junctions as somebody read them off street photographs by Mapillary's contributors. Where they stand comes from the map: © OpenStreetMap contributors, ODbL 1.0 |
| `textures/signs/*.webp`, and on the branch `site`: `textures/skins/`, `textures/floor/` | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Cut and flattened from photographs by Mapillary's contributors, with colours matched and people and vehicles taken out. If you change them and pass them on, use the same licence and name the photographers |
| `textures/signs/brands/photographs/`, `textures/signs/brands/commons/` | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and for one file CC0 1.0 | Traced from photographs by Mapillary's contributors, or taken from Wikimedia Commons. Each of these files has its own credit |
| `docs/survey/` in the source | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Photographs by cernbyln on Mapillary, June 2026, flattened, cropped, drawn on and set beside pictures of the game |

## Made by others

| Files | Licence | From |
|---|---|---|
| `models/vehicles/`, all but the ones named above | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Adapted from models by razor24, NissanFR, lazercar, Xlay3D, attix84work, denniswoo1993 and the CARLA team: badges removed, simplified, relit |
| `models/people/` | [MIT](public/models/people/ROCKETBOX-LICENSE.md) | Microsoft Rocketbox Avatar Library, converted |
| `fonts/` | [OFL 1.1](https://openfontlicense.org/) | Subsets with new names: [fonts](public/fonts/OFL.txt), [shop signs](public/fonts/signs/LICENSES.txt) |
| `audio/sfx/` | each its own | Recordings that are in the public domain, CC0, CC BY 3.0 or CC BY 4.0, cut and cleaned: the credits name each one, and six effects made with OpenAI Sound. All others are our own synthesis. What is ours is on the same terms as the music |
| `basis/` | [Apache 2.0](public/licences/Apache-2.0.txt) | Basis Universal by Binomial LLC |
| Libraries inside the built game | MIT, ISC, BSD | [Their licences](public/licences/code.txt) |
| `dev/stage/` in the source | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Panoramas from Poly Haven by Andreas Mischok and Greg Zaal |
| `tools/voice/accent.npz` in the source | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Averages over how 195 speakers sound, worked out from the [VCTK Corpus](https://datashare.ed.ac.uk/handle/10283/3443) (Junichi Yamagishi, Christophe Veaux, Kirsten MacDonald, University of Edinburgh; CC BY 4.0) and [OpenSLR 83](https://www.openslr.org/83/), crowdsourced UK and Ireland English dialect speech (© 2018, 2019 Google, Inc.; CC BY-SA 4.0). Used to choose voices. No recording is in it, and nothing of it is in the game |
| `src/ui/screens/mapillary.svg` in the source | [MIT](src/ui/screens/mapillary.svg), its text is in the file | Mapillary's logo, from mapillary-js |

## Names and marks

Names, shops, signs, logos and vehicles appear as they stand in the real streets. That is no endorsement, and nobody named is connected with the game. To have something taken out, [say so](../../issues/new?template=take-it-out.yml).
