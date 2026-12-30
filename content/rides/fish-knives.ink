# title: Fish Knives
# about: A burglar who is putting everything back has been caught by a man who does not want it.
# month: 12
# shift: night
# order: 2
# time: 21:00
# passengers: vic
# cast: Clock = clock-man
# pickup: wilton-crescent
# via: grosvenor-crescent, late-finish
# dropoff: admiralty-arch
# weather: snow
# minutes: 7
# goal: wait 30 "Wait here. Engine running"
# keeps: vic_knows
# off: vic_knows = true

// Vic whispers all the way through, in a chase, with somebody shouting at him. He is the most polite man you have had in this cab.
// He is the burglar on the radio: fish knives in Pimlico (April), a pike in Barnsbury (June), a christening cup, fifty-eight (August). Tonight is seventy-one.
// The man with the clock had the insurance in 1986. If it comes back he is a fraud. Vic is the only one who is shocked.
// He winds the clock before he leaves it, so it strikes, and that is what wakes the man. Nobody points it out.
// The gravy boat is for Pauline of Pimlico, who left her window open in April and told the radio she was short of one.
// The passport is Rosalie's (eat-something, in August). It came through the hut's hatch in November with no stamp on it, and this is the only place that says who from. So it is always heard.
// Then it goes quiet. What he saw in 1979 is KITTENS on the hut's wall. He is the eleventh who saw them. He put the price up.
// Clues, word for word: New Year's Eve 1979 / the Charing Cross Road, a suitcase / kittens or steam trains, one pound twenty / its light on, stuck behind a bus
// collar and tie, a good hat / white as a sheet / a fiver / three pounds eighty / a glove, left hand, brown leather. He has it in his pocket.
// He swears he will never open another lock. At midnight he opens one. The teaspoons are why he is near the Savoy.
// The two cues take the calendar's barriers off Constitution Hill and the Mall. With them up there is no road, so there is no car behind and no way to the Arch.
// late-finish is one of our own doors: the spot on Constitution Hill where the lad is putting the sign out.

VAR vic_knows = true          // you told him who the fella was, and where he lives. false if you did not

~ vic_knows = false           // he can give up on us before he ever asks
~ cue("nye-hill", false)
~ cue("nye-mall", false)
~ sound("a-cab-door-making-no-noise-at-all")
... 2
Vic: Evening. Don't jump. I've been in here since the lamp post.
... 1
Vic: Round the corner, would you? Grosvenor Crescent. And then wait, engine running.
* It's electric.
  Vic: What, is it on? Oh, that's beautiful. Where was you in 1983?
* I've had one of these before.
  Vic: Did he come back?
* ...
  Vic: You don't say much. Nor does your engine. That's lovely, that.
- -> one_house

=== one_house ===
Vic: One house. I'm only dropping off.
... 1
Vic: If you see me going backwards, that's for the snow. Then it looks like somebody's left.
... 1
Vic: It's the last one, this. I've had a haircut for it.
... at grosvenor-crescent
-> the_job

=== the_job ===
Vic: This is him. He's had the door done. Very nice.
~ gets_out("vic")
~ sound("soft-shoes-going-over-a-wall")
... 5
~ sound("a-cat-being-asked-nicely")
... 3
* [Hum like an engine.]
  ~ sound("you-humming-like-an-engine")
  ... 3
  Vic: Don't. #outside
* ... #6s
  ~ sound("a-cat-thinking-it-over")
- ... 3
~ sound("a-burglar-alarm-thinking-about-it")
... 7
~ sound("a-clock-being-wound")
... 5
~ sound("a-clock-striking-in-a-sleeping-house")
... 3
~ sound("a-front-door-being-flung-open")
Clock: Come back! #outside #shout
~ sound("soft-shoes-coming-back-over-a-wall")
~ gets_in("vic")
... 1
Vic: Lovely. Off we go. Nice and steady.
Vic: He wants to say thank you.
* Shall I stop?
  Vic: No, no. I'd only get embarrassed.
* He doesn't look very grateful.
  Vic: That's Belgravia. That's just his face.
* ... #6s
  Vic: They do, sometimes. I'd only get embarrassed.
- Clock: I don't want it! #outside #shout #hold
... 2 #hold
Vic: He what?
-> the_chase

=== the_chase ===
~ sound("a-very-big-car-starting")
~ goal("lose-tail suv He's eighty, he's in a Range Rover, and he's got a clock")
Vic: He's getting in his car. He's in his dressing gown!
... 3
Vic: I'd go a bit quicker, if I was you. With respect.
... 6
Clock: Take it back! #outside #shout
~ sound("a-carriage-clock-striking-out-of-a-car-window")
... 2
Vic: That was his. I had that off him in 1986. I've wound it every Sunday.
* Can't you just take it?
  Vic: What, off him? I've only just give up.
* What's wrong with it?
  Vic: Nothing! I've had it serviced!
* ...
  Vic: I even wound it for him.
