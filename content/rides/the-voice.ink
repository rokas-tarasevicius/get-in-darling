# title: The Voice
# about: Sandra is the voice of your sat-nav, and she does not agree with a word it says.
# month: 9
# shift: night
# order: 2
# time: 21:20
# passengers: sandra
# cast: Voice = sandra
# pickup: shepherd-market
# via: hyde-park-corner
# dropoff: coach-station
# minutes: 7
# goal: arrive-by 40 The ten o'clock coach to Sunderland
# satnav: She was talking to herself.

// One actor does both. Words in quotation marks are Sandra doing the other voice, out of her own mouth: no age, no accent, every word the same size.
// "Voice" is the recording, always with #radio: the sat-nav, and later the coach or the tannoy. It is still Sandra, so the subtitles say so.
// She says "us" for "me". That is how they talk in Sunderland, and it is also the whole ride. Nobody points it out. Sunderland says "haway", never "howay".
// It is a Friday. A week last Monday Dave rang the number off the pole and drove himself home with the line open, and he died in his own cab, outside his own front door.
// The driver can say that he was on the phone. She does not know he is dead, and neither does the player, until Terry. So nobody says it.
// He thought that it was a recording, and so does she: "He'd have had us with him, then." It was somebody. Nobody puts that right here.
// The night bus talks with her voice, and it tells her to hold on, and she does. Leave the silences round that alone.
// The recording is one afternoon, years ago, and she can hear what time it is in every line of it. She talks about the lass on the tape as somebody else. Do not stop on it.
// The sat-nav's left is Grosvenor Place, and it is right by the map. Hers is straight over into Grosvenor Crescent and down by Elizabeth Street, and it is right by the traffic.
// The recording never gives the driver an instruction that is wrong on the ground. Keep it that way: people will do as it says. That is the joke.
// So the one thing the driver decides is which of them to go with. She is sad about it at the time if you went with the other one. If you went with her she says nothing until the kerb.
// "They all go with her", and then the coach tells her to do her belt up, and she does it. Nobody points at that.
// She has sold every word she ever said. If you ask her for one of her own, she has got one, and you may not have it. In December she sells two more, and reads the contract.
// What other rides need: she reads the run off the envelope on your dash and says "I've done every road in Britain. I'd never say that."

VAR her_road = false          // this ride only: the sat-nav said left and she said straight over, and you went with her
VAR lights = false            // this ride only: we were standing at some, with everybody else, when she told them to go
VAR in_time = false           // this ride only: the coach is still there. Asked once, so that it cannot leave while she is looking at it
VAR huw_ran = false           // from personal-best: you drove Huw home from the Marathon, and she was the rhino

~ sound("cab-door")
Sandra: "Mind the step. Please fasten your seat belt."
~ sound("seat-belt-click")
... 1
Sandra: Fuck me, it's freezing. #clean Flaming Nora, it's freezing.
Sandra: Victoria Coach Station, pet. Ten o'clock to Sunderland.
* Who was that?
  Sandra: Who was what?
* Is there two of you?
  Sandra: No, pet. Just us.
* ...
  Sandra: You've just checked your belt. They all do.
- Sandra: Don't mind the coat. Zip's stuck. It's always the zip.
-> the_dash

=== the_dash ===
... 5
{ not satnav():
  Sandra: What've you got this switched off for? #shocked
  ~ sound("a-thumb-on-a-sat-nav")
  ... 1
}
Voice: In two hundred yards— #radio
Sandra: "Turn left."
... 2
Sandra: Sorry. I know how it ends.
* That's you!
  Sandra: That's us, aye. You've told us to shut up, I expect.
* [Look at the dash. Look at the mirror.]
  Sandra: Aye. Go on. Have another look.
* ...
  Sandra: Take your time, pet. It goes in eventually.
- Sandra: Lifts, tills. Every multi-storey in Doncaster.
... 3
Sandra: There's a crematorium in Nuneaton got sent the wrong file.
... 2 #hold
Sandra: "Unexpected item in the bagging area." #hold
... 3 #hold
Sandra: The family had them leave it in. He'd been a grocer.
-> the_beard

=== the_beard ===
... 6
Sandra: I can't say nowt. I sold it. One afternoon, to a fella with a beard.
Sandra: Two thousand sentences. Then he gives us the contract, and I read him that out and all.
... 1
Sandra: Lovely, I did it. Never took in a word.
* Can't you get it back?
  Sandra: It's not a coat, pet.
* What did you get for it?
  Sandra: Two biscuits.
* ...
  Sandra: Our mam said, "And what if you need it?"
- Sandra: Fourteen hundred quid. For ever.
-> murder

