# title: Three new messages
# about: The March night you were off. There is no Terry, but he has left you some messages, and one that he does not know about.
# passengers: terry
# doing: Has lost his phone
# months: mar
# changeover: night

// Phone is the voicemail. Cast it with Sandra's other voice, the one off the sat-nav (the-voice). Her name must not come up until September.
// He carries: a dad who does not know he is on the phone. A woman with a cat, and no coaches. An hour, with chips.
// He tells you he never got involved. After that he thinks he has hung up, and we hear the one thing he was not going to tell you.
// A cab does not write anything down. A telephone does. Nobody says so, but you can delete it.

Phone: You have three new messages. Message one. Ten fifty-one p.m.
~ sound("voicemail-beep")
... 1
Terry: It's me. This one does her eyes in the back. I've hit a drain. She looks like a badger. #phone
Terry: Her dad's on the phone the whole way, and he doesn't know he is! How can you not know— #phone
~ sound("voicemail-beep")
... 1
Phone: Message two. Two twenty-six a.m.
Terry: Woman with a cat. One in the morning, and by the time she's shut the door it's two. #phone
Terry: Coach station. I said, there's no coaches. She said, I know. Not a peep out of that cat, the— #phone
~ sound("voicemail-beep")
... 1
Phone: Message three. Three fourteen a.m.
Terry: Girl says, what happened to one o'clock? I said, ask the Government. He'd waited, though, the lad. With chips. #phone
Terry: They said, did I remember what they'd promised? I'm not getting involved. My carpet smells of vinegar. Ta-ra. #phone
~ sound("a-phone-going-into-a-coat-pocket")
... 6
Terry: There wasn't a cat. #phone
... 5
Terry: Who leaves a lemon? #phone
... 5
Terry: Where's my phone? #phone
... 3
Phone: To save this message, press one. To delete it, press two.
* [Press one.]
  Phone: Message saved.
* [Press two.]
  Phone: Message deleted.
* ... #12s
  Phone: You have not pressed anything. Message saved.
- ... 1
~ sound("voicemail-beep")
Terry: It's me. This is Brenda's. I've lost my phone. #phone
-> END
