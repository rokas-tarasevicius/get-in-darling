# title: A Priest, a Rabbi and an Imam
# about: Three clergymen, one cab, one deathbed. Each of them thinks the dying man is his, and none of them wants to hear the joke.
# month: 6
# shift: night
# order: 3
# time: 23:50
# passengers: priest, rabbi, imam
# pickup: trafalgar-square
# via: westminster-bridge
# dropoff: st-thomas
# minutes: 7
# goal: arrive-by 32 The ward said not to hang about
# satnav: It's heard it.

// Fast. They finish each other's sentences, and they have been doing it for years. Nobody waits for a laugh.
// The laugh on the bridge goes round the cab: Miriam, then Declan, then, last and longest, Bilal.
// Then the man who never says anything says something. It is "Right, please", and the other two are shocked.
// After the Sunday phone calls nothing breaks in till Miriam does. Leave Tuesday alone.
// The driver settles the order, and they go in as they were told.
// Do not tell the driver how Maxie Gold ends. Nobody does until October (on-the-other-side), and it is the best joke in the game.
// The tune on Bilal's phone is in that one too. So is the door, and "We'd get stuck". Do not play them as if they were anything.

VAR levy = false          // this ride only: she got her left
VAR chowdhury = false     // this ride only: he got his right. (Declan's was straight on)
VAR door = "after you"    // this ride only: "priest", "imam", "together" or "after you". The order you told them to go in

Priest: After you.
Rabbi: No, after you.
Imam: I'll go in the middle, then.
~ sound("cab-door-shuts")
... 2
Rabbi: Don't. #hold
Priest: I didn't say anything. #hold
Rabbi: You were going to.
* Is this a joke?
  Priest: Not so far.
* Go on, then.
  Imam: Don't.
* What'll it be?
  Rabbi: That's the other one.
* ...
  Rabbi: Thank you.
- Priest: St Thomas' Hospital, please, driver. #hold
Rabbi: St Thomas'. #hold
Imam: St Thomas'. #hold
... 2 #hold
Rabbi: Are we all going to St Thomas'?
Priest: I've been called out to a man. I can't say who.
Rabbi: No. Nor can I.
Imam: I'm not saying anything.
Rabbi: Three, in one night. What are they doing to them?
-> the_chairs

=== the_chairs ===
... 2
Priest: Straight on, driver. #hold
Rabbi: That's one to Declan.
... 2
Priest: We've been on a panel. Two hours, on what we've got in common.
* What have you got in common?
  Imam: The chairs.
* Who won?
  Imam: The chairs.
* ...
  Imam: The chairs were very hard.
- Rabbi: Declan did the camel and the eye of the needle. It went on.
Priest: It's a big camel.
{ progress() < 22:
  Imam: It's in ours as well, that camel.
  Rabbi: Ours is an elephant.
  ... 2 #hold
  Priest: Could neither of you have said? #shocked
  Imam: You were enjoying it.
}
-> the_ward

=== the_ward ===
... 3
~ sound("a-jolly-little-tune-in-an-overcoat")
... 1
Imam: That's the ward. They say come up the back stairs, the lift's stuck.
Priest: They told me the back stairs.
... 2 #hold
Rabbi: Which ward?
Priest: Now, Miriam. We can't be—
Rabbi: Is yours by the window?
Priest: He'd ask for the window.
Rabbi: Did yours used to write jokes? #hold
... 2 #hold
Priest: Maxie Gold. #hold
Rabbi: Maxie Gold is mine! #shocked
... 1
Imam: I've got him down as Musa.
Rabbi: Musa?
Imam: He wanted to keep the cufflinks.
{ progress() > 29: -> left_here }     // you are quick, and it is nearly on us. They can fight over him afterwards
-> whose

=== whose ===
... 2
Rabbi: He was born Jewish. It doesn't wear off.
Priest: He married a Catholic. I did it myself. He did ten minutes before the vows.
Imam: He converted in Bournemouth. For a dentist.
Rabbi: You can't convert for a dentist!
Imam: You've not seen his teeth.
* He's hedging his bets.
  Priest: I've done each way. I never knew you could do three.
* So whose is he?
  Imam: There's boxes on the form. He's ticked the lot.
* ...
  Rabbi: Say something, driver. You're the only neutral here.
- { her_left: -> how_long | -> left_here }

=== left_here ===
{ on_road("Bridge Street") or near("westminster-bridge") or been_past("westminster-bridge"):
  // They talked right past it, and the driver took it anyway.
  ~ levy = true
  Rabbi: That was my left, back there. Thank you, driver.
- else:
  -> ask_left
}
-> her_left

=== ask_left ===
... junction bridge-street 45
{ been_past("parliament-square"):
  Rabbi: That was a left.
  Priest: We've gone round the Square.
- else:
  Rabbi: Left here, please.
  ~ goal("do street-bridge-street The rabbi says left")
  Priest: I'd have gone round the Square.
  Imam: Still not saying anything.
}
... turn bridge-street 20
~ levy = took("bridge-street")
-> her_left

