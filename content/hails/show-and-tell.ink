# title: Show and tell
# about: Miles is giving the careers talk at his daughter's school. He agreed to it when he had one.
# passengers: miles
# to: street
# when: day

VAR miles_long_way = false      // from the-long-way: you took him the long way, on a card that was not his any more

Miles: I'm on after a fire engine.
... 2
Miles: Careers day, at my daughter's school. I said yes when I had one.
* { miles_long_way } Still got that card?
  Miles: I posted it back. With receipts.
* What was it?
  { shuffle:
    - Miles: Expenses. A man claimed a taxi from Bank to Monument. That's one station.
    - Miles: Expenses. A man claimed for the Woolwich Ferry. It's free.
  }
* What happened?
  Miles: They let me go. I hadn't asked.
* ...
  Miles: That's roughly what I've prepared.
- Miles: She doesn't know. She thinks I work in the shed now.
... 45%
Miles: They only ever ask one thing, apparently. "Have you got a hat?"
* Have you?
  Miles: I had a lanyard. #sad
* Just tell them the truth.
  Miles: They're five. It's got a man called Keith in it, carrying my plant.
* ...
  Miles: I'll say it blew off.
- -> kerb

=== kerb ===
Miles: That's her, at the gate. She's waving at the cab.
... 2
Miles: Oh. She thinks it's mine. #shocked
* It is, till the bell goes.
  Miles: That's extremely— Thank you. #cry
  ~ tip(5, "the loan of a taxi")
* [Give it a toot.]
  ~ sound("cab-horn")
  ... 1
  Miles: She's told the lollipop lady. #cry
* ...
  Miles: Could we not correct her? Just for now.
- Miles: They're all coming over. They've left the fire engine. So has the fireman. #shocked
~ sound("thirty-small-children-running")
... 2
Miles: Quick. Have you got a hat? #whisper
~ leaves("one index card that says Good morning")
-> END

=== on_hard_brake ===
Miles: My notes! It's all right. There's only the one.
-> DONE

=== on_savoy ===
Miles: Could you do that outside the school?
-> DONE

=== on_stuck ===
Miles: They'll be letting them do the siren by now. #sad
-> DONE

=== lull ===
Miles: Strictly speaking, I was in charge of sandwiches.
-> DONE
