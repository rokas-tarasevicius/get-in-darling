# title: Two Santas
# about: Two Father Christmases in one cab. One of them will not stop talking, and the other one would very much like him to.
# month: 12
# shift: night
# order: 1
# time: 19:10
# passengers: dougie
# cast: Other = santa2, Child = window-child
# pickup: lanesborough
# via: lanesborough, harrods, princes-gate
# dropoff: albert-hall
# weather: snow
# minutes: 6
# goal: avoid seen Nobody under ten may see two of them
# goal: smooth 0.55 They've both got cushions up there

// The other one is Julian. He never says a word, and nobody says it is him until Dougie says "He brought flowers".
// He is santa2 because the screen shows who is in the back, and it must not show his name. The doorman puts him in, so he is not on the passenger row.
// He has a bell on his hood. It is the only part of him that talks, and it goes off when he least wants it to.
// He goes down on the floor at his own name. After that he is counting. He has money in both boots, and he is making one of them right. He leaves that one on the floor.
// Dougie is not a fool. He cannot afford to be cross, so he worries about him instead. Do not let him sound as if he knows.
// From January, word for word: "He brought flowers", "ask for a receipt", the hug, "It's still the one fare though, isn't it?"
// They share one job, one chair and one pair of boots, and have never met. Nobody says what that is like.
// The kiss on his notes is the kiss on the receipt. He says yes to every child, because he says yes to everybody. Nobody points at either.
// At Princes Gate they are both out on the pavement. That is what holds the cab, and what keeps the silences exact.

VAR julian_lunch = "stopped"    // from two-together: "stopped" is all of the deposit. "passed" or "seen" is half, and an I.O.U.

... at lanesborough 2
~ sound("a-doormans-whistle")
... 1
Doorman: Albert Hall. Both of you. In. #outside
Dougie: Not both, mate. There's only supposed to be one of us.
Doorman: There is one taxi. #outside
... 1
Dougie: There's only one Father Christmas! #hold
Doorman: Good. Then it is enough. #outside #hold
~ gets_in("santa2")
~ sound("cab-door-shuts")
... 2
~ sound("one-very-small-bell")
Dougie: They've given him a bell. I never got a bell.
... 2
Dougie: Could you go by Harrods? I only want to see if theirs is still on.
... 3
Dougie: We've got the one chair. I'm nights. We've never met. He leaves me notes, with a kiss.
... 1
Dougie: He tells every kid yes. Ponies, the lot. I get the dads.
... 2
Dougie: And he moves my cushion.
* Mine always moved the seat.
  Dougie: And did you ever say anything? No. You don't, do you?
* I can see two of you.
  Dougie: Don't look at both of us. Look at one, and then the other.
* ...
  ~ sound("one-very-small-bell")
  Dougie: You do. You move it.
- -> the_boots

=== the_boots ===
... 3
Dougie: They've only ordered the one. So I'll hop out at Princes Gate, and walk the last bit.
... 3
Dougie: This isn't you, driver. There's the one pair of boots, and you've always got them.
... 1
Dougie: I've done Christmas in trainers.
... 2
Dougie: I just thought, if I'm the one walking, we could have one each.
~ sound("somebody-holding-on-to-both-his-boots")
Other: ... 2 #scared
Dougie: No. No, fair enough. You're wearing them.
... 3
Dougie: There's no rush. When you've finished with them.
-> pushchair

=== pushchair ===
... 4
Dougie: Nobody under ten's allowed to see two. It's in the contract. If there's a kid, get on the floor.
... children 8
Dougie: Pushchair! Get down! #shout #hold
~ looks("santa2", "hide")
~ sound("a-father-christmas-hitting-the-floor-of-a-taxi")
... 2 #hold
{ did("children"):
  Dougie: She's gone. It's all right. She was eating her glove.
- else:
  Dougie: No. That's a bollard. It's got snow on its head.
}
~ looks("santa2", "neutral")
... 1
Dougie: He's good, isn't he? He was down there before I'd said it.
-> this_cab

=== this_cab ===
... 4
Dougie: Hang on. I know this cab. You moved my bed! For nothing! #happy
... 1
Dougie: I've been looking for the catch all year.
* There wasn't one.
  Dougie: That's what's been worrying me.
* How's your nan?
  Dougie: She's having a lovely time.
* That might have been Terry. He's in Spain now.
  Dougie: Nan'd be jealous. She's only got Elephant.
* ...
  Dougie: You'd say, wouldn't you? If there was one.
- Dougie: Nan still thinks it's a mini-break. Fifty-one weeks. She says it's flown.
-> own_beard

=== own_beard ===
... near harrods 90
{
- near("harrods"):
  Dougie: No. Look. He's gone. Own beard, he had. He went home on the twenty-fourth.
- been_past("harrods"):
  Dougie: Theirs has gone, did you see? Own beard, he had. He went home on the twenty-fourth.
- else:
  Dougie: Theirs'll have gone, anyway. Own beard, he had. He went home on the twenty-fourth.
}
... 2
Dougie: That's when it finished. Nobody's told me to stop. So I just keep coming in. #whisper
... 2
Dougie: You've not said anything, have you? #whisper
~ sound("a-bell-being-shaken-from-side-to-side")
Dougie: Good. Don't.
-> the_flat

