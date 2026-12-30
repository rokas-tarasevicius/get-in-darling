# title: Nine Minutes
# about: Yusuf's wife is in labour, there is a man with a cone on the bridge, and she knows another way.
# month: 4
# shift: day
# order: 1
# time: 10:50
# passengers: rumana
# cast: Nigel = nigel-bus-lane
# pickup: aldwych-stop
# via: lancaster-place-cone
# dropoff: st-thomas
# minutes: 7
# goal: arrive-by 44 She says nine minutes. She isn't asking
# setpiece: tram
# satnav: Bridge closed. There is no other way.

// She is either screaming or perfectly polite, and nothing in between. The capitals are where it hits her.
// The turns she calls to the bridge are the real ones. So is run one, every street of it, in order. Do not tidy it.
// The hole is not a goal until Nigel has said no, or it gives him away.
// Nigel says his rule in the same words every time, all year. In December he moves it for everybody.
// Nobody says that nobody has ever asked her one. She only wants something to think about. The driver picks what.
// The baby is born at 11.42 (run-one, at the hut). They have to be there before that, so she gets in at ten to eleven.

VAR asked = 0                  // this ride only: the minute she told you to pull in past the hole

~ sound("a-bus-switching-its-engine-off")
Rumana: He goes, "This bus terminates here." I said, "I DON'T." #shout
* Where to?
  Rumana: Where does it LOOK like? #shout
* Is it the baby?
  Rumana: No, it's a CATARACT! #shout
* ...
  Rumana: Don't look at ME! Look at the ROAD! #shout
- Rumana: TOMMY'S! There's a hospital at the end of my ROAD, and it's FULL! #shout
... 3
Rumana: That's that one gone. Hello. I'm Rumana.
Rumana: How long will it be, please?
* With the Marathon on? Half an hour.
  Rumana: No.
* How long have you got?
  Rumana: Nine minutes.
* ...
  Rumana: Say nine.
- Rumana: The midwife goes, "If it's over ten minutes, wait for an ambulance." I said, nine. So it's nine.
... 5
Rumana: I do eye tests. I do the little puff. I say, "You'll hardly feel it."
... at lancaster-place-cone 300
-> the_cone

=== the_cone ===
Rumana: Here it comes. You'll hardly FEEL it. You'll HARDLY— #shout
Nigel: One at a time, please. #outside
Rumana: I'm having a BABY! #shout
Nigel: They've all got something. #outside
* [Point at her.]
  Nigel: I can see her. That gentleman's got a cello. #outside
* It's one cone.
  Nigel: It is, yes. #outside
* ...
  Nigel: Thank you for bearing with us. #outside
