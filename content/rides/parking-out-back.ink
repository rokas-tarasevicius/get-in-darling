# title: Parking Out Back
# about: Dale is giving his daughter away at St Paul's Cathedral at three o'clock. It is only small.
# month: 4
# shift: day
# order: 2
# time: 14:40
# passengers: dale
# cast: Kayla = dale-daughter
# pickup: blackfriars-road
# via: blackfriars-bridge
# dropoff: st-pauls
# minutes: 5
# goal: arrive-by 20 His daughter's getting married at three
# satnav: St Paul's Cathedral, London. Did you mean: London, Ontario?

// Everything Dale says is true. London, Ontario has a St Paul's, a Thames, a Covent Garden Market, a Blackfriars Bridge
// and a Dundas Street, which is the main one. Ten o'clock there is three o'clock here, so it really is the same minute.
// He is never surprised, only interested. Do not wink. If the listener gets there before him, good.
// For the voice: big and wide open, as if across a field, and delighted with all of it. A day driver has had Dougie, Carl and Geoff by now, three quiet men in three months. He is not the fourth.
// Nobody says "Ontario" until he has seen the dome. Before that he is a man with a very grand daughter and no money.
// He gets in at twenty to three so that an ordinary drive is on the steps as it strikes. Be quick and he is early, which is all he wanted.
// The choir is one woman and she has had her hip done. That is for the last line.

Dale: St Paul's Cathedral, please. The suit's a rental. The boots are mine. They're the good ones.
Dale: I never asked for a hat. I said St Paul's, and the fella went and got one.
Dale: My daughter's getting married there at three.
* St Paul's? How'd she swing that?
  Dale: She called the office. You get the lady Tuesdays and Thursdays.
* Who's she marrying, a prince?
  Dale: Cody. He's in eavestroughs.
* ...
  Dale: Two hundred dollars, and we stack our own chairs.
- Dale: It's only small. There's parking out back.
... 4
Dale: They're doing it in with the ordinary service. Saves heating the place twice.
Dale: There's a choir, as a rule. She's had her hip done.
... 5
-> kayla_said

=== kayla_said ===
Dale: Kayla said ten. I got off the plane, and my phone had moved it to three.
Dale: I thought that was considerate.
... 4
Dale: She said three hours on the plane. It was seven. I figured headwind.
... 5
{ time_for(12): -> dundas_street }          // the dome has to come up on the bridge
-> the_bins

=== dundas_street ===
Dale: She says I've got to see Dundas Street, with the lights on.
* There's no Dundas Street in London.
  Dale: It's the main one.
* Never been asked for that one.
  Dale: Really? Where do they have you take them?
* ...
  Dale: She says you can't miss it.
- ... 4
-> the_bins

=== the_bins ===
Dale: I'm in grain bins. You'd know one if you saw one. Round, with a lid on.
... 5
Dale: Her graduation was seeding. Her school play was harvest.
Dale: So she picked April. There's nothing doing in April.
... 2
Dale: I told her I'd be early.
... near blackfriars-bridge 150
-> the_dome

=== the_dome ===
{
- near("blackfriars-bridge"):
  Dale: That's the Thames? Kayla says you can wade it.
- been_past("blackfriars-bridge"):
  Dale: That was the Thames? Kayla says you can wade it.
}
... 3
{
- near("blackfriars-bridge") or been_past("blackfriars-bridge"):
  Dale: Now that is a bin. What do they keep in there?
- else:
  Dale: Over those roofs. Now that is a bin. What do they keep in it?
}
* That's St Paul's, sir.
  Dale: No, I'm after the cathedral.
* God, mostly.
  Dale: He's got some room.
* ...
  Dale: They've put a cross on the lid.
- ... 2 #hold
Dale: That's St Paul's? #hold
... 3 #hold
Dale: That's not it.
... 2 #hold
* Has yours got a dome, sir?
  Dale: It's got a ramp.
* Which London, sir?
  Dale: The one in Ontario.
* How long were you on that plane?
  Dale: Seven hours.
* ... #9s
  Dale: You're very good not to say.
- ... exactly 4 #hold
Dale: That wasn't a headwind.
... 5
Dale: They wanted my passport. Twice. I thought, that's thorough.
... 4
Dale: I got a minicab. I said Ontario. He said, "Certainly."
Dale: He set me down in Ontario Street. I thought, well, that's handy.
... 4
Dale: I'd better call her.
~ sound("a-phone-ringing-a-long-way-off")
... 4
-> the_call

=== the_call ===
Kayla: Dad! Where are you? #phone #happy #hold
Dale: I'm at St Paul's. #hold
Kayla: So am I! #phone #happy
... 3
-> so_am_i

=== so_am_i ===
Kayla: Did you come over Blackfriars Bridge? #phone
{
- near("blackfriars-bridge") or been_past("blackfriars-bridge"):
  Dale: Just now.
- else:
  Dale: One of them. They've got a few.
}
Kayla: Then you're right here! I'm at the back! What can you see? #phone #happy
... 2 #hold
Dale: A dome. #hold
... exactly 3 #hold
Kayla: Dad. Are you in England? #phone
{
- bumps() > 2 or rough():
  Dale: It would explain the driving.
- else:
  Dale: It would explain the steering wheel.
}
Kayla: Cody! He's in ENGLAND! #phone #laugh
... 4
Kayla: You said you'd be early. #phone #sad #hold
... 1 #hold
Dale: I've been here since six. #hold
... exactly 4 #hold
Kayla: It's okay. I can walk up on my own. It's only small. #phone
... 2 #hold
* Go in, sir. They've got one at three here and all.
  Dale: In there? Would they mind?
* { metres_left() > 80 } Tell her we're nearly there.
  Dale: We're nearly there, Kayla.
  Kayla: Nearly WHERE? #phone #laugh
