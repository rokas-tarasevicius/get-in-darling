# The game, for whoever draws it

Everything that happens is in `GameController` (`src/game`). It has no DOM, no storage and no wall clock of its own: the page gives it a world, the words and somewhere to keep saves, then calls it once a frame. The bots play whole shifts through the same class.

```ts
import { GameController, page, soundWords } from '@/game';
import { loadLibrary } from '@/story';

const world = createSimWorld({ map, traffic: createTraffic, people: createPeople });
const library = await loadLibrary();                       // its own download, rides already compiled
const game = new GameController({
  world, library, seed: Date.now() % 1e9, url: location.origin,
  storage: { get: (k) => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v), remove: (k) => localStorage.removeItem(k) },
  today: () => new Date().toLocaleDateString('sv'),        // YYYY-MM-DD where the player is
  duration: (line) => voices.seconds(line.id),             // when there is a recording
});

// every frame
game.update(dt, input);                                    // runs the 60 Hz ticks that are due
draw(game.cab);                                            // smooth at any frame rate; `world.cab` moves in sixtieths and judders
```

(A page that runs its own `createStepper` calls `game.tick(input)` from it instead, as `src/app/session.ts` does.)

`game.view` is a small store: `.state` is one plain object (`src/game/view.ts`), `.subscribe(fn)` tells you when it changes. Never write to it.

## The interface

`src/game/page.ts` gives everything in the shapes of `src/ui/state.ts`, so wiring is copying fields:

```ts
const ui = mountUi(host, { actions: { ...page.pageActions(game), photo, snap, noise } });
game.view.subscribe(() => {
  const s = page.pageState(game, library);
  batch(() => { ui.state.screen.value = s.screen; ui.state.shift.value = s.shift; ui.state.job.value = s.job; /* and so on */ });
});
game.on('notice', (n) => ui.slip(n));
game.on('jump', (j) => { ui.state.timeCard.value = j; });
```

`src/ui/connect.ts` does exactly this. Copy once by hand after mounting: nothing is sent until something changes. `pageState().more` holds what `UiState` had no field for: what to do now, the clock of a run, whether there is an empty road to skip or somebody to throw out, a damaged save, and whether the year is over.

`tests/game/page.test.ts` stops compiling if the two drift apart. `Live.answerIn` is `game.view.state.story?.timer`. `Live.markers` come from `view.hails` and `view.nav.pin`, in world metres. Compare before you assign: most fields are new objects each time.

## What to draw from it

| | |
|---|---|
| The mirror | `view.fare.people` for who, `view.moods` for how they look, also in silences, `view.story.line` for who is talking. `game.on('looks')` when something about someone changes |
| The line on the road | `view.nav.route` (x,y,z), from `view.nav.along` metres on. Null when driving from memory |
| Where to stop | `view.nav.pin`, or `view.nav.area`, a circle, when they only know it by its door |
| People to pick up | `view.hails`: `story` or `street`. They are ordinary sim people (`world.peds`) with their character id |
| Streets you know | `game.driven.has(edge)`, for the map on the wall. `game.on('street')` when a new one is learned |
| Doors | `world.cab.doorsOpen`. The game holds the cab still while they are open, and at a stop on the way until everybody has got in or out. `view.prompt` says so |
| Street fares | The first fare of a new game gets a paper receipt even if it came off the street. For the others, use `game.on('receipt')` with `kind: 'street'` and `printed: false` for a slip, including what they left behind |

## Voices and sounds

- `view.story.line` changes when a line starts: play `<line.id>`, or `<line.cleanId>` with swearing off. **When `story.cut` is true, or `story` becomes null, stop at once.** They were interrupted, or there is nobody aboard any more.
- `line.duration` is how long the game will keep it up, in seconds, recorded or not. Subtitles in two halves should be timed from it.
- Call `game.lineDone(line.id)` when the recording ends, or when the player skips. Without recordings the game times the lines itself.
- `line.via` is `phone`, `radio` or `outside` (from the pavement, through the window). `line.also` is a second colour under `line.emotion`. If there is `line.spoken`, that is what is said and `line.text` is only the subtitle.
- `game.on('sound', ({ name, on }))`: once when `on` is missing, otherwise start and stop. `soundWords(name)` is its subtitle.
- `npm run story -- lines --json` lists every line to record with its speaker, voice direction and feeling. Ids come from the words: a changed line gets a new id and no other does, so delete recordings whose id is gone.

## Playing

- `newGame()`, `resume()`, `startShift('day' | 'night')`, `startCruise({ month, minutes, weather, at })`, `startRun()`, `quit()`, `pause(on)`. `rehearse()` puts the street behind the front page where the first fare is waiting. `startRide('pocket-dial')` goes straight to one ride, for tests and films.
- After December the calendar has January open again: `startShift` on it goes round again with the same life and the half you did not drive. `pageActions().start({ kind: 'new' })` starts over, and the automatic save with it.
- `later()` skips an empty road and never arrives after the booking: if its time has gone by, `shift.next.time` moves a few minutes. `throwOut()` does nothing on a ride in two halves (`# next`, and its second half): nobody can be put out of it and nobody gives up on it. Otherwise it puts them out at once, with the words of `gives_up` if there are any; the interface asks for a held key or a second press first (`src/ui/hud/out.ts`). `setNavigation('satnav' | 'knowledge')`, `tearReceipt()` (the cab waits while a printed receipt is up).
- At the hut: `talk(id)`, `order(id)`, `payRent()`, `buy(id)`, `handIn(id)`, `go('hut' | 'arch' | 'year')`.
- Saves look after themselves, and `view.saves` lists them. `save(slot)`, `load(slot)`, `erase(slot)`, `saves()`, `exportSave()` and `importSave(text)`. Call `game.save()` when the tab is hidden. `view.saveNotice` says if a save was damaged or there is no room.
- `did('map')` and `did('view')` tick off lessons the game cannot see.
- `Pilot` drives by itself: `pilot.go(place.stop, place.stop)`, then `input = pilot.drive(TICK)`. Good for the `autopilot` test hook.

