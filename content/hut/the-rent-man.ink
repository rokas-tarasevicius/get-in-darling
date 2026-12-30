# title: The rent man
# about: It is Friday. You have got the tie. Yusuf has never met you.
# passengers: yusuf
# doing: Got the money ready
# months: dec
# order: 3

// January's scene from the other side of the seat. Yusuf believes it completely, because Mr Noakes explained it.
// There is half a sandwich in the door, and it is yours. So is the tea.
// He never calls the other driver anything but "the other driver". To the rent man's face he will say what he would never say to you.
// It is true. He has read out the first half of that run every month since January, and you have finished it. You need it tonight.
// Then the tie comes off, and he does not tell you that he said it.

VAR drank_it = false        // this scene only: the rent man helped himself to your tea

~ sound("a-tie-going-on-over-your-head")
... 1
Yusuf: Oh! Good morning. #scared
* Good morning. I've come about the rent.
  Yusuf: Yes. I've got it here.
* It's only me, Yusuf.
  Yusuf: Mr Noakes said you'd say that.
* ...
  Yusuf: Is it about the rent?
- Yusuf: He explained it all. When you've got that on, I've never met you.
~ sound("an-envelope-with-notes-in-it")
... 1
Yusuf: Twenty pounds. I've done you a receipt. You only need to sign it.
~ tip(20, "the rent")
* Any complaints about the other driver?
  Yusuf: No! #shocked
* [Help yourself to the tea.]
  ~ drank_it = true
  ~ sound("the-rent-man-drinking-your-tea")
  ... 1
  Yusuf: That's the other driver's! #shocked
* ... #10s
  Yusuf: You're supposed to ask me if I've got any complaints. About the other driver.
  ... 1
  Yusuf: I haven't! #shocked
- ... 3
Yusuf: There is one thing. #whisper
... 2
Yusuf: There was half a sausage sandwich in the door. #whisper
* That wasn't old. That was resting.
  Yusuf: I put it back exactly where I found it.
* I'll have a word with them.
  Yusuf: Don't say it was me! #scared
* ...
  Yusuf: I've not touched it. I put a note on it.
- ... 3
Yusuf: And they've got that run by heart, the other driver. The whole of it. #whisper
... 1
Yusuf: I read it out every month, and I stop, and they finish it. I don't think they've noticed.
... 3
~ sound("a-tie-coming-off")
... 2
* What did they want?
  Yusuf: Twenty pounds.
* { drank_it } Who's drunk my tea?
  Yusuf: I didn't like to stop them.
* ...
  Yusuf: You've just missed the rent man. #whisper
- ... 1
* Did they say anything about me?
  Yusuf: They asked if I'd got any complaints.
* ...
  Yusuf: They asked about you. #scared
- ... 3
Yusuf: I said you were very busy.
-> END
