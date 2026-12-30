# title: The Hour That Happens Twice
# about: Mr Prewitt has gone out in the fog in a very good hat. The man at home sat down to put his shoes on, and fell asleep.
# month: 10
# shift: night
# order: 3
# time: 01:50
# passengers: laurie
# pickup: calthorpe-street
# via: theobalds-road
# dropoff: glass-theatre
# weather: fog
# setpiece: hat-car
# minutes: 7
# goal: slow By the kerb, the cambers and the drains
# satnav: You will arrive before you left.

// Slow, and mostly fog. The dashboard goes from 01:59 to 01:00 and nobody in the cab says a word about it. Mr Prewitt does, at the end. He has a stopwatch.
// Laurie never raises his voice, not even for this. He does not laugh tonight either: nobody hears that laugh in front of Mr Prewitt until New Year's Eve.
// All year he has followed him, thirty yards behind, with a flask. Tonight he sat down.
// The hut has thought since June that there is some other fella. There never was. Nobody here says how they feel about it.
// The story he tells out of the window is told to Mr Prewitt. "Driver" and "drain" are the only words of it that are for you. Nothing breaks in on it.
// Clues other rides lean on: he is looking for the man at home; left at the nurse, Edith Cavell; "And who's this, then?" "My lodger."; the robin;
// the spare bed, made up every Sunday; Sol told him he was through; last seen 01:24, found 01:01.
// Trev's night bus has him: the N279, stopped in the road with its hazards and its heating on. Trev got down, and sat him over the engine.
// We hear the end of what is on Imogen's recording by day (fourteen-minutes): Trev calls run one, and is passed. Sol is on his phone the whole time.
// Trev knows when to say nothing. He has one line after that, and it is about the clocks.
// At the bus he never says "husband" himself. Somebody else has to, and at four in the morning, at the hospital, he says "lodger" again (the-lodger).
// "He would have laughed by now" is there for New Year's Eve, when it is the laugh he knows. Nobody picks it up tonight, least of all Laurie.
// Run one, with no trousers on, was promised by Terry in March. "Flat" is from June. "We have not met" is from January.

VAR stopped_for_hat = false      // from on-the-other-side: true if you stopped for the man in the hat, and he had gone
VAR laurie_scarf = "yellow"      // from he-sings or six-pounds-forty: "heart", "corgi", "rainbow" or "grey". Mr Prewitt bought it. He does not remember
VAR arthur_minute = false        // from January: true if you told Imogen that he needs a minute
VAR told_him = false             // this ride only: you have told Laurie that you saw him
VAR sang = false                 // this ride only: you joined in
VAR on_form = "lodger"           // this ride only: what the form was given first, "husband" or "lodger"

~ cue("hat", false)              // he is in the warm by now
Laurie: He's got his hat. #scared
... 2
Laurie: He's got his hat on, so that's something. Charing Cross Road. That glass theatre.
* What hasn't he got?
  Laurie: His trousers. They're on the chair. He folded them.
* We'll find him.
  Laurie: He's got no trousers on. They're on the chair. He folded them.
* ...
  Laurie: He's not got his trousers. They're on the chair. He folded them.
- ... 3
Laurie: I always hear the door. I put his tea in a flask, and my coat on, and I go along behind.
Laurie: And tonight I sat down to put my shoes on. #hold
... 4 #hold
Laurie: I woke up with one in my hand. #hold
-> the_fog

=== the_fog ===
... 5
Laurie: Go by the kerb. We'd white tape backstage, for a blackout. You got ever so fond of it.
... 8
Laurie: I asked him once. I said, who is it you go out after, every night?
... 2
Laurie: He said, "You would not know him." #hold
... 5 #hold
* It's you he's looking for.
  ... 4 #hold
  Laurie: Yes. #hold
* He'll be after that other fella.
  Laurie: What other fella? #hold
  ... 5 #hold
  Laurie: It's me. #hold
* ... #12s
  Laurie: You've worked it out. You've gone ever so careful with your neck.
  ... 3 #hold
  Laurie: It's me. #hold
- ... 3 #hold
Laurie: He goes out looking for me, and I'm stood in the kitchen with his tea. #hold
... 10 #hold
-> what_to_shout

=== what_to_shout ===
* What does he call you?
  Laurie: Mr Beckford. He holds the door for me.
