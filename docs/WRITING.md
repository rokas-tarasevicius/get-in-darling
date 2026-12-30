# Writing rides

Apart from the last night, one ride is one file in `content/rides/<name>.ink`. One person is one file: `content/characters/<name>.json`. There is nothing else to register.

**Read [`content/rides/pocket-dial.ink`](../content/rides/pocket-dial.ink) first**, then `docs/STORY.md`. Copy its shape, not its jokes.

```sh
npm run story -- check my-ride      # every mistake, with its row. Must pass before you hand it in
npm run story -- play my-ride       # a whole drive on paper: who says what, when, and what the cab did to it
npm run story -- walk my-ride       # a thousand drives, good and terrible. Must pass too
npm run story -- year               # which slots are taken, and every flag with its values
npm run story -- people             # everyone who exists, and who has been drawn
```

`play` takes `--choices 1,3,2` (which answer each time, counting the silent one; the rest are luck), `--say nothing`, `--drive smooth|rough|fast|slow|lost|jam|never`, `--weather rain`, `--flags crystal_met,crystal_goodnight=told` (as if an earlier ride had set them), and `--seed 4` for different luck. It is the real engine, so the timing you read is the timing they get. In the printout `!` means the drive butted in and `|` means the cab has stopped at the end.

In this guide **you** are the writer, **the driver** is the player, and **the game** does the rest.

## Ink in one minute

Rides are written in [Ink](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md). You need very little of it:

```ink
=== the_phone ===        // a scene, called a knot. Two slashes start a note nobody sees
-> the_phone             // go there
-> DONE                  // back to the story, at the end of an interruption
-> END                   // they get out
```

Ink can do more than this page. Only what is on this page is promised to work. Ordinary Ink editors do not know our questions and orders, so believe `check`, not them.

## The shape

```ink
# title: Pocket dial
# month: 1
// ...and the rest of the header
Crystal: Lower Marsh, darling.       // they have just sat down
// as many scenes of your own as you like
-> arriving

=== arriving ===                     // the story waits here for the last stretch of road
Crystal: Just past the bins, darling.
-> kerb

=== kerb ===                         // the story waits here until the cab has stopped
Crystal: Mind my phone a sec.
-> END
```

**Every way through passes `arriving`, then `kerb`.**

**No other taxi firm, and no car without somebody at the wheel.** `check` refuses the words. What cabbies and passengers argue with is the sat-nav.

- `kerb` is your ending. It is always heard, with the cab standing still and nothing butting in. Put the thing we remember there.
- `arriving` is "just here, by the bins": one or two lines. If the cab has already stopped by the time the story gets that far it is skipped, so keep nothing we need in it.
- Everything before them is always heard too. If the driver is quicker than the story, they finish it at the kerb before anyone gets out. So any line may be heard parked: if one needs a moving cab, ask `{ not stopped(): ... }`.

## The header

| Row | | |
|---|---|---|
| `title` | must | What the player sees |
| `month` `shift` `order` | must | The slot you were given: `1`, `night`, `2`. Order is 1, 2 or 3. `year` shows what is taken |
| `time` | must | When they get in, on the 24-hour clock: `22:35` |
| `passengers` | must | Who sits in the back, by id, up to five: `crystal, terry`. Not people we only hear |
| `pickup` `dropoff` | must | Places, written `like-this`. See "Where" below |
| `minutes` | must | Real minutes of driving, 3 to 7. `check` measures the road and tells you if you are far out; the game stretches to fit |
| `about` | | One sentence for the other writers |
| `via` | | Places the sat-nav goes by, in order. The driver can still go another way |
| `vague` | | Shown instead of the address when they do not know it: `It's a pub. There's a bridge. Green door.` The driver gets an area, not a pin. Do not name the place in your first line |
| `weather` | | Only if the story needs it: clear, cloudy, drizzle, rain, storm, fog, snow, heat, windy |
| `goal` | | Something to drive for. See below. Any number of rows |
| `cast` | | Another name for somebody in this file: `Mum = yusuf-mum, Him = laurie` |
| `needs` | | Yes/no flags that must be set for this ride to happen: `crystal_met, !crystal_barred` (`!` is not) |
| `keeps` | | Flags this ride leaves behind |

