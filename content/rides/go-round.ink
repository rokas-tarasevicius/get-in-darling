# title: Go Round
# about: By day he frightens grown men. After dark he is thirty-one, he is in slippers, he has somebody with him, and he does not want to go home.
# month: 1
# shift: night
# order: 2
# time: 23:40
# passengers: prewitt
# pickup: holborn-theatre
# via: theobalds-road
# dropoff: percy-circus
# minutes: 7
# goal: scenic great-ormond-street Round, not straight home. Go by Great Ormond Street
# satnav: Straight home.

// There is nobody with him, and he is never told so. He holds the door for him at both ends of the ride, and that is the ride.
// The first answer counts the heads in the mirror, so that whoever is driving knows from the start what they are looking at. After that nobody helps.
// "You are not here to count" and "Can you not count" are the two of him. "One is not lucky, driver" belongs to the day.
// Everything he says is true and happened on one night in 1979. Fourteen bits of it go up on the hut's wall, word for word:
//   ten past eleven / there is a shop, one does not stop at the shop / not the Square, never the Square / the little windows were shut
//   one umbrella / it has my name on it / it is a Monday, kittens / there was a sandwich, cheese and pickle / shake hands with the door
//   Fagin has gone home without his scarf / left at the nurse / my lodger / and then it goes dark / and then a noise, a very big noise
// Six of these only shake out when the cab turns a corner, and none of them after it goes dark. The longer the way home, the more of it you get.
// Past the police station nothing may break in: he does not know the man beside him. That is what all the holds are for.
// The other one laughs. It is the laugh everybody will describe to you from February, and the one he knows on the last night.
// No contractions, ever. At the kerb the daytime man comes back, and he sees the slippers before he sees you.
// "What was it?" Nobody is told that they can hoot. The few who think of it get an answer. It is against the law after half past eleven, and he is still an examiner.
// The small old man with the flask is only out for a stroll. Nobody says otherwise until June.

VAR once_more = false       // you said yes when he asked
VAR told = false            // it has gone dark. The corners have nothing more to say
VAR hoots = 0               // how many times you have used the horn, up to the moment he asks what the noise was
VAR gave_up = false         // he got out somewhere else, so it is not his front door

~ sound("cab-door")
Prewitt: After you. #happy #again
... exactly 4 #hold
{ stopped():
  Prewitt: Well, move along. I am half in the road.
- else:
  Prewitt: Driver. He has one foot in the road. #shocked
}
~ sound("cab-door-shuts")
... 1
~ sound("a-hand-patting-the-seat")
* There's only the one of you, sir.
  Prewitt: You are not here to count, driver.
* Where to, sir?
  Prewitt: Round.
* ...
  Prewitt: Quite right. You have seen nobody.
- Prewitt: Percy Circus, by way of everywhere.
... 6
Prewitt: Ten past eleven. #happy
* It's gone half past eleven, sir.
  Prewitt: Then somebody has moved it.
* Is that good?
  Prewitt: It is exact.
* ...
  Prewitt: On the dot.
- ... 12% 30
-> a_good_driver

=== a_good_driver ===
{ smooth():
  Prewitt: He says you are a very good driver. I have told him to wait.
- else:
  Prewitt: He says you are doing your best. I have told him there is no mark for that.
}
* Who does, sir?
  Prewitt: Eyes front.
* Tell him thank you.
  Prewitt: He heard. Now look what you have done. #smug
* ...
  Prewitt: He says you are blushing. I said it is the brake lights.
- ... 5
Prewitt: It is a Monday. Kittens. #happy
* It's a Friday, sir.
  Prewitt: And yet. Kittens.
* What about them, sir?
  Prewitt: Five pounds, he wanted. #shocked
* ...
  Prewitt: Kittens. #laugh
- ... 2
~ sound("mr-prewitt-humming-something-you-could-dance-to")
... 22% 30
-> the_sandwich

=== the_sandwich ===
Prewitt: There was a sandwich. It came from above.
* What, God?
  Prewitt: Cheese and pickle.
* Did you eat it?
  Prewitt: It was on the roof, driver. Cheese and pickle.
* ...
  Prewitt: Cheese and pickle. #angry
