# People

[Twelve fares in the mirror](../../../docs/looks/people-scenes.jpg). `/dev/people.html` shows everybody, with `npm run dev` running.

## Cast a fare

Add a row to [cast.ts](../../../src/view/people/cast.ts) under the exact speaker ID from the story. For example, a writer could use this for a new passenger.

```ts
nell: person('Nell', 'f9', 68, 1.61, {
  face: 'broad', build: 1.09, hair: 'silver', makeup: 'wine',
  outfit: 'sheepskin', props: ['spectacles', 'scarf'],
}),
```

Use the display name, fitted body, age and height in metres. Pick a similar face and outfit from the sheet, then copy that row. The optional fields on `Look` include build, posture, hair colour and style, freckles, make-up, accessories and fabric. For a handwritten tabard set `outfit: 'hi-vis', label: 'HEAD HEN'`. The four named children have their own family fares or window scenes. Accompanied pedestrians flagged by the sim use a separate range of coats and child proportions. Random hails are always adults.

Run `npm test -- src/view/people/cast.test.ts` to check coverage. It reads character JSON and scans the Ink for passengers and dialogue, resolving speaker aliases in rides, hails and hut scenes. A missing human role or changed age fails the check. The voice-only roles, Alan (a set of traffic lights) and Lydia’s covered parrot are explicit exceptions. Set `CAST_CONTENT` to check the cast against another content directory.

Run `npm run dev` and open `/dev/people.html`. Use `?sheet=1`, `?strip=1`, `?group=nicola,shaz,pat` or `?street=1&parade=1&extras=1&dpr=1.5`. For hard braking on a turn try `?sheet=1&ids=reet,des,imogen,crystal&speak=1&stop=1&corner=1`. Pause the live view to inspect the eyes or grip.

To see fare changes in the same mirror, use the rehearsal script. Each argument gives a month, the cast, optional props, scarf, emotion and seconds to advance. Use `12:crystal-dad:snowman:::25` to see the second of five sizes. It takes 600-pixel pictures at noon and at 23:30 and closes Chrome. Set `TIMING=1` to request GPU timings if the browser supports them.

```sh
node tools/assets/people/mirrors.mjs /tmp/cast 1:dougie,eileen:lamp,mattress 5:clifford:covered-flower 5:clifford:corpse-flower 12:prewitt,laurie::rainbow 12:dougie,julian
```

## Who is in the street

Passers-by have no names, so `lookFor` makes them up: `wardrobes` in [wardrobe.ts](../../../src/view/people/wardrobe.ts) says which twelve bodies are about in the cold, the mild and the warm months, `wearFor` what they have on (coats, scarves and woolly hats in January; T-shirts, summer dresses, shorts, sunglasses and sun hats in June; more suits and sober coats on the way to work), and [gear.ts](../../../src/view/people/gear.ts) hangs rucksacks, hats, bags and telephones on them, one draw a kind. [dye.ts](../../../src/view/people/dye.ts) dyes coat, shirt, trousers and hair each for itself. For that every body of the street carries two small pictures that `python3 tools/assets/people/zones.py` puts into its file; run it after `build.py`.

On a dry day some of those on Westminster Bridge stop and photograph Big Ben (`photo`, `SIGHTS` in `src/sim/people/crowd.ts`), and on a school day a class in yellow vests may come by.

## In the mirror

Each close actor gets a private face mesh. Age changes the cheeks, nose, lids, chin and jaw, with creases, spots and thinning hair painted on the matching atlas. The eye line sets the framing. Listeners turn towards the speaker, the eyes lead the turn, and the free hand can brace while the cab brakes. The game supplies the rear camera on medium quality and above. The gallery uses the fallback night street.

The clock and cab kit drive wardrobe and luggage changes independently of the seats. Laurie wears yellow until June, then the selected scarf. Rumana goes to hospital in April and carries a baby from May. The heater speeds up the two intermediate stages between the three scripted snowman sizes. The door and horse take over the mirror. Paired passengers can reach to the same point over their knees after individual braking and speech gestures.

A city shares its street and cabin casting. When an anonymous pedestrian enters the open rear door, their seed follows them through the speaker ID change and back onto the street. Other vehicles can board people simultaneously. This handoff lives in the view and does not survive a save reload mid-fare.

## Connect the views

```ts
const people = new PeopleView(city);
const cabin = new CabinView(city);
await people.load(); // twelve shared street rigs
await cabin.setPassengers(['imogen']); // on a roster change, maximum five
cabView.setMirror(cabin.texture); // after CabView.load()

// Each frame, before the city render
people.update(sim, alpha, frame);
cabin.render(renderer, frame, {
  imogen: { emotion: 'tired', level: rms, elapsed: secondsIntoLine, gaze: 'driver' },
}, rearCameraTexture);
```

Import from `src/view/people` and `src/view/cabin`. Supply a normalised level or a `cues` array of `{ start, end, shape, weight? }` in line-relative seconds, using `aa`, `ee`, `oh` or `press`. A supplied zero level silences the track. Pass `action: 'eyeliner'` or `'rest'` for Crystal. Leave the rear texture out for a moving, defocused approximation of the street. Clear with `setPassengers([])` and dispose both views at teardown.

## The hut

`node tools/assets/people/hut.mjs /tmp/hut` draws the mess at Temple Place and everybody on its benches (`dev/hut-room.js`: our own model, our own figures, the prices from `src/game/hut.ts`), and `python3 tools/assets/people/hut-pack.py /tmp/hut` packs the pictures into `src/ui/screens`. Draw it again when a price on the board, a face in the hut or the room changes.

## Source and checks

[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars) · [upstream MIT licence](https://github.com/microsoft/Microsoft-Rocketbox/blob/0943055db6ec570bcef9f2c8b41c9e5467c808f9/LICENSE.md). In the same dark cab, the standard and facial versions of Male Adult 10 looked alike at rest. The facial export added 57 KB and supported real eyelid, mouth and brow motion. The pack keeps 16 targets. Street and seated motion are authored in code.

The 45 meshopt/WebP GLBs total 19,651,140 bytes. The largest is 623,484 bytes. From the repo root, `python3 tools/assets/people/build.py m3` rebuilds one. Omit the ID to rebuild all. Use Python 3.10+, Blender 5.3 (or set `BLENDER`), ImageMagick 7, curl, Node and npm. The script stages just the chosen facial FBX and colour maps per adult and removes them after conversion.

In a short Chrome rehearsal on a Radeon 860M, the isolated 960 × 300 HDR mirror took a median 1.04 ms for Laurie, 1.26 ms for the two Santas and 1.49 ms for five passengers. Each GPU timing sample covered 30 frames after warm-up and excluded rendering London and presenting the glass. The five-passenger 90th percentile was 5.35 ms. The same 40 passing extras took 102 draws before and after on the test pavement. The number visible varies as walkers enter and leave the frame.

Earlier in Chrome on an M3 Pro the isolated 1512 × 982 pavement at 1.5× rendered 237 of 240 people at 60 fps, 66 draws and 286,939 triangles. The five-person 768 × 240 mirror ran at 60 fps separately, 67 draws and 90,206 triangles. In the full game at medium quality the 410 × 128 hen-party mirror ran in a 59 fps daylight sample and a 54 fps rainy night sample. These are short runs. The speech strip uses timed cues.

The costumes use fitted outfits with fabric patterns and attached pieces. The sari is a drape over a skirt, and Mile Six wears a foam rhino headpiece. Curls, finger contact and sleeves are still rough at close range. The two tip-up seats are shifted for visibility. Entry and exit are pose transitions. The game supplies the walk to the door.