**Where.** The map is the real one, and so are the distances. A place can be:

- one of the 227 the map knows: `npm run story -- places --all`
- **any street in central London**, by its name: `lancaster-place`, `saffron-hill`, `st-martins-lane`. The cab stops about half way along
- a door of our own, in `content/places.json`: a name, the street to stop on, and its easting and northing. For churches, statues and anything else the map has no name for

**One kilometre takes about three minutes, so keep a ride between 1.2 and 2.5 km by road**, stops included. That is less than it sounds: Soho to Waterloo is three. If the story needs two places that are far apart, have them get in nearer.

**The clock.** The dashboard clock runs four times as fast as real life. A 4-minute drive takes 16 minutes of their evening. Everything people *say* is in dashboard time, and so is `arrive-by`.

**Goals.** First the rule, then its number or name, then what the player reads. Missing one costs a bit of tip, nothing more.

| | The driver has to |
|---|---|
| `arrive-by 25 On stage at eleven` | Be there within 25 dashboard minutes of setting off |
| `smooth 0.6 She has a brush in her eye` | Keep the ride above 0.6, where 1 is glass and 0 is a riot. 0.6 is fair, 0.8 is hard |
| `slow She is asleep` | Stay under 27 mph |
| `scenic waterloo-bridge Go by the river` | Pass that place |
| `follow cab Follow that cab` `follow bus-n11 Follow that bus` | Keep a vehicle in sight: car, suv, van, luton, lorry, bus, cab, moped, police, ambulance. A bus can have its number. It is ordinary traffic: it stops at the lights, keeps to the limit, and is not trying to get away |
| `lose-tail Lose them` `lose-tail cab He is still there` | Shake off the car behind, or whatever you name. A cab has its light on |
| `beat-satnav He says you never will` | Be there sooner than the sat-nav said |
| `wait 60 Engine running` | Stand for 60 real seconds at a stop on the way |

## What the year asks of the driver

**A request is a line, a silence and a way out.** If she asks him to put the mirror up, let him get it wrong. There is a key on the screen while she waits. The number at the end is the most real seconds she will give him.

```ink
Crystal: Would you turn that mirror up?
... mirror-up 10
{ did("mirror-up"):
    Crystal: Thank you.
- else:
    Crystal: I'll do the other eye at home.
}
```

