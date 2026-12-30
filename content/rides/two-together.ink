# title: Two Together
# about: A Tube strike, a heatwave, and five strangers sharing a cab to the same address. Three of them are meeting the same man.
# month: 7
# shift: day
# order: 1
# time: 12:28
# passengers: sal, sanjay, donna, gordon, lydia
# cast: Nigel = nigel-bus-lane, Reading = reading-woman
# pickup: paddington
# via: connaught-square, great-cumberland-place
# dropoff: montagu-square
# weather: heat
# minutes: 7
# goal: arrive-by 32 They were all told one o'clock
# keeps: julian_lunch
# off: julian_lunch = "stopped"

// Everybody is being lovely. It is the strike. It lasts as far as Sanjay's arithmetic.
// Donna says what everybody is thinking, one second early. When she cannot help, she passes the peas.
// The peas last all day: Sidney finds one down the back of your seat (the-hand), and Leon marks your driving by another one on the floor (nineteen).
// Nobody asks Gordon who he has come to see. Do not let him look as if he is waiting to be asked.
// While he is dead (the_funeral to the_line) nobody says a word about the driving. We have to have forgotten he is there.
// Lydia is a bailiff. She tries to say so all the way there, and they are too kind to let her.
// The time and the goal add up to one o'clock. Keep it so: a tip hangs on it.
// The text comes in as we turn the last corner, so that the man who sent it is standing there when we read it. In a jam he and the cab leave at the same speed.
// The woman from Reading says one word, and her name is on the screen when she says it, so she must not speak before.
// "Hello, you" is what he calls everybody, because he has run out of names. Nobody points it out until October.

VAR julian_lunch = "stopped"    // "stopped", "passed" or "seen": what you did when you saw him at the kerb with his arm out. In December it decides how much of Dougie's deposit is in the boot
VAR lydia_parrot = false        // from nobody-in

~ sound("a-very-long-queue-in-the-heat")
Nigel: Five to a cab. It's the strike. #outside #hold
Sal: There's a whole empty one there! #hold
Nigel: If I put you in the front one I've got to put everybody in the front one. #outside #hold
~ sound("cab-door-shuts")
Sal: Montagu Square, please, driver. And then wherever this lot want.
Donna: I'm Montagu Square.
Sanjay: Sorry. So am I.
Lydia: Montagu Square. It's only for work.
... 2
Gordon: It's quite a long square.
* It's not, you know.
  Gordon: No.
* That's one drop, then.
  Sal: What are the chances! #happy
* ... #5s
  Gordon: I've brought a map.
- -> the_peas

=== the_peas ===
... 3
Sal: Budge up, my lovers. No Tube, and I've stood since Swindon.
Donna: Didcot. I got a seat. I've got the badge.
Sanjay: Only Slough. Sorry.
Gordon: Bath Spa.
... 3
Donna: D'you want a go of my peas? On the back of your neck. They're still frozen in the middle.
~ sound("a-bag-of-frozen-peas-going-round-a-taxi")
... 3 #hold
Gordon: Petits pois.
{ time_for(45): -> your_neck }
-> two_weeks

=== your_neck ===
Donna: Driver? There's one corner nobody's had.
* [Take the peas.]
  ~ sound("a-bag-of-frozen-peas-landing-on-a-hot-neck")
  Donna: That's the face. Everybody does that. #laugh
* I'm driving.
  Donna: You're not driving with your neck.
* ...
  Donna: You've gone ever so red.
- -> two_weeks

=== two_weeks ===
... 6
Sal: I'm meeting my husband! Six years. He's on the rigs. Two weeks on, two weeks off.
Sanjay: Mine's two weeks on, two weeks off! My fiancé. I've brought the ring. #happy
Sal: Is he on the rigs?
Sanjay: He's in carpets.
... 2
Donna: I'm meeting the one who did this. Boxing Day, it's due.
Donna: He's thrilled. He rings me off the train. You can hear the man going, "Didcot Parkway."
* Didcot Parkway.
  Donna: That's him! That's the actual man! #laugh
* Does he ever get off?
  Donna: He's always just pulling in.
* ... #6s
  Donna: I hold the phone on the bump. So it'll know his train.
