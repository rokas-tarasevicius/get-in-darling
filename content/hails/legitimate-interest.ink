# title: Legitimate interest
# about: Hugo sells drugs, and has had to send two hundred people a privacy notice.
# passengers: dealer
# cast: Hugo = dealer
# to: street, club, pub
# when: night
# keeps: hugo_dan

// He is never funny on purpose. It is all true, it is all best practice, and he has read the book.
// Dan is dead. Nobody says the word. Hugo asks the last question the way the form has it, and then he hears it.

VAR hugo_dan = false         // he has told you about Dan's mum. He is in candles after that

{ hugo_dan:
  -> candles
- else:
  -> the_list
}

=== the_list ===
Hugo: I've had to send everyone a privacy notice. Two hundred of them clicked unsubscribe. #sad
* What is it you do?
  Hugo: Retail. Nights, mainly. Some festivals.
* You're a drug dealer.
  Hugo: I'm a data controller. It's a much bigger fine.
* ...
  Hugo: It's drugs. You have to be lawful, fair and transparent. I'm two of those.
- ... 20% 20
Hugo: You have to ask them why they're leaving. There's a drop-down.
{ shuffle:
  - Hugo: Thirty put "new job". Four put "new nose".
  - Hugo: One put "quality". I'm incredibly open about the quality.
  - Hugo: A judge put "price". A vicar put "January".
}
Hugo: Mummy put "other". #sad
* Why not get the bus?
  Hugo: It's got twelve cameras on it. I'd never work again.
* Why've you still got their numbers?
  Hugo: It's called legitimate interest. I've had advice.
* ...
  Hugo: I'll put you down as "engaged".
- ... 68% 60
-> dans_mum

=== dans_mum ===
Hugo: One of them wrote back. "This is Dan's mum. Could you take him off, please."
... 3 #hold
* What happened to Dan?
  Hugo: I don't hold that data.
* And did you?
  Hugo: Same day. You're allowed thirty.
* ...
  Hugo: I've done it. It asks you if you're sure.
- -> kerb

=== candles ===
Hugo: I've pivoted. It's candles now.
* What's in them?
  Hugo: Wax. Everyone asks. They're always so disappointed.
* Same rucksack?
  Hugo: Same rucksack. Same list. It smells of fig.
* ...
  Hugo: Have a sniff. Not like that. Everyone does it like that.
- ... 34% 30
{ shuffle:
  - Hugo: A chap rang at four in the morning to say nothing was happening.
  - Hugo: A barrister sent his back. He'd grated it.
}
... 72% 60
-> dans_candle

=== dans_candle ===
Hugo: Dan's mum bought one.
... 2
* Does she know who you are?
  Hugo: It's got my name on the bottom. I put my name on them now.
* What did you say to her?
  Hugo: "Thank you for your order."
* ...
  Hugo: She paid full price. I did try.
- -> kerb

=== kerb ===
{ candles:
  -> the_review
- else:
  -> the_survey
}

=== the_survey ===
Hugo: Quick survey, while I find my wallet. Would you recommend me to a friend? Nought to ten.
* Nought.
  Hugo: Nought. That's really helpful. Thank you.
* What's a ten?
  Hugo: Ten's "extremely likely". I've had one, from Pentonville.
* ...
  Hugo: I'll put "left blank".
- ... 2
Hugo: And is there anything I could have done differently?
... 5 #hold
~ hugo_dan = true
~ tip(5, "taking part")
~ leaves("a privacy notice, eleven pages, stapled")
-> END

=== the_review ===
Hugo: She's left a review.
* Go on.
  ... 2
* What's it say?
  ... 2
* ...
- Hugo: "Not very strong."
... 3
Hugo: Three stars. #happy
~ leaves("a candle, fig, with one corner grated")
-> END

// Nothing butts in with a joke once he has told you about Dan.

=== on_hard_brake ===
{ not dans_mum and not dans_candle: Hugo: Is there somewhere I can log that? }
-> DONE

=== lull ===
{
- dans_mum or dans_candle:
  -> DONE
- the_list:
  { once:
    - Hugo: I do a loyalty card. Nobody's ever managed to hang on to one.
  }
- else:
  { once:
    - Hugo: I did think about soap. Mummy said, walk before you run.
  }
}
-> DONE

=== on_stuck ===
{ not dans_mum and not dans_candle:
  { once:
    - Hugo: It's fine. You've got seventy-two hours to tell me what went wrong.
    - Hugo: I always say twenty minutes. Nobody believes me, either.
  }
}
-> DONE