| They want | How to write it | For instance |
|---|---|---|
| Voices only | U tips the mirror up or down. With `# props: door` and a blocked mirror all you see is the front door | `... mirror-down 8` or `# mirror: blocked` |
| Darkness | O cuts the headlamps. Ask for them back to put them on automatic. With nobody asking, other drivers hoot and the police pull you up | `... lights-off 12`, then `... lights-on 8` |
| The red button | T. The press and leaving the ground are different things | `... button 10`, `did("airborne")` |
| Your roof light with people aboard | L, on their say-so. To start with it lit and keep it through the bollards, use the header. Nobody else can get in | `# taxi: on` or `... taxi-on 8`, `... taxi-off 8` |
| The big horn | Y. From July an early press only rattles the seal. Give them a line in `on_sealed` or ask `did("sealed")`. One blast, only when asked on the last night. It takes a fresh press and ruins the tip | `... brass 10` then test `did("brass")`. If false, `~ sound("ships-horn")` |
| Heat | J works in July and December. The snowman wants it left alone | `# goal: avoid heat-on Keep him cold`, `... heat-off 8` |
| Something in the back | Put it in the header. Replace the **whole** list as you go. Empty quotes clear it | `# props: mattress, lamp`, `~ props("snowman-small")` |
| Things still in the cab | Match a whole word or words in what somebody left. Hand it in and it is gone. In `play` the smooth driver has it, the rough one has not | `did("item-balaclava")`, `did("item-grey-blanket")` |
| The sat-nav's last word | On the receipt, after its minutes. No figures in it: they would argue with the ones above | `# satnav: By Russell Square. It has never been to Russell Square.` |
| Meter money | Pounds and pence. Knock it off with `~ no_charge("First fare")` | `# goal: meter 10.60 Not a penny more`, `fare() > 10.60` |
| A particular minute | `clock()` counts dashboard minutes since midnight. The goal takes the minute they pull up | `# goal: at 23:10 On the dot`, `clock() < 865` |
| The last few yards | `metres_left()` counts the whole road left. Start a speed limit here and it counts from here | `... last 200 90` then `~ goal("slow 2.5 Easy now")` |
| A dog, a crossing, a procession | Give them a pace for that bit of road. Drop it when they're past | `~ goal("slow 4 Keep up with her")`, `~ no_goal("slow")` |
| A car to follow, or lose | Use `follow` or `lose-tail`. To let them catch up, pull over. Ask how it ended at the kerb | `winning("lose-tail")` |
| Everybody aboard, one at a time | Give the stops in order. You can come back where you started if you went somewhere in between | `# via: bank, savoy`, `... at bank`, `~ gets_in("crystal")` |
| Turn round, even six times | `do` counts one unless you give it a number. `times` counts from the start of the fare | `# goal: do savoy 6 Six of your best`, `times("savoy")` |
| In the lane marked taxis | A taxi road or a bus lane | `# goal: do taxi-lane In the left lane` |
| Stay out of sight | `avoid` fails the first time. You can have more than one. Ask by the last word in the rule | `# goal: avoid police No blue lights`, `winning("police")` |
| Keep them apart | `children` is a warning. Let one duck before the window, bring him back with `~ looks("santa2", "neutral")` | `# goal: avoid seen Keep them apart`, `... children 25`, `~ looks("santa2", "hide")` |
| Stop for the hat | No goal and no hint. Ask at the kerb. Give your flag a VAR and keep it | `~ stopped_for_hat = did("stopped-for-hat")` |
| A particular street event | Use the id from `content/setpieces.json`. The header puts it there for the fare. Change it on the way. The calendar takes over when they get out | `# setpiece: tram`, `~ cue("tram", false)`, `... signal-hole 20` |
| Take the wrong road, avoid one, go the long way | `via` takes them by a point, `scenic` rewards it. `street-` wants them on it, `near-` only wants a sight of it | `# goal: avoid street-russell-square Anywhere but there` |
| No line on the map | Knowledge all the way, whatever the driver picked | `# nav: off` |
| Bad driving | A minimum number of bumps. Other reactions can have their own knots as usual | `# goal: rough 3 Hit the lot`, `on_hard_brake` |
| Quiet driving | Highest estimated noise in the cab, in decibels. A horn or a knock will wake them | `# goal: quiet 70 Let him sleep` |
| A measured silence | No stretching. Put `#hold` on it if nothing may break in | `... exactly 44 #hold` |
| One thing on either shift | Ask about the half the **player** picked. Use a normal kept flag for a choice that's theirs either way | `day_shift()`, `month() == 6` |
| A street fare that must never come round again | Put this in a hail | `# once: yes` |

The things you can put in the back are `lamp`, `mattress`, `door`, `grey-kilt`, `rabbit-ears`, `cardboard-cab`, `dinosaur`, `covered-flower`, `corpse-flower`, `foil-blanket`, `bearskin`, `coffin`, `horse`, `snowman`, `snowman-small`, `snowman-melted`. The scarf follows the kept flag `laurie_scarf`.

Use `do`, `avoid`, `...`, `did("brake")` and `times("brake")` with any of these words.

- `mirror-up`, `mirror-down`, `lights-off`, `lights-on`, `heat-on`, `heat-off`, `taxi-on`, `taxi-off` ask about the switch **now**.
- `button`, `brass`, `sealed`, `horn`, `brake`, `bump`, `airborne`, `stop`, `savoy`, `left`, `right`, `red-light`, `wrong-way`, `speeding`, `near-miss`, `crash`, `taxi-lane`, `police`, `children`, `seen`, `together`, `hat`, `stopped-for-hat`, `tunnel`, `near-bank`, `street-strand`, `signal-...` count things that happened. After waiting for one, `did` tells you whether that wait got what it wanted. Otherwise it means at any time in this fare. The default wait is 15 seconds. Street signals need somebody in the street to send them.
- For a stop the driver knows about, use `... pull over`. For one they must think of themselves, use `... stopped`. The ordinary horn is H. The light on the roof is L.

**Walking pace takes a long time.** At 2½ mph the last 200 metres take three real minutes. If it is just the finish that matters, put the goal in the story as they come up to it. A speed in the header applies from the moment they get in. They allow extra time when they have asked you to go slowly.