- ... 3
Vic: I left him a note and all. "Sorry for the delay."
... 1
Clock: I've had the money! #outside #shout
... 2
Vic: What money?
Clock: The insurance! I bought a boat! #outside #shout
... 3 #shocked #hold
Vic: The man's a crook! #shocked
... 4
Clock: Catch! #outside #shout
~ sound("a-carriage-clock-landing-in-a-snowdrift")
... 2
-> missed

=== missed ===
Vic: He's missed.
... 2
Vic: He's gone back for it.
... 4
Vic: I been doing this forty year. I never been chased by somebody trying to give me it.
{ time_for(6) and not winning("lose-tail"):
  ... 3
  Vic: He's got his window right down. He'll catch his death.
}
-> road_closed

=== road_closed ===
... near late-finish 90
{ not near("late-finish") and not been_past("late-finish"):
  Vic: Well, he's lost. I think we are and all.
  -> the_book
}
Vic: They're shutting the road. There's a lad putting the sign out.
* [Go round him.]
  Vic: With respect.
  -> indicating
* It says it's closed.
  Vic: So did his front door.
  -> posted
* ... #6s
  Vic: He's moved it for us. He thinks we're a taxi.
  -> indicating

// If we have not shaken him off by here, the sign does it, so it is no longer ours to fail.
=== indicating ===
{ not winning("lose-tail"):
  ~ no_goal("lose-tail")
}
~ tip(6, "losing a crook")
... 5
~ sound("one-indicator-a-long-way-back")
Vic: He's stopped at the sign. He's put his indicator on.
... 2
Vic: He won't come round that. He's in enough trouble as it is.
-> the_book

=== posted ===
~ no_goal("lose-tail")
{ not stopped():
  ... stopped 6
}
{ stopped():
  Vic: He's got out. He's running. He's in his wellingtons!
- else:
  Vic: He's come through the park. He's on the grass! #shocked
}
... 3
~ sound("a-carriage-clock-coming-in-through-a-cab-window")
... 2
~ sound("one-ding")
Clock: And don't come back! #outside #shout #happy
... 3
Vic: He's give it me.
... 3
Vic: Nobody ever give me nothing out of a house before.
-> the_book

=== the_book ===
... 4
~ sound("a-big-old-book-opening")
Vic: Page one. Fish knives, Pimlico.
{ time_for(8):
  ... 2
  Vic: There's a gravy boat here I never took. Pauline was just short of one.
}
... 3
Vic: Pike, Barnsbury. I took it back in a pram. A lady said it had my eyes.
... 3
{ time_for(8):
  Vic: Fifty-eight, christening cup. I left it by the bed. He's got a beard now.
  ... 3
}
Vic: Airlie Gardens, one passport.
~ sound("a-page-being-turned-rather-quickly")
... 1
Vic: I've never been there. Beautiful windows.
... 3
{ posted:
  Vic: And one clock. I did put it back. That counts.
- else:
  Vic: And one clock. "To Bunty", it says. I've had Bunty on my mind since 1986.
}
~ sound("a-pencil-ticking-something-off")
... 1 #hold
Vic: Seventy-one.
... 4
Vic: Forty year to get it all out. Nine month to put it back.
... 2
Vic: I shan't open another lock as long as I live.
* What'll you do instead?
  Vic: I thought I'd try going in places when they're open.
* You're the one off the radio.
  Vic: "Baffled", they said. The police was baffled. I had to pull over.
* ...
  Vic: I know. It's a funny feeling. You go to reach for a window.
- ... 4
Vic: Only there's this one, on the back page. That's not a house.
... 2
Vic: That's three pound eighty.
-> back_page

=== back_page ===
... 5
Vic: New Year's Eve 1979. I'm seventeen. I'm on the Charing Cross Road with a suitcase.
Vic: Calendars. Kittens or steam trains, one pound twenty.
... 3
Vic: There's a cab, with its light on, stuck behind a bus. So it's empty. Only it's not.
... 2
Vic: And there's this fella sat there. Collar and tie. Good hat. And he's got hold of somebody's hand.
* What did you do?
  Vic: I was at work.
* Whose hand?
* ...
- Vic: Another fella's, it was. I could see the cuffs. #hold
... 2 #hold
Vic: And he sees me see. #hold
... exactly 5 #hold
Vic: He went white as a sheet.
... exactly 3 #hold
Vic: I said, "A fiver." #hold
... exactly 5 #hold
Vic: He'd have give me the car. #hold
... exactly 3 #hold
Vic: He bought a kitten. #hold
... exactly 5 #hold
-> three_eighty

=== three_eighty ===
... 5
Vic: There was a glove and all, on the ledge. Left hand, brown leather. Well. Force of habit.
... 3
Vic: That's only work, a glove. It's the three pound eighty.
... 5
Vic: I never said nothing to nobody. I just put the price up. #hold
* Ten other people saw them.
  ... 2
  Vic: What did they charge?
* You were seventeen.
  Vic: I was old enough to round it up.
* ... #10s
  Vic: What would you have asked him for? One-twenty? Yeah.
- ... 10
-> arriving

=== arriving ===
Vic: Just by the arch'll do. I can walk through the rest. It's only got a policeman on it.
-> kerb

