# title: Run 321
# about: The other side of the bollards. Everybody in London does the one thing they never do, and then it goes dark, and then a noise.
# month: 12
# shift: both
# order: 3
# time: 23:30
# passengers: prewitt, laurie
# cast: Nigel = nigel-bus-lane, Girl = pilates-girl, Sergeant = shaftesbury-sergeant, Man = suitcase-man, Dad = crystal-dad
# pickup: glass-theatre
# via: maisies-door, stage-door, adam-street, york-buildings, lower-robert-street
# dropoff: hut
# weather: snow
# minutes: 9
# nav: off
# goal: scenic maisies-door Shake hands with the door
# goal: scenic stage-door Fagin has gone home without his scarf
# goal: do tunnel And then it goes dark
# goal: do brass And then a noise. A very big noise
# keeps: arthur_has

// The last night, second half. One file for both shifts.
// Up to the padlock it is quick and crowded, and everybody does the one thing they never do. Then the lights go out and there is nobody.
// The dark is a telephone call. On New Year's Eve, 1979, he rang and could not speak, and Laurie said, "Where are you, love?" It is the only "love" tonight.
// "Hello" is what he had on his card. Then there is a silence where he always used to mention the bridge. He cannot speak. Nobody may fill it.
// "You may stop here. Nobody comes." and the cough are from the first time as well. Joy has told us about both. So has the drip: it has been there all year.
// Laurie has been sitting on that laugh since the bookshop. It is the first real one in front of him for more than a year.
// "It's you." Mr Prewitt says "it is" to everybody else. Do not whisper it.
// The silences marked "exactly" are exact, and nothing goes in them, least of all another drip. There is one where he cannot speak, and one that proves his point.
// He sits on the ears. Once he has got his breath back, so have they.
// How long he has after that is up to the driving. None of the three is the wrong one. Play them all as good news.
// At the river nobody looks. They do it by admiring a boat.
// "alan" and "signal-alan" are only names. What stands across Great Newport Street is a white council van with an amber lamp, and nobody in it.

VAR arthur_has = "never quite"    // "nine minutes", "as far as the light" or "never quite": how long he had, once he knew
VAR arthur_badge = false          // he has a pink one on, from the bookshop
VAR arthur_minute = false         // you told Imogen he needs a minute, in January
VAR doreen_let_off = true         // you stopped at every crossing for her, in March
VAR vic_knows = true              // he has been told who bought the kitten
VAR teach_lights = false          // an evening a month, since April, helping Imogen teach the lights to look
VAR jubilee_found = false         // the other mug came out of the river in November
VAR win_minute = false            // the woman who looks after the clock owes you one
VAR helped = false                // this ride only: somebody has had to help the driver with this one
VAR waits = 0                     // this ride only: how many times we have looked out for the next thing, 25 seconds at a go
VAR peeks = 0                     // this ride only: the same for a door, a few seconds at a go
VAR avenue = 0                    // this ride only: how many times we had been on Shaftesbury Avenue before Greek Street
VAR sent_back = false             // this ride only: we got to the river without having been in the dark
VAR strayed = false               // this ride only: the game has sent us on, and forgotten the doors after the next one. They have to be asked for again

// The barriers are real: the cab cannot get by until the row that says cue(..., false). So a scene at a barrier begins when the cab is there,
// and not before. If they find a way round one, it is behind them, and the story goes on to where they are.
// If they pull up short of one and sit there, whoever is guarding it comes over after a bit.
// Some rows ask about a road that we have always been down. That is for the readers in "check", who would skip the scene nine times out of ten.
// However long the road has taken, nothing is over until we have been: not the van, not the crowd, not the arms in the air, and not the dark clock.
~ cue("snow", true)
~ cue("quiet", true)
~ cue("hazards", true)
~ cue("sutton", true)
~ cue("shaftesbury", true)
~ cue("sergeant", true)
~ cue("alan", true)
~ cue("nurse", true)
~ cue("constable", true)
~ cue("gate", true)
~ cue("padlock", true)
~ cue("hail-soho", true)
~ cue("hail-stage", true)
~ cue("hail-gate", true)
~ cue("hail-river", true)
~ cue("blackout", true)
~ cue("stopped", true)
~ cue("crowd-river", true)
~ cue("river", true)
~ cue("tea", true)
~ cue("tea-east", true)
~ cue("brass", false)             // sealed until he has counted: they only get the one go at it
Prewitt: As I was saying. Right, Sutton Row.
... 1
* Left Soho Square, forward Greek Street. #call
  Prewitt: Carry on. #again
