# title: Great Costume
# about: An undertaker's hearse has failed on Halloween. All the way to the river people think he is a show, and he answers every question truthfully.
# month: 10
# shift: night
# order: 1
# time: 21:30
# passengers: ambrose
# cast: Nurse = party-nurse
# pickup: the-hole
# via: york-buildings
# dropoff: savoy-chapel
# minutes: 7
# goal: slow At a walk, please

// Ambrose never contracts a verb, never hurries, and never tells a lie. That is why they all turn up.
// He is not disapproving. In forty-nine years nobody has ever cheered, and he moves people to the left, for the light.
// The street is quick and loud and he is neither. Do not let him catch it.
// The dead man is George, off the door of the Savoy. Everybody has asked after his knees since January. Nobody knew his other name.
// Clues other rides lean on: Lower Robert Street, off York Buildings, goes dark. One New Year's Eve there was a taxi in it with its lights off,
// and somebody laughed. It ran both ways then. (That was 1979, and Mr Prewitt and Laurie. Ambrose does not know that and nobody says so.)
// The tunnel is 66 metres, about ten seconds, so he asks the driver to stop in it. If the driver does not, he tells it on the far side, as somewhere else.
// The crumpet's hat is a pat of butter. We hear so on Kingsway, for a photograph. It comes off in the dark.
// Nobody in the chapel ever finds out it was real. The last answer is what every cabbie has said at the Savoy since January. Nobody points at it.

VAR george_knees = false            // from just-george: true if the lady from Oslo left him two knitted knee warmers in this cab
VAR in_the_dark = false             // this ride only: you stopped for him in Lower Robert Street
VAR at_a_walk = false               // this ride only: you kept it slow as far as the river
VAR on_foot = false                 // this ride only: they are walking behind you, and there is a new limit

Ambrose: Good evening. The hole is a coincidence.
* Is that what I think it is?
  Ambrose: It is a coffin. My hearse has failed. We do not say died.
* Is he extra?
  Ambrose: He is luggage. I would ask you not to say so in front of him.
  Ambrose: The hearse has failed. We do not say died.
* ...
  Ambrose: No. People do not know what to say. The hearse has failed. We do not say died.
- Ambrose: Would you keep still, driver? Most of my gentleman is on the pavement.
... pull over 25
~ props("coffin")
~ sound("something-long-going-into-a-taxi-diagonally")
... 2
Ambrose: There will be two feet of my gentleman out of the window.
Ambrose: Not his feet. Those are by your ear.
-> two_deaths

=== two_deaths ===
... 1
Reaper: That's a proper weight, is that. Is there a real one in there? #outside
Ambrose: Yes.
Reaper: Brilliant. #outside #happy
... 2
Reaper: We've both come as Death. We should have rung each other. #outside
Ambrose: You lifted beautifully, the pair of you.
... 1
Ambrose: The Savoy Chapel, please, driver. At a walk.
-> kingsway

=== kingsway ===
... near kingsway 80
~ sound_on("the-dead-having-a-nice-time")
Nurse: Great costume! #outside #shout
Ambrose: Thank you. I am working.
~ sound("a-great-deal-of-cheering")
... 3
Ambrose: Forty-nine years I have walked in front of these. Nobody has ever cheered.
* What do they do?
  Ambrose: They look at their shoes.
* Give them a wave.
  ~ sound("a-great-deal-more-cheering")
  ... 2
  Ambrose: I only touched the brim. #shocked
* ...
  Ambrose: They remember something that they have to do on the other side of the road.
- ... stopped 30
Nurse: What's it from? Is it a show? #outside
* It's a funeral.
  Nurse: Don't tell me who did it! #outside
* Ask him.
  Nurse: He won't come out of it, will he? Look at him. He's marvellous. #outside
* ... #6s
  Nurse: They're not allowed to say, are they? #outside
- Nurse: What time's it on? #outside
Ambrose: At ten o'clock, madam. The Savoy Chapel.
Nurse: Is there any tickets left? #outside
... 2 #hold
Ambrose: There is plenty of room.
-> the_photograph

