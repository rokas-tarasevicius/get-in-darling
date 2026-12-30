# title: Three seconds
# about: Celia marries people for the council. One of today's did not take.
# passengers: celia
# to: pub, hotel, restaurant
# when: weekend

VAR hush = true       // the drive keeps its mouth shut until she has told you what they said

Celia: That's the shortest wedding I've ever done.
* You a vicar?
  Celia: Registrar. It's a vicar with a printer.
* Short and sweet?
  Celia: Just the first one.
* ...
  Celia: There's confetti as far as Baker Street. None of it's theirs.
- ... 20% 20
Celia: There's a bit where I ask if anyone knows a reason why not.
Celia: Then I count to three. Eleven years. Nobody's ever said a word.
{ shuffle:
  - Celia: A toddler said "No" once. We established it was general.
  - Celia: An owl spoke up once. It was only there for the rings.
}
... 3 #hold
Celia: Today I'd got to two.
* What happened?
  Celia: Somebody had a reason.
* Somebody stood up?
  Celia: They were already standing.
* ...
  Celia: Yes. It went exactly that quiet.
- ... 2 #hold
Celia: They said, "Oh, love. Don't."
... 3 #hold
Celia: Everybody looked at me.
~ hush = false
... 76% 60
Celia: She was taller than him, see. He'd made her wear flats.
-> kerb

=== kerb ===                         // she is asking for real, so your silence is her three seconds
Celia: If any person here present knows who said it, speak now.
* It was you.
  Celia: Nobody said it at mine.
  ... 2
* Her mum?
  Celia: Her mum was filming. It was me.
* ...
  ~ tip(5, "holding your peace")
  Celia: One. Two. It was me. #whisper
- Celia: I said it in the voice. They thought it was the law.
... 3
Celia: That's her, in my heels. She wants me for the first dance.
~ leaves("a pair of white flats, worn once")
-> END

=== on_hard_brake ===
{ not hush: Celia: Well. That's an impediment. }
-> DONE

=== on_stuck ===
{ once:
  - Celia: People do freeze. You give them a nod, and they generally carry on.
  - Celia: Take a breath. Repeat after me. "First gear."
}
-> DONE
