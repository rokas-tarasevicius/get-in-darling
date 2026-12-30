# title: For the lifeboats
# about: Terry has found an envelope in his coat. He comes and sits in the cab with you for a bit.
# passengers: terry
# doing: Sat out in the cab, windows down
# months: may
# order: 4

// Just the two of you, in the smell. This is the quiet one.
// If you took the letter to Reet, or put it back, he is frightened, and you know why, and it is in your hands.
// If you asked him in February, he is stuck with it. He can't give the money back without getting better.

VAR terry_letter = "put back"     // from door-pocket

~ sound("a-tip-up-seat-coming-down")
... 1
Terry: Don't put the windows up.
... 3
Terry: It's not so bad. You've just got to stop breathing.
... 3
* [Look straight ahead.]
  Terry: What? What have I said?
* It was a plant.
  Terry: I know it was a plant. I'm not talking about the plant.
* ...
  Terry: Say something rude. #scared
- ~ sound("an-envelope-with-notes-in-it")
... 1
Terry: This was in my coat. Eighty-five quid. It's got my name on.
Terry: Reet says it's for the lifeboats.
* It's got your name on.
  Terry: She says that's what they're calling the boat.
* ...
  Terry: I said, it's got my name on. She said, that's what they're calling the boat.
- ... 3
Terry: And there's a bit of paper in with it. That's Dave's writing.
* What's it say?
  Terry: "You snore."
* ...
  Terry: "You snore." In capitals.
- ... 1
{ terry_letter == "terry":
  -> he_knows
- else:
  -> he_asks
}

=== he_asks ===
Terry: What's that supposed to mean?
Terry: Yusuf held the door for me. Reet's asked me do I want a cushion.
Terry: I coughed, Tuesday, and everybody stood up.
... 3
Terry: Do you know something? #hold
* No, Terry.
  Terry: No. You'd say.
* Ask Reet.
  Terry: I did ask Reet. She give me a pudding.
* You're all right, Terry.
  Terry: See, now you're at it. #scared
* ... #12s
  Terry: That's what Yusuf said.
- ... 4
Terry: It's eleven thousand now, in the window. Brackets, smell.
... 2
Terry: It's not the cab, is it? #scared
* The cab's fine.
  Terry: Oh, thank God for that.
* ...
  Terry: No. She'd have a light on.
- ... 2
Terry: You had me worried.
-> END

=== he_knows ===
Terry: He'll spoil it for everybody, that man.
... 2
Terry: I can't give it back. I'd have to be well.
* You could just tell them.
  Terry: Tell them what? That I'm all right? They've had a collection!
* You're enjoying this.
  Terry: I've put on a stone. It's killing me.
* ...
  Terry: I've put on a stone. It's killing me.
- ... 3
Terry: She cuts my crusts off, Butter.
... 3
Terry: My own mother never cut my crusts off.
... 5
Terry: I'll tell them Friday.
... 2
Terry: No. It's pie, Friday.
-> END
