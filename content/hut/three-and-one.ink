# title: Three, and one heard
# about: Terry's best remark has got to come down off the wall. There was a hand on the door after all.
# passengers: reet, yusuf, terry, kofi
# doing: Wants to know who's got the piano
# months: jul
# order: 3

// "Hands what" is the best thing Terry has got up there, and he wants to keep it. Reet lets him, at once, because she thinks he is dying.
// So he has it rubbed out himself. That is the scene. The rest is counting.
// Unless you told him in February. Then he knows what they think, and he gives it up like a man giving away his coat. Where he is going is Spain.
// Kofi is outside, asleep on his feet, and he gets the street right. In September he does it again, about Dave, and nobody says that he is right.
// Whoever was on days was parked against that door while the hand went back on. Whoever was on nights was there when it got hold of somebody.
// The blind man is right about every road and wrong about every person. He has told them a bank manager and a waiter, and they believe him.
// So now the hut thinks the other fella is a waiter. He worked in a wardrobe, and he is at home doing the tea.
// This month's leg: Shaftesbury Avenue, Charing Cross Road, Great Newport Street.

VAR terry_letter = "put back"     // from door-pocket. "terry" means he knows what they think, and is making the most of it

Yusuf: It's twenty-seven weeks old! #happy
Reet: Who is?
Yusuf: The hole! In Theobalds Road! Under twenty-six weeks, you have to call it as if it isn't there.
Terry: I've called a run clean through a fountain.
Yusuf: But now it's there! They can ask me it!
Reet: Is that good?
Yusuf: No. #scared
Yusuf: I'm on twenty-ones now. That's every three weeks.
Terry: Then get a move on. Where are you?
Yusuf: Forward Greek Street. Left—
* Shaftesbury Avenue.
  Yusuf: Left Shaftesbury Avenue. #happy
* Old Compton Street.
  Yusuf: I tried that. I couldn't hear myself think. Left Shaftesbury Avenue.
* ...
  Yusuf: Left Shaftesbury Avenue. You had it. I saw your lips.
- Yusuf: Right Charing Cross Road. Left—
... 2
Kofi: Great Newport Street. #outside #asleep
... 1
Terry: Who said that? #scared
Reet: It's only Kofi. That nurse. He has his sleep stood up, against my hatch.
Yusuf: He's right, though.
~ sound("a-rubber-on-lining-paper")
Terry: What are you doing? That's my best one! #shocked
Yusuf: "Shake hands with the door." "Hands what." There was a hand on it, Mr Noakes.
Terry: It's not meant to be true. It's in red! It's a remark!
... 1
Terry: Butter. Was there a hand?
* { day_shift() } I was parked against it while he did the screws.
  Terry: You're meant to be my other half. #sad
* { not day_shift() } I watched a piano tuner shake it.
  Terry: Whose side are you on? #sad
* What hand?
  Terry: Thank you! Butter was there! #happy
* ...
  Terry: See? You'd say, if you'd seen a hand.
- Reet: Leave it up, Yusuf. #whisper
Yusuf: But it's wrong. #whisper
Reet: I know it's wrong. Let him leave us something. #whisper
... 2
Terry: Leave you what? #scared
Reet: Nothing, darling. You have it up there as long as you like.
... 3
{ terry_letter == "terry":
  Terry: No. Rub it out, son. I shan't need it where I'm going. #sad
  ... 1
  Reet: Oh, darling. #cry
  ... 1
- else:
  Terry: Rub it out. #scared
}
~ sound("a-rubber-on-lining-paper")
... 1
Terry: It got a laugh, that. #sad
Yusuf: So that's one man with a tea towel, and one with a piano. "Saw them. Four."
~ sound("a-fat-pen-on-lining-paper")
Reet: Which one's got the piano?
Terry: The blind fella.
... 2
Reet: And what did he see?
... 2
~ sound("a-rubber-on-lining-paper")
Yusuf: "Saw them, three. Heard them, one."
Terry: He heard a laugh, like somebody dropping a tray. And a voice like a bank manager.
Yusuf: So he's worked out who they were. One's a bank manager, and one's a waiter.
Terry: The bank manager's Prewitt.
Reet: So this other fella's a waiter.
... 2
Terry: He's been trying to get hold of a waiter since 1979.
... 1
Reet: Well, you can't, can you?
... 1
Yusuf: Can I put that up? Where "Hands what" was? #laugh
Terry: That's not a remark. That's true.
-> END
