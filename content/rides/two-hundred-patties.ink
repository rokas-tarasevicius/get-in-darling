# title: Two Hundred Patties
# about: Una Clarke has two hundred hot patties, three lines of police in front of her, and a brother she has not seen since 1980.
# month: 8
# shift: day
# order: 1
# time: 08:22
# passengers: una
# cast: Constable = carnival-constable, Steward = carnival-steward
# pickup: praed-street
# via: eastbourne-terrace, bishops-bridge-road
# dropoff: westbourne-grove
# minutes: 7
# goal: arrive-by 38 They're hot now
# keeps: una_knows
# off: una_knows = true

// Una has a price for everything and never smiles. Four pounds to you. Six to the police, and nobody ever says why.
// If you tell her, the last policeman gets it for four pounds fifty. Nobody says why to that either.
// The brother is Mr Beckford, the lodger. She never says his name, and neither does the driver. The scarf does it.
// Nobody says what follows from the policeman. The driver has not worked it out either.
// Her mother's rule, the good plate and "Is he eating?" are set down here and picked up by Laurie in October. Do not point.
// The cab is only held at a stop for 45 seconds until somebody gets out, so she gets down before the guessing.
// Her laugh is Laurie's laugh: the same sound as in February. We only hear it if the driver charges her.

VAR una_knows = true           // true if you told Una where her brother lives. Then he has been to Sunday dinner by October
VAR laurie_scarf = "yellow"    // from June: "heart", "corgi", "rainbow" or "grey". The scarf you chose for him
VAR broken = 0                 // this ride only: patties you have bought without wanting to

~ una_knows = false             // until you say it
~ sound("a-heavy-trolley-stopping-at-the-kerb")
Una: You have a ramp? Then let down your ramp.
* What's in the trolley?
  Una: Carnival.
* Been to church?
  Una: I looked in. I told Him I couldn't stop.
* ...
  Una: That's it. Don't help. The last one helped.
- ~ sound("a-heavy-trolley-coming-up-the-ramp")
Una: Westbourne Grove. There's three lines of police, and these won't be hot at nine.
... 5
~ sound("a-steel-lid-and-a-lot-of-steam")
Una: Here. Mind your fingers.
* Oh, go on, then.
  Una: Don't talk. Chew.
* I'm driving.
  Una: You don't eat with your feet.
* ...
  Una: Take it. It's burning me.
- ~ sound("a-bite-of-very-hot-pastry")
... 4 #hold
Una: Good? #hold
... 3 #hold                     // your mouth is full
Una: Four pounds. #hold
... 2
* You never said it was four pounds!
  Una: You thought it was communion?
* [Get your wallet out.]
  Una: Drive. I'll take it off the fare.
* ...
  Una: Swallow. Then pay.
- ... 6
-> her_corner

=== her_corner ===
Una: Forty-five years on the same corner. Everybody brings a whistle. Nobody brings a sandwich.
... at eastbourne-terrace 240
-> the_constable

=== the_constable ===
Una: Police. I don't get down for a constable. #whisper
Constable: Road's closed, madam. You'll have to go round. #outside
Una: Round what?
Constable: It's Carnival. #outside
Una: It's Paddington.
... 2
Constable: Sarge? I've got a lady here in a cab, with a trolley. #outside
Radio: Has she got a hat on?
Constable: Yes, Sarge. #outside
Radio: Then what are you doing stood in front of her?
... 1
~ gets_out("una")
~ sound("cab-door")
... 1
Una: I'm only down for the gate. #outside
... 2
Una: Beef, vegetable or saltfish. Look at him, driver. What is he? #outside
* Beef.
  Constable: I'm actually vegetarian. #outside
  Una: Since when? #outside
  Constable: January. #outside
  Una: You did well. #outside
* Vegetable.
  Constable: How did you know? #outside #shocked
  Una: You said "madam". #outside
* ...
  Una: Saltfish. Nobody's cooked for him since he joined. #outside
- ~ sound("a-hot-patty-in-a-paper-bag")
Una: Six pounds. #outside
Constable: It says four on the trolley. #outside
Una: That's for people. #outside #hold
... 3 #hold
~ sound("coins-into-a-money-belt")
Una: And hold this one, for your sergeant. Other hand. #outside
... 1
Una: Good. #outside
~ sound("a-police-barrier-being-dragged-out-of-the-way")
... 3
Constable: Madam, you're not allowed to... Oh, that's lovely. #outside
~ gets_in("una")
~ sound("cab-door-shuts")
Una: Drive.
-> the_wall

=== the_wall ===
... 7
~ sound("a-van-hooting-behind-you")
... 1
Una: For what we are about to receive may the Lord make us truly thankful, and hoot me again and I'll break your rass, Amen. #clean For what we are about to receive may the Lord make us truly thankful, and hoot me again and I'll break your neck, Amen.
... 9
Una: Look at that boy. Dancing on the wall.
... 2
Una: There's no music. That's a bin lorry.
... 4
Una: My brother could dance.
* Was he any good?
  Una: People paid.