* What do I shout?
  Laurie: Not "Arthur". He'll think you've come to arrest him.
* ...
  Laurie: I can't very well go shouting for myself.
- ... 4
Laurie: It was Laurence, if I'd burnt something. #hold
... 4 #hold
Laurie: Laurie. #hold
... 5 #hold
Laurie: We told everyone I was the lodger. Twenty-six years, on the forms.
... 2 #hold
Laurie: And now he's the only one left who believes it. #hold
... 8 #hold
-> a_good_hat

=== a_good_hat ===
... near theobalds-road 60
Laurie: Is that him? #hold
... 2 #hold
Laurie: No. It's a skeleton. Good evening, dear.
... 5
Laurie: You know that hat. You couldn't miss him, in that hat. Nobody could. #hold
... 5 #hold
* { not stopped_for_hat } I did. I went round him. We were all laughing.
  ~ told_him = true
* { stopped_for_hat } We were laughing. I stopped, and he'd gone.
  ~ told_him = true
* I'll keep my eyes open.
  Laurie: You do that.
* ... #12s
  Laurie: You've taken your foot off.
- { told_him: -> the_joke }
-> windows_down

=== the_joke ===
... 7 #hold
Laurie: What was the joke? #hold
* A priest, a rabbi, an imam, a deathbed. "The strippers."
  ... 3 #hold
  Laurie: I'd have gone past, for that.
* It wasn't that funny.
  Laurie: No. They don't travel.
* ... #12s
  Laurie: Save it, then. You can tell him. He likes one that he can correct.
- ... 6 #hold
-> windows_down

=== windows_down ===
... 3
Laurie: Put your windows down. Both sides.
~ sound("two-cab-windows-going-down-in-the-fog")
... 2
Laurie: You talk to them in the dark, all the way through. Then they know where you are.
... 2
Laurie: It's only me, dear. I'm not coming to fetch you. I'm only talking.
... 3
-> the_nurse

=== the_nurse ===
Laurie: You remember the nurse. Edith Cavell, bottom of St Martin's Lane.
Laurie: New Year's Eve, 1979. You and me in a cab. And a policeman you knew puts his head in.
... 1
Laurie: "Evening, Arthur. And who's this, then?"
... 2 #hold
Laurie: Drain, driver.
... 2
Laurie: And you looked at me. And you said, "This is my lodger."
... 3
Laurie: And I thought, am I?
... 2
Laurie: I moved in on the Saturday.
... 4
Laurie: It's the only proposal I ever got, and you said it to a policeman.
... 3
-> the_railings

=== the_railings ===
Laurie: There! By the railings! #shocked
... 2
Laurie: No. It's a werewolf being sick.
-> the_robin

=== the_robin ===
... 4
Laurie: He sent us a card every Christmas, that policeman. "To Mr Prewitt and Lodger."
Laurie: You were sick in the sink.
... 1
Laurie: He thought it was blackmail, driver. Thirty years we waited for the demand.
... 2
Laurie: It was only ever a robin.
... 5
Laurie: There's a spare room. I've made that bed up every Sunday since, in case anybody came to check.
... 2
Laurie: Nobody's ever slept in it.
... 4
Laurie: It's Sunday now. I've that to do, when we get in. #hold
... 6 #hold
... last 270 110                          // Denmark Street, or he cannot wait any longer
-> flat

=== flat ===
Laurie: I'll sing. He can't leave it alone, if I sing.
~ sound_on("mr-beckford-singing-out-of-a-cab-window")
... 4 #hold
* [Join in.]
  ~ sang = true
  ~ sound_on("you-singing-out-of-the-other-window")
  ... 3
  Laurie: Oh, that's dreadful. Keep going.
* Louder.
  Laurie: He's not deaf, dear. He's particular.
* ...
  Laurie: You listen that side. I'll listen this.
- ... last 85 240                         // round the corner, into the Charing Cross Road
Laurie: What's that orange? On and off.
-> arriving

=== arriving ===
Laurie: Go gently. He'll think it's a raid.
-> kerb

