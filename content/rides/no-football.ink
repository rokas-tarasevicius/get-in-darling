# title: No Football
# about: Imogen writes down why you do everything, until there is one she does not write down.
# month: 4
# shift: day
# order: 3
# time: 16:40
# passengers: imogen
# pickup: exmouth-market
# via: farringdon-road
# dropoff: friday-street
# minutes: 7
# goal: smooth 0.65 She's writing it down
# satnav: There was no football on the map.
# keeps: teach_lights

// A light sees a man at a kerb and cannot tell if he is going to cross. The driver can. That is all she wants to know.
// The driver does the jokes in this one, by being asked. She takes every word of it seriously and writes it down.
// She also asks about what the player really did: a hoot, and then a hard brake or a bump. She reads those back with the rest.
// After the ball, leave her alone. Nobody says why, and she does not say it here. July does (nineteen, the-slow-corner):
// it is the speed she asks about, and what the driver was looking at.
// She is never funny about a crash before she has asked if anybody is hurt.
// The man on the steps is Dale, from parking-out-back, the best part of two hours later. She has no idea who he is.

VAR teach_lights = false      // true if you said yes: an evening a month, teaching her lights to look. Asked on either shift, once
VAR van = "noise"           // this ride only: what you said about the van. "knew" or "noise"
VAR man = "noise"           // this ride only: what you said about him. "face", "shoes" or "noise"
VAR woman = "noise"         // this ride only: what you said about her. "told", "phone" or "noise"
VAR hoot = "none"           // this ride only: why you hooted. "prick", "hello", "hoot" or "none"
VAR odd = "none"            // this ride only: the other thing you really did. "out", "foot" or "look" for a hard brake, "cab" or "road" for a bump, or "none"
VAR boy = "none"            // this ride only: "braked", "missed", or "standing" if we were not moving when the ball came out
VAR neat = false            // this ride only: how the driving was before the boy. Braking for him never counts against you

Imogen: Do you know Friday Street? It's shut. Forty-three of my traffic lights are stuck on red for it.
* All forty-three?
  Imogen: It's quite pretty, on the map.
* What are they waiting for?
  Imogen: They think it's going to be good.
* ...
  Imogen: I laughed for about a minute. Then I saw the map.
- Imogen: One went red, so they all did. None of them wants to go first. It's the most English thing they've ever done.
... 6
Imogen: While I've got you. People at work would like to know why you do things.
Imogen: You made a noise at that van. What was that?
* It knows what it did.
  ~ van = "knew"
  Imogen: It was parked. ...No. I'll put that.
* I didn't make a noise.
  Imogen: You're doing it now. I'll put "noise".
* ...
  Imogen: That. That one. I'll put "noise".
- ~ sound("pen-on-paper")
... 6
-> the_questions

=== the_questions ===
Imogen: Mine can see a man on a kerb. They've no idea if he's going to cross.
Imogen: You looked at that man twice. He wasn't doing anything.
* He had a face on him.
  ~ man = "face"
  Imogen: Can you describe the face?
  * * Like he was about to do something stupid.
    Imogen: "Stupid." How imminent?
  * * ...
    Imogen: ... 2 #angry
    Imogen: Is it that one?
  - -
* Wrong shoes for the weather.
  ~ man = "shoes"
  Imogen: What would the right shoes have been?
* ...
  Imogen: That's a different noise.
- ~ sound("pen-on-paper")
... 6
Imogen: And that woman. You gave her a lot of room. She was on the pavement.
* Walking like somebody told her to.
  ~ woman = "told"
  Imogen: Told her to what?
* She'd stopped pretending to look at her phone.
  ~ woman = "phone"
  Imogen: Before that, she was pretending?
* ...
  Imogen: You've got a lot of noises.
- ~ sound("pen-on-paper")
... 5
{ did("horn"): -> the_hoot }
-> and_another_thing

=== the_hoot ===
Imogen: You hooted, earlier. What was that for?
* He's a prick.
  ~ hoot = "prick"
  Imogen: Is that a type?
