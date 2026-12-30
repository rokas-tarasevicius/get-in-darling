# Surveying a street by eye

You take one street and write down every front as it stands there today. The game then draws exactly that. A machine has read most fronts already; you put right what it got wrong and add what makes each house itself. Old Compton Street was done this way, 65 fronts: `tools/streets/hand/streets/old_compton_street/`. Read `docs/REAL-LONDON.md` first, for the rules on sources.

![Photograph and game from the same eye](survey/pair.jpg)

## What you need
- A checkout with `npm ci` done, and Python with numpy, scipy, pillow and pyproj (or `uv`, which the script then uses by itself).
- `STREETS`: an empty folder of your own, for photographs and measurements. `MAPILLARY_KEY_FILE`: a file with your key for [Mapillary's API](https://www.mapillary.com/developer).

## A street from start to finish
1. **Open it.** `npm run survey -- open "Greek Street"` (with `--from=x,z --to=x,z` for a part of a long one, or for a place that is not a street on our map: a yard, a market, a square's side). In about a minute it finds the panoramas, fits them to the real walls on both sides and prints every front: its key, where it stands (`s`, metres along the street, from the west or north end), how long it is on our map, which shops the map knows, and whether the machine has read it.
2. **Look at the strips** `north-1.jpg`, `south-1.jpg` and so on in the folder it names. Each picture is one front between two red lines, the houses beside it to the left and right. Check three things before you measure anything:
   - Is the house between the red lines the house the label says? Compare the shop names. If everything is shifted the same way, open again with `--along=` (metres, minus moves the houses to the left on the north side).
   - Does the blue line run along the foot of the wall?
   - Is the scale right? Every old wall carries its own ruler: **a course of London brick is 75 mm, forty of them are 3 m.** `open` reads the bricks of every front it can (`bricks` in the list) and says where a whole stretch comes out too big or too small, and the `--back=` that puts it right. Up to 5 % either way is as good as it gets. Do not go by the heights the laser gave our map: they include roofs that stand back behind the parapet.

   ![Part of a strip](survey/strip.jpg)
3. **Start your file.** `npm run survey -- start "Greek Street"` writes `tools/streets/hand/streets/greek_street.py`: one block a front, filled in with what the machine read. The short hand is explained at the top of `tools/streets/hand/short.py`, the meaning of every field in `src/contracts/front.ts`.
4. **Make sheets and read them.** `npm run survey -- sheet "Greek Street" north` gives every front with a metre grid, 64 pixels a metre. A lorry in the way? `rows "Greek Street" <key>` shows the same front from its eight best pictures; then ask for the clear one: `sheet "Greek Street" <key>:-1:7:3` (from metre -1 to 7, picture 3). Small lettering: `--px 120`.

   ![A sheet with its grid](survey/sheet.jpg)
5. **Write.** Count `x` from the left end of the real house, not from the red line: subtract what the grid says there. Type heights exactly as the grid shows them.
6. **`npm run survey -- write streets/greek_street.py`** puts the fronts into the game and says in words what is wrong with them.
7. **Measured right?** `npm run -s survey -- fit "Greek Street" [key …]` lays your numbers on the registered photographs and says in seconds, for each front, how many centimetres the window edges are off, and which floor or column of windows is off which way. No browser, nothing is baked. `good` is up to 6 cm, `fair` up to 10. `LOOK AGAIN`: put right the rows and columns it names. `DOES NOT LOOK LIKE the photographs`: wrong house, wrong side, or the pictures lie wrong on the bench. A front that fits wears its own photograph in the game (`docs/SKINS.md`); one that does not stays a drawing.
8. **Compare.** `npm run survey -- twin "Greek Street"` puts the game's camera where photographs were taken, every 30 m both ways. One view: `twin "Greek Street" bar=120:58:10:66` (120 m along, looking to 58 degrees, 10 up, 66 wide). `--night` for the evening. Fix the worst difference, write, look again. Three rounds are normal.
9. **Send in** your survey file together with `public/map/fronts`. If a tile conflicts, take the one from `main` and run `write` again: it only replaces your own fronts.

## What to look at first
From across the street a house is recognised in this order. Do the first four for every front of the street before you do the rest for any.
1. How many houses it really is, how high each one is, and the wall: material and colour. One outline on the map is often two houses.
2. The windows: how many, where, how big, and what frames them. Dark surrounds on pale brick are that house.
3. The board over the shop: its colour, the name as it is written, how high the letters are and where they start.
4. The awning, and the colour of the shopfront.
5. What sticks out: hanging signs, flags, lamps, balconies, bays, cornices.
6. The roof line: parapet, mansard with dormers, gables, chimneys.
7. The small things: pipes, cables, alarm boxes, menus in frames, plants. Ten seconds each, and they are what makes it real.

Leave out what you cannot see. The generator fills the gap from the building's age and style; a wrong number stays wrong.

## Colours
A colour is how the thing looks on a dull, dry day. A picture lies about that: morning, evening and camera change it by half. So take a patch of the wall and a patch of plain white paint (a window frame, white stucco) **on the same side of the street**:

`npm run survey -- colour "Greek Street" <key> 0.5:1.2:5:9 --white <key>:3.9:4.7:6:9` (from x to x, from y to y)

It scales every picture by its white and takes the middle one. Then trust your eye: brick usually wants to go a tenth darker than the number.
- The road is no use as a reference. Tried on 14 walls, the pictures agreed less than before.
- White from the other side of the street stands in other light and is no use either.
- Never take a colour from a wall in the sun. Yellow brick turns to cream.

## Heights
A flat picture is right for what lies in the plane of the wall. What stands out from it hangs lower than it looks (awnings, canopies); what stands back is higher and bigger (dormers, ridges, chimneys). `write` works that out from `d`, the distance of the camera, which `start` fills in and every sheet shows. So write what you read, and give `out` for whatever stands out.

## Depth
From the cab you look along a street, not straight at its houses. So what stands out and what stands back counts for more than any ornament.

![Regent Street: photograph, and the game with real depth](survey/depth.jpg)

- **Columns.** `U('column', 4.47, 1.07, 9.42, 19.4, '#c4c1b7', .78, order='ionic', blocks=13)`. The `.78` is how far the shaft stands out from the wall; a column that stands out as far as it is thick is free of it. `order` is plain, tuscan, ionic or corinthian. `blocks` puts square stones round the shaft up to that height, `fluted=True` cuts grooves. Pilasters take the same.
- **Walls that stand back.** `recesses=[R(0, 15.3, 9.4, 19.4, 1.9)]` on the house: from x to x and y to y the wall is 1.9 m further back. Use it for a loggia behind columns, an arcade, a porch, a shop window deep in its arch. Whatever has its middle inside (windows, doors, shops) moves to the wall behind; columns, piers and bands stay in front. With `rise=2` the opening ends in an arch.
- **Deep joints.** `W('portland-stone', '#bcb7ae', rustic=.52, blocks=True)`: courses half a metre high with deep joints, and upright joints as well. Leave `blocks` out for stucco that only has the long ones. Do not draw joints as bands.
- **Arches.** `T('arch', 2.55, 4.45, 4.13, 2.05, .3, '#c4c1b7', ring=.85, wedges=13, keystone=True)`. `y` is where the arch springs, not its crown. A window with `head='round'` includes its arch: `y1` is the crown.
- **Across the street.** `T('garland', x, 6.9, .42, .55, colour='#cf2f1c')`: paper lanterns .42 m wide on a wire that hangs through by .55 m, to the first wall opposite. Bulbs if they are narrower than .15.
- **Folded glass.** `T('folded-glass', middle, foot, width, height, .75, folds=17, n=8)`: 17 points across in 8 rows, .75 m out.
- **A name you cannot read** is not an empty shop: `shop(..., '', ..., unread=True)`.

## Three to learn from
All in `old_compton_street/`.
- **Bar Termini** (`termini` in `east_south.py`): a plain house. Three floors, two windows each, brick arches, one board. Fifteen lines, and nothing is missing.
- **Comptons** (`comptons` in `west_south.py`): one outline, two houses. A pub with bays that run through two floors (same `x`, so they join), curved gables, a row of lamps over the board, flags; and beside it the first window of the next terrace.
- **Cheatmeals** (`cheat` in `east_south.py`): a front of several materials. Glazed brick on one floor (`wall` on the storey), stone above, a great round window, cornices that run only part of the way (`x0`, `x1`).

## Mistakes to make only once
- Trusting the outline. Real party walls stand up to a metre from the ones on the map. Measure the house; the game stretches it on to the outline.
- Putting a sign at the height one sees it, behind an awning that hung too low. If a name disappears in the game, look at the awning's `out` first.
- Reading brick off a picture in the evening sun. Six houses had to be done again.
- Laying one wall a metre too far away: six houses came out 15 % too tall. They looked a little big next to the photograph, and nobody asked why. Counting forty bricks would have taken a minute.
- Drawing one large sign where there are three small ones. Three `things` with their own letters are better than one stretched word.
- Writing window panes from memory. Count them: across, and up over both sashes together.
- Spending ten minutes on a window that no driver can see. Above the second floor only size, frame and glazing matter.

## When the generator cannot draw it
Use the nearest thing it can, and say what is missing, with a picture.

## When the next panorama is a long way away

On a broad road try `npm run survey -- open "Kensington High Street" --since 2024-01 --sparse`. This looks for pairs up to 1.55 times their distance to the wall apart, includes the far pavement out to 25 m and looks for brick courses out to 16 m. A peak at the limit of the depth search does not count. Ordinary `open` keeps its closer pairs. Both now save the measured `course` in millimetres in `street.json`. Check the brick itself in the photograph. Stone bands and a badly foreshortened texture can give a false reading.

## What is still rough
- If `twin` finds no graphics chip on a machine, everything else still works.
- The fit wants a street of at least 60 m with houses on both sides. In squares, at the river and on very wide roads it may say that no camera run could be tied to the walls: then go by the strips, and set `--along=` and `--back=` by hand.
- Houses can still stand up to a metre beside the red lines. Go by the shop names.
- `colour` is only as good as the white you give it. It refuses a patch that is not plain white, but it cannot tell white paint from pale stone.
- Boards on the pavement, bins, lamps and trees come from the map, not from you. Leave them.

At junctions `view` and `twin` count distance across the street as well as along it when picking a camera. `twin` prints the graphics chip and reuses the loaded city for consecutive views with the same date, light, lens and eye height.

## When a street does not fit
If a camera run ends short of a junction, reopen the street. Views more than 12 m beyond the fitted coverage are kept, marked `unfitted: true` in `street.json`. Check these against the crossing street before measuring.

If a junction is missing, open the street again. A panorama run entirely within one 10 m section counts if the section has no views yet.

For a street forming a single closed loop, `open` follows the entire circuit from the first mapped edge. Percy Circus measures 161 m with 24 fronts.

If only a few wall readings agree and every `moved` figure points the same way, near 8 m, the run was recorded on the wrong side of the road and the fit cannot reach it. Open again with `--across=-9` (metres, minus moves the cameras to the left of the street) and compare the shop names. On Ludgate Hill 4 of 13 readings agreed before and 20 of 27 after.

## Rights
The panoramas are by Mapillary's contributors under CC BY-SA 4.0. Measurements are facts; the pictures stay in your streets folder. The photographs on this page are by cernbyln, June 2026, and the pictures cut from them are CC BY-SA 4.0 too. Nothing may come from Google, Apple or Bing, not even a look.
