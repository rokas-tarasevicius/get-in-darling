# title: Miss Harker
# about: Violet Harker was Mr Sherlock Holmes for nineteen years, by post. She is always wrong and never minds, and there is something on your wall nobody can do.
# month: 10
# shift: day
# order: 2
# time: 11:30
# passengers: harker
# pickup: piccadilly-circus
# via: trafalgar-square
# dropoff: john-adam-street
# vague: Towards the river. It's generally by the river.
# minutes: 6
# satnav: Knows every street. Does not observe.

// Fast. She says every one of them as a fact, and being told no is the best news she has had all day. It is one more thing eliminated.
// One of her deductions is true, and she writes it down as wrong with the others: the woman who makes your tea is Reet, and she sleeps at the hut.
// That stays hidden till New Year's Eve. Nobody pauses on it.
// The dead colleague is Dave. "I am never wrong. I am occasionally late" is the only apology she has.
// The driver solves it, out loud, in the middle of saying no. She has it down as hers before you are out in the daylight.
// She spent nineteen years telling people that he never actually says it. She says it once, in the dark, for herself. If you miss the turn, nobody hears it.
// The run takes two lefts: York Buildings, then Lower Robert Street. One way, down, and shut at midnight. The last night needs that gate.
// The dark is sixty-six metres, so there are only two words in it. The map does not know it is a tunnel, so the ride says so.
// The drop-off in the header is the street before it, so that if she is slow you are parked in sight of the corner when the driver sees it.

VAR wrong_ones = 0            // this ride only: tunnels it isn't
VAR found_it = "no"           // this ride only: "dark" if she got to say it, "sign" if you drove past the end of it, "no" if you never got there
VAR hush = true               // this ride only: nothing on the road gets a remark. She is in the middle of something

Harker: Don't speak. #happy
~ sound("a-long-breath-in-through-a-small-nose")
... 2
Harker: You have recently been to sea.
* No.
  Harker: Capital! #happy
* I've been to Southend.
  Harker: That's an estuary. So, no! #happy
* ...
  Harker: A sailor would have said by now. #happy
- ~ sound("a-pencil-on-a-string")
Harker: You have a sister in Malta.
* I haven't got a sister.
  Harker: Then who's in Malta? #shocked
* I've a brother in Margate.
  Harker: I had the M.
* ...
  Harker: She hasn't told you.
- Harker: You were left-handed as a child.
* No, right-handed.
  Harker: None out of three! #happy
* I still am.
  Harker: You are? Oh, dear. That's one. #sad
* ...
  Harker: You're holding up the wrong one. None out of three! #happy
- ~ sound("a-pencil-on-a-string")
Harker: One has to eliminate the impossible. It takes for ever. There's such a lot of it.
-> the_breakfast

=== the_breakfast ===
~ hush = false
... 2
Harker: Towards the river, please. Whatever it is, it's generally by the river.
... 3
Harker: I've walked out of a breakfast. #angry
Harker: There were thirty Mr Holmeses, and one of them asked me for more toast.
Harker: I said, "I am Mr Holmes." He said, "Brown, if there's any."
* Did you get him some?
  Harker: I was halfway to the kitchen. #angry
* You're Mr Holmes?
  Harker: I have the letterhead. #smug
* ...
  Harker: In a hat with flaps.
- -> mr_holmes

=== mr_holmes ===
... 3
Harker: I was Mr Sherlock Holmes for nineteen years. Nine till five, with luncheon vouchers.
... 2
Harker: 221B Baker Street was a building society. People would write to him there.
Harker: So they sent up to Mortgages for a girl.
Harker: Does he say, "Elementary, my dear Watson"? He does not. I typed that every day for nineteen years.
... 5
~ hush = true
Harker: I solved eleven of them, you know. By post.
* How d'you know you solved them?
* Did they say thank you?
* ...
  Harker: You're supposed to ask how I know.
- Harker: They never wrote back. #smug #hold
... 4 #hold
Harker: There was a boy in Osaka who'd lost his bicycle. I sent him twelve questions. Not a word.
Harker: So he's found it.
~ hush = false
... 5
~ hush = true                  // a corner used to land between "one or two" and "seven hundred"
Harker: Then they retired me. There was a sack still to do. I bought my own stamps.
* Nobody asked you to.
  Harker: No. They'd asked Mr Holmes.
* How many did you do?
  Harker: One or two.
  ... 2
  Harker: Seven hundred.
* ...
  Harker: It was only one or two.
  ... 2
  Harker: Seven hundred.
- -> your_tea

=== your_tea ===
~ hush = false
... 6
~ hush = true
~ sound("a-long-breath-in-through-a-small-nose")
Harker: The woman who makes your tea is sleeping at her place of work.
Harker: Lavender, toothpaste, and toast at four in the morning.
* She lives up the road.
  Harker: Up the road? I'm nowhere near! #happy
* She's got a sister in Malta.
  Harker: Now you're just being kind.