=== the_flat ===
... 5
Dougie: We had a flat, before. I'd paid two months up front. Two thousand, eight hundred pounds.
~ sound("one-very-small-bell")
Dougie: I know. That's what I said.
... 2
Dougie: Landlord couldn't have been nicer about it. Came round himself. He brought flowers.
Dougie: It wasn't his flat, it turned out.
... 2
Dougie: Julian, his name was. #hold
~ looks("santa2", "hide")
~ sound("a-father-christmas-hitting-the-floor-of-a-taxi")
... 2 #hold
Dougie: Where? I can't see one.
-> down_there

=== down_there ===
~ sound("paper-rustling-on-the-floor-of-a-taxi")
... 3
Dougie: What's he got down there, crisps?
... 3
Dougie: He rang me up, in March. Julian. He said, was I looking for a flat?
... 2
Dougie: It was the same flat.
... 2
Dougie: I said, "Julian, it's Dougie." He said, "Dougie! How's your nan?"
~ sound("rustling-that-has-stopped")
... 2
Dougie: Twenty minutes, we were on. I'd got off the bus before I remembered the money.
* What would you do, if you saw him?
  Dougie: Ask him how he is.
  ... 2
  Dougie: You all right down there, mate?
  ~ sound("one-very-small-bell")
* [Lock the doors.]
  ~ sound("the-doors-locking")
  ... 1
  ~ sound("one-very-small-bell")
  Dougie: Good idea. Keep the kids out.
* ...
  Dougie: I do worry about him.
- ... 3
-> tooth_glass

=== tooth_glass ===
Dougie: I did ask for a receipt. For the flat.
... 2
Dougie: He gave me a hug.
... 3
Dougie: It was a good one, to be fair.
Other: ... 4 #sad
Dougie: Nan's still got his flowers. They're in her tooth glass. They're only sticks, now.
Dougie: She won't have them thrown out. "He needn't have," she says. #hold
Other: ... 5 #cry #hold
~ sound("a-mitten-coming-up-off-the-floor")
Dougie: What d'you want, mate? My ear? Oh. My pen.
~ sound("a-biro-in-a-mitten")
... 3
Dougie: I can't see what he's writing. He's got his arm round it.
... 2
{ winning("seen"):
  ~ tip(2, "nobody under ten saw two")
}
~ no_goal("seen")
... at princes-gate 240
-> two_of_them

=== two_of_them ===
Dougie: This is me.
{ not stopped():
  ... pull over 40
}
~ sound("a-bell-under-a-seat")
... 2
Dougie: He's stuck. It's his cushion. I'll have to come round.
~ gets_out("dougie")
~ sound("one-father-christmas-pulling-out-another-one")
~ looks("santa2", "neutral")
~ gets_out("santa2")
... exactly 3 #hold
~ sound("somebody-learning-the-recorder-on-a-pavement")
... exactly 4 #hold
~ sound("a-recorder-stopping-in-the-middle-of-a-note")
... exactly 2 #hold
Child: Why are there two? #outside #hold
... exactly 4 #hold
Dougie: Shift change. #outside #hold
... exactly 2 #hold
Dougie: He does days. #outside #hold
... exactly 3 #hold
Child: It's New Year's Eve. #outside #hold
... exactly 2 #hold
Dougie: Returns. #outside #hold
... exactly 2 #hold
Child: Mummy! He'll take the recorder! #outside #shout
~ sound("a-recorder-being-handed-over")
... exactly 2 #hold
Dougie: Have you got the receipt? #outside
Child: It was from you. #outside #hold
... exactly 5 #hold
Dougie: Get in, then. It's me that's walking. You've got the boots. #outside
... exactly 2 #hold
Dougie: You've got a boot. #outside
... exactly 1 #hold
~ sound("one-father-christmas-hugging-another-one")
... exactly 2 #hold
Dougie: Oh. All right, mate. #outside
... exactly 4 #hold
~ gets_in("dougie")
~ sound("cab-door-shuts")
... 2 #hold
Dougie: That was a good one.
-> one_each

=== one_each ===
... 2
Dougie: He's left me the other boot! #happy
... 1
Dougie: Mate! The Hall's that way! #shout
... 2
Dougie: He's got a hole in that sock.
... 2
Dougie: He's waving.
* [Wave back.]
  Dougie: He's looked behind him, to see who you meant.
* Shall I go after him?
  Dougie: No. That's fair, that is. One each.
* ...
  ~ sound("one-very-small-bell-a-long-way-off")
  Dougie: He's all right. You can still hear him.
- ... 4
-> the_toe

=== the_toe ===
Dougie: It won't go on. There's something in the toe.
~ sound("a-great-deal-of-paper-coming-out-of-a-boot")
... 2 #hold
Dougie: That's his wages! We've got to take it back! #shocked
... 2
Dougie: It's not mine to count.
... exactly 3
Dougie: Two. Four. Six. #whisper
~ sound("money-being-counted-by-somebody-whose-lips-move")
... exactly 4 #hold
{ julian_lunch == "stopped":
  -> all_of_it
- else:
  -> half_of_it
}

