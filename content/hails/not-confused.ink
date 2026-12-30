# title: Not confused
# about: You look in the mirror and there is nobody there. She wants a street that has not been there since 1938.
# passengers: elsie
# to: earnshaw-street
# when: apr, night
# once: yes
# weight: 3

// Every cabbie knows the story about the passenger who is not there. Elsie is four foot nine.
// She was born in Arthur Street, St Giles, a few weeks before it became Earnshaw Street. They have put that down as a symptom.
// The new sign went up today, with small print: see leave-a-note. She does not know. Do not play her as wandering: she is cross.

VAR elsie_notes = false       // this ride only: we have heard whose folder it is

Elsie: Arthur Street, St Giles.
* [Look in the mirror.]
  ... 3
  Elsie: I'm four foot nine, dear. Sit up.
* Who said that?
  Elsie: Down here. I'm four foot nine, dear. Sit up.
* ...
  ... 2
  Elsie: I'm not a ghost, I'm four foot nine. Sit up.
- ... 10%
* Arthur Street's by the Monument.
  Elsie: That's another Arthur. He's nothing to do with us.
* There isn't one in St Giles.
  Elsie: Have you been talking to that doctor?
* ...
  Elsie: And don't you go and get somebody. They all go and get somebody.
- ... 30% 35
Elsie: They think I'm in the bath. I've left the taps on.
~ sound("somebody-turning-pages")
~ elsie_notes = true
... 3
Elsie: These are my notes. I've had them away. "Confused", look. He's put it twice.
... 52% 35
Elsie: He says, "Where were you born, Elsie?" So I told him.
Elsie: He's wrote it down as a symptom. #angry
... 74% 40
{ shuffle:
  - Elsie: He did look it up. His phone said, did he mean arthritis.
  - Elsie: Second floor back, over a man who mended trumpets. You didn't get a lie-in.
  - Elsie: Six of us in one room, and a lodger. The lodger had the bed.
}
-> kerb

=== kerb ===
... 2
Elsie: What's that sign say? I've not got my glasses.
* Earnshaw Street.
  Elsie: I know that bit. I was three weeks old, they come and changed it. What's under?
  * * It says "Formerly Arthur Street".
  * * ... #10s
      Elsie: Budge up. "Formerly." "Formerly Arthur Street."
  - -
* It says "Formerly Arthur Street".
  Elsie: Say it again?
  * * "Formerly Arthur Street."
  * * [Put your headlamps on it.]
  * * ...
  - -
* ... #10s
  Elsie: Earnshaw. That's them. There's a bit under. "Formerly Arthur Street."
- ... 5
Elsie: Well. I'm not mad.
... 4
* I'd better run you back.
  Elsie: You can wait. I've waited eighty-nine years.
* What was it like?
  Elsie: Horrible.
* ...
  Elsie: You can say sorry, if you like. No? No. Nor will he.
- ... 2
Elsie: Lend us your pen.
~ sound("pen-on-paper")
... 3
Elsie: There. "Not confused." He'd left a word out.
~ tip(2, "the lend of a pen")
-> END

=== on_hard_brake ===
Elsie: I've gone under the seat. Carry on. I'll come out when it's flat.
-> DONE

=== on_stuck ===
{ elsie_notes: Elsie: I got out of there quicker than this. In slippers. }
-> DONE

=== lull ===
{ elsie_notes:
  { once:
    - Elsie: "Small for her age", he's put. I'm eighty-nine. What am I supposed to be?
    - Elsie: They asked me to count backwards from a hundred. I said, why, what happens at nought?
    - Elsie: That bath'll be through to Children's by now.
  }
}
-> DONE
