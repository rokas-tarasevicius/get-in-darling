# title: The Worst Road in London
# about: Two people have been told that their baby is fine. It is asleep. They would like to hear it from the baby.
# month: 11
# shift: night
# order: 3
# time: 22:05
# passengers: jonty, bex
# pickup: st-thomas
# via: webber-street, sawyer-street
# dropoff: copperfield-street
# minutes: 7
# goal: smooth 0.6 She's thirty-two weeks
# satnav: Road surface: good.
# keeps: bex_due

// It starts after the hospital. They rang, they did not wait, they went in, and it has been on the monitor for an hour. It is fine. Keep all of that.
// It turned over twice on the paper and she never felt it. That is what she wants. And if it is no different by the time she has got her boots off, they are going back. Keep that too.
// He whispers from the first word so as not to wake it, and by Pocock Street he is shouting at it to wake up. That is the shape of the ride.
// Neither of them says "I was frightened". She says four seconds and he says a minute.
// The kick comes when the cab stands still after "Take us home". It is not the bumps. It does not like you stopping.
// Jonty gets out so that the cab cannot leave until it has kicked him. Everything until he is back in is counted in seconds.
// The lines for missing a bump have to be true of a bump as well: a gentle one does not register.
// It is always "it". They have not asked, and Bex does not hold with asking.
// The driver never gets a name. Whatever anybody answers, a rocket goes off. They write and ask again, on the last day of the year (as-ever).

VAR jonty_bex = "nothing"      // from half-past-one: "told" if you said out loud what they had promised. Then there is a ring
VAR at_home = false            // this ride only: they never got their stop on the corner, so it kicks at the front door
VAR named = false              // this ride only: you had a go at telling them
VAR bex_due = false            // they asked you for your name, to call it after you. It is due on New Year's Eve, and there is some post

~ sound("hospital-doors-sliding-shut")
Jonty: Copperfield Street, please. SLOWLY. #whisper
... 2
Bex: You don't have to whisper.
Jonty: It's ASLEEP. #whisper
... 3
Bex: They were lovely.
Jonty: They were SO lovely. #whisper
... 3
Bex: They were dead lovely.
... 5
* Is everything all right?
  Bex: It's fine. They said. It's fine.
* When's it due?
  Bex: After Christmas. It's fine. They said it's fine.
* ...
  Bex: It's fine. They said. Drive like it's fine.
- Bex: It hadn't moved since its tea, so we rang up. You ring. You don't wait.
Bex: She said that about six times.
-> the_fence

=== the_fence ===
... 3
~ sound("a-very-long-piece-of-paper-unrolling")
Jonty: That's its HEART. An hour of it. #whisper
Bex: He won't let me fold it.
* It looks like a fence.
  Jonty: It's a really GOOD fence. #whisper #cry
* What's that big spike?
  Jonty: That's where I SNEEZED. #whisper
* ...
  Jonty: Don't breathe on it. #whisper
- ... 3
Bex: What am I sat on?
~ sound("something-small-and-hard-coming-out-of-a-seat")
Bex: Is that our chip?
Jonty: It's the CAPTAIN. #whisper #happy
Bex: From March? That's older than the baby.
... 3
{ jonty_bex == "told":
  Jonty: Have you still got it ON? #whisper
  Bex: It's on my thumb. It's off a gate, Jonty. It's not going to melt.
  ... 4
}
-> forty

=== forty ===
... 3
Bex: She'd cold hands. She couldn't find it, first off. #hold
... 3 #hold
Bex: It was about four seconds. #hold
... 4 #hold
Jonty: It was a MINUTE. #whisper #hold
... 8 #hold
Bex: And then there it was. Loud as owt. #hold
... 5 #hold
Bex: Fast asleep.
Jonty: The WHOLE hour. #whisper
Bex: It turned over twice. It's on the paper. I never felt it.
... 6
-> find_a_bump

=== find_a_bump ===
Jonty: Captain? #whisper
... 2
Jonty: Find a BUMP. #whisper
Bex: Jonty.
Jonty: Just a LITTLE one. #whisper #hold
... 4 #hold
Bex: Big one.
* I've spent all year learning not to.
  Bex: Well, you've done dead well. Now pack it in.
* They said it's fine, though.
  Bex: I know what they said.
* ...
  Jonty: The captain's THINKING. #whisper
- Bex: I want to hear it off the baby.
~ no_goal("smooth")
~ goal("rough 3 As rough as you can find it")
-> first_one

=== first_one ===
... moving 15
... bump 14
{ did("bump") or rough():
  ... 2 #hold
  Bex: Nowt.
- else:
  Jonty: That was quite SMOOTH. #whisper #sad
  Bex: Leave the captain alone. That's years of training.
}
{ jonty_bex == "told": -> the_drain | -> off_a_gate }

=== off_a_gate ===
... 3
~ sound("something-galvanised-rolling-about-under-a-seat")
Bex: What was that?
Jonty: That's off a GATE. #scared
Bex: What've you got that for?
Jonty: WORK.
... 3 #hold
Bex: It's small, for a gate.
... 4 #hold
Bex: Well, pick it up. Somebody might want that.
-> the_drain