=== all_of_it ===
Dougie: Two thousand, eight hundred. #hold
... exactly 4 #hold
Dougie: There's a receipt. It's got a kiss on it. #whisper #hold
... exactly 6 #hold
Dougie: He brought flowers. #hold
... exactly 6 #hold
Dougie: He's had my pen. #hold
... 6
-> arriving

=== half_of_it ===
Dougie: One thousand, four hundred. #hold
... exactly 4 #hold
Dougie: "I, O, U, the other half." With a kiss. #whisper #hold
... exactly 6 #hold
Dougie: He brought flowers. #hold
... exactly 6 #hold
Dougie: He's had my pen. #hold
... 6
-> arriving

=== arriving ===
Dougie: Just by them steps. Where that man's looking up the road for a Father Christmas.
-> kerb

=== kerb ===
~ sound("one-boot-going-on")
... 2
Dougie: It fits.
... 4
Dougie: I'll have to tell Nan it's checkout.
... 2
Dougie: She'll be gutted. She's only just got the good chair.
* Tell her she can have her lamp back.
  Dougie: Have you still got it? #happy
* Tell her they never did the pool.
  Dougie: She'll want money off.
* ...
  Dougie: I'll say they need the room.
- ... 3
{ julian_lunch == "stopped":
  ~ tip(12, "January")
- else:
  ~ tip(6, "half of January. He's good for the rest")
}
Dougie: It's still the one fare though, isn't it?
* It's still the one fare.
  Dougie: Only there's a recorder.
* There were two of you.
  Dougie: There's only one Father Christmas, mate. Ask anybody.
* ... #10s
  Dougie: If it's two, I'll get his.
- ... 1
~ gets_out("dougie")
~ sound("one-boot-and-one-trainer-going-up-some-steps")
~ leaves("a recorder, returned")
... 4
-> END

// ---- When the drive butts in. Until the park there are two of them, and one may be on the floor. Nothing breaks into the hug, the flowers or the money.

=== on_bump ===
{ aboard("santa2") and not tooth_glass:
  ~ sound("one-very-small-bell")
  { once:
    - Dougie: That's his head. He's all right. He's got a hood.
  }
}
-> DONE

=== on_hard_brake ===
{
- one_each and not the_toe:
  { once:
    - Dougie: Mind the boot!
  }
- aboard("santa2") and not tooth_glass:
  { once:
    - Dougie: I'm all right! I've got a cushion up here.
  }
}
-> DONE

=== on_hard_corner ===
{ aboard("santa2") and not tooth_glass:
  { once:
    - Dougie: Don't lean on me, mate. Somebody'll see.
  }
}
-> DONE

=== on_crash ===
{ aboard("santa2") and not tooth_glass:
  { once:
    - Dougie: Nobody get out! There's two of us! #scared
  }
}
-> DONE

=== on_airborne ===
{
- the_toe:
  -> DONE
- one_each:
  { once:
    - Dougie: I hope a kid saw that. #happy
  }
- aboard("santa2") and not tooth_glass:
  { once:
    - Dougie: That's how they think we get about.
  }
}
-> DONE

=== on_savoy ===
{ aboard("santa2") and not tooth_glass:
  { once:
    - Dougie: If anybody saw that, they've seen four of us.
  }
}
-> DONE

=== on_speeding ===
{ aboard("santa2") and not tooth_glass:
  { once:
    - Dougie: Did that take a picture? Are we both in it?
  }
}
-> DONE

=== on_stuck ===
{ aboard("santa2") and not tooth_glass:
  { once:
    - Dougie: Keep still, mate. If we keep still, we're a window display. #whisper
  }
}
-> DONE

=== on_lost ===
{ aboard("santa2") and not tooth_glass:
  { once:
    - Dougie: I don't mind. It's nice and warm.
  }
}
-> DONE

=== on_late ===
{ own_beard and not tooth_glass:
  { once:
    - Dougie: We don't want to be late. They'll remember it's finished.
  }
}
-> DONE

=== resume ===
{ not tooth_glass:
  { once:
    - Dougie: Anyway. Sorry. You all right?
  }
}
-> DONE

=== lull ===
{
- the_toe:
  { once:
    - Dougie: Have you got a tissue? It's the beard.
    - Dougie: I keep looking in the boot. It's lovely.
  }
- two_of_them:
  -> DONE
- tooth_glass:
  { once:
    - Dougie: He's crossed something out.
    - Dougie: He's gone over the page.
  }
- aboard("santa2"):
  { once:
    - Dougie: Nan's written to the manager, about the pool. I've had to write back.
    - Dougie: You get a mince pie, at the end. I've had forty-three.
    - Dougie: Does it go up, when we're stood still? I'm only asking.
  }
}
-> DONE

=== gives_up ===
{
- aboard("santa2"):
  Dougie: Anywhere here'll do. We'll just get warm first.
- aboard("dougie"):
  Dougie: Here's fine. I'll just get my boot on.
}
-> DONE