=== her_left ===
{ levy:
  Priest: No, no. It's a lovely road. It's very much Miriam's road.
- else:
  Rabbi: No, it's fine. It's a beautiful square. I hope we see it again.
}
{ whose: -> how_long | -> whose }

=== how_long ===
... 2
Rabbi: How long do you need with him?
Priest: Ten minutes. There's oil.
Rabbi: I'm one line. "The Lord is One."
Imam: I'm one line. It's more or less that line.
Priest: Ours takes longer. There's three of Him.
-> the_bridge

=== the_bridge ===
... near westminster-bridge 40
... 3
Rabbi: Which of us did they ring first? #hold
Priest: Me. We were on the questions. #hold
Rabbi: And then me. #hold
Imam: And then me. The nurse said he'd given her a list. #hold
... 3 #hold
Rabbi: Oh, the old bastard. #shocked #hold #clean Oh, the old so-and-so.
Priest: Miriam! #shocked
Rabbi: He's setting it up. #hold
... 4 #hold
~ sound("father-moy-laughing-without-making-a-noise")
... 3 #hold
~ sound("father-moy-making-a-noise")
Imam: Setting what up?
... 4 #hold
Imam: What's he setting up?
... 5 #hold
Imam: Oh, astaghfirullah. #laugh #hold
~ sound("an-imam-laughing-for-quite-some-time")
... 4
* Took you long enough.
  Rabbi: You knew? You let us sit here talking about camels?
* Shall I turn round?
  Rabbi: Don't you dare.
* ...
  Priest: The driver had it before the door was shut. #laugh
- ... 2
-> right_here

=== right_here ===
{ on_road("Lambeth Palace Road"):
  ~ chowdhury = true
  Imam: That was the turning, back there.
  ... 1 #shocked
  Priest: Bilal! #shocked
  Imam: I was about to say it.
- else:
  -> ask_right
}
-> his_right

=== ask_right ===
... junction lambeth-palace-road 60
{ near("lambeth-bridge") or been_past("lambeth-bridge"):
  Imam: Left, please.
- else:
  Imam: Right, please.
}
~ goal("do street-lambeth-palace-road The imam said something")
... 1 #shocked
Priest: Bilal! #shocked
Imam: It's a hospital. We're about to go past it.
... turn lambeth-palace-road 20
~ chowdhury = took("lambeth-palace-road")
-> his_right

=== his_right ===
{ chowdhury:
  Rabbi: No, no. If that's what he feels.
- else:
  Imam: It's fine. I only had the one.
}
... 9
-> what_got_a_laugh

=== what_got_a_laugh ===
Priest: He'd ring me, Sunday nights. "What got a laugh?" he'd say. #hold
... 3 #hold
Rabbi: I got Saturdays. #hold
... 2 #hold
Imam: Fridays. #hold
... 5 #hold
Priest: He's not rung since Easter. I thought I'd stopped being funny. #hold
... 4 #hold
Imam: I was going to ring him Tuesday. #hold
... 9 #hold
-> what_order

=== what_order ===
Rabbi: What order do we go in?
Priest: It's always priest, rabbi, imam.
Rabbi: Says who?
Priest: It's the rhythm.
Imam: Why am I always last?
Rabbi: Third gets the laugh.
Imam: Do I? #happy
Priest: We can't go in in the wrong order. It'd kill him. #hold
... 4 #hold
Rabbi: Driver. You're the public.
* Priest, rabbi, imam.
  ~ door = "priest"
  Priest: God bless you.
  Rabbi: Is that written down?
  Priest: You've six hundred and thirteen, Miriam. Have a look.
* Imam first. They'll never see it coming.
  ~ door = "imam"
  Imam: I've waited years for this. #happy
* All at once.
  ~ door = "together"
  Rabbi: We'd get stuck in the door.
  Priest: He'd love that.
* ...
  Rabbi: Nothing. That's going to be the ward.
- ... 3
-> arriving

=== arriving ===
Priest: Fourth floor. That's him, with the light on.
-> kerb

=== kerb ===
{ gives_up: -> traditional }
Rabbi: Right. Straight faces.
... 2
~ sound("a-rabbi-breathing-through-her-nose")
... 2
Rabbi: I can't. I'm going to go.
Priest: Think of the chairs. #hold
... 4 #hold
Rabbi: Yes. That's got it.
~ gets_out("rabbi")
~ gets_out("priest")
~ gets_out("imam")
~ sound("hospital-doors")
... 2
{
- door == "priest":
  Priest: Priest. #outside
  Rabbi: Rabbi. #outside
  ... 2
  Imam: Don't make me say it. #outside
- door == "imam":
  Priest: After you, Bilal. #outside
  ... 4
  Rabbi: Well, go on! #outside
  Imam: You don't rush it. #outside
- door == "together":
  Priest: Together, then. On three. #outside
  Rabbi: It's always three with you. #outside
- else:
  Priest: After you. #outside
  Rabbi: No, after you. #outside
  Imam: Oh, for— #outside
}
~ sound("hospital-doors-shutting")
... 5
~ sound("one-pair-of-trainers-running-back")
... 1
Imam: I'm not saying anything. But nobody's paid you. #outside
{
- levy and chowdhury:
  ~ tip(9, "a turn each")
- levy or chowdhury:
  ~ tip(5, "nearly a turn each")
- else:
  ~ tip(3, "a very long way round")
}
* How does it end?
  Imam: He's not told us. We're only the set-up. #outside