### Left, please

Use the name of the **road they are to turn into**, written like a place. The first silence gives them about eight seconds' notice if it can. The second ends when they are in a new street, right or wrong. Crossing it doesn't count. They give up after 90 and 25 seconds unless you say otherwise.

```ink
... junction marchmont-street 60
Crystal: Left, please.
... turn marchmont-street 25
{ took("marchmont-street"):
    Crystal: There it is.
- else:
    Crystal: Lovely. A tour.
}
```

For the exam, give the driver the line. Tag just the right answer `#call`. Nobody sees the tag. Write the help yourself on the other answers, including the silent one. `called()` is the number they got right without help. It counts answers, even if the driver then went the wrong way.

```ink
... junction strand
* Left into the Strand. #call
    Crystal: Go on.
* Right.
    Crystal: Other left.
* ... #6s
    Crystal: Left by the lights.
- ... turn strand
```

`gentle()` means they took the tunnel without a knock, a hard turn, a hard brake or going over twenty. It needs at least a second in the tunnel. If you know the mouths better than the map does, bracket that stretch with `~ tunnel(true)` and `~ tunnel(false)`. Read both results at the kerb. Every answer needs a way home.

### The half you missed

```ink
# keeps: theo_meter
# off: theo_meter = "off"
VAR theo_meter = "off"
```

One `off` row per choice Terry makes. Use words in straight double quotes, a number, `true` or `false`, the same sort as the VAR. These values come in before the changeover. A choice on **both** shifts belongs to the player. Leave off the `off` row. For a hail use one month and one half in `# when`. Terry gets the hail if the driver never stops for it, even on their own shift. For a hut choice use one month and `# shift`.

A changeover is a file in `content/hut/`. Give it `# title`, `# passengers`, `# months: mar` and `# changeover: night` for the three fares missed by somebody who worked **days**. No `# shift` on this one. Make one for each half, every month. Terry until October, just `~ sound("kettle")`, a silence and `-> END` in November, Yusuf in December. The changeover comes first. The other scenes follow in order.

For a hut scene on only one half, give the month and `# shift: night` or `# shift: day`. September brings both shifts to Sunday evening, October to Sunday at five, November to eleven at night. Put `# time: 23:05` on a scene to set its clock. `clock()` reads the time in the room. `day_shift()` still tells you which shift they worked.

**December has two sittings.** A plain `# months: dec` scene comes at eight in the morning before work. When the last one ends they drive the shift they picked. Yusuf's changeover and the finale are after work. Give any other scene after midnight a time, for instance `# time: 00:15`.

### One last fare

Use `# shift: both` in the shared slot. Put `# next: after-the-bollards` in the first file and start `after-the-bollards.ink` at its dropoff, same month and order. Give both files their own minutes, `arriving` and `kerb`. At the first kerb they stay in. The game saves there. One meter, one tip, one receipt. Keep flags in the usual way and declare their VARs again in part two. The missed half has happened by the time they get in. `play` and `walk` on the first file go through the second too.

On Run 321, put `# taxi: on` at the top for the hands going up along the road. As the posts come out, give it `~ cue("sutton", true)`. As each of the others waves you through, clear the road with `~ cue("shaftesbury", false)` and the same for `alan`, `nurse` and `gate`. Give them a way through even if they have got every turn wrong.

For the last page use a December hut scene with `# finale: yes`. Give the driver three answers and silence. In the four arms put `~ where_to("home")`, `~ where_to("drive")`, `~ where_to("again")`, `~ where_to("silence")`. The first Cruise fare is a ride with `# epilogue: yes`, January at 20:05. It takes no slot in the year.

## Lines

```ink
Crystal: That's my ear. You've had me draw on my ear. #shout
Dad: We've got it, thank you, love. #phone
Crystal: His arse keeps in touch. #laugh #clean His backside keeps in touch.
Crystal: I never said— #angry
Dad: You did. #phone
```

