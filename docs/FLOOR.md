# The real road

The game wants London exactly as it is. A driver looks at the road all the time: a third to a half of every picture. The real one has trenches filled in three greys, square patches, manhole covers, worn BUS LANE letters, oil at the bus stop. The 360° panoramas of June 2026 stood 1.7 to 2.5 m above it every few metres and saw all of that. So the carriageway wears its own photograph, laid flat.

The drawn road stays underneath and keeps doing what a photograph cannot: grain close up, relief, wet, puddles, snow, night, and every street without good pictures.

## Who does what
| | Where | Reads | Writes |
|---|---|---|---|
| **Baker** | `tools/streets/floor/` | registered panoramas of measured streets, the map's kerbs | `public/textures/floor/index.json`, `i_j.json`, `i_j-trust.webp`, `i_j-n.ktx2`, `i_j-n-half.ktx2` |
| **Wearer** | ground of `src/view/city/`, `src/view/core/` | those files | nothing |

The agreement between them is `src/contracts/floor.ts`. Either may add to it; what stands there does not change.

- **Blocks** of 32 by 32 m on the world grid, north up: 1008 pixels and a gutter of 8 on each side, four on a page of 2048, its half 1024, KTX2 in ETC1S (sRGB, mipmaps down to 64). The same container and stack of pages as the skins (`src/contracts/skins.ts`), so that the loader can be shared.
- **Trust**, one small picture a tile, half a metre a pixel: the opacity of the photograph, soft edges already in it.
- **The carriageway only** (road, bus lane, cycle lane, crossing, setts). Pavements stay drawn: parked cars and people hide them, and a drawn kerb gives the photograph a clean edge. Trust and picture run on past the kerb, so nothing fades or bleeds there.
- **Never two sets of lines, never half a letter.** Where trust is 128 or more the drawn markings are left out and the photographed ones count; below it is the other way round. The baker shapes trust so that this line cuts no marking.
- **At most 100 MB** for all of London, the most driven streets first.

## Baking
1. **Only streets whose cameras fit the houses** (`$STREETS/hand/*/street.json`), in the order of what a player sees most.
2. Every panorama is laid flat through its true place in space. Neighbours are fitted to each other by the ground they both saw, and then all of them to the kerbs of the map, because a drive can be right in itself and metres off as a whole.
3. **One picture carries each stretch.** Seams run where two pictures agree. No averages: they make ghosts.
4. Whatever is somewhere else in the next picture is no road: traffic, people, shadows that moved.
5. **Dull and dry.** One gentle shade a drive is taken out, neighbours are brought to one light; a street in hard sun is left out.
6. **Better no photograph than a bad one.** It ends across the lane or at the kerb, in clean lines, not in cloudy blobs.
7. Numbers for every street (match error, seams, share of the lane covered) and a contact sheet that somebody has looked at.

## Wearing
1. The drawn road is there first; the photograph fades in when its page has come. Full pages near the cab, halves further out, nothing beyond.
2. The drawn asphalt's fine grain goes on top close up as a gentle factor around 1.
3. Wet, puddles, snow, night and headlights work on the photograph as they do on the drawing.
4. **Every drawn thing stays or goes as a whole** (`src/view/city/build/laid.ts`), and it goes only when the picture has come. Lines are asked every 0.7 m where trust begins or ends, a double line as a pair. Words, arrows, zebras, yellow boxes and the eight strokes of a bicycle are asked once. Trenches, patches, covers and gullies are made up, so the least bit of photograph removes them. Marks on the list `gone` are never drawn.
5. Colour only. The bare road must lie near 0.13 in linear light and white paint near 0.4, as it does now: the shader tells paint from road by that, keeps paint smoother and lighter in the rain, and breaks the soft edges of letters along the stones close up.
6. The drawn road beside a photograph takes its tone over some 3 m, from the picture itself: whatever lies there untrusted should go on in the colour of the road.
7. Nothing on `low`, 24 MB on `medium`, 44 MB on `high`. The start of the game never waits for a page, and must not: its download queue holds pages back until the wheels turn.
8. To look at pages before they land: serve them at `textures/floor/` and open a standard view (`docs/RENDERER.md`). Look from afar as well, with all of a district covered: near the cab the sharp pages hide what is wrong with the halves.

## Rights
The panoramas are by Mapillary's contributors, CC BY-SA 4.0, so these pages are too, and every name goes on the credits page through `by`. Nothing from Google, Apple or Bing.
