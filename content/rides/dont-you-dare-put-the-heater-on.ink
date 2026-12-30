# title: Don't You Dare Put the Heater On
# about: Ron is taking somebody to see a girl in hospital. He is five foot two, he has got his belt on, and he is not to be warmed up.
# month: 12
# shift: day
# order: 1
# time: 11:20
# passengers: crystal-dad
# cast: Dad = crystal-dad, Mick = erin-dad
# pickup: park-square-east
# via: euston-road
# dropoff: gosh-front-door
# weather: snow
# minutes: 7
# goal: avoid heat-on Leave that button alone
# goal: smooth 0.6 Mind his head
# props: snowman

// Ron talks to the snowman the way he talks to the dog. He is never joking, and he never raises his voice, least of all about the arms.
// What he told the hospital on the phone is all true. He has no idea what they made of it. Do not let him wonder.
// The big snow was January 1987. Crystal was five. What Ron said that day is in here once, and at the kerb nobody mentions it.
// "One drip" is the same sound all three times. He tells you whose it was. The last time, he is lying.
// The snowman has no eyes until the kerb, so nobody says he is looking at anything.
// Press HEAT and he calls in an arm. Press it again and he calls in the other. He keeps count.
// What other scenes need: the snowman is left on Guilford Street in Ron's hard hat, he drops his left shoulder, and he has got no arms. By tonight he has.

VAR lashes = "both"           // this ride only: "natural", "dramatic" or "both", which box you told him
VAR arms = 0                  // this ride only: how many of yours he has called in, 0, 1 or 2
VAR seen = 0                  // this ride only: how many times you had pressed HEAT when he last caught you
VAR bent = false              // this ride only: it was a rough ride, so the leaning is your fault

~ sound("cab-door")
Dad: Shift over, son. That's my side.
~ sound("a-seat-belt-going-a-very-long-way-round")
... 2
Dad: Children's hospital, please. You put that heater on and I'll break your arms.
* [Take your hand off the button.]
  Dad: Thank you. It's nothing personal.
* That's a snowman.
  Dad: Five foot two. He's sat down.
* ...
  Dad: I know. It says HEAT on it. I'd want to press it and all.
- ... 2
Dad: I'm having my window down. You do yours.
~ sound("two-cab-windows-going-down")
... 3
Dad: There. That's put the colour back in him.
... 5
Dad: Go easy on his head. It's only on with a carrot.
... 2
Dad: His nose is just the end of it.
-> private_snow

=== private_snow ===
... 10
Dad: Six o'clock this morning, me and my lad. That's a private square, back there.
Dad: You want private snow. There's been no dogs in it.
* How did you get in?
  Dad: I did the lead on that terrace in 'ninety-one. They never asked for the key back.
* What's wrong with ordinary snow?
  Dad: I've got a dog. I know what's in it.
* ...
  Dad: I've got a dog. She's been in all the snow in Penge.
- ... 2
Dad: It's got to be clean, where he's going.
... 5
Dad: I rang up first. She says, "Date of birth?" I said, this morning.
... 2
Dad: I said, is there a lift? He's got no legs.
... 3 #hold
Dad: She went and got somebody.
-> the_flask

