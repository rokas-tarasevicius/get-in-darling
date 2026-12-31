# Get In, Darling

**This is central London in 3D, and it runs in your browser.** You drive a black cab through the real streets of Zone 1, past 63,534 buildings that stand where they stand in life, and the people who get in talk to you.

### [Play it](https://get-in-darling.vercel.app/)

Free, nothing to install, no account. Best in Chrome on a computer.

<!-- VIDEO. To have GitHub's own player here: upload the trailer in GitHub's editor, and put the address it gives (https://github.com/user-attachments/assets/…) on a line of its own in place of the picture below. -->
[![Moments from the trailer: the cab on Westminster Bridge, Soho from above, St Paul's, a passenger in the mirror on the Mall, Piccadilly Circus at dusk, rain in Soho, Tower Bridge](docs/looks/trailer.webp)](https://rokas-tarasevicius.github.io/get-in-darling/press/trailer.mp4)

[Watch the trailer with sound](https://rokas-tarasevicius.github.io/get-in-darling/press/trailer.mp4) (38 seconds, 20 MB)

- **3,402 named streets and 816 km of road** over 40.6 square kilometres, with their real lanes, turn bans and traffic lights.
- **About 14,000 house fronts read from street photographs**, window by window. More than 8,500 of them wear the photograph itself. Most of the others are invented, but have the right place and size.
- **74 written rides** over a year of day and night shifts, with voices. 655 phone boxes. Tower Bridge lifts, and the traffic waits.
- **Built in four days over Christmas 2026** by 7,204 AI agents working from 22 messages by one person. [How that went](#how-it-was-built).

| ![The cab on Westminster Bridge under a blue sky, the clock tower behind it](docs/looks/westminster-bridge.jpg) | ![The cab in front of the south tower of Tower Bridge in warm light](docs/looks/tower-bridge.jpg) |
|---|---|
| Westminster Bridge. The game begins here. | Tower Bridge on a summer evening, with the Shard behind the railings. |
| ![Big Ben and two red buses through the windscreen, a passenger with a lollipop sign in the mirror](docs/looks/drivers-seat.jpg) | ![A passenger in the mirror asks: You drive this cab every day? Three answers to choose from](docs/looks/passenger.jpg) |
| From the driver's seat. The passenger in the mirror is a lollipop lady. | She asks, you pick an answer or say nothing. |
| ![The big screens at Piccadilly Circus at dusk, a red bus behind the cab on a wet road](docs/looks/piccadilly-circus.jpg) | ![Regent Street in falling snow under the angel lights](docs/looks/regent-street-snow.jpg) |
| Piccadilly Circus at dusk. The shops are real, the adverts are made up. | Regent Street in December. |

The trailer and these pictures come from the game itself, but were drawn at a quality above its highest setting. Yours will look a little simpler. Map © OpenStreetMap contributors, street photographs © Mapillary contributors, CC BY-SA 4.0.

## What is real and what is invented

| | Real | Invented or approximate |
|---|---|---|
| **Streets** | Names, lanes, one-way streets, turn bans and 1,319 sets of traffic lights, from OpenStreetMap | Most kerbs, islands and stop lines follow the map. 698 junctions were drawn again from photographs |
| **Buildings** | Place, outline and size, from the map and a laser survey of London | Heights the laser did not give are estimated |
| **House fronts** | 13,945 read from photographs, 8,560 of them wearing the photograph | Most of the others: the right place and size, an invented face |
| **Shops** | Names and signs, as the map and the photographs have them. Some will have closed since | The adverts on the big screens, and every business where a story needs something dodgy |
| **Landmarks** | 76 models, built by AI agents to real dimensions | Details a driver cannot see |
| **Street furniture** | Most phone boxes and postboxes, from OpenStreetMap | Most lamps and all parked cars, placed by rule |
| **People and traffic** | Bus routes | Everybody you meet. Their bodies are Microsoft's Rocketbox figures, and 15 of the 22 kinds of vehicle are adapted from other artists' models |
| **Voices** | | All synthetic, made from written descriptions. No real person is speaking or imitated |

What is in the game was counted on 31 December 2026 with `npm run numbers`. Streets, road, buildings, lights and phone boxes are those in the area you can drive in; fronts, junctions and landmarks are those of the whole map, which goes on a little beyond it.

[What we know is wrong](docs/KNOWN-FAULTS.md) has a list of its own.

## How to play

Your orange light is on. Somebody has booked you, or somebody on the pavement raises an arm. Stop beside them, drive them where they are going, and answer when they talk, or don't. A shift is about twenty minutes. Then there is tea with the other drivers, the rent to pay, and the next month.

| | Keys | Pad (Xbox names) |
|---|---|---|
| Drive | W A S D or the arrows | triggers and left stick |
| Handbrake | Space | A |
| Savoy turn: a U-turn in the width of the street | Shift | B |
| Answer a passenger | 1 to 4 | D-pad |
| Taxi light, horn | L, H | X, press the right stick |
| Camera, map, pause | C, M, Esc | Y, View, Menu |

On a phone, hold it sideways. **Cruise** on the front page lets you drive about at any hour and in any weather, without a story.

It is a game for adults: people swear, drink and tell you too much. The swearing can be switched off under Settings.

It needs a browser from 2023 or later and a connection. It loads about 30 MB before the front page and about 140 MB in the first ten minutes, on a phone about 60 MB. Your year is saved in your browser and nowhere else.

## How it was built

One person wrote 22 messages, about 1,700 words. One AI agent read them, planned the work and handed it to 7,204 others. The first message was sent early on 24 December 2026. That evening the person was driving around London, and on 28 December the last voice was recorded.

**Nine in ten agents worked an assembly line.** Each got a few street photographs of a few buildings, a junction or a station entrance, wrote down what was really there, handed it in and stopped. That took about ten minutes. The other 500 or so wrote the code, the stories and the sound, built the landmarks, and tested. Some only played the game. One was told: "You are 15 and you want to break it."

| Model | Agents | What they did | Tokens processed |
|---|---:|---|---:|
| Claude Sonnet 5.6 | 6,485 | Read street photographs | 6.31 billion |
| Claude Opus 5.6 | 681, and the one in charge | Led the work. Wrote code, stories and sound, tested, and read some of the photographs | 10.26 billion |
| GPT-6.3 Astra | 38 | Landmarks, the cab, traffic, passengers, interface, sound, street surveys | 3.47 billion |
| **All** | **7,204** | | **20.04 billion** |

Nine tenths of those tokens are old context being read again.

**It did not go smoothly.** On Christmas Day more than 5,200 agents started work after a message of four words. Then one request hung, and the builders stopped with it: 36 hours in which hardly anything happened. The next night the laptop that ran nearly all of them was closed, and another 23 hours were gone. For 65 of the 105 hours no agent was at work.

### How a street gets into the game

```mermaid
flowchart TD
  M[Map and laser survey] --> P[Every building in its place,<br>with an invented face]
  C[Street photographs] --> W[Find where the<br>camera stood, lay the<br>wall flat, in metres]
  W --> R[An agent writes down<br>floors, windows,<br>doors and signs]
  W --> S[People and cars out,<br>the photograph kept]
  P --> G[The street in the game]
  R --> G
  S --> G
  G --> X[Photograph and game<br>from the same camera,<br>side by side]
  X --> Y[What is wrong goes<br>back to an agent]
```

The same corner of Old Compton Street, from the same spot:

| ![A street photograph: a red-brick restaurant, a white house with red lanterns, people queueing](docs/survey/corner-1-photograph.jpg) | ![The same corner in the game with brown and grey invented walls](docs/survey/corner-2-map.jpg) |
|---|---|
| **1. The photograph**, June 2026. | **2. Map, laser and shop names only.** The buildings have the right place and size. The bricks and the windows are guesses, and wrong. |
| ![The same corner in the game, now with red brick, white wall, awnings and lanterns](docs/survey/corner-3-measured.jpg) | ![The same corner, the walls now covered with the photograph](docs/survey/corner-4-worn.jpg) |
| **3. Measured.** An agent has read the photographs: every floor, window, awning and lantern. Sharp from any distance. | **4. Wearing its photograph.** Stains, frames and lettering are the real ones. From this close they are blurred, from the road they are not. |

Photograph by cernbyln on Mapillary, CC BY-SA 4.0. The others are the game.

The longer story, with what went wrong and what we could not find out: **[How it was built](docs/HOW-IT-WAS-BUILT.md)**.

## A building or a shop is wrong

If you know London, drive down a street you know and [tell us what is wrong](../../issues/new?template=wrong-building.yml): the street, the number or the shop, and what is really there. A photograph you took yourself helps most. Please send nothing from Google, Apple or Bing, not even a link: their terms do not let us use it.

If the street itself is wrong, or a turn is banned that is allowed, put it right in [OpenStreetMap](https://www.openstreetmap.org/). The next map we make has it, and so has everybody else.

For anything else that breaks there is [another form](../../issues/new?template=something-broke.yml).

**Your business, your sign, your photograph, and you want it out?** [Say so](../../issues/new?template=take-it-out.yml) and it goes with the next version. You do not have to give a reason.

## Running it yourself

Node 24 or newer.

```sh
npm install
npm run dev         # open the address it prints
npm test            # the city, the traffic, the cab and the stories, without a browser
npm run build       # plain files in dist/, for any web server
npm run numbers     # counts what is in the game
```

Three folders are too heavy for this branch: the photographs of walls (`textures/skins`) and of the road (`textures/floor`), and the voices (`audio/voice`). They are on the branch `site`, which holds the finished game. Without them houses and roads are drawn, and people talk in subtitles. To have them too, copy them from `site/` on that branch into `public/`.

It is TypeScript with [three.js](https://threejs.org/) and shaders of its own, [Preact](https://preactjs.com/) for the interface and [ink](https://www.inklestudios.com/ink/) for the stories. There is no server behind it, and nothing you do in the game is sent anywhere. The page itself counts visits with Vercel's Web Analytics: how many, from which site, country and kind of device, without cookies. The simulation knows nothing about pictures, so a program can drive whole shifts without a screen and find out what gets stuck.

Some comments name `npm run release` or a tool that is not here. Those belong to our own publishing and to the queues the agents worked from. The game does not need them.

| Folder | What is in it |
|---|---|
| `src/` | the game |
| `content/` | the stories, the characters, the radio |
| `public/` | the map, models, pictures and sounds, ready to load |
| [`tools/`](tools/README.md) | what made all that: map, photographs, models, voices |
| [`dev/`](dev/README.md) | workshop pages that show one part of the game at a time |
| `tests/`, `scripts/` | the tests, and small helpers |

The documents were written for the agents, and they still work from them:

| Read | about |
|---|---|
| [How it was built](docs/HOW-IT-WAS-BUILT.md) | the agents, the assembly line, the checking, the mistakes |
| [Real London](docs/REAL-LONDON.md) | how streets were measured, with [walls](docs/SKINS.md), [road](docs/FLOOR.md), [landmarks](docs/LANDMARKS.md) and [measuring a street by eye](docs/SURVEY.md) |
| [Architecture](docs/ARCHITECTURE.md) | which folder does what, and the rules between them |
| [Design](docs/DESIGN.md), [the game](docs/GAME.md), [driving](docs/DRIVING.md) | what it wants to be, shifts and money, how the cab behaves |
| [Drawing the city](docs/RENDERER.md), [look](docs/ART.md), [standard views](docs/LOOKS.md), [the calendar](docs/CALENDAR.md) | light, rain, walls, and what stands in the street on which day |
| [The story](docs/STORY.md), [writing rides](docs/WRITING.md) | who gets in. The first gives the ending away |

Changes are welcome: [CONTRIBUTING.md](CONTRIBUTING.md).

## Whose work it stands on

- **The map:** [OpenStreetMap](https://www.openstreetmap.org/) and its contributors. **Heights:** the Environment Agency's laser survey.
- **The photographs:** 176 photographers, nearly all of them on [Mapillary](https://www.mapillary.com/). At least 29,716 of their pictures are cited.
- **People and vehicles:** Microsoft's Rocketbox library, and the vehicle artists named in [LICENCES.md](LICENCES.md).
- **Voices:** made with MOSS-VoiceGenerator and VoxCPM2.

Every source is named in the game, under Credits, and in [public/credits.json](public/credits.json).

**The code** is open, under the [MIT licence](LICENSE). **The story, characters, voices, music and drawn art** are free to play, film, stream and show, but not to be used in other works. **The map and the photographs** keep the licences they came with. [LICENCES.md](LICENCES.md) says which folder is under what.

## Not connected with anybody you drive past

Shops, brands, signs and vehicles appear because they stand in the real streets. Their names and marks belong to their owners. No shop, no maker of vehicles and not Transport for London has endorsed the game or had anything to do with it. The passengers are invented.
