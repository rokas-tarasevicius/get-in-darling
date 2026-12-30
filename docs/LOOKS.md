# Standard views

The same eight pictures are used to judge the look and to catch regressions. World coordinates; eye height above the road. `?shot=<id>` sets each one up with no HUD; the poses live in `src/view/core/looks.ts`.

| id | Place and direction | When | Weather | Reference |
|---|---|---|---|---|
| `soho-rain` | Old Compton Street by Frith Street, looking west along the road, eye 1.5 m | 23:40, November | rain | [picture](looks/soho-rain.jpg) |
| `piccadilly-night` | Coventry Street end of Piccadilly Circus, looking west across the junction, 1.6 m | 20:30, December | clear, wet roads | [picture](looks/piccadilly-night.jpg) |
| `regent-dusk` | Regent Street Quadrant, looking up the curve, 1.6 m | 17:10, October | drizzle | [picture](looks/regent-dusk.jpg) |
| `brewer-day` | Brewer Street by Great Windmill Street, looking west, 1.6 m | 11:00, March | overcast | [picture](looks/brewer-day.jpg) |
| `shaftesbury-sun` | Shaftesbury Avenue by Cambridge Circus, looking south-west, 1.6 m | 15:00, May | clear | [picture](looks/shaftesbury-sun.jpg) |
| `leicester-fog` | Charing Cross Road by Leicester Square station, looking north, 1.6 m | 06:30, February | fog | [picture](looks/leicester-fog.jpg) |
| `rooftops` | 90 m above Soho Square, looking south-east to the river | 21:15, June | cloudy dusk | [picture](looks/rooftops.jpg) |
| `doorway` | 4 m from a Georgian front in Soho (Meard Street), eye height | 13:00, September | overcast | [picture](looks/doorway.jpg) |

The references are 1600 x 900 at quality `high`. Take one yourself:

    npm run shot -- --shot soho-rain --out /tmp/x.png

Any part of a view can be changed in the address: `x z look eye pitch fov time month day weather wet puddles fog cloud rain snowCover q dpr drive`. `life=0` empties the street, `shot=lab&lab=furniture-a` lays out street furniture. Vehicles and people are stand-ins placed by `src/view/core/demo.ts`; the game has its own.

**When to take the references again:** after a deliberate change of look, and after a new map. A building's paint, doors and shop come from its seed in the map, so a fresh bake changes individual fronts while the place stays the same.