=== the_photograph ===
... stopped 25
{ stopped():
  Ambrose: There is a crumpet at the window.
- else:
  Ambrose: There is a crumpet running beside us.
}
Crumpet: Can I get one with it? #outside
Ambrose: You may, sir. A little to your left. You have a lamp post coming out of your butter. #hold
~ sound("a-phone-taking-a-picture")
Crumpet: Do a scary face! #outside
... 2 #hold
Ambrose: This is the only one I have.
~ sound("a-phone-taking-a-picture")
Crumpet: Oh, that's horrible. That's perfect. Cheers. #outside #happy
-> the_door

=== the_door ===
... 46% 60
Ambrose: There is no family.
... 3
Ambrose: He was on a door. Thirty-four years.
* Which door?
  Ambrose: The Savoy.
* A bouncer?
  Ambrose: A doorman. At the Savoy.
* ...
  Ambrose: The Savoy.
- ... 4 #hold
* George?
  Ambrose: You knew him.
* How's his knees?
  Ambrose: Much better, thank you.
* ... #10s
  Ambrose: You will have known him as George.
- ... 5 #hold
Ambrose: Nobody could tell me George what. It is Pettifer. I had it from his library ticket.
... 2
Ambrose: He had the one book out. "The Pennine Way on Foot."
... 2
Ambrose: He had renewed it thirty times.
{ george_knees: -> the_knees }
-> ten_o_clock

=== the_knees ===
... 4
Ambrose: There were two knitted knee warmers in his locker, marked for a Mr Just.
* They're his.
  Ambrose: Then they may stay on.
* It's a long story.
  Ambrose: I have put them on him. It is a cold chapel.
* ...
  Ambrose: I did not like to leave them. I have put them on him.
- -> ten_o_clock

=== ten_o_clock ===
... 4
Ambrose: He came off at ten. I thought that he would like to keep to it.
-> his_door

=== his_door ===
{ not been_past("savoy"):                              // the chapel is round the back of it, so it comes up twice
  ... near savoy 240
}
{
- near("savoy"):
  Ambrose: This is his door. Gently, please.
  ... 4 #hold
  Ambrose: There is a young man on it. He has a wire in his ear.
  ... 2 #hold
  Ambrose: He has taken off his hat to us.
  ... 4 #hold
  Ambrose: No. It has come off. It is too big for him.
- been_past("savoy"):
  Ambrose: That was his door, back there. There is a young man on it, in a hat that is too big for him.
- else:
  Ambrose: I had thought that we might go by his door. It is no matter. He has seen it.
}
... 6
-> the_adelphi

=== the_adelphi ===
{ near("lower-robert-street") and metres_left() < 400: -> stop_here }
-> go_down

=== go_down ===
... last 720 60
Ambrose: Go down under the Adelphi, if you would.
Ambrose: I like them to have one minute with nobody shouting.
{ metres_left() < 330: -> the_dark }                  // he has been down there already, and nobody said
~ reroute("lower-robert-street")                      // the end of the road, until he has had his minute. That is what keeps the cab standing in it
... last 85 360                                        // the top of York Buildings
Reaper: Left hand down! You've got a foot, that side! #outside #shout
Ambrose: We need two.
Ambrose: Mind his head.
... last 26 120                                        // seven metres into the dark
{ near("lower-robert-street") or on_road("Lower Robert Street"): -> stop_here }
~ reroute("savoy-chapel")
-> the_dark

=== stop_here ===
~ tunnel(true)
Ambrose: Stop here, please, driver.
{ not go_down:
  Ambrose: One minute, with nobody shouting.
}
{ not stopped():
  ... pull over 14
}
{ not stopped():                                      // it lets go of the story a few yards before the cab has stood still
  ... exactly 3 #hold
}
{ stopped() or (mph() < 12 and near("lower-robert-street")):
  ~ in_the_dark = true
}
-> the_dark

=== the_dark ===
~ sound_off("the-dead-having-a-nice-time")
{ in_the_dark:
  ... exactly 4 #hold
  ~ sound("a-drip-on-a-cab-roof")
  ... exactly 5 #hold
  Ambrose: I met a taxi in here once, with its lights off. #hold
- else:
  ~ tunnel(false)
  ... 3
  Ambrose: It goes quite dark, down there. I met a taxi in it once, with its lights off. #hold
}
... exactly 2 #hold
Ambrose: One does not hoot. #hold
... exactly 3 #hold
Ambrose: It was New Year's Eve. One could come up it, then. I had a gentleman aboard. #hold
Ambrose: So I put mine out as well. #hold
... exactly 3 #hold
Ambrose: Somebody laughed. #hold
... exactly 3 #hold
Ambrose: I knew that it was not mine. #hold
... exactly 3 #hold
* And then it goes dark.
  Ambrose: You say that as if it were written down.
