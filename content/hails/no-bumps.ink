# title: No bumps
# about: Gareth is keeping something warm. He would like you to hurry, and he would like you not to ask.
# passengers: gareth
# to: wimpole-street
# when: mar, day
# once: yes
# goal: smooth 0.7 No bumps
# goal: arrive-by 15 While it is still warm
# keeps: gareth_marbles

// Nobody ever says what it is. He is explaining a hazard to a class. In December, in anything-under-eight, it has a hat on.

VAR gareth_marbles = false     // true once he has told you it is one in five, and what Year Nine said

Gareth: Wimpole Street. Fast as you like. But no bumps.
* What've you got in there, an egg?
  Gareth: In a way.
* Have you hurt your arm?
  Gareth: No. It's just the warmest place I've got.
* ...
  Gareth: Thank you. The whole train asked about the arm.
- Gareth: It's got to stay at thirty-seven degrees. It's good for an hour.
... 25% 25
{ shuffle:
  - Gareth: A lady gave me her seat on the train. She was about eight months gone.
  - Gareth: School think I'm at the dentist. It's my ninth filling since September.
}
... 58% 50
-> the_head

=== the_head ===
Gareth: Oh, no. That's my headteacher. In the Fiat. #scared
... 1
Gareth: She's waving.
* Wave back, then.
  Gareth: It's that arm.
* Shall I lose her?
  Gareth: No bumps!
* ...
  Gareth: I'll nod. People nod.
- ... 4
Gareth: I've overdone it. I think I'm taking the ski trip.
-> kerb

=== kerb ===
{ smooth():
  ~ tip(6, "a steady thirty-seven degrees")
  Gareth: That's the calmest they've ever been.
- else:
  ~ tip(2, "getting them there, dizzy")
  Gareth: Well. They'll be dizzy.
}
Gareth: You're the first person I've told.
* You haven't told me anything.
  Gareth: No. Good.
* Told me what?
  Gareth: Exactly.
* ...
  Gareth: You've taken it very well.
- ... 2
Gareth: It's one in five, every go. I set it for Year Nine. I said it was marbles.
... 2
~ gareth_marbles = true
Gareth: A girl at the front put her hand up. "Is this about you, sir?"
-> END

=== on_bump ===
Gareth: They went up. I felt them go up. #scared
-> DONE

=== on_hard_brake ===
Gareth: Fast is fine! It's the stopping! #shocked
-> DONE

=== lull ===
Gareth: I practised with an egg. It was fine. My wife wouldn't eat it.
-> DONE

=== on_stuck ===
{ once:
  - Gareth: Nobody breathe out. We're losing heat. #whisper
  - Gareth: This is lovely. This is no bumps at all. It's only that there's a clock on it. #scared
}
-> DONE