=== kerb ===
{ gives_up:
  ~ sound_off("mr-beckford-singing-out-of-a-cab-window")
  ~ sound_off("you-singing-out-of-the-other-window")
}
{ gives_up and metres_left() < 250: -> by_the_railings }
{ gives_up: -> too_far }
~ sound_on("hazard-lights-ticking-in-the-fog")
... 4 #hold
Prewitt: Flat. #outside #hold
~ sound_off("mr-beckford-singing-out-of-a-cab-window")
~ sound_off("you-singing-out-of-the-other-window")
... 2 #hold
{ sang:
  Prewitt: Both of you. #outside #hold
  ... 1 #hold
}
~ gets_out("laurie")
~ sound("an-old-man-running-in-one-shoe")
... 3 #hold
Trev: Left Milner Square. Forward Milner Place. Forward Gibson Square. #outside
Prewitt: Correct. #outside
~ sound("one-firm-handshake-in-the-fog")
... 2
Prewitt: Manor House to Gibson Square, first time. I have shaken his hand. #outside
Prewitt: And he has not once mentioned my trousers. #outside
... 1
Sol: Hello? This is Sol. Is he yours, sir? #phone
... 1 #hold
Laurie: Yes. #outside
Sol: He asked for Switchboard. So I told him he was through. #phone
... 2 #hold
Laurie: That's right, dear. That's what you say. #outside
{ arthur_minute:
  Sol: There's a note on the map, just here. "Give him a minute." He's had fourteen. #phone
}
... 1
Prewitt: Is this gentleman a candidate? #outside
Laurie: No, dear. I only came to wait. #outside
Prewitt: Then get in. You are letting the fog in. #outside
~ sound("somebody-moving-up-to-make-room")
... 2
Prewitt: I am meeting somebody. He is late. #outside
Prewitt: It has been one o'clock twice, and he has missed them both. #outside
* That's him, sir. Next to you.
  Prewitt: Nonsense, driver. He would have laughed by now. #outside #hold
  ... 3 #hold
* What does he look like, sir?
  Prewitt: One could not miss him. #outside #hold
  ... 3 #hold
* ... #8s
- ... 1 #hold
Laurie: He fell asleep. #outside #hold
Prewitt: That is no excuse. #outside
Laurie: No. #outside
... 3 #hold
Prewitt: I hope that he has got his coat. #outside
... 1 #hold
Laurie: He's got it on. #outside #hold
Prewitt: Good. #outside
... 3 #hold
{ laurie_scarf == "grey":
  Prewitt: That is a very sound scarf. #outside
  Laurie: It was a present. #outside
  Prewitt: From somebody sensible. #outside
- else:
  Prewitt: That is a dreadful scarf. #outside
  Laurie: Somebody gave it me. #outside
  Prewitt: Then there is nothing to be done. #outside
}
... 2
Sol: I'm still here, if that's all right. I have to do a form. What relation are you, sir? #phone
... 2 #hold
* He's his husband.
  ~ on_form = "husband"
  ... 1 #hold
  Laurie: I'd got my mouth open to say "lodger". #outside
  Laurie: Is there a box for it? #outside
  Sol: It's the first one, sir. #phone
* He's the lodger.
  Laurie: That's right. I'm the lodger. #outside
* ... #8s
  Laurie: Lodger. #outside
- { on_form == "lodger":
  ... 2 #hold
  Sol: I haven't got a box for that, sir. #phone
  Laurie: What have you got? #outside
  Sol: The first one's "husband". #phone
  ... 3 #hold
  Laurie: Go on, then. #outside
}
... 2 #hold
Prewitt: You have a husband? #outside #whisper
... 1 #hold
Laurie: I have. #outside
Prewitt: Then what are you doing here? He will be out looking for you. #outside
... 4 #hold
Laurie: I should think he is. #outside #hold
... 2 #hold
Sol: And when was he last seen? #phone
* Twenty-four minutes past one. By me.
  { not told_him:
    ... 3 #hold
    Laurie: I thought you'd gone quiet. #outside
  }
  -> one_twenty_four
* ... #10s
  { told_him:
    Laurie: Nobody saw him. It was twenty to two when I woke up. #outside
  - else:
    Laurie: It was twenty to two when I woke up. He'd gone. #outside
  }
  Sol: Missing, one-forty. Found, one minute past one. #phone
- -> found

=== one_twenty_four ===
Sol: Last seen, one twenty-four. Found, one minute past one. #phone
-> found

