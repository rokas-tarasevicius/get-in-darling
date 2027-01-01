# The map

Turns OpenStreetMap and the Environment Agency's 1 m laser heights into the files the game ships in `public/map/`.

```sh
PY=<python with osmium shapely>=2.1 pyproj numpy scipy rasterio tifffile imagecodecs mapbox_earcut pillow requests>
$PY tools/map/fetch_lidar.py data/raw/lidar        # heights, once; run again to fill gaps
cd tools/map
$PY -m bake --from extract                          # everything, all of Zone 1
$PY -m bake --from lanes                            # one step and all that follow it
$PY -m bake --area westend                          # just Soho, for quick work (overwrites public/map)
$PY -m bake.preview --at 529606,180640 --size 260 --scale 5 --out /tmp/x.png
```

**Go easy on the machine.** All of Zone 1 needs about 5 GB, so steps run one at a time and use 3 worker processes (`BL_WORKERS`, never more than 4). Do not start a second bake beside it. After a local change, redo only the tiles around it:

```sh
$PY -m bake --around 531175,181130            # tiles within 60 m of Temple Bar, then sim.blt; add ,300 for a wider ring
```

`BL_OUT=/tmp/somewhere` bakes to one side without touching `public/map`.

Raw data is found in `data/raw`, or wherever `BL_RAW` says. Steps leave their results in `data/work`; neither is in git.

| Step | File | Makes |
|---|---|---|
| extract | `extract.py` | the part of the map we need, in world metres |
| network | `network.py` | which ways vehicles use, lanes, limits, who may go where |
| roads | `carriageway.py` | road surfaces from real kerbs, with rounded corners and islands |
| terrain | `heights.py` | one smooth street surface from the bare-ground heights |
| lanes | `lanes.py`, `decks.py` | lanes, links, signals, priority, crossings; bridge and underpass levels |
| buildings | `buildings.py`, `style.py` | outlines, heights, roofs, facade style, shops |
| where | `where.py` | borough and postcode district |
| street | `street.py` | markings, lamps, signals, trees, furniture, parked cars, name plates |
| structures | `structures.py` | water levels, river walls, railway viaducts, footbridges, garden walls |
| buses | `buses.py` | real bus routes along our edges |
| tiles | `tiles.py` | `tiles/i_j.blt` |
| sim | `simfile.py`, `places.py`, `walks.py` | `sim.blt`, and through `../cut.ts` the `sim/` the game loads, `manifest.json`; the streets for walking only, where the crowd strolls though no road of the graph goes there |
| far | `far.py` | `far.blt`, the skyline as plain blocks |

`heroes.json` lists landmarks that deserve a model. The bake puts each one's position, heading and the buildings it replaces in the manifest; put a path in `file` once the model exists.

`places.json` is written by hand: an easting and northing at the door, and the street a cab should stop on. The bake finds the kerb.

Streets that were closed but kept their tarmac and kerbs (Oxford Street, Gordon Street, Henrietta Street) get a carriageway from `carriageway.closed_streets`: OpenStreetMap calls them `pedestrian` with `surface=asphalt` and pavements beside them. `SQUARES` names those that were really rebuilt.

## File format
`blt.py` writes and `src/map/blt.ts` reads: gzip of `BLT1`, a u32 header length, a JSON header and packed whole numbers. The lists of names in `tiles.py` and `src/map/tiles.ts` are numberings: add at the end only.

## Rules worth knowing
- `sim.blt` and the tiles are cut from the same outlines, so a wheel meets a kerb where the eye sees it.
- `terrain` is the road level. Pavement, plaza, grass and gravel sit `KERB` above it, in the mesh and in `ground()`.
- A lane ends at its stop line. A link starts and ends exactly on its lanes.
- The last phase of every signal group holds all traffic so people can cross. For `signal` and `signal-ped` props, `variant` is `group * 8 + phase`.
- A ban that applies for part of the day counts as closed to cars and open to cabs. A street too tight for a cab is closed to both.

## Checking a bake

From the repository root, run `npx vitest run tests/map tests/sim/streets.test.ts`. This drives the cab both ways over the Thames bridges and along the streets below them, checks departures from every stop and compares every parked prop with its collision shape.

