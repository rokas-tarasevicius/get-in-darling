# Look

**Target:** you glance at it and think it is a photo of London at night in the rain, then a bus goes past. Real materials, real light, no plastic, no neon cyberpunk, no toy town.

- **Sunshine comes first.** A new visitor meets London dry and bright: the front page, the first drive, the first Cruise. Rain, fog and night come later and where a story wants them.
- **Night and wet are the signature of the evening.** Sodium and LED street light, brake lights smeared on black tarmac, lit windows with rooms behind them, steam, breath, the orange TAXI light.
- **Day is soft.** London light is low, grey-gold, diffuse. Brick is brown-yellow and sooty, stone is Portland cream with black streaks, stucco is off-white, never pure.
- Avoid: flat untextured boxes, repeated identical windows, saturated colours, everything equally clean, missing kerbs, floating props, visible tile seams, empty streets.

## What makes it read as London
Stock-brick Georgian terraces with stucco ground floors and black railings; white stucco porches; red-brick mansion blocks; Portland stone commercial streets; Victorian warehouses; post-war estates with deck access; glass towers beside all of it. Double yellow and red lines, zig-zags, zebra crossings with Belisha beacons, yellow box junctions, "LOOK RIGHT", bus lanes, granite kerbs, black bollards, plane trees, K6 phone boxes, pillar boxes, green cab shelters, scaffolding, bin bags, A-boards, pub hanging baskets, red double-deckers.

## Technical
- Real-world scale, metres, y up, -z forward for models. GLB with meshopt or Draco, KTX2 or WebP textures.
- PBR metal-rough. Texel density about 512 px/m near the cab, 128 px/m on facades, less above the third floor.
- Everything has levels of detail. Vehicles about 40k / 8k / 1k triangles; the player's cab up to 150k; people 12k / 3k / impostor; a hero landmark up to 150k near, 5k far.
- Every material has to work wet, dry, snowy, by day and by night. Emissive windows come from a mask, so the sim decides which are lit.

## Rights
Only CC0, CC-BY, CC-BY-SA (kept in its own folder), MIT, Apache, BSD, OFL, OGL or ODbL sources, or things we made. Log every outside asset in `public/credits.json` with name, author, source, licence. **Real shops, signs, logos and station roundels are shown on the real streets exactly as they stand there** ([Real London](REAL-LONDON.md)). Vehicles and everything we invented carry no real logo. No ripped game assets. Nothing from Google, Apple or Bing street pictures, aerial pictures or 3D cities, not even to look something up.
