# title: Half past one
# about: Bex is three minutes late for the only half past one of the year that does not exist.
# month: 3
# shift: night
# order: 3
# time: 02:33
# passengers: bex
# pickup: blackfriars-road
# dropoff: waterloo-bridge
# minutes: 6
# goal: arrive-by 22 He might still be there
# keeps: jonty_bex
# off: jonty_bex = "nothing"
# satnav: It knew what time it was.

VAR jonty_bex = "nothing"      // "told": you said out loud what they promised each other in February. "nothing": you did not
VAR how_it_went = false        // this ride only: you told them they had said they would see how it went
VAR our_side = false           // this ride only: he is on the same pavement as the cab, so there is nothing to turn round for

// They promised it in fog, in this cab, six weeks ago, and asked the cab to remember it.
// The last fare did her belt up while this hour went. So Bex does the sum by herself, and quickly, and nobody explains the clocks to her.
// Both of them have remembered every word. Each lets the driver see it, and neither tells the other.
// It is always "this cab" and never "you were driving": in February it may have been Terry.
// The road goes over the bridge, round at the Strand and half way back. He is on the far pavement, walking off,
// the first time over. Once she is looking for him nothing else may talk.
// The ring is off a gate, whatever you answer. In November it rolls out from under the seat, or it is on her thumb.

Bex: Waterloo Bridge. The middle. I'm three minutes late. That's all right, three minutes, isn't it?
* Three minutes is nothing.
  Bex: That's what I said. I said it to a cloud, but I said it.
* Late for what?
  Bex: Nothing. A thing. Half past one.
* ...
  Bex: You could have just said yes.
- Bex: My watch says one thirty-three.
* It's two thirty-three.
  Bex: It's never. It was one o'clock half an hour ago.
* They've changed the clocks.
  Bex: I know they have. That's the whole point.
* ...
  Bex: What's your clock say two for?
- -> sums

=== sums ===
Bex: He picked it. He said, when the clocks change, you get an hour for nothing.
... 2
Bex: That's October. #scared
... 2
Bex: So it's one o'clock. #hold
... 1 #hold
Bex: And then it's two. #hold
... 2 #hold
Bex: So when's half past one?
* There isn't one.
  Bex: There's always a half past one! There's two a day!
* The last fare had it.
  Bex: Well, can they not give it back?
* ... #6s
  Bex: They can't have just not done one. People have got plans.
- ... 2 #hold
Bex: Fuck. #hold #clean Flip.
... 1 #hold
Bex: One in the whole year, and he's picked it. I'm marrying an idiot. Go on, go! #shout
-> flat_out

=== flat_out ===
* Marrying?
  Bex: I never said marrying.
* [Put your foot down.]
  Bex: That's it. Is that it? Is there any more?
* ...
  Bex: I didn't say marrying. I said... just drive.
- ... 6
Bex: I was early, as well! I've been round the corner since ten, so as not to be early.
Bex: I've painted a cloud. It's for the under-fives. It's the most frightening cloud you've ever seen.
... 6
Bex: What if he's gone? I'd have gone. I'd have given it ten minutes. #hold
... 4 #hold
Bex: Twenty.
... 6
// The bridge is half way, so what can wait has to ask the road and the speedometer, not the clock.
{ metres_left() > 1500 or (metres_left() > 1300 and mph() < 30): -> not_the_good_half | -> oh_no }

=== not_the_good_half ===
Bex: I've not told anybody. They'd want to know what he's called.
* What is he called?
  Bex: Jonty. That's as far as we got.
* You don't know his name?
  Bex: I know half of it. It's not the good half.
* ...
  Bex: It's Jonty. I know. I've been putting off saying it.
- Bex: We don't do soulmates in Hull. We do "he's all right".
* And is he?
  Bex: I've only met him the once.
* That's not very romantic.
  Bex: It's the top one. There's nothing over it.
* ...
  Bex: My mam said it in her wedding speech. There were gasps.
- ... 3
-> oh_no

=== oh_no ===
Bex: He was trying to cheer up a lamp post. And I thought, oh no. #whisper #hold
... 8
-> this_cab