## Trying it without a screen

```sh
npm run bot -- --shift jan-night --seed 7        # one shift with real physics, traffic and people, printed as a script
npm run bot -- --shift jan-night --seed 7 --empty  # the same in empty streets, five times faster
npm run bot -- --shift oct-day --style reckless --saves
npm run -s bot -- --shift apr-night --written --timing  # JSON with seconds, gaps and receipts
npm run bot -- --all --seeds 2                   # the whole year, five kinds of driver, saving and loading as it goes
npm run bot -- --all --busy --only jan-night     # the same in full London traffic (slow); --real for physics without it
```

`--all` fails on anything stuck, unpaid, unsaid or contradictory. A slot with no ride in it is filled with a stand-in that uses every feature.

## Money

The meter is the real one: Transport for London's 2026 tariffs, on the metres really driven and the seconds really spent. Two kilometres come to about £11, plus the tip. Rent is £20 a shift, a course is £20, a fine £50 and three points, two letters a shift at most, the first letter ever is only a warning, and nobody goes further under than £100. A careful driver can afford four or five of Shelley's eight upgrades in a year. All of it is in `src/game/life.ts` and `tariff.ts`; `npm run bot -- --year` shows what a change does to five kinds of driver.

## What the sat-nav said

`src/game/satnav.ts` works out the time to beat: the road a car may use, at the limit, with the traffic of the hour, the weather and 14 seconds to stop. A story fare asks for it once, while they are getting in. `receipt.satnav` has its seconds, ours and one sentence; a ride can bring a better one with `# satnav:`. Being there sooner is worth a pound (`quicker than the sat-nav`) and is counted in `shift.satnavBeaten`. Tonight's Run is against the same time. `view.fare.race` has both in dashboard minutes for anybody who wants to draw them on the way; the game does not.

A save of version 1 still opens: `MIGRATE[1]` in `src/game/save.ts` gives the old numbers their new names.

## Places

`game.places.get(id)` knows the map's own list, the doors in `content/places.json`, and any street by its name. If the words want somewhere this map does not have at all, the ride still happens from a kerb that stands in for it, and `game.places.missing` lists it.

## A month at a time

The two booking sheets live in `src/game/calendar.ts`. A shift starts at the hour on its card. Picking up a booking or skipping an empty road can put the clock forward. The dashboard, meter tariff and questions about the time of day use London time. A promise of ten minutes still gives you ten minutes on the nights the clocks change. `folded` marks the second trip through one o’clock in October. Crossing a change in the forecast on a skip counts too.

At the hatch, `hut.sign` is the writing in Terry’s window and `hut.contents` lists things to draw, including what’s on Dave’s chair. See `dressing` in `src/game/hut.ts`. November’s books settle the sale. The last cash price is £400. Leave enough for the outstanding rent and it comes out of the tin. Otherwise the cab is yours at £20 a shift until it’s paid off. Ink gets `cab_bought` (“cash” or “terms”), the ledger shows each payment, and `hut.cabBalance` is what remains in pence.

September brings both shifts to Sunday at six, October to Sunday at five and November to eleven on Bonfire Night. December opens with breakfast at eight. Leave halfway through it and the save keeps the scene and the half you chose. After the last night the December changeover leads into one last scene.

Only the first talk of a night begins by itself, and after it those the year cannot do without. The others wait on the board for `talk(id)`. `leaveScene()` gets up from the table: the rest is told with silence for every answer, so its flags are set. `startShift` does the same for everybody we never sat down with. `credits` opens the credits sheet. When it shuts call `afterCredits()`. Opening the sheet yourself on the title page has no effect on the year.

“Go round again” opens the opposite half of January, with your cab, the tin and the streets you learnt. The new year has its own conversations and choices. Other answers take you to Chadwell Lodge on Saffron Hill in Cruise on Sunday 2 January at 8.05 pm. If you close the game during the credits they come back. After them, until Laurie gets out, coming back starts at his kerb.

Tear off the receipt and the next booking is about 200 metres up the road. The button says where and for when. The time card covers the empty drive. The first time, look for a hand on the way. Stop if you like. The usual shift is three bookings and one street fare. The next street fare is up to you, but nobody else gets in from eight minutes before a booking with `arrive-by`: its clock runs from boarding, and the words would no longer fit. The controller also accepts `tearReceipt(true)` to drive from here. Cruise has no cuts. Hails are 600 to 1,000 metres by road, one-way streets included. Somebody from the crowd who has nowhere to go within that asks for up to 2,200 rather than being turned away, and the very first fare of all is always the same one (`FIRST_FARE`). Whoever drives past the door may stop up to 62 metres beyond it. Story bookings keep their own doors and stops.


For a timing run, `quiet` lists the full length of each silence over forty seconds. The shift includes looking for a fare and going home. Each ride covers the script from sitting down to the end of the goodbye. `overrun` is how much road dialogue was still playing after pulling up, in seconds. `skipped` lists just the approach lines the cab got there too early to hear. Match the ids with `npm run -s story -- lines`. A booking in two files has two timings and one receipt.