- ... 3
~ sound("a-mint-being-unwrapped")
Prewitt: Mint? #whisper
... 3
Prewitt: No. More for me.
~ sound("a-wrapper-being-folded-very-small")
... 4
-> holborn

=== holborn ===
... near lambs-conduit-street 60
{ near("lambs-conduit-street"):
  Prewitt: That is a police station. #whisper #hold
- else:
  ~ sound("a-police-siren-two-streets-away")
  ... 2 #hold
}
~ sound("somebody-sliding-to-the-far-end-of-the-seat")
... 3 #hold
Prewitt: Turned out wet. #hold
* It has, sir.
  Prewitt: One hears it may brighten. #hold
* Who are you talking to, sir?
  Prewitt: Nobody. We have not met. #hold
* ...
  Prewitt: One hears it may brighten. #hold
- ... 9 #hold
~ sound("somebody-sliding-back")
... 2 #hold
Prewitt: My lodger. If anybody asks. #whisper
... 7
Prewitt: I am thirty-one, driver. One had rather stopped expecting it. #hold
... 3 #hold
Prewitt: He is twenty-eight. He tells people twenty-five.
... 50% 35
-> no_hands

=== no_hands ===
... stopped 25
{ stopped():
  Prewitt: Not at the lights. People look in. #whisper
  ... 3
}
~ sound("knuckles-on-the-window")
... 1
Prewitt: That car. The man had not got his hands on the wheel. #shocked
* He's on the phone, sir.
  Prewitt: In a car? Whatever is it plugged into?
* Half of them are texting, sir.
  Prewitt: And who is passing them? #angry
* ...
  Prewitt: He would not look at me. The guilty ones never do.
- ... 58% 30
-> which_of_us

=== which_of_us ===
Prewitt: He says you have missed a turning. I say you were right to. Which of us is it?
* Him, sir.
  Prewitt: You have only heard one side.
* You, sir.
  Prewitt: He heard that. He is looking out of the other window.
* ...
  Prewitt: Very wise. One does not come between.
- ... 4
Prewitt: What was that? Has somebody dropped a tray? #shocked #hold
... exactly 2 #hold
Prewitt: No. It is him. He is laughing. #happy
... 66% 30
-> my_name

=== my_name ===
Prewitt: It has my name on it. #happy
* What does, sir?
  Prewitt: The street.
* What name's that, sir?
  Prewitt: Mine. #smug
* ...
  Prewitt: The street. All the way along.
- ... 73% 30
Prewitt: Left at the nurse. #scared #whisper #hold
... exactly 4 #hold
Prewitt: Do not slow down. #whisper
... 79% 30
-> round_again

=== round_again ===
Prewitt: He would like to go round again. I said I would ask.
* Go on, then. Once more.
  ~ once_more = true
  ~ goal("do left 3 Once more round")
  Prewitt: He says thank you. I said you had not done it yet.
* It's getting late, sir.
  Prewitt: It is ten past eleven.
* ...
  Prewitt: Shh. The driver is thinking. #whisper
- { time_for(14):
  // For anybody in too much of a hurry for corners. What has been said already is not said again.
  ... 5
  Prewitt: Not the Square. Never the Square. #scared
  ... 4
  Prewitt: Shake hands with the door.
  ... 1
  Prewitt: How do you do. #happy
}
... 87% 35
-> it_goes_dark

=== it_goes_dark ===
~ told = true
Prewitt: And then it goes dark. #hold
... 4 #hold
* And then what, sir?
  Prewitt: Do not prompt.
* It's dark now, sir.
  Prewitt: You have your headlamps on.
* ... #10s
  Prewitt: There is more.
- ... 5 #hold
Prewitt: What was it? #whisper #hold
~ hoots = times("horn")
... 6 #hold
{ times("horn") > hoots:
  Prewitt: Bigger than that. And it is an offence after half past eleven. #hold
  ... 3 #hold
}
Prewitt: And then a noise. A very big noise. #happy
... 4
-> arriving

=== arriving ===
{ once_more:
  Prewitt: Percy Circus. It is a circle, driver. And you did say once more. #happy
- else:
  Prewitt: Percy Circus. It is a circle, driver. Carry on. #happy
}
-> kerb

