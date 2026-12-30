# Voices

Written lines in, small sound files out. Everything runs on an Apple silicon Mac with open models: no accounts, no keys, no cost.

```sh
npm run voice -- cast                # give a voice to every character who has none
npm run voice -- lines               # speak every line that is new or changed (rides and radio)
npm run voice -- lines pocket-dial   # one ride, one person or one line id
npm run voice -- lines reet --again  # another go, with other dice, even though nothing changed. `--takes 8` gives it more to choose from
npm run voice -- report              # what is made, what is out of date, and every line somebody should listen to
npm run voice -- reel [people]       # one mp3 to listen to, and a list of who says what: a line or two from everybody, or exactly the line ids you name
npm run voice -- tidy                # delete recordings of lines nobody says any more
```

It needs `uv`, `ffmpeg` and, to check laughs and whispers, Apple's Command Line Tools. The first run puts the rest in `data/work/voice/` (about 4.3 GB).
`cast` fetches another 3.2 GB and deletes it when it is done (`--keep` if you will need it again soon). Only one model is ever in memory, 6.5 GB at most, and it lets go of the graphics chip between batches.
Stop it whenever you like: it saves every 40 lines and carries on where it was.
The words come from `npm run story -- lines --json` and `content/radio/lines.json` (after changing the radio: `node tools/run.mjs tools/audio/radio/cli.ts lines`).

## What comes out

`public/audio/voice/<line id>.webm` (Opus, mono, about 2.3 KB a second) and `public/audio/voice/index.json`:

```ts
import { mouthCues, type VoiceIndex } from '../contracts/voice';
const clip = index.clips[line.id];       // undefined if nobody has recorded it: show the words and carry on
clip.s;                                  // seconds
mouthCues(clip.m);                       // [{ start, end, shape: 'aa' | 'ee' | 'oh' | 'press', weight }] for Performance.cues
clip.x;                                  // where the swearing is, if there is any: [[from, to]] in seconds
```

A ride is only in the index when at least nine in ten of its lines are recorded and everybody in it has a voice. Until then it plays as subtitles, the same for everybody in it (`halves` in `voice.py`).

Fetch the file and use `decodeAudioData`. Do not use an `<audio>` element: iPhones before iOS 17.4 cannot play WebM there.
Checked in Chrome 159, Firefox 162 and Safari's engine on macOS 26: all three decode it to the exact length.
Lines tagged `#phone`, `#radio` and `#outside`, and the radio's callers, already sound like it: `src/audio/voice.ts` and the radio count on that and add nothing. Everything is at -19 LUFS.
With swearing off, play the line's `cleanId` if it has one; if not, mute the moments in `x`.

## How it works

1. **Two people, not one.** *Casting* invents a voice from a description, once. *Acting* speaks lines in that voice, for ever.
2. **A voice is a clip**, ten seconds long, in `cast/<id>.flac`, with its exact words in `cast/<id>.json`. It never changes, so the person never changes.
3. **Every line has a note.** The actor plays what a short, concrete note says: "cracking up at her own joke", not "funny". The notes are in `notes.json`, by line id, and
   they are where the acting comes from: write one for every line that matters. A line without one gets the note of its mood and the person's manner, from `manners.json`:
   how they are in this ride (`{"go-round": {"prewitt": "courteous, young at heart"}}`), or, under `"*"`, wherever they turn up. Give everybody in a new ride a manner.
4. **Laughs, sobs and sighs are written out**, for the actor's eyes only: from the note alone it hardly ever laughs, from "Ha ha ha!" it nearly always does. Each mood has a place
   for them. To put them somewhere better, give the line its own page: `["cracking up", "Nine years we've not spoken. But his arse, ha ha, keeps in touch."]`.
5. **A whisper is a clip.** Nobody whispers on request, but everybody whispers after a whisper. So whisperers get a second clip, `cast/<id>.hush.flac`: the plain one with the buzz taken out of the throat.
6. **Every take is checked** (`judge.py`): the words against a verbatim transcript, the voice against its own clip and everybody else's, pace, holes, clipping,
   and whether macOS itself hears a laugh, a sob or a whisper. Of the takes with nothing wrong, the *liveliest* is used, not the tidiest. If none is right, three more, then three more.
   If the best one still has a fault it is used anyway, and listed in `data/work/voice/report.md`.
7. **Then it is finished** (`sound.py`): trimmed, long holes closed, phone, radio or window added, levelled to -19 LUFS (whispers a little under, shouts a little over), encoded.

`takes.json` is the memory: what made each file, and a fingerprint of the file itself. Change a line, a clip or a note, or damage a file, and only
what that touches is made again. When two rides share a line word for word, with the same note, one recording does for both. After changing `sound.py`, `mouth.py` or `actor.py`, raise `VERSION` in `voice.py`: that makes everything again.

## New people

`npm run voice -- cast` reads the note on the voice that the writers left in `content/characters/` (age, place, manner), makes eight strangers who fit it, and
keeps the one who says the words right, sounds as if from the right place, sits at the right pitch and is least like anybody we already have.

