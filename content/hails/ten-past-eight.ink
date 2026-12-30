# title: Ten past eight
# about: Every night Maureen has supper with a man who has just been murdered. Tonight they might get as far as pudding.
# passengers: jean
# cast: Maureen = jean
# to: restaurant
# when: late
# weight: 2
# keeps: maureen_crumble

VAR maureen_crumble = false      // true once she has been to meet him after the show
VAR feet = false              // this ride only: she told you which part of the poster he is
VAR asked = false             // this ride only: you asked who did it, so the receipt tells you

Maureen: I'm having supper with a dead man.
* I'm sorry.
  Maureen: Don't be. It's regular work.
* Anyone I know?
  ~ feet = true
  Maureen: You'll have seen the poster. He's the feet.
* ...
  Maureen: That's how my mother took it.
- ... 3
Maureen: He's stabbed at ten past eight. I'm box office, done by quarter past.
... 25%
Maureen: So we have a bite, and he runs back for his bow.
* What, covered in blood?
  Maureen: It's only a dressing gown. It's more the knife.
* Who did it?
  ~ asked = true
  Maureen: I'm not telling a cabbie. You shout it at people who don't tip.
* ...
  Maureen: People do look. It's the knife.
- -> the_knife

=== the_knife ===
Maureen: It takes twenty minutes to put in, that knife. So it stays in.
{ shuffle:
  - Maureen: A waiter hung a coat on it once.
  - Maureen: People ring for an ambulance. We know the crew by name.
}
... 65%
Maureen: He sits right forward. I've never known if that's me or the knife.
... 1 #hold
Maureen: Then yesterday he says, "Meet me after. We could have pudding."
* After what?
  Maureen: After he gets up.
* Sounds like a date.
  Maureen: It's a crumble. I looked at the menu.
* ...
  Maureen: I've only ever known him dead. #whisper
- -> kerb

=== kerb ===
{
- feet:
  Maureen: That's him. I'd know those feet anywhere.
- raining():
  Maureen: That's him. He's stood out in the rain.
- else:
  Maureen: That's him, under the light.
}
... 3
Maureen: Oh. #shocked
... 2
~ maureen_crumble = true
Maureen: He's taken the knife out. #happy #whisper
{ asked:
  ~ tip(5, "not shouting that it was the doctor")
}
~ leaves("a very long striped scarf, taken off at the last second")
-> END

=== on_hard_brake ===
{ the_knife: Maureen: He goes down just like that. He gets a round for it. }
-> DONE

=== on_stuck ===
{ the_knife:
  { once:
    - Maureen: I'll have ordered his soup. He can't lean over it, with the knife.
    - Maureen: I've never minded waiting for him. He always gets up.
  }
- else:
  { once:
    - Maureen: He's very good at this. He can lie still for fifty minutes.
    - Maureen: Don't you rush. He's never been late for anything. He dies on the dot.
  }
}
-> DONE
