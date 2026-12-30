# title: Come to bed
# about: An old boy pays Mags to be nagged. She is learning it off a list, and there is one she cannot do.
# passengers: mags
# to: baker-street
# when: may, night
# once: yes

// Two voices: the one for work, and the one you get. In quotation marks it is always the work one, until number twenty.
// She does not know she has got it right the first time. Nobody tells her. The teeth are not on the list.

VAR roy_handle = false     // from the-wrong-case: her handcuffs went off with your grab handle on them
VAR mags_doves = false     // from the-wrong-case-night: you have had her in before, with the doves

Mags: "Coat. COAT. And have you rung your sister?" #angry
* I haven't got a sister.
  Mags: Not you. It's off a list.
* Sorry.
  Mags: That's lovely. But it's not for you. It's a list.
* ...
  Mags: "And don't you go quiet on me." ...That's on here and all.
- Mags: I've an old boy pays me two hundred a fortnight to say what his wife used to say.
... 20% 20
{ shuffle:
  - Mags: Number six. "You're not going out in that." He's not going out. He puts the jumper on special.
  - Mags: Number nine's just "Feet." He puts them on the table when he hears the lift.
}
... 45% 35
* What else have you got?
  Mags: "You've left that immersion on." I went and looked. He'd left it on for me.
* Doesn't he mind?
  Mags: "Have you had your tablet?" He'd had it. He'd put another one out, so I could ask.
* ...
  Mags: I keep my coat on for it. He says hers never came off either.
- ... 72% 40
Mags: I've made bankers cry. I can do all of these but the last.
-> kerb

=== kerb ===
Mags: That's his light, up the top.
* What's the last one?
  Mags: Number twenty. It's only short.
* Try it on me.
  Mags: You couldn't afford it.
* ...
  Mags: Eyes front, then.
- ... 4
Mags: "Come to bed, you silly man." #hold
... 4 #hold
Mags: Sounds like a parking fine. I've got to give it some.
... 1
Mags: "COME TO BED, YOU SILLY MAN!" #shout
~ sound("footsteps-stopping-dead-on-the-pavement")
... 2
Mags: Not you! #shout
~ sound("footsteps-hurrying-off")
... 4
Mags: His light's gone off.
... 3
~ tip(5, "you had done your teeth")
~ leaves("a list, numbered one to twenty")
Mags: Have you done your teeth? #shout
-> END

=== on_hard_brake ===
Mags: What have I told you about that?
-> DONE

=== on_speeding ===
Mags: If I tell you off for that, I'll have to invoice.
-> DONE

=== lull ===
{ once:
  - { roy_handle: Mags: You're a grab handle short. I've got one at home. It came back on my handcuffs. }
  - { mags_doves: Mags: The doves went home. The judge still asks after them. }
  - Mags: I did him one for nothing at Christmas. "You shouldn't have." He says she always meant it.
}
-> DONE

=== on_stuck ===
{ once:
  - Mags: "Are we going, or are we just looking at it?" ...That's number fourteen.
  - Mags: He'll be stood at that window. He likes me to be late. She was.
}
-> DONE