* ...
  Harker: No? Oh, well done.
- ~ sound("a-pencil-on-a-string")
Harker: And one of your colleagues is gravely ill.
* He's dead. September.
  ... 3 #hold
* Not any more.
  ... 3 #hold
* ... #10s
  Harker: You've stopped shaking your head.
  ... 2 #hold
- ~ sound("a-pencil-being-put-down")
... 2 #hold
Harker: I am never wrong. I am occasionally late. #hold
... 6 #hold
-> the_wall

=== the_wall ===
Harker: You haven't got anything for me, have you? It needn't be a murder.
* There's a run that isn't in the Book.
  Harker: Which book? No, don't tell me. The Bible.
* We've got a wall. Nobody can do it.
  Harker: Show me the wall!
* ...
  Harker: There's an envelope on your dashboard. You keep not looking at it.
- ~ sound("an-envelope-coming-through-the-hatch")
... 2
Harker: "Shake hands with the door. Left at the nurse. Left. Left. And then it goes dark." #happy
~ goal("scenic lower-robert-street Where, on that road, does it go dark?")
... 1
Harker: Who said this?
* An old man. He's not well.
  Harker: He's got as far as "and then". I've had clients who never did.
* Somebody who's never been wrong.
  Harker: How dreadful for him.
* ...
  Harker: You're frightened of him! At your age!
- -> eliminate

=== eliminate ===
Harker: "And then it goes dark." It's a power cut.
* No.
  Harker: Good!
* They'd have lit a candle.
  Harker: Oh, very good. No power cut.
* ... #5s
  Harker: No. Good!
- Harker: It's a blindfold.
* In a taxi?
  Harker: I've had four blindfolds, by post. Two of them were birthdays.
* No.
  Harker: Better!
* ... #5s
  Harker: No. He could see the nurse.
- Harker: He swooned!
* He's never swooned in his life.
  Harker: They all say that, coming round.
* No.
  Harker: Oh, this is going so well. #happy
* ... #5s
  Harker: They never admit it.
- ... 1
Harker: A tunnel.
* There's no tunnel on that road, miss. There's only...
  ... 4 #hold
  Harker: Only what? #whisper
* No. No, there's only...
  ... 4 #hold
  Harker: There's only what? #whisper
* ... #6s
  Harker: You've stopped saying no.
  ... 3 #hold
  Harker: Why have you stopped? #whisper
- -> only_what

=== only_what ===
* The Strand underpass.
  ~ wrong_ones = wrong_ones + 1
  Harker: Is that two lefts? It's two lefts, on here. Next!
  -> only_what
* The Blackfriars underpass.
  ~ wrong_ones = wrong_ones + 1
  Harker: You're shaking your head at yourself. Keep going! #happy
  -> only_what
* York Buildings. Left and left.
  -> two_lefts
+ ... #10s
  Harker: Your lips are moving.
  Harker: "York Buildings." Is that a left?
  -> two_lefts

=== two_lefts ===
Harker: ... 2 #shocked
Harker: Well, go on! Go! #shout #happy
~ reroute("lower-robert-street")     // and not to the river: from the Strand there is a quicker way to the river, and it is not dark
... junction york-buildings 240
... turn york-buildings 150           // the corner is generally a queue, and it must not give up while we are sat in it
... turn lower-robert-street 60
-> the_dark

=== the_dark ===
~ reroute("savoy-place")
{
- took("lower-robert-street") or on_road("Lower Robert Street"):
  ~ found_it = "dark"
  ~ sound("the-street-lights-stopping-and-tyres-on-wet-brick")
  ~ tunnel(true)
  ... exactly 1 #hold
  Harker: Oh. #whisper #hold
  ... exactly 1 #hold
  Harker: Elementary. #whisper #hold
  ... turn savoy-place 20 #hold
  ... exactly 1 #hold
  ~ tunnel(false)
  Harker: Oh, dear. Daylight. #hold
  ... 2
  Harker: "One way. Closed at midnight." What sort of street shuts? #happy
  -> arriving
- been_past("lower-robert-street"):
  ~ found_it = "sign"
  Harker: Was that it? That was it. We've gone past it. #shocked
  ... 2
  Harker: It had a sign up. "Closed at midnight." What sort of street shuts?
- else:
  Harker: We're not going to get there, are we?
}
-> something_ready

=== something_ready ===         // no dark, so no word. Nobody hears it, and she will not be talked into it
... 3
Harker: I had something ready to say. #sad
* What was it?
  Harker: I shan't tell you. It has to be dark.
* Say it now.
  Harker: In front of all these people?
* ...
  Harker: I could shut my eyes.
  ... 4 #hold
  Harker: No. I can hear you blinking.
- -> arriving

=== arriving ===
Harker: There. The river. I did say it would be the river.
-> kerb

