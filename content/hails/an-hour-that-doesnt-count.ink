# title: An hour that doesn't count
# about: Sister Imelda has been in a nightclub. It is Halloween and nobody noticed, and the clocks go back.
# passengers: imelda
# from: club, pub
# to: street
# when: oct, night
# once: yes

// She is a real nun. She is never the joke for it: she is the best drummer in the building.

Imelda: Two vampires bought me a drink, and a zombie says I was slaying. #happy
* Nice habit.
  Imelda: Isn't it? Thirty-six years I've had it on.
* What have you come as?
  Imelda: The same as last year.
* ...
  Imelda: You're looking at the shoes. It's always the shoes give us away.
- Imelda: I'm the only one in there hasn't to take it back on Monday.
... 18% 18
~ sound("drumsticks-coming-out-of-a-sleeve")
Imelda: Would you ever put your indicator on?
* [Put it on.]
  Imelda: Oh, that's a lovely tempo.
* We're going straight on.
  Imelda: I've gone straight on since I was thirty. Put it on.
* ...
  Imelda: You've a face like Mother Assumpta. Put it on.
- ~ sound_on("indicator-ticking")
... 2 #hold
~ sound("a-nun-drumming-on-the-back-of-your-seat")
... 7 #hold
~ sound_off("indicator-ticking")
Imelda: I'd a band in Limerick. Our record came out on the Friday. I went in on the Thursday.
* Do you miss it?
  Imelda: They let me have a tambourine. It's like being shown a photo of a dinner.
* What did the band say?
  Imelda: They got a machine. I pray for it.
* ...
  Imelda: It got to number nine. Sister Bernard told me, through a door. #sad
- ... 70% 60
Imelda: The clocks go back tonight, so there's an hour that doesn't count.
Imelda: I only borrow the sixty minutes. And look, He puts it back. #laugh
-> kerb

=== kerb ===
Imelda: Mother Assumpta's light is on. Jesus, Mary and Joseph. That was a prayer. #whisper
... 2
Imelda: If she comes out to you, I was with the sick.
* And were you?
  Imelda: I was, of course.
* I'm not lying for a nun.
  Imelda: You won't have to.
* ...
  Imelda: Go on. Ask me which ward.
- ... 2
Imelda: There was a man at the bar with an axe in his head. I held his pint. #hold
~ tip(3, "keeping time")
~ leaves("one drumstick")
-> END

=== on_hard_brake ===
{ once:
  - Imelda: Do that again on the four.
}
-> DONE

=== on_bump ===
{ once:
  - Imelda: You came in early there.
}
-> DONE

=== on_airborne ===
{ once:
  - Imelda: That's as near as I've been to Him in thirty-six years.
}
-> DONE

=== lull ===
{ once:
  - Imelda: Sister Bernard has the guitar. Well, somebody had to be given it.
}
-> DONE

=== on_stuck ===
{ once:
  - Imelda: It's a rest. It's written in. You count it.
  - Imelda: Thirty-six years I've been sitting quietly. I'm very good. I never took to it.
}
-> DONE
