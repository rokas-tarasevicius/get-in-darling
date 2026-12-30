# Real London

**The aim: the streets look as London does now. The same buildings one by one, the same shops, the same signs and logos.** This comes before every other matter of looks. When a building we invented and a photograph disagree, the photograph is right.

## How
There are 840,000 street photographs with measured positions on and around our streets (Mapillary, CC BY-SA 4.0), 27,000 of them 360° pictures taken in 2026, and smaller open archives beside it (Panoramax, Geograph, Wikimedia Commons). Nobody can look at all of Zone 1 by hand, so:

1. **Photographs → fronts** (`tools/streets/photos`). For every street front on our map: the best recent pictures that look straight at it, moved into exact register with the wall, flattened, cleaned of cars and people. One flat picture per front, in metres.
2. **Fronts → measurements** (`tools/streets/read`). Eyes read each flat picture: how many houses it really is, how high, every floor and window, brick, colours, doors, shopfront, sign, awning, roof. The result is a `Front` (`src/contracts/front.ts`), kept in `public/map/fronts/i_j.json`.
3. **Signs** (`tools/streets/signs`). What each shop is called today, and its real sign: chains from `content/brands.json` with their real logos and colours, everybody else as measured lettering, or cut out of the photograph where letters are not enough (`public/textures/signs`).
4. **Measurements → city** (`src/view/city/build`). The generator draws exactly that front: sharp at any distance, lit at night, wet in the rain, white in snow. What nobody could see it fills in as before.
5. **Pavement and road** (`tools/streets/ground`). Lamp posts, bollards, signs, trees, bins, kerbs, markings and paving where they really are, from the same pictures.
6. **The proof** (`tools/streets/twin`). The game's camera is put exactly where a real photograph was taken, and the two are laid side by side. A score for each of 200 fixed places, and a list of what is wrong, worst first. We are done when somebody who lives there cannot say what is missing.

Soho came first, then the streets the stories use, then everything else. How far it has got: the numbers in the readme and the [known faults](KNOWN-FAULTS.md). The tools are in `tools/streets`.

## Rules
- **Mapillary pictures** may be copied, changed and published with credit, under the same licence. So: everything cut out of a photograph is CC BY-SA 4.0 and stays in its own folder with a list of whose pictures it came from; the credits screen shows the Mapillary logo with a link, and names the photographers. Measurements are facts and carry credit too. Faces and number plates are blurred at the source and stay that way; nobody recognisable is ever cut out.
- **Google Street View, Google Earth, Apple Look Around and Bing are not sources.** Their terms forbid it. Do not open them for this, not even to look something up.
- **Real shops, signs and logos are shown as they stand in the street**. Nothing bad happens in a real shop: story places where it does have invented names. `content/brands.json` has a list called `hide`: one line takes any business off our streets if it asks.
- The key for Mapillary is read from the file named in `MAPILLARY_KEY_FILE`. It is never in code, logs, addresses that are printed, or commits.
