# title: Table nine
# about: A head waiter has walked out with the lobster.
# passengers: dumitru
# cast: Night Man = night-man
# from: restaurant
# to: vauxhall
# when: mar, night
# once: yes
# weight: 4

// This is how Raymond gets to the hut. Whatever you answer, you are getting a lobster.
// He announces everything as if it were on a plate. He has done this before, and every time it is the first time.

VAR loose = false       // this fare only: Raymond is on the carpet
VAR told = false        // this fare only: we have heard about table nine

Dumitru: Vauxhall, please. The arches. He is not to be discussed. #whisper
* Is that a lobster?
  Dumitru: He is a gentleman, leaving early.
* Is that champagne?
  Dumitru: It is the bucket. The champagne is in the piano.
* ...
  Dumitru: Thank you. You would have made a waiter.
- ~ sound("one-slow-scrape-on-a-silver-bucket")
... 20%
Dumitru: Thirty-two years, I carry the plate. I say what it is. I put it down.
Dumitru: Tonight they give the customers a little screen. Table nine taps him. Like a lift.
~ told = true
... 2
Dumitru: And he looked at me.
* The customer?
  Dumitru: The customer looked at the bread.
* The lobster?
  Dumitru: Raymond. #sad
* ...
  Dumitru: You are the first I have told. After the piano.
- ... 3 #hold
Dumitru: I ask how he would like it cooked. Table nine says, "Surprise me."
... 60%
~ sound("a-wet-thud-on-the-carpet")
~ loose = true
Dumitru: He is loose. Please do not use your feet.
* I'm driving!
  Dumitru: Then use them with respect.
* Where is he?
  Dumitru: He has gone through to the front.
* ...
  ~ sound("one-clack-under-your-seat")
  Dumitru: That was only your lace.
- -> kerb

=== kerb ===
~ sound("a-railway-arch-being-unlocked")
Night Man: Another one, Mr Dumitru? #outside #tired
Dumitru: Raymond is different.
Night Man: You said that about Gloria. #outside
Dumitru: He looked at me.
... 2
Night Man: They've eyes on stalks, Mr Dumitru. They look at everybody. #outside
... 4 #hold
Night Man: I've got nineteen in there, and I can't get in me own bath. We're full. #outside
~ sound("a-railway-arch-being-locked")
... 3
~ sound("one-slow-scrape-on-a-silver-bucket")
~ leaves("one lobster, in a champagne bucket. He answers to Raymond")
~ tip(9, "service was included")
Dumitru: Do you have a sink? #whisper
-> END

=== on_hard_brake ===
{ loose:
  Dumitru: Now he is under the heater. Thank you.
- else:
  Dumitru: The gentleman has spilled.
}
-> DONE

=== lull ===
{ told: Dumitru: On the way out, I told table four about the soup. }
-> DONE

=== on_stuck ===
{ loose:
  { once:
    - Dumitru: In my dining room, if nothing comes for so long, I bring bread.
  }
- else:
  { once:
    - Dumitru: He asks why we wait. I tell him the kitchen is busy. #whisper
  }
}
-> DONE
