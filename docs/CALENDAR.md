# Streets through the year

What stands in the street on which day: road works, markets, processions, snow, a snowman. `/dev/setpieces.html` shows each of them from the driver's seat, with `npm run dev` running.

Everything is a row in `content/setpieces.json`. Add one with a unique id, kind, street name and a world x,z near its centre line. The sim snaps to the nearest segment of that name. Positive offset is right looking from node a to b. Dimensions are in metres. Start is inclusive, end exclusive, in local MM-DD HH:MM, with December to January wrap. Omit either bound for an open interval. The world gives every driver its own overlaid graph. A ride can call `world.streets?.set(id, true | false)` then release with `undefined` or `clear()`. The current placements and revision are on the same contract.

Use `barrier`, `blocks` or `fence` with a label and road rule. `closed` bars the segment, `one-lane` leaves the left lane of a one-way street, `narrow` specifies a width and offset to avoid, and `clear` with `empty` reserves a segment for the player. Use `wholeStreet` to reserve all segments of that name. Check both directions in `/dev/setpieces.html?at=marathon&hour=23&distance=9`. The page forces the named cue even outside its hours. Use negative distance for the reverse view.

A `marshal` with `seconds` grants one vehicle at a time access to the lane beside the cone. A `cortege` of empty cabs answers the player's Savoy turn, in sequence. Use `count`, `rows`, `spacing` and the turn duration in `seconds`. Try `?at=nigel&distance=6` or `?at=cortege&distance=-90&height=6&seconds=4`.

For a dug road, use a narrow `hole` and a `tarmac` cue with the same anchor after it closes. `carnations` and `duck` have independent dates. Inspect `/dev/setpieces.html?at=hole&date=04-25&distance=5` or `?at=patch&hour=23`.

For a lifting span give the cue a surveyed bearing in degrees, hinge separation as depth, gate distance, trigger radius, angle and timings in seconds. The clock arms it and the cab trips it once. A ride can arm `bridge` explicitly. Both render and wheel contact read `streets.lift`, including during the automatic return. Preview `/dev/setpieces.html?at=bridge&distance=0&side=-138&height=19&seconds=5` or approach from `distance=-94&side=-2`.

New Year uses overlapping rows. `flow` is the fraction of ordinary traffic and `offDuty` lists kinds to withdraw. `park` leaves cars and vans at the kerb with their hazard lights on, people who have given up on the snow. `snow` takes `settle` minutes to cover asphalt, and tracks come from the moving wheels. Use `crowd` or `leaving` with count, rows, spacing and turn in degrees. See `?at=snow&distance=17&height=4`, `?at=queue&hour=17.5`, `?at=home&hour=18.2` and `?at=alan&hour=23`. The ride can release `shaftesbury`, `nurse`, `alan` and `gate` by setting each false.

A `bay` reserves a stopping space of the given radius. Set `sutton` true to remove the posts across the paving and stand them beside the sign. Use `salute` to place people who hail a lit cab, and layer separate dated cues like `snowman` and `snow-arms` at one position. Try `?at=sutton&hour=23.6&distance=6`, `?at=ears&distance=5&hour=23.45`, `?at=snowman&distance=4&hour=22` or `?at=hail-soho&hour=23.6&distance=3&side=5`.

Use `taxis` to line one or both kerbs with hire lights on and `wall` for people along a kerb. Width is the distance between ranks. Anchor a `ship`, `clock` or `hut` with a fixed bearing and absolute y. A `blackout` darkens the dials and `clock-stop` holds the hands at its start time, including across midnight. Try `?at=river&hour=23.98&distance=32&side=-4&height=3`, `?at=hut&date=12-31&hour=23.98&distance=-11&side=3`, `?at=wellington&distance=70&side=-15` and `?at=blackout&hour=23&distance=-65`.

The `hat` cue arms a single sighting in fog. Set its radius and seconds in the calendar. Traffic gives way and the cab has no collision object for the figure. Inspect `?at=hat&hour=1.4&distance=5&side=1&height=1.4`.

Street life uses the same calendar. Add `hours` as a daily pair of minutes, `rush` for opposing streams of commuters. Turn a prop in degrees from the kerb. The view also accepts `kiosk`, `rainbow`, `boards`, `flowers`, `blossom`, `costume`, `smoke` and `lights` for Regent Street. In the same scene try `?at=phone&side=5&distance=1&hour=23`, `?at=angels&distance=30&hour=20` or `?at=strike&side=6`.

A `skip` with `road: narrow` stands in the lane at the kerb, and traffic goes round it one at a time. Keep it clear of bus routes and at least 20 m from a junction. Look at `?at=skip-wellington&distance=13`.

`standing` puts one vehicle there with its hazard lights on (`vehicle`: `bus`, `van`, `cab` and so on, `label` for the blind of a bus). `stoplight` is a set of temporary traffic lights, red except in the minutes of the day listed in `green`, between two dates if they are given; a cue with the id `<id>-red` keeps it red. Hoot at it and it shows amber for a moment.

For a new story stop add a door to `content/places.json` in British National Grid metres and a cue named `door-<id>` with its local position, bearing and lettering. Use an existing street cue if there is one already. `canopy`, `porch`, `station`, `hotel`, `posts` and `finish` are reusable. Look from the road at `?at=door-chadwell-lodge&distance=6` and `?at=door-admiralty-arch&distance=45&side=-4`. The door test drives to every new kerb. For a shop or entrance, use the kerb to find its wall in the tile, then set the bearing to face it from the road. See `?at=door-housmans&distance=9`, `?at=ward&distance=32` and `?at=mosaics&distance=11`. The `knocker` on a `black` door uses the same anchor and its own date. Compare `?at=door-maisies-door&date=04-25&distance=1.2&side=0&height=1.6` and `?at=hand&distance=1&side=0&height=1.5`.

The `seal` cue limits the brass horn to one press near the river. A rejected press emits `brassSealed` for the passenger. Set `brass` true to release the seal at the end of a story countdown. A successful press publishes `streets.blast` with the cab pose and simulation time. Add a reaction in `Brass.update`, and use a `taxis` cue to invite a single rolling reply. See `?at=brass&hour=12&distance=12&blast=.72` in snow or add `&date=11-05&hour=22` in rain.

To place a piece of existing street furniture on a date without writing code, use `kind: "prop"` and a `model` from `PropKind`, such as `"bench"`, `"phonebox"` or `"pillarbox"`. Choose its optional `variant`, `offset` and `turn`. A model can also accompany a scripted cue.
