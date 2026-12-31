# How it was built

One person, 22 messages, 7,204 AI agents, four days and nine hours. This page says what they did, how the work was checked, what it cost in tokens, and what went wrong.

**Where the numbers come from.** They were counted afterwards from the logs of every agent, from the first message on 24 December 2026 to the last recorded voice on 28 December. Two other agents then counted the logs again without seeing the first result. What is in the game is counted with `npm run numbers`. Work went on after the 28th, so the game online is a little further than this page.

## The short version

| | |
|---|---:|
| Messages from the person | 22, about 1,700 words |
| AI agents that worked | 7,204 |
| Of those that finished their job | about 6,250 |
| Requests to the models | 151,230 |
| Tokens processed | 20.04 billion |
| Tokens written by the models | 258 million |
| Hours from first message to last voice | 105 |
| Hours in which an agent was at work | 40 |
| Commits | 1,618 |

Seven of the messages said what the game should be, three what looked wrong, six "go on", and six were about access or how things stood. One of them was only a card of questions, answered by picking options.

## Who did what

One agent was in charge. The person only talked to that one. It wrote plans and briefs, started the others and put their work together. Six team leads under it looked after the map, driving, the look, traffic, the story engine and the voices.

| | Agents | Tokens processed |
|---|---:|---:|
| Reading street photographs (Claude Sonnet 5.6, and 233 on Claude Opus 5.6) | 6,718 | 6.52 billion |
| Code, story, sound and testing (Claude Opus 5.6) | 442 | 7.79 billion |
| Landmarks, the cab, traffic, passengers, interface, sound, street surveys (GPT-6.3 Astra) | 38 | 3.47 billion |
| Team leads (Claude Opus 5.6) | 6 | 1.46 billion |
| The one in charge (Claude Opus 5.6), not counted as one of the 7,204 | | 0.81 billion |

These rows do not say which model is better. The jobs were different: an agent on the assembly line worked for about ten minutes, one of the 38 for about four hours.

Most agents never spoke to each other. They took the next small job from a queue and handed in a result.

It all ran on a laptop, a Linux machine and a rented server. The laptop ran nearly all of the agents, the Linux machine 35 of them. The server ran none: it prepared the photographs.

## The assembly line

There are far more buildings in central London than anybody can look at in four days. So the work was cut into pieces small enough for one agent and one sitting.

1. **A plain city.** Streets, outlines of buildings, lanes, turn bans and shop names come from OpenStreetMap. Heights come from the Environment Agency's laser survey, a point every metre. That gives every building its right place and size, and an invented face.
2. **Where did the camera stand?** Street photographs on Mapillary come with a position, but it can be metres off. A program fits each picture to walls we know, until it is right to some 10 to 30 centimetres.
3. **The wall laid flat.** With the camera in its place, the picture of a wall can be flattened, so that one pixel is always the same number of millimetres.
4. **Reading.** An agent gets a few flat pictures and writes down what it sees: how many houses it really is, how high, each floor and window, brick, colours, doors, shopfront, sign, awning. The result is numbers in metres, not a picture. The game builds the front from them.
5. **The photograph itself.** Where the pictures are good enough, the front also wears its photograph. Several pictures of the same wall are laid on top of each other. What stands in front of the wall is somewhere else in each of them, so vans, lamp posts and people can be taken out.
6. **Side by side.** The game's camera is put where a photograph was taken, and the two are compared.

Junctions, station entrances and whole buildings had lines of their own that worked the same way.

| ![One corner of Old Compton Street as photographed](survey/corner-1-photograph.jpg) | ![The same corner in the game, measured from photographs](survey/corner-3-measured.jpg) |
|---|---|
| Old Compton Street. Photograph by cernbyln on Mapillary, CC BY-SA 4.0. | The game from the same spot, measured from photographs like this one. |

What came out, on the whole map:

- **13,945 house fronts read from photographs.** 8,560 of them wear the photograph.
- **Another 6,323 narrow corner faces** were filled in by a rule on the last day: they carry on the wall beside them. We do not count them as measured.
- **698 junctions** with their kerbs, islands and stop lines.
- **71 stations** with 261 entrances, 231 of them read off photographs. The others are guesses.
- **4,900 buildings** put right as a whole, about 4,000 of them one by one.
- At least **29,716 photographs** cited, by 176 photographers.

Most of the remaining fronts are invented. One wall in six on the streets you drive was never photographed by anybody who gives pictures away.

More detail: [Real London](REAL-LONDON.md), [walls](SKINS.md), [road](FLOOR.md), [measuring a street by eye](SURVEY.md).

