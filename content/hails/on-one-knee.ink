# title: On one knee
# about: Neil has a ring, a speech, and nobody to practise on but you. Across the road, somebody else has had the same evening.
# passengers: neil
# to: restaurant, hotel, bridge, park
# weight: 1

// She has had the same idea, the same cards, and a cab of her own. Her driver has just had your evening.
// Everybody has to hear about the cards on the way, or hers mean nothing. That is what "the first card" is for.

Neil: Can I try something on you? You just have to say what comes to mind. #scared
* Go on, then.
  Neil: Will you marry me?
* Is it a joke? I like a joke.
  Neil: Will you marry me?
* ...
  Neil: Right. Will you marry me?
- ... 3
* That's sudden.
  Neil: I've got a bit before that. There's cards.
* What's the ring like?
  Neil: It's in a sock. I didn't trust the box.
* ...
  Neil: That's what I'm afraid of. That exact face.
- ... 8
Neil: This is the first card.
{ shuffle:
  - Neil: "Eleven years ago I spilled a drink on you." Too negative?
  - Neil: "You're my best friend, and also a very organised person." No?
  - Neil: "I'm not good at speeches." Then there's four pages.
}
* Lose the cards. Just ask.
  Neil: Just ask. Just ask. Oh God. #scared
  ~ tip(3, "told him to lose the cards")
* Keep that bit in.
  Neil: It's the only true bit.
* ...
  Neil: I'll skip to the end.
- ... 10
-> kerb

=== kerb ===
Neil: That's her. She's getting out of a cab.
... 2
Neil: What's she dropped?
... 2
Neil: It's a card. She's got cards. #shocked
... 2
Neil: Why's her driver crying?
* Go and say yes, you lemon.
  Neil: Yes. Yes! Do I still get to do the cards? #cry
* [Blow your nose.]
  ~ sound("you-blowing-your-nose")
  ... 1
  Neil: Not you as well! #laugh
* ...
  Neil: That's my idea! #laugh
- -> END

=== on_hard_brake ===
Neil: The sock! Where's the sock? #scared
-> DONE

=== on_bump ===
Neil: "In sickness and in health." I could put that in.
-> DONE

=== on_stuck ===
{ once:
  - Neil: Why've we stopped? Is it a sign? What does the sign say? #scared
  - Neil: We don't have to go. People don't have to get married. My uncle didn't. #scared
}
-> DONE