* When was this?
  Ambrose: A good while ago. I had hair.
* ...
  Ambrose: You may breathe, driver. People forget to.
- -> the_mirror

=== the_mirror ===
{ in_the_dark and not near("lower-robert-street") and not on_road("Lower Robert Street"):       // he could not wait, and it is light again
  ~ in_the_dark = false
}
{ in_the_dark:
  ... exactly 2 #hold
- else:
  ... stopped 30
}
~ sound("a-great-many-feet-walking-in-step")
... exactly 3 #hold
~ sound("a-great-many-feet-stopping")
... exactly 2 #hold
{ in_the_dark:
  Nurse: I can't see anything. #outside #whisper #hold
  Reaper: You're not meant to. It's good, is this. #outside #whisper #hold
  ... exactly 3 #hold
}
Ambrose: Would you look in your mirror, driver?
* What do they want?
  Ambrose: I believe that they want to see how it ends.
* Shall I lose them?
  Ambrose: With him out of the window?
* ...
  { winning("slow"): Ambrose: They have fallen into step. It takes my own men a year. | Ambrose: They are quite out of breath. }
- Ambrose: Two Deaths, a nurse, a dozen skeletons.
{ not winning("slow"):
  Ambrose: They have run. I have never known anybody run to one.
}
... exactly 2 #hold
Ambrose: The crumpet has taken off his butter. #hold
... exactly 4 #hold
{ in_the_dark:
  Ambrose: Thank you, driver. He has had his minute.
}
-> walking_behind

=== walking_behind ===
~ reroute("savoy-chapel")
~ at_a_walk = winning("slow")
{ stopped():
  ~ on_foot = true
  ~ no_goal("slow")
  ~ goal("slow 10 They are on foot")
}
Ambrose: At their pace, if you would.
~ sound_on("a-dozen-skeletons-walking-in-step-behind-you")
... moving 15
... 6
~ tunnel(false)
Ambrose: In May I had a widow in the front row, and a lady from the bowls club. #hold
... 2 #hold
Ambrose: The bowls club took it harder.
... 7
Ambrose: I told the chaplain that there would be two of us.
Ambrose: He asked who the other one was. #hold
... 2 #hold
Ambrose: I said, "You."
-> arriving

=== arriving ===
Ambrose: By the lamp, please. As you would for a duchess.
-> kerb

=== kerb ===
{ gives_up: -> carried }
~ sound_off("a-dozen-skeletons-walking-in-step-behind-you")
{ on_foot and not winning("slow"):
  ~ at_a_walk = false
  Ambrose: The crumpet is some way back. We shall wait for him.
  ~ sound("a-lot-of-foam-running")
  ... 2
}
{ clock() >= 1320:
  Ambrose: It has gone ten. He is on overtime.
}
{
- at_a_walk and smooth():
  ~ tip(9, "as you would for a duchess")
  Ambrose: If you ever tire of your own trade, driver, you might think of mine.
- else:
  ~ tip(3, "he has arrived")
  Ambrose: He has arrived. I shall have to straighten him.
}
~ gets_out("ambrose")
~ props("")
~ sound("two-deaths-saying-one-two-three-lift")
... 3
Nurse: Can we sit anywhere? #outside
Ambrose: Anywhere you like, madam. The front is free. #outside
... 3 #hold
Crumpet: Is it immersive? #outside #whisper
Ambrose: Eventually. #outside
~ sound("a-crumpet-stuck-in-a-chapel-door")
... 2
Ambrose: Diagonally, sir. #outside
~ sound("a-heavy-old-door-closing")
... 5 #hold
~ sound("an-organ-playing-something-you-nearly-know")
... 6 #hold
~ sound("a-dozen-skeletons-saying-amen")
... 4 #hold
~ sound("a-crumpet-crying")
... 5 #hold
~ sound("a-heavy-old-door-opening")
... 1
Reaper: Four stars. Bit slow in the middle. #outside
Nurse: What time's the second house? #outside
Ambrose: There is only the one. #outside
Nurse: Does he not come out at the end? #outside
Ambrose: Not as a rule, madam. #outside
... 3
Crumpet: That bit where he had nobody. #outside #cry
... 2 #hold
Reaper: I couldn't get a seat. #outside
... 5 #hold
* Shall I tell them?
  ... 2
  Ambrose: And spoil it? #outside
