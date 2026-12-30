# title: Is this your card?
# about: He has failed the Magic Circle's exam again. The magic is terrible. The hands are not.
# passengers: card-man
# cast: Man = card-man
# from: theatre, euston
# to: street
# when: night
# keeps: card_man_met

// Everything is a thrilling half-whisper with room left after it for a gasp. The request for a receipt is his own voice.
// He is a dreadful magician and the best pickpocket in London, and he thinks nothing of the second one. Do not wink.
// The second time, he has a job. If you tell him it is your card, it does not matter whether it was.

VAR card_man_met = false     // he has paid you with your own card. The next time, he does the coats at the Magic Circle
VAR told_you = false         // this ride only: he has told you what they said at the exam, so you know about his hands

{ card_man_met: -> the_coats | -> the_exam }

=== the_exam ===
Man: Think of a card. Don't tell me what it is. #whisper
... 3 #hold
{ shuffle:
  - Man: Four of clubs. #whisper
  - Man: Nine of diamonds. #whisper
  - Man: Queen of spades. #whisper
}
* No.
  Man: No. It never is. #whisper
* Yes! How did you do that?
  Man: Is it? #shocked
  Man: No, think again. It's never been the card. #scared
* ...
  Man: I get a lot of that. #whisper
- ... 34% 40
Man: I had my exam for the Magic Circle this week. Sixth go. #whisper
* How did it go?
  Man: "The magic is very poor." They sent it in a nice envelope. #whisper
* What do they ask you?
  Man: "Is that it?" Mainly. #whisper
* ...
  Man: That's what they did. All three of them. Just like that. #whisper
- ... 2
Man: Then they asked for their watches back. #whisper
~ told_you = true
... 2
Man: You don't get any marks for that. #tired
... 76% 55
Man: My nan used to gasp. Every Sunday, every trick I did. #happy
... 3 #hold
Man: It was emphysema.
... 2
Man: I still count it.
-> kerb

=== the_coats ===
Man: Did you get your watch back? #whisper
* I've got it on.
  Man: Have you? #whisper
* You're the magician.
  Man: Nobody's ever said that. #shocked
* ...
  Man: Other wrist. #whisper
- ~ told_you = true
... 32% 40
Man: The Magic Circle's let me in. #happy #whisper
* You passed?
  Man: Not that way in. The side. I do the coats.
* What did you show them?
  Man: Same as last time. They said, "Do you like coats?"
* ...
  Man: They said, "Do you like coats?"
- ... 2
Man: They just hand them to me. Where's the skill in that? #sad
... 74% 55
Man: An old boy did me a trick with three hangers. And I gasped. It just came out.
... 2
Man: I sounded exactly like my nan.
... 3 #hold
Man: I'm having my chest looked at.
-> kerb

=== kerb ===
{ card_man_met: -> the_right_card | -> your_jacket }

=== your_jacket ===
~ card_man_met = true
Man: Is this your card? #whisper
* It's your card. You just tap it.
  Man: No. Look at it. Look at the name. #whisper
* Is this another trick?
  Man: Look at the name on it. #whisper
* ...
  Man: Take your time. Look at the name. #whisper
- ... 2 #hold
Man: It was in your jacket. #whisper
* [Gasp.]
  ~ tip(5, "one gasp")
  Man: Is that for me? Or is that your chest? #whisper
* Give me that!
  Man: Everybody says that. Nobody ever says, "How?" #sad
* ...
  Man: Nan would've been on the floor. #whisper
- ~ sound("beep")
... 3
Man: Could I get a receipt?
~ no_charge("you paid. It was your card")
~ leaves("your watch")
-> END

=== the_right_card ===
Man: Think of a card. Quick. #whisper
... 3 #hold
~ sound("one-playing-card-being-turned-over")
... 1
Man: Is this your card? #whisper
* Yes.
  ~ tip(5, "it was your card")
  Man: Is it? #shocked
  ... 3 #hold
  Man: How did I do that? #cry
* No.
  Man: No. What about this one? It's for a library. #whisper
  ~ leaves("your library card")
* ...
  Man: Don't say. Let me have till Friday. #whisper
- -> END

=== on_bump ===
{ once:
  - ~ sound("fifty-two-cards-going-everywhere")
    ... 2
    Man: Was it any of those? #whisper
}
-> DONE

=== on_hard_brake ===
{ told_you:
  { once:
    - Man: Is this your phone? #whisper
  }
}
-> DONE

=== on_stuck ===
{ once:
  - Man: I can make all this traffic disappear. #whisper
    ... 4
    Man: Give it a minute. #whisper
}
-> DONE

=== lull ===
{ told_you:
  { once:
    - Man: Is this your badge? #whisper
      ... 2
      Man: You look worried in the photo.
    - Man: There's one at the Magic Circle saws his wife in half on Thursdays. She takes a book.
    - { card_man_met: Man: You put your hand in a sleeve, and there's always a rabbit. #tired }
  }
}
-> DONE