=== murder ===
{ metres_left() < 1300: -> her_way }       // round the corner already, one way or the other
... junction grosvenor-crescent 80
{ metres_left() < 1250: -> her_way }
Voice: In one hundred yards, turn left. #radio
Sandra: Don't, pet, it's murder. Straight over, by the big white houses.
... turn grosvenor-crescent 70
~ her_road = took("grosvenor-crescent")
{ not her_road and near("grosvenor-place"): -> with_her }
-> her_way

=== her_way ===
Voice: Turn around when possible. #radio
Sandra: Shut your face, man. She's never been to Victoria on a Friday.
-> five_o_clock

=== with_her ===
Voice: You are on the fastest route. #radio
Sandra: You went with her. They all go with her. #sad
-> five_o_clock

=== five_o_clock ===
... 4
Sandra: That's five o'clock, that one. I'd been desperate since four.
{ with_her: Voice: You are on— #radio | Voice: Turn around— #radio }
Sandra: Hear it? Legs crossed.
... 2
Sandra: Next on the list was "Caution. Wet floor."
* [Switch her off.]
  Sandra: Ah, leave her, pet. She's nearly done.
* Did you make it?
  Sandra: I'd nineteen floors of a car park to do first.
* ...
  Sandra: Aye. I'd not interrupt her either.
- ... 2
Sandra: She thinks she's getting the twenty to six.
-> the_job

=== the_job ===
... 7
Sandra: I'm only down for a job. They were after somebody like the woman in the lifts.
* You are the woman in the lifts.
  Sandra: I know. I told us which floor to get out at.
* Did you tell them?
  Sandra: I thought I'd see if they noticed.
* ...
  Sandra: I was in the lift and all, on the way up. "Third floor."
- ... 2
Sandra: They said I was close.
-> one_stop

=== one_stop ===
... 7
Sandra: When I'm down here I get on a bus, of a night. Just the one stop.
* Where does it take you?
  Sandra: Round the corner. Then I walk back.
* Have they got you on there as well?
  Sandra: Oh, aye. I come with it.
* ...
  Sandra: It's warm, pet. It's somewhere to sit.
- ... 2
Sandra: It goes, "Please hold on." I never did that one. They've made it out of bits. #hold
... 1 #hold
Sandra: The "hold" is off "you are on hold".
... 4
Sandra: I get on, and I tell meself to hold on. #hold
... 3 #hold
Sandra: And I do. #hold
... 6 #hold
* I know a man who'd argue with you all the way home.
  ... 2 #hold
  Sandra: He'd have had us with him, then.
  ... 4
* What d'you talk about?
  Sandra: Doors, mostly.
* ... #10s
  ... 1
- -> the_queue

=== the_queue ===
... stopped 40 #hold
{ stopped() and metres_left() > 80:
  ~ lights = true
  Sandra: Eh, look at them all, sat there. They're waiting to be told.
- else:
  Sandra: Eh, look at that queue, over there. They're waiting to be told.
}
~ sound("a-cab-window-going-down")
... 2 #hold
Sandra: "Proceed to the route." #hold
... 1 #hold
{ lights:
  ... moving 10 #hold
}
~ sound("a-whole-queue-of-traffic-pulling-away")
... 2 #hold
Sandra: They've gone! Did you see that? They went! #happy
* { lights } It was the lights.
  Sandra: I know it was the lights. Don't tell us.
* { not lights } They were going anyway.
  Sandra: I know they were. Don't tell us.
* Do another one.
  Sandra: No. You want to stop while you're winning.
* ...
  Sandra: Don't say it, pet. I know. Let us have it.
- ... 3
Sandra: I told a lad in a pub it was us. He says, "Prove it."
... 1
Sandra: He's still standing clear of the doors.
-> the_envelope

=== the_envelope ===
... 7
Sandra: What's this on your dash, this envelope? Is it directions?
* It's a run. An old man called it.
  Sandra: Give it here. He wants it doing properly.
* We don't know what it is.
  Sandra: Haway, then. Pass us it.
* ...
  Sandra: I'll do it for you. I'll not charge.
- ~ sound("an-envelope-being-turned-the-right-way-up")
... 2
Sandra: "Turn left, Queen Square. Turn left, Theobalds Road. Turn around."
... 2 #hold
Sandra: Somebody's wrote that in. You only get "turn around" when you've cocked it up. #clean Somebody's wrote that in. You only get "turn around" when you've made a mess of it.
... 2
Sandra: I've done every road in Britain, pet. I'd never say that.
* Not ever?
  Sandra: I put a van in the harbour at Whitby. And I'd not say that.
* What would you say?
  Sandra: "Continue." Gray's Inn Road. It's dead straight, that. You'd be there.
* ...
  Sandra: "Turn around." No. I can't make it sound lost.
- -> arriving

=== arriving ===
{ clock() < 1320:
  ~ in_time = true
  Sandra: There's the coach! It's got its lights on! #happy
- else:
  Sandra: Is that it? That's it. That's its arse. #clean Is that it? That's it. That's its backside.
}
-> kerb

=== kerb ===                 // "You have arrived" and "Have I hell" come wherever you have got to, on purpose
{ clock() < 1320:
  ~ in_time = true
}
Voice: You have arrived. #radio
... 2 #hold
Sandra: Have I hell.
... 2
Sandra: Quarter to six, that one. I'd missed me train.
* Mind the step.
  ... 2
  Sandra: Oh, that was lovely. Don't sell it.
  ~ tip(6, "mind the step")
* How would you do it now?
  ... 4 #hold
  Sandra: You're here, pet. #hold
  ... 3 #hold
  Sandra: That one's not for sale.
  ~ tip(6, "one of her own")
* Stay in the warm a minute.
  Sandra: Don't be nice to us, pet. I'll start doing your meter.
  ~ tip(4, "a minute in the warm")
* ... #12s
  Sandra: You can talk now, pet. She's finished.
  ~ tip(4, "letting her finish")
- { her_road:
  ... 2
  Sandra: You never went with her, by them white houses.
  ... 1
  Sandra: They all go with her.
  ~ tip(3, "taking her word over hers")
  ... 1
}
~ gets_out("sandra")
~ sound("cab-door")
... 3
{
- gives_up:
  Sandra: "In two hundred yards, turn left." #outside
  ... 2
  Sandra: I know, man, I'm going. #outside
- in_time:
  ~ sound("coach-doors-hissing-open")
  ... 1
  Voice: Welcome aboard. Mind the step. #radio
  Sandra: Ta, pet. #outside
  ... 2
  Voice: Please fasten your seat belt. #radio
  Sandra: Give us a chance, man, I've just got on! #outside
  ... 2
  ~ sound("a-seat-belt-click-on-a-coach")
  ... 1
- else:
  ~ sound("coach-station-tannoy-chime")
  Voice: The ten o'clock service to Sunderland has now departed. #radio
  ... 2
  Sandra: Thank you, Sandra. #outside
  ... 2
  Voice: The next service is at eleven thirty. #radio
  Sandra: It's all right for you, you're indoors. #outside
}
~ leaves("the pull off a zip")
-> END

// ---- When the drive butts in. Half of it is hers and half of it is hers.

=== on_bump ===
{ once:
  - Sandra: "Caution. Uneven surface." My arse. #clean "Caution. Uneven surface." My backside.
  - Sandra: Mind me zip!
}
-> DONE

=== on_hard_brake ===        // "Please hold on" only once she has told us that she never did it
{
- the_queue:
  { once:
    - Sandra: "Please hold on." Bloody hell.
  }
- else:
  { once:
    - Sandra: "This vehicle is stopping."
  }
}
-> DONE

=== on_hard_corner ===
{ once:
  - Sandra: I'd have give you two hundred yards for that.
}
-> DONE

=== on_near_miss ===
{ once:
  - Sandra: "Please stand clear." Did you see his face?
}
-> DONE

=== on_crash ===
{ once:
  - Sandra: "Please wait for assistance."
}
-> DONE

=== on_airborne ===
{ once:
  - Sandra: "This lift is going up."
}
-> DONE

=== on_savoy ===
{ once:
  - Sandra: Do you know, I've told millions of people to do that, and I've never seen it.
}
-> DONE

=== on_speeding ===
{ once:
  - Voice: You are over the speed limit. #radio
    Sandra: Shut up, you. We've a coach.
}
-> DONE

=== on_lost ===
{ the_dash:
  { once:
    - Voice: Recalculating. #radio
      Sandra: You can hear us trying not to say something else.
  }
}
-> DONE

=== on_late ===
{ once:
  - Sandra: "We apologise for the delay." I never did, mind. I've never been sorry once.
}
-> DONE

=== on_stuck ===
{ once:
  - Sandra: "You are number fourteen in the queue."
}
-> DONE

=== on_smooth ===
{ once:
  - Sandra: "Enjoy your journey." I am, mind.
}
-> DONE

=== resume ===
{ once:
  - Sandra: Normal service.
}
-> DONE

=== lull ===
{ once:
  - { huw_ran: Sandra: I know this cab. You had Huw in it, the night of the Marathon. I was the rhino. | Sandra: I did the Marathon, in a rhino. The zip went at Greenwich. I was in it till the Tuesday. }
  - Sandra: I rang the gas once and got us. Half an hour, I was on hold to us.
  - Sandra: I bought a fridge with that fourteen hundred. Packed up at Easter. The new one's got us in it.
    Sandra: "The door is open." I says, I know it's open, man, I'm stood in it.
  - Sandra: Our mam rings the bank if I'm out. She says I've better manners on there.
  - Sandra: I'm the tills in our own supermarket. I've told meself to wait for assistance.
  - Sandra: There's a car wash in Hull. "Please remain in your vehicle." One fella did the weekend.
}
-> DONE

=== gives_up ===
Sandra: I'll walk, pet. I know the way. I ought to.
-> DONE