* They think it's a show.
  Ambrose: I have had a good deal worse from families. #outside
* ... #8s
  Ambrose: You would like to tell them. #outside
  ... 2
  Ambrose: And spoil it? #outside
- ... 3
Reaper: After you. Mind the step. After you. #outside
~ sound("a-dozen-skeletons-saying-thank-you-one-at-a-time")
... 3 #hold
Reaper: It's a right heavy door, is that. #outside
* How's the knees?
* ... #6s
  Ambrose: How are the knees? #outside #hold
- ... 1 #hold
Reaper: Shocking. Thanks for asking. #outside #hold
... 3 #hold
~ leaves("a programme, made out of a flyer. It has his whole name in it")
-> END

=== carried ===                 // he has had enough of you, wherever that is. There is no chapel here
~ gets_out("ambrose")
~ props("")
~ sound("two-deaths-saying-one-two-three-lift")
... 2
Reaper: Which way is it? #outside
Ambrose: Towards the river. #outside
Nurse: Is this part of it? #outside
Ambrose: Very much so, madam. #outside
~ sound("a-great-many-feet-walking-in-step")
... 4 #hold
~ leaves("a programme, made out of a flyer. It has his whole name in it")
-> END

// ---- When the drive butts in. There are two in the back, and only one of them can be hurried. Nothing breaks in while he is telling you who it is.

=== on_hard_brake ===
{ not two_deaths or (the_door and not his_door): -> DONE }
{ once:
  - Ambrose: My gentleman has come forward.
  - Ambrose: He is asking to get out, driver. It is a little soon.
}
-> DONE

=== on_bump ===
{ not two_deaths or (the_door and not his_door): -> DONE }
~ sound("a-knock-on-the-inside-of-some-wood")
{ once:
  - Ambrose: That was only the road.
  - Ambrose: That was also the road.
}
-> DONE

=== on_hard_corner ===
{ not two_deaths or (the_door and not his_door): -> DONE }
{ once:
  - Ambrose: He has taken the wig off a judge.
}
-> DONE

=== on_savoy ===
{ not two_deaths or (the_door and not his_door): -> DONE }
{ once:
  - Ambrose: They have all ducked. It looked rehearsed.
}
-> DONE

=== on_near_miss ===
{ not two_deaths or (the_door and not his_door): -> DONE }
{ once:
  - Ambrose: I have only the one with me, driver.
}
-> DONE

=== on_crash ===
{ the_door and not his_door: -> DONE }
{ once:
  - Ambrose: Is anybody hurt? I ask as a private person.
}
-> DONE

=== on_speeding ===
{ not two_deaths or (the_door and not his_door): -> DONE }
{ once:
  - Ambrose: There is no hurry. He has been early for everything this week.
}
-> DONE

=== on_airborne ===
{ not two_deaths or (the_door and not his_door): -> DONE }
{ once:
  - Ambrose: Not yet, driver. He is not expected up there until ten.
}
-> DONE

=== on_stuck ===
{ not kingsway or (the_door and not his_door): -> DONE }
{ once:
  - Ambrose: They have all stopped to look at him. People generally speed up.
}
-> DONE

=== on_lost ===
{ the_door and not his_door: -> DONE }
{ once:
  - { his_door: Ambrose: He would have told you a quicker way, and been charming about it. | Ambrose: We are not expected in this direction, driver. }
}
-> DONE

=== on_smooth ===
{ kingsway and not the_door:
  { once:
    - Ambrose: My gentleman is quite level. I could not have done it better with four men.
  }
}
-> DONE

=== resume ===
{ once:
  - Ambrose: I shall go on.
}
-> DONE

=== lull ===
{ not kingsway or (the_door and not his_door): -> DONE }
{ once:
  - Ambrose: I went to a party once. They asked me what I did. I was home by eight.
  - Ambrose: A child will wave, now and then. I look straight ahead. I cannot speak for the gentleman.
  - Ambrose: My neighbours stand up very straight when I say good morning.
  - Ambrose: People ask whether it gets one down. I say that one is out in the fresh air.
}
-> DONE

=== gives_up ===
Ambrose: We shall carry him from here, driver. There is no shortage of hands.
-> DONE