=== the_flask ===
... 10
{ times("heat-on") > 0 and arms == 0:
  ~ arms = 1
  ~ seen = times("heat-on")
  ~ props("snowman-small")
  Dad: Is that warm? #shocked
  ... 1
  Dad: That's his hat gone down to his shoulders. That's one arm, driver.
  ... heat-off 8
  { did("heat-off"): Dad: Thank you. | Dad: It's the same button. }
  ... 4
}
Dad: I've got a flask of tea here. I've not liked to open it in front of him.
* You have it. I won't tell him.
  Dad: He'd know. It steams.
* { arms == 0 } I can't feel my hands.
  Dad: No. That's about right.
* ...
  { arms > 0: Dad: No. You're warm enough. | Dad: I can hear your teeth. }
- -> the_drip

=== the_drip ===
... 42% 50
~ sound("one-drip")
... 2 #hold
Dad: That was my nose. #hold
... exactly 4 #hold
~ sound("one-drip")
... 1 #hold
Dad: That wasn't. #hold
{ arms > 0:
  ~ props("snowman-melted")
- else:
  ~ props("snowman-small")
}
... 3
Dad: You're all right, son. You were a bit on the heavy side.
-> stone_ladies

=== stone_ladies ===
... junction upper-woburn-place 90
{ on_road("Euston Road"):
  Dad: See them stone ladies, son, holding the church up? They come too tall.
- else:
  Dad: There was a church back there, son, with stone ladies holding it up. They come too tall.
}
Dad: The fella took a slice out of the middle of every one. #hold
... 3 #hold
Dad: Two hundred years they've been stood there with no stomach.
-> the_big_snow

=== the_big_snow ===
... 60% 50
~ sound("two-little-boxes-in-a-paper-bag")
... 2
Dad: What's the difference between Natural and Dramatic?
* Dramatic's bigger.
  ~ lashes = "dramatic"
  Dad: Dramatic, then. His face has gone in a bit.
* I'd go Natural.
  ~ lashes = "natural"
  Dad: Natural. On a snowman. All right.
* ... #10s
  Dad: No. I didn't, either. I got both.
- ... 8 #hold
Dad: We've not made one since the big snow. 'Eighty-seven. He was five, my lad. #hold
... 4 #hold
Dad: He wanted to give it eyelashes. #hold
... 3 #hold
Dad: I said no. #hold
... exactly 9 #hold
Dad: The girl in the shop says, "What's the occasion?" I said, it's snowing.
-> dry_eyes

=== dry_eyes ===                 // he will talk about anything again from here
... 75% 50
-> two_to_a_bed

=== two_to_a_bed ===
Dad: It's for Mick's girl. He used to carry for me, Mick. Erin, she's called. She's eight.
... 2 #hold
Dad: She can't go out in it. #hold
... 5
Dad: So he's going up.
... 3
Dad: It's two to a bed. That's Mick, and that's him. He's not to sit on it.
-> the_phone

=== the_phone ===
... 5
~ sound("a-phone-ringing-under-a-hard-hat")
... 2
Dad: It's in his hat. I'd only sit on it.
... 1
Crystal: Dad. What did you say to this hospital? #phone
Dad: They asked. I told them.
Crystal: There's two consultants out here in the snow with an incubator. #phone
... 2 #hold
Dad: What's that do?
Crystal: It keeps him warm. #phone
{ arms > 0: Dad: I've got a driver does that. | Dad: You keep that away from him. }
... 2
Crystal: You can't have snow on a ward, Dad. #phone
Dad: It's clean.
Crystal: It's snow. #phone
... 4 #hold
Dad: They've not got a bed, son. #hold
* Has she got a window?
  Dad: Driver says, has she got a window.
* He can wait outside.
  Dad: In this?
  ... 2
  Dad: Has she got a window up there?
* ...
  Dad: He's took that very well.
  ... 2
  Dad: Which window's hers?
- Crystal: Second floor, at the front. It opens four inches. #phone
... 1
-> in_the_road

=== in_the_road ===
Dad: Then he'll stand in the road.
-> arriving

=== arriving ===
Dad: Just up here. Mind the consultants.
-> kerb

=== kerb ===
{ gives_up: -> he_walks | -> the_road }

=== he_walks ===                 // you never found it. He gets there in the end, and so do the arms
~ gets_out("crystal-dad")
~ props("")
~ sound("somebody-heavy-being-stood-up-in-the-road")
... 3
Dad: You lean on me, son. #outside
... 3
Dad: I've walked worse home. #outside
-> END

=== the_road ===
~ bent = not smooth()
{
- arms == 0 and times("heat-on") > 0:
  ~ arms = 1
- arms == 1 and times("heat-on") > seen:
  ~ arms = 2
}
Dad: That's my lad, look. Him in the wellingtons.
~ gets_out("crystal-dad")
{ arms > 0:
  Crystal: Where's the rest of him? #outside
  Dad: The driver was cold. #outside
- else:
  Crystal: They want to know who's the father. #outside
  Dad: I am. #outside
}
~ props("")
~ sound("somebody-heavy-being-stood-up-in-the-road")
... 3
Crystal: Go round him! He's a visitor! #outside #shout
~ sound("a-car-going-round")
... 2
Crystal: What've we got for eyes? #outside
Dad: Buttons. #outside
... 2 #hold
Dad: And them. #outside #hold
... 3 #hold
{
- lashes == "dramatic":
  Crystal: "Dramatic." #outside
  Dad: The driver said. #outside
- lashes == "natural":
  Crystal: "Natural." Who picked Natural? #outside
  Dad: The driver. #outside
- else:
  Crystal: There's two boxes here. #outside
  Dad: I didn't know which. #outside
}
... 3 #hold
Crystal: Hold his head, Dad. #outside #hold
~ sound("a-very-small-tube-of-glue")
... 5 #hold
~ sound("a-hospital-window-opening-four-inches")
... 3 #hold
Erin: That is shit. #outside #hold #clean That is rubbish.
Mick: Erin! #outside #laugh
Erin: It's leaning. #outside
{ bent: Dad: That's the Euston Road, that is. #outside | Dad: It's never leaning. I was fifty years on roofs. #outside }
Erin: Ask the driver. #outside
* It's leaning.
  Dad: You had him in your mirror from Regent's Park. You never said. #outside
* Looks straight from here.
  Erin: You're sat down. #outside
* ...
  Erin: See? #outside
- ~ sound("a-spirit-level-coming-out-of-a-good-coat")
... 3 #hold
Dad: He drops his left shoulder. #outside
... 1
Erin: Left a bit. #outside
~ sound("a-lorry-waiting-to-get-past")
... 3
Crystal: How's that? #outside
Erin: Now you're leaning. #outside
... 3
Erin: What's that on its eyes? #outside
... 2 #hold
Crystal: Eyelashes. #outside #hold
... 5 #hold
Erin: They can stay. #outside #hold
... 3 #hold
~ sound("one-drip")
... 2 #hold
Dad: That was him. #outside #hold
... 3 #hold
{ smooth():
  ~ tip(7, "his head was on when we got there")
- else:
  ~ tip(3, "most of him")
}
~ mess(1)
~ leaves("a flask of tea, not opened")
~ sound("a-hospital-window-closing-four-inches")
Erin: And it wants arms. #outside #hold
{ arms > 0:
  ... 3 #hold
  { arms == 1: Dad: I know where there's one. #outside | Dad: I know where there's a pair. #outside }
}
-> END

// ---- When the drive butts in. It is all about his head, unless you have pressed that button.

=== on_stop ===
{
- (the_phone and not in_the_road) or (the_big_snow and not dry_eyes):
- times("heat-on") > 0 and arms == 0:
  ~ arms = 1
  ~ seen = times("heat-on")
  ~ props("snowman-small")
  Dad: Is that you, or is that the heater? #shocked
  ... 1
  Dad: That's one arm.
  ... heat-off 8
  { did("heat-off"): Dad: Thank you. | Dad: It's the same button. }
- arms == 1 and times("heat-on") > seen:
  ~ arms = 2
  ~ props("snowman-melted")
  Dad: I felt that, driver. That's the other arm.
}
-> DONE

=== on_left ===
{
- (the_phone and not in_the_road) or (the_big_snow and not dry_eyes):
- times("heat-on") > 0 and arms == 0:
  ~ arms = 1
  ~ seen = times("heat-on")
  ~ props("snowman-small")
  Dad: He's coming through my trousers, driver. That's one arm.
  ... heat-off 8
  { did("heat-off"): Dad: Thank you. | Dad: It's the same button. }
- arms == 1 and times("heat-on") > seen:
  ~ arms = 2
  ~ props("snowman-melted")
  Dad: He's in my shoe. That's the other arm.
}
-> DONE

=== on_right ===
{
- (the_phone and not in_the_road) or (the_big_snow and not dry_eyes):
- times("heat-on") > 0 and arms == 0:
  ~ arms = 1
  ~ seen = times("heat-on")
  ~ props("snowman-small")
  Dad: There's a puddle here with a hat on. That's one arm.
  ... heat-off 8
  { did("heat-off"): Dad: Thank you. | Dad: It's the same button. }
- arms == 1 and times("heat-on") > seen:
  ~ arms = 2
  ~ props("snowman-melted")
  Dad: There's steam coming off him. That's the other arm.
}
-> DONE

=== on_hard_brake ===
{ once:
  - Dad: Head! #shout
    ... 1
    Dad: Got it.
  - Dad: He's got his back to you now. Don't take it personal.
  - Dad: I'll just keep it on my lap.
}
-> DONE

=== on_hard_corner ===
{ once:
  - Dad: He's leaning on me. It's going right through my coat.
  - Dad: He's gone over to the left. I'll see to him when we get there.
}
-> DONE

=== on_bump ===
{ private_snow:
  { once:
    - Dad: That's a button.
    - Dad: That's him five foot one.
  }
}
-> DONE

=== on_crash ===
{ once:
  - Dad: Nobody move. I've got his head, and I've got my hat.
}
-> DONE

=== on_airborne ===
{ once:
  - Dad: He's shorter. #shocked
}
-> DONE

=== on_savoy ===
{ once:
  - Dad: His head's not come round with us. Give it a minute.
}
-> DONE

=== on_near_miss ===
{ once:
  - Dad: He never moved. He'd have made a roofer.
}
-> DONE

=== on_smooth ===
{ once:
  - Dad: That's lovely. I've let go of his head.
}
-> DONE

=== on_stuck ===
{ once:
  - Dad: We're all right. He'll keep till Monday.
}
-> DONE

=== on_late ===
{ once:
  - Dad: If we're much longer it'll just be the hat.
}
-> DONE

=== on_lost ===
{ once:
  - Dad: Is this for the snow, or have you gone wrong?
}
-> DONE

=== on_speeding ===
{ once:
  - Dad: He likes the wind. It's his hat that doesn't.
}
-> DONE

=== resume ===
{ once:
  - Dad: You all right, son?
}
-> DONE

=== lull ===
{
- in_the_road:
  { once:
    - Dad: The dog had a look at him this morning. She barked at the hat.
    - Dad: I'd have a cup of that tea now. I'll wait till he's stood up.
  }
- the_phone:
- two_to_a_bed:
  { once:
    - Dad: Mick came off a church once. Landed on the vicar's Allegro. You couldn't tell.
  }
- stone_ladies:
  { once:
    - Dad: He's had a little accident, driver. It's all right. I've got a cloth.
    - Dad: That belt only just went round him, at Regent's Park.
  }
- else:
  { once:
    - { arms == 0: Dad: I can see your hand, driver. }
    - Dad: That's my spare hat he's got on. It says RON on it. I've told him, it's a loan.
    - Dad: There's one of my lad's sequins down this seat. I'll have that. He'll be one short.
  }
}
-> DONE

=== gives_up ===
Dad: This'll do. I'll get his belt.
-> DONE
