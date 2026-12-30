# title: Black tie
# about: Hasan has won the highest honour in kebabs. He has had no dinner.
# passengers: hasan
# to: street
# from: hotel
# when: night, late
# keeps: hasan_lamb

VAR hasan_lamb = false     // true once the driver has met the lamb
VAR hasan_wedding = false  // from forty-minutes

Hasan: Gently, please. I am holding a lamb. The lamb is holding a knife.
* Which one of you's paying?
  Hasan: I am. He has no pockets.
* Is that a real knife?
  Hasan: It is not a real lamb.
* ...
  Hasan: Don't worry. The knife isn't for you.
- ... 3
Hasan: Kebab of the Year. Look how proud he is. Nobody has told him.
... 25%
Hasan: Four hundred kebab men in one ballroom. They gave us sea bass.
... 45%
Hasan: They wanted a speech. I looked at the faces. I said, "Who's next?"
* Not much of a speech.
  Hasan: They formed a queue.
* What did they say?
  Hasan: Large doner, mostly.
* ...
  Hasan: They queued. One man had his money out.
- ... 75%
Hasan: Twenty years, it's all I say to anybody. "Who's next? Salad? Chilli sauce?" #hold
-> kerb

=== kerb ===
Hasan: That's my shop. My brother's on tonight. I still haven't eaten.
* Salad? Chilli sauce?
  Hasan: ... 5 #shocked
  Hasan: What do people have?
  ~ tip(6, "asking what he wanted")
* Your brother'll do you one.
  Hasan: My brother does not have a lamb. #smug
  ... 3
  Hasan: I'll have chips.
* ...
  Hasan: I am going to go in and queue.
  ... 2
  Hasan: I hear it's very good.
- ~ hasan_lamb = true
-> END

=== on_hard_brake ===
Hasan: He's got me in the leg. It's only fair.
-> DONE

=== on_savoy ===
Hasan: Slower. You'll burn the outside.
-> DONE

=== lull ===
{ shuffle once:
  - Hasan: Every Saturday two hundred people tell me they love me. I believe them.
  - Hasan: Don't tell me. Chicken shish, extra chillies, in the cab, window down.
  - { hasan_wedding: Hasan: I've worn this suit twice. The other time, I was insulted. }
}
-> DONE

=== on_stuck ===
{ once:
  - Hasan: In my shop, if nothing goes round, it burns on one side.
  - Hasan: Look at him. He can stand like this all night. He is a professional.
}
-> DONE