=== kerb ===
... 2
~ sound("cab-door")
Prewitt: After you. #happy #again
... 6
~ sound("a-hand-patting-an-empty-seat")
... 4
{ gave_up:
  Prewitt: This is not my front door.
- else:
  Prewitt: This is my front door.
}
... 3
Prewitt: These are slippers.
... 3
Prewitt: How much have I said?
* Not a word, sir.
  Prewitt: That is incorrect.
* Kittens, mostly.
  Prewitt: I see. And the sandwich?
* ... #12s
  Prewitt: That much.
- ... 3
Prewitt: I make that ten minutes, driver. #hold
~ tip(-3, "he made it ten minutes")
... 2
Prewitt: You had better have one of these.
Narrator: If found, please return to Percy Circus. He will argue.
... 2
* I'll wait till you're in, sir.
  Prewitt: Then we shall both be late.
* Same time tomorrow, sir?
  Prewitt: I very much fear so.
* Good night, gentlemen.
  Prewitt: Can you not count, driver?
* ... #12s
  Prewitt: Keep it. There is a drawer full.
- ~ leaves("a mint wrapper, folded into a perfect square")
~ gets_out("prewitt")
... 2
~ sound("carpet-slippers-in-a-puddle")
... 4
~ sound("the-top-going-back-on-a-flask")
... 2
Laurie: It's only tea. #outside
-> END

// ---- What the corners shake out. Each one has its own feeling: caution, delight, fright. Nothing after it goes dark.

=== on_left ===
{ not told:
  { shuffle once:
    - Prewitt: There is a shop. One does not stop at the shop.
      ... 2
      Prewitt: There are people in it. #whisper
    - Prewitt: Shake hands with the door.
      ... 1
      Prewitt: How do you do. #happy
    - Prewitt: The little windows were shut. #whisper
  }
}
-> DONE

=== on_right ===
{ not told:
  { shuffle once:
    - Prewitt: Not the Square. Never the Square. #scared
    - Prewitt: One umbrella. It was not raining. #happy
    - Prewitt: Fagin has gone home without his scarf. #happy
      ... 1
      Prewitt: It suits you. #whisper
  }
}
-> DONE

// ---- When the drive butts in. He is still an examiner, even now.

=== on_savoy ===
{ not told:
  { once:
    - Prewitt: Again. #happy
    - Prewitt: Again! #laugh
  }
}
-> DONE

=== on_hard_brake ===
{ once:
  - Prewitt: Fail.
  - Prewitt: He is on the floor, driver. He says do it again.
}
-> DONE

=== on_bump ===
{ once:
  - Prewitt: Are you hurt? #whisper
}
-> DONE

=== on_crash ===
{ once:
  - Prewitt: You have hit something. Carry on as if you had not.
}
-> DONE

=== on_red_light ===
{ once:
  - Prewitt: That was red. Did anybody see? #whisper
}
-> DONE

=== on_wrong_way ===
{ not told:
  { once:
    - Prewitt: This is the wrong way, driver. Keep your voice down. #happy
  }
}
-> DONE

=== on_lost ===
{ not told:
  { once:
    - Prewitt: I do not know where we are. #happy
  }
}
-> DONE

=== on_stuck ===
{ not told:
  { once:
    - Prewitt: Let them go first. Let everybody go first.
  }
}
-> DONE

=== on_near_theobalds_hole ===
{ once:
  - Prewitt: Somebody has written "sorry" on the road. I should think so.
}
-> DONE

=== resume ===
{ once:
  - Prewitt: Now. Where were we going?
  - Prewitt: Round.
}
-> DONE

=== lull ===
{ not told:
  { once:
    - Prewitt: Do not tell me your name, driver. Then I cannot be asked.
    - Prewitt: He wants to know if you are warm enough. He asks everybody.
    - Prewitt: He is counting the lamp-posts. He has lost his place.
  }
- else:
  { once:
    - Prewitt: One could simply not arrive.
  }
}
-> DONE

=== gives_up ===
~ gave_up = true
Prewitt: Thank you, driver. We shall walk from here.
-> DONE
