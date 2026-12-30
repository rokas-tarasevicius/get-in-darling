# title: One each
# about: They have worked out who the other fella is, and what they have been saying about him since June. Then somebody notices the raffle.
# passengers: yusuf, reet, terry
# doing: Not looking at the wall
# months: oct
# order: 3

// There was never anybody else. Mr Beckford is Laurie, and Laurie is the lad in the scarf, and he has been at home doing the tea.
// "That's two each" was Dave's, in June. "How's he supposed to compete" was Reet's. "I frequently am, madam" was Mr Prewitt's, from under a lamp post.
// The constable is the seventh and Mr Tull the eighth. "Left at the nurse" was Edith Cavell, and forty-one years of cab drivers have gone round her.
// The badger is on the shelf from October, if Dervla knows he is alive. By day Terry told her.
// They hear the saddest sentence of the year, and what they notice is his first name. Do not hurry it.
// By day it was Terry who had him in the fog, and was told, and did not believe it. It is Dave again: somebody said.
// The driver may have said so as well, in June, in so many words (a-monday). Nobody remembers that. "I could have told you" is all you get, and you get told off for it.
// Row seven. On the left, "Right High Holborn, right Arthur Street." Across from it, in the rubbish, "It has my name on it."
// Nobody has ever put the two halves together, unless the driver did, in April.

VAR una_knows = true          // from two-hundred-patties: true if you told his sister where he lives
VAR dervla_knows = false      // from the-directions-man: true if she has been told he is alive
VAR raffle_name = "none"      // from fifty-pence and formerly. "arthur" wins

Reet: Say that again.
{ day_shift():
  Yusuf: Butter took him to the hospital. He's called Laurie. Laurence Beckford. L.B.
- else:
  Yusuf: Butter had him in the fog. He's called Laurie. Laurence Beckford. L.B.
}
Terry: The lodger.
Yusuf: Yes.
{ day_shift():
  Terry: He told me that himself, last night. I said, pull the other one.
}
Reet: And the lad with the scarf?
Yusuf: Yes. That's him as well.
... 2
Terry: So this other fella—
Yusuf: There isn't one.
... 4
Terry: So it was one each.
* I could have told you that.
  Reet: Well, why didn't you? #angry
* ... #5s
- ~ sound("a-rubber-on-lining-paper")
Yusuf: I've taken "Half-brother" off.
Reet: I said it was a guilty scarf. #sad
Terry: You said, how's he supposed to compete.
Reet: I know what I said!
Reet: I said he had that boy's scarf round his neck. #sad
Yusuf: Well. He did.
... 2
Reet: And I shouted at that old man, right across the road. "You want to be ashamed of yourself," I said.
* What did he say?
  ... 1
  Reet: He said he was. #cry
* ...
  ... 2
  Reet: And he said he was. #cry
- ... 4
{ una_knows:
  Yusuf: They go to his sister's on Sundays now. He took a policeman home in 1980, and she's only just asked them back.
  Terry: Who did he take this time?
  Yusuf: The same one.
  ... 2
}
{ dervla_knows:
  Reet: There's this come for him, and all. From that lady off the Switchboard.
  Yusuf: "To the one who laughs." It's a badger.
  Terry: How many have they got, in that shop?
  ... 2
}
Reet: We'll have to make it up to him. We'll all have to be nice to him.
Terry: Haven't you done enough?
... 2
Reet: Rub something out, Yusuf. Go on. #sad
Yusuf: "Left at the nurse." It's a statue, at the bottom of St Martin's Lane. Edith Cavell. She's a nurse.
Terry: I've been round her four times a day since 1986. I thought she was Queen Somebody.
~ sound("a-rubber-on-lining-paper")
Yusuf: They were in the cab, and a policeman he knew put his head in.
Yusuf: He said, "Evening, Arthur. And who's this, then?"
... 2
Yusuf: And he said, "My lodger."
~ sound("a-fat-pen-on-lining-paper")
... 6 #hold
Terry: Arthur?
~ sound("a-jar-of-coins-being-shaken")
... 1
Reet: Who's got Arthur?
~ sound("a-finger-going-down-a-long-list")
... 1
Yusuf: Nigel. Nigel. Adolf. Cuthbert. Adolf.
Yusuf: Nigel, five times. That's Dave.
... 2
{ raffle_name == "arthur":
  -> somebody_has
- else:
  -> nobody_has
}

=== somebody_has ===
Yusuf: There's one here. #shocked
Reet: Who's that?
... 1
Yusuf: Butter.
~ sound("three-people-turning-round")
... 2
Reet: How did you know that?
* It's on the wall.
  Terry: Where?
* Nobody asked me.
  ... 2
  Reet: Don't you do that one. That's mine.
* ... #10s
  Terry: Butter's looking at the wall.
- Yusuf: Row seven. "Right Arthur Street." And then across from it. "It has my name on it." #whisper
... 4
Terry: I said that was his hat. #shocked
Reet: You've sat there since April, drinking my tea, and never said a word!
Reet: Hold your hands out. It's all in fives.
~ sound("sixty-four-pounds-in-five-pence-pieces")
~ tip(64, "the raffle, in five-pence pieces")
... 4
~ sound("terry-saying-something-under-his-breath")
... 1
Reet: Fifty pence.
-> END

=== nobody_has ===
Yusuf: That's everybody.
Reet: Nobody? Not one of you?
Terry: Well, he's never an Arthur, is he? I had a tortoise called Arthur.
... 1
Yusuf: Mr Noakes. Row seven. #whisper
Terry: What about it?
Yusuf: "Right Arthur Street." And then across from it. "It has my name on it." #whisper
... 4
Terry: I thought he meant his hat. #shocked
Reet: Ten months I've shook this jar at you! And you've all sat there looking at it!
* You read it out yourself, Reet.
  Reet: Nobody listens to me when I read.
* ...
  ... 1
- Yusuf: So who gets the sixty-four pounds?
... 2
Reet: It'll have to go to the lifeboats.
Terry: What lifeboats?
... 2
Reet: Real ones, this time.
-> END
