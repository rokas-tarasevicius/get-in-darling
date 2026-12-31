# Landmarks

The buildings people navigate by. AI agents built them one by one to real dimensions, each with a script for Blender. Everything else is generated.

## Files, one set per landmark
- `tools/assets/landmarks/<id>.py`: the Blender script that builds it. Rebuildable, no manual steps.
- `public/models/landmarks/<id>.glb`: three nodes, `lod0` (up to 150k triangles, usually far fewer), `lod1` (up to 20k), `lod2` (up to 3k). Geometry only, no textures, meshopt compressed, under 3 MB.
- `public/models/landmarks/<id>.json`: `{ id, name, e, n, y, radius, replaces, lights, moving, note }`. `e`, `n` are OSGB metres of the model's origin, `y` its ground height, `replaces` a list of outlines (`[[e, n], ...]`) whose generated buildings must disappear, `lights` floodlights (`{ x, y, z, dir, kelvin, power, colour }`, local metres), `moving` nodes that move (`{ node, kind }`, for example clock hands or a wheel).

`npm run release` cuts every `.glb` in two (`tools/assets/landmarks/halves.mjs`): `<id>-far.glb` with `lod1` and `lod2` comes with the street, `<id>-near.glb` with `lod0`, five sixths of the bytes, when the cab is within 150 m of its edge. The Elizabeth Tower and the Palace of Westminster (`grand` in `src/view/city/sites`, `ALONE` in `landmarks.ts`) are looked at from right across the river: on `medium`, `high` and `ultra` they show `lod0` from 300, 340 and 420 m (`grand` in `core/quality.ts`; it costs no time that could be measured), and the first picture there waits for the tower's. On every level they show at least `lod1` up to 340 m. The tower belongs to no tile, so it stands wherever the cab is within a kilometre; the story only stops its hands and puts out its dials (`setpieces/river.ts`). It needs nothing from whoever builds a landmark, as long as the file has the three nodes, no pictures and the usual packing; the release stops if one has not.

Steps and plinths that stand on the pavement are not on the map: after a landmark is new or has changed at its foot, run `node tools/assets/landmarks/feet.mjs`. It writes `src/map/plinths.json`, the half-metre squares nobody walks on.

## Frame
Metres. The origin sits at ground level on the anchor point. Axes match the world: +x east, +y up, -z north. No rotation or scale is applied when placing it.

## Shape
Real size and proportion, from the 1 m laser data (`data/raw/lidar`), the map outlines (`data/raw/greater-london.osm.pbf`) and what is publicly known. Model what a driver sees from the street and what makes the silhouette; do not model what nobody can see. Repeat bays properly instead of painting them on. Bevel edges that catch light. The bottom must meet uneven ground: run walls 1.5 m below it.

## Materials
Use only these names. The renderer supplies the texture, dirt, wetness, snow and night behaviour, so a landmark matches the street around it. UVs are in metres (1 unit = 1 m), courses horizontal.

`stone-portland`, `stone-bath`, `stone-dark`, `stone-granite`, `brick-stock`, `brick-red`, `brick-glazed`, `terracotta`, `stucco`, `concrete`, `concrete-board`, `marble`, `slate`, `tile-red`, `lead`, `copper-green`, `gilt`, `iron-black`, `iron-painted` (tint in vertex colour), `steel`, `aluminium`, `glass-window`, `glass-curtain`, `glass-shop`, `timber`, `paint` (tint in vertex colour), `clock-face`, `screen`, `asphalt`, `paving`, `grass`, `gold-mosaic`

Vertex colour: RGB tint for the painted materials, a stain (`k.stain`, multiplied: oxblood out of white glazed tile, grey out of yellow brick) or white elsewhere; alpha is soot and shade in recesses, 1 clean to 0 black. A tinted `screen` shines in that colour, a white one stays dark. For `glass-window` put a random value per window in red, so each can be lit or dark on its own.

Two things are drawn by the game over a plain colour, found by that colour: the water of the basins in Trafalgar Square and round the Victoria Memorial, and the red forecourt of the palace (`FLAT` in `src/view/city/landmarks.ts`). Tower Bridge has a renderer of its own, because it opens; its granite blocks are in `setpieces/bridge.ts`.

## Good enough
Shown grey, in silhouette, at 200 m, a Londoner names it at once. From the road at 15 m, nothing is flat, floating, stretched or guessed.
