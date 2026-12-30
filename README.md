# Get In, Darling

![A black London cab from the front on a rainy night, its orange TAXI light on. Beside it: Get In, Darling. Drive a London black cab for a year.](public/share.jpg)

Drive a London black cab for a year. **[Play it in your browser](https://get-in-darling.vercel.app/)**: free, nothing to install, no account.

You drive through the real Zone 1, by day or by night, in rain, fog, heat and snow. People get in, say where they want to go, and talk. There are 74 written rides over twelve months, 114 shorter ones with whoever puts an arm out, and a tea hut where the other drivers sit. Between the lines you do the job: find the street, mind the bus lane, stop at the kerb, take the money.

It is a game for adults. People swear, drink and tell you too much. The swearing can be switched off under Settings.

## How to play

**A shift** takes about twenty minutes. Pick a month, and day or night. Your orange light is on; somebody has booked you, or somebody on the pavement raises an arm. Stop beside them. Drive them where they are going, with the line on the map or from memory. Answer when they talk, or say nothing. They notice how you drive. Three bookings and a street fare later there is tea, the rent to pay, and next month.

The receipt says what the sat-nav said the trip would take. You will often know better.

| | Keys | Pad (Xbox names) |
|---|---|---|
| Drive | W A S D or the arrows | triggers and left stick |
| Handbrake | Space | A |
| Savoy turn: a U-turn in the width of the street | Shift | B |
| Taxi light on and off | L | X |
| Horn | H | press the right stick |
| Change camera, look back | C, B | Y, right stick |
| Map, pause | M or Tab, Esc | View, Menu |
| Answer a passenger | 1 to 4, or say nothing | D-pad |

On a phone, hold it sideways and use your thumbs, or one of them.

Under Settings: every key and button, the size of the subtitles, more time to answer, help with steering, braking and keeping in lane, no shake and no flashes, colours for colour-blind eyes, clean language, and the quality of the picture.

**Everything is saved in your browser**, by itself, and nowhere else. Another browser knows nothing of it, and clearing the browser's data clears your year. To keep a copy or carry it to another computer, take the log book with you: Saved cabs, on the front page.

**What it needs.** Chrome, Edge, Firefox or Safari from 2023 or later, with WebGL 2, on a computer or phone that is not too old. The game measures the graphics chip and picks a quality that suits it; you can set it by hand. A graphics chip that is built into a recent processor is enough. It loads about 35 MB before the front page stands, and about 140 MB in the first ten minutes on a good computer. On a phone it is about 30 MB and 60 MB: mind that on a mobile contract. Without a connection it does not start.

| ![The cab from behind at a wet junction by the Strand at night, with buses and other cabs. In the mirror a passenger with purple hair says: My sister says he can't work out how to delete me](docs/looks/play-talk.jpg) | ![Westminster Bridge from the driver's seat on a clear morning, with the Houses of Parliament and the clock tower ahead](docs/looks/play-seat.jpg) |
|---|---|
| A Saturday night by the Strand. Her father has rung from his back pocket again. They have not spoken in nine years. | A May morning on Westminster Bridge, from the driver's seat. |

## A building or a shop is wrong

[Tell us](../../issues/new?template=wrong-building.yml): the street, the house number or the name of the shop, and what is really there. A photograph you took yourself helps most. Please send nothing from Google, Apple or Bing, not even a link: their terms do not let us use it, so we do not look at it.

If the street itself is wrong, or the game bans a turn that is allowed, put it right in [OpenStreetMap](https://www.openstreetmap.org/). The next map we make has it, and so has everybody else.

[What we know is wrong](docs/KNOWN-FAULTS.md) is a list of its own. For anything else that breaks there is [another form](../../issues/new?template=something-broke.yml).

## Something in here is yours and you want it out

Your business, your sign, your photograph, or a credit that is wrong or missing: [say so](../../issues/new?template=take-it-out.yml), with the street or the file, and it goes with the next version. You do not have to give a reason. A business comes off every street at once: its name, its signs and the photograph of its front.

---

## Running it yourself

Node 24 or newer.

```sh
npm install
npm run dev         # open the address it prints
npm test            # the city, the traffic, the cab and the stories, without a browser
npm run build       # plain files in dist/, for any web server and any folder
npm run numbers     # counts what is in the game: the numbers below
```

Three folders are too heavy for this branch: the photographs of walls (`textures/skins`) and of the road (`textures/floor`), and the voices (`audio/voice`). They stand on the branch `site`, which holds the finished game. The game runs without them: houses and roads are drawn, and people talk in subtitles. To have them too, copy those three out of `site/` on that branch into `public/`.

Some comments mention `npm run release`. That is how we publish: it cuts a few files into smaller ones, so that a visit loads less, and it is not in this repository. The game is the same without it.

Changes are welcome: [CONTRIBUTING.md](CONTRIBUTING.md).

## How it is built

TypeScript, [three.js](https://threejs.org/) with its own shaders, [Preact](https://preactjs.com/) for the interface, [ink](https://www.inklestudios.com/ink/) for the stories, Web Audio for the sound. The game is plain files: there is no server behind it, and nothing you do in it is sent anywhere.

The simulation knows nothing about pictures. Cab, traffic, people on foot and the stories run in Node as well as in the browser, so a program can drive whole shifts and find out what gets stuck.

| Read | about |
|---|---|
| [Design](docs/DESIGN.md) | what the game wants to be |
| [Architecture](docs/ARCHITECTURE.md) | which folder does what, and the rules between them |
| [Driving](docs/DRIVING.md) | how the cab behaves, and every number that sets the feel |
| [The game](docs/GAME.md) | shifts, fares, money, saves |
| [The story](docs/STORY.md), [writing rides](docs/WRITING.md) | who gets in, and how a ride is written. The first gives the ending away |
| [Drawing the city](docs/RENDERER.md), [look](docs/ART.md), [standard views](docs/LOOKS.md) | light, rain, walls, windows, and the views we compare |
| [Real London](docs/REAL-LONDON.md) | how the streets were measured, with [walls](docs/SKINS.md), [road](docs/FLOOR.md), [landmarks](docs/LANDMARKS.md) and [measuring a street by eye](docs/SURVEY.md) |

## How London was made

From open data, and from street photographs that volunteers have taken and given away. Counted on 30 December 2026 with `npm run numbers`:

- **4,359 streets**, 1,058 km of them, over 40.6 square kilometres, with their lanes, turn bans and 1,486 sets of traffic lights: from [OpenStreetMap](https://www.openstreetmap.org/).
- **77,162 buildings.** Of these, 73,702 have their height from the Environment Agency's laser survey of London. The rest go by the map's own number of floors, or by their neighbours. 76 landmarks were modelled by hand.
- **20,268 fronts of houses and shops** were measured from photographs: windows, doors, shopfronts, signs. 8,560 of them wear the photograph itself, laid flat, without the people and the cars. 4,899 buildings were described as a whole. All others have the right place and size and a made-up face. Of the walls one sees while driving, a good half is measured and a third wears its photograph.
- **698 junctions** were drawn again from photographs of the ground: kerbs, islands, crossings, stop lines. Everywhere else they come from the map.
- **71 stations** with 261 entrances. 231 entrances were read off photographs; the others appear in no free photograph we know, and are guessed.
- **The photographs** are by 176 people, nearly all of them on [Mapillary](https://www.mapillary.com/). Their names are in the game, under Credits. The pictures are from different years, so a shop may have closed or moved since.
- **234 characters**, 74 rides, 114 street fares and 76 scenes in the hut and on the pavement, all written for the game. 74 of the rides are spoken from beginning to end. With the street fares, the scenes and the radio, 16,594 of 16,598 lines have a voice. The others have subtitles. The voices are synthetic, invented from written descriptions. No real person is speaking or imitated.

## Who made what

One person made this, with many AI agents working side by side: measuring streets, writing, modelling, and checking each other's screenshots.

- **The code** is open, under the [MIT licence](LICENSE).
- **The story, the characters, the voices, the music and the drawn art** are free to play, film, stream and show, but not to be used in other works.
- **The map and the photographs keep the licences they came with.** The map is OpenStreetMap's, under the ODbL. What was made from share-alike photographs is offered under the same licence, CC BY-SA 4.0. Models, sounds and fonts by others have terms of their own.

[LICENCES.md](LICENCES.md) says which folder is under what. Every source is named in the game, under Credits, and in [public/credits.json](public/credits.json).

## Not connected with anybody you drive past

Shops, brands, signs and vehicles appear because they stand in the real streets. Their names and marks belong to their owners. No shop, no maker of vehicles and not Transport for London has endorsed the game or had anything to do with it. The passengers are invented.