=== this_cab ===
Bex: We got a cabbie to remember it for us. I said we'd have lost it by the Tuesday.
* That was this cab.
  Bex: It never was.
* And had you?
  Bex: Had I heck.
* ...
  Bex: I know. Who does that to a cabbie?
- ~ sound_on("the-indicator-ticking")
... 3 #hold
Bex: I know that noise. #shocked
... 2 #hold
Bex: He thought that was my heart.
... 2
~ sound_off("the-indicator-ticking")
{ been_past("waterloo-bridge") or metres_left() < 1000 or (metres_left() < 1250 and mph() > 30): -> no_time_to_ask | -> still_got_it }

=== still_got_it ===
Bex: Have you still got it? What we said? #whisper
* All of it.
  Bex: Oh, God. So have I.
* Got what?
  Bex: That's it. Say that. I've still got all of it. #whisper
* ...
  Bex: Good. Don't tell me. I've still got all of it. #whisper
- ... near waterloo-bridge
-> the_bridge

=== no_time_to_ask ===
Bex: I've not lost it. I've still got all of it. #whisper
... near waterloo-bridge
-> the_bridge

=== the_bridge ===
{
- near("waterloo-bridge"): -> put_it_back
- been_past("waterloo-bridge"): -> gone_over_it
- not_there_yet: -> arriving
- else: -> not_there_yet
}

=== not_there_yet ===
Bex: It's that one. The one with the view.
... near waterloo-bridge
-> the_bridge

=== put_it_back ===
Bex: They've put it back. #whisper
... 3
{ mph() < 30 and time_for(6):
  Bex: It was all fog, last time. That was the undercoat.
  ... 2
}
Bex: He's not here. #hold
... 4 #hold
{ metres_left() < 350:                 // you came at it from the other end, or you have turned round already
  ~ our_side = true
  Bex: Down the end. Is that him? I've never seen him in focus.
- else:
  Bex: Other side. Is that him? I've never seen him in focus.
}
Bex: He walks like he's carrying a ladder. That's him.
{
- not our_side:
  Bex: Where's he going? He lives in Gloucestershire! Turn round! #shout
  -> turn_round
- stopped():
  Bex: Where's he going? He lives in Gloucestershire! #shout
- else:
  Bex: Where's he going? He lives in Gloucestershire! Stop! #shout
}
-> arriving

=== gone_over_it ===                   // you took her at her word, and were off the other end before she had looked up
Bex: Was that the bridge? #shocked
... 1 #hold
Bex: There was a lad on it. He walked like he was carrying a ladder.
... 3 #hold
Bex: That was him! Turn round! #shout
-> turn_round

=== turn_round ===
~ goal("do savoy 1 That was him")
... savoy 12
{ did("savoy"):
  Bex: Fuck! I meant a three-point turn! #laugh #clean Flip! I meant a three-point turn!
- else:
  Bex: Go round, then! Go round! I'll watch him. #shout
}
{ time_for(12):
  ... 6
  Bex: He's stopped. He's looking at the river. No, he's off again.
}
-> arriving

=== arriving ===
Bex: There. By the lamp post. It would be.
-> kerb

=== kerb ===
{ gives_up:
  Bex: Hang on. That's him. He's walked it. #shocked
}
Bex: He's got chips.
... 2
Bex: Have I got paint on my face?
* Only your ear.
  Bex: That's all right. He likes ears.
* [Open the door for her.]
  Bex: All right, all right.
* ...
  Bex: All right. Don't go on.
