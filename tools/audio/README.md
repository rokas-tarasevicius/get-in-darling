# Sound

A bank of short files and an engine that plays them by watching the sim. It never changes anything in the game.

```sh
open http://127.0.0.1:5180/dev/audio.html       # npm run dev first: play any sound, any scene, turn any knob
node tools/audio/render.mjs                     # core scenes through the workshop
python3 tools/audio/measure.py data/work/audio/scenes   # loudness, peaks, sharpness, and a picture of each
node tools/audio/check.mjs                      # every file in Chrome, Safari's engine and Firefox, and a few seconds played for real
node tools/run.mjs tools/audio/words.ts         # every sound the writers have asked for, and what they get
```

Give Playwright the real path of its browsers (`PLAYWRIGHT_BROWSERS_PATH`), not one that leads over a symbolic link. Over a link Firefox on a Mac starts and plays, but its inner sandbox lets it decode no sound at all (“unknown content type”, even for a WAV), and that is no fault of the files.

## Using it

The comment at the top of `src/audio/index.ts` is the whole interface. The game calls `update` once a frame after the camera has moved.
`room: 'hut' | 'arch'` in the view puts the ears indoors.

For the late-night mix open the game with `?quiet=1`. The desk also accepts the `quiet` setting.

## Checking a whole drive

Use five short mono recordings at −19 LUFS in an ignored folder as `test-1.wav` through `test-5.wav`. Keep the test recordings local.
The audit runs the simulation at 60 ticks per second and sends the camera, cab, people, weather and actual radio through Web Audio in Chrome. The phone case uses the small cache, folds to mono and filters the result to 340–8000 Hz. This approximates a small speaker. It cannot tell us how a particular phone will sound.

```sh
node tools/audio/render.mjs --audit --voices data/work --out data/work/mix soho-midnight phone fare-talking hut arch river-fog storm snow-night waterloo-bus bad-driving jump tunnel visiting tower-lift new-year fleet
python3 tools/audio/measure.py data/work/mix
node tools/audio/render.mjs --audit --voices data/work --solo both --out data/work/split soho-midnight phone fare-talking
python3 tools/audio/measure.py --speech data/work/split/voices data/work/split/bed
node tools/audio/render.mjs --audit --voices data/work --out data/work/late --quiet bad-driving fleet
python3 tools/audio/measure.py --quiet data/work/mix data/work/late
node tools/audio/render.mjs --audit --voices data/work --out data/work/memory soak
```

The JSON next to each recording has a time series and a list of what actually fired. The audit fails if a required event never happened, including a bus that did not get past the cab. The soak runs twenty minutes on the small cache at 24 kHz, sampling the heap after garbage collection once a minute. It repeatedly changes weather, drives, skids, honks and plays a passenger. The audio buffer stays in Chrome. The heap excludes native audio allocations, so check the decoded bank separately.

`node tools/audio/check.mjs` uses a fresh Chrome context under a gesture requirement, taps the screen and repeats after an interruption. It also sends a known recording through both language masks and checks their output sample by sample. On the radio the mask briefly silences the whole set, including any music underneath a marked word.

## Listening to a whole shift

`shift.mjs` plays the real game without a picture: its rules, the stories with their recorded voices, the street, the weather and the radio, with the bot at the wheel. It writes one long recording and what could be heard thirty times a second. `listen.py` reads both and lists what a player would notice, each with its second: silences, clicks, clipping, words under the noise, somebody on the radio while a passenger speaks, loops that can be heard to go round, bangs out of nowhere, and sounds that were asked for and did not come.

```sh
node tools/audio/shift.mjs --month 1 --half night --seconds 900 --pauses 200,500 --out data/work/mix/jan-night
node tools/audio/shift.mjs --month 5 --cruise 500 --weather clear --radio 0 --hails 0 --seconds 540 --out data/work/mix/day     # the street by itself
node tools/audio/shift.mjs --ride code-five --radio 0 --seconds 420 --out data/work/mix/code-five                             # one ride and its noises
node tools/audio/shift.mjs --start hut --seconds 150 --out data/work/mix/hut
python3 tools/audio/listen.py data/work/mix/jan-night data/work/mix/day
```

