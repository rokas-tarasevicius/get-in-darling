# Skins: the houses wear their own photographs

The game wants London exactly as it is. The survey gives every front its real shape: houses, floors, windows, boards. What still gives the drawing away is everything nobody can write down: the soot under a sill, one replaced brick, the curtain on the second floor, the exact logo, forty years of paint. The street photographs have all of it, up to 100 pixels a metre at the shopfronts. So the measured front wears the photograph.

The drawn front stays underneath and keeps doing what a photograph cannot: real depth, night, lit rooms, wet, reflections, and every street without good pictures.

![Part of a street, laid flat from panoramas](survey/strip.jpg)

*Photographs by cernbyln on Mapillary, laid flat, CC BY-SA 4.0.*

## Who does what
| | Where | Reads | Writes |
|---|---|---|---|
| **Baker** | `tools/streets/skins/` | hand-measured fronts, their registered panoramas | `public/textures/skins/index.json`, `i_j.json`, `i_j-n.ktx2`, `i_j-n-half.ktx2` |
| **Wearer** | `src/view/city/` | those files | nothing |

The agreement between them is `src/contracts/skins.ts`: patches in the front's own measured metres, colours of a dull dry day, one key that says for which measuring a skin was made.

## Baking
1. **Only fronts measured by hand or by a surveyor** (`streets/read/hand`): somebody has looked at them. Busiest first.
2. **A photograph is never cut.** It is laid flat on one plane and stays whole. Whole and 20 cm off beats sliced and right.
3. **All pictures of a front first go on top of each other, then the drawing goes on them once.** What stands before the wall is somewhere else in every picture; the wall is not. That finds lamp posts, vans and people without knowing what they look like.
4. **As strict as an eye in a passing cab:** window edges within 10 cm in the middle, 15 on big stone fronts. What must not pass: the wrong house, a picture shifted by a window, ghosts, half people, half cars, a post or a tree across the wall, sky in the wall, a hard sunny edge across the front.
5. **One picture carries the front.** A pane, a shop window, a board or a door that is hidden comes whole from another. Seams follow the drawing.
6. **Colour.** One gentle curve for the whole front brings its walls near the colours the surveyor wrote down. Views with the sun's edge on the front lose to dull ones.
7. **A hidden ground floor** ends at a clean level line, shop by shop, or stays drawn. Upper floors alone are already a great gain, and so is a board alone.
8. **Sizes.** Baked at 40 pixels a metre above and 80 on the ground floor, 24 and 48 in the quieter third of London. On the page a patch gets only as many of them as there is detail in it: most photographs were taken from too far away for 80, and what is only smooth costs as much as what is sharp. Pages of exactly 2048 by 2048 pixels with their sharpest level alone; the softer ones, from 1024 down to 64 pixels, are in the half beside them, so no pixel is sent twice. Neighbours together, ground floors and upper floors on pages of their own unless a whole tile fits on one, KTX2 in ETC1S (sRGB), 8 pixels around each patch against bleeding. At most ten patches lie on one stretch of wall. **About 51 kB a front** (110 before 25 December; seen from the middle of the road one cannot tell them apart: `node dev/worn.mjs`), so 15,000 fronts are about 800 MB.
9. **A front longer than 18 metres is baked in sections** of 8 to 20 metres (`tools/streets/skins/wide.py`), each from the pictures that stand before it, cut on a joint, a pilaster or bare wall. All of them lie on one drawing, meet at the cuts to a few centimetres and have one light. A good section is worn, a bad one stays drawn, and the light of its neighbours goes over into the drawing's within three metres.
10. **Somebody looks at every front** before it lands, on sheets of about ten. A bad skin is worse than none.

## Wearing
1. A triangle that faces the street takes its colour from the skin: walls, bands, sills, frames, doors, boards, awning edges, things that hang flat. Sides, tops and undersides keep the drawn material, tinted towards the skin next to them.
2. Close up the photograph is soft. The drawn material's fine grain (brick, joints, stone, roughness, relief) goes on top as a gentle factor around 1 and fades with distance.
3. **Glass.** By day the photographed window (curtains, blinds, what stands on the sill) with the game's own reflection over it at a slant. In the evening the drawn rooms light up as they do now, and the photograph goes dark. Shop windows the same: photographed display by day, lit from inside after dark.
4. **Letters.** Where the skin covers a board, its own lettering counts and the drawn letters are left out. Lit signs shine through their own photograph after dark: the skin's bright letters inside the surveyed box, not the whole board.
5. Sooty Portland stone is already dark in the photograph: no drawn dirt, shade or tint over a skin.
6. Rain, snow, closed shutters at night and Christmas work as on every other house.
7. **Memory.** Full size only for the nearest pages, and only where the screen has more pixels to the metre than the half (`keen` in `wear.ts`; half as far from a cab at 4 metres a second, because nobody reads a wall that goes by), `half` further out, nothing beyond. A wall that turns its back to us, or lies more than 15 m behind a moving cab, counts as further away than it is (1.6 times and 25 m), so the next street is not sent for before one is nearly there. The half always comes first, on every wall within 60 m before anything gets sharp. What has come stays in memory as it came (40 MB), so going back to a street asks nobody. Never wait for a skin: the drawn front stands there first, and the skin fades in.

## Rights
The panoramas are by Mapillary's contributors, CC BY-SA 4.0, so the skins are too, and every name goes on the credits page through `by`. Nothing from Google, Apple or Bing. Faces and plates are blurred at the source; no people and no cars may be left in a skin anyway.