* It doesn't go through, sir.
  ~ helped = true
  Prewitt: It went through last night.
* ... #6s
  ~ helped = true
- { helped:
  Nigel: It's left at the end. Soho Square's one way. #outside
  Prewitt: One sees why they gave him the clipboard.
}
~ helped = false
~ goal("do street-greek-street Left Soho Square, forward Greek Street")
-> through

=== through ===
{ not took("sutton-row"):
  ... street-sutton-row 25
}
{ not took("sutton-row") and not took("soho-square"): -> the_long_way_round }
Venetia: That's a dead end! #outside #shout
Prewitt: It goes through.
~ sound("somebody-turning-right-round-in-his-seat-to-look")
... 1
Laurie: So it does.
{ not on_road("Greek Street"): -> do_come_again }
-> the_door

=== do_come_again ===
{ arthur_minute: Venetia: Derek says there's no hurry. #outside }
Venetia: Do come again! #outside
-> the_door

=== the_long_way_round ===
Prewitt: It was open, driver. He had put up a sign.
-> the_door

=== the_door ===
{
- took("soho-square") or took("greek-street"):
  -> by_that_door
- (took("charing-cross-road") and (times("signal-alan") > 0 or times("signal-nurse") > 0)) or waits > 29:
  -> eight_oclock_line
}
~ waits = waits + 1
... street-soho-square 25
-> the_door

=== by_that_door ===
~ waits = 0
~ avenue = times("street-shaftesbury-avenue")
Laurie: There's a door in Greek Street, driver. We shan't be a minute.
-> that_door

=== that_door ===
... at maisies-door 10 #hold
{
- (took("greek-street") and times("street-shaftesbury-avenue") > avenue) or peeks > 18:
  -> well_write
- on_road("Greek Street") and stopped():
  -> just_passing
}
~ peeks = peeks + 1
-> that_door

=== well_write ===
Prewitt: That was the door. One shakes hands with it.
Laurie: We'll write to it.
-> eight_oclock_line

=== just_passing ===
... at maisies-door 3 #hold
Prewitt: One does not knock.
~ gets_out("prewitt")
~ gets_out("laurie")
... 2
~ sound("two-people-reaching-for-one-brass-hand")
Prewitt: How do you do. #outside
... 2
Laurie: That's me. The door's the cold one. #outside
... 1
Prewitt: I beg your pardon. #outside
~ sound("a-door-opening-on-somebody-elses-party")
Girl: Hi! Are you here for the party? It's just up the stairs? #outside
Prewitt: No, thank you. We were just passing. #outside
... 2
~ gets_in("laurie")
~ gets_in("prewitt")
~ sound("cab-door-shuts")
-> eight_oclock_line

=== eight_oclock_line ===
~ waits = 0
~ no_goal("street-greek-street")
... 1
* Left Shaftesbury Avenue, right Charing Cross Road. #call
  Prewitt: Carry on. #again
* Left, and down by Bow Street.
  ~ helped = true
  Prewitt: I am known there.
* ... #8s
  ~ helped = true
- { helped and just_passing:
  Girl: And left. And hold. And right. And release! #outside
  Prewitt: Who is that young woman talking to?
  Laurie: Everybody, I think.
}
{ helped and not just_passing:
  Laurie: Ah— Shaftesbury!
  Prewitt: Bless you. #again
}
~ helped = false
~ goal("do signal-shaftesbury Left Shaftesbury Avenue, right Charing Cross Road")
-> to_the_sergeant

=== to_the_sergeant ===
{
- times("signal-shaftesbury") > 0:
  -> the_sergeant
- stopped() and waits > 1 and (on_road("Greek Street") or on_road("Shaftesbury Avenue")):
  -> the_sergeant
- times("signal-alan") + times("signal-nurse") + times("signal-gate") > 0 or took("st-martins-lane") or waits > 11:
  -> round_the_sergeant
}
~ waits = waits + 1
... signal-shaftesbury 25
-> to_the_sergeant

=== round_the_sergeant ===
Laurie: That road was shut. There was a sergeant.
Prewitt: One is not examined in sergeants.
-> newport

=== the_sergeant ===
... stopped 12
~ sound("a-stopwatch-stopping")
Sergeant: No. #outside
... 1
Sergeant: I've been here since two, driver. I've had every emergency there is. One of them was a kebab. #outside
-> stoppages

=== stoppages ===
Gerald: Stoppages in the Streets, officer! #outside #shout
Gerald: You are directed by order of the House to keep the passages free! #outside #shout
Laurie: Who's that?
Prewitt: Father Christmas.
Sergeant: No, your lordship. #outside
Gerald: Has it lapsed? #outside
Sergeant: No, your lordship. It's just no. #outside
... 2
Sergeant: And I'll tell you what I told him, driver, it's— #outside
Sergeant: ... exactly 3 #sick
Sergeant: What is that? #outside #sick
* It was a plant.
  Sergeant: When? #outside #sick
* You stop noticing it.
  Sergeant: Do you? #outside #sick
* ... #6s
  Sergeant: No. Don't tell me. #outside #sick
- Sergeant: Go on. Go. Go on. Go! #outside #sick
~ cue("shaftesbury", false)
~ sound("a-steel-barrier-being-dragged-away-very-fast")
Gerald: You see? #outside
Daphne: Did we win? #outside
... exactly 3 #hold
Gerald: We won. #outside
~ sound("a-stopwatch-starting")
... 2
Laurie: Was that the ears?
-> newport

=== newport ===
~ no_goal("signal-shaftesbury")
~ cue("shaftesbury", false)
~ waits = 0
... 1
* Left Great Newport, right Upper St Martin's Lane. #call
  Prewitt: Carry on. #again
* Forward, Trafalgar Square.
  ~ helped = true
  Prewitt: Past the whole of the Metropolitan Police?
* ... #8s
  ~ helped = true
- { helped and stoppages:
  Gerald: Left, Great Newport Street! By order of the House! #outside #shout
  Prewitt: He was not asked.
}
{ helped and not stoppages:
  Laurie: Ah— Newport!
  Prewitt: Bless you. #again
}
~ helped = false
~ goal("do signal-alan Left Great Newport, right Upper St Martin's Lane")
... 3
Laurie: And stop at the stage door, driver. I've something to give back.
{ strayed:
  ~ reroute("stage-door")
}
-> to_alan

=== to_alan ===
{
- times("signal-alan") > 0:
  -> hes_got_a_wheel
- times("signal-nurse") + times("signal-gate") > 0 or took("st-martins-lane") or waits > 11:
  -> round_alan
}
~ waits = waits + 1
... signal-alan 25
-> to_alan

=== round_alan ===
Laurie: There was a white van, back there. Somebody was shouting at it.
Prewitt: One hopes that it passed.
-> returned

=== hes_got_a_wheel ===
... stopped 12
~ sound("a-stopwatch-stopping")
Leon: Van man's gone for a wee, Im. At nine. He's left the keys in. It's perfectly safe. #outside
Imogen: It isn't safe till I say so. I signed the form. #outside #tired
* You only have to hold the wheel, Imogen.
* ... #6s
  Leon: You only have to hold the wheel, Im. #outside
- Imogen: I haven't touched one for sixteen years. #outside
Leon: I know. I was there. #outside #hold
... exactly 5 #hold
-> forty_feet

=== forty_feet ===
~ sound("a-van-door-and-a-very-long-breath")
Imogen: Fuck. Fuck. Fuck. Fuck. #outside #cry #clean Flip. Flip. Flip. Flip.
Leon: Three miles an hour! I could have got out of the way of that! #outside #shout
Sol: You're doing very well, Ms Sarpong. There's a bin. #outside
Imogen: I can see the fucking bin! #outside #shout #clean I can see the blooming bin!
Prewitt: Is that Switchboard?
Sol: You're through, sir. #outside
Prewitt: You are sending them by the wrong bridge.
Sol: I'll tell the others, sir. #outside
~ sound("a-handbrake-going-on-as-hard-as-it-goes")
~ cue("alan", false)
Imogen: Is that it? Am I in? #outside #scared
Prewitt: Madam, that is a yard and a half from the—
Laurie: Arthur.
... exactly 2 #hold
Prewitt: You looked three times. One hardly ever sees that.
~ sound("a-stopwatch-starting")
-> returned

=== returned ===
~ no_goal("signal-alan")
~ cue("alan", false)
~ waits = 0
~ peeks = 0
{ not took("st-martins-lane"):
  ... street-st-martins-lane 40
}
{ not took("william-iv-street"): Laurie: That's him. In the mittens. }
-> in_the_mittens

=== in_the_mittens ===
... at stage-door 10 #hold
{
- (took("st-martins-lane") and took("william-iv-street")) or peeks > 12:
  -> one_goes_past
- stopped():
  -> one_scarf
}
~ peeks = peeks + 1
-> in_the_mittens

=== one_scarf ===
... at stage-door 3 #hold
~ gets_out("laurie")
... 1
Ivor: We're dark, there's nobody in, and I couldn't possibly— #outside
... 1
Ivor: Oh, dear heart. #outside
Laurie: One scarf, Ivor. #outside
~ sound("a-very-old-stock-book")
Ivor: "Scarf, yellow, Fagin's. At the cleaner's." Since 1979. #outside
... 2
Ivor: They've done a lovely job. #outside
~ sound("phone-buzzing-in-a-waistcoat")
... 2
Laurie: Aren't you going to answer that? #outside
Ivor: Answer what? #outside
~ gets_in("laurie")
~ sound("cab-door-shuts")
... 1
Prewitt: I thought that you had gone. #scared
Laurie: I was only over there.
-> left_at_the_nurse

=== one_goes_past ===
Laurie: That was Ivor. He had his hand out.
Prewitt: One goes past.
Laurie: I'll post it.
-> left_at_the_nurse

=== left_at_the_nurse ===
{ strayed:
  ~ reroute("lower-robert-street")
}
... 1
* Left at the nurse. #call
  Prewitt: Carry on. #again
* Straight on, by the church.
  ~ helped = true
  Prewitt: One could. One did not.
* ... #8s
  ~ helped = true
- { helped and one_scarf:
  Ivor: I couldn't possibly say. But it's left at the nurse. #outside #whisper
}
{ helped and not one_scarf:
  Laurie: Ah— nurse!
  Prewitt: Bless you. #again
}
~ helped = false
~ goal("do signal-nurse Left at the nurse")
... 4
Prewitt: What else have you in that bag?
Laurie: It's for after.
Prewitt: After what?
-> to_the_nurse

=== to_the_nurse ===
{
- times("signal-nurse") > 0 or waits > 7:
  -> whos_this
- stopped() and waits > 1 and (on_road("St Martin's Lane") or on_road("St Martin's Place") or on_road("William IV Street")):
  -> whos_this
- times("signal-gate") > 0:
  -> down_the_side
}
~ waits = waits + 1
... signal-nurse 25
-> to_the_nurse

=== whos_this ===
... stopped 12
~ sound("a-stopwatch-stopping")
Baird: Evening, sir. It's shut. #outside
~ sound("a-hand-being-taken-back")
Baird: And who's this, then? #outside #hold
... exactly 8 #hold
Prewitt: This is my lodger. #hold
... exactly 3 #hold
Baird: Aye? I've one of those at home. She never does the bins. #outside
... 1
Baird: Where are you away to? #outside
* Left Chandos, right Bedford Street, left Strand. #call
  Prewitt: Carry on. #again
* Right, Agar Street.
  ~ helped = true
  Baird: That's the station, driver. #outside
* ... #8s
  ~ helped = true
- { helped:
  Laurie: Ah— Chandos!
  Prewitt: Bless you. #again
}
~ helped = false
~ goal("do street-strand Left Chandos, right Bedford Street, left Strand")
~ goal("do street-john-adam-street Right Adam Street, right John Adam Street")
~ cue("nurse", false)
~ sound("a-barrier-lifting")
{ arthur_badge:
  Baird: On you go, sir. That's a good badge. #outside
  Prewitt: It was given to me. #scared
- else:
  Baird: On you go, sir. It's nice to see you out. #outside
  Prewitt: It is only for the evening. #scared
}
~ sound("a-stopwatch-starting")
... 3
Laurie: You've known me an hour, and you've lied to the police.
Prewitt: It was the first thing that came.
... 1
~ sound("somebody-trying-very-hard-not-to-laugh")
* Congratulations, Mr Beckford.
  Laurie: Don't. I'll start.
* ... #6s
  Laurie: Don't look at me, driver. I'll start.
- Prewitt: Start what?
Laurie: Drive.
~ sound("a-hand-being-put-back")
-> the_strand

=== the_strand ===
~ no_goal("signal-nurse")
~ cue("nurse", false)
~ waits = 0
{ not took("strand"):
  ... junction strand 60
}
~ no_goal("street-strand")
~ sound("eight-thousand-people-walking-home-down-the-middle-of-the-strand")
Doreen: Stand still, London! #outside #shout
~ sound("eight-thousand-people-standing-still")
... 2
{ not took("strand"): Doreen: I never did it this way round before. #outside }
{ doreen_let_off:
  ~ sound("a-pen-lid-coming-off")
  Doreen: Fourteenth of May, 2019. I said I'd look at you at Christmas. You're off. #outside
- else:
  Doreen: Twice, you've been through me. I'm only saying. #outside
}
{ not took("john-adam-street"): Doreen: That's right, gentlemen. Hold hands when you cross. #outside }
-> down_the_side

=== down_the_side ===
~ waits = 0
~ no_goal("signal-nurse")
~ no_goal("street-strand")
... 1
* Left York Buildings, left Lower Robert Street. #call
  Prewitt: Carry on. #again
* Back up to the Strand, and along.
  ~ helped = true
  Prewitt: There is a great deal of light in the Strand.
* ... #8s
  ~ helped = true
- { helped:
  Laurie: Ah— left! Left again! And mind your head!
  Prewitt: That was not a sneeze.
}
~ helped = false
~ no_goal("street-john-adam-street")
~ goal("do signal-gate Left York Buildings, left Lower Robert Street")
-> to_the_gate

=== to_the_gate ===
{
- near("hut") and not sent_back:
  -> not_yet
- times("signal-gate") > 0 or waits > 44:
  -> the_gate
- stopped() and waits > 1 and (on_road("Lower Robert Street") or on_road("York Buildings") or on_road("John Adam Street")):
  -> the_gate
}
~ waits = waits + 1
... signal-gate 25
-> to_the_gate

=== not_yet ===
~ sent_back = true
~ waits = 0
Prewitt: Not yet, driver. It has not gone dark.
~ reroute("lower-robert-street")
-> to_the_gate

// Under the building from here on. How they come down to the gate is what counts as gentle.
=== the_gate ===
~ tunnel(true)
... at lower-robert-street 12
~ sound("a-stopwatch-stopping")
{ clock() > 720: Laurie: They've shut it early. | Laurie: They've shut it. It's gone midnight, look. }
Prewitt: It has not struck.
{ win_minute:
  ~ sound("phone-buzz")
  Win: I'm stood on that minute you saved me. Look sharp. #phone
}
Vic: I'm retired, me. #outside #whisper
~ sound("somebody-whispering-to-a-padlock")
Vic: With respect. #outside #whisper
~ sound("a-padlock-falling-open")
~ cue("padlock", false)
Vic: It was like that when I got here. #outside #whisper
~ no_goal("signal-gate")
-> three_pound_eighty

=== three_pound_eighty ===
{ lost():
  ~ reroute("hut")
}
... 2
{
- day_shift():                    // whoever has been on days has only ever heard about him. He had better say who he is
  Vic: Charing Cross Road, sir, 1979. I had the suitcase. You had the kittens. #outside #whisper
- vic_knows:
  Vic: I been looking out for you, sir. Kittens. #outside #whisper
- else:
  Vic: It's steep, mind, and there's a bit of a— ...Kittens. #outside #whisper
}
Prewitt: In a boot.
Vic: One pound twenty, that calendar was. I owe you three pound eighty. #outside #whisper
Prewitt: I noticed.
Vic: And there's a glove. Left hand. #outside #whisper #hold
... exactly 3 #hold
Prewitt: Thank you. That hand is in use. #hold
... exactly 3 #hold
Vic: Gate's stuck. I'd give it a minute. #outside #whisper
... 1
Vic: Back up a bit and all. In the snow, it looks like somebody's left. #outside #whisper
~ sound("soft-shoes-going-a-little-way-off")
... moving 8
-> the_dark

// The gate is not stuck. It stays shut until somebody has coughed, so the cab cannot roll out into the street in the middle of the dark.
// Backing up is a joke of his from earlier tonight. It is also four minutes since we last moved, nearly, and people who have been parked for four minutes get out.
// Somebody who has turned round at the gate and gone is asked back, once. It has to be dark for this, and it is not dark in the Strand.
=== the_dark ===
{ not near("lower-robert-street") and not on_road("Lower Robert Street"):
  ~ sent_back = true
  Prewitt: Not yet, driver. It has not gone dark. #again
  ~ reroute("lower-robert-street")
  ... at lower-robert-street 90
}
... 2
Prewitt: You may stop here, driver. Nobody comes.
... pull over 20
Prewitt: Lights.
... lights-off 12
{ not did("lights-off"):
  Laurie: Never mind. Shut your eyes.
}
... mirror-up 8
Prewitt: Your ears, Mr Beckford.
Laurie: They don't turn off.
Prewitt: Then sit on them.
~ sound("a-pair-of-rabbit-ears-being-sat-on")
~ looks("laurie", "sitting on his ears")
{ not stopped():
  ... pull over 15 #hold
}
... exactly 9 #hold
Prewitt: Hello? #hold
... exactly 3 #hold
Laurie: Switchboard. #hold
... exactly 6 #hold
~ sound("a-drip-on-a-cab-roof")
... exactly 3 #hold
Laurie: Where are you, love? #hold
... exactly 4 #hold
Prewitt: Under a drip. #hold
... exactly 2 #hold
~ sound("a-drip-on-a-cab-roof")
... exactly 2 #hold
Prewitt: It is only on my side. #hold
... exactly 1 #hold
~ sound("a-laugh-like-a-tray-going-down-a-staircase")
... exactly 8 #hold
Prewitt: It's you. #hold
... exactly 5 #hold
Prewitt: The one who laughs. #hold
... exactly 4 #hold
~ looks("laurie", "lit up pink, on and off")
~ sound("a-pair-of-rabbit-ears-coming-back-on")
... exactly 3 #hold
{
- called() >= 8 and gentle():
  ~ arthur_has = "nine minutes"
  -> nine_minutes_of_it
- called() >= 8 or gentle():
  ~ arthur_has = "as far as the light"
  -> somebody_else
- else:
  ~ arthur_has = "never quite"
  -> older_than_you_sound
}

=== nine_minutes_of_it ===
Prewitt: Laurie. #hold
... exactly 5 #hold
Prewitt: What in God's name are those?
Laurie: You bought them. #laugh #cry
Prewitt: How much?
Laurie: A fiver.
Prewitt: A fiver? #shocked #hold
... exactly 5 #hold
Prewitt: You look tired. #hold
... exactly 3 #hold
Laurie: You've been out a lot. #hold
-> a_cough

=== somebody_else ===
Prewitt: I do beg your pardon. I took you for somebody else. #hold
... exactly 3 #hold
Laurie: I get that a lot. #hold
... exactly 2 #hold
Prewitt: He would have more sense than to buy those. #hold
-> a_cough

=== older_than_you_sound ===
Prewitt: You are a good deal older than you sound. #hold
... exactly 2 #hold
Laurie: So are you.
-> a_cough

=== a_cough ===
... exactly 5 #hold
~ sound("a-tall-man-coughing")
... exactly 1 #hold
Laurie: That's you, driver.
~ sound("an-iron-gate-that-was-never-stuck")
~ cue("gate", false)
Vic: It's pull, look. #outside #whisper
~ tunnel(false)
... lights-on 12
~ sound("a-stopwatch-starting")
{ sent_back:
  ~ reroute("hut")
}
{ not took("victoria-embankment"):             // nobody calls this bit, and there is no line on the map
  ~ goal("do street-victoria-embankment Left Savoy Place, left Embankment")
}
-> embankment

=== embankment ===
{ not took("savoy-place"):
  ... street-savoy-place 20
}
{ teach_lights:
  ~ sound("one-traffic-light-going-green")
  ... 1
  Laurie: Look. They're letting us through.
  Prewitt: There is nobody coming.
  Laurie: There's us.
- else:
  ~ sound("taxi-lights-clicking-on-all-along-the-river")
  Laurie: Every light on the rank, look.
  Prewitt: One of those is cardboard.
}
-> the_last_left

=== the_last_left ===
{ not took("victoria-embankment"):
  ... street-victoria-embankment 40
}
~ no_goal("street-victoria-embankment")
{ arthur_has == "nine minutes": -> he_has_it }
Prewitt: Left Savoy Place. Left Embankment. Left— #hold
Prewitt: ... exactly 4 #hold
* Left Temple Place. Set down on right. #call
  Prewitt: So that is where it goes.
* Take your time, sir.
  -> he_takes_it
* ... #12s
  -> he_takes_it
- -> they_saw_us

=== he_has_it ===
Prewitt: Left Savoy Place. Left Embankment. Left Temple Place. Set down on right. #hold
... 3 #hold
Laurie: Say that again. #hold
Prewitt: Once is sufficient.
-> they_saw_us

=== he_takes_it ===
... exactly 3 #hold
Laurie: Ah— Temple Place!
Prewitt: Bless you. #again
-> they_saw_us

=== they_saw_us ===
{ not took("temple-place"):
  ~ goal("do street-temple-place Left Temple Place. Set down on right")
}
... 4
Prewitt: Who are all these people?
Laurie: They saw us go by.
... 2
Prewitt: Did they say anything? #whisper
Laurie: Not one of them.
-> arriving

=== arriving ===
Prewitt: On the right, driver. Where the queue is.
-> kerb

=== kerb ===
~ no_goal("street-temple-place")
~ no_goal("street-victoria-embankment")
~ sound("a-great-many-people-keeping-their-voices-down")
~ gets_out("prewitt")
~ gets_out("laurie")
~ sound("the-exact-fare-being-counted-out-twice")
... 1
Joy: Mirror? #outside
* { did("mirror-up") } Up.
  ~ tip(5, "your mirror was up")
  Joy: Good. #outside
* { not did("mirror-up") } I didn't look, Joy.
  Joy: They've got to know you're not looking. #outside
* It was dark, Joy.
  Joy: It's always dark. That's no excuse. #outside
* ... #5s
  Joy: I never asked what you saw. #outside
- { arthur_has == "nine minutes":
  Prewitt: Good evening, Mrs Doyle. You went through nine red lights. #outside
  Joy: Eleven. #outside
  ... 1
}
Reet: That mug's yours. Mum said. #outside
{ jubilee_found: Reet: And that one's been in the river. I've washed it twice. #outside }
Dad: Cheese and pickle. Medium sliced. I owe you one. #outside
... 2
Prewitt: Is the sandwich part of the vehicle? #outside
Dad: It was last time. #outside
... 1
Dervla: I'm the other one. We changed the bridge. #outside
Prewitt: Not before time. #outside
... 1
Man: Excuse me. Is it next year? #outside
Reet: Not till Big Ben says so. He's got snow on his hands. #outside
~ sound("several-hundred-people-looking-up-at-a-dark-clock")
... 2
-> a_very_big_noise

=== a_very_big_noise ===
{ arthur_has == "nine minutes":
  Prewitt: There was a noise. I did not jump. #outside
  Laurie: You jumped a mile. You threw your tea in the river. #outside
  Prewitt: I was putting it down. #outside
- else:
  Prewitt: There was a noise, here. A very big noise. #outside
  Laurie: Did you jump? #outside
  Prewitt: One does not jump. #outside
}
~ sound("you-breaking-the-seal-on-the-brass-one")
... 1
Prewitt: Fifty minutes. #outside
... 2 #hold
Prewitt: Three. #outside #hold
... exactly 1 #hold
Prewitt: Two. #outside #hold
... exactly 1 #hold
~ cue("brass", true)
Prewitt: One. #outside #hold
{ times("brass") == 0:
  ... brass 10 #hold
}
{ times("brass") == 0:
  ~ no_goal("brass")
  Joy: Shift over. #outside
  ~ sound("ships-horn")
}
~ sound("an-old-man-jumping-clean-out-of-his-skin")
... 1 #hold
~ sound("a-mug-going-in-the-river")
... 1 #hold
~ sound("a-laugh-like-a-tray-going-down-a-staircase")
... 3 #hold
Reet: Everybody look at that boat. #outside
Reg: Handsome ship by here, look. #outside
Dervla: I was chained to one of those. #outside
Ambrose: She looks very peaceful. #outside
... 1
Joy: Quieter. #outside
... 1
Wilf: Lovely boat. #outside #whisper
Sidney: It's behind you, Wilf. #outside #whisper
... 1
~ sound("the-ship-answering")
... 2
~ sound("forty-taxi-horns")
... 2
~ sound("every-ship-from-vauxhall-to-the-tower")
... 4
{
- arthur_has == "nine minutes":
  Prewitt: Your top button is undone. #outside
  Laurie: It's always the top one. #outside
  ~ sound("one-button")
- arthur_has == "never quite":
  Prewitt: Might I telephone you? #outside
  ... 3
  Laurie: You'd better. Ten past eleven. I'll be up. #outside
  ~ sound("a-pencil-on-a-card")
- else:
  Prewitt: I believe one lets go now. #outside
  Laurie: After you. #outside
}
... 4
~ cue("blackout", false)
~ cue("stopped", false)
~ sound("big-ben-striking-twelve-in-his-own-time")
... 6 #hold
{ arthur_has == "nine minutes":
  Prewitt: Have you been waiting long? #outside #hold
  ... 3 #hold
  Laurie: No. Not long. #outside #hold
  ... 2 #hold
}
Iggy: E flat. #outside
... 1 #hold
Crystal: You what? #outside #shocked
Wilf: That's the one I hit! #outside
... 1
{ jubilee_found:
  Reet: That's only just come out of there! #outside #shout
- else:
  Joy: That's two he owes you, Rita. #outside
}
~ leaves("an umbrella. A.P., so you'll stop leaving them in cabs. L.B.")
-> END

// ---- When the drive butts in. Never in the dark: every silence down there is held.

=== on_hard_brake ===
{ aboard("laurie") and aboard("prewitt") and not the_gate:
  { once:
    - Laurie: Don't. I'm holding a great deal in.
    - Prewitt: There is snow, driver. One assumed that you had seen it.
  }
}
-> DONE

=== on_bump ===
{ aboard("prewitt") and aboard("laurie") and not the_gate:
  { once:
    - Prewitt: Kerb. It is a common error.
    - Laurie: That's my good knee gone as well.
  }
}
-> DONE

=== on_crash ===
{ aboard("prewitt") and aboard("laurie") and (not the_gate or embankment):
  { once:
    - Prewitt: I shall need another sheet.
    - Laurie: Is that coming with us?
  }
}
-> DONE

=== on_red_light ===
{ aboard("prewitt") and (not the_gate or embankment):
  { once:
    - Prewitt: I had something in my eye, driver.
  }
}
-> DONE

=== on_speeding ===
{ aboard("laurie") and (not the_gate or embankment):
  { once:
    - Laurie: What's the hurry? They can't start without us.
  }
}
-> DONE

// As in the first half: whatever happens, nobody has had enough tonight. It starts their patience again.
// They only remark on it once the next thing has been a long time coming. With every other road shut, it is the sat-nav that is lost.
=== on_lost ===
{
- aboard("prewitt") and aboard("laurie") and not the_strand and waits > 2:
  { once:
    - Prewitt: I have put a question mark, driver.
  }
- the_strand and not the_dark and waits > 2:
  { once:
    - Laurie: It's off the Strand. Everything's off the Strand.
  }
}
{
- not eight_oclock_line:
  ~ strayed = true
  ~ reroute("maisies-door")
- not left_at_the_nurse:
  ~ strayed = true
  ~ reroute("stage-door")
- not the_dark:
  ~ reroute("lower-robert-street")
- else:
  ~ reroute("hut")
}
-> DONE

=== resume ===
{ aboard("prewitt") and not the_dark: Prewitt: Carry on. #again }
-> DONE

=== lull ===
{ aboard("laurie") and aboard("prewitt") and not the_gate:
  { once:
    - Prewitt: You are flashing, Mr Beckford.
      Laurie: At my age.
    - Laurie: You're humming.
      Prewitt: It is the vehicle.
    - Prewitt: You remind me of somebody.
      Laurie: Do I?
      ... 4
      Prewitt: It has gone.
    - Laurie: Are your feet warm?
      Prewitt: My lodger warms the shoes.
      Laurie: Does he? He sounds soft.
    - Prewitt: Are we expected?
      Laurie: Eventually.
    - Laurie: Is it always as quiet as this?
      Prewitt: It is generally buses.
    - Laurie: Do you do this every year?
      Prewitt: I could not say.
  }
}
-> DONE

=== gives_up ===
{ aboard("laurie"): Laurie: Set us down, driver. It'll come to us. | Laurie: You go on, driver. We'll walk the rest. #outside }
-> DONE