* Could?
  Una: He might still. I wouldn't know.
* ...
  Una: Not like that. He'd have fallen off by now, and got a clap.
- Una: He had a laugh like a tray going down the stairs. I was the one with the tray.
... at bishops-bridge-road 240
-> the_superintendent

=== the_superintendent ===
Una: Superintendent. For him I get down. #whisper
~ gets_out("una")
~ sound("a-hot-patty-in-a-paper-bag")
Superintendent: Mrs Clarke. As you know, we've a very firm policy this year on hospitality. #outside
... 3
Superintendent: Is that the saltfish? #outside
... 2
Superintendent: I couldn't possibly. #outside
... 2 #hold
~ sound("a-bite-of-very-hot-pastry")
... 4
Superintendent: And I'll take one for the Commander. #outside #hold
... 2 #hold
~ sound("a-bite-of-very-hot-pastry")
... 2
* Was that the Commander's, sir?
  Superintendent: The Commander couldn't possibly. #outside
* [Look at the sky.]
  Superintendent: Thank you, driver. #outside
* ...
  Superintendent: He's in Hendon. #outside
- ... 3 #hold
Una: Twelve pounds. #outside #hold
... 2
~ sound("a-wallet-opening-very-slowly")
... 3
~ gets_in("una")
~ sound("cab-door-shuts")
Superintendent: Let the lady through, please! #outside #shout
-> the_tie

=== the_tie ===
... 8
Una: My mother had a firm policy on hospitality. You came in, you ate.
* Whoever you were?
  Una: She fed the man who came to cut the gas off. He had to wait till it was cooked.
* You and your brother don't speak?
  Una: I speak. I don't know where to.
* ...
  Una: My brother tested it.
- Una: New Year's Day, 1980, my brother come in. Singing, in a yellow scarf he'd had off Fagin.
... 2
Una: And behind him there's a man.
... 3
* People weren't very nice about it, then.
  Una: I was people.
* What did your mum say?
  Una: She said, "Is he eating?"
* ...
  Una: I counted the chops. There was enough.
- Una: I'd met men. I could have stood a man.
... 6
Una: The Grove went up, in 1976. I'd just done my front step.
Una: My husband liked to stand on it with his cigarette.
Una: Six times that summer they stopped him. For standing still.
* What did he do?
  Una: He tried walking. They stopped him for that.
* ...
  Una: So he tried walking. They stopped him for that.
- ... 5 #hold
Una: And my brother brings a policeman to my mother's table. #hold
... 4 #hold
Una: In a tie. #hold
... 5 #hold
Una: My mother gave him the good plate. #hold
... 4 #hold
Una: My husband picked up his dinner and ate it in the street. Standing still. #hold
... 3 #hold
Una: Nobody stopped him. The policeman was inside, having seconds. #hold
... 14 #hold
-> the_crust

=== the_crust ===
Una: You've left your crust. That's sixty pence.
-> arriving

=== arriving ===
{ late():
  Una: These are warm. I don't sell warm.
- else:
  Una: That's my corner. The boy with the whistle.
}
-> kerb

=== kerb ===
{ not gives_up:
  Steward: Morning, Auntie! #outside #happy
  Una: Four pounds.
  Steward: I only said good morning! #outside
  ... 1
  ~ sound("coins-into-a-money-belt")
}
Una: Let down your ramp.
... 3
Una: I wrote him three letters. I posted one.
* Which one?
  Una: The one about the tie.
* Where did you send it?
  Una: The police station. It's where they keep policemen.
* ...
  Una: Stamps are money.
- Una: It come back. "Not known here." I had to pay to have it back.
... 3
Una: The other two's in the belt. Behind the twenties. #hold
... 2
* There's an old boy up Percy Circus had a scarf off Fagin.
  -> percy_circus
* Put them in the post, then.
  Una: To where? #hold
  * * Percy Circus. There's an old boy had a yellow scarf.
    -> percy_circus
  * * ... #10s
    Una: You've something in your mouth, and it's not my patty.
    -> not_said
* ... #12s
  Una: You have pastry on your chin.
  -> not_said

=== percy_circus ===
~ una_knows = true
... 4 #hold
Una: Had. #hold
* { laurie_scarf == "grey" } He's gone into grey.
  Una: Grey? Who put him in grey? #shocked
* { laurie_scarf == "heart" or laurie_scarf == "corgi" or laurie_scarf == "rainbow" } He's got a worse one now.
  Una: There's a worse one?
* { laurie_scarf == "yellow" } He's got it on now.
  Una: It was a disgrace in 1980.
* ...
  Una: You can nod.
  ... 2 #hold
  Una: Thank you, Jesus. #whisper