## Everything else

- **Landmarks.** 76 models, each made by a program for Blender that an agent wrote. The programs are in [`tools/assets/landmarks`](../tools/assets/landmarks/README.md).
- **People and vehicles.** The people are Microsoft's Rocketbox figures, converted and dressed. 15 of the 22 kinds of vehicle are adapted from other artists' models. The player's cab, the buses, the other taxis and the boats are the project's own.
- **The story.** 74 rides, 114 shorter street fares and 234 characters, all written by agents. A program plays them through and looks for dead ends.
- **Voices.** 16,594 of 16,598 lines are spoken. MOSS-VoiceGenerator invented the voices from written descriptions and VoxCPM2 performed them. Nobody has listened to every recording.
- **Driving.** The physics runs 240 steps a second, with grip worked out for each wheel in the dry, in rain, on snow and on ice.
- **Size.** About 154,000 lines of game and tools, without the tests and without the street measurements.

## How the work was checked

- **Against photographs.** 200 fixed places have a photograph and the game's own view of the same spot side by side, with a score and a list of what is wrong, worst first.
- **By inspectors.** Before a photograph goes on a wall, an agent looks at it, on sheets of about ten, and turns it down for a tree, a hard edge of sun or a shifted window. About 4,350 measured walls stay drawn, for this and other reasons.
- **By numbers.** A tool lays the measured windows back on the photographs and says how many centimetres they are off.
- **By playing.** Bots drive whole shifts without a screen. Other agents played in a real browser. One was told: "You are 15 and you want to break it."
- **By tests.** 2,012 of them passed at the end of the count, many of them checks of single map tiles.

All this misses things, and the person playing the game still found plenty. [Known faults](KNOWN-FAULTS.md) lists what we know.

## What it took in tokens

| | Agents | Requests | Tokens processed | Written by the model |
|---|---:|---:|---:|---:|
| Claude Opus 5.6, with the one in charge | 681 | 33,145 | 10.26 billion | 68 million |
| Claude Sonnet 5.6 | 6,485 | 94,814 | 6.31 billion | 183 million |
| GPT-6.3 Astra | 38 | 23,271 | 3.47 billion | 7 million |
| **All** | **7,204** | **151,230** | **20.04 billion** | **258 million** |

- **"Processed" is not "written".** An agent sends everything it knows again with every request. Nine tenths of the 20 billion are such old context, read from a cache.
- **72 % of what the models wrote was thinking,** not code or text.
- **A good part of it could have been avoided.** The cache for old context ran out after five minutes. An agent that waited longer had to send everything again.

## What went wrong

**For 65 of the 105 hours no agent was at work.** Two stops made up most of that.

1. **36 hours, 25 to 26 December.** One request from the agent in charge hung. Its session was closed, and everything under it stopped. Nobody noticed for 22 hours. Then it waited 14 more for a word to go on. An alarm and an automatic restart would have saved nearly all of it.
2. **23 hours, 27 December.** The laptop was closed.

Smaller things:

- On the first day the laptop's battery went flat twice, and each time all running work was lost.
- On Christmas morning a clean-up script ended every program on the laptop, and 219 agents failed at once.
- We could not use one of the three models for 53 hours. 28 of its 38 agents were stopped by that, and 27 never went on.
- 3,909 requests got no answer and were sent again, most of them after waiting five minutes. 286 agents stalled and had to be started again, some more than once.
- The pictures sent to the models were too large. Once they were shrunk, the wait for an answer fell from 50 seconds to 17.
- On the last day only the voices were left to record. Nine in ten of them could have been recorded three days earlier.
- The first count of measured fronts said more than 20,000. It had the corner faces in it that a rule had filled in. The right number is 13,945.

## What we would tell somebody who tries this

- **Make the jobs small.** Ten minutes, a few buildings, one form to fill in. If a job fails, little is lost.
- **Give agents something real to check against.** "Make it look like London" goes nowhere. "Here is the photograph, here is the game, what is different?" does.
- **Let somebody else judge the work.**
- **Watch for silence.** Two long stops cost more hours than everything else together.

## What could not be found out

- Why that one request hung.
- What a single feature cost. Agents were not tied to features.
- How much of the work of stalled agents was used in the end.
- Which model wrote the 530 commits that carry no name.
- How right the measured fronts are, all together. The 200 places have scores. Nobody has checked them in the street.

## Since then

Up to the morning of 31 December about twenty more messages and twenty more agents (all Claude Opus 5.6, 0.4 billion tokens) went into the name, putting the game online, the weather, the landmarks, the crowds and a faster start. They are not in the numbers above.