=== the_drain ===
{ metres_left() > 480:
  ... moving 15
  Jonty: There's a DRAIN! Left a bit! LEFT!
  ... bump 10
  { did("bump") or rough():
    Jonty: ANYTHING?
    Bex: One of my fillings.
  - else:
    Bex: You steered round it. I saw you.
    Jonty: Captain! You've got to WANT it!
  }
  ... 3
}
-> the_plan

=== the_plan ===
Bex: What's it say on your plan?
Jonty: It says, "Stay CALM"! #shout
Bex: He's laminated it. It goes as far as the car park, and then it says, "Ask Bex".
-> wake_up

=== wake_up ===
... 3
{ metres_left() > 270:
  ... moving 15
  Jonty: Speed hump! Speed HUMP! Go ON! #shout
  ... bump 12
}
Jonty: WAKE UP! #shout
... 3 #hold
{ metres_left() > 200 and (did("bump") or rough()):
  Bex: It's sucking its thumb. I can feel it being smug.
- else:
  Bex: That's woke Southwark. It's not woke this.
}
{ jonty_bex == "told":
  Jonty: Is it still ON?
  Bex: That's not what we're checking, Jonty.
}
{ metres_left() > 330:
  ... 4
  ... moving 15
  Jonty: There's one! With a TRAFFIC cone in it! #shout
  ... bump 12
  { did("bump") or rough():
    Bex: I've bit my tongue. It's not even blinked.
  - else:
    Bex: Leave the cone. The cone's got enough on.
  }
}
-> the_worst_one

=== the_worst_one ===
... 3
Bex: Right. You'd know. What's the worst road in London?
* Horseferry Road. They've mended it.
  Jonty: WHY? #shocked
* You're on it.
  Bex: This? This is a bowling green. You want to come to Hull.
* ...
  Bex: They've mended it, haven't they? I can tell. You've gone right quiet.
- -> leave_it

=== leave_it ===
~ no_goal("rough")
... 5
Bex: Leave it. Just take us home.
... 3
Bex: If it's no different by the time I've got my boots off, we're going back.
Jonty: I'll bring the PAPER. #whisper
... 5
Bex: Here'll do, on the corner. We can walk it. #tired
... at sawyer-street 120
{ stopped() and metres_left() > 45: -> the_stop }      // any nearer than that and we are at their front door already
-> arriving

=== the_stop ===
... 4 #hold
Bex: Oh. #whisper #hold
... 2 #hold
Jonty: WHAT? #shout #hold
~ gets_out("jonty")
~ sound("cab-door")
Jonty: I'll get a CAB! #outside #shout #hold
Bex: We're in one. #hold
... 3 #hold
Bex: Give us your hand. Through the window. Not there. There. #whisper #hold
... 6 #hold
Jonty: It KICKED me. #outside #whisper #cry #hold
... 6 #hold
Jonty: What did we DO? #outside #hold
Bex: Nowt. We stopped. #hold
Jonty: We stopped at the LIGHTS! #outside
Bex: You were shouting at the lights.
... 2
Bex: Get in.
~ gets_in("jonty")
~ sound("cab-door")
{ at_home: -> it_doesnt_like_it | -> forward_a_bit }

=== forward_a_bit ===
Bex: Go forward a bit.
... moving 20
... 5
Bex: Gone off again.
-> arriving

=== arriving ===
Bex: Ours is the one with the paint on the door.
Jonty: Then STOP at it! #shout
-> kerb

=== kerb ===
{ gives_up: -> let_us_out }
{ not the_stop:
  ~ at_home = true
  -> the_stop
}
... 3 #hold
Bex: Ow! #laugh #hold
Jonty: HELLO! #cry
... 1
-> it_doesnt_like_it

=== it_doesnt_like_it ===
Jonty: It doesn't like you STOPPING! #happy
Bex: I've been sat still all day!
... 1
-> from_hull

=== from_hull ===
Bex: It's from Hull. It does what it likes.
... 3
{
- bumps() > 5:
  ~ tip(12, "every hole in Southwark")
- bumps() > 2:
  ~ tip(9, "most of the holes in Southwark")
- else:
  ~ tip(5, "trying your hardest to be bad at it")
}
~ tip(5, "one very good stop")
Jonty: Captain? We're going to call it after YOU. #cry
Bex: We are, you know.
~ bex_due = true
Jonty: What's your NAME?
* [Tell them.]
  ~ named = true
  ~ sound("a-rocket-going-off-right-overhead")
  ... 2 #hold
  Jonty: WHAT? #shout
* ...
  ~ sound("a-rocket-going-off-right-overhead")
  ... 2 #hold
  Jonty: Is it BANG? #shocked
- ... 1
* [Tell them. Louder.]
  ~ named = true
  ~ sound("an-even-bigger-rocket")
* ...
  ~ sound("an-even-bigger-rocket")
