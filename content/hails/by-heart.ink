# title: By heart
# about: Ayla needs a surname, and you know every street in London.
# passengers: ayla
# to: street
# when: day
# needs: !ayla_married

// The punchline is on the wall outside, so it has to be a street. Nobody says which.

VAR ayla_married = false       // from not-a-word: once she has married Abel she is not looking for a name

Ayla: You've got every street in London in your head. I need one.
* Which one?
  Ayla: I'll know when I hear it.
* All up here.
  { satnav(): Ayla: Then who's the screen for? | Ayla: Good. Say some. }
* ...
  Ayla: They did a study. Your brain's bigger than mine. Use it.
- -> the_form

=== the_form ===
Ayla: It's for a surname. I've got the form here.
... 3 #hold
Ayla: I'm not keeping my husband's, and I'm not moving back into my dad's.
{ shuffle:
  - -> the_puddings
  - -> the_hounds
}

=== the_puddings ===
* Pudding Lane?
  Ayla: Ayla Pudding. I'd have to be nice to people.
* Seething Lane?
  Ayla: Ayla Seething. I've had that on a school report.
* ...
  Ayla: Twenty-five thousand streets, and you've gone shy.
- -> one_more

=== the_hounds ===
* Houndsditch?
  Ayla: Ayla Houndsditch. She solves murders.
* Cheapside?
  Ayla: That was the ring.
* ...
  Ayla: There's a Frying Pan Alley, and you've got nothing.
- -> one_more

=== one_more ===
... 70% 75
Ayla: Last go. Make it a good one.
* Bleeding Heart Yard?
  Ayla: No. I've just been her.
* Love Lane?
  Ayla: Bit soon.
* ...
  Ayla: You're thinking of Cock Lane. I can see your shoulders going. #clean You're thinking of a rude one. I can see your shoulders going.
- -> kerb

=== kerb ===
Ayla: This is me, apparently. I only had the postcode.
* [Point at the street sign.]
  Ayla: Is that one word?
* You won't like the name.
  Ayla: Don't tell me what I like. I've had six years of that.
* ...
  Ayla: Don't help. I can read.
- ... 3
~ sound("pen-on-paper")
... 3
Ayla: Look at that. They've put my name up. #hold
~ leaves("a library card in her old name")
-> END

=== on_hard_brake ===
{ the_form: Ayla: You've just given me a hyphen. }
-> DONE

=== on_stuck ===
{ once:
  - Ayla: What's this one called, where we've stopped? ...No. I can't be that.
  - Ayla: Don't mind me. I'm trying them out with "Doctor" in front.
}
-> DONE
