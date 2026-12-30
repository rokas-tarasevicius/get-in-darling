# title: Nineteen
# about: Imogen ran Leon over sixteen years ago tonight. They have dinner every year, and have never agreed how fast she was going.
# month: 7
# shift: day
# order: 3
# time: 18:45
# passengers: imogen, leon
# pickup: methley-street
# via: leons-crossing
# dropoff: the-cut
# minutes: 6
# goal: smooth 0.7 He's marking you against her
# satnav: Please observe the speed limit.

// A double act. He does the jokes and she says one word. He has a new audience every year, and this year it is you.
// It starts round the corner from Kennington Cross, so that he can finish the story before we get to the place where it happened.
// He does not know about the note until she says his name. Let him have the silence, and then let him hoot.
// The first sign that he knows what it was is that he does not want to do nineteen. Do not point at it.
// Somebody with both hands on the wheel may just do the nineteen, and not press anything. That is as good as saying yes, so the answers come back together there.
// "You'd think I'd have had time to get out of the way" is a joke at the start and the whole of it at the end. Nobody says so.
// The red on that crossing is longer by exactly as long as she looked down at the radio. He gets there by himself, in how_long, and nobody spells it out.
// Shared with the night's version (the-slow-corner): the box on the map that asks for a name, four seconds, "It's not a rule. It's a note",
// that he drives everybody mad with eleven, and that she ordered a pudding tonight and he ate it.
// Nobody says anything about the pudding.
// The pea on the floor is left over from two-together, at lunch time. It is only a pea if you were not there. He is using it as a spirit level.

VAR pea_gone = false    // this ride only: you took a corner too hard, and it went

Leon: This is Imogen. She ran me over. She's getting the starters. #hold
* [Do up the clamps.]
  Leon: Front two first. Lovely. You've done this before.
* We've met. Evening, Imogen.
  Leon: Did she get you as well?
* ...
  Leon: Nobody ever knows what to say to that. It's my favourite bit.
- Imogen: The Cut, please. I'm sorry about him.
Leon: I'll be marking you, against her. There's a pea on your floor. I'm going by that.
... 3
-> sixteen_years

=== sixteen_years ===
Leon: Sixteen years tonight! Every year, we have dinner. I say to the waiter, "This is my assailant."
... 2
Leon: I was a courier. Clear night. I'm on my bike, and along comes her mum's Micra.
Leon: She's turning up the travel news. It says the Kennington Road's clear.
Imogen: It did say that.
Leon: Eleven miles an hour! You'd think I'd have had time to get out of the way.
Imogen: Nineteen.
Leon: Eleven.
Imogen: Nineteen.
-> his_crossing

=== his_crossing ===
... near leons-crossing 240
{
- near("leons-crossing"):
  Leon: And that's it, coming up. By Black Prince Road. Give it a wave, Im.
- been_past("leons-crossing"):
  Leon: And that was it, back there. By Black Prince Road. I normally do a wave.
- else:
  Leon: You've missed it. It's back there, by Black Prince Road. I normally do a wave.
}
... 3
Leon: I drive down here to work. I've got hand controls. She gets the bus.
Leon: And every morning I'm sat at that light of yours, Im. It stays red. It stays red. For nobody.
* It does that to everybody.
  Leon: Thank you! I thought it was me.
* I know a man who says it's a tunnel.
  Imogen: It's not a tunnel.
* ...
  Leon: See that? That's the face I do.
- Leon: What's it do that for? #hold
... 3 #hold
Imogen: It's not a rule. It's a note.
Leon: What's it say?
Imogen: You draw a little box on the map, and it waits longer there. It asks you for a name. #hold
... 2 #hold
Leon: What's it called?
Imogen: It was my first week. #hold
... 2 #hold
Leon: Im. #hold
... 2 #hold
Imogen: "Leon." #hold
... 6 #hold
-> the_van

=== the_van ===
Leon: I've been hooting at it. #shocked #hold
Imogen: What? #hold
Leon: Every morning. Since January. I've been leaning out of the window. #hold
Imogen: Are you the van? #shocked #hold
Leon: What van? #hold
Imogen: There's a man in a blue van. We've had two meetings about him.
... 2
Leon: What did you decide?
Imogen: Somebody put, "May be upset about something."
... 4
-> how_long

