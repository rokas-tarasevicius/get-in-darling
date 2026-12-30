# title: The long way
# about: Miles would like the slowest, worst, most expensive route you know. It is not his money.
# passengers: miles
# to: station
# when: day
# keeps: miles_long_way

VAR miles_long_way = false      // you took him the long way, on a card that was not his any more

// He is the one who stops the cards. Nobody may guess it from him before the last line.
// The worse you drive, the happier he is.

Miles: The station, please. Badly, if you can.
* Badly how?
  Miles: Slowly and expensively. Over a bridge, if it isn't on the way.
* You'll miss your train.
  Miles: There's another one. There always was, apparently.
* ...
  Miles: Oh, good. A slow start. #happy
- Miles: I had a meeting this morning. It turned out to be about me.
... 2
Miles: They took my pass and my chair. Nobody mentioned the company card. #whisper
... 40%
Miles: Section nine. Under two miles you walk, unless there's blood.
* They'll stop that card, you know.
  Miles: You'd think so, wouldn't you?
* What did you do there?
  Miles: Nothing anybody ever thanked me for.
* ...
  Miles: Bugger section nine. Sorry. #happy #clean Blow section nine. Sorry.
- -> kerb

=== kerb ===
~ miles_long_way = true
{ late():
  Miles: That was a dreadful route. Thank you. #happy
  ~ tip(12, "a really dreadful route")
- else:
  Miles: Well. I'm sure you did your worst.
  ~ tip(4, "you did your worst")
}
~ sound("beep")
... 2
Miles: "Approved." What a lovely word.
* Receipt?
  Miles: I shouldn't think anybody's checking.
* Same again tomorrow?
  Miles: I was rather thinking Inverness. #happy
* ...
  Miles: You're wondering how long I've got.
- Miles: There's only one man who can stop a card.
... 2
Miles: They sacked him this morning. #happy
-> END

=== on_stuck ===
Miles: Oh, well done. We're stuck. #happy
-> DONE

=== on_savoy ===
Miles: That was entirely unnecessary. Again, please. #happy
-> DONE

=== lull ===
{ shuffle once:
  - Miles: There's a toll gate in Dulwich. I've only ever seen the receipts.
  - Miles: Is the window extra? I'll have the window.
}
-> DONE

=== gives_up ===
Miles: I've no idea where we are. This'll do beautifully. #happy
-> DONE