* I was saying hello.
  ~ hoot = "hello"
  Imogen: He said something back.
* ...
  ~ hoot = "hoot"
  Imogen: I'll put "hoot".
- ... 4
-> and_another_thing

=== and_another_thing ===
// She said she would ask about the brake. A bump is only if there is road: the boy has to be met on it.
{ did("brake"): -> the_brake }
{ did("bump") and time_for(14): -> the_bump }
-> the_list

=== the_brake ===
Imogen: You braked, back there. Hard. I said I'd ask.
* He was going to pull out.
  ~ odd = "out"
  Imogen: He didn't, though.
* My foot slipped.
  ~ odd = "foot"
  Imogen: I'll put "foot".
* ...
  ~ odd = "look"
  Imogen: I can't write a look down. ...I'll try.
- ... 4
-> the_list

=== the_bump ===
Imogen: You went over a bump, back there, and you said sorry. Was that to me?
* To the cab.
  ~ odd = "cab"
  Imogen: Does it mind?
* To the bump.
  ~ odd = "road"
  Imogen: Do you know it?
* ...
  ~ odd = "cab"
  Imogen: You're patting the dashboard. I'll put "cab".
- ... 4
-> the_list

=== the_list ===
Imogen: I've got to read these out on Monday.
{ not smooth(): Imogen: I can't read half of it. You kept going over things. }
... 2
{ van == "knew": Imogen: "Van, parked. It knows what it did." | Imogen: "Van, parked. Noise." }
{
- man == "face":
  Imogen: "Man. Face on him."
- man == "shoes":
  Imogen: "Man. Wrong shoes for the weather."
- else:
  Imogen: "Man. Different noise."
}
{
- woman == "told":
  Imogen: "Woman. Walking like somebody told her to."
- woman == "phone":
  Imogen: "Woman. Had stopped pretending to look at her phone."
- else:
  Imogen: "Woman. Possibly the first noise."
}
{
- hoot == "prick":
  Imogen: "Unknown. Prick." #clean "Unknown. Idiot."
- hoot == "hello":
  Imogen: "Unknown. Hello."
}
{
- odd == "out":
  Imogen: "Brake. He was going to pull out. He didn't."
- odd == "foot":
  Imogen: "Brake. Foot."
- odd == "look":
  Imogen: "Brake. Gave me a look."
- odd == "cab":
  Imogen: "Bump. Apologised to the cab."
- odd == "road":
  Imogen: "Bump. Apologised to the bump."
}
... 3
Imogen: I've got two hundred engineers waiting for this.
... 30% 60
... moving 40
-> the_chip_shop

=== the_chip_shop ===
... 4
{ mph() < 24 and not stopped(): Imogen: You've lifted off. There's nothing there. | Imogen: You looked at that shop. There's nothing there. }
* Kids. The chip shop.
  Imogen: There's no chip shop.
  * * There was.
    ... 3
    Imogen: It shut in 2019.
  * * ...
    ... 3
    Imogen: There was one. It shut in 2019.
  - -
* Habit.
  Imogen: Whose? ...Hang on. It used to be a chip shop. It shut in 2019.
* ...
  Imogen: I'll look it up. ...It used to be a chip shop. It shut in 2019.
- ... 1
* They still cross there.
  Imogen: It's a lamp shop.
  ... 3
  Imogen: None of those children wants a lamp.
* ...
  ... 3
  Imogen: They still cross there. #shocked
  ... 2
  Imogen: It's a lamp shop. None of those children wants a lamp.
- ~ sound("a-lot-of-writing")
... 10
{ time_for(32): -> the_game }
-> up_ahead

=== the_game ===
Imogen: Don't tell me the next one. I'll do it. ...The dog.
* No.
  Imogen: The man with the dog.
* Nearly.
  Imogen: The man with the dog?
* ...
  Imogen: That was a no. I know that one. The man with the dog.
- ... 4
Imogen: The man looking at the dog! #happy
* Now you've got it.
  Imogen: I've got it! #happy
* ...
  Imogen: That was a good noise! That was a yes! #happy
- ... 3
Imogen: That van. The girl in the headphones. That pigeon! #happy
... 2
Imogen: Not the pigeon.
... 5
Imogen: That parked car. There's somebody in it. The door's going to— #happy
~ sound("a-car-door-opening-just-ahead")
... 1
Imogen: It opened! It opened! I'm writing that down. #happy
-> up_ahead

=== up_ahead ===
... 62% 75
... moving 40
-> the_boy

=== the_boy ===
~ neat = smooth()
~ no_goal("smooth")
... 2
{
- stopped():
  ~ boy = "standing"
  Imogen: You're watching something. Don't tell me. I can't see anyth— #happy
- mph() < 26:
  Imogen: You've lifted off again. Don't tell me. I can't see anyth— #happy
- else:
  Imogen: Your shoulders have gone up. Don't tell me. I can't see anyth— #happy
}
* There's a kid there with no football.
  Imogen: I can't see a football.
  * * No. Nor can he.
    ... 1
  * * ... #5s
    Imogen: He can't either.
  - -
* [Foot over the brake.]
  Imogen: That boy? He's only standing there.
* ... #6s
  Imogen: That boy? What's he looking for?
- ~ sound("a-football-bouncing-into-the-road")
... brake 4 #hold
{ boy != "standing":
  { did("brake") or mph() < 12:
    ~ boy = "braked"
  - else:
    ~ boy = "missed"
  }
}
{
- boy == "missed":
  ~ sound("small-feet-stopping-just-in-time")
- else:
  ~ sound("small-feet-running-after-it")
}
... 3 #hold
~ sound("a-boy-shouting-sorry")
Imogen: ... 6 #scared #hold
~ sound("a-pen-rolling-under-the-seat")
... exactly 12 #hold
-> the_quiet

=== the_quiet ===
* You all right?
  { boy == "braked": -> what_speed | -> he_stopped }
* Your pen's gone under the seat.
  Imogen: Yes. #whisper
* ... #12s
  ... 4
- -> to_st_pauls

=== what_speed ===
... 2 #hold
Imogen: What speed was that? #whisper
* No idea. I was looking at him.
  ... 4 #hold
  Imogen: Good. #whisper
* Slow enough.
  ... 2
  Imogen: That isn't a number. #whisper
* ... #10s
  ... 2
- -> to_st_pauls

=== he_stopped ===
... 2 #hold
{ boy == "missed": Imogen: He stopped. #whisper | Imogen: He never looked. #whisper }
-> to_st_pauls

=== to_st_pauls ===
... 76% 60
~ sound("a-cab-window-going-down")
... near st-pauls 200
{ near("st-pauls") or been_past("st-pauls"): -> the_steps }
-> arriving

=== the_steps ===
... 5
Imogen: There was a man dancing on those steps.
... 2
Imogen: There was nobody with him.
* He's at a wedding.
  Imogen: In those boots?
  * * They're the good ones.
    Imogen: ... 3 #happy
  * * ...
    ... 2
  - -
* ...
  ... 3
- Imogen: He was leading.
... 5
-> arriving

=== arriving ===
Imogen: Just here. By the red one. ...They're all red. By that one.
-> kerb

=== kerb ===
{ gives_up: -> the_ask }
~ sound("a-traffic-light-humming-to-itself")
... 2
Imogen: This one's been red since ten this morning. It hasn't said a word.
... 4
-> the_ask

=== the_ask ===
{ boy == "missed":
  Imogen: You didn't brake. #hold
  ... 2 #hold
  Imogen: He did. #hold
  ... 4 #hold
}
Imogen: Would you help me teach them? An evening a month.
Imogen: You'd drive, and I'd sit here.
* All right. But not a word at the hut.
  ~ teach_lights = true
  ~ tip(6, "an evening a month")
  Imogen: I'm a terrible liar. It's most of the job.
* They'd have my guts at the hut.
  ~ tip(4, "one column marked guts")
  Imogen: I'll put "guts".
* Ask me when you've slept.
  ~ tip(4, "asking when she'd slept")
  Imogen: I'll put "no", then.
* ... #14s
  ~ tip(4, "a new noise")
  Imogen: I haven't got that one. I'll put "noise".
- { neat and boy != "missed":
  ~ tip(3, "handwriting")
}
{ boy == "braked":
  ~ tip(3, "one football")
}
~ gets_out("imogen")
~ leaves("a pen, under the seat")
... 3
{ gives_up: -> the_long_way }
Imogen: Excuse me. Hello. It's shut. #outside
~ sound("one-traffic-light-going-green")
... 3
Imogen: It's shut. You can all go home. #outside #hold
... 2 #hold
~ sound("forty-two-more-going-green-one-after-another")
... 5
-> END

=== the_long_way ===
Imogen: Is it left? ...Don't tell me. I'll do it. #outside
... 3
-> END

// ---- When the drive butts in. After the boy hardly anything does.

=== on_crash ===
{
- the_quiet:
  { once:
    - Imogen: Is there anybody there? #scared #whisper
    - Imogen: ... 3 #scared
  }
- not the_boy:
  { once:
    - Imogen: Is anybody hurt? ...No. All right. There's a form. It's got a contents page. #scared
  }
}
-> DONE

=== on_hard_brake ===
{
- the_quiet:
  { once:
    - Imogen: ... 3 #scared
  }
- not and_another_thing:
  { once:
    - Imogen: What was— No. Carry on. I'll ask you later.
  }
- not the_boy:
  { once:
    - Imogen: Was that for something, or was that you?
    - Imogen: I've got a column for that. It's filling up.
  }
}
-> DONE

=== on_bump ===
{ not the_boy:
  { once:
    - Imogen: What had that one done?
  }
}
-> DONE

=== on_near_miss ===
{ not the_boy:
  { once:
    - Imogen: How much of that was on purpose?
  }
}
-> DONE

=== on_airborne ===
{ not the_boy:
  { once:
    - Imogen: All four wheels. I've only seen that on the cameras.
  }
}
-> DONE

=== on_red_light ===
{ not the_boy:
  { once:
    - Imogen: I'm the wrong person to do that in front of.
  }
}
-> DONE

=== on_speeding ===
{ not the_boy:
  { once:
    - Imogen: It's twenty. I'm not telling you. I'm telling the form.
  }
}
-> DONE

=== on_savoy ===
{ not the_boy:
  { once:
    - Imogen: That took you two seconds. My ambers take three.
  }
}
-> DONE

=== on_smooth ===
{ the_questions and not the_boy:
  { once:
    - Imogen: That's a whole minute with nothing to write down.
  }
}
-> DONE

=== on_stuck ===
{ not the_boy:
  { once:
    - Imogen: Mine love this. They could do this all day.
  }
}
-> DONE

=== on_lost ===
{
- the_quiet:
  { once:
    - Imogen: It's all right. They'll wait. #whisper
  }
- not the_boy:
  { once:
    - Imogen: Say it's a short cut. I'll put "short cut".
  }
}
-> DONE

=== on_late ===
{ not the_boy:
  { once:
    - Imogen: They'll wait. They're very good at it.
  }
}
-> DONE

=== resume ===
{ not the_boy:
  { once:
    - Imogen: Sorry. I was writing that down.
  }
}
-> DONE

=== lull ===
{
- the_quiet and not the_steps:
  { once:
    - Imogen: He said sorry. #whisper
    - Imogen: He said sorry to us. #whisper
  }
- not the_boy:
  { once:
    - Imogen: It was going to be a quiet Sunday. I'd bought a chicken.
    - Imogen: My boss rang. He asked if they were on strike.
  }
}
-> DONE

=== gives_up ===
{ the_boy: Imogen: I'd like to walk. #whisper | Imogen: I'll walk. Forty-three red lights, and we haven't got to one. I'm not saying it to be unkind. }
-> DONE