- ... 4
Sanjay: Sorry. Which two weeks? #hold
Sal: He went back Monday. #hold
Sanjay: Mine came home on Monday. #hold
Sal: I gave him some dahlias, to take back to the rig. #hold
... 2 #hold
Sanjay: They were lovely. #sad #hold
... 2 #hold
Donna: What's he called? #scared #hold
Sal: Julian. #hold
... 2 #hold
Donna: Oh, that's nice! That's a nice name! #laugh #scared #hold
Sal: There's loads of Julians! #hold
Gordon: I've only ever had the one.
-> railcards

=== railcards ===
... 3
Sal: I've got him here, on my railcard. Two Together. We've never been anywhere. #hold
Sanjay: I've got one of those. #hold
Donna: Mine's got a moustache on. That was my niece. #hold
~ sound("three-railcards-being-laid-out-on-one-knee")
... 3 #hold
Donna: It's the same photo. #hold
... 2 #hold
Sal: That's my wedding. That's my shoulder, look. On yours. #shocked #hold
... 4 #hold
Donna: D'you want the peas?
Sal: Yes, please. #whisper
{ time_for(12): -> in_that_mirror }
-> paperwork

=== in_that_mirror ===
... 3 #hold
* I think I know that face.
  Donna: Not you as well. #shocked
* Nice teeth.
  Sal: I paid for those.
  Donna: I did the whitening.
* ... #6s
  Sal: I'd had my hair done for him. It was up, at Swindon.
- -> paperwork

=== paperwork ===
... 5
{ stopped() and metres_left() < 40:
  Sal: Are we here? Nobody get out.
}
Sal: What about you, in the pink? Come on, my lover.
Donna: It's Julian, isn't it?
Lydia: I'm not allowed to say.
Sanjay: How did you meet him?
Lydia: Paperwork. He's not answered one of my letters.
Sal: She writes him letters. #sad
... 2
Sal: How much did he get off you?
Lydia: He owes eleven thousand four hundred. It goes up every time I visit.
... 3 #hold
Sanjay: He only had two off me. #hold
-> the_funeral

=== the_funeral ===
Donna: What was your two for?
Sanjay: His dad's funeral.
... 2
Sal: I've got his dad at home. He's in a jar, by the microwave.
... exactly 3 #hold
Gordon: What did I die of? #hold
... exactly 4 #hold
Sanjay: It was very sudden. #whisper #hold
... 1 #hold
Sal: I've told you all sorts! While my beans went round! #shocked
Gordon: Did I help?
... 2
Sal: You did, actually. #sad #hold
... exactly 3 #hold
Donna: So who's in the jar? #hold
Sal: ... 3 #shocked #hold
-> his_father

=== his_father ===
... 3 #hold
Gordon: That'll be why I never get to meet anybody.
Donna: Here. Have the peas.
... 4
Sanjay: He said you'd have liked me.
Gordon: What do you do?
Sanjay: I'm an accountant.
Gordon: Oh, good. #happy
-> the_line

=== the_line ===
... 4
{ time_for(20):
  Sanjay: I said Friday at one, or it's over. He said he'd been about to say that. #hold
  Donna: He'd been about to say it to me.
  ... 2
}
Gordon: He was a lovely little boy. He agreed with everybody.
... 4
Gordon: Slough. Didcot. Swindon. #hold
... 2 #hold
Gordon: He's done the line. #hold
... 2 #hold
Donna: What about Reading? #hold
... 4 #hold
-> the_arm

// ---- The text, and then the man who sent it, with a bag, looking the wrong way. Only you have seen him.

=== the_arm ===
... near montagu-street 600
-> the_text

