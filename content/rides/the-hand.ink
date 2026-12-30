# title: The Hand
# about: Sidney stole a brass hand off a door in Greek Street in 1986. He would like to put it back before he dies.
# month: 7
# shift: day
# order: 2
# time: 15:00
# passengers: sidney
# cast: Girl = pilates-girl
# pickup: charing-cross
# via: dean-street, maisies-door
# dropoff: maisies-door
# minutes: 7
# goal: wait 60 Across the doorway, on a double yellow, in Soho

// He has a stent in, and it shows in the sentences: he runs out of breath before the word that matters.
// Three times it is a gag, and we should expect something worse than we get. The fourth time ("and... go home") it is not his breath. Do not add a fifth.
// He has never been up those stairs. He does not hide it, he just waits to be asked, so "I heard that out of a window" is the only hint.
// The door comes twice in the header: the first is a stop, so that the waiting counts. In the game there is no road after it.
// On paper there is: "play" puts the stop half way, so skip the gap between arriving and the kerb.
// He is out of the cab for the first three screws and again from the last one until he has been upstairs. That is also what holds the cab at the door:
// with nobody aboard the game will not let it go. In between he is on your back seat, feeling down the back of it for the fourth screw, and that is where
// he tells it. He is telling it to the upholstery. Nobody remarks on what else "Found it" might mean.
// The pea is Donna's (two-together, this morning). There is one more of them, on the floor, in nineteen.
// The silences while he is aboard at the door are "exactly", because we are there already and an ordinary one would shrink.
// While he is upstairs nobody speaks. The noises are the jokes.
// Tonight a blind man puts his palm on that door (shaking-hands). The hand is on straight, and it never was before.

VAR shook = false       // this ride only: you leaned over and shook hands with the door
VAR said_wait = false   // this ride only: you told him you would
VAR spilled = false     // this ride only: you braked, and the tin came open

Sidney: Greek Street, please. And whatever you can see in this tea towel, it's not what it looks like.
* It looks like a hand.
  Sidney: All right. It is what it looks like.
* I can't see anything.
  Sidney: That's very decent. It's a hand.
* ...
  Sidney: You've seen the fingers. It's a hand.
- Sidney: It's only brass. I had a turn on Sunday, and it's... #hold
... 2 #hold
Sidney: Focused me.
-> the_spring

=== the_spring ===
... 6
Sidney: They've put a little spring in there. Like out of a biro. They went in at the wrist.
Sidney: The nurse said, "Is there anything you want to get off your..." #hold
... 2 #hold
Sidney: "Chest?" And all I could think of was this.
~ sound("a-tea-towel-being-unfolded")
... 2
Sidney: Life size. See the fingertips? Worn flat. That's not me. That's people. #hold
Sidney: I had to hold its hand on the bus.
* Where did you get it?
  Sidney: Off a door in Greek Street.
* Did you nick it?
  Sidney: I'm in architectural salvage. ...Yes.
* ...
  Sidney: I found it. ...On a door.
- -> salvage

=== salvage ===
Sidney: I've had a fireplace out with the fire still in it.
... 5
Sidney: You think it's a knocker. It's not a knocker. There was a club behind that door, two flights up.
Sidney: If you knocked, they knew you was police. If you was all right, you shook hands with it.
~ sound("a-brass-hand-coming-through-the-partition")
... 1
Sidney: Go on.
* [Shake hands with it.]
  Sidney: You're in. Two flights up.
* I'm driving.
  Sidney: That's what a policeman would say.
* ...
  Sidney: See, you'd have knocked.
- ... 6
Sidney: 1986, it shut. That night, I had this off in four minutes.
Sidney: I thought, if I don't have it, somebody will. #hold
... 2 #hold
Sidney: I say that every time. That's the only time I minded.
... 6
Sidney: It's been on me mantelpiece. I say good night to it. #hold
... 2 #hold
Sidney: There's a clock next to it, out of a bank. I've never said a word to the clock.
-> its_knob