=== kerb ===
~ sound("a-pencil-on-a-string-going-very-fast")
... 3
{ found_it == "no":
  Harker: "Case twelve. Solved by V. Harker. Not visited."
- else:
  Harker: "Case twelve. The Street That Shuts. Solved by V. Harker, in a taxi."
}
* Hang on. I got that.
  Harker: You're in it. "The driver was present."
* Do I get a mention?
  Harker: Of course. "The driver was present."
* ...
  Harker: I've put you in. "The driver was present."
- { wrong_ones > 0:
  Harker: I've left out your underpass. We all have off days.
}
... 2
{ smooth():
  ~ tip(7, "being present")
- else:
  ~ tip(4, "being present")
}
* I'll write and tell you how it ends.
  ... 3 #hold
  Harker: Would you? #whisper
  ... 3 #hold
  Harker: No. Better not. It'd mean I'd got it wrong.
* Good morning, Mr Holmes.
  ... 4 #hold
  Harker: That's only ever been in writing. #whisper
* ... #10s
  Harker: You needn't write. If I don't hear, I'll know.
- ~ gets_out("harker")
~ sound("cab-door-shuts")
... 3
Harker: You've no idea who's in Malta? #outside
~ leaves("one first-class stamp, with an address in Marylebone on the back")
-> END

// ---- When the drive butts in. Everything you do, she deduces something from. It is never that.

=== on_hard_brake ===
{ aboard("harker") and not hush:
  { once:
    - Harker: You have seen a ghost. No. It was a bus.
    - Harker: You've left the iron on.
  }
}
-> DONE

=== on_bump ===
{ mr_holmes and aboard("harker") and not hush:
  { once:
    - Harker: That's my pencil gone through Malta.
  }
}
-> DONE

=== on_hard_corner ===
{ aboard("harker") and not hush:
  { once:
    - Harker: You were in the circus.
  }
}
-> DONE

=== on_near_miss ===
{ aboard("harker") and not hush:
  { once:
    - Harker: He knew you! Did you see his face? He knew you!
  }
}
-> DONE

=== on_crash ===
{ aboard("harker") and not only_what:
  { once:
    - Harker: It was the lamp post. It's always the quiet ones.
  }
}
{ the_dark and near("lower-robert-street"):
  { once:
    - Harker: That was a wall. I ought to have deduced the wall.
  }
}
-> DONE

=== on_red_light ===
{ aboard("harker") and not hush:
  { once:
    - Harker: You are colour-blind.
  }
}
-> DONE

=== on_wrong_way ===
{ aboard("harker") and not hush:
  { once:
    - Harker: You learned to drive abroad.
  }
}
-> DONE

=== on_speeding ===
{ aboard("harker") and not hush:
  { once:
    - Harker: You have something in the oven.
  }
}
-> DONE

=== on_savoy ===
{ aboard("harker") and not hush:
  { once:
    - Harker: You've forgotten your hat.
  }
}
-> DONE

=== on_airborne ===
{ aboard("harker") and not hush:
  { once:
    - Harker: You were in the Air Force.
  }
}
-> DONE

=== on_smooth ===
{ aboard("harker") and not hush:
  { once:
    - Harker: You're carrying eggs.
  }
}
-> DONE

=== on_stuck ===
{ aboard("harker") and not hush:
  { once:
    - Harker: There's a body in the road. No. It's a hole with a man in it.
  }
}
-> DONE

=== on_lost ===
{ aboard("harker") and not hush:
  { once:
    - Harker: We're in Kensington. Don't tell me. We're not.
  }
}
{ two_lefts and not the_dark:
  { once:
    - Harker: Is it this way? No? Good. That's one we can eliminate. #happy
  }
}
-> DONE

=== resume ===
{ aboard("harker") and not hush:
  { once:
    - Harker: I very nearly had you in Malta.
  }
}
-> DONE

=== lull ===
{
- the_dark and found_it == "dark" and not pink:
  -> pink
- the_dark:
  { shuffle once:
    - Harker: A lady in Skegness had lost her husband. I found him in Mablethorpe.
      ... 1
      Harker: She did write back. So I don't count that one.
    - Harker: I shall write to all thirty of them. On the letterhead.
  }
- two_lefts and not the_dark:
  { shuffle once:
    - Harker: I shall want a title. "The Case of the Power Cut." No. We eliminated that.
    - Harker: I did say "tunnel", you know.
    - Harker: There was an eclipse next. I was going to be quite firm about it.
    - Harker: Do hurry. Somebody else might think of it.
  }
- aboard("harker") and not eliminate:
  { once:
    - Harker: That gentleman's been dead for some days.
      ... 2
      Harker: No. It's the thirty-first of October.
    - Harker: That man has a wooden leg. No. He's got one foot off the kerb.
    - Harker: "Mr Holmes has retired, and keeps bees in Sussex." I had to finish them all like that.
      ... 1
      Harker: I was always rather sorry.
  }
}
-> DONE

=== pink ===
Harker: I've gone rather pink. It's the damp.
-> DONE

=== gives_up ===
Harker: I've worked out where we are. It isn't where we were going. Capital.
-> DONE