- ~ gets_out("bex")
~ sound("cab-door")
... 3
Bex: You're shorter. #outside
... 2
Jonty: So are YOU! Loads! #outside #happy
... 2
Jonty: I was watching my PHONE. It was twelve fifty-nine, and then it was two. I thought I'd BLINKED. #outside
Bex: You were walking off. #outside
Jonty: Yours keep going COLD. So I eat them, and I go and get you some MORE. #outside
Bex: How many have you had? #outside
{ late(): Jonty: Six. #outside #sick | Jonty: Four. #outside #sick }
... 3
Jonty: It's the CAPTAIN! #outside #happy
... 2
Jonty: I mean, I don't remember ANYTHING about it. Do you? #outside
Bex: No. Nothing. I was just passing. #outside
... 3
Bex: You'd know. What was it we said? #outside
* You said you'd marry each other.
  -> told
* You said you'd see how it went.
  ~ how_it_went = true
  ... 3
  Bex: That sounds like me. #outside
  Jonty: It's VERY sensible. #outside #sad
* ... #12s
  Jonty: They must get a LOT of people in. #outside
  Bex: It can't have been much, then. #outside
- -> not_told

=== told ===
~ jonty_bex = "told"
... 3 #hold
Jonty: I've got a RING. #outside #whisper
Bex: You said you'd forgotten. #outside
Jonty: You said you were just PASSING. #outside
... 2
Jonty: It's off a gate. It's GALVANISED. It won't ever rust. #outside
... 3
Bex: It's massive. #outside #whisper
... 2
Bex: What's your last name? #outside
Jonty: Askew. #outside
... 2
Bex: Bex Askew. I'll sound like a shelf. #outside
... 3
Jonty: Is that a YES? #outside #whisper
Bex: Give us a chip. #outside
~ tip(10, "remembering it for them")
~ leaves("one chip")
~ mess(1)
-> END

=== not_told ===
~ jonty_bex = "nothing"
... 3
Bex: What's your last name, any road? #outside
Jonty: Askew. #outside
... 2
Bex: Bex Askew. I'd sound like a shelf. #outside
~ sound("boots-walking-to-the-railing")
... 3
Jonty: Can you have these? I can't LOOK at them. #outside
~ sound("cold-chips-landing-on-the-back-seat")
... 2
{ how_it_went:
  Jonty: That's not what we SAID. #outside #whisper
}
Jonty: I've got a RING. It's off a gate. #outside #whisper
... 3 #hold
Jonty: Bex ASKEW. #outside #whisper
{ how_it_went:
  ~ tip(5, "seeing how it goes")
- else:
  ~ tip(5, "not saying")
}
~ leaves("a portion of chips, gone cold")
~ mess(1)
-> END

// ---- When the drive butts in. She wants it faster, and she feels sick. From the bridge on she has only got eyes for him.

=== on_hard_brake ===
{
- the_bridge:
  -> DONE
- flat_out:
  { once:
    - Bex: What are you stopping for? #shout
    - Bex: I do want to get there. In one piece, if you've got it.
  }
- else:
  { once:
    - Bex: Steady. It's three minutes. Nobody's having a baby.
  }
}
-> DONE

=== on_hard_corner ===
{ flat_out and not the_bridge:
  { once:
    - Bex: A lemon's just gone past me.      // Helen left it. Nobody but you knows what it is worth
    - Bex: I've slid right down this end. Keep going.
  }
}
-> DONE

=== on_bump ===
{ not the_bridge:
  { once:
    - Bex: I've had nothing but tea. It's still in there. I heard it.
  }
}
-> DONE

=== on_crash ===
{ once:
  - Bex: Does it still go? Then go! #shout
}
-> DONE

=== on_red_light ===
{ flat_out:
  { once:
    - Bex: Good.
  }
}
-> DONE

=== on_speeding ===
{ flat_out and not the_bridge:
  { once:
    - Bex: I'll have the points. I can't even drive.
  }
}
-> DONE

=== on_stuck ===
{ not the_bridge:
  { once:
    - Bex: I could run it. I've got my boots on.
  }
}
-> DONE

=== on_late ===
Bex: Don't look at the clock. I'm not looking at it.
-> DONE

=== on_savoy ===
{ flat_out and not the_bridge:
  { once:
    - Bex: That's back the way we came! #shout
  }
}
-> DONE

=== resume ===
{ once:
  - Bex: Go on. I'm fine.
  - Bex: Right. Where are we?
}
-> DONE

=== lull ===
{
- turn_round or our_side:
  { once:
    - Bex: He's found a lamp post. He'll be a minute.
    - Bex: Don't lose him. I've only just got the one.
  }
- flat_out:
  { once:
    - Bex: I've been sick twice. It's not even drugs, this time.
    - Bex: You don't go up a ladder, for a big sky.
      Bex: You stand still, and they wind it up past you.
  }
}
-> DONE

=== gives_up ===
Bex: Let us out. I'll run it.
-> DONE