- ... 3 #hold
{ named:
  Jonty: That's a BEAUTIFUL name. #happy
  ... 2
  Bex: What is it?
  Jonty: I've no IDEA. I can't ask three TIMES. #whisper
- else:
  Jonty: It IS. It's BANG. #happy
  ... 2
  Bex: Bang Askew. That's a shelf coming down.
}
... 4
Bex: What road's this?
Jonty: Copperfield.
Bex: Copperfield. That's a magician.
... 2
Jonty: Do they come BACK? The things they do it to? #whisper
... 2 #hold
Bex: They do, yeah. Twice on a Saturday.
... 5 #hold
Bex: Ow. It's still going. It knows we're parked.
Jonty: How long do they do that FOR?
Bex: She said about two years.
... 5 #hold
Jonty: Drive. #whisper
~ sound("the-meter-going-back-on")
~ leaves("a chip. The same one")
-> END

=== let_us_out ===            // only if they have had enough, wherever that is
~ gets_out("jonty")
~ gets_out("bex")
... 3
{ the_stop:
  Bex: Gone off again. We'll have to walk it to school. #outside
- else:
  Bex: Oh. #outside #shocked
  Jonty: WHAT? #outside #shout
  Bex: Nowt. Give us your hand. Not there. There. #outside
  ... 4 #hold
  Jonty: HELLO! #outside #cry
  { find_a_bump:
    Bex: It doesn't like standing about, either. #outside #laugh
  }
}
-> END

// ---- When the drive butts in. First they want it like glass, then they do not, and once they have given up they do not notice.
// From "She'd cold hands" to "Fast asleep" nothing does, but a crash.

=== on_bump ===
{
- the_worst_one or (forty and not find_a_bump):
  -> DONE
- find_a_bump:
  { once:
    - Bex: That was my spine. It's not bothered.
    - Bex: Nowt. It's got my kidneys for a pillow.
  }
- else:
  { once:
    - Jonty: Mind the BABY! #whisper #scared
    - Jonty: Mind the PAPER! #whisper
  }
}
-> DONE

=== on_hard_brake ===
{
- the_worst_one or (forty and not find_a_bump):
  -> DONE
- find_a_bump:
  { once:
    - Jonty: Oh, that's GOOD! Do that as WELL! #shout
  }
- else:
  { once:
    - Bex: Easy. There's three of us.
  }
}
-> DONE

=== on_hard_corner ===
{
- the_worst_one or (forty and not find_a_bump):
  -> DONE
- find_a_bump:
  { once:
    - Jonty: Can you do that on TWO wheels? #shout
  }
- else:
  { once:
    - Jonty: It's rolled OVER! No. That was me. #whisper
  }
}
-> DONE

=== on_crash ===
{
- the_stop:
  { once:
    - Bex: We're fine. It's just looked up, that's all.
  }
- else:
  { once:
    - Jonty: Is everyone all RIGHT? #scared
      Bex: We're fine. Belt goes under the bump. She showed me.
  }
}
-> DONE

=== on_airborne ===
{ find_a_bump and not the_worst_one:
  { once:
    - Bex: Nowt. That was four wheels, was that.
  }
}
-> DONE

=== on_savoy ===
{ not forty or find_a_bump:
  { once:
    - Bex: I felt that. That was my dinner.
  }
}
-> DONE

=== on_red_light ===
{ not forty or find_a_bump:
  { once:
    - Bex: We're not in labour. You don't have to do that.
  }
}
-> DONE

=== on_speeding ===
{ find_a_bump and not the_worst_one:
  { once:
    - Jonty: Tell them it's MEDICAL! #shout
  }
}
-> DONE

=== on_stuck ===
{ not forty or find_a_bump:
  { once:
    - Bex: You'd get further pushing.
  }
}
-> DONE

=== on_lost ===
{ not forty or find_a_bump:
  { once:
    - Bex: Is this a short cut or a scenic one?
  }
}
-> DONE

=== on_smooth ===
{ the_plan and not the_worst_one:
  { once:
    - Bex: This is horrible. It's like being on a cloud. I should know, I paint them.
  }
}
-> DONE

=== resume ===
{ once:
  - Bex: Go on.
}
-> DONE

=== lull ===
{
- forward_a_bit:
  { not stopped():               // they have not worked it out yet
    { once:
      - Jonty: Is it doing it NOW? #whisper
        Bex: No. It's waiting till you're comfy.
    }
  }
- the_worst_one or (forty and not find_a_bump):
  -> DONE
- find_a_bump:
  { once:
    - Bex: It did somersaults all through a panto meeting. I bring it out here, nowt.
    - Jonty: There! No. That was a PIGEON.
    - Bex: It'll be a goalkeeper. It only moves when you've looked away.
  }
- else:
  { once:
    - Bex: They brought me two biscuits. He'd had both.
    - Bex: He was sick this morning. I wasn't. We take turns.
  }
}
-> DONE

=== gives_up ===
{ find_a_bump:
  Bex: Let us out. It might like walking.
- else:
  Bex: Let us out. We'll walk. He can carry the paper.
}
-> DONE