- **One line, one row, always a name in front:** the person's id, in any case, spaces for hyphens (`big-reet` is `Big Reet:`). The player sees the name in their file.
- **Short.** 26 words at most, under 14 is better. They are read by somebody driving.
- **How it is said:** `#happy #laugh #sad #cry #angry #scared #flirt #drunk #high #tired #smug #shocked #whisper #shout #sick #asleep`. Only when an actor would get it wrong without. Two if you must: the first is the face, the second colours it (`#angry #drunk`).
- **Where from:** `#phone`, `#radio`, or `#outside` for somebody on the pavement talking through the window. `Radio:` and `Phone:` work as names for voices we never meet. `Narrator:` is a caption nobody says; try not to need it.
- **`#clean`** and then the whole line again without the name, for people who turn swearing off. Optional: without one, the word is bleeped.
- **`#spoken`** and then the words, when what we hear is not what we read: another language.
- **`#hold`:** nothing may cut this line off, or come between it and the next one. Once or twice a ride. For a pause in the middle of a joke, put it on the line before and on the silence.
- **`#again`:** a line you say more than once on purpose. Without it, a line that comes round again is skipped.
- **A dash at the end** means the next person cuts in: no gap at all. `—`, `--` and `-` all work. Put it before the tags.
- No stage directions in brackets: they get read out. A noise is a sound (below).
- The driver never speaks a line. They talk through answers, and nobody calls them he or she.

## Silence

A row that starts with three dots is quiet. Use it more than feels safe.

```ink
...                         // a breath
... 20                      // about twenty seconds: 8 on a short road, 48 on a long one. After "kerb", exactly 20
... near waterloo-bridge    // until we are by it, or it is clear we will not be
... 60%                     // until that much of the road is behind us. A breath if it already is
... 60% 75                  // the same, but give up after 75 seconds: a set-up should not wait four minutes for its joke in a jam
... stopped                 // until the cab next stops, for what they can only say at a red light. 30 seconds at most
... pull over               // the same, but the driver is told to stop. 25 seconds at most
... at bank                 // until the cab has pulled up there. Needs "# via: bank"
... 20 #hold                // nothing may break this one: no landmarks, no small talk
Shaz: ... 5 #shocked        // what her face is doing meanwhile
```

Put a number after any of them to wait longer or give up sooner: `... stopped 60`.

A queue is nobody's fault. While the cab stands still, the time does not count for `near`, `last`, `60%` and `junction`. For `turn`, and for anything that takes a moving cab (`street-strand`, `bump`), the first 45 seconds of standing do not count. A `savoy` can be done from standing: there it is the first 10. While they wait for something that can be done here and now (`savoy`, `horn`, a switch), neither `lull` nor `on_stuck` comes in between.

**Every silence ends by itself, whether or not the thing happened.** So ask before a line that depends on it:

```ink
... near waterloo-bridge
{
- near("waterloo-bridge"):
  Crystal: Best view in London, this.
- been_past("waterloo-bridge"):        // they talked right over it
  Crystal: That was my bridge, back there.
- else:                                // they went another way
  Crystal: You've missed my bridge.
}
```

The game knows you are waiting for that bridge, and will not stretch the silences before it so far that they sail over it.

## Answers

```ink
* Go on. Say something to him.
  Crystal: Good evening, sir. #scared
* [Turn the radio off.]
  Crystal: Thank you. #whisper
* ... #10s
  Crystal: No, you're right. What would I say? #sad
- Crystal: He never hangs up.
```

- `*` is something the driver says out loud. In `[square brackets]` it is something they do. Two or three, never more than four, 60 characters at most.
- **`* ...` is saying nothing, and every set needs one.** It is what happens when the time runs out, so make it a real answer. They get about eight seconds; `#10s` on that row asks for ten.
- **`-` is where the ways come back together.** Without it, everything below belongs to the last answer and the others stop dead.
- An answer is plain words: no `{ }` inside it, no name in front.
- Indenting is only for your eyes. A question inside an answer takes two stars, `* *`, and comes back with two dashes, `- -`.
- An answer only some drivers get: `* { crystal_met } You were in here last month.`
- If a scene can come round twice, use `+` instead of `*` for every answer in it, `+ ...` too.
- Each answer changes something, even if only the next line.

## Asking about the drive

```ink
{ late(): Crystal: They'll be clapping the landlord. }
{ late(): Crystal: We're late. | Crystal: We're all right. }
{ smooth():
  Crystal: Two matching eyes. #happy
  ~ tip(8, "two matching eyes")
- else:
  Crystal: One's been in a fight.
}
{ bumps() > 3 and not late(): Crystal: You're a menace, but a punctual one. }
```