=== how_long ===
Leon: How much longer do I get? #hold
Imogen: Four seconds. #hold
... 2 #hold
Leon: Why four? #hold
... exactly 4 #hold
Leon: The radio. #hold
... exactly 4 #hold
-> listed

=== listed ===
Leon: Four seconds, at eleven miles an hour! I could have got off and locked the bike up.
Imogen: Nineteen.
... near baylis-road 60
{ metres_left() < 90:
  -> no_road
}
... exactly 2                    // there is a light on that corner, and eleven is no good at a red light
{ mph() < 18:
  ... stopped 6
  ... moving 45
}
-> do_eleven

=== do_eleven ===
Leon: Driver. Do me eleven. I want her to see it.
* [Do eleven.]
  ... 5
* What, here?
  Leon: It's clear. It was on the travel news.
  ... 4
* ...
  ... 4
- {
- mph() < 6:
  Leon: That's it. That's just how I remember it.
- mph() < 15:
  Leon: There. That's what hit me. We're being overtaken by a pram.
- else:
  Leon: That's never eleven. That's you showing off.
}
... 2 #hold
Imogen: That isn't what hit you. #hold
... 3 #hold
Imogen: Do nineteen. #hold
... 3 #hold
Leon: We don't need nineteen, Im. #hold
Imogen: I've never seen it. I was looking at the radio. #hold
... 2 #hold
* [Do nineteen.]
  ... 5 #hold
* I'd sooner not.
  Leon: See that, Im? That's a professional.
  ... 5 #hold
  -> the_list
* ... #10s
- { mph() > 26:
  Imogen: Slower than that. #whisper #hold
  ... 5 #hold
}
{ mph() > 14:
  Imogen: It's not even fast. #whisper #hold
  ... 3 #hold
  Leon: All right. That'll do. #whisper
- else:
  Leon: You can never get a clear road when you want one. #whisper
}
... 8 #hold
-> the_list

=== no_road ===
Leon: That's us. I was going to have them do eleven, so you could see it. #hold
... 2 #hold
Imogen: I never saw it. I was looking at the radio. #hold
... 5 #hold
-> the_list

=== the_list ===
... 4
Leon: How many people stop at mine, in a day? #hold
Imogen: Eleven thousand. #hold
Leon: Eleven! Thank you. That's all I ever wanted. #happy
... 1
Leon: So they all sit there and think of me. #hold
Imogen: They don't know, Leon. #hold
Leon: Don't spoil it.
... 6
Leon: Safest crossing in the world, that. I couldn't get run over there if I begged.
... 1
Leon: Can't get my chair up the other side, though. There's a kerb. #hold
Imogen: It's on the list.
~ sound("pen-on-paper")
Leon: What number am I? #hold
Imogen: Four. #hold
Leon: I was four last year. #hold
Imogen: It's a hard list.
... 8
Leon: She's never had a pudding, you know. Sixteen years. She says she's full. #hold
Imogen: I am full. #hold
Leon: She has three prawns.
-> arriving

=== arriving ===
Imogen: Just here, please. By the bay tree. It's got the widest door.
-> kerb

=== kerb ===
Imogen: I'll go and get the table. Don't let him tell you it was eleven.
~ gets_out("imogen")
~ sound("cab-door")
... 3
Leon: She rang them up and made them measure the door. Then she came down on Wednesday with a tape.
* [Get the ramp down.]
  ~ sound("a-ramp-coming-down")
* So was it eleven?
* ...
- ... 3 #hold
Leon: It was nineteen. #hold
... 3 #hold
* You tell everybody eleven.
  Leon: I do. I'm very good at it.
* How would you know?
  Leon: I was there. I had a very good view.
* ... #10s
  Leon: I was there, wasn't I? I had a very good view.
