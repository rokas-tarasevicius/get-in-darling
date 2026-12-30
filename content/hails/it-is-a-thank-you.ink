# title: It is a thank-you
# about: Arne grew the tree in Trafalgar Square. He has come to say goodbye, and he has read what people wrote.
# passengers: arne
# from: station
# to: trafalgar-square
# when: dec
# once: yes
# weight: 3

// Grave, exact, hurt. The clearings between his sentences are where the forest is. He reads the insults like scripture.
// The tree has come from Norway every Christmas since 1947, for the war. By the end he has learnt how we say it.
// He does not explain the last line. The receipt does.

VAR insults = false         // this ride only: he has started reading them out

Arne: They wrote that she looks like a toilet brush.
* Who does?
  Arne: The tree, in Trafalgar Square. I grew her.
* The tree? She does, a bit.
  Arne: I grew her.
* ...
  Arne: The Christmas tree. I grew her. You also think it. I can hear it.
- ... 1
Arne: Every year Norway sends you one. It is a thank-you, for the war.
... 25% 25
~ insults = true
{ shuffle:
  - Arne: Here is another. "Has it been ill." There is no question mark.
  - Arne: Here is another. "My nan's got a better one, and she's dead." Then a small yellow face, crying.
  - Arne: Here is another. "Did it come by post."
}
* It's affection.
  Arne: Four hundred people have pressed the heart. This is a heart?
* It's how we say it's lovely.
  Arne: How do you say it's a toilet brush?
* ...
  Arne: You're laughing. I can see your neck.
- ... 48% 35
Arne: In Norway, when we feel affection, we say nothing, for twenty years.
* And then what?
  Arne: Then we build them a shed.
* My dad was like that.
  Arne: Which part of Norway?
* ...
  Arne: Yes. Like that. How long have you felt this?
- ... 70% 40
Arne: She is eighty. I have known her all my life. I cut her myself. It took four minutes.
... 3 #hold
Arne: And a man in Hemel Hempstead has written "lol". #spoken And a man in Hemel Hempstead has written L, O, L.
-> kerb

=== kerb ===
Arne: There she is.
... 4 #hold
Arne: Next week they make her into a flower bed.
... 2
* Go on. Tell her.
  Arne: In your way? #scared
* I'll put my window down.
  Arne: She is in public. #scared
* ...
  Arne: I will do it like you do it.
- ~ sound("a-cab-window-going-down")
... 3 #hold
Arne: You look like a toilet brush! #shout #cry
... 3
~ tip(6, "it is a thank-you")
Arne: And your taxi, driver, smells of a dead animal. #happy
-> END

=== on_hard_brake ===
Arne: Trees do not do this.
-> DONE

=== on_stuck ===
Arne: Two people, standing still, saying nothing. It is like home.
-> DONE

=== lull ===
{ insults:
  { once:
    - Arne: One man writes, "Norway, blink twice if you need help." I blinked. I was alone in a kitchen.
    - Arne: I have brought her a cone. I don't know why. She has cones.
  }
}
-> DONE