=== found ===
... 1
Sol: Sir? It says he was found before he was lost. #phone
... 1 #hold
Laurie: That's him. He can't bear to be late. #outside
... 2
Trev: There's a Dracula upstairs, sir. He says take your time, he's got an extra hour. #outside
... 1
~ sound("an-ambulance-coming-very-slowly-through-the-fog")
... 3
Prewitt: That is a police car. We have not met. #outside #whisper
... 3 #hold
Laurie: No. #outside
... 1 #hold
Laurie: How do you do. #outside #hold
~ no_charge("you were going back that way")
~ leaves("one brown shoe, very well polished")
-> END

=== by_the_railings ===                  // he has had enough of you, but it is only round the corner. He finds him by himself
~ gets_out("laurie")
~ sound("mr-beckford-singing-further-and-further-off")
... 6 #hold
Prewitt: Flat. #outside #hold
... 4 #hold
Laurie: He's on a bus! It's stopped for him! It's got the heating on! #outside
... 3
Laurie: You go home, driver. He's got a lift. #outside
~ leaves("one brown shoe, very well polished")
-> END

=== too_far ===                       // too far off to hear how it ends. The hut has it at teatime
~ gets_out("laurie")
... 3 #hold
Laurie: It's only me, dear. #outside
~ sound("mr-beckford-singing-further-and-further-off")
... 9 #hold
~ leaves("one brown shoe, very well polished")
-> END

// ---- When the drive butts in. Every noise might be him. Nothing breaks in on the nurse, or on what comes before he says his own name.

=== on_hard_brake ===
{ not aboard("laurie") or (the_nurse and not the_robin): -> DONE }
{ once:
  - Laurie: I did that as well. With my foot.
}
-> DONE

=== on_bump ===
{ not aboard("laurie") or (the_nurse and not the_robin): -> DONE }
{ once:
  - Laurie: What was that? #scared
    ... 2
    Laurie: Oh, thank God. It's a pumpkin.
}
-> DONE

=== on_crash ===
{ not aboard("laurie") or (the_nurse and not the_robin): -> DONE }
{ once:
  - Laurie: What have we hit? #scared
    ... 2
    Laurie: That's all right. It's only something expensive.
}
-> DONE

=== on_near_miss ===
{ not aboard("laurie") or (the_nurse and not the_robin): -> DONE }
{ once:
  - Laurie: That wasn't him. He'd have had your number by now.
}
-> DONE

=== on_savoy ===
{ not aboard("laurie") or (the_nurse and not the_robin): -> DONE }
{ once:
  - Laurie: Did you see something? #scared
}
-> DONE

=== on_speeding ===
{ not aboard("laurie") or (the_nurse and not the_robin): -> DONE }
{ once:
  - Laurie: Not so quick. He walks in the road.
}
-> DONE

=== on_red_light ===
{ not aboard("laurie") or (the_nurse and not the_robin): -> DONE }
{ once:
  - Laurie: That was a red one. We won't tell him.
}
-> DONE

=== on_lost ===
{ not aboard("laurie") or (the_nurse and not the_robin): -> DONE }
{ once:
  - Laurie: He never comes this way.
}
-> DONE

=== on_stuck ===
{ not aboard("laurie") or (the_nurse and not the_robin): -> DONE }
{ once:
  - Laurie: I'd get out and walk it. I've only the one shoe.
}
-> DONE

=== resume ===
{ aboard("laurie"):
  { once:
    - Laurie: Go on, dear. You're all right.
  }
}
-> DONE

=== lull ===
{ not aboard("laurie") or (the_nurse and not the_robin): -> DONE }
{ flat:
  { shuffle once:
    - Laurie: Only me, dear. Still here.
    - Laurie: Slower. No. Go on. I don't know.
  }
- else:
  { once:
    - Laurie: He carries a mint for the police horses. I found out from a horse.
    - Laurie: It's ever so quiet. They leave one lamp on, you know, when everybody's gone home. For the ghost.
    - Laurie: He doesn't feel the cold. He feels it the next day.
    - Laurie: I had the both of them on at ten o'clock. Shoes. I took them off to be comfortable.
  }
}
-> DONE

=== gives_up ===
{ aboard("laurie"): Laurie: Let me out. I'll go by the railings. }
-> DONE