=== kerb ===
Vic: Seventy-one houses, and I found every one. I've got no address for him.
* Percy Circus. He's still got it on the wall.
  ~ vic_knows = true
  ~ tip(4, "an address")
  -> out_of_date
* I couldn't tell you, mate.
  ~ vic_knows = false
  Vic: No. Well. I wouldn't tell me, neither.
* ... #12s
  ~ vic_knows = false
  Vic: No. You're right. I wouldn't tell me, neither.
- ... 3
-> teaspoons

=== out_of_date ===
... 3 #hold
Vic: What, the kitten?
... 2
Vic: It'll be out of date.
... 5 #hold
Vic: What, still going? Him and the hand? #hold
* Same hand.
  ... 4 #hold
  Vic: Well, fuck me. With respect. #clean Well, I never. With respect.
* It still says the first of January.
  ... 2
  Vic: What, he never tore one off? For a fiver?
* ... #10s
  Vic: No, don't tell me. I'll go and look. From the road.
- ... 4
Vic: You don't want to go telling people where he lives, though. There's burglars.
... 2
-> teaspoons

=== teaspoons ===
Vic: I'd best get on. I've some teaspoons for the Savoy.
... 1
Vic: They've got a man there opens the door for you. I never knew that.
~ gets_out("vic")
... 3
Vic: Here. That's your badge. #outside
* When did you have that?
  Vic: When he said, "Catch." You was busy. #outside
* [Check your pockets.]
  Vic: No, that's all of it. I think. #outside
* ...
  Vic: Force of habit. #outside
- ... 2
~ sound("a-pencil-ticking-something-off")
Vic: Seventy-two. #outside
{ posted:
  ~ leaves("a carriage clock, for the driver, with respect")
- else:
  ~ leaves("one tea towel, folded")
}
-> END

// ---- When the drive butts in. He is over the wall for part of it. In the chase, everything we do is a near thing for the clock. Nothing breaks into 1979, and nobody speaks before he has.

=== on_hard_corner ===
{ aboard("vic") and the_chase and not missed:
  { once:
    - Vic: He's had to put it down for that one. He's picked it up again.
  }
}
-> DONE

=== on_hard_brake ===
{ aboard("vic") and one_house and not back_page:
  { once:
    - { the_chase and not missed: Vic: Don't stop! He nearly had it in the back window! | Vic: Gently. There's seventy-one houses on this knee. }
  }
}
-> DONE

=== on_bump ===
{ aboard("vic") and one_house and not the_job:
  { once:
    - Vic: It's all right. It's in a towel.
  }
}
-> DONE

=== on_crash ===
{ aboard("vic") and one_house and not back_page:
  { once:
    - Vic: I never saw that. If anybody asks. Nor did you.
  }
}
-> DONE

=== on_red_light ===
{ aboard("vic") and one_house and not back_page:
  { once:
    - Vic: You want to watch that. There's people about. #shocked
  }
}
-> DONE

=== on_speeding ===
{ aboard("vic") and one_house and not back_page:
  { once:
    - Vic: That's got your picture. Not mine. I bent down.
  }
}
-> DONE

=== on_savoy ===
{ aboard("vic") and the_chase and not missed:
  { once:
    - Vic: Oh, that's clever. He's shouting at a hedge.
  }
}
-> DONE

=== on_airborne ===
{ aboard("vic") and one_house and not back_page:
  { once:
    - Vic: I've come off roofs slower than that.
  }
}
-> DONE

=== on_lost ===
{ aboard("vic") and one_house and not back_page:
  { once:
    - { not the_job: Vic: It's only round the corner. I've done it in the dark. | Vic: Is this the way? It's only I've generally had to run. }
  }
}
-> DONE

=== on_stuck ===
{ aboard("vic") and one_house and not back_page:
  { once:
    - Vic: Just sit natural. We're two people in a taxi.
  }
}
-> DONE

=== on_near_buckingham_palace ===
{ aboard("vic") and the_book and not back_page:
  { once:
    - Vic: I never done that one. I had a look, in 1982, and somebody'd just been.
  }
}
-> DONE

=== resume ===
{ aboard("vic") and one_house and not back_page:
  { once:
    - Vic: Carry on. I mean me.
  }
}
-> DONE

=== lull ===
{
- not aboard("vic") or not one_house or back_page:
  -> DONE
- the_book:
  { once:
    - Vic: I took an armchair back on the bus. An old girl got on, so I stood up.
  }
- missed:
  { once:
    - { winning("lose-tail"): Vic: I can't see him. He'd better not have dropped it. | Vic: He's flashing his lights at us. No. That's the wipers. }
    - Vic: I was an hour in there, in 1986. He never stirred.
  }
- not the_job:
  { once:
    - Vic: I always wipe my feet. You'd be surprised how many don't.
    - Vic: I used to do this in a van. You'd hear me coming in Croydon.
  }
}
-> DONE

=== gives_up ===
{ aboard("vic"): Vic: Anywhere's fine. I've only got my book to do. }
-> DONE
