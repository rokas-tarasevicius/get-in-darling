# title: Asking nicely
# about: Celia is a very patient woman, and she has brought a hammer.
# passengers: celia
# to: street
# when: night

// Until the kerb every line has to sound like a murder. After it, every line was about a landlord.

Celia: You'll have noticed the hammer.
* What hammer?
  ~ tip(4, "what hammer?")
  Celia: That's very kind of you.
* What's it for?
  Celia: I'd rather not say. You'd be a witness.
* ...
  Celia: You have. That's all right.
- -> twelve_years

=== twelve_years ===
... 20% 20
Celia: I've asked nicely for twelve years.
{ shuffle:
  - Celia: Nine gentlemen, and a company in Guernsey. They all said no, in writing.
  - Celia: The last one came round every three months, to check I hadn't.
  - Celia: I did it once, in Leyton. It cost me four hundred pounds.
}
* What did they do to you?
  Celia: Magnolia.
* You don't want to do this, love.
  Celia: I do, though. I've measured.
* ...
  Celia: I know exactly where it's going in.
- ... 45% 45
Celia: The shop asked how often I'd be using it. I said, "Once."
... 76% 50
{ shuffle:
  - Celia: I did three weddings today. I thought about it all through the vows.
  - Celia: I've written to the neighbours. "There will be one bang."
}
-> kerb

=== kerb ===
Celia: Third floor. I got the keys this morning.
... 2
Celia: I'm going to put a nail in my own fucking wall. #clean I'm going to put a nail in my very own wall.
* What are you hanging up?
  Celia: Nothing. I just want the nail.
* Mind the pipes, love.
  Celia: They're my pipes. #happy
* ...
  Celia: You may now breathe out.
- ... 2
Celia: It's shared ownership. I own a quarter. I've picked the wall.
~ leaves("ninety-nine nails")
-> END

=== on_hard_brake ===
{ twelve_years: Celia: Careful, now. It isn't for you. }
-> DONE

=== on_speeding ===
{ twelve_years: Celia: Was that a camera? Did it get the hammer? }
-> DONE

=== on_stuck ===
{ once:
  - Celia: Don't hurry on my account. Nobody's expecting me.
  - Celia: I've had it under the pillow since Tuesday. It'll keep.
}
-> DONE