=== the_text ===
~ sound("three-phones-buzzing-at-the-same-moment")
... 1
Sanjay: "So so sorry—" #hold
Donna: "—stuck on the Tube." #hold
Sal: "Kiss." #hold
... 3 #hold
Sal: There's no fucking Tube, Julian. #hold #clean There's no flipping Tube, Julian.
{ stopped(): -> at_the_window }
Julian: Taxi! #outside #happy
* [It's him. Stop for him.]
  ~ julian_lunch = "stopped"
  ~ reroute("here")
  Donna: Why are we stopping?
  -> arriving
* [It's him. Go past. Very slowly.]
  ~ julian_lunch = "passed"
  -> past_him
* ... #12s
  ~ julian_lunch = "seen"
  -> they_see_him

=== past_him ===
... 2
Donna: That's him. #whisper
{ not stopped():
  Sal: Slower, driver. Slower. #whisper
}
Sanjay: He's got his arm out.
... 2
Donna: He's turned it into a wave.
Julian: Dad! You look so well! #outside #happy
Sal: Considering.
-> arriving

=== they_see_him ===
... 2
Donna: That's him. #whisper
Sal: He wants a cab. He wants this cab!
Gordon: He's looking the wrong way.
... 2
Donna: He's not now.
Julian: Dad! You look so well! #outside #happy
Sal: Considering.
-> arriving

// ---- We were standing still already, so he comes to the window. Fast drivers always get this one.

=== at_the_window ===
Julian: Are you free? Oh, thank goodness. #outside
* Hop in.
  ~ julian_lunch = "stopped"
  ~ reroute("here")
  -> arriving
* Not really. Have a look.
  ~ julian_lunch = "passed"
* ... #12s
  ~ julian_lunch = "seen"
- ... 3 #hold
Julian: Dad! You look so well! #outside #happy
Sal: Considering.
-> arriving

=== arriving ===
{ julian_lunch == "stopped":
  Sal: Just here. Just here'll do lovely. #whisper
- else:
  Sal: Just there, driver. By the man running away.
}
-> kerb

=== kerb ===
{ julian_lunch == "stopped":
  -> all_met
- else:
  -> gone
}

=== all_met ===
~ sound("taxi-door-opening")
Julian: You're an angel. Heathrow, please, and I'm so sorry about the— #outside
... 3 #hold
Julian: Oh, you've all met! #outside #happy #hold
... 3 #hold
Gordon: Hello, Julian.
Julian: Dad! You look so well! #outside #happy
Sal: Considering.
* You put a lad and his nan out.
  Julian: Dougie! How's his nan? #outside #happy
* We're a bit full.
  Julian: No, don't anybody get up. #outside #happy
* ...
  Julian: Isn't this nice? #outside #scared
- Lydia: Mr Vance? I'm Lydia. I've written to you.
~ sound("a-long-envelope-changing-hands")
Julian: You're so right to. #outside
... 2
Gordon: We're having lunch, Julian. You can tell us about my funeral.
... 2
Julian: It was beautiful, Dad. #outside #sad
-> next_cab

=== gone ===
~ sound("a-pair-of-loafers-running-away")
... 2
Lydia: Mr Vance! Excuse me! ...I'm not allowed to run. It upsets people.
Gordon: He won't get far. He never did games.
... 2
Gordon: I used to write the note. #sad
... 3
Gordon: Has anybody had any lunch?
-> next_cab

=== next_cab ===
... 1
Lydia: I didn't get a text.
Sal: Oh, you poor thing. Come here.
... 2
Lydia: I ought to say. I'm not actually with Julian.
Sal: None of us are, my lover. Not now.
~ gets_out("sal")
~ gets_out("sanjay")
~ gets_out("donna")
~ gets_out("gordon")
~ gets_out("lydia")
~ sound("five-people-getting-out-of-one-taxi")
... 1
Sanjay: I've split it six ways. He can owe me his. #outside
Donna: What about the ring? #outside
Sanjay: I kept the receipt. #outside
~ tip(6, "split six ways, to the penny")
{ winning("arrive-by"):
  ~ tip(3, "there for one o'clock")
}
~ leaves("a railcard, with a moustache on it")
~ leaves("a bag of petits pois, thawed")
~ mess(1)
... 2
~ sound("another-taxi-pulling-up-behind-you")
... 2
~ sound("a-wheelie-case-on-a-pavement")
... 2
{ julian_lunch == "stopped":
  Julian: Hello, you! #outside #scared
- else:
  Donna: She's brought flowers. #outside #whisper
}
... 3 #hold
Sal: Where've you come from, my lover? #outside #hold
... 2 #hold
Reading: Reading. #outside #happy
-> END

// ---- When the drive butts in. Two of them are going backwards. While Gordon is dead, nobody says a word about the driving, nor once Julian has his arm out.

=== on_hard_brake ===
{ (not the_funeral or the_line) and not the_text:
  { once:
    - Sanjay: Sorry. I'm so sorry. I'm in your lap.
      Gordon: Not at all.
    - Sal: Whose hand's that? No, leave it, it's holding me in.
  }
}
-> DONE

=== on_bump ===
{
- the_text or (the_funeral and not the_line):
  -> DONE
- two_weeks:
  { once:
    - Donna: Who's got the peas?
    - Gordon: That was a contour.
  }
- else:
  { once:
    - Sanjay: Sorry. Was that me?
  }
}
-> DONE

=== on_hard_corner ===
{ (not the_funeral or the_line) and not the_text:
  { once:
    - Gordon: And we're all on the left again.
  }
}
-> DONE

=== on_savoy ===
{ (not the_funeral or the_line) and not the_text:
  { once:
    - Gordon: Oxbow lake.
  }
}
-> DONE

=== on_near_miss ===
{ (not the_funeral or the_line) and not the_text:
  { once:
    - Donna: He's dropped his ice cream. #shocked
  }
}
-> DONE

=== on_crash ===
{ (not the_funeral or the_line) and not the_text:
  { once:
    - Sal: Count your knees, everybody!
  }
}
-> DONE

=== on_red_light ===
{ (not the_funeral or the_line) and not the_text:
  { once:
    - Sanjay: That was red. Sorry.
  }
}
-> DONE

=== on_speeding ===
{ two_weeks and (not the_funeral or the_line) and not the_text:
  { once:
    - Sanjay: Would you like us to split the fine?
  }
}
-> DONE

=== on_lost ===
{ (not the_funeral or the_line) and not the_text:
  { once:
    - Gordon: I taught geography for thirty-five years. I'm not going to say anything.
  }
}
-> DONE

=== on_stuck ===
{
- the_text or (the_funeral and not the_line):
  -> DONE
- railcards:
  { once:
    - Donna: I'd get out and walk, but I don't want to miss anything.
  }
- two_weeks:
  { once:
    - Donna: My peas'll be soup.
  }
}
-> DONE

=== on_late ===
{
- the_text or (the_funeral and not the_line):
  -> DONE
- the_line:
  { once:
    - Sal: He can bloody well wait. #clean He can jolly well wait.
  }
- else:
  { once:
    - Sanjay: It's gone one. He did say one. #scared
  }
}
-> DONE

=== on_street_praed_street ===
{ not two_weeks:
  { once:
    - Gordon: They discovered penicillin up there. Somebody had left a window open.
  }
}
-> DONE

=== on_street_edgware_road ===
{ (not the_funeral or the_line) and not the_text:
  { once:
    - Gordon: This is a Roman road. It goes to Wroxeter.
      Donna: Does it stop anywhere?
  }
}
-> DONE

=== resume ===
{ once:
  - Sanjay: Sorry. Go on.
}
-> DONE

=== lull ===
{
- past_him or they_see_him or at_the_window:
  { once:
    - Donna: He's going the same speed as us. #whisper
      Sal: Don't look at him.
    - Sanjay: He's waved again.
    - Gordon: He's pretending to read a door.
  }
- the_text:
  -> DONE
- the_line:
  { once:
    - Donna: Did he do you the bath? With the candles?
      Sal: They were my candles.
    - Sanjay: I've got it all in a spreadsheet, if that's any use to anybody.
      Lydia: Could I have a copy? #happy
    - Gordon: He wanted to be a vet. He couldn't pick an animal.
    - Sal: Does he cry at the adverts, round yours?
      Sanjay: Only the mortgages.
    - Donna: He forgot my birthday. He was that upset, I had to buy him something.
    - Lydia: Is anybody else behind with anything? ...Sorry. It's habit.
    - Sal: Is there one pea left that's cold?
  }
- railcards:
  -> DONE
- else:
  { once:
    - Donna: Is that smell one of us?
      Sanjay: I think it might be me. Sorry.
    - Sal: You'd never get this on the Tube. Everybody talking.
    - { lydia_parrot: Lydia: The parrot's very well. He's telling people I've moved. }
  }
}
-> DONE

=== gives_up ===
{
- his_father:
  Gordon: I think we'll walk. We've a great deal to talk about.
- else:
  Gordon: I think we'll walk. I've brought a map.
}
-> DONE