| | |
|---|---|
| `time_for(8)` | Is there road to spare for 8 more seconds of talk, on top of everything the story still needs? Put spare, lovely bits inside it. **This is how a ride fits any drive** |
| `late()` | Past the `arrive-by`. Without one: half as long again as it should have taken |
| `smooth()` | The whole ride so far is above your `smooth` goal (0.65 without one) |
| `rough()` | Something rough happened in the last half minute. Both can be no |
| `lost()` `stuck()` `stopped()` | Going the wrong way for a while; standing for 20 seconds in traffic; standing still |
| `near("big-ben")` `been_past("big-ben")` `on_road("Strand")` | Beside it now; already gone by; on that street |
| `aboard("terry")` | In the cab at the moment |
| `winning("follow")` | That goal is going well |
| `beating_satnav()` | At this rate, there sooner than the sat-nav said |
| `raining()` `snowing()` `foggy()` `hot()` `dark()` `satnav()` | As it says. `satnav()` is whether they are using it |
| **Numbers:** `bumps()` `crashes()` `mph()` `minutes_left()` `progress()` `fare()` `month()` | Compare them: `mph() > 30`. Progress is 0 to 100, fare is pounds on the meter |

- A question is asked when the story gets to its row. Two rows apart you may get two answers. If they must agree, keep the first: `~ was_late = late()`.
- A plain name with no brackets is a flag, or a knot: `{ speaker: ... }` is "we have got as far as `speaker`".
- A question for the driver cannot go inside `{ }`. Give it a knot: `{ time_for(40): -> the_roof }`, and come back at the end of it.

## Letting the drive butt in

A knot with one of these names is played by the game when it happens. Then the story goes on from where it was. Never go to one yourself, and end it with `-> DONE`.

| | |
|---|---|
| `on_bump` `on_hard_brake` `on_hard_corner` `on_near_miss` `on_crash` | Sudden: cuts them off in the middle of a word |
| `on_late` `on_lost` `on_wrong_way` `on_stuck` `on_red_light` `on_speeding` `on_airborne` | Going to be late; going away from it; up a one-way street; 20 seconds without moving, and again every 45 for as long as it lasts, so give it a list; jumped a light; a speed camera; all four wheels off the ground |
| `on_left` `on_right` `on_stop` `on_savoy` `on_smooth` | Turned a corner; came to a halt; spun round on the spot; a minute of lovely driving |
| `on_thunder` | A clap of it |
| `on_near_big_ben` `on_street_old_compton_street` | As you pass: the place's id or the street's name, with underscores. St Martin's Lane is `on_street_st_martins_lane` |
| `resume` | After a sudden one, back to the story: "Anyway." |
| `lull` | Small talk for when the road is longer than the story |
| `gives_up` | The driver is hopeless and they have had enough |

- Only sudden ones cut in. The rest wait for a gap: a silence of yours (unless it is `#hold`) or a pause between two lines. If no gap comes in time they are dropped. Leave one out and nobody reacts.
- Nobody gets in between an answer and its reply, whether it was words, a turn or a switch, even with a silence of up to 6 there, nor into a silence of 1 or 2. Those need no `#hold`.
- A line is cut off once at most, one of five words or fewer never, and any line only in its first half: then it is said again. Later than that the remark waits for the end of it, so nobody hears a punchline twice. A whole scrape along a wall gets one remark, and one more if it gets worse.
- One line needs nothing round it, because no line is said twice. For several goes use a list, as `on_hard_brake` does in the example.
- A question, a silence or a face (`Shaz: ... 2 #shocked`) is allowed in one. A crash cuts off small talk too.
- A line or two that would make sense at any moment. With several people, somebody may be out of the cab: `{ aboard("terry"): ... }`. Put nothing important here: many players will never hear it.
- Told to get out, they break off and say `gives_up` while they do. It has to fit that, too.
- In a ride in two halves (`# next`, and its second half) nobody is thrown out and nobody gives up: `gives_up` is only heard by `play` and `walk`.
- After `gives_up` they get out wherever the cab next stops. `kerb` still plays there, unless the story was still waiting to get to a stop on the way: then it ends where it is. They pay the meter and no tip, and the flags are kept as they stand.
- A joke about something that has not happened yet is the commonest slip: ask whether we have got that far, `{ eyeliner: ... }`. The game reads one line ahead, so a knot counts as reached while the line before it is still being said: start the knot after an answer or a silence.
- A `~` row in one runs every time, even when its line has been used up. Put both in `{ once: }`.

