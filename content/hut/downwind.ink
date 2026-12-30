# title: Downwind
# about: The museum has sent somebody to measure the hut. Your cab has had a flower in it.
# passengers: reet, terry, dave, yusuf, verity
# doing: Being measured
# months: may
# order: 1

// Verity loves all of it, and she writes everybody down in the past tense. She is outside the hatch, with one end of the tape.
// Under the counter is where Reet sleeps. Lavender is her pillow. Two people nearly find out and neither notices.
// Everybody thinks Terry is dying. Do not play it when they look at him.

VAR reet_flat_white = false       // from colins-mug: you once asked for one
VAR terry_letter = "put back"     // from door-pocket. "terry" means he knows what they think

Reet: I smelt you at Blackfriars. Where have you put it?
* Just outside.
  Reet: It's not outside! It's in here with us!
* By the steps.
  Reet: People sit on them steps!
* ...
  Reet: You needn't say. We all know where it is.
- Reet: Other side of the road from now on. Downwind.
{ day_shift():
  Terry: "It's a plant," says Butter. I've got to sit in that tonight!
- else:
  Terry: It was a plant. I'm not talking about it.
}
~ sound("a-tape-measure-running-out")
... 1
Verity: Hello! Carry on! I'm only measuring you. #outside #happy
Reet: That's the museum. I wrote and told them no, so they've sent her.
Reet: She's not coming in, it's cabbies only. Dave's got her other end.
{ not day_shift():
  Reet: She wanted to come when it was busy. I said, twenty to four in the morning.
}
Dave: I'm giving her wrong numbers. #whisper
Verity: Could I trouble somebody for a flat white? #outside
... 1
{ reet_flat_white:
  Reet: There's two of them! #shocked
- else:
  Terry: Is that a paint?
}
Verity: And what is that smell? #outside
... 2
Terry: What smell?
Verity: Is it original? #outside #happy
... 2
Terry: 1875. #smug
Verity: We've a man in York who does them in little pots. He's going to cry. #outside #happy
Verity: It's sort of... death? And then, underneath, lavender. #outside
... 2
Reet: That's the washing-up.
Verity: And under the counter I've got a space. Five foot eight by two foot. What's that for? #outside
Reet: Potatoes.
Verity: Oh, lovely. Are they original? #outside
Dave: It ain't the plant, it's the pollen. It's man-made. You can't breathe lying down. #whisper
Dave: I've been sleeping in this chair. #whisper
~ sound("pencil-on-a-clipboard")
... 1
Verity: "The men slept sitting up." #outside #happy
Verity: And then there'd be a figure, at the table. #outside
Reet: What sort of a figure?
Verity: A cabbie. A sort of mannequin. Somebody a bit slumped. #outside
... 3
Terry: What are you all looking at me for?
Reet: Nobody's looking at you, darling.
Verity: Would he mind if I measured him? #outside
... 2
{ terry_letter == "terry":
  Terry: Let her, Reet. While there's still some of me left. #sad
  ~ sound("a-nose-being-blown-on-a-tea-towel")
  ... 1
  Reet: Take your hat off to him, Dave! #cry
  Dave: It's cold.
- else:
  Reet: Not today, she won't!
  Terry: Measure me for what? #scared
}
-> END