A quarter of an hour takes about that long to make and 170 MB: delete the recordings. A diesel that ticks over next to you, a chain and the relay of the indicator are clicks by nature and are left out.

### Reference run in Chrome

The sixteen scenes above ran for 10 minutes 18 seconds. The meter and FFmpeg agreed on −18.8 LUFS integrated and a maximum true peak of −2.4 dBTP. The stopped clock scene was −41.2 LUFS. The tug had the loudest 400 ms at −8.5 LUFS. Night mode brought that down to −15.5 and reduced the river scene’s loudness range from 14 to 7 LU.

In the separate speech passes, test lines sat 8 to 13 dB above the background. Check again with the cast. The click detector also catches real impacts, freewheel teeth, the meter and drops on the roof. Compare its times with the event log and spectrogram before cutting any of them.

During the twenty-minute drive the effects bank peaked at 70 MB. The JavaScript heap measured 122.2 MB at ten minutes and 122.3 MB at twenty. These readings cannot establish how the mix feels to a listener or how a physical iPhone handles interruptions.

## How it is put together

| File | What |
|---|---|
| `index.ts` | Starts, stops, pauses, and tells everybody else where the ears are |
| `mix.ts` | The desk: buses, the cab's glass, stepping back for speech, the slow hand that evens out quiet and loud places, night mode, the limiter |
| `rig.ts`, `bank.ts` | One-shots, loops and horns; fetching, decoding and forgetting |
| `cab.ts`, `sync.ts` | The player's cab. The relay and the wipers keep the same time as `src/view/cab` |
| `weather.ts`, `space.ts` | Rain, thunder, wind; walls, bridges, squares and their echoes, felt out with rays |
| `traffic.ts` | Everybody else on the road, with Doppler. Only the loudest few play |
| `city.ts`, `sky.ts`, `wild.ts`, `bells.ts` | Who is on this corner at this hour; over the roofs; animals; Big Ben and the churches |
| `rhythm.ts` | When London makes which noise. Plain functions of the clock |
| `around.ts` | Real pubs, clubs, arches, scaffolding and trees, read out of the map by `tools/audio/around.ts`. Run that again when the map is baked again |
| `voice.ts`, `language.ts` | Recorded takes, mouth shapes, interruptions and the clean language setting |
| `river.ts` | The tug, the ships that answer and Tower Bridge |
| `cues.ts`, `words.ts`, `said.ts` | What writers, the meter and the interface ask for by name. `words.ts` goes by the words in the name; `said.ts` is the list of whole names that would come out wrong that way, and of what makes no noise |
| `room.ts` | The hut and the arch |

Levels in the code are loudness (LUFS) at the ears, five metres off for things in the street. The desk adds `WORLD` to all of them at once.

## A new sound

1. Write a function in the Python file it belongs to, with `@shot`, `@loop`, `@hold` or `@many`. A loop is made on a circle, so it has no ends.
2. `python3 tools/audio/build.py its/name`, then look at it: `python3 tools/audio/look.py /tmp/x.png its/name some/recording.ogg@3+5`.
3. For a story, add a row to `src/audio/words.ts`, or the whole name to `src/audio/said.ts`.

Recordings come only from public domain, CC0 or CC BY sources. They are listed in `sources.json` and in `public/credits.json`; `fetch.py` gets
the originals. A test fails if one is missing.

The additional effects in `winter.py` are originals made with OpenAI Sound and edited here. For a rebuild, place the source WAVs in `data/work/sound-originals` with the names used in that file. A partial build preserves the effects whose originals are absent.

Files are Opus in WebM. Safari 27.0 and 27.1 refuse some good `.m4a` files.
