# title: Never won
# about: Terry is winning at dominoes. He has never won at dominoes.
# passengers: terry, reet, dave, yusuf
# doing: Winning
# months: apr
# order: 2

// Everybody is throwing it but Dave. He gets kicked for it. So do you, if you play the six.
// The ends are six and blank, so every move is a legal one.
// "I let you win at dominoes" is Yusuf's confession, in October.

VAR terry_letter = "put back"     // from door-pocket. "terry" means he knows why they are letting him

~ sound("a-domino-going-down-hard")
... 1
Terry: Six-four! And George give me a Heathrow this morning. He walked past five cabs to get to me.
Reet: You deserve it, darling. Your go, Yusuf.
Yusuf: I can't go.
Terry: You've got a six. I can see it from here.
... 1
Yusuf: That's a nine. It's upside down. #scared
Reet: And I'm knocking. Butter?
* [Knock.]
  ~ sound("you-knocking-on-a-table")
  Terry: What, nobody's got a six?
* [Put down the double six.]
  ~ sound("a-kick-under-a-table")
  Reet: You don't want to play that, Butter. Pick it up.
* ...
  Reet: Butter's knocking. That's what that face is.
- Reet: And Dave's knocking.
Dave: I'm not knocking. Six-two.
~ sound("a-kick-under-a-table")
Dave: Ow!
Reet: He's knocking.
Dave: I've got a six!
Reet: You take your time, Terry.
... 2
~ sound("a-domino-going-down-gently")
... 1
Terry: Double blank.
... 2
Terry: I'm out. #shocked
Yusuf: Well done, Mr Noakes!
Reet: Well done, Terry!
Terry: I've won. I've never won. Thirty-odd years I've been losing in here.
... 3
Terry: What's going on?
Reet: It's all that practice, darling.
* You played a blinder.
  Terry: I put down five. I started with seven.
* [Look at the ceiling.]
  Terry: What's up there? #scared
* ...
  Terry: Butter? #scared
- ... 2
{ terry_letter == "terry":
  Terry: Shall we make it a pound a spot?
  Reet: No gambling in here! Not since 1875!
  Terry: No. You're right. Only, it might be my last chance. #sad
  ... 3
  Reet: Deal them out, Yusuf. #cry
- else:
  Terry: Turn them tiles over, son.
  ~ sound("dominoes-being-turned-over")
  ... 2
  Terry: You've got three sixes here!
  Yusuf: Nines. #scared
}
Dave: I had a six.
-> END