- ... 2 #hold
Leon: At eleven it's me, not getting out of the way. #hold
... 3 #hold
Leon: At nineteen it's her. #hold
... 5 #hold
Leon: Sixteen years she's thought I can't count. #laugh
... 2
Imogen: They'd only got one treacle tart left. So I've ordered it. #outside
... 4 #hold
Imogen: What are you two talking about? #outside
... 2 #hold
Leon: Your driving. #hold
{
- smooth() and not pea_gone:
  ~ tip(8, "the pea never moved")
- smooth():
  ~ tip(8, "that's what's called looking")
- else:
  ~ tip(4, "better than a Micra")
}
~ leaves("a tape measure, open at the width of a door")
~ gets_out("leon")
... 2
-> END

// ---- When the drive butts in. He is marking you. Nothing breaks the note, or eleven and nineteen: hence the long conditions.

=== on_smooth ===
{ sixteen_years and (not his_crossing or listed) and not do_eleven:
  { once:
    - { pea_gone: Leon: Lovely, that. See that, Im? That's what's called looking. | Leon: That pea's not moved. See that, Im? That's what's called looking. }
  }
}
-> DONE

=== on_hard_brake ===
{ (not his_crossing or listed) and (not do_eleven or the_list):
  { once:
    - Leon: Hear that, Im? That's a brake.
    - Leon: And there's another one. They come with the car.
  }
}
-> DONE

=== on_hard_corner ===
{ (not his_crossing or listed) and (not do_eleven or the_list):
  { sixteen_years:
    ~ pea_gone = true
    { once:
      - Leon: There goes the pea.
      - Leon: The chair's clamped. I'm not.
    }
  }
}
-> DONE

=== on_bump ===
{ (not his_crossing or listed) and (not do_eleven or the_list):
  { once:
    - Leon: I nearly felt that.
  }
}
-> DONE

=== on_near_miss ===
{ (not his_crossing or listed) and (not do_eleven or the_list):
  { once:
    - Leon: Breathe, Im. He's all right. He's sticking his fingers up.
  }
}
-> DONE

=== on_crash ===
{
- not his_crossing:
  { once:
    - Leon: It's the date, isn't it? It's the date.
  }
- (not his_crossing or listed) and (not do_eleven or the_list):
  { once:
    - Leon: Now that was eleven.
  }
}
-> DONE

=== on_speeding ===
{ (not his_crossing or listed) and (not do_eleven or the_list):
  { once:
    - Imogen: It's a twenty.
      Leon: She'd know.
  }
}
-> DONE

=== on_red_light ===
{ (not his_crossing or listed) and (not do_eleven or the_list):
  { once:
    - Imogen: That was red. #scared
  }
}
-> DONE

=== on_savoy ===
{ (not his_crossing or listed) and (not do_eleven or the_list):
  { once:
    - Leon: My chair does that. Nobody ever claps.
  }
}
-> DONE

=== on_stuck ===
{ stopped() and listed and (not do_eleven or the_list):
  { once:
    - Leon: No Tube today. Everybody's upset about something. I've not had one at Kennington in sixteen years.
      Imogen: It's on their list.
    - Leon: This is nought, Im. This is your best yet.
  }
}
-> DONE

=== on_lost ===
{ (not his_crossing or listed) and (not do_eleven or the_list):
  { once:
    - Leon: Are we going round for another look at it?
  }
}
-> DONE

=== on_late ===
{ (not his_crossing or listed) and (not do_eleven or the_list):
  { once:
    - Imogen: They'll keep the table. He's told them why we come.
  }
}
-> DONE

=== on_near_old_vic ===
{ the_list:
  { once:
    - Leon: I did the sound in there. I was the weather for six weeks.
  }
}
-> DONE

=== resume ===
{ not his_crossing:
  { once:
    - Leon: Where was I? Under a Micra.
  }
}
-> DONE

=== lull ===
{
- not his_crossing:
  { once:
    - Leon: There's a longer version. It's got a hospital in it.
  }
- listed and (not do_eleven or the_list):
  { once:
    - Leon: See through them trees? That was Bedlam, you know. The actual one. It's got a lovely ramp.
    - Leon: I went into sound, after. Nobody looks round at you unless it goes wrong. She'd love it.
  }
}
-> DONE

=== gives_up ===
Leon: Drop us here, driver. I'll push on. #smug
-> DONE