- **Better than the note:** a line in `briefs.json`: `sex`, `accent` to insist on, `hz` (how high the voice may sit), `brief` (the whole description) and `words` (about 28 words to say).
  The body of a voice works better ("a low growl full of gravel and cigarettes") than a label ("London accent"). Go further than feels polite, or everybody comes out thirty and pleasant.
- **Calm words.** The clip is a person's everyday pitch for ever. Test words with exclamation marks ("Terry! Can you hear me?") cast people far too high (Brenda at 370 Hz); the same words said quietly put her at 190.
- **The body first for a deep voice.** "An extremely deep, slow, rolling bass voice, close to the microphone. A pastor from Nigeria ..." came out at 123 Hz; with the pastor first, at nearly 200.
- **Say southern, not English.** "A well-spoken English accent" came out half American; "a posh southern English accent" and "a strong South London accent" stay at home. For Africa and Eastern Europe it helps to name the wider place as well: "a strong West African Ghanaian accent".
- **Two voices in one person** (Sandra is also every lift in Britain): a second clip in `cast/sandra.json`, with its own `brief`, `hz` and `reads`. A line asks for it as the third thing in its note: `["serene, a recorded announcement", null, "lift"]`.
- **A laugh that belongs to a person and to no line** is an entry in `takes.json` marked `kept`: it is in the index like any line, and `tidy` leaves it alone.
- **Not happy?** `cast stan --again` makes eight more to choose from. `cast stan --pick 5` takes number 5 from `data/work/voice/casting/`. Every line of theirs is then made again.
- The caster does not always hit the pitch it is asked for: `cast` turns a voice into its range by up to four semitones, at the same tempo, and gives a muffled one its treble back.
- Say "with a ... accent" in the brief: those words go into every note the actor reads.
- Accents are only checked if OpenAI's Whisper large-v3-turbo is on the Mac already (`~/.cache/whisper/large-v3-turbo.pt`); without it `cast` chooses on words, pitch and life.
- **Many at once?** One after another, the last ones only get what is left. The 199 people of the year were chosen together: everybody's best six takes, against everybody else's, with people who share a ride kept furthest apart. No two people in the cast are above 0.80, and no two in one ride above 0.60.
- **London names** the actor misreads are respelled in `LOCAL` in `direction.py` ("Suthuk").
- `report` lists people who sound alike.

## Why it is directed like this

Measured on 1,600 takes, on 24 December 2026:

- **A note works, if the actor has only the voice to go on.** The same line, once "sad, close to tears" and once "gleeful, bursting with it", came out 5 semitones, a third in tempo and 6 dB apart.
  When it carries on from a clip word for word (what its makers recommend for likeness), it sounds a little more like the person (0.83 against 0.78) and does not follow the note at all.
- **Sounds have to be written.** Real laughs (macOS hears them, and every word is right): 9 takes in 12 with "Ha ha ha!" on the page, none or two in 12 from a note. Sobs: 4 in 12 with "[crying]", none from a note.
  Whispers: 5 in 12 from the hush clip, 2 from a note. Shouts: 7 in 12 from the note alone.
- **Listen to them act, not to the clip.** A voice that is lovely in its clip can wander off once it plays a line. One neutral sentence from everybody, spoken by the actor (400 takes, 20 minutes), showed it: 34 of the 199 were swapped for a take that holds.
- **Accents slip to America**, on short lines most. Naming the accent in every note takes a third off it; the judge does the rest (`accent.py` hears it, and the take that slipped less wins).
- **It copies the blanket with the voice.** Voices cast without treble spoke like an old telephone. `brighten` in `sound.py` mends the clip.

## What it is bad at

- **It cannot hear.** It knows the words are right, the voice is the same and somebody laughed. It does not know if the joke landed. Listen to the reel.
- **English regions.** It can tell Scottish, Irish, American and southern English apart. It cannot tell Scouse from Yorkshire, or cockney from Essex. The Irish and the Liverpudlian are the weakest: some short lines have hardly any accent.
- **Crying.** Hit and miss, even with six takes. Drunk is mild: slur the page ("I've had twooo") if it matters.
- **Other languages.** `#spoken` lines are read as if they were English, and always listed in the report.
- **One or two words.** Very short lines wander the most. "No." is harder than a speech.

## Whose voices, whose models

Nobody real. Every voice is invented from a written description.

| | Licence |
|---|---|
| Casting: MOSS-VoiceGenerator and MOSS-Audio-Tokenizer (OpenMOSS), made small by `setup.py`; `caster.py` | Apache-2.0 |
| Acting: VoxCPM2 (OpenBMB), in the 8-bit build of mlx-community; `actor.py` | Apache-2.0. Its makers claim no rights in what it says ([issue 475](https://github.com/OpenBMB/VoxCPM/issues/475)) |
| Checking: Cohere Transcribe 2 Nano; CAM++ voice prints (3D-Speaker) | Apache-2.0 |
| Library: mlx-audio | MIT |
| `accent.npz`: trained on VCTK (CC BY 4.0) and OpenSLR 83 (CC BY-SA 4.0); used only to choose castings, nothing from it is in the game | |

None of these licences puts conditions on the speech. Players should still be told that the voices are synthetic: say so in the credits, and tick the box if a store asks.
Tests: `data/work/voice/venv/bin/python -B -m unittest discover tools/voice`.