## Making things happen

On a row of its own:

| | |
|---|---|
| `~ tip(5, "kept your mouth shut")` | Pounds on top of the ordinary tip, and why. Shown on the receipt, after they have gone. Minus takes away |
| `~ no_charge("you waved it away")` | Nobody pays, and why |
| `~ runner()` | They go without paying. After `kerb`, last thing before `-> END` |
| `~ leaves("a jar with an ear in it")` | Found on the back seat afterwards |
| `~ mess(2)` | To clean up: 1 crumbs, 2 mud, 3 you will want gloves |
| `~ reroute("tower-bridge")` | The drop-off is there from now on. Write the line that says so yourself, just before. If the story then waits `... at tower-bridge`, it is a detour instead: afterwards the drop-off is where it was |
| `~ reroute("here")` | "Just here's fine." The cab's next stop is the end |
| `~ gets_out("terry")` `~ gets_in("terry")` | Leaves or joins, for the mirror. Do it when the cab is standing: after `... at` or `... stopped`, or at the kerb. An empty cab is fine: the ride goes on until `-> END` |
| `~ goal("follow van Follow that van")` `~ no_goal("follow")` | Something new to drive for; never mind |
| `~ sound("phone-buzz")` | A noise, once. One that nobody has made yet is silent and shows only as words: add it in `src/audio/words.ts`. The name is also its subtitle, so make it say what we hear and where from. The story does not wait: follow it with a silence. `npm run story -- sounds` lists the ones in use |
| `~ sound_on("rain-on-the-roof")` `~ sound_off("rain-on-the-roof")` | One that goes on |
| `~ looks("crystal", "one eye done")` | Something about them changes in the mirror. Only what somebody has drawn (`src/view/people/cast.ts`) |
| `~ change_weather("snow")` | Rarely |

## A stop on the way

```ink
# via: bank
...
Crystal: We're picking up Terry.
... at bank                          // the sat-nav goes there; the story waits until the cab has pulled up
~ gets_in("terry")
Terry: Shove up.
```

**The cab is held there until everybody who is going to get in or out has done it.** You do not have to say so: the game counts your `gets_in` and `gets_out`. If everybody is out, it waits until somebody is back in, and silences last exactly as long as you wrote. A stop where nobody moves holds nobody: they can drive on.

## Remembering

```ink
# keeps: crystal_goodnight, crystal_glazing

VAR crystal_goodnight = "nobody said"   // "told", "kettle" or "nobody said"
VAR crystal_glazing = false             // true if she tried to sell her father double glazing
...
~ crystal_goodnight = "told"
...
{ crystal_glazing: Dad: Double glazing. #phone #laugh }
{ crystal_goodnight == "told": Crystal: You told me what he said. }
```