`node tools/run.mjs tools/map/onpave.ts` lists lanes and turns whose middle leaves the road surface (31 m of 2,092 km on 24 December 2026). If you copy the caches of `data/work` elsewhere, keep their times (`cp -p`): the trimmed `decks` count only while they are newer than `terrain`, and without them hundreds of metres of bridge turn to pavement.

Run `node tools/run.mjs tools/map/audit.ts` for the full geometry check. It samples the middle of each substantial road and paving triangle, checking deck surfaces separately from the streets underneath, compares building fronts with the pavement and reports any approaches and crossings missing a nearby signal head on the right phase. Use `VERBOSE=1` for the coordinates of street mismatches. Both commands accept `BL_MAP` for a separate output directory.

`node tools/run.mjs tools/map/lids.ts write`, after every bake: where a deck meets the street the bake draws the pavement of the one over the road of the other, and this takes it off the tiles. Without `write` it only lists them.

`node tools/run.mjs tools/map/sweep.ts` walks along every lane and every turn a cab may take, twice a metre, and lists what spoils a drive, the worst first: steps, wheels on a pavement, holes in what is drawn, water or a bank lying over the road, posts, walls and houses in the way, streets one cannot get into or out of. `node tools/run.mjs tools/map/drive.ts soho 12` then drives round a district for twelve minutes with traffic and people about (`AT=1290` for half past nine in the evening) and writes down every knock, jolt and standstill; the districts are at the top of the file. What one of them finds and no bake can know goes into `src/map/clear.ts`, which is laid over each tile as it is unpacked.

## Street corrections

Start from the complete ordinary Zone 1 output and its matching work directory. Keep `BL_GROUND` unset for that base. For every batch supply the full folder of street measurements, including the corrections of earlier batches. The command below runs from `tools/map`.

```sh
export BL_STREETS=/path/to/approved-streets
export BL_OUT="$(mktemp -d)"
cp -R ../../public/map/. "$BL_OUT/"
"$PY" -m bake.corrections
```

Reuse that output directory for the next batch. Edits are replayed against the unchanged base. Only tiles affected by old or new observations are cut again, including neighbouring squares at seams and the original owners of long divided lines. The sim and manifest are written once. Unchanged inputs need no bake. The separate cache under `data/work/measured_*` records unfinished tiles so an interrupted run can be repeated. When the base changes, refresh the output copy too. Street corrections leave the distant skyline and road graph alone.

`BL_GROUND` is for testing the point survey hook alone during the ordinary street step. Supply the `ground/corrections` folder directly in that case. The combined pass uses the same hook automatically when survey files are present.

Run `PYTHONPATH=tools/map "$PY" -m unittest discover -s tests/map -p 'test_*.py'` from the repository root for the small geometry tests. Check a separate bake with `BL_MAP="$BL_OUT" node tools/run.mjs tools/map/audit.ts` and the map tests above before publishing.

### Measured kerbs

The `kerbs` entries in [fixes.json](fixes.json) record reviewed road widths from Mapillary photographs of June 2026. Each profile lists distance in metres along the chord from the first junction to the second, then the left and right offsets in metres, positive to the right. The node pair identifies the street independently of the packed edge number. Greek Street has eight views. On Archer Street five views agree on the width but the absolute position may be off by about 45 cm.

Changing a kerb moves lanes, turns and stop positions. Rebuild from `roads` and then reapply the approved street batch. The carriageway blends back into the inferred kerbs over 10 m at either end of each measured span.

### What has been corrected so far

Sections of Old Compton Street, Greek Street, Archer Street, Sutton Row, Moor Street and Long Lane; the paving of Berwick Market, Lower Marsh and Leather Lane; trees on Frith, Greek, Earnshaw and Calthorpe Streets, Caledonian Road and Pentonville Road; two turn arrows at Russell Square. The measurements themselves lie beside the photographs and are not in the repository, so a bake from this repository alone gives the map without them. The finished map in `public/map` has them.

Trees along streets come from the boroughs' lists, and laser peaks against shop fronts that no list knows go. [street_trees.py](../streets/ground/street_trees.py) writes both into such a folder (`survey` and `cleared`) and says how that was checked. An `outlines.json` in the same folder takes away parts of buildings that do not stand above ground (`kind: "drop"`).