- { did("horn"): Nigel: Thank you. #outside }
{ on_road("Waterloo Bridge") and not stopped(): -> through }
-> the_rule

=== the_rule ===
Nigel: If I let you go I've got to let everybody go. #outside #hold
Rumana: Then let everybody GO! #shout
... exactly 4 #hold
Nigel: Not today, no. #outside
... 2
Rumana: Turn round, please.
... savoy 14
{ on_road("Waterloo Bridge") and not did("savoy"): -> through }
{ did("savoy"):
  Nigel: Thank you. #outside
- else:
  Rumana: On the SPOT! You're a TAXI! #shout
  ... savoy 14
  { did("savoy"): Nigel: Thank you. #outside }
}
-> back_up

=== through ===
// You drove past him. He has still not moved a cone, and the hole is lost.
Nigel: I haven't let you go, though. #outside
... 2
Rumana: Don't STOP! He'll write it DOWN! Go ON, you DONKEY! #shout
-> my_husband

=== back_up ===
~ goal("do tunnel The hole in the road on Kingsway")
~ reroute("tunnel-mouth")
Rumana: Leave by LANCASTER Place! Right ALDWYCH! #shout
* Is that one in the Book?
  Rumana: It is NOW.
* You've done the Knowledge.
  Rumana: HE'S doing the Knowledge. I'm holding the BOOK.
* ...
  Rumana: Don't nod. HE nods. They can't mark a nod.
- ... 3
-> my_husband

=== my_husband ===
Rumana: You know my husband. Tall. Map. Yusuf.
Rumana: He calls it, and I go, "No." Every night, two and a half years.
{ back_up: -> kingsway | -> the_moped }

=== kingsway ===
... junction kingsway 60
Rumana: Left, oh you SHIT, KINGSWAY! #shout #clean Left, oh you SWINE, KINGSWAY!
... turn kingsway 25
{ not took("kingsway"):
  Rumana: Not THAT one! The one that says KINGSWAY on it! #shout
}
-> the_moped

=== the_moped ===
... 3
Rumana: He's out on the moped. Phone off, so he can't cheat.
Rumana: I'm not due till Thursday. He's got Thursday off.
* Have you rung him?
  Rumana: Four messages. One's just breathing.
* Does he know which hospital?
  Rumana: I TOLD him. I was having one at the time.
* ...
  Rumana: Don't. I've thought it.
- { back_up: -> past_the_hole | -> the_bridge }

=== past_the_hole ===
Rumana: Past the hole, and pull in. Then I'll tell you.
~ asked = clock()
... at tunnel-mouth 300
// Five minutes is twenty on her clock. If they have gone and we are still not there, that is the queue on Aldwych, and no use pointing at a hole.
{ clock() > asked + 18 and not near("tunnel-mouth"): -> back_to_nigel | -> the_hole }

=== back_to_nigel ===
// Five minutes in the queue on Aldwych, and nowhere near it. She goes back and gets in the line like everybody else.
~ no_goal("do")
~ reroute("st-thomas")
Rumana: We'll be here till it's at SCHOOL! Forget the hole! Turn round, go back to HIM! #shout
-> your_turn

=== the_hole ===
Rumana: That's the old tram tunnel. Under the Strand, up on the bridge, behind HIM.
* It's one way, love.
  Rumana: It's SHUT! #shout
  * * Then it's shut.
    Rumana: Then there's nothing COMING, you DONKEY! #shout
  * * ...
    Rumana: So what's COMING, you DONKEY? #shout
  - -
* There's a barrier across it.
  Rumana: There's a gap. I measure heads for a living. You'll FIT, you DONKEY! #shout
* ...
  Rumana: Yes, it's one way! It's SHUT! There's nothing COMING, you DONKEY! #shout
- Rumana: Turn round and go IN!
... tunnel 120
{
- did("tunnel"):
  -> under
- else:
  -> over
}

=== under ===
... 5
Rumana: Oh. It's got tiles.
... 5
Rumana: There's really nothing coming? #whisper #scared #hold
* Nothing's coming.
  ... 2
  Rumana: There is, though. #whisper
* I'd have heard it by now.
  Rumana: You will. #whisper
* ...
  Rumana: Something is. #whisper
- ... near waterloo-bridge 120
Rumana: DAYLIGHT! #shout
... 2
Nigel: Thank you. #outside
... 2
Rumana: Wave at him. Don't be rude.
-> the_bridge

=== over ===
Rumana: That was the HOLE! We had a HOLE! #shout
... tunnel 40
{ did("tunnel"): -> under }
-> your_turn

=== your_turn ===
... near waterloo-bridge 120
{ on_road("Waterloo Bridge") or on_road("Lancaster Place"):
  Nigel: There we are. Your turn. Thank you. #outside
}
-> the_bridge

=== the_bridge ===
... 5
{ near("waterloo-bridge") or on_road("Waterloo Bridge"):
  Rumana: Look at them all down there. Twenty-six miles, up Birdcage Walk, and they get a BANANA.
- else:
  Rumana: Is that clapping? Twenty-six miles, up Birdcage Walk, and they get a BANANA.
}
* You get a baby.
  Rumana: I'd like the BANANA.
* [Clap her.]
  Rumana: HANDS! On the WHEEL! #shout
* ...
  Rumana: See? NOTHING.
- ... junction york-road 45
Rumana: Right York Road. That one's gone. Sorry about the language.
{ time_for(45):
  -> the_name
}
-> the_kitchen

=== the_name ===
... 4
Rumana: His mum's picked a name. My mum's picked a name. They've booked a HALL.
* What have you picked?
  Rumana: I'm only having it.
* Who's winning?
  Rumana: It's gone to a second day.
* ...
  Rumana: Don't YOU pick one.
- ... 8
-> the_kitchen

=== the_kitchen ===
Rumana: He's perfect in our kitchen. Then he puts the suit on, and the man says, "Good morning, Mr Miah." #hold
Rumana: And he says, "Leave on left." #laugh
... 4
Rumana: He does it in his sleep. "Sorry, sir," he goes. I go, "Take your time, Mr Miah."
... last 500 90          // the run is about a minute long, and it has to end at the door
Rumana: Oh, here's ANOTHER one! Quick! ASK me something! #shout
-> run_one

=== run_one ===
* Good morning, Mrs Miah.
  ... 2 #hold
  Rumana: Good morning, sir. #whisper #hold
  * * Manor House Station to Gibson Square, please.
    ... 2 #hold
    Rumana: Thank you, sir. #whisper
  * * Take your time.
    Rumana: I haven't GOT any! Manor House Station to Gibson SQUARE! #shout
  * * ...
    Rumana: The man does that. He just LOOKS at you. ...Manor House Station to Gibson Square, sir.
  - -
* What's your favourite colour?
  Rumana: BLUE! Like the BOOK! Ask me a PROPER one! #shout
  * * Run one.
    ... 2 #hold
    Rumana: Manor House Station to Gibson Square, sir. #whisper
  * * Run three hundred and twenty-one.
    Rumana: There isn't ONE! It's in PENCIL, in the back of OURS! I'm doing run ONE! #shout
  * * ...
    Rumana: I'll ask MYSELF, then! Manor House Station to Gibson SQUARE! #shout
  - -
* ... #10s
  Rumana: "Manor House Station to Gibson Square, please, Mrs Miah." Thank you, sir, I will.
- ... 2
Rumana: Leave on left Green Lanes. Right Brownswood Road. #happy
Rumana: Left Blackstock Road. Forward Highbury Park. #happy
... 4
Rumana: Forward Highbury GROVE! Right St Paul's ROAD! #shout
... 3
Rumana: Comply HIGHBURY, you'll hardly FEEL it, CORNER! #shout
... 5
Rumana: Leave by Upper Street. Right Islington Park Street. Is that it? Is that the hospital?
-> arriving

=== arriving ===
Rumana: Left College CROSS! Right BARNSBURY Street! Them! With the CHAIR! #shout
-> kerb

=== kerb ===
~ sound("cab-door")
Rumana: Left Milner SQUARE! Forward Milner PLACE! Forward Gibson SQUARE! #shout
... 1
Rumana: Set down on LEFT! #shout #hold
... 3
* That's an A.
  Rumana: Nobody gets an A. #whisper
  Rumana: Write it down.
* You dropped one.
  Rumana: I did NOT! Which? ...Don't make me laugh, it HURTS!
* ...
  Rumana: What? What did I drop? ...I didn't. I didn't drop ANY. #happy
- { late(): Rumana: That was never nine. | Rumana: Nine minutes. I said nine. }
Rumana: There's a twenty in the pocket. It's his hoodie.
~ tip(9, "his petrol money")
~ sound("ringtone")
... 2
Yusuf: I'm here! I'm at the desk! They can't find you! #phone
Rumana: I'M here. What desk?
Yusuf: St Mary's! You said a saint! #phone
... 2
Rumana: He knows every street in London. #laugh
Rumana: He's gone to PADDINGTON. #laugh
... 2
Yusuf: Rumana? What's the best way from here? #phone
... 3 #hold
Rumana: Leave on left Praed Street. #whisper #happy
~ gets_out("rumana")
Rumana: Right Edgware ROAD! #outside #shout
... 2
Rumana: NOT BIRDCAGE WALK! #outside #shout
{ gives_up:
  ~ sound("somebody-running-with-a-chair")
- else:
  ~ sound("hospital-doors")
}
... 2
~ leaves("one trainer, laces undone")
-> END

// ---- When the drive butts in. Whatever the cab does, she is having a worse day than it is.
// Once she is calling run one only a knock gets in.

=== on_bump ===
{ once:
  - Rumana: I've GOT a bump! #shout
  - Rumana: Was that you or me?
}
-> DONE

=== on_hard_brake ===
{ once:
  - Rumana: The OTHER one! The one that GOES! #shout
  - Rumana: I'm the one who says when we PUSH! #shout
}
-> DONE

=== on_hard_corner ===
{ the_kitchen:
  { once:
    - Rumana: They'd give him a D for that.
  }
}
-> DONE

=== on_near_miss ===
{ once:
  - Rumana: Don't HIT anyone! I haven't got TIME! #shout
}
-> DONE

=== on_crash ===
{ once:
  - Rumana: Leave a NOTE! #shout
}
-> DONE

=== on_red_light ===
{ once:
  - Rumana: That was red. ...Good.
}
-> DONE

=== on_speeding ===
{ once:
  - Rumana: Was that a flash? That's the baby's first PHOTO!
}
-> DONE

=== on_airborne ===
{ once:
  - Rumana: That was my waters. Sorry. Does it wipe?
    ~ mess(2)
}
-> DONE

=== on_smooth ===
{ my_husband and (not the_hole or the_bridge) and not run_one:
  { once:
    - Rumana: This is lovely and smooth. I said NINE.
  }
}
-> DONE

=== on_wrong_way ===
{ under:
  { satnav():
    Rumana: Turn that woman OFF. She's never had a BABY.
  }
}
-> DONE

=== on_lost ===
{ once:
  - Rumana: I'm in LABOUR, and I know that's not the way!
}
-> DONE

=== on_stuck ===
{ once:
  - Rumana: Why have we stopped? I haven't STOPPED.
}
-> DONE

=== on_late ===
{ once:
  - Rumana: I told her NINE! I gave my NAME!
}
-> DONE

=== on_thunder ===
{ not run_one:
  { once:
    - Rumana: That wasn't me.
  }
}
-> DONE

=== resume ===
{ once:
  - Rumana: Keep GOING.
}
-> DONE

=== lull ===
{
- past_the_hole and not the_hole and not back_to_nigel:
  { once:
    - Rumana: "One at a time." I bet he's a TWIN. I bet the other one's still WAITING.
  }
- not the_hole and not through:
  { once:
    - Rumana: Talk to me. Not about THIS! About ANYTHING! #shout
      ... 4
      Rumana: No, it's gone. You're all right. What were you going to say?
    - Rumana: Is that thing going up? What's it going UP for?
  }
- the_bridge:
  { once:
    - Rumana: His mum packed me a bag. It's got her slippers in.
    - Rumana: If it's a girl she can do the Knowledge. She'd be done by CHRISTMAS.
    - Rumana: You're doing really well. ...I say that to everyone.
  }
}
-> DONE

=== gives_up ===
Rumana: Stop! Stop HERE! That woman's got a LANYARD! #shout
-> DONE