* ... #12s
  Kayla: Dad? Is yours open? #phone
- ... 2
Kayla: They're all sitting down. Don't hang up. #phone
-> still_there

=== still_there ===
... 5
Kayla: Is it nice there, at least? #phone
Dale: A lady gave me a banana.
{ time_for(12):
  ... 8
  Dale: I'd put this place at four million bushels.
  Kayla: Dad. #phone
  Dale: Level full.
}
... 8
-> arriving

=== arriving ===
Dale: That's a lot of steps. I guess the parking's out back.
-> kerb

=== kerb ===
{ gives_up: -> by_foot }
~ sound("cathedral-bells")
... 2
{ late(): -> gone_three }
{ clock() < 896: -> early }          // four minutes to three, or better
-> three_oclock

=== early ===
Kayla: It's not even ten yet, Dad. You're early. #phone
Dale: I said I would be.
~ tip(4, "getting him there early")
-> how_do_i_look

=== three_oclock ===
Kayla: They're starting. It's ten o'clock. #phone
Dale: It's three o'clock.
-> how_do_i_look

=== gone_three ===
Kayla: They held it for you. It's gone ten. #phone
Dale: It's gone three.
-> how_do_i_look

=== how_do_i_look ===
... 3
Dale: How do I look?
* I like the boots, sir.
  Dale: They're the good ones. #again
* You'll do.
  Dale: That's what I said about Cody.
* ...
  Dale: No. Well. It's only the phone.
- Dale: Thank you. You've been very courteous.
~ gets_out("dale")
... 4
-> up_the_steps

=== by_foot ===
// He has had enough of us, and he has walked from Ontario Street. He can walk from here.
~ gets_out("dale")
~ sound("work-boots-walking-away")
... 4
Kayla: What are you doing? #phone
Dale: Walking. You can't miss it. I can see the lid. #outside
... 3
~ sound("cathedral-bells")
... 4
-> up_the_steps

=== up_the_steps ===
Dale: Excuse me. I'm walking my daughter up. #outside
... 3
Dale: He said, "Certainly." He's opening the big one. #outside
~ sound("an-organ-and-another-organ")
... 3
Kayla: Is that your organ or mine? #phone
Dale: I think that's both. #outside
... 2
Dale: I've got my arm out. #outside
Kayla: I've got it. #phone #whisper
... 3
Kayla: Left foot. #phone
Dale: I know. I practised with the dog. #outside
~ sound("a-very-large-choir")
... 5 #hold
Kayla: What's that? #phone
... 2
Dale: They've laid on a choir. #outside #hold
~ tip(7, "being very courteous")
~ leaves("a hired silk hat with a Canadian twenty in it")
... 4
-> END

// ---- When the drive butts in. He sells machinery and lives on a gravel road. Nothing here is news.
// Once she is on the phone it is her wedding, and she can hear this driver too.

=== on_hard_brake ===
{
- so_am_i:
  { once:
    - Kayla: What was that? #phone
      Dale: That's how they stop.
  }
- not the_dome:
  { once:
    - Dale: Deer?
    - Dale: Another one?
  }
}
-> DONE

=== on_crash ===
{
- so_am_i:
  { once:
    - Kayla: Dad? Was that you? #phone
      Dale: It was near me.
  }
- not the_dome:
  { once:
    - Dale: Well, now he's met you.
  }
}
-> DONE

=== on_bump ===
{ not the_dome:
  { once:
    - Dale: We've got a road like that at home. It's forty miles long.
  }
}
-> DONE

=== on_near_miss ===
{ not the_dome:
  { once:
    - Dale: You know that fella?
  }
}
-> DONE

=== on_airborne ===
{ not the_call:
  { once:
    - Dale: Was that a hill? We don't have those.
  }
}
-> DONE

=== on_savoy ===
{ not the_call:
  { once:
    - Dale: Do they do that in a tractor?
  }
}
-> DONE

=== on_red_light ===
{ not the_call:
  { once:
    - Dale: We've got a light at home. We took a vote on it.
  }
}
-> DONE

=== on_speeding ===
{ not the_dome:
  { once:
    - Dale: What's the hurry? ...Right. It's me.
  }
}
-> DONE

=== on_stuck ===
{
- so_am_i:
  { once:
    - Kayla: Are you moving? #phone
      Dale: Not so you'd notice.
  }
- not the_dome:
  { once:
    - Dale: Line of cars like this, at home, somebody's died.
  }
}
-> DONE

=== on_late ===
{
- so_am_i:
  { once:
    - Kayla: How far are you? #phone
      Dale: I can see it. It's not getting any bigger.
  }
- not the_dome:
  { once:
    - Dale: I don't like to ask. Is there a shorter one?
  }
}
-> DONE

=== on_lost ===
{
- still_there:
  { once:
    - Dale: I think we've had this river.
      Kayla: Did you wade it? #phone
  }
- not the_dome:
  { once:
    - Dale: I don't like to say. I think I walked up this one.
  }
}
-> DONE

=== on_thunder ===
{ not the_call:
  { once:
    - Dale: Good. The ground could use it.
  }
}
-> DONE

=== resume ===
{ not the_dome:
  { once:
    - Dale: Anyhow.
  }
}
-> DONE

=== lull ===
{
- still_there:
  { once:
    - Kayla: You still there? #phone
      Dale: Still here.
    - Kayla: Cody's mom's asking if you found parking. #phone
      Dale: Not yet.
  }
- not the_dome:
  { once:
    - Dale: Everybody's out running. I thought, what's after them?
    - Dale: Cody asked me for her hand in the Canadian Tire. I was holding a hose.
  }
}
-> DONE

=== gives_up ===
Dale: I'll walk it from here. I'm getting used to it.
-> DONE
