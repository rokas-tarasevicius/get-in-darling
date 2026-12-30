# Landmark kit

The rules are in `docs/LANDMARKS.md`. This is how to keep them. Start from the skeleton at the top of `lib.py`; `elizabeth-tower.py` is the worked example, `kit-gallery.py` shows every helper. A trial Marble Arch took 50 lines and two rounds to pass the checks: spend the rest of your time looking.

```sh
cd tools/assets/landmarks
node make.mjs find "Marble Arch"            # map ids, centre, size
node make.mjs sheet 527854 180969 40        # site sheet: outlines and four laser elevations in local metres
node make.mjs photos "Marble Arch London"   # eight photographs from Wikimedia Commons, to look at and measure, never to ship
node make.mjs marble-arch --draft           # build, check, contact sheet (about a minute); --draft leaves out the soot
node preview.mjs marble-arch --photo /tmp/real.jpg --shot "12,-30,1.6 0,0,8 40" --shot "12,-30,1.6 0,0,8 40 night lod1"
npm run dev                                 # then /dev/landmarks.html?id=marble-arch: orbit, night, levels, clock
```
A shot is eye, target, lens in degrees, then any of `night alone lod1 lod2 soot metres clay wire silhouette`. Ask for several at once: it costs no more time.

## Steps
1. **Look it up.** `find`, `sheet`, `photos`. Pick one year and keep to it: dials, colours and scaffolding change. On a photograph square to a wall, heights are in proportion: fix the scale with one published size, read off the rest, write the numbers at the top of your script.
2. **Shape first, far level first.** `build(k)` runs for `k.lod` 0, 1, 2. Get the outline right at lod 2, then add.
3. **Draw one bay or one side, stamp the rest** (`k.piece`, `k.stamp`). Label parts (`k.label`) to see where triangles go.
4. **Put a photograph next to it, taken from the same spot, and list what differs.** Fix, repeat, at least four rounds: whole, 15 m from the wall, below the cornice, at night, each level. Finish with a build without `--draft` and a clean `check`.

## Frame
Metres, z up, x east, y north; `with k.at(yaw=site.yaw('w123'))` turns the frame to the building. On a wall (`k.on(a, b)`, `k.edges(ring)`) it is Blender's front view: x right, z up, **y into the wall, so -y sticks out**. Plan outlines run anticlockwise. Facade rings are (x, z). Moulding profiles are (out, up) from the bottom up. Normals, metre UVs, soot and window numbers are made for you.

## Helpers (`k.` unless noted; signatures in `lib.py`)
| For | Use |
|---|---|
| Site | `Site(id, name, e, n, replaces=[ids])`, `site.outline yaw height ground lowest section` |
| Frames, detail | `at on edges bays piece stamp along label tint pick shows round air` |
| Darkness | `soot(f)` darker than the kit makes it, `shade(v)` exactly this dark |
| Walls | `facades` (outline, bays, rows of windows), `wall` with `Window(...)`, `window`, `curtain` (glass), `prism`, `box`, `extrude`, `plate`, `floor` |
| Lines | `sweep` (round a plan), `trim` (on a wall: arches, surrounds, tracery), `moulding`, `entablature`, `balustrade`, `railing`, `steps` |
| Turned, curved | `column`, `lathe`, `dome`, `ball`, `tube`, `loft`, `skin`, `grid` |
| Roofs | `roof` (hip, gable, mansard, flat top over any outline), `dormer`, `chimney`, `pediment`, `spire` |
| Gothic, clocks | `arch(..., cusps=1)`, `head_curve`, `pinnacle`, `crockets`; `numeral`, `hands` |
| Anything else | `mesh`, `object` (a Blender object with modifiers), `text` |
| Moving, light | `with k.node('wheel', 'wheel')`, `k.flood(x, y, z, aim, k, lumens)`, `Window(lit=0)` first to be lit, `lit=1` never |

## Lessons
- **Place by the map, size by the laser.** The laser is often 1 to 2 m off the map, misses finials, and may show scaffolding or cranes. Where it has gaps, `make.mjs lidar` fetches the missing squares.
- **A stepped plan is the cheapest detail there is.** Extrude piers, ribs and recesses as one outline from foot to cornice: two triangles per edge, real shadows.
- **What reads as carving is a dark hollow with a light edge.** Soot is per vertex, so one big wall face cannot hold a small shadow: put a dark plate (`with k.soot(.5)`) behind each cusp, stop or niche. Three triangles do more than thirty of relief.
- **Cost is count times triangles.** Text is over 100 a letter: draw strokes. Two bands are enough for a moulding thinner than 7 cm. No bevels above 20 m.
- **Thin layers shimmer.** Keep `k.air` between a face and what lies on it: 1, 4 and 12 cm at the three levels. The `flicker` check measures it.
- **Mouldings are skins, and small ones vanish at lod 2.** Give them a core as high as their top, run walls a little into roofs and cornices, start walls at `site.lowest(outline) - 1.5`.
- **A step in the plan must be wider than the cornice is deep**, or its corners cross. The build prints where.
- **Faces have one side.** Overhangs need undersides, thin things need `skip=''`, openings need something dark behind them or you see sky through the building.
- **Far levels keep the tone, and small buildings keep smaller details** (`k.shows` goes by the site's size). They inherit the average soot of the detail they stand for. At lod 2 draw recesses as stripes in `k.shade(.56)`; the `tone` check compares brightness.
- **Light it as it is lit.** Look at night photographs: often gold from the ground, one white ledge, and a dark roof. A flood is a 60 degree beam, `power` in lumens. Use the site sheet to stand it where there is room; the `lights` check finds those inside a neighbour.
- **Moving parts** turn about their own +z (out of the wall), clockwise as you look at it, from the pose in the file: `quaternion = rest * turn(z, -angle)`. Each level has its own copy, all listed in `moving`.
- `clock-face` is opal glass lit from behind; draw rings and numerals as geometry in `iron-painted`. Westminster's limestone is `stone-bath`. Gilt goes dark in soot: show it with `k.shade(.9)`.
- If a check is wrong for a good reason, say so in the note: `[exempt laser: rebuilt since the survey]`.
- Models use `KHR_meshopt_compression`: three.js needs `setMeshoptDecoder`.