* Have it on me.
  ~ no_charge("you want to know how it ends")
  Imam: That's been written down. Three times. #outside
* ... #10s
  Imam: Now you're not saying anything. #outside
- ~ leaves("a programme called What We Have in Common, with chairs written on it")
-> END

=== traditional ===
~ gets_out("rabbi")
~ gets_out("priest")
~ gets_out("imam")
~ sound("cab-door")
... 2
Priest: After you. #outside
Rabbi: No, after you. #outside
~ sound("three-people-setting-off-the-wrong-way")
... 3
Imam: I'm not saying anything. #outside
~ leaves("a programme called What We Have in Common, with chairs written on it")
-> END

// ---- When the drive butts in. Three back seats, one direct line.
// Nothing gets in between "Which of us did they ring first?" and the turn, or on top of Tuesday.

=== on_hard_brake ===
{ what_got_a_laugh and not what_order: -> DONE }
{ the_bridge and not right_here: -> DONE }
{ once:
  - Rabbi: Not us, driver. We're only visiting.
  - Priest: The oil! It's all right. It's gone in the crisps.
}
-> DONE

=== on_hard_corner ===
{ what_got_a_laugh and not what_order: -> DONE }
{ the_bridge and not right_here: -> DONE }
{ once:
  - Rabbi: That's the closest we've been all night.
}
-> DONE

=== on_bump ===
{ what_got_a_laugh and not what_order: -> DONE }
{ the_bridge and not right_here: -> DONE }
{ the_ward:
  { once:
    - Rabbi: Careful, driver. We've been on those chairs.
  }
}
-> DONE

=== on_near_miss ===
{ what_got_a_laugh and not what_order: -> DONE }
{ the_bridge and not right_here: -> DONE }
{
- whose:
  { once:
    - Rabbi: Don't kill us first. He'd never forgive the timing.
  }
- else:
  { once:
    - Rabbi: Steady, driver. We're on call.
  }
}
-> DONE

=== on_crash ===
{ what_got_a_laugh and not what_order: -> DONE }
{ once:
  - Priest: You're covered, driver. Whatever you are.
}
-> DONE

=== on_lost ===
{ what_got_a_laugh and not what_order: -> DONE }
{ the_bridge and not right_here: -> DONE }
{ once:
  - Rabbi: My lot did forty years of this.
}
-> DONE

=== on_stuck ===
{ what_got_a_laugh and not what_order: -> DONE }
{ the_bridge and not right_here: -> DONE }
{ once:
  - Priest: Miriam, could you do the thing with your arm?
    Rabbi: That was a sea, Declan. This is a bus.
}
-> DONE

=== on_savoy ===
{ what_got_a_laugh and not what_order: -> DONE }
{ the_bridge and not right_here: -> DONE }
{ once:
  - Rabbi: Turning right round. That's my whole New Year sermon.
}
-> DONE

=== on_red_light ===
{ what_got_a_laugh and not what_order: -> DONE }
{ the_bridge and not right_here: -> DONE }
{ once:
  - Priest: I never saw that.
    Rabbi: Somebody did.
}
-> DONE

=== on_late ===
{ what_got_a_laugh and not what_order: -> DONE }
{ the_bridge and not right_here: -> DONE }
{ whose:
  { once:
    - ~ sound("a-jolly-little-tune-in-an-overcoat")
      Imam: That's the ward. He wants to know what's keeping us.
  }
}
-> DONE

=== resume ===
{ what_got_a_laugh and not what_order: -> DONE }
{ the_ward:
  { once:
    - Priest: Where had we got to?
      Rabbi: The chairs.
  }
}
-> DONE

=== lull ===
{ what_got_a_laugh and not what_order: -> DONE }
{ once:
  - Imam: My barber tells it. In his, I haven't got a line.
  - Priest: Is that the bishop? Waving?
    Rabbi: He's on roller skates, Declan.
    Priest: I'll wave. To be on the safe side.
  - Rabbi: I got told it at my own wedding. By the rabbi.
  - Priest: The bishop tells it. He leaves out the rabbi.
    Rabbi: That's a different joke.
  - Imam: A man told me it at a cash machine. I wasn't even with anybody.
  - Priest: I've a grand one about a nun and a—
    Rabbi: Don't. #again
}
-> DONE

=== gives_up ===
Rabbi: Here's fine, driver. We'll walk. It's traditional.
-> DONE