- ~ sound("pen-on-a-paper-napkin")
... 2
Una: It's a circus. I'll start at number one.
... 3
Una: Is he eating?
* He puts pepper in everything.
  Una: That's my mother.
* There's not much of him.
  Una: There never was.
* ...
  Una: I'll see for myself.
- ... 2
Una: What do I owe you?
* Four pounds.
  ... 2 #hold
  ~ sound("a-laugh-like-a-tray-going-down-a-staircase")
  ... 4 #hold
  { not gives_up:
    Steward: Auntie? What was that? #outside #shocked
    Una: The trolley.
  }
* Nothing. Go on.
  Una: Nothing is how you go out of business.
* ...
  Una: I'll call it four.
- ~ tip(4, "one address")
-> settle_up

=== not_said ===
... 2
-> settle_up

=== settle_up ===
~ tip(-4, "one patty, eaten")
{
- broken > 2:
  ~ tip(-12, "three patties, killed")
- broken == 2:
  ~ tip(-8, "two patties, killed")
- broken > 0:
  ~ tip(-4, "one patty, killed")
}
{ not late():
  ~ tip(10, "still hot")
}
~ gets_out("una")
~ sound("a-heavy-trolley-going-down-the-ramp")
... 4
{ una_knows:
  Una: Good morning, officer. Four pounds. #outside #hold
  ... 3 #hold
  Una: Fifty. #outside
- else:
  Una: Good morning, officer. Six pounds. #outside
}
~ leaves("a very greasy paper bag with a price on it")
-> END

// ---- When the drive butts in. Everything you break, you have bought. Not before you have paid for the first one, and leave the tie alone.

=== on_hard_brake ===
{ her_corner and aboard("una") and (not the_tie or the_crust):
  ~ broken = broken + 1
  {
  - broken == 1:
    Una: That's one broken. You've bought that.
  - broken == 2:
    Una: Two. I hope you're hungry.
  - broken == 3:
    Una: Bring your family.
  }
}
-> DONE

=== on_crash ===
{ her_corner and aboard("una") and (not the_tie or the_crust):
  ~ broken = broken + 1
  {
  - broken == 2:
    Una: Two. I hope you're hungry.
  - broken == 3:
    Una: Bring your family.
  - else:
    Una: Who's paying for that? I know who's paying for that. #shout
  }
}
-> DONE

=== on_bump ===
{ her_corner and aboard("una") and (not the_tie or the_crust):
  { once:
    - Una: That was only the lid.
    - Una: They're flaky. You don't have to help.
  }
}
-> DONE

=== on_hard_corner ===
{ her_corner and aboard("una") and (not the_tie or the_crust):
  { once:
    - Una: It has wheels, driver. Don't give it ideas.
  }
}
-> DONE

=== on_airborne ===
{ her_corner and aboard("una") and (not the_tie or the_crust):
  { once:
    - Una: Two hundred went up. I'll count what came down.
  }
}
-> DONE

=== on_smooth ===
{ her_corner and aboard("una") and not the_tie and broken == 0:
  { once:
    - Una: Not one has moved. Who taught you to carry a tray?
  }
}
-> DONE

=== on_red_light ===
{ her_corner and aboard("una") and (not the_tie or the_crust):
  { once:
    - Una: The Lord saw that. So did I, and I charge.
  }
}
-> DONE

=== on_savoy ===
{ her_corner and aboard("una") and (not the_tie or the_crust):
  { once:
    - Una: Beef's gone in with the saltfish.
  }
}
-> DONE

=== on_stuck ===
{ her_corner and aboard("una") and (not the_tie or the_crust):
  { once:
    - Una: Put your window down. Him behind looks hungry.
  }
}
-> DONE

=== on_lost ===
{ her_corner and aboard("una") and (not the_tie or the_crust):
  { once:
    - Una: The money's the other way.
  }
}
-> DONE

=== on_late ===
{ her_corner and aboard("una") and (not the_tie or the_crust):
  { once:
    - Una: Every minute you're late, that's a sausage roll somebody bought.
  }
}
-> DONE

=== resume ===
{ her_corner and aboard("una") and not the_tie:
  { once:
    - Una: They've settled. Go on.
    - Una: Now.
  }
}
-> DONE

=== lull ===
{ not her_corner or not aboard("una") or (the_tie and not the_crust): -> DONE }
{ once:
  - Una: A supermarket asked me could I make it milder. I said, could you?
  - Una: Feel that in your seat? That's a mile off, and he's only testing.
  - Una: Last year a boy wanted to pay by waving his phone at me. I waved back.
  - Una: They've put a vegan next to me. I send people over. They come back.
}
-> DONE

=== gives_up ===
{ aboard("una"):
  Una: Stop the cab. I'll push it.
- else:
  Una: You go. I'll push it. #outside
}
-> DONE