=== its_knob ===
... 12
Sidney: See that green door? That's not its knob. #hold
... 4 #hold
Sidney: I've got its knob.
-> maintenance

=== maintenance ===
... 9
~ sound("four-screws-in-a-tobacco-tin")
... 1
Sidney: So I'm putting it back. I've kept the screws.
* What if somebody stops you?
  Sidney: They won't.
* In broad daylight?
  Sidney: You can see the holes better.
* ...
  Sidney: You're thinking, who's parking it. You are.
- Sidney: Nobody ever stops a man putting something on a door.
Sidney: And I've got the hi-vis. You can't see a man in a hi-vis.
... 2
Sidney: Go on. Ask me what I'm doing.
* What are you doing?
  Sidney: Maintenance. ...See? You've gone.
* Oi! What's your game?
  Sidney: Maintenance. ...See? You've said sorry, and gone.
* ...
  Sidney: See? You never even asked. #smug
- Sidney: I had a marble staircase out of Mayfair on "maintenance". They all come out and gave me a... #hold
... 2 #hold
Sidney: Hand.
-> out_of_a_window

=== out_of_a_window ===
... 7
Sidney: It's all one way, Soho. You can't go straight. #hold
... 3 #hold
Sidney: That's not mine. I heard that out of a window.
... 8
Sidney: Is it still black, the door?
* It was the last time I looked.
  Sidney: I haven't. Looked.
* You'll see it in a minute.
  Sidney: Don't rush me.
* ...
  Sidney: You drive a cab. You must have been past it.
- Sidney: I go round by Frith Street. Forty years, I've gone round by Frith Street.
... near soho-square 60
Sidney: Go round again. No. No, go on. #scared
... 4
Sidney: I want you right across the doorway. Tight as you like.
* That's a double yellow.
  Sidney: It's only four screws.
* In Soho? On a Friday?
  Sidney: They'll be looking at everybody else.
* ...
  Sidney: I've practised. On the bathroom.
- Sidney: Two minutes.
... at maisies-door 480
{ not stopped():
  ... stopped 90
}
-> four_screws

// ---- He is wedged between the cab and the door. He talks to the door, not to you.

=== four_screws ===
Sidney: Tighter. Tighter. ...Perfect. I can't open the door.
... 1
Sidney: Other side.
~ gets_out("sidney")
~ sound("an-old-man-going-all-the-way-round-a-taxi")
... 4
~ sound("an-old-man-breathing-in-between-a-taxi-and-a-door")
... 2
Sidney: Four holes. They've painted round them. #outside
~ sound("the-first-screw-going-in")
... 3
Sidney: You've done that lovely. Nobody can see me in here. #outside
~ sound("somebody-locked-out-asking-nicely")
... 2
Sidney: I'm not a locksmith, madam. ...What number? #outside
... 1
Sidney: Lift it, and lean on it, and swear. ...There you are. #outside
... 1
~ sound("the-second-screw-going-in")
... 2
* What was it like up there?
  Sidney: Two flights. That's all I know. #outside
* You must have had some nights up there.
  Sidney: I never went up. #outside
* ...
  Sidney: Don't ask me what it was like. I never went up. #outside
- Sidney: I stood over there, by that drainpipe. You could hear the piano. #outside
Sidney: Every night for a year. I'd come across, and I'd shake hands with the door, and... #outside #hold
... 3 #hold
Sidney: Go home. #outside #hold
... 5 #hold
~ sound("the-third-screw-going-in")
... 3
{ spilled:
  Sidney: I'm one short. I did say nobody move. #outside
- else:
  Sidney: I'm one short. I had four when I got in your cab. #outside
}
~ sound("an-old-man-going-all-the-way-round-a-taxi")
... 3
~ gets_in("sidney")
~ sound("an-old-man-feeling-down-the-back-of-a-seat")
-> two_fellas

