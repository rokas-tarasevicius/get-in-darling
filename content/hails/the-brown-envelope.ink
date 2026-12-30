# title: The brown envelope
# about: Harley Street, there and back. She does not say a word on the way there.
# passengers: harley-woman
# cast: Woman = harley-woman
# from: marylebone-high-street, moxon-street, devonshire-street
# to: baker-street
# when: jan, mar, jul, nov, day
# once: yes
# minutes: 4

// You never find out which it was, and neither does whoever records it. Every line on the way back has to be true both ways.
// She gets in at one end of Marylebone and out at the other, by way of Harley Street.

VAR meter_stopped = false      // this ride only: you turned it off while she was inside

~ sound("an-appointment-card-through-the-hatch")
~ reroute("harley-street")
* Harley Street. Right you are.
  Woman: ... 3
* Shall I put that envelope in the front?
  ~ sound("a-big-envelope-being-held-tighter")
  ... 3
* ...
  ... 2
- ... 25% 40
* Been a funny old week for weather.
  Woman: ... 4
* [Turn the radio off.]
  ~ sound("radio-clicking-off")
  ... 3
* ...
  ~ sound("a-thumbnail-going-along-the-flap-of-an-envelope")
  ... 3
- ... 65% 60
* It's never as bad as you think.
  Woman: ... 6
* Nearly there, love.
  ~ sound("a-big-envelope-being-turned-face-down")
  ... 3
* ...
  ... 3
- ... at harley-street 400
{ not stopped():               // seven minutes of traffic for four hundred metres: she gets out wherever you are
  ... pull over 25
}
Woman: Would you wait?
~ gets_out("harley-woman")
~ sound("cab-door-shuts")
... 5
* [Turn the meter off.]
  ~ meter_stopped = true
  ~ sound("meter-clicking-off")
* [Leave it running.]
* ...
- ... 8
~ sound("a-small-gold-clock-doing-the-quarter")
... 8
~ gets_in("harley-woman")
~ sound("cab-door-shuts")
... 4
-> tiles

=== tiles ===
Woman: Kitchen tiles.
... 1
Woman: Everyone says you'll get sick of a green. I don't see how you'd get sick of a green.
* What sort of green?
  Woman: Like a pond. My sister said that as if it was a bad thing.
* You all right, love?
  Woman: My sister's got beige.
* ...
  Woman: My sister's got beige. She's got it all the way up.
- ... 3
Woman: He said six weeks.
... 3 #hold
Woman: For the tiles.
... 72% 45
Woman: He said, "Have you got somebody with you?"
... 2 #hold
Woman: Well, it's a big decision, a splashback.
-> kerb

=== kerb ===
{ meter_stopped:
  Woman: You've turned that off. You mustn't do that, you'll never get a kitchen.
  ~ tip(8, "the waiting")
- else:
  ~ tip(4, "waiting")
}
* You've not got your envelope.
  Woman: No.
* Everything all right in there?
  Woman: He'd got a very nice floor.
* ...
  ... 2
- ... 2
Woman: Have you seen what they want for a piece of haddock?
... 3
Woman: I'm getting two.
... 3 #hold
Woman: My sister can have the small one.
-> END

=== on_hard_brake ===
{ tiles: Woman: I'd want them stuck on better than that. }
-> DONE

=== lull ===
{ tiles:
  { once:
    - Woman: He says you can leave it. People do. They get used to it. #hold
      ... 2
      Woman: The lino.
    - Woman: And grout. You go in about one thing, and then it's grout.
  }
}
-> DONE

=== on_stuck ===
{ tiles:
  { once:
    - Woman: You're all right. It's nice just to be sat.
  }
- else:
  { once:
    - ~ sound("a-thumbnail-going-along-the-flap-of-an-envelope")
  }
}
-> DONE