- Yes/no flags are asked by name. Flags that hold a word need `==`: asked by name alone, any word counts as yes. `needs` only takes yes/no flags.
- A later ride gets the flag by having the same `VAR` row at the top. If it changes it, it lists it in `keeps` too.
- Start the name with the person it is about, write its values in a note, and **give it a starting value that is true even if nobody ever plays this ride**, because they may not.
- A `VAR` you do not keep is forgotten when they get out.
- For Mr Prewitt: a flag called `run321_` and a place, such as `run321_meard_street`, set to `true`, puts that turn on the map of Run 321.
- `returned_pocket_dial` (your ride's name) is set by the game if the driver hands in what was left behind.

## People

```json
{
  "id": "crystal",
  "name": "Crystal Pallas",
  "age": 46,
  "look": "Drag queen, six foot two in the heels, broad shoulders. Half a face of stage make-up, wig cap, enormous fake fur over a sequin dress, trainers for the cab.",
  "voice": "South London, Penge. Warm baritone with gravel from smoke machines. Quick and dry, lands a joke and moves on. Goes very quiet and plain when something is true.",
  "colour": "#f2a7c8",
  "bio": "Chris to the family, Crystal to everyone else. Told Dad nine years ago and has not had a conversation with him since."
}
```

- `look` is for the artists and `voice` for whoever records them, so be exact. `colour` is the subtitle colour. `bio` is what is true and never said.
- **Many people are drawn already.** `npm run story -- people` lists them. Give your file the same id and they turn up as themselves; anyone else gets a stranger's face.
- Anybody with a name needs a file, even if we only hear them, even if they never speak. If one is there already, use it as it is.

## Street fares

Small ones, between the stories: `content/hails/<name>.ink`. Same Ink, no `arriving`, and a short header:

```ink
# title: Not his Uber
# passengers: malik
# to: station, club                  // kinds of place, or exact ones. The game picks one a couple of minutes away
# from: theatre                      // optional: only outside one of these
# when: night, rain                  // optional: when they turn up
# weight: 2                          // optional: turns up twice as often as the rest
```

- **Kinds of place:** street, station, pub, restaurant, club, hotel, theatre, museum, landmark, market, park, bridge, hospital, court, shop. `street` is nearly always near; the others only come up when there is one close by. For anything else name it: a street, or a door in `content/places.json`.
- **`when`:** `day` `night`, `rush` (7 to 10, 16 to 19), `late` (23 to 5), `weekend` (from Friday evening), months such as `jan`, and weather. Two of a sort is either: `jan, feb`. Two different sorts is both: `jan, night` is only at night in January.
- `about`, `cast`, `needs`, `keeps`, `goal` and `minutes` work as in a ride. So a face can come back: keep a flag, and ask for it in their other fare.
- Six to fourteen lines heard, one idea, a last line at the `kerb`. Nobody is met twice in an evening, but they come round again in other months, so give them different ways through: `{ shuffle: }` lists, answers, `{ raining(): }`.
- The game picks where they go, so do not name it, or ask: `{ going_to("station"): ... }`.
- Two minutes on an empty road can be six in a jam. Use `... 60% 75` for the gaps, and a `lull`.

More than a hundred are written. Read `content/hails/fourth-row.ink`, `party-of-two.ink` and `glass-of-water.ink` for how much fits.

## Scenes at the hut

`content/hut/<name>.ink`. No road, so no `arriving`, no `kerb`, nothing butts in, and only plain silences. Header: `title`, `passengers`, and optionally `doing: On the hatch. Knows already` (what we see them at before we sit down), `months: jan, feb`, `time`, `shift`, `order`, `needs`, `keeps`. See `content/hut/colins-mug.ink`. The changeover plays on the way in. The others wait until the player sits down with them, or never does: then the scene is told with silence for every answer, so silence has to leave good flags behind.

## What makes one good

1. **They turn.** Who gets out is not who we thought got in.
2. **The driving is in it.** Why is this in a moving cab and not a pub? A brush by an eye, a clock, a bridge they need to see.
3. **The driver knows something, or decides something.** Best of all something the passenger does not know.
4. **People do not explain themselves.** Cut the line that says what it means, and do not say the last line early.
5. **Jokes belong to someone.** If another passenger could say it, it is not good enough yet.
6. **One real London thing** we could not have guessed: a street, a smell, a job.
7. **Leave room.** 60 to 70 spoken words for each minute of road, on any one way through. A 4-minute ride is about 27 lines heard and 50 written.

Then `play` it three times: answering everything, `--say nothing`, and `--drive rough`. All three should feel meant.

## Traps

- To *say* one of `# { } | [ ] ~ < >`, put a backslash in front: `\#1`. Two slashes cannot be said at all.
- A line is never built from pieces (`Crystal: Two { smooth(): good | bad } eyes.`): it could not be recorded. Write both lines out.
- A `~` row cannot go in a one-row `{ }`. Open it out, as in "Asking about the drive".
- Knots and flags are `lower_case`; places and people are `like-this`. The names in the tables are taken: no knot or flag can be called `lost`, `late` or `stopped`.
- `near("old-compton-street")` is anywhere along it, and a bridge counts from underneath too.
- Type three full stops and straight quotes. Turn off smart punctuation.
- You never write line ids. Each line gets one from its words, so changing a line means recording that one again and no other.