// ---- He is aboard. The hand is right beside him, outside the window, with three screws in it.

=== two_fellas ===
... exactly 4 #hold
Sidney: Here it is. ...No. That's a pea. #hold
... exactly 4 #hold
Sidney: New Year's Eve, nineteen seventy-nine. There's a cab with its light on. I thought, that's empty. #hold
Sidney: And it's stopped here. #hold
Sidney: Two fellas get out. One tall, one not. They both go for the hand at the same time. #hold
Sidney: And they've got hold of each other's. #hold
... exactly 2 #hold
Sidney: One of them's laughed, and upstairs the piano's hit a wrong note. #hold
... exactly 2 #hold
Sidney: And they stood there. #hold
... exactly 4 #hold
Sidney: I thought, I could do that. #hold
... exactly 7 #hold
{ not stopped():
  Sidney: Whoa! It's only on by three! #shout
  ... last 30 150
  ... stopped 30
}
Sidney: Found it.
~ gets_out("sidney")
~ sound("an-old-man-going-all-the-way-round-a-taxi")
... 4
~ sound("the-last-screw-going-in")
... 3
Sidney: That's straight. It never was. #outside
~ sound("the-door-opening-with-him-still-holding-on-to-it")
-> half_past_three

=== half_past_three ===
... 2
{ clock() > 942:
  Girl: Hi! Are you my half past three? I thought nobody was coming! #outside #happy
- else:
  Girl: Hi! Are you here for the half past three? #outside #happy
}
... 4 #hold
Girl: It's just up the stairs? #outside
... 2 #hold
* I'll wait.
  ~ said_wait = true
  ... 2 #hold
* [Look at the stairs. Look at him.]
  ... 2 #hold
* ... #10s
- Sidney: Yes. #outside
Girl: Awesome! Shoes off at the top. Any injuries? #outside
Sidney: Not yet. #outside
... 2
~ sound("two-flights-of-stairs-very-slowly")
-> you_wait

=== you_wait ===
... 7
~ sound("a-van-going-round-you-with-remarks")
... 5
~ sound("a-traffic-warden-stopping-by-your-window")
* He's about eighty. He's doing Pilates.
  ~ sound("a-traffic-warden-putting-his-pen-away")
* He said two minutes.
  ~ sound("a-traffic-warden-looking-at-his-watch")
* ...
  ~ sound("a-traffic-warden-waiting-with-you")
- ... 4
~ sound("a-thud-from-the-second-floor")
... 4
* [Lean over and shake hands with the door.]
  ~ shook = true
  ~ sound("somebody-shaking-hands-with-a-door")
* ...
- ... 4
~ sound("two-flights-of-stairs-holding-on-to-the-wall")
... 3
~ gets_in("sidney")
~ sound("somebody-coming-down-on-the-back-seat-all-at-once")
... exactly 4
-> arriving

=== arriving ===
Sidney: Don't go anywhere. I'm just going to sit here. #tired
-> kerb

=== kerb ===
... 2
{ said_wait:
  Sidney: You said you'd wait. #tired
- else:
  Sidney: You're still here. #tired
}
... 1
* What was it like?
  Sidney: Hang on. #tired
* You've been four minutes.
  Sidney: She says it's fifty-five. #tired
* ...
  Sidney: Don't ask me yet. #tired
- ... 4
Sidney: They've got a mirror all down one wall. And a little fan.
... 3
Sidney: There's four dents in the floor, where the piano was. I was laid right next to them. #hold
... 6 #hold
Sidney: Then they put me on a machine.
... 3 #hold
Sidney: I can't feel me legs. #hold
... 2
* Never again, then?
  Sidney: Tuesdays. I've put me name down.
* D'you want an ambulance?
  Sidney: I want a mat. I've put me name down for Tuesdays.
* ...
  Sidney: I've put me name down. Tuesdays.
