# title: All present
# about: Class Two's stick insects are going home for the summer, and the heat has got into all of them except Kevin.
# passengers: alice
# to: station, street
# when: day, heat
# weight: 2

VAR alice_daniel = false    // from careful-with-scissors: true once Daniel has had his go

Alice: Windows shut, please. There are thirteen of us.
* It's boiling in here.
  Alice: I couldn't do the Central line. They'd have hatched.
* I can only see one.
  Alice: That's Big Stick. That's Other Big Stick. That's Susan.
* ...
  Alice: Good listening. Thank you.
- ... 2
Alice: They're Class Two's stick insects. I have them for the summer.
... 20%
~ sound("a-great-many-tiny-feet-on-glass")
... 2
{ shuffle:
  - Alice: Walking feet, Susan. All six.
  - Alice: Susan, get down off Mrs Okafor. They named her after the head.
}
... 2
Alice: It's the heat. Look how nicely Kevin's sitting.
* Is he all right?
  Alice: He's four. They only live a year. I put it down to privet.
* What does he do?
  Alice: He listens. The children tell him things.
* ...
  ~ tip(3, "sitting nicely")
  Alice: You'd like Kevin.
-
{ alice_daniel:
  ... 12
  Alice: Daniel did a lovely job. No scar at all. It took nine hours.
}
... 72%
Alice: Driver? How do you tell a stick insect from a stick?
* One of them moves.
  Alice: Yes. That's what I thought.
* Give him a poke.
  Alice: We don't poke. I've poked him.
* ...
  Alice: No. It's not in the leaflet, either.
- -> kerb

=== kerb ===                // they will have guessed the twig. So had Class Two
Alice: Kevin's a twig. #shocked
... 2
Alice: How am I going to tell the children? #sad
* Did nobody notice?
  Alice: There's a rota to feed him.
* I'm sorry for your loss.
  Alice: He's got his own coat peg.
* ...
  Alice: He was Star of the Week. For sitting nicely.
- ... 2
Alice: They've left rules for next year's class. "One. Susan is not a pencil."
... 2
Alice: "Two. Kevin is a twig. Do not tell Miss."
~ leaves("a twig. Give it a minute")
-> END

=== on_hard_brake ===
Alice: Driver, there's one on your collar. Keep lovely and still.
-> DONE

=== on_stuck ===
{ once:
  - Alice: Nobody's moving. That's lovely, everybody.
  - Alice: Look at Kevin. He could do this all day.
}
-> DONE
