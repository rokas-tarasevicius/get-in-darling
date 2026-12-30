# title: Fourth row
# about: Vincent plays the organ at other people's funerals, and has been getting away with something.
# passengers: vincent
# to: st-martin-in-the-fields, st-clement-danes, st-giles-in-the-fields, st-brides-church, st-jamess-piccadilly, christ-church-spitalfields, st-george-the-martyr, st-marylebone-parish-church
# when: day
# keeps: vincent_mrs_cope

VAR vincent_mrs_cope = false    // you drove him to play for Mrs Cope, at the proper speed

Vincent: It's a funeral. Don't be sorry, I'm only the organist.
* Do they tell you what to play?
  Vincent: They do tell me. #smug
* You don't look like an organist.
  Vincent: Nobody knows what one looks like. We've got our backs to you.
* ...
  Vincent: That's nice, that. That's the bit just before I start.
- Vincent: Anything's Bach if you play it slowly enough. #whisper
... 30%
{ shuffle:
  - Vincent: Did Match of the Day for a bishop. He had a little cry.
  - Vincent: Bride was late once. I did the Countdown clock for forty minutes.
  - Vincent: Did Emmerdale for a judge. "Elgar?" he said. I said, "Bit later."
}
... 55%
Vincent: Nineteen years, and only one person ever noticed. Mrs Cope. Fourth row.
Vincent: I've got a mirror, same as you. I could see her shoulders going.
* She tell anyone?
  Vincent: She moved up. She used to be in the ninth.
* What did you do?
  Vincent: I did her Ski Sunday. She had to go outside.
* ...
  Vincent: Yours are going now, look.
- Vincent: She'd tap it on her handbag, at the proper speed. We never spoke.
-> kerb

=== kerb ===
~ vincent_mrs_cope = true
Vincent: She's at the front today.
... 3
* I'm sorry, mate.
  Vincent: Don't be. I'm only the... #sad
  ~ tip(3, "being sorry anyway")
* [Turn the meter off.]
  Vincent: She'd have given you a wink for that.
  ~ no_charge("it was for Mrs Cope")
* ...
  Vincent: I'll still look in the mirror. #sad
- ... 2
Vincent: She's left me a note. "EastEnders."
... 2
Vincent: "Not slowly, Vincent." #laugh #cry
-> END

=== on_hard_brake ===
Vincent: Your brakes are in F sharp.
-> DONE

=== on_thunder ===
Vincent: Thirty-two foot pipe, that. Lovely.
-> DONE

=== lull ===
Vincent: You don't need a straight face, up there. You need a straight back.
-> DONE

=== on_stuck ===
{ once:
  - Vincent: You leave a gap this long, somebody starts a hymn.
  - Vincent: I'd fill, if I'd an organ. Four bars of anything, and nobody looks at their watch.
}
-> DONE