- { shook:
  ~ tip(4, "shaking hands with the door")
}
~ tip(6, "two minutes, he said")
~ leaves("a tea towel, still in the shape of a hand")
... 2
~ sound("a-window-going-up-on-the-second-floor")
... 1
Girl: Sidney? You forgot your shoes! #outside #shout
... 4 #hold
Sidney: I'll have to go back up, then. #happy
~ gets_out("sidney")
~ sound("cab-door")
... 3
~ sound("an-old-man-shaking-hands-with-a-door")
... 3
-> END

// ---- When the drive butts in. He knows London by what he has had off it. The streets keep off the club and off the window, or they land on his best lines.

=== on_street_northumberland_avenue ===
{ not salvage:
  { once:
    - Sidney: All hotels, this was. I had a revolving door out of one.
      Sidney: I kept ending up back in the lobby.
  }
}
-> DONE

=== on_street_trafalgar_square ===
{ not salvage:
  { once:
    - Sidney: Never had a thing out of here. It's all bolted down.
  }
}
-> DONE

=== on_street_charing_cross_road ===
{ not salvage or (its_knob and not out_of_a_window):
  { once:
    - Sidney: That bookshop. I've got their ladder. Nobody's reached the poetry since.
  }
}
-> DONE

=== on_street_shaftesbury_avenue ===
{ not salvage or (its_knob and not out_of_a_window):
  { once:
    - Sidney: There's a cherub up there on his own. I've got the other one.
  }
}
-> DONE

=== on_bump ===
{ the_spring and not four_screws:
  { once:
    - Sidney: Mind me spring!
  }
}
-> DONE

=== on_hard_brake ===
{ maintenance and not four_screws and not spilled:
  ~ spilled = true
  ~ sound("four-screws-going-everywhere")
  Sidney: Nobody move.
  -> DONE
}
{ not four_screws:
  { once:
    - Sidney: It's all right. I've got it by the finger.
    - Sidney: It's under your seat. It's got hold of something.
  }
}
-> DONE

=== on_hard_corner ===
{ not four_screws:
  { once:
    - Sidney: It's pointing at you now.
  }
}
-> DONE

=== on_savoy ===
{ the_spring and not four_screws:
  { once:
    - Sidney: Don't. You'll wind it up.
  }
}
-> DONE

=== on_crash ===
{ not four_screws:
  { once:
    - Sidney: What was that? Was it cast iron? #happy
  }
}
-> DONE

=== on_speeding ===
{ not four_screws:
  { once:
    - Sidney: They'll want to see my hands. I've got three.
  }
}
-> DONE

=== on_red_light ===
{ not four_screws:
  { once:
    - Sidney: I'd sooner not meet a policeman with this in me lap.
  }
}
-> DONE

=== on_smooth ===
{ not four_screws:
  { once:
    - Sidney: You've got nice hands.
  }
}
-> DONE

=== on_stuck ===
{ not four_screws:
  { once:
    - Sidney: Look at them all, in the road. No Tube.
  }
}
-> DONE

=== on_late ===
{ salvage and not four_screws:
  { once:
    - Sidney: No rush. It's been shut forty years.
  }
}
-> DONE

=== on_lost ===
{ not four_screws:
  { once:
    - Sidney: I've had a door out of most streets. I don't know this one.
  }
}
-> DONE

=== resume ===
{ not four_screws:
  { once:
    - Sidney: What was I... No. It's gone.
  }
}
-> DONE

=== lull ===
{ the_spring and not four_screws:
  { once:
    - Sidney: She said, "Keep cool, and nothing strenuous." I said, "I'll be sat in a taxi."
    - Sidney: I've got twenty-two doors at home. It's a one-bedroom flat.
    - Sidney: She said, "Any stairs?" I said, "Two flights. They're in the garage."
  }
}
-> DONE

=== gives_up ===
{ not four_screws: Sidney: Let me out here. I'll take it on the bus. It likes the bus. }
-> DONE
